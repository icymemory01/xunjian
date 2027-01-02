import { fail, redirect } from '@sveltejs/kit';
import { one } from '#lib/server/db.js';
import { verifyPassword, createJsqSession, parseIdentifier } from '#lib/server/auth.js';

export async function load({ locals }) {
  if (locals.jsqAuth?.user) throw redirect(303, locals.isJishouHost ? '/' : '/jishou');
  return {};
}

export const actions = {
  default: async (event) => {
    const form = await event.request.formData();
    const identifier = String(form.get('identifier') || '').trim();
    const password = String(form.get('password') || '');
    const parsed = parseIdentifier(identifier);
    if (!parsed.ok) return fail(400, { error: parsed.message, identifier });
    if (!password) return fail(400, { error: '请输入密码', identifier });
    const user = parsed.channel === 'email'
      ? await one('SELECT * FROM users WHERE LOWER(email) = ? OR LOWER(account) = ? LIMIT 1', [parsed.identifier, parsed.identifier])
      : await one('SELECT * FROM users WHERE phone = ? OR account = ? LIMIT 1', [parsed.identifier, parsed.identifier]);
    if (!user || !verifyPassword(password, user.password_hash)) return fail(401, { error: '账号或密码不正确。', identifier });
    await createJsqSession(event, user);
    throw redirect(303, event.locals.isJishouHost ? '/' : '/jishou');
  }
};
