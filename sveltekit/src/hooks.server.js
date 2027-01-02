import { getAuth, getJsqAuth } from '#lib/server/auth.js';
import { startSmsScheduler } from '#lib/server/sms.js';

startSmsScheduler();

const JISHOU_HOSTS = new Set(['xunjian-jishou.wwyl-room.cn']);

export async function handle({ event, resolve }) {
  const host = event.url.hostname;
  const isJishou = JISHOU_HOSTS.has(host) || event.url.pathname.startsWith('/jishou');
  event.locals.site = isJishou ? 'jishou' : 'main';
  event.locals.auth = isJishou ? null : await getAuth(event);
  event.locals.jsqAuth = isJishou ? await getJsqAuth(event) : null;
  event.locals.isJishouHost = JISHOU_HOSTS.has(host);

  return resolve(event);
}
