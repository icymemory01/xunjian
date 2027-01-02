import crypto from 'node:crypto';
import { error, redirect } from '@sveltejs/kit';
import { signSsoToken } from '#lib/server/auth.js';

export function GET(event) {
  const user = event.locals.jsqAuth?.user;
  if (!user) throw redirect(303, event.locals.isJishouHost ? '/auth' : '/jishou/auth');
  const secret = String(process.env.XUNJIAN_SSO_SECRET || '').trim();
  if (secret.length < 32) throw error(503, '主站登录联动尚未配置共享密钥');
  if (!user.phone && !user.email) throw error(400, '当前账号缺少手机号或邮箱，无法联动登录');
  const now = Math.floor(Date.now() / 1000);
  const token = signSsoToken({
    aud: 'xunjian',
    sub: user.id,
    phone: user.phone || '',
    email: user.email || '',
    name: user.name || user.contact || '',
    city: user.city || '',
    jti: crypto.randomBytes(16).toString('hex'),
    iat: now,
    exp: now + 120
  }, secret);
  const origin = String(process.env.XUNJIAN_MAIN_ORIGIN || 'https://xunjian.wwyl-room.cn').replace(/\/+$/, '');
  const path = String(process.env.XUNJIAN_MAIN_SSO_PATH || '/auth/sso-xunjian');
  return new Response(null, { status: 303, headers: { Location: origin + path + '?token=' + encodeURIComponent(token), 'Cache-Control': 'no-store' } });
}
