import { fail, redirect } from '@sveltejs/kit';
import { getOperatorQueues } from '#lib/server/jishou.js';
import { one, query, mysqlDate } from '#lib/server/db.js';

export async function load({ locals }) {
  const user = locals.jsqAuth?.user;
  const raw = locals.jsqAuth?.rawUser;
  const allowed = Boolean(user?.isOperator || user?.isAdmin || user?.isSuperAdmin || Number(raw?.is_operator) === 1);
  if (!user) throw redirect(303, locals.isJishouHost ? '/auth' : '/jishou/auth');
  if (!allowed) throw redirect(303, locals.isJishouHost ? '/' : '/jishou');
  return { queues: await getOperatorQueues(), user };
}

function operator(event) {
  const raw = event.locals.jsqAuth?.rawUser;
  const user = event.locals.jsqAuth?.user;
  if (!user) return null;
  if (!(user.isAdmin || user.isSuperAdmin || Number(raw?.is_operator) === 1)) return null;
  return { id: user.id, ...raw };
}

async function event(listing, type, detail) {
  await query('INSERT INTO jsq_listing_events (listing_id, seller_id, type, detail, created_at) VALUES (?, ?, ?, ?, ?)', [listing.id, listing.seller_id, type, detail, mysqlDate()]);
}

function evaluatePrice(rule, price, reason) {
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
    blockedReason: check === 'abnormal' ? '行情参考区间已更新：当前报价低于可解释下限，请提交申诉说明。' : blocked ? '行情参考区间已更新：当前报价低于参考区间，请补充低价原因后申诉。' : ''
  };
}

