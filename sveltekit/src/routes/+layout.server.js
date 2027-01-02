export async function load({ locals }) {
  return {
    site: locals.site,
    isJishouHost: locals.isJishouHost,
    jishouPrefix: locals.site === 'jishou' && !locals.isJishouHost ? '/jishou' : '',
    auth: locals.auth,
    jsqAuth: locals.jsqAuth
  };
}
