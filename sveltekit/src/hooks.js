const JISHOU_HOSTS = new Set(['xunjian-jishou.wwyl-room.cn']);
const STATIC_PREFIXES = ['/_app/', '/_sveltekit/', '/@fs/', '/@id/', '/node_modules/', '/assets/', '/uploads/', '/api/', '/favicon.ico', '/favicon.png', '/favicon.svg', '/robots.txt', '/sitemap.xml', '/.well-known/'];

/** @param {{ url: URL, fetch: typeof fetch }} event */
export function reroute({ url }) {
  if (!JISHOU_HOSTS.has(url.hostname)) return;
  if (url.pathname.startsWith('/jishou')) return;
  if (STATIC_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) return;
  return '/jishou' + (url.pathname === '/' ? '' : url.pathname);
}
