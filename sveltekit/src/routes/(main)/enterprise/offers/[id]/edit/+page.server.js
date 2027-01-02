import { error, fail, redirect } from '@sveltejs/kit';
import { getState, updateStateItem } from '#lib/server/state.js';
import { saveUpload } from '#lib/server/uploads.js';
import { nowIso } from '#lib/server/db.js';
import XUNJIAN from '#lib/data.js';

function requireLeader(locals) {
  const user = locals.auth?.user;
  if (!user) throw redirect(303, '/auth');
  if (!user.enterpriseId || user.role !== 'enterprise' || user.enterprise?.status !== 'active' || user.membershipStatus !== 'active') throw redirect(303, '/enterprise');
  return user;
}

async function findOffer(user, id) {
  const state = await getState();
  const supplier = state.suppliers.find((item) => item.ownerId === user.workspaceId);
  const offer = supplier?.offers?.find((item) => item.id === id);
  return { supplier, offer };
}

export async function load({ params, locals }) {
  const user = requireLeader(locals);
  const { supplier, offer } = await findOffer(user, params.id);
  if (!supplier || !offer) throw error(404, '货源不存在。');
  return { user, supplier, offer };
}

function round(value, digits = 3) {
  const factor = 10 ** digits;
  return Math.round(Number(value) * factor) / factor;
}

export const actions = {
  default: async ({ request, locals, params }) => {
    const user = requireLeader(locals);
    const { supplier, offer } = await findOffer(user, params.id);
    if (!supplier || !offer) return fail(404, { error: '货源不存在。' });
    const form = await request.formData();
    const get = (key) => String(form.get(key) || '').trim();
    const category = get('category');
    const spec = get('spec');
    const listingType = get('listingType') || 'normal';
    const qualityGrade = get('qualityGrade') || 'B';
    const capacity = Number(get('capacity'));
    const cost = Number(get('cost'));
    const price = Number(get('price'));
    const leadDays = Number(get('days'));
    if (!XUNJIAN.catalog[category] || !spec) return fail(400, { error: '请选择材料品类并填写规格。' });
    if (!Number.isFinite(capacity) || capacity <= 0 || !Number.isFinite(cost) || cost < 0 || !Number.isFinite(price) || price <= 0) return fail(400, { error: '请填写有效的可供数量、成本价和报价。' });
    if (!Number.isFinite(leadDays) || leadDays < 0) return fail(400, { error: '请填写有效的预计交期。' });
    if (listingType === 'urgent' && (!get('urgentReason') || !get('batchNo') || !get('warehouse') || !get('usageNote'))) return fail(400, { error: '急售货源需填写急售原因、批次、仓库和适用说明。' });
    const duplicate = (supplier.offers || []).some((item) => item && item.id !== offer.id && item.reviewStatus !== 'rejected' && item.category === category && String(item.spec || '').trim().toLowerCase() === spec.trim().toLowerCase());
    if (duplicate) return fail(409, { error: '已存在相同品类和规格的有效货源挂单。' });
    const images = Array.isArray(offer.images) ? [...offer.images] : [];
    for (const file of form.getAll('image')) {
      if (!file || typeof file === 'string' || !file.size) continue;
      try { images.push((await saveUpload(file)).url); }
      catch (err) { return fail(400, { error: err?.message || '图片上传失败。' }); }
    }
    const now = nowIso();
    const next = {
      ...offer, category, spec, listingType, qualityGrade, cost: round(cost, 2), price: round(price, 2), capacity: round(capacity), leadDays: Math.round(leadDays),
      note: get('note') || '月供 ' + capacity + ' ' + XUNJIAN.catalog[category].unit, images, batchNo: get('batchNo'), warehouse: get('warehouse'),
      urgentReason: get('urgentReason'), productionDate: get('productionDate'), usageNote: get('usageNote'), testReport: get('testReport'),
      reviewStatus: 'pending', reviewNote: '', reviewedAt: null, updatedAt: now
    };
    await updateStateItem('suppliers', supplier.id, (item) => ({ ...item, offers: (item.offers || []).map((entry) => entry.id === offer.id ? next : entry) }));
    throw redirect(303, '/enterprise');
  }
};
