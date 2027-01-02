import crypto from 'node:crypto';
import { fail, redirect } from '@sveltejs/kit';
import { one, query, mysqlDate } from '#lib/server/db.js';
import { createSession, hashPassword, hashSessionToken, parseIdentifier, passwordProblem } from '#lib/server/auth.js';

export async function load({ locals }) {
  if (locals.auth) throw redirect(303, '/');
  return {};
}

export const actions = {
  requestCode: async ({ request }) => {
    const form = await request.formData();
    const phone = String(form.get('phone') || '').trim();
    const parsed = parseIdentifier(phone);
    if (!parsed.ok || parsed.channel !== 'phone') return fail(400, { error: parsed.message || '请输入 11 位手机号', phone });
    const now = Date.now();
    const recent = await one('SELECT id FROM otp_codes WHERE target = ? AND purpose = ? AND created_at > ? ORDER BY created_at DESC LIMIT 1', [parsed.identifier, 'register', now - 60000]);
    if (recent) return fail(429, { error: '验证码 60 秒内只能发送一次，请稍后再试。', phone });
    const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    await query('INSERT INTO otp_codes (target, channel, account_type, purpose, code_hash, expires_at, attempts, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?)', [parsed.identifier, 'phone', 'individual', 'register', hashSessionToken(code), now + 5 * 60 * 1000, now]);
    return { demoCode: code, phone: parsed.identifier, info: '当前为演示模式，验证码已直接显示。' };
  },

  register: async ({ request, cookies, url }) => {
    const form = await request.formData();
    const name = String(form.get('name') || '').trim();
    const phoneRaw = String(form.get('phone') || '').trim();
    const emailRaw = String(form.get('email') || '').trim();
    const city = String(form.get('city') || '').trim();
    const password = String(form.get('password') || '');
    const code = String(form.get('code') || '').trim();
    const values = { name, phone: phoneRaw, email: emailRaw, city };
    if (name.length < 2 || name.length > 40) return fail(400, { error: '姓名需为 2-40 个字符。', values });
    const phone = parseIdentifier(phoneRaw);
    if (!phone.ok || phone.channel !== 'phone') return fail(400, { error: '请输入有效的 11 位手机号。', values });
    const email = parseIdentifier(emailRaw);
    if (!email.ok || email.channel !== 'email') return fail(400, { error: '请输入有效的邮箱地址。', values });
    const problem = passwordProblem(password);
    if (problem) return fail(400, { error: problem, values });
    if (!/^\d{6}$/.test(code)) return fail(400, { error: '请输入 6 位验证码。', values });
    const existing = await one('SELECT id FROM users WHERE phone = ? OR LOWER(email) = ? OR account = ? LIMIT 1', [phone.identifier, email.identifier, phone.identifier]);
    if (existing) return fail(409, { error: '该手机号或邮箱已注册。', values });
    const otp = await one("SELECT * FROM otp_codes WHERE target = ? AND purpose = 'register' ORDER BY created_at DESC LIMIT 1", [phone.identifier]);
    if (!otp) return fail(400, { error: '请先获取验证码。', values });
    if (Number(otp.expires_at) <= Date.now()) return fail(400, { error: '验证码已过期，请重新获取。', values });
    if (Number(otp.attempts) >= 5) return fail(429, { error: '验证码尝试次数过多，请重新获取。', values });
    if (otp.code_hash !== hashSessionToken(code)) {
      await query('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?', [otp.id]);
      return fail(400, { error: '验证码不正确。', values });
    }
    const id = 'usr-' + crypto.randomBytes(8).toString('hex');
    const now = mysqlDate();
    await query(`INSERT INTO users (id, role, company_name, city, contact, account, password_hash, created_at, name, phone, email, membership_status, is_admin, is_super_admin, admin_request_status, project_type, is_operator, updated_at)
      VALUES (?, 'individual', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', 0, 0, '', 'relaxed', 0, ?)`, [id, name, city || '杭州', name, phone.identifier, hashPassword(password), now, name, phone.identifier, email.identifier, now]);
    await query('DELETE FROM otp_codes WHERE target = ? AND purpose = ?', [phone.identifier, 'register']);
    const event = { cookies, url };
    await createSession(event, 'individual', id);
    throw redirect(303, '/account');
  }
};
