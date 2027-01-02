import crypto from 'node:crypto';
import { one, query, toIso, mysqlDate } from './db.js';

export const SESSION_COOKIE = 'xunjian_session';
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
export const JSQ_SESSION_COOKIE = 'xj_session';
export const JSQ_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function hashSessionToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

export function randomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const derived = crypto.scryptSync(String(password), salt, 64, {
    N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024
  });
  return 'scrypt$16384$8$1$' + salt.toString('hex') + '$' + derived.toString('hex');
}

export function verifyPassword(password, stored) {
  const parts = String(stored || '').split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
  const N = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  if (!Number.isFinite(N) || !Number.isFinite(r) || !Number.isFinite(p)) return false;
  let salt;
  let expected;
  try {
    salt = Buffer.from(parts[4], 'hex');
    expected = Buffer.from(parts[5], 'hex');
  } catch {
    return false;
  }
  let actual;
  try {
    actual = crypto.scryptSync(String(password), salt, expected.length, {
      N, r, p, maxmem: 64 * 1024 * 1024
    });
  } catch {
    return false;
  }
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

export function passwordProblem(password) {
  const value = String(password ?? '');
  if (value.length < 8 || value.length > 64) return '密码需为 8-64 个字符';
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) return '密码需同时包含字母和数字';
  return '';
}

export function normalizeRole(value) {
  return value === 'individual' || value === 'enterprise' ? value : '';
}

export function normalizePurpose(value) {
  return value === 'register' || value === 'login' || value === 'reset' ? value : '';
}

export function parseIdentifier(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return { ok: false, message: '请输入邮箱或手机号' };
  if (raw.includes('@')) {
    const identifier = raw.toLowerCase();
    if (identifier.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier)) {
      return { ok: false, message: '请输入有效的邮箱地址' };
    }
    return { ok: true, identifier, channel: 'email' };
  }
  let phone = raw.replace(/[\s\-()]/g, '');
  if (phone.startsWith('+86')) phone = phone.slice(3);
  else if (phone.startsWith('0086')) phone = phone.slice(4);
  else if (phone.startsWith('86') && phone.length === 13) phone = phone.slice(2);
  if (!/^1[3-9]\d{9}$/.test(phone)) {
    return { ok: false, message: '请输入有效的邮箱或 11 位手机号' };
  }
  return { ok: true, identifier: phone, channel: 'phone' };
}

export function maskPhone(phone) {
  const value = String(phone || '');
  if (!/^1[3-9]\d{9}$/.test(value)) return value;
  return value.slice(0, 3) + '****' + value.slice(-4);
}

export function publicEnterprise(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    creditCode: row.credit_code,
    city: row.city,
    status: row.status,
    creditGrade: row.credit_grade || null,
    creditScore: row.credit_score == null ? null : Number(row.credit_score),
    reviewNote: row.review_note || '',
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at)
  };
}

export function publicEnterpriseMember(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name || row.contact || row.company_name,
    phone: row.phone || '',
    email: row.email || '',
    role: row.enterprise_role || '',
    membershipStatus: row.membership_status || '',
    isPrimary: row.enterprise_role === 'primary'
  };
}

export function publicUser(row, enterprise = null) {
  if (!row) return null;
  const account = String(row.account || '');
  const phone = row.phone || (!account.includes('@') ? account : '');
  const email = row.email || (account.includes('@') ? account.toLowerCase() : '');
  const ent = enterprise;
  const membershipStatus = row.membership_status || 'active';
  const active = row.role === 'enterprise' && ent && ent.status === 'active' && membershipStatus === 'active';
  return {
    id: row.id,
    role: row.role,
    name: row.name || row.contact || row.company_name,
    companyName: ent ? ent.name : (row.company_name || row.name || row.contact || ''),
    city: row.city,
    contact: row.contact,
    account: row.account,
    phone,
    email,
    enterpriseId: row.enterprise_id || null,
    enterpriseRole: row.enterprise_role || (row.role === 'enterprise' ? 'primary' : null),
    membershipStatus,
    isAdmin: Number(row.is_admin) === 1,
    isSuperAdmin: Number(row.is_super_admin) === 1,
    adminRequestStatus: row.admin_request_status || '',
    workspaceId: row.role === 'enterprise' ? (active ? ent.id : null) : row.id,
    enterprise: ent ? publicEnterprise(ent) : null,
    createdAt: toIso(row.created_at)
  };
}

