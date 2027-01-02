import { fail, redirect } from '@sveltejs/kit';
import { one, query, mysqlDate } from '#lib/server/db.js';
import { transaction } from '#lib/server/db.js';
import { saveUpload } from '#lib/server/uploads.js';

export async function load({ locals }) {
  const user = locals.jsqAuth?.user;
  if (!user) throw redirect(303, locals.isJishouHost ? '/auth' : '/jishou/auth');
  const rules = await query('SELECT category, market_low, market_high FROM jsq_price_rules ORDER BY category ASC');
  return { user, rules };
}

export const actions = {
  default: async ({ request, locals }) => {
    const user = locals.jsqAuth?.user;
    if (!user) throw redirect(303, locals.isJishouHost ? '/auth' : '/jishou/auth');
    const form = await request.formData();
    const get = (key) => String(form.get(key) || '').trim();
    const category = get('category');
    const spec = get('spec');
    const quantity = Number(get('quantity'));
    const price = Number(get('price'));
    const city = get('city');
    const location = get('location');
    const description = get('description');
    const scenes = form.getAll('scene').map((v) => String(v)).filter(Boolean);
    if (!category || !spec || !city || !location || !description) return fail(400, { error: '请填写品类、规格、城市、仓库和货物说明。', values: Object.fromEntries(form) });
    if (!Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(price) || price <= 0) return fail(400, { error: '数量和价格需为大于 0 的数字。', values: Object.fromEntries(form) });
    const rule = await one('SELECT * FROM jsq_price_rules WHERE category = ?', [category]);
    if (!rule) return fail(400, { error: '该品类暂无价格参考，暂时不能发布。', values: Object.fromEntries(form) });
    const mid = (Number(rule.market_low) + Number(rule.market_high)) / 2;
    const priceCheck = price < Number(rule.market_low) * Number(rule.explainable_ratio) ? 'abnormal' : price < Number(rule.market_low) ? 'low' : 'normal';
    if (priceCheck === 'abnormal' && !get('priceReason')) return fail(400, { error: '价格明显低于市场参考，请填写低价原因。', values: Object.fromEntries(form) });

    const now = new Date();
    const isVip = user.vipExpiresAt ? new Date(user.vipExpiresAt).getTime() > Date.now() : false;
    const expiresAt = new Date(now.getTime() + (isVip ? 90 : 30) * 86400000);
    const needsPriceReason = priceCheck === 'low' && !get('priceReason');
    const status = priceCheck === 'abnormal' || needsPriceReason ? 'blocked' : 'active';
    const blockedReason = priceCheck === 'abnormal' ? '价格明显低于市场参考，待运营复核' : needsPriceReason ? '当前报价低于参考区间，请补充低价原因后申诉' : '';
    const images = [];
    for (const file of form.getAll('images')) {
      if (!file || typeof file === 'string' || !file.size) continue;
      try { images.push((await saveUpload(file)).url); }
      catch (error) { return fail(400, { error: error?.message || '图片上传失败。', values: Object.fromEntries(form) }); }
    }
    let listingId;
    await transaction(async (connection) => {
      const [result] = await connection.query(`INSERT INTO jsq_listings
        (seller_id, zone, status, category, spec, diameter, length, material_grade, quantity, unit, price, city, location, scene_tags, storage_duration, rust_level, rust_description, shape_description, mixed_specs, is_new, has_warranty, has_id_mark, can_inspect, can_small_trial, price_reason, negotiable, pickup_required, contact_phone, contact_wechat, description, images, price_ref_low, price_ref_high, price_ref_mid, price_deviation, price_check, blocked_reason, appeal_text, appeal_result, views, created_at, updated_at, published_at, expires_at)
        VALUES (?, 'urgent', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
        user.id, status, category, spec, get('diameter'), get('length'), get('materialGrade'), quantity, '吨', price, city, location, JSON.stringify(scenes), get('storageDuration'), get('rustLevel'), get('rustDescription'), get('shapeDescription'), 0, 0, get('hasWarranty') ? 1 : 0, get('hasIdMark') ? 1 : 0, get('canInspect') ? 1 : 0, get('canSmallTrial') ? 1 : 0, get('priceReason'), 1, 0, get('contactPhone') || user.phone || '', get('contactWechat'), description, JSON.stringify(images), rule.market_low, rule.market_high, mid, Math.round(((price - mid) / mid) * 10000) / 100, priceCheck, blockedReason, '', '', 0, mysqlDate(now), mysqlDate(now), mysqlDate(now), mysqlDate(expiresAt)
      ]);
      listingId = Number(result.insertId);
      await connection.query("INSERT INTO jsq_listing_events (listing_id, seller_id, type, detail, created_at) VALUES (?, ?, 'published', '卖家发布急售货源', ?)", [listingId, user.id, mysqlDate(now)]);
    });
    throw redirect(303, (locals.isJishouHost ? '' : '/jishou') + '/listings/' + listingId);
  }
};
