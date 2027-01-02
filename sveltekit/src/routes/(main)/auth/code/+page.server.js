import { fail, redirect } from '@sveltejs/kit';
import { one } from '#lib/server/db.js';
import { createSession, parseIdentifier } from '#lib/server/auth.js';
import { consumeOtp, issueOtp } from '#lib/server/otp.js';

export async function load({ locals }) {
  if (locals.auth) throw redirect(303, '/');
  return {};
}

async function findAccount(identifier) {
  return one('SELECT * FROM users WHERE phone = ? OR account = ? LIMIT 1', [identifier, identifier]);
}

export const actions = {
  requestCode: async ({ request }) => {
    const form = await request.formData();
    const phoneRaw = String(form.get('phone') || '').trim();
    const parsed = parseIdentifier(phoneRaw);
    if (!parsed.ok || parsed.channel !== 'phone') return fail(400, { error: '请输入有效的 11 位手机号。', phone: phoneRaw });
    const user = await findAccount(parsed.identifier);
    if (!user) return fail(404, { error: '该手机号尚未注册，请先注册账号。', phone: parsed.identifier });
    try {
      const code = await issueOtp(parsed.identifier, user.role, 'login');
      return { demoCode: code, phone: parsed.identifier, info: '当前为演示模式，验证码已直接显示。' };
    } catch (error) {
      return fail(429, { error: error?.message || '验证码发送失败。', phone: parsed.identifier });
    }
  },

  login: async ({ request, cookies, url }) => {
    const form = await request.formData();
    const phoneRaw = String(form.get('phone') || '').trim();
    const code = String(form.get('code') || '').trim();
    const parsed = parseIdentifier(phoneRaw);
    if (!parsed.ok || parsed.channel !== 'phone') return fail(400, { error: '请输入有效的 11 位手机号。', phone: phoneRaw });
    if (!/^\d{6}$/.test(code)) return fail(400, { error: '请输入 6 位验证码。', phone: parsed.identifier });
    const user = await findAccount(parsed.identifier);
    if (!user) return fail(401, { error: '账号不存在或验证码不正确。', phone: parsed.identifier });
    try { await consumeOtp(parsed.identifier, user.role, 'login', code); }
    catch (error) { return fail(401, { error: error?.message || '验证码不正确。', phone: parsed.identifier }); }
    await createSession({ cookies, url }, user.role, user.id);
    throw redirect(303, '/');
  }
};
