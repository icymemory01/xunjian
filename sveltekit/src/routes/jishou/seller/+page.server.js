import { fail, redirect } from '@sveltejs/kit';
import { getSellerOverview } from '#lib/server/jishou.js';
import { one, query, mysqlDate } from '#lib/server/db.js';

export async function load({ locals }) {
  const user = locals.jsqAuth?.user;
  if (!user) throw redirect(303, locals.isJishouHost ? '/auth' : '/jishou/auth');
  const overview = await getSellerOverview(user.id);
  return { user, ...overview };
}

function actor(event) {
  return event.locals.jsqAuth?.user || null;
}

async function ownedListing(event, id) {
  const user = actor(event);
  if (!user) return { user: null, listing: null };
  const listing = await one('SELECT * FROM jsq_listings WHERE id = ?', [Number(id)]);
  if (!listing || listing.seller_id !== user.id) return { user, listing: null };
  return { user, listing };
}

function priceEvaluation(rule, price, reason) {
  const low = Number(rule.market_low);
  const high = Number(rule.market_high);
  const mid = (low + high) / 2;
  const check = price < low * Number(rule.explainable_ratio) ? 'abnormal' : price < low ? 'low' : 'normal';
  const blocked = check === 'abnormal' || (check === 'low' && !String(reason || '').trim());
  return {
    low, high, mid,
    deviation: Math.round(((price - mid) / mid) * 10000) / 100,
    check,
    status: blocked ? 'blocked' : 'active',
    blockedReason: check === 'abnormal' ? '行情参考区间已更新：当前报价低于可解释下限，请提交申诉说明。' : blocked ? '当前报价低于参考区间，请补充低价原因后申诉。' : ''
  };
}

export const actions = {
  replyInquiry: async (event) => {
    const user = actor(event);
    if (!user) return fail(401, { error: '请先登录。' });
    const form = await event.request.formData();
    const id = Number(form.get('id'));
    const reply = String(form.get('reply') || '').trim();
    if (reply.length < 2 || reply.length > 1000) return fail(400, { error: '回复内容需为 2-1000 个字符。' });
    const inquiry = await one('SELECT * FROM jsq_inquiries WHERE id = ?', [id]);
    if (!inquiry) return fail(404, { error: '咨询不存在。' });
    if (inquiry.seller_id !== user.id) return fail(403, { error: '只能回复发给自己的咨询。' });
    await query("UPDATE jsq_inquiries SET seller_reply = ?, status = 'replied', replied_at = COALESCE(replied_at, ?) WHERE id = ?", [reply, mysqlDate(), id]);
    return { message: '回复已发送给买家。' };
  },

  vipApply: async (event) => {
    const user = actor(event);
    if (!user) return fail(401, { error: '请先登录。' });
    if (user.isOperator || user.isAdmin) return fail(403, { error: '运营账号不能申请卖家 VIP 服务。' });
    const form = await event.request.formData();
    const note = String(form.get('note') || '').trim().slice(0, 300);
    const existing = await one("SELECT id FROM jsq_vip_requests WHERE seller_id = ? AND status = 'pending' LIMIT 1", [user.id]);
    if (existing) return fail(409, { error: '你已有待运营审核的 VIP 申请。' });
    await query("INSERT INTO jsq_vip_requests (seller_id, note, status, created_at) VALUES (?, ?, 'pending', ?)", [user.id, note, mysqlDate()]);
    return { message: 'VIP 信息服务申请已提交，等待平台运营审核。' };
  },

  offline: async (event) => {
    const form = await event.request.formData();
    const { listing } = await ownedListing(event, form.get('listingId'));
    if (!listing) return fail(404, { error: '货源不存在。' });
    if (listing.status !== 'active') return fail(409, { error: '只有已上架的货源可以下架。' });
    await query("UPDATE jsq_listings SET status = 'offline', updated_at = ? WHERE id = ?", [mysqlDate(), listing.id]);
    await query("INSERT INTO jsq_listing_events (listing_id, seller_id, type, detail, created_at) VALUES (?, ?, 'offline_seller', '卖家主动下架', ?)", [listing.id, listing.seller_id, mysqlDate()]);
    return { message: '货源已下架。' };
  },

  appeal: async (event) => {
    const form = await event.request.formData();
    const { listing } = await ownedListing(event, form.get('listingId'));
    if (!listing) return fail(404, { error: '货源不存在。' });
    if (listing.status !== 'blocked') return fail(409, { error: '只有被拦截的货源需要提交申诉说明。' });
    const message = String(form.get('message') || '').trim();
    if (message.length < 10 || message.length > 500) return fail(400, { error: '申诉说明需为 10-500 个字符。' });
    const now = mysqlDate();
    await query("UPDATE jsq_listings SET status = 'appealing', appeal_text = ?, appeal_at = ?, appeal_result = '', updated_at = ? WHERE id = ?", [message, now, now, listing.id]);
    await query("INSERT INTO jsq_listing_events (listing_id, seller_id, type, detail, created_at) VALUES (?, ?, 'appeal_submitted', ?, ?)", [listing.id, listing.seller_id, message, now]);
    return { message: '申诉已提交，等待平台运营复核。' };
  },

  renew: async (event) => {
    const form = await event.request.formData();
    const { listing } = await ownedListing(event, form.get('listingId'));
    if (!listing) return fail(404, { error: '货源不存在。' });
    if (!['offline', 'expired'].includes(listing.status)) return fail(409, { error: '只有已下架或已过期的货源可以重新上架。' });
    const user = actor(event);
    const raw = event.locals.jsqAuth?.rawUser || {};
    const isVip = user.vipExpiresAt ? new Date(user.vipExpiresAt).getTime() > Date.now() : false;
    const used = await one("SELECT COUNT(*) AS count FROM jsq_listings WHERE seller_id = ? AND status IN ('active','blocked','appealing')", [user.id]);
    if (Number(used.count) >= (isVip ? 20 : 3)) return fail(409, { error: '同时在售货源额度已用完，无法重新上架。' });
    const rule = await one('SELECT * FROM jsq_price_rules WHERE category = ?', [listing.category]);
    if (!rule) return fail(400, { error: '该品类暂无价格参考，暂时不能重新上架。' });
    const evaluation = priceEvaluation(rule, Number(listing.price), listing.price_reason);
    const now = new Date();
    const expires = new Date(now.getTime() + (isVip ? 90 : 30) * 86400000);
    await query(`UPDATE jsq_listings SET status = ?, blocked_reason = ?, updated_at = ?, published_at = ?, expires_at = ?,
      price_ref_low = ?, price_ref_high = ?, price_ref_mid = ?, price_deviation = ?, price_check = ?,
      appeal_text = '', appeal_result = '', appeal_at = NULL, appeal_reviewed_at = NULL, appeal_reviewed_by = NULL
      WHERE id = ? AND seller_id = ?`, [evaluation.status, evaluation.blockedReason, mysqlDate(now), mysqlDate(now), mysqlDate(expires), evaluation.low, evaluation.high, evaluation.mid, evaluation.deviation, evaluation.check, listing.id, raw.id || user.id]);
    await query("INSERT INTO jsq_listing_events (listing_id, seller_id, type, detail, created_at) VALUES (?, ?, 'renewed', '重新上架/续期', ?)", [listing.id, listing.seller_id, mysqlDate(now)]);
    return { message: evaluation.status === 'active' ? '货源已重新上架。' : '按当前行情规则，该报价已进入拦截区间，请在卖家中心提交申诉。' };
  }
};
