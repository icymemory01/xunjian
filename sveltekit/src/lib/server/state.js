import { query, one } from './db.js';

const TABLES = [
  ['projects', 'projects'],
  ['suppliers', 'suppliers'],
  ['companies', 'companies'],
  ['blacklist', 'blacklist'],
  ['deals', 'deals'],
  ['credit_submissions', 'creditSubmissions'],
  ['quotes', 'quotes']
];

export async function getState() {
  const state = { schemaVersion: 2 };
  for (const [table, key] of TABLES) {
    const rows = await query('SELECT data FROM `' + table + '` ORDER BY position ASC');
    state[key] = rows.map((row) => row.data);
  }
  return state;
}

export async function getMeta(key) {
  const row = await one('SELECT `value` FROM `meta` WHERE `key` = ?', [key]);
  return row ? row.value : null;
}

export async function setMeta(key, value) {
  await query('INSERT INTO `meta` (`key`, `value`) VALUES (?, ?) ON DUPLICATE KEY UPDATE `value` = VALUES(`value`)', [key, String(value)]);
}

export async function updateStateItem(table, id, updater) {
  const row = await one('SELECT data FROM `' + table + '` WHERE id = ?', [String(id)]);
  if (!row) return null;
  const next = updater(row.data);
  await query('UPDATE `' + table + '` SET data = ? WHERE id = ?', [JSON.stringify(next), String(id)]);
  return next;
}

export async function deleteStateItem(table, id) {
  await query('DELETE FROM `' + table + '` WHERE id = ?', [String(id)]);
}

export async function bumpDataVersion() {
  await query("INSERT INTO `meta` (`key`, `value`) VALUES ('data_version', '1') ON DUPLICATE KEY UPDATE `value` = CAST(`value` AS UNSIGNED) + 1");
}

export async function getDataVersion() {
  const value = await getMeta('data_version');
  return Number(value || 0);
}

export function publicProjectStats(projects) {
  const list = Array.isArray(projects) ? projects : [];
  const verified = list.filter((p) => p.verified);
  return {
    total: list.length,
    verified: verified.length,
    pending: list.length - verified.length,
    urgent: verified.filter((p) => p.procurementType === 'urgent').length,
    normal: verified.filter((p) => p.procurementType !== 'urgent').length,
    highRisk: verified.filter((p) => p.riskLevel === 'high').length
  };
}

export function publicSupplyStats(state) {
  const offers = [];
  for (const supplier of state.suppliers || []) {
    if (!supplier.verified) continue;
    for (const offer of supplier.offers || []) {
      if (offer.reviewStatus === 'approved') offers.push({ supplier, offer });
    }
  }
  return {
    suppliers: (state.suppliers || []).filter((s) => s.verified).length,
    offers: offers.length,
    urgentOffers: offers.filter(({ offer }) => offer.listingType === 'urgent').length,
    normalOffers: offers.filter(({ offer }) => offer.listingType !== 'urgent').length
  };
}

export function publicCreditStats(state) {
  const companies = (state.companies || []).filter((c) => c.verified !== false);
  return {
    companies: companies.length,
    chamberRecords: companies.reduce((sum, c) => sum + (c.chamberRecords || []).length, 0),
    blacklist: (state.blacklist || []).length
  };
}

export async function publicUrgentStats() {
  const rows = await query("SELECT status, COUNT(*) AS count FROM jsq_listings GROUP BY status");
  const counts = Object.fromEntries(rows.map((r) => [r.status, Number(r.count)]));
  const [view] = await query("SELECT COUNT(*) AS count, COALESCE(SUM(views),0) AS views FROM jsq_listings WHERE status = 'active' AND expires_at > NOW()");
  return {
    active: Number(counts.active || 0),
    blocked: Number(counts.blocked || 0),
    appealing: Number(counts.appealing || 0),
    offline: Number(counts.offline || 0),
    expired: Number(counts.expired || 0),
    views: Number(view.views || 0)
  };
}

export async function getEnterpriseOverview(enterpriseId) {
  if (!enterpriseId) return null;
  const enterprise = await one('SELECT * FROM enterprises WHERE id = ?', [enterpriseId]);
  if (!enterprise) return null;
  const members = await query("SELECT * FROM users WHERE enterprise_id = ? AND role = 'enterprise' ORDER BY enterprise_role = 'primary' DESC, created_at ASC", [enterpriseId]);
  const joinRequests = await query("SELECT * FROM enterprise_requests WHERE enterprise_id = ? AND kind = 'join' AND status = 'pending' ORDER BY created_at ASC", [enterpriseId]);
  const exitRequests = await query("SELECT * FROM enterprise_requests WHERE enterprise_id = ? AND kind = 'exit' AND status = 'pending' ORDER BY created_at ASC", [enterpriseId]);
  const invitations = await query("SELECT * FROM enterprise_requests WHERE enterprise_id = ? AND kind = 'invite' AND status = 'pending' ORDER BY created_at DESC", [enterpriseId]);
  const supplierRows = await query("SELECT data FROM suppliers WHERE JSON_UNQUOTE(JSON_EXTRACT(data, '$.ownerId')) = ? ORDER BY position ASC", [enterpriseId]);
  return { enterprise, members, joinRequests, exitRequests, invitations, suppliers: supplierRows.map((row) => row.data) };
}

export async function getAdminDashboard() {
  const projects = (await query('SELECT data FROM projects')).map((r) => r.data);
  const suppliers = (await query('SELECT data FROM suppliers')).map((r) => r.data);
  const companies = (await query('SELECT data FROM companies')).map((r) => r.data);
  const creditSubmissions = (await query('SELECT data FROM credit_submissions')).map((r) => r.data);
  const deals = (await query('SELECT data FROM deals')).map((r) => r.data);
  const enterprises = await query('SELECT status, COUNT(*) AS count FROM enterprises GROUP BY status');
  const adminRequests = await one("SELECT COUNT(*) AS count FROM users WHERE admin_request_status = 'pending'");
  const urgent = await query('SELECT status, COUNT(*) AS count FROM jsq_listings GROUP BY status');
  const urgentCounts = Object.fromEntries(urgent.map((r) => [r.status, Number(r.count)]));
  const totalOffers = suppliers.reduce((sum, s) => sum + (s.offers || []).length, 0);
  const approvedOffers = suppliers.reduce((sum, s) => sum + (s.offers || []).filter((o) => o.reviewStatus === 'approved').length, 0);
  return {
    projects: publicProjectStats(projects),
    suppliers: { total: suppliers.length, verified: suppliers.filter((s) => s.verified).length, pending: suppliers.filter((s) => !s.verified).length },
    companies: { total: companies.length, verified: companies.filter((c) => c.verified !== false).length },
    offers: { total: totalOffers, approved: approvedOffers },
    quotes: (await one('SELECT COUNT(*) AS count FROM quotes')).count,
    deals: deals.length,
    creditLeads: creditSubmissions.length,
    blacklist: (await one('SELECT COUNT(*) AS count FROM blacklist')).count,
    enterprises: Object.fromEntries(enterprises.map((r) => [r.status, Number(r.count)])),
    adminRequests: Number(adminRequests.count),
    urgent: urgentCounts
  };
}
