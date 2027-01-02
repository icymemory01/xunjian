import crypto from 'node:crypto';
import { error, fail, redirect } from '@sveltejs/kit';
import { getState } from '#lib/server/state.js';
import { transaction, nowIso } from '#lib/server/db.js';

function calculateOfferMatches(state, project) {
  const offers = state.suppliers
    .filter((s) => s.verified && s.ownerId !== project.ownerId)
    .flatMap((supplier) => (supplier.offers || [])
      .filter((offer) => offer.reviewStatus === 'approved')
      .map((offer) => ({ ...offer, supplierId: supplier.id, supplierName: supplier.name, supplierCity: supplier.city, supplierDistrict: supplier.district })));
  const matched = {};
  for (const material of project.materials || []) {
    const projectType = project.procurementType || 'normal';
    matched[material.id] = offers.filter((offer) => {
      if (offer.category !== material.category) return false;
      if (offer.listingType !== projectType) return false;
      if (project.riskLevel === 'high' && (offer.listingType === 'urgent' || offer.qualityGrade === 'C')) return false;
      return true;
    }).sort((a, b) => Number(b.capacity || 0) - Number(a.capacity || 0)).slice(0, 4);
  }
  return matched;
}

export async function load({ params, locals }) {
  const state = await getState();
  const project = state.projects.find((p) => p.id === params.id);
  if (!project) throw error(404, '项目不存在');
  const auth = locals.auth;
  const workspaceId = auth?.user?.workspaceId;
  const canManage = Boolean(auth?.user?.isAdmin || (workspaceId && project.ownerId === workspaceId));
  if (!project.verified && !canManage) throw error(404, '项目尚未通过核验');

  const quotes = state.quotes.filter((q) => q.projectId === project.id);
  const dealList = state.deals.filter((d) => d.projectId === project.id);
  const supplierMap = Object.fromEntries(state.suppliers.map((s) => [s.id, s]));
  const matched = calculateOfferMatches(state, project);
  return { project, quotes, deals: dealList, matched, canManage, supplierMap, user: auth?.user || null };
}

function round(value, digits = 3) {
  const factor = 10 ** digits;
  return Math.round(Number(value) * factor) / factor;
}

