import { fail, redirect } from '@sveltejs/kit';
import { one, query, mysqlDate, nowIso } from '#lib/server/db.js';
import { bumpDataVersion, deleteStateItem, getAdminDashboard, getState, updateStateItem } from '#lib/server/state.js';

export async function load({ locals }) {
  if (!locals.auth?.user?.isAdmin) throw redirect(303, '/');
  const state = await getState();
  const dashboard = await getAdminDashboard();
  const pendingProjects = state.projects.filter((p) => !p.verified);
  const pendingSuppliers = state.suppliers.filter((s) => !s.verified);
  const pendingOffers = state.suppliers.filter((s) => s.verified).flatMap((s) => (s.offers || []).filter((o) => o.reviewStatus !== 'approved').map((o) => ({ ...o, supplierName: s.name, supplierId: s.id })));
  const pendingCredit = state.creditSubmissions.filter((s) => s.status === '待核验');
  const pendingEnterprises = await query("SELECT * FROM enterprises WHERE status IN ('pending_review','pending_rating') ORDER BY created_at ASC");
  const pendingAdminRequests = await query("SELECT id, name, phone, email, role, admin_requested_at FROM users WHERE admin_request_status = 'pending' ORDER BY admin_requested_at ASC, created_at ASC");
  const urgent = await query("SELECT status, COUNT(*) AS count FROM jsq_listings GROUP BY status");
  const reports = await one("SELECT COUNT(*) AS count FROM jsq_reports WHERE status = 'open'");
  const vips = await one("SELECT COUNT(*) AS count FROM jsq_vip_requests WHERE status = 'pending'");
  return {
    dashboard,
    pendingProjects,
    pendingSuppliers,
    pendingOffers,
    pendingCredit,
    pendingEnterprises,
    pendingAdminRequests,
    urgent: Object.fromEntries(urgent.map((r) => [r.status, Number(r.count)])),
    openReports: Number(reports.count),
    pendingVip: Number(vips.count)
  };
}

function actor(event) {
  return event.locals.auth?.user || null;
}

async function requireAdmin(event) {
  const user = actor(event);
  if (!user?.isAdmin) throw redirect(303, '/');
  return user;
}

async function getSupplier(id) {
  const row = await one('SELECT data FROM suppliers WHERE id = ?', [id]);
  return row ? row.data : null;
}

