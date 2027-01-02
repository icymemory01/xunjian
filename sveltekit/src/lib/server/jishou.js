import { query, one } from './db.js';

function baseSelect() {
  return `SELECT l.*, u.name AS seller_name, u.city AS seller_city, u.phone AS seller_phone, u.vip_expires_at AS seller_vip_expires_at,
    (SELECT COUNT(*) FROM jsq_inquiries i WHERE i.listing_id = l.id) AS inquiries_count,
    (SELECT COUNT(*) FROM jsq_inquiries i WHERE i.listing_id = l.id AND i.kind = 'intent') AS intents_count,
    (SELECT COUNT(*) FROM jsq_contact_events c WHERE c.listing_id = l.id) AS contact_count
    FROM jsq_listings l JOIN users u ON u.id = l.seller_id`;
}

function mapListing(row) {
  if (!row) return null;
  const vip = row.seller_vip_expires_at ? new Date(row.seller_vip_expires_at).getTime() > Date.now() : false;
  return {
    ...row,
    seller_name: row.seller_name || '卖家',
    seller_city: row.seller_city || row.city,
    seller_is_vip: vip,
    scene_tags: Array.isArray(row.scene_tags) ? row.scene_tags : [],
    images: Array.isArray(row.images) ? row.images : [],
    inquiries_count: Number(row.inquiries_count || 0),
    intents_count: Number(row.intents_count || 0),
    contact_count: Number(row.contact_count || 0),
    views: Number(row.views || 0),
    quantity: Number(row.quantity || 0),
    price: Number(row.price || 0)
  };
}

export async function listActiveListings(filters = {}) {
  const where = ["l.status = 'active'", 'l.expires_at > NOW()'];
  const params = [];
  if (filters.q) {
    const needle = `%${String(filters.q).trim()}%`;
    where.push('(l.category LIKE ? OR l.spec LIKE ? OR l.city LIKE ? OR l.location LIKE ? OR l.description LIKE ? OR u.name LIKE ?)');
    params.push(needle, needle, needle, needle, needle, needle);
  }
  if (filters.city) { where.push('l.city = ?'); params.push(filters.city); }
  if (filters.category) { where.push('l.category = ?'); params.push(filters.category); }
  if (filters.listingType) { where.push('l.listing_type = ?'); params.push(filters.listingType); }
  if (filters.minPrice) { where.push('l.price >= ?'); params.push(Number(filters.minPrice)); }
  if (filters.maxPrice) { where.push('l.price <= ?'); params.push(Number(filters.maxPrice)); }
  let order = 'l.published_at DESC';
  if (filters.sort === 'price_asc') order = 'l.price ASC';
  else if (filters.sort === 'price_desc') order = 'l.price DESC';
  else if (filters.sort === 'quantity_desc') order = 'l.quantity DESC';
  const sql = baseSelect() + ' WHERE ' + where.join(' AND ') + ' ORDER BY ' + order + ' LIMIT 200';
  const rows = await query(sql, params);
  return rows.map(mapListing);
}

export async function getListing(id) {
  const rows = await query(baseSelect() + ' WHERE l.id = ? LIMIT 1', [Number(id)]);
  return mapListing(rows[0]);
}

export async function getListingStats() {
  const active = await one("SELECT COUNT(*) AS count FROM jsq_listings WHERE status = 'active' AND expires_at > NOW()");
  const total = await one('SELECT COUNT(*) AS count FROM jsq_listings');
  const cities = await query("SELECT city, COUNT(*) AS count FROM jsq_listings WHERE status = 'active' AND expires_at > NOW() GROUP BY city ORDER BY count DESC LIMIT 8");
  const categories = await query("SELECT category, COUNT(*) AS count FROM jsq_listings WHERE status = 'active' AND expires_at > NOW() GROUP BY category ORDER BY count DESC LIMIT 8");
  const inquiries = await one('SELECT COUNT(*) AS count FROM jsq_inquiries');
  const contacts = await one('SELECT COUNT(*) AS count FROM jsq_contact_events');
  return {
    active: Number(active.count || 0),
    total: Number(total.count || 0),
    inquiries: Number(inquiries.count || 0),
    contacts: Number(contacts.count || 0),
    cities,
    categories
  };
}

export async function getSellerOverview(userId) {
  const listings = await query(baseSelect() + ' WHERE l.seller_id = ? ORDER BY l.created_at DESC', [userId]);
  const inquiries = await query(`SELECT i.*, l.category AS listing_category, l.spec AS listing_spec, l.city AS listing_city,
    b.name AS buyer_name FROM jsq_inquiries i JOIN jsq_listings l ON l.id = i.listing_id JOIN users b ON b.id = i.buyer_id
    WHERE i.seller_id = ? ORDER BY i.created_at DESC LIMIT 100`, [userId]);
  const vip = await one("SELECT * FROM jsq_vip_requests WHERE seller_id = ? AND status = 'pending' ORDER BY created_at DESC LIMIT 1", [userId]);
  const creditEvents = await query('SELECT * FROM jsq_credit_events WHERE seller_id = ? ORDER BY created_at DESC LIMIT 100', [userId]);
  return { listings: listings.map(mapListing), inquiries, pendingVip: vip, creditEvents };
}

export async function getOperatorQueues() {
  const blocked = await query(baseSelect() + " WHERE l.status IN ('blocked','appealing') ORDER BY l.updated_at DESC, l.created_at DESC");
  const active = await query(baseSelect() + " WHERE l.status = 'active' ORDER BY l.updated_at DESC, l.created_at DESC LIMIT 100");
  const reports = await query(`SELECT r.*, l.category AS listing_category, l.spec AS listing_spec, l.city AS listing_city,
    l.seller_id AS listing_seller_id, b.name AS reporter_name
    FROM jsq_reports r JOIN jsq_listings l ON l.id = r.listing_id JOIN users b ON b.id = r.reporter_id
    WHERE r.status = 'open' ORDER BY r.created_at DESC LIMIT 100`);
  const vipRequests = await query("SELECT * FROM jsq_vip_requests WHERE status = 'pending' ORDER BY created_at DESC LIMIT 100");
  const priceRules = await query('SELECT * FROM jsq_price_rules ORDER BY category ASC');
  const sellers = await query("SELECT u.id, u.name, u.city, u.phone, COUNT(l.id) AS listing_count FROM users u LEFT JOIN jsq_listings l ON l.seller_id = u.id WHERE COALESCE(u.is_operator,0) = 0 AND COALESCE(u.is_admin,0) = 0 AND COALESCE(u.is_super_admin,0) = 0 GROUP BY u.id ORDER BY listing_count DESC, u.created_at ASC LIMIT 100");
  return { blocked: blocked.map(mapListing), active: active.map(mapListing), reports, vipRequests, priceRules, sellers };
}

export function listingStatusLabel(status) {
  if (status === 'active') return '在售';
  if (status === 'blocked') return '已下架';
  if (status === 'appealing') return '申诉中';
  if (status === 'offline') return '已下线';
  if (status === 'expired') return '已过期';
  return status || '未知';
}

export function sceneLabel(tags) {
  return Array.isArray(tags) && tags.length ? tags.join(' · ') : '用途待确认';
}
