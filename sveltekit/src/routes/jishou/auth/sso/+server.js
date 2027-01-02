import crypto from 'node:crypto';
import { error, redirect } from '@sveltejs/kit';
import { consumeSsoToken, createJsqSession, findUserForSso, isOperatorIdentifier, verifySsoToken, hashPassword, randomToken } from '#lib/server/auth.js';
import { mysqlDate, one, query } from '#lib/server/db.js';

export async function GET(event) {
  const secret = String(process.env.XUNJIAN_SSO_SECRET || '').trim();
  const check = verifySsoToken(event.url.searchParams.get('token') || '', secret, 'xunjian-jishou');
  if (!check.ok) throw error(check.status, check.message);
  const used = await consumeSsoToken('jsq_sso_tokens', check.payload.jti);
  if (!used.ok) throw error(409, '该登录凭证已使用，请回到主站重新点击“急售”');
  let user = await findUserForSso(check.payload);
  if (!user) {
    const phone = String(check.payload.phone || '').trim();
    const email = String(check.payload.email || '').trim().toLowerCase();
    if (!phone && !email) throw error(400, '主站账号缺少手机号或邮箱，无法联动登录');
    const id = 'usr-' + crypto.randomBytes(8).toString('hex');
    const now = mysqlDate();
    const name = String(check.payload.name || '').trim().slice(0, 30) || '寻建用户';
    const city = String(check.payload.city || '').trim().slice(0, 30);
    await query(`INSERT INTO users (id, role, company_name, city, contact, account, password_hash, created_at, name, phone, email, membership_status, is_admin, is_super_admin, is_operator, project_type, updated_at)
      VALUES (?, 'individual', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', 0, 0, ?, 'relaxed', ?)`, [id, name, city, name, phone || email, hashPassword(randomToken(32)), now, name, phone, email, (isOperatorIdentifier(phone) || isOperatorIdentifier(email)) ? 1 : 0, now]);
    user = await one('SELECT * FROM users WHERE id = ?', [id]);
  }
  await createJsqSession(event, user);
  throw redirect(303, event.locals.isJishouHost ? '/' : '/jishou');
}