export const actions = {
  approveProject: async (event) => {
    await requireAdmin(event);
    const form = await event.request.formData();
    const id = String(form.get('id') || '');
    await updateStateItem('projects', id, (project) => ({ ...project, verified: true, verifiedAt: nowIso() }));
    await bumpDataVersion();
    return { message: '项目已核验通过。' };
  },

  rejectProject: async (event) => {
    await requireAdmin(event);
    const form = await event.request.formData();
    const id = String(form.get('id') || '');
    await query('DELETE FROM projects WHERE id = ?', [id]);
    await query("DELETE FROM deals WHERE JSON_UNQUOTE(JSON_EXTRACT(data, '$.projectId')) = ?", [id]);
    await query("DELETE FROM quotes WHERE JSON_UNQUOTE(JSON_EXTRACT(data, '$.projectId')) = ?", [id]);
    await bumpDataVersion();
    return { message: '项目已移除。' };
  },

  approveSupplier: async (event) => {
    await requireAdmin(event);
    const form = await event.request.formData();
    const id = String(form.get('id') || '');
    const supplier = await getSupplier(id);
    if (!supplier) return fail(404, { error: '供应商不存在。' });
    await updateStateItem('suppliers', id, (item) => ({
      ...item,
      verified: true,
      offers: (item.offers || []).map((offer) => ({ ...offer, reviewStatus: 'approved', reviewedAt: nowIso() }))
    }));
    if (supplier.companyId) {
      await updateStateItem('companies', supplier.companyId, (company) => ({
        ...company,
        verified: true,
        creditScore: company.creditScore || 80,
        creditGrade: company.creditGrade || 'B',
        metrics: company.metrics || { qualification: 86, performance: 72, chamber: 70, completeness: 82 },
        certificates: company.certificates?.length ? company.certificates : (supplier.qualifications || ['营业执照'])
      }));
    }
    await bumpDataVersion();
    return { message: '供应商已核验通过。' };
  },

  rejectSupplier: async (event) => {
    await requireAdmin(event);
    const form = await event.request.formData();
    const id = String(form.get('id') || '');
    const supplier = await getSupplier(id);
    if (!supplier) return fail(404, { error: '供应商不存在。' });
    await query('DELETE FROM suppliers WHERE id = ?', [id]);
    if (supplier.companyId) await query('DELETE FROM companies WHERE id = ?', [supplier.companyId]);
    await query("DELETE FROM deals WHERE JSON_UNQUOTE(JSON_EXTRACT(data, '$.supplierId')) = ?", [id]);
    await query("DELETE FROM quotes WHERE JSON_UNQUOTE(JSON_EXTRACT(data, '$.supplierId')) = ?", [id]);
    await bumpDataVersion();
    return { message: '供应商申请已驳回并移除。' };
  },

  approveOffer: async (event) => {
    await requireAdmin(event);
    const form = await event.request.formData();
    const supplierId = String(form.get('supplierId') || '');
    const offerId = String(form.get('offerId') || '');
    await updateStateItem('suppliers', supplierId, (supplier) => ({
      ...supplier,
      offers: (supplier.offers || []).map((offer) => String(offer.id) === offerId ? { ...offer, reviewStatus: 'approved', reviewNote: '', reviewedAt: nowIso(), updatedAt: nowIso() } : offer)
    }));
    await bumpDataVersion();
    return { message: '货源已核验通过。' };
  },

  rejectOffer: async (event) => {
    await requireAdmin(event);
    const form = await event.request.formData();
    const supplierId = String(form.get('supplierId') || '');
    const offerId = String(form.get('offerId') || '');
    await updateStateItem('suppliers', supplierId, (supplier) => ({
      ...supplier,
      offers: (supplier.offers || []).map((offer) => String(offer.id) === offerId ? { ...offer, reviewStatus: 'rejected', reviewNote: '平台人工核验未通过，请核对实物图片、规格型号、价格或急售质量证据后重新提交。', reviewedAt: nowIso(), updatedAt: nowIso() } : offer)
    }));
    await bumpDataVersion();
    return { message: '货源已驳回。' };
  },

  verifyCredit: async (event) => {
    await requireAdmin(event);
    const form = await event.request.formData();
    await updateStateItem('credit_submissions', String(form.get('id') || ''), (item) => ({ ...item, status: '已核验', verifiedAt: nowIso() }));
    await bumpDataVersion();
    return { message: '信用线索已核验。' };
  },

  rejectCredit: async (event) => {
    await requireAdmin(event);
    const form = await event.request.formData();
    await updateStateItem('credit_submissions', String(form.get('id') || ''), (item) => ({ ...item, status: '已驳回', verifiedAt: nowIso() }));
    await bumpDataVersion();
    return { message: '信用线索已驳回。' };
  },

  approveEnterprise: async (event) => {
    const user = await requireAdmin(event);
    const form = await event.request.formData();
    const id = String(form.get('id') || '');
    const grade = String(form.get('creditGrade') || '').trim().slice(0, 20) || null;
    const rawScore = String(form.get('creditScore') || '').trim();
    const score = rawScore === '' ? null : Number(rawScore);
    if (score !== null && (!Number.isFinite(score) || score < 0 || score > 100)) return fail(400, { error: '信用分需为 0-100。' });
    const now = mysqlDate();
    await query("UPDATE enterprises SET status = 'active', credit_grade = ?, credit_score = ?, review_note = ?, reviewed_at = ?, reviewed_by = ?, updated_at = ? WHERE id = ?", [grade, score, String(form.get('reviewNote') || '').slice(0, 500), now, user.id, now, id]);
    return { message: '企业审核已通过。' };
  },

  rejectEnterprise: async (event) => {
    const user = await requireAdmin(event);
    const form = await event.request.formData();
    const id = String(form.get('id') || '');
    const now = mysqlDate();
    await query("UPDATE enterprises SET status = 'rejected', review_note = ?, reviewed_at = ?, reviewed_by = ?, updated_at = ? WHERE id = ?", [String(form.get('reviewNote') || '').slice(0, 500), now, user.id, now, id]);
    return { message: '企业申请已驳回。' };
  },

  approveAdmin: async (event) => {
    const actorUser = await requireAdmin(event);
    if (!actorUser.isSuperAdmin) return fail(403, { error: '仅总管理可以审批管理员申请。' });
    const form = await event.request.formData();
    const id = String(form.get('id') || '');
    const target = await one('SELECT * FROM users WHERE id = ?', [id]);
    if (!target) return fail(404, { error: '申请不存在。' });
    if (target.role !== 'individual' || target.enterprise_id) return fail(409, { error: '平台管理员只能是个人账号。' });
    const now = mysqlDate();
    await query("UPDATE users SET is_admin = 1, is_super_admin = 0, admin_request_status = 'approved', admin_reviewed_at = ?, admin_reviewed_by = ?, updated_at = ? WHERE id = ?", [now, actorUser.id, now, id]);
    await query("UPDATE enterprise_requests SET status = 'cancelled', reviewed_at = ?, reviewed_by = ? WHERE user_id = ? AND status = 'pending'", [now, actorUser.id, id]);
    return { message: '管理员申请已通过。' };
  },

  rejectAdmin: async (event) => {
    const actorUser = await requireAdmin(event);
    if (!actorUser.isSuperAdmin) return fail(403, { error: '仅总管理可以审批管理员申请。' });
    const form = await event.request.formData();
    const id = String(form.get('id') || '');
    const now = mysqlDate();
    await query("UPDATE users SET admin_request_status = 'rejected', admin_reviewed_at = ?, admin_reviewed_by = ?, updated_at = ? WHERE id = ?", [now, actorUser.id, now, id]);
    return { message: '管理员申请已驳回。' };
  }
};