export function isPlatformAdmin(auth) {
  return !!(auth?.user?.isAdmin);
}

export function isSuperAdmin(auth) {
  return !!(auth?.user?.isSuperAdmin);
}

export async function getAuth(event) {
  const token = event.cookies.get(SESSION_COOKIE);
  if (!token) return null;
  const tokenHash = hashSessionToken(token);
  const session = await one('SELECT user_id, role, expires_at FROM sessions WHERE token_hash = ?', [tokenHash]);
  if (!session) return null;
  if (Number(session.expires_at) * 1000 <= Date.now()) {
    await query('DELETE FROM sessions WHERE token_hash = ?', [tokenHash]);
    return null;
  }
  const row = await one('SELECT * FROM users WHERE id = ?', [session.user_id]);
  if (!row || (row.role !== 'enterprise' && row.role !== 'individual')) return null;
  const enterprise = row.enterprise_id ? await one('SELECT * FROM enterprises WHERE id = ?', [row.enterprise_id]) : null;
  return { role: row.role, user: publicUser(row, enterprise) };
}

export async function createSession(event, role, userId) {
  const now = Math.floor(Date.now() / 1000);
  await query('DELETE FROM sessions WHERE expires_at <= ?', [now]);
  const token = randomToken(32);
  await query('INSERT INTO sessions (token_hash, user_id, role, created_at, expires_at) VALUES (?, ?, ?, ?, ?)', [
    hashSessionToken(token), userId || null, role, now, now + SESSION_TTL_SECONDS
  ]);
  event.cookies.set(SESSION_COOKIE, token, {
    path: '/', httpOnly: true, sameSite: 'lax', secure: event.url.protocol === 'https:', maxAge: SESSION_TTL_SECONDS
  });
}

export async function clearSession(event) {
  const token = event.cookies.get(SESSION_COOKIE);
  if (token) await query('DELETE FROM sessions WHERE token_hash = ?', [hashSessionToken(token)]);
  event.cookies.delete(SESSION_COOKIE, { path: '/' });
}

export function isOperatorIdentifier(value) {
  const source = process.env.XUNJIAN_OPERATOR_IDENTIFIERS || '';
  const normalized = String(value || '').trim().toLowerCase();
  if (!normalized) return false;
  return source.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean).includes(normalized);
}

export async function syncOperator(user) {
  if (!user) return user;
  if (Number(user.is_operator) === 1) return user;
  const legacyAdmin = Number(user.is_admin) === 1 || Number(user.is_super_admin) === 1;
  const configured = isOperatorIdentifier(user.phone) || isOperatorIdentifier(user.email) || isOperatorIdentifier(user.account);
  if (!legacyAdmin && !configured) return user;
  await query('UPDATE users SET is_operator = 1, updated_at = ? WHERE id = ?', [mysqlDate(), user.id]);
  return { ...user, is_operator: 1 };
}

export async function getJsqAuth(event) {
  const token = event.cookies.get(JSQ_SESSION_COOKIE);
  if (!token) return null;
  const tokenHash = hashSessionToken(token);
  const session = await one('SELECT token_hash, user_id, expires_at FROM jsq_sessions WHERE token_hash = ?', [tokenHash]);
  if (!session) return null;
  if (Number(session.expires_at) <= Date.now()) {
    await query('DELETE FROM jsq_sessions WHERE token_hash = ?', [tokenHash]);
    return null;
  }
  const row = await one('SELECT * FROM users WHERE id = ?', [session.user_id]);
  if (!row) return null;
  const user = await syncOperator(row);
  return { role: user.role, user: publicUser(user), rawUser: user };
}

