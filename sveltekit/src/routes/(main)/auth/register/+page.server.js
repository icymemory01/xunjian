import crypto from 'node:crypto';
import { fail, redirect } from '@sveltejs/kit';
import { one, query, mysqlDate, transaction } from '#lib/server/db.js';
import { createSession, hashPassword, hashSessionToken, parseIdentifier, passwordProblem } from '#lib/server/auth.js';

export async function load({ locals }) {
  if (locals.auth) throw redirect(303, '/');
  return {};
}

export const actions = {
  requestCode: async ({ request }) => {
    const form = await request.formData();
    const phone = String(form.get('phone') || '').trim();
    const role = form.get('accountType') === 'enterprise' ? 'enterprise' : 'individual';
    const parsed = parseIdentifier(phone);
    if (!parsed.ok || parsed.channel !== 'phone') return fail(400, { error: parsed.message || '请输入 11 位手机号', phone, role });
    const now = Date.now();
    const recent = await one('SELECT id FROM otp_codes WHERE target = ? AND purpose = ? AND created_at > ? ORDER BY created_at DESC LIMIT 1', [parsed.identifier, 'register', now - 60000]);
    if (recent) return fail(429, { error: '验证码 60 秒内只能发送一次，请稍后再试。', phone, role });
    const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    await query('INSERT INTO otp_codes (target, channel, account_type, purpose, code_hash, expires_at, attempts, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?)', [parsed.identifier, 'phone', role, 'register', hashSessionToken(code), now + 5 * 60 * 1000, now]);
    return { demoCode: code, phone: parsed.identifier, role, info: '当前为演示模式，验证码已直接显示。' };
  },

  register: async ({ request, cookies, url }) => {
    const form = await request.formData();
    const role = form.get('role') === 'enterprise' ? 'enterprise' : 'individual';
    const name = String(form.get('name') || '').trim();
    const phoneRaw = String(form.get('phone') || '').trim();
    const emailRaw = String(form.get('email') || '').trim();
    const city = String(form.get('city') || '').trim();
    const password = String(form.get('password') || '');
    const code = String(form.get('code') || '').trim();
    const companyName = String(form.get('companyName') || '').trim().replace(/\s+/g, ' ');
    const creditCode = String(form.get('creditCode') || '').trim().toUpperCase();
    const values = { role, name, phone: phoneRaw, email: emailRaw, city, companyName, creditCode };
    if (name.length < 2 || name.length > 40) return fail(400, { error: '姓名需为 2-40 个字符。', values });
    const phone = parseIdentifier(phoneRaw);
    if (!phone.ok || phone.channel !== 'phone') return fail(400, { error: '请输入有效的 11 位手机号。', values });
    const email = parseIdentifier(emailRaw);
    if (!email.ok || email.channel !== 'email') return fail(400, { error: '请输入有效的邮箱地址。', values });
    const problem = passwordProblem(password);
    if (problem) return fail(400, { error: problem, values });
    if (!/^\d{6}$/.test(code)) return fail(400, { error: '请输入 6 位验证码。', values });
    if (role === 'enterprise') {
      if (companyName.length < 2 || companyName.length > 80) return fail(400, { error: '企业名称需为 2-80 个字符。', values });
      if (!/^[0-9A-Z]{18}$/.test(creditCode)) return fail(400, { error: '统一社会信用代码需为 18 位字母或数字。', values });
    }
    const existing = await one('SELECT id FROM users WHERE phone = ? OR LOWER(email) = ? OR account = ? LIMIT 1', [phone.identifier, email.identifier, phone.identifier]);
    if (existing) return fail(409, { error: '该手机号或邮箱已注册。', values });
    const otp = await one("SELECT * FROM otp_codes WHERE target = ? AND purpose = 'register' ORDER BY created_at DESC LIMIT 1", [phone.identifier]);
    if (!otp) return fail(400, { error: '请先获取验证码。', values });
    if (otp.account_type !== role) return fail(400, { error: '验证码与账号类型不匹配，请重新获取。', values });
    if (Number(otp.expires_at) <= Date.now()) return fail(400, { error: '验证码已过期，请重新获取。', values });
    if (Number(otp.attempts) >= 5) return fail(429, { error: '验证码尝试次数过多，请重新获取。', values });
    if (otp.code_hash !== hashSessionToken(code)) {
      await query('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?', [otp.id]);
      return fail(400, { error: '验证码不正确。', values });
    }

    let enterprise = null;
    if (role === 'enterprise') {
      enterprise = await one('SELECT * FROM enterprises WHERE credit_code = ?', [creditCode]);
      if (enterprise) {
        if (String(enterprise.name || '').replace(/\s+/g, '') !== companyName.replace(/\s+/g, '')) return fail(409, { error: '企业名称与统一社会信用代码不匹配。', values });
        if (enterprise.status === 'rejected') return fail(403, { error: '该企业审核未通过，暂不能加入。', values });
      }
    }

    const id = 'usr-' + crypto.randomBytes(8).toString('hex');
    const now = mysqlDate();
    const enterpriseId = role === 'enterprise' ? (enterprise?.id || 'ent-' + crypto.randomBytes(8).toString('hex')) : null;
    const enterpriseRole = role === 'enterprise' ? (enterprise ? 'member' : 'primary') : null;
    const membershipStatus = role === 'enterprise' && enterprise ? 'pending' : 'active';
    await transaction(async (connection) => {
      if (role === 'enterprise' && !enterprise) {
        await connection.query('INSERT INTO enterprises (id, name, credit_code, city, status, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [enterpriseId, companyName, creditCode, city || '杭州', 'pending_review', id, now, now]);
      }
      await connection.query(`INSERT INTO users (id, role, company_name, city, contact, account, password_hash, created_at, name, phone, email, enterprise_id, enterprise_role, membership_status, is_admin, is_super_admin, admin_request_status, project_type, is_operator, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, '', 'relaxed', 0, ?)`, [id, role, role === 'enterprise' ? (enterprise?.name || companyName) : name, city || '杭州', name, phone.identifier, hashPassword(password), now, name, phone.identifier, email.identifier, enterpriseId, enterpriseRole, membershipStatus, now]);
    });
    await query('DELETE FROM otp_codes WHERE target = ? AND purpose = ?', [phone.identifier, 'register']);
    const event = { cookies, url };
    await createSession(event, role, id);
    throw redirect(303, role === 'enterprise' ? '/enterprise' : '/account');
  }
};
