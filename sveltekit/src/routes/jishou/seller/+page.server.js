import { redirect } from '@sveltejs/kit';
import { getSellerOverview } from '#lib/server/jishou.js';

export async function load({ locals }) {
  const user = locals.jsqAuth?.user;
  if (!user) throw redirect(303, locals.isJishouHost ? '/auth' : '/jishou/auth');
  const overview = await getSellerOverview(user.id);
  return { user, ...overview };
}
