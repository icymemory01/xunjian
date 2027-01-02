import { error } from '@sveltejs/kit';
import { getListing } from '#lib/server/jishou.js';
import { query } from '#lib/server/db.js';

export async function load({ params, locals }) {
  const listing = await getListing(params.id);
  if (!listing) throw error(404, '货源不存在');
  const user = locals.jsqAuth?.user || null;
  const rawUser = locals.jsqAuth?.rawUser || null;
  const isOperator = Number(rawUser?.is_operator) === 1 || Boolean(user?.isAdmin) || Boolean(user?.isSuperAdmin);
  const canManage = Boolean(user && (user.id === listing.seller_id || isOperator));
  if (listing.status !== 'active' && !canManage) throw error(404, '货源暂不可见');
  if (listing.status === 'active') {
    await query('UPDATE jsq_listings SET views = views + 1 WHERE id = ?', [listing.id]);
    listing.views += 1;
  }
  return { listing, canManage, isOperator, user };
}
