import { error, fail, redirect } from '@sveltejs/kit';
import { one, query, mysqlDate } from '#lib/server/db.js';
import { saveUpload } from '#lib/server/uploads.js';

export async function load({ params, locals }) {
  const user = locals.jsqAuth?.user;
  if (!user) throw redirect(303, locals.isJishouHost ? '/auth' : '/jishou/auth');
  const listing = await one('SELECT * FROM jsq_listings WHERE id = ?', [Number(params.id)]);
  if (!listing) throw error(404, '货源不存在。');
  if (listing.seller_id !== user.id) throw error(403, '只能编辑自己的货源。');
  const rules = await query('SELECT category, market_low, market_high FROM jsq_price_rules ORDER BY category ASC');
  return { user, listing, rules };
}

export const actions = {
  default: async ({ request, locals, params }) => {
    const user = locals.jsqAuth?.user;
    if (!user) throw redirect(303, locals.isJishouHost ? '/auth' : '/jishou/auth');
    const listing = await one('SELECT * FROM jsq_listings WHERE id = ?', [Number(params.id)]);
    if (!listing) return fail(404, { error: '货源不存在。' });
    if (listing.seller_id !== user.id) return fail(403, { error: '只能编辑自己的货源。' });
    const form = await request.formData();
    const get = (key) => String(form.get(key) || '').trim();
    const category = get('category');
    const spec = get('spec');
    const quantity = Number(get('quantity'));
    const price = Number(get('price'));
    const city = get('city');
    const location = get('location');
    const description = get('description');
    const scenes = form.getAll('scene').map((value) => String(value)).filter(Boolean);
    if (!category || !spec || !city || !location || !description) return fail(400, { error: '请填写品类、规格、城市、仓库和货物说明。' });
    if (!Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(price) || price <= 0) return fail(400, { error: '数量和价格需为大于 0 的数字。' });
    const rule = await one('SELECT * FROM jsq_price_rules WHERE category = ?', [category]);
    if (!rule) return fail(400, { error: '该品类暂无价格参考，暂时不能保存。' });
    const mid = (Number(rule.market_low) + Number(rule.market_high)) / 2;
    const priceCheck = price < Number(rule.market_low) * Number(rule.explainable_ratio) ? 'abnormal' : price < Number(rule.market_low) ? 'low' : 'normal';
    const needsPriceReason = priceCheck === 'low' && !get('priceReason');
    if (priceCheck === 'abnormal' && !get('priceReason')) return fail(400, { error: '价格明显低于市场参考，请填写低价原因。' });
    const status = priceCheck === 'abnormal' || needsPriceReason ? 'blocked' : 'active';
    const blockedReason = priceCheck === 'abnormal' ? '价格明显低于市场参考，待运营复核' : needsPriceReason ? '当前报价低于参考区间，请补充低价原因后申诉' : '';
    const isVip = user.vipExpiresAt ? new Date(user.vipExpiresAt).getTime() > Date.now() : false;
    if (!['active', 'blocked', 'appealing'].includes(listing.status)) {
      const used = await one("SELECT COUNT(*) AS count FROM jsq_listings WHERE seller_id = ? AND status IN ('active','blocked','appealing') AND id <> ?", [user.id, listing.id]);
      if (Number(used.count) >= (isVip ? 20 : 3)) return fail(409, { error: '同时在售货源额度已用完，无法重新上架。' });
    }
    const existingImages = Array.isArray(listing.images) ? listing.images : [];
    const images = [...existingImages];
    for (const file of form.getAll('images')) {
      if (!file || typeof file === 'string' || !file.size) continue;
      try { images.push((await saveUpload(file)).url); }
      catch (err) { return fail(400, { error: err?.message || '图片上传失败。' }); }
    }
    const now = new Date();
    const expiresAt = new Date(now.getTime() + (isVip ? 90 : 30) * 86400000);
    await query(`UPDATE jsq_listings SET status = ?, category = ?, spec = ?, diameter = ?, length = ?, material_grade = ?, quantity = ?, price = ?, city = ?, location = ?, scene_tags = ?, storage_duration = ?, rust_level = ?, rust_description = ?, shape_description = ?, is_new = ?, has_warranty = ?, has_id_mark = ?, can_inspect = ?, can_small_trial = ?, price_reason = ?, contact_phone = ?, contact_wechat = ?, description = ?, images = ?, price_ref_low = ?, price_ref_high = ?, price_ref_mid = ?, price_deviation = ?, price_check = ?, blocked_reason = ?, appeal_text = '', appeal_result = '', appeal_at = NULL, appeal_reviewed_at = NULL, updated_at = ?, published_at = ?, expires_at = ? WHERE id = ? AND seller_id = ?`, [
      status, category, spec, get('diameter'), get('length'), get('materialGrade'), quantity, price, city, location, JSON.stringify(scenes), get('storageDuration'), get('rustLevel'), get('rustDescription'), get('shapeDescription'), 0, get('hasWarranty') ? 1 : 0, get('hasIdMark') ? 1 : 0, get('canInspect') ? 1 : 0, get('canSmallTrial') ? 1 : 0, get('priceReason'), get('contactPhone') || user.phone || '', get('contactWechat'), description, JSON.stringify(images), rule.market_low, rule.market_high, mid, Math.round(((price - mid) / mid) * 10000) / 100, priceCheck, blockedReason, mysqlDate(now), mysqlDate(now), mysqlDate(expiresAt), listing.id, user.id
    ]);
    await query("INSERT INTO jsq_listing_events (listing_id, seller_id, type, detail, old_price, new_price, created_at) VALUES (?, ?, 'updated', '卖家修改货源信息', ?, ?, ?)", [listing.id, listing.seller_id, listing.price, price, mysqlDate(now)]);
    if (Number(listing.price) !== price) await query("INSERT INTO jsq_listing_events (listing_id, seller_id, type, detail, old_price, new_price, created_at) VALUES (?, ?, 'price_changed', '卖家修改报价', ?, ?, ?)", [listing.id, listing.seller_id, listing.price, price, mysqlDate(now)]);
    throw redirect(303, (locals.isJishouHost ? '' : '/jishou') + '/listings/' + listing.id);
  }
};