export const actions = {
  approveAppeal: async (ev) => {
    const user = operator(ev);
    if (!user) return fail(403, { error: '仅运营账号可以处理申诉。' });
    const form = await ev.request.formData();
    const id = Number(form.get('id'));
    const listing = await one('SELECT * FROM jsq_listings WHERE id = ?', [id]);
    if (!listing) return fail(404, { error: '货源不存在。' });
    if (listing.status !== 'appealing') return fail(409, { error: '只有申诉中的货源可以恢复上架。' });
    const seller = await one('SELECT * FROM users WHERE id = ?', [listing.seller_id]);
    const isVip = seller?.vip_expires_at && new Date(seller.vip_expires_at).getTime() > Date.now();
    const now = new Date();
    const newExpiry = new Date(now.getTime() + (isVip ? 90 : 30) * 86400000);
    const oldExpiry = listing.expires_at ? new Date(listing.expires_at) : null;
    const expires = oldExpiry && oldExpiry.getTime() > newExpiry.getTime() ? oldExpiry : newExpiry;
    await query("UPDATE jsq_listings SET status = 'active', appeal_result = 'approved', appeal_reviewed_at = ?, appeal_reviewed_by = ?, expires_at = ?, updated_at = ? WHERE id = ?", [mysqlDate(now), user.id, mysqlDate(expires), mysqlDate(now), id]);
    await event(listing, 'appeal_approved', '运营复核通过申诉，恢复上架');
    return { message: '申诉通过，货源已恢复上架。' };
  },

  rejectAppeal: async (ev) => {
    const user = operator(ev);
    if (!user) return fail(403, { error: '仅运营账号可以处理申诉。' });
    const form = await ev.request.formData();
    const id = Number(form.get('id'));
    const note = String(form.get('note') || '').trim().slice(0, 300) || '申诉说明不足以解释异常低价，维持拦截并下架';
    const listing = await one('SELECT * FROM jsq_listings WHERE id = ?', [id]);
    if (!listing) return fail(404, { error: '货源不存在。' });
    if (listing.status !== 'appealing') return fail(409, { error: '只有申诉中的货源可以驳回申诉。' });
    const now = mysqlDate();
    await query("UPDATE jsq_listings SET status = 'offline', appeal_result = 'rejected', appeal_reviewed_at = ?, appeal_reviewed_by = ?, updated_at = ? WHERE id = ?", [now, user.id, now, id]);
    await event(listing, 'appeal_rejected', note);
    await query("INSERT INTO jsq_credit_events (seller_id, listing_id, type, points, detail, created_by, created_at) VALUES (?, ?, 'violation', 5, ?, ?, ?)", [listing.seller_id, id, '异常低价申诉未通过：' + note, user.id, now]);
    return { message: '申诉已驳回，货源下架并记入信用档案。' };
  },

  offline: async (ev) => {
    const user = operator(ev);
    if (!user) return fail(403, { error: '仅运营账号可以强制下架。' });
    const form = await ev.request.formData();
    const id = Number(form.get('id'));
    const reason = String(form.get('reason') || '').trim();
    if (reason.length < 2) return fail(400, { error: '请填写下架原因。' });
    const listing = await one('SELECT * FROM jsq_listings WHERE id = ?', [id]);
    if (!listing) return fail(404, { error: '货源不存在。' });
    if (listing.status !== 'active') return fail(409, { error: '只有已上架的货源可以强制下架。' });
    await query("UPDATE jsq_listings SET status = 'offline', updated_at = ? WHERE id = ?", [mysqlDate(), id]);
    await event(listing, 'offline_operator', reason);
    return { message: '货源已强制下架并记录原因。' };
  },

  resolveReport: async (ev) => {
    const user = operator(ev);
    if (!user) return fail(403, { error: '仅运营账号可以处理举报。' });
    const form = await ev.request.formData();
    const id = Number(form.get('id'));
    const action = String(form.get('action') || 'confirm');
    const note = String(form.get('note') || '').trim().slice(0, 300);
    const report = await one('SELECT * FROM jsq_reports WHERE id = ?', [id]);
    if (!report) return fail(404, { error: '举报记录不存在。' });
    if (report.status !== 'open') return fail(409, { error: '该举报已处理。' });
    const now = mysqlDate();
    if (action === 'dismiss') {
      await query("UPDATE jsq_reports SET status = 'dismissed', resolution = ?, resolved_by = ?, resolved_at = ? WHERE id = ?", [note || '经核验未发现违规', user.id, now, id]);
      return { message: '已驳回该举报 / 存疑标记。' };
    }
    const listing = await one('SELECT * FROM jsq_listings WHERE id = ?', [report.listing_id]);
    if (!listing) return fail(404, { error: '关联货源不存在。' });
    const points = Math.max(1, Math.min(30, Number(form.get('points') || 12)));
    await query("UPDATE jsq_reports SET status = 'resolved', resolution = ?, resolved_by = ?, resolved_at = ? WHERE id = ?", [note || '经核验成立', user.id, now, id]);
    await query("UPDATE jsq_listings SET status = 'offline', updated_at = ? WHERE id = ?", [now, report.listing_id]);
    await event(listing, 'report_confirmed', '举报核验成立：' + (report.reason || report.detail || '未填写'));
    await query("INSERT INTO jsq_credit_events (seller_id, listing_id, type, points, detail, created_by, created_at) VALUES (?, ?, 'violation', ?, ?, ?, ?)", [listing.seller_id, report.listing_id, points, ('举报/存疑核验成立：' + (report.reason || report.detail || '未填写') + '；' + note).slice(0, 500), user.id, now]);
    return { message: '举报成立：货源已下架并记入卖家信用档案。' };
  },

  approveVip: async (ev) => {
    const user = operator(ev);
    if (!user) return fail(403, { error: '仅运营账号可以审批 VIP。' });
    const form = await ev.request.formData();
    const id = Number(form.get('id'));
    const request = await one('SELECT * FROM jsq_vip_requests WHERE id = ?', [id]);
    if (!request) return fail(404, { error: 'VIP 申请不存在。' });
    if (request.status !== 'pending') return fail(409, { error: '该申请已处理。' });
    const seller = await one('SELECT * FROM users WHERE id = ?', [request.seller_id]);
    if (!seller) return fail(404, { error: '卖家不存在。' });
    const now = new Date();
    const base = seller.vip_expires_at && new Date(seller.vip_expires_at).getTime() > now.getTime() ? new Date(seller.vip_expires_at) : now;
    const expires = new Date(base.getTime() + 90 * 86400000);
    await query('UPDATE users SET vip_expires_at = ?, updated_at = ? WHERE id = ?', [mysqlDate(expires), mysqlDate(now), seller.id]);
    await query("UPDATE jsq_vip_requests SET status = 'approved', reviewed_by = ?, reviewed_at = ?, review_note = '已开通 90 天 VIP 信息服务' WHERE id = ?", [user.id, mysqlDate(now), id]);
    return { message: 'VIP 已开通。' };
  },

  rejectVip: async (ev) => {
    const user = operator(ev);
    if (!user) return fail(403, { error: '仅运营账号可以审批 VIP。' });
    const form = await ev.request.formData();
    const id = Number(form.get('id'));
    const note = String(form.get('note') || '').trim().slice(0, 300) || '暂未通过';
    const request = await one('SELECT * FROM jsq_vip_requests WHERE id = ?', [id]);
    if (!request) return fail(404, { error: 'VIP 申请不存在。' });
    if (request.status !== 'pending') return fail(409, { error: '该申请已处理。' });
    await query("UPDATE jsq_vip_requests SET status = 'rejected', reviewed_by = ?, reviewed_at = ?, review_note = ? WHERE id = ?", [user.id, mysqlDate(), note, id]);
    return { message: 'VIP 申请已驳回。' };
  },

  addViolation: async (ev) => {
    const user = operator(ev);
    if (!user) return fail(403, { error: '仅运营账号可以记录卖家违规。' });
    const form = await ev.request.formData();
    const sellerId = String(form.get('sellerId') || '');
    const reason = String(form.get('reason') || '').trim().slice(0, 300);
    const points = Math.max(1, Math.min(30, Number(form.get('points') || 10)));
    if (reason.length < 2) return fail(400, { error: '请填写违规原因。' });
    const seller = await one('SELECT * FROM users WHERE id = ?', [sellerId]);
    if (!seller) return fail(404, { error: '卖家不存在。' });
    if (Number(seller.is_operator) === 1 || Number(seller.is_admin) === 1 || Number(seller.is_super_admin) === 1) return fail(400, { error: '不能给运营账号记录卖家违规。' });
    await query("INSERT INTO jsq_credit_events (seller_id, listing_id, type, points, detail, created_by, created_at) VALUES (?, NULL, 'violation', ?, ?, ?, ?)", [sellerId, points, reason, user.id, mysqlDate()]);
    return { message: '已记录卖家违规（扣 ' + points + ' 分）。' };
  },

  updatePriceRule: async (ev) => {
    const user = operator(ev);
    if (!user) return fail(403, { error: '仅运营账号可以更新行情规则。' });
    const form = await ev.request.formData();
    const id = Number(form.get('id'));
    const low = Number(form.get('market_low'));
    const high = Number(form.get('market_high'));
    const ratio = Number(form.get('explainable_ratio'));
    const note = String(form.get('note') || '').trim().slice(0, 200);
    if (!Number.isFinite(low) || !Number.isFinite(high) || low < 1 || high < 1) return fail(400, { error: '参考区间需为大于 0 的数字。' });
    if (high <= low) return fail(400, { error: '参考区间上限必须大于下限。' });
    if (!Number.isFinite(ratio) || ratio < 0.3 || ratio > 0.9) return fail(400, { error: '可解释比例需在 0.3-0.9 之间。' });
    const rule = await one('SELECT * FROM jsq_price_rules WHERE id = ?', [id]);
    if (!rule) return fail(404, { error: '行情规则不存在。' });
    const now = new Date();
    await query('UPDATE jsq_price_rules SET market_low = ?, market_high = ?, explainable_ratio = ?, note = ?, updated_by = ?, updated_at = ? WHERE id = ?', [low, high, ratio, note, user.id, mysqlDate(now), id]);
    const active = await query("SELECT id, seller_id, price, price_reason FROM jsq_listings WHERE category = ? AND status = 'active'", [rule.category]);
    let blockedCount = 0;
    for (const listing of active) {
      const evaluated = evaluatePrice({ market_low: low, market_high: high, explainable_ratio: ratio }, Number(listing.price), listing.price_reason);
      await query('UPDATE jsq_listings SET price_ref_low = ?, price_ref_high = ?, price_ref_mid = ?, price_deviation = ?, price_check = ?, status = ?, blocked_reason = ?, updated_at = ? WHERE id = ?', [evaluated.low, evaluated.high, evaluated.mid, evaluated.deviation, evaluated.check, evaluated.status, evaluated.blockedReason, mysqlDate(now), listing.id]);
      if (evaluated.status === 'blocked') {
        blockedCount += 1;
        await event({ id: listing.id, seller_id: listing.seller_id }, 'auto_blocked', evaluated.blockedReason);
      }
    }
    return { message: '行情规则已更新，重新核对 ' + active.length + ' 条在售货源，其中 ' + blockedCount + ' 条进入拦截。' };
  }
};