export const actions = {
  quote: async ({ request, locals, params }) => {
    const user = locals.auth?.user;
    if (!user || !user.workspaceId || user.role !== 'enterprise') return fail(401, { error: '只有已生效的企业账号可以提交报价。' });
    const form = await request.formData();
    const materialId = String(form.get('materialId') || '');
    const supplierId = String(form.get('supplierId') || '');
    const offerId = String(form.get('offerId') || '');
    const quantity = Number(form.get('quantity'));
    const price = Number(form.get('price'));
    const leadDays = Number(form.get('leadDays'));
    if (!Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(price) || price <= 0 || !Number.isFinite(leadDays) || leadDays < 0) return fail(400, { error: '请填写有效的报价数量、单价和交期。' });
    const state = await getState();
    const project = state.projects.find((p) => p.id === params.id);
    if (!project || !project.verified) return fail(404, { error: '项目不存在或尚未核验。' });
    const material = (project.materials || []).find((m) => m.id === materialId);
    if (!material) return fail(404, { error: '材料需求不存在。' });
    const supplier = state.suppliers.find((s) => s.id === supplierId);
    if (!supplier || supplier.ownerId !== user.workspaceId) return fail(403, { error: '只能为自己企业的已核验货源报价。' });
    const offer = (supplier.offers || []).find((o) => o.id === offerId && o.reviewStatus === 'approved');
    if (!offer) return fail(404, { error: '货源不存在或尚未审核通过。' });
    const remaining = round(Number(material.quantity) - Number(material.locked || 0));
    if (quantity > remaining + 0.0001) return fail(400, { error: '报价数量不能超过项目当前还差数量。' });
    const now = nowIso();
    const existing = state.quotes.find((q) => q.projectId === project.id && q.materialId === material.id && q.supplierId === supplier.id && q.offerId === offer.id && q.ownerId === user.workspaceId && q.status === '已报价');
    const quote = {
      id: existing?.id || 'quote-' + crypto.randomBytes(8).toString('hex'),
      projectId: project.id,
      materialId: material.id,
      supplierId: supplier.id,
      offerId: offer.id,
      ownerId: user.workspaceId,
      createdBy: existing?.createdBy || user.id,
      createdByName: existing?.createdByName || user.name,
      category: offer.category,
      spec: offer.spec,
      unit: material.unit || '吨',
      listingType: offer.listingType,
      qualityGrade: offer.qualityGrade,
      price: round(price, 2),
      quantity: round(quantity, 3),
      leadDays: Math.round(leadDays),
      note: String(form.get('note') || '').trim(),
      status: '已报价',
      createdAt: existing?.createdAt || now,
      updatedAt: now
    };
    if (existing) {
      await transaction(async (connection) => {
        const [rows] = await connection.query('SELECT position FROM quotes WHERE id = ?', [existing.id]);
        if (rows[0]) await connection.query('UPDATE quotes SET data = ? WHERE id = ?', [JSON.stringify(quote), existing.id]);
        else await connection.query('INSERT INTO quotes (id, position, data) VALUES (?, ?, ?)', [quote.id, Number(rows[0]?.position || 0), JSON.stringify(quote)]);
      });
    } else {
      await transaction(async (connection) => {
        const [rows] = await connection.query('SELECT COALESCE(MAX(position), -1) AS maxPosition FROM quotes');
        await connection.query('INSERT INTO quotes (id, position, data) VALUES (?, ?, ?)', [quote.id, Number(rows[0].maxPosition) + 1, JSON.stringify(quote)]);
      });
    }
    return { message: existing ? '报价已更新。' : '报价已提交，项目方可在项目详情中查看。' };
  },

  deleteProject: async ({ locals, params }) => {
    const user = locals.auth?.user;
    if (!user) return fail(401, { error: '请先登录。' });
    const state = await getState();
    const project = state.projects.find((p) => p.id === params.id);
    if (!project) return fail(404, { error: '项目不存在。' });
    const canManage = Boolean(user.isAdmin || (user.workspaceId && project.ownerId === user.workspaceId));
    if (!canManage) return fail(403, { error: '只有项目发布方或平台管理员可以移除项目。' });
    if (!user.isAdmin && (project.verified || !project.createdByUser)) return fail(409, { error: '账号只能移除自己提交的待核验项目。' });
    await transaction(async (connection) => {
      await connection.query('DELETE FROM projects WHERE id = ?', [project.id]);
      await connection.query("DELETE FROM deals WHERE JSON_UNQUOTE(JSON_EXTRACT(data, '$.projectId')) = ?", [project.id]);
      await connection.query("DELETE FROM quotes WHERE JSON_UNQUOTE(JSON_EXTRACT(data, '$.projectId')) = ?", [project.id]);
    });
    throw redirect(303, '/projects');
  },

  lockSupply: async ({ request, locals, params }) => {
    const user = locals.auth?.user;
    if (!user) return fail(401, { error: '请先登录。' });
    const state = await getState();
    const project = state.projects.find((p) => p.id === params.id);
    if (!project) return fail(404, { error: '项目不存在。' });
    const canManage = Boolean(user.isAdmin || (user.workspaceId && project.ownerId === user.workspaceId));
    if (!canManage) return fail(403, { error: '只有项目方或平台管理员可以锁定供货。' });
    const form = await request.formData();
    const materialId = String(form.get('materialId') || '');
    const supplierId = String(form.get('supplierId') || '');
    const offerId = String(form.get('offerId') || '');
    const quantity = Number(form.get('quantity'));
    const price = Number(form.get('price'));
    const days = Number(form.get('days'));
    if (!Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(price) || price <= 0 || !Number.isFinite(days) || days < 0) return fail(400, { error: '请填写有效的锁定数量、单价和交期。' });
    const material = (project.materials || []).find((m) => m.id === materialId);
    if (!material) return fail(404, { error: '材料需求不存在。' });
    const supplier = state.suppliers.find((s) => s.id === supplierId && s.verified);
    const offer = supplier?.offers?.find((o) => o.id === offerId && o.reviewStatus === 'approved');
    if (!supplier || !offer) return fail(404, { error: '货源不存在或尚未核验。' });
    const remaining = round(Number(material.quantity) - Number(material.locked || 0));
    if (quantity > remaining + 0.0001) return fail(400, { error: '锁定数量不能超过当前还差数量。' });
    const now = nowIso();
    const dealId = 'deal-' + crypto.randomBytes(8).toString('hex');
    let conflict = false;
    await transaction(async (connection) => {
      const [rows] = await connection.query('SELECT data FROM projects WHERE id = ? FOR UPDATE', [project.id]);
      if (!rows[0]) { conflict = true; return; }
      const current = rows[0].data;
      const currentMaterial = (current.materials || []).find((m) => m.id === materialId);
      if (!currentMaterial) { conflict = true; return; }
      const currentRemaining = round(Number(currentMaterial.quantity) - Number(currentMaterial.locked || 0));
      if (quantity > currentRemaining + 0.0001) { conflict = true; return; }
      currentMaterial.locked = round(Math.min(Number(currentMaterial.quantity), Number(currentMaterial.locked || 0) + quantity));
      await connection.query('UPDATE projects SET data = ? WHERE id = ?', [JSON.stringify(current), project.id]);
      const [maxRows] = await connection.query('SELECT COALESCE(MAX(position), -1) AS maxPosition FROM deals');
      const deal = {
        id: dealId,
        projectId: project.id,
        materialId: material.id,
        supplierId: supplier.id,
        quantity: round(quantity),
        unitPrice: round(price, 2),
        deliveryDays: Math.round(days),
        note: String(form.get('note') || '').trim(),
        status: '已锁定',
        ownerId: project.ownerId,
        createdBy: user.id,
        createdByName: user.name,
        createdAt: now
      };
      await connection.query('INSERT INTO deals (id, position, data) VALUES (?, ?, ?)', [deal.id, Number(maxRows[0].maxPosition) + 1, JSON.stringify(deal)]);
    });
    if (conflict) return fail(409, { error: '项目剩余数量已发生变化，请刷新后重试。' });
    return { message: '已锁定供货，项目进度已更新。' };
  }
};
