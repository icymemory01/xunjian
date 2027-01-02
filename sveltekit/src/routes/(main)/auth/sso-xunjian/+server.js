import { error, redirect } from '@sveltejs/kit';
import { consumeSsoToken, createSession, findUserForSso, verifySsoToken } from '#lib/server/auth.js';

export async function GET(event) {
  const secret = String(process.env.XUNJIAN_SSO_SECRET || '').trim();
  const check = verifySsoToken(event.url.searchParams.get('token') || '', secret, 'xunjian');
  if (!check.ok) throw error(check.status, check.message);
  const used = await consumeSsoToken('sso_tokens', check.payload.jti);
  if (!used.ok) throw error(409, '该登录凭证已使用，请回到急售区重新点击“常规货源”');
  const user = await findUserForSso(check.payload);
  if (!user) throw error(404, '未找到对应主站账号');
  if (user.role !== 'enterprise' && user.role !== 'individual') throw error(403, '当前账号无法登录主站');
  await createSession(event, user.role, user.id);
  throw redirect(303, '/');
}
