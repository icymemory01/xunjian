import { error, fail } from '@sveltejs/kit';
import { getListing } from '#lib/server/jishou.js';
import { one, query, mysqlDate } from '#lib/server/db.js';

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
  const favorite = user ? await one('SELECT 1 FROM jsq_favorites WHERE user_id = ? AND listing_id = ?', [user.id, listing.id]) : null;
  const contacted = user ? await one('SELECT 1 FROM jsq_contact_events WHERE buyer_id = ? AND listing_id = ?', [user.id, listing.id]) : null;
  const myInquiries = user ? await query('SELECT * FROM jsq_inquiries WHERE listing_id = ? AND buyer_id = ? ORDER BY created_at DESC LIMIT 20', [listing.id, user.id]) : [];
  return { listing, canManage, isOperator, user, favorite: Boolean(favorite), contacted: Boolean(contacted), myInquiries };
}

async function requireUser(locals) {
  return locals.jsqAuth?.user || null;
}

async function actionListing(locals, params) {
  const user = await requireUser(locals);
  if (!user) return { user: null, listing: null };
  const listing = await getListing(params.id);
  if (!listing || listing.status !== 'active') return { user, listing: null };
  return { user, listing };
}

async function addEvent(listing, type, detail) {
  await query('INSERT INTO jsq_listing_events (listing_id, seller_id, type, detail, created_at) VALUES (?, ?, ?, ?, ?)', [listing.id, listing.seller_id, type, detail, mysqlDate()]);
}

export const actions = {
  favorite: async ({ params, locals }) => {
    const { user, listing } = await actionListing(locals, params);
    if (!user) return fail(401, { error: '请先登录急售区账号。' });
    if (!listing) return fail(404, { error: '货源不存在或已下架。' });
    const existing = await one('SELECT 1 FROM jsq_favorites WHERE user_id = ? AND listing_id = ?', [user.id, listing.id]);
    if (existing) {
      await query('DELETE FROM jsq_favorites WHERE user_id = ? AND listing_id = ?', [user.id, listing.id]);
      return { message: '已取消收藏。' };
    }
    await query('INSERT INTO jsq_favorites (user_id, listing_id, created_at) VALUES (?, ?, ?)', [user.id, listing.id, mysqlDate()]);
    return { message: '已收藏该货源。' };
  },

  contact: async ({ params, locals }) => {
    const { user, listing } = await actionListing(locals, params);
    if (!user) return fail(401, { error: '请先登录急售区账号。' });
    if (!listing) return fail(404, { error: '货源不存在或已下架。' });
    if (listing.seller_id === user.id) return fail(409, { error: '这是你自己发布的货源。' });
    await query('INSERT INTO jsq_contact_events (listing_id, buyer_id, created_at) VALUES (?, ?, ?)', [listing.id, user.id, mysqlDate()]);
    return { message: '已记录联系卖家，请自行核验对方身份与货源。' };
  },

  inquiry: async ({ params, locals, request }) => {
    const { user, listing } = await actionListing(locals, params);
    if (!user) return fail(401, { error: '请先登录急售区账号。' });
    if (!listing) return fail(404, { error: '货源不存在或已下架。' });
    if (listing.seller_id === user.id) return fail(409, { error: '不能给自己的货源留言。' });
    const form = await request.formData();
    const kind = String(form.get('kind') || 'message');
    const message = String(form.get('message') || '').trim();
    if (kind !== 'message' && kind !== 'intent') return fail(400, { error: '留言类型无效。' });
    if (message.length < 2 || message.length > 500) return fail(400, { error: '留言内容需为 2-500 个字符。' });
    const quantity = kind === 'intent' ? Number(form.get('intentQuantity')) : null;
    const price = kind === 'intent' ? Number(form.get('intentPrice')) : null;
    await query('INSERT INTO jsq_inquiries (listing_id, buyer_id, seller_id, kind, message, intent_quantity, intent_price, seller_reply, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [listing.id, user.id, listing.seller_id, kind, message, Number.isFinite(quantity) && quantity > 0 ? quantity : null, Number.isFinite(price) && price > 0 ? price : null, '', 'open', mysqlDate()]);
    await addEvent(listing, 'inquiry_received', kind === 'intent' ? '收到买家意向' : '收到买家留言');
    return { message: kind === 'intent' ? '意向已发送给卖家。' : '留言已发送给卖家。' };
  },

  report: async ({ params, locals, request }) => {
    const { user, listing } = await actionListing(locals, params);
    if (!user) return fail(401, { error: '请先登录急售区账号。' });
    if (!listing) return fail(404, { error: '货源不存在或已下架。' });
    if (listing.seller_id === user.id) return fail(409, { error: '不能举报自己的货源。' });
    const form = await request.formData();
    const kind = String(form.get('kind') || 'report');
    const reason = String(form.get('reason') || '').trim().slice(0, 200);
    const detail = String(form.get('detail') || '').trim().slice(0, 500);
    if (kind !== 'report' && kind !== 'doubt') return fail(400, { error: '标记类型无效。' });
    if (kind === 'report' && !reason) return fail(400, { error: '请填写举报原因。' });
    const existing = await one("SELECT id FROM jsq_reports WHERE listing_id = ? AND reporter_id = ? AND kind = ? AND status = 'open' LIMIT 1", [listing.id, user.id, kind]);
    if (existing) return { message: kind === 'doubt' ? '你已标记过该货源信息存疑。' : '你已提交过举报，正在等待运营处理。' };
    await query('INSERT INTO jsq_reports (listing_id, reporter_id, kind, reason, detail, status, resolution, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [listing.id, user.id, kind, reason, detail, 'open', '', mysqlDate()]);
    await addEvent(listing, kind === 'doubt' ? 'doubt_marked' : 'reported', kind === 'doubt' ? '被标记信息存疑' : '被举报：' + reason);
    return { message: kind === 'doubt' ? '已标记信息存疑，等待运营核验。' : '举报已提交，等待运营处理。' };
  }
};