export async function createJsqSession(event, user) {
  const token = randomToken(32);
  const maxAge = JSQ_SESSION_TTL_MS / 1000;
  const expiresAt = Date.now() + JSQ_SESSION_TTL_MS;
  await query('INSERT INTO jsq_sessions (token_hash, user_id, expires_at, created_at, ip, user_agent) VALUES (?, ?, ?, ?, ?, ?)', [
    hashSessionToken(token), user.id, expiresAt, mysqlDate(),
    event.getClientAddress(), String(event.request.headers.get('user-agent') || '').slice(0, 200)
  ]);
  event.cookies.set(JSQ_SESSION_COOKIE, token, {
    path: '/', httpOnly: true, sameSite: 'lax', secure: event.url.protocol === 'https:', maxAge
  });
}

export async function clearJsqSession(event) {
  const token = event.cookies.get(JSQ_SESSION_COOKIE);
  if (token) await query('DELETE FROM jsq_sessions WHERE token_hash = ?', [hashSessionToken(token)]);
  event.cookies.delete(JSQ_SESSION_COOKIE, { path: '/' });
}

export function safeEqualStrings(a, b) {
  const left = crypto.createHash('sha256').update(String(a)).digest();
  const right = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(left, right);
}

export function signSsoToken(payload, secret) {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto.createHmac('sha256', String(secret)).update(body).digest('base64url');
  return body + '.' + signature;
}

export function verifySsoToken(token, secret, expectedAudience) {
  if (!secret || String(secret).length < 32) return { ok: false, status: 503, message: '登录联动尚未配置共享密钥' };
  const parts = String(token || '').split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return { ok: false, status: 400, message: '登录凭证无效' };
  const expected = crypto.createHmac('sha256', String(secret)).update(parts[0]).digest('base64url');
  const left = Buffer.from(parts[1]);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) return { ok: false, status: 401, message: '登录凭证签名无效' };
  let payload;
  try { payload = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')); } catch { return { ok: false, status: 400, message: '登录凭证内容无效' }; }
  if (!payload || payload.aud !== expectedAudience) return { ok: false, status: 401, message: '登录凭证来源无效' };
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(payload.exp) || payload.exp <= now) return { ok: false, status: 401, message: '登录凭证已过期' };
  if (!payload.iat || payload.iat > now + 60) return { ok: false, status: 401, message: '登录凭证时间无效' };
  if (!payload.jti) return { ok: false, status: 400, message: '登录凭证缺少唯一标识' };
  return { ok: true, payload };
}

export async function consumeSsoToken(table, jti) {
  const allowed = table === 'sso_tokens' || table === 'jsq_sso_tokens';
  if (!allowed) throw new Error('Invalid SSO token table');
  const now = Date.now();
  await query('DELETE FROM `' + table + '` WHERE used_at < ?', [now - 24 * 3600 * 1000]);
  try {
    await query('INSERT INTO `' + table + '` (jti, used_at) VALUES (?, ?)', [String(jti), now]);
    return { ok: true };
  } catch (error) {
    if (String(error?.code) === 'ER_DUP_ENTRY' || /duplicate/i.test(String(error?.message))) return { ok: false };
    throw error;
  }
}

export async function findUserForSso(payload) {
  if (payload.sub) {
    const byId = await one('SELECT * FROM users WHERE id = ?', [String(payload.sub)]);
    if (byId) return byId;
  }
  if (payload.phone) {
    const byPhone = await one('SELECT * FROM users WHERE phone = ? OR account = ? LIMIT 1', [String(payload.phone), String(payload.phone)]);
    if (byPhone) return byPhone;
  }
  if (payload.email) {
    const email = String(payload.email).toLowerCase();
    const byEmail = await one('SELECT * FROM users WHERE LOWER(email) = ? OR LOWER(account) = ? LIMIT 1', [email, email]);
    if (byEmail) return byEmail;
  }
  return null;
}
