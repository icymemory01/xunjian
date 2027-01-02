import { fail, redirect } from '@sveltejs/kit';
import { one, query, mysqlDate } from '#lib/server/db.js';
import { hashPassword, maskPhone, parseIdentifier, passwordProblem } from '#lib/server/auth.js';
import { consumeOtp, issueOtp } from '#lib/server/otp.js';

export async function load({ locals }) {
  if (locals.auth) throw redirect(303, '/');
  return {};
}

async function findAccount(raw) {
  const parsed = parseIdentifier(raw);
  if (!parsed.ok) return { error: parsed.message };
  const user = parsed.channel === 'email'
    ? await one('SELECT * FROM users WHERE LOWER(email) = ? OR LOWER(account) = ? LIMIT 1', [parsed.identifier, parsed.identifier])
    : await one('SELECT * FROM users WHERE phone = ? OR account = ? LIMIT 1', [parsed.identifier, parsed.identifier]);
  return { parsed, user };
}

export const actions = {
  requestCode: async ({ request }) => {
    const form = await request.formData();
    const raw = String(form.get('identifier') || '').trim();
    const { error, parsed, user } = await findAccount(raw);
    if (error) return fail(400, { error, identifier: raw });
    if (!user) return fail(404, { error: '该手机号/邮箱尚未注册。', identifier: raw });
    if (!user.phone) return fail(400, { error: '该账号未绑定手机号，无法重置密码。', identifier: raw });
    try {
      const code = await issueOtp(user.phone, user.role, 'reset');
      return { demoCode: code, identifier: raw, info: '当前为演示模式，验证码已直接显示，目标手机号 ' + maskPhone(user.phone) + '。' };
    } catch (err) {
      return fail(429, { error: err?.message || '验证码发送失败。', identifier: raw });
    }
  },

  reset: async ({ request }) => {
    const form = await request.formData();
    const raw = String(form.get('identifier') || '').trim();
    const code = String(form.get('code') || '').trim();
    const password = String(form.get('password') || '');
    const { error, user } = await findAccount(raw);
    if (error) return fail(400, { error, identifier: raw });
    if (!user) return fail(404, { error: '该手机号/邮箱尚未注册。', identifier: raw });
    if (!user.phone) return fail(400, { error: '该账号未绑定手机号，无法重置密码。', identifier: raw });
    if (!/^\d{6}$/.test(code)) return fail(400, { error: '请输入 6 位验证码。', identifier: raw });
    const problem = passwordProblem(password);
    if (problem) return fail(400, { error: problem, identifier: raw });
    try { await consumeOtp(user.phone, user.role, 'reset', code); }
    catch (err) { return fail(400, { error: err?.message || '验证码不正确。', identifier: raw }); }
    await query('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?', [hashPassword(password), mysqlDate(), user.id]);
    await query('DELETE FROM sessions WHERE user_id = ?', [user.id]);
    throw redirect(303, '/auth?reset=1');
  }
};
