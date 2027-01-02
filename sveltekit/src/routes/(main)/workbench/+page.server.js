import { redirect } from '@sveltejs/kit';
import { query, one } from '#lib/server/db.js';
import { getAdminDashboard, getState } from '#lib/server/state.js';

export async function load({ locals }) {
  if (!locals.auth?.user?.isAdmin) throw redirect(303, '/');
  const state = await getState();
  const dashboard = await getAdminDashboard();
  const pendingProjects = state.projects.filter((p) => !p.verified);
  const pendingSuppliers = state.suppliers.filter((s) => !s.verified);
  const pendingOffers = state.suppliers.filter((s) => s.verified).flatMap((s) => (s.offers || []).filter((o) => o.reviewStatus !== 'approved').map((o) => ({ ...o, supplierName: s.name })));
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
