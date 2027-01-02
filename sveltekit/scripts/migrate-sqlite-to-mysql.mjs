import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import mysql from 'mysql2/promise';

const SQLITE_PATH = process.env.SQLITE_PATH || 'C:/Users/19857/xunjian/.migration/xunjian.db';
const DB_HOST = process.env.MYSQL_HOST || '127.0.0.1';
const DB_PORT = Number(process.env.MYSQL_PORT || 3307);
const DB_USER = process.env.MYSQL_USER || 'xunjian_app';
const DB_PASSWORD = process.env.MYSQL_PASSWORD;
const DB_NAME = process.env.MYSQL_DATABASE || 'xunjian_staging';
const RESET = process.env.RESET === '1';

if (!DB_PASSWORD) throw new Error('MYSQL_PASSWORD is required');

const sqlite = new DatabaseSync(SQLITE_PATH, { readOnly: true });
const connection = await mysql.createConnection({
  host: DB_HOST,
  port: DB_PORT,
  user: DB_USER,
  password: DB_PASSWORD,
  database: DB_NAME,
  charset: 'utf8mb4',
  timezone: 'Z',
  multipleStatements: true,
  allowPublicKeyRetrieval: true
});

function dateValue(value) {
  if (value === null || value === undefined || value === '') return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error('Invalid date: ' + String(value));
  return date.toISOString().slice(0, 19).replace('T', ' ') + '.' + String(date.getUTCMilliseconds()).padStart(3, '0');
}

function jsonValue(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string') return value;
  return JSON.stringify(value);
}

function rows(table) {
  return sqlite.prepare('SELECT * FROM "' + table + '"').all();
}

async function insertBatch(table, columns, data) {
  if (!data.length) return;
  const placeholders = data.map(() => '(' + columns.map(() => '?').join(',') + ')').join(',');
  const values = data.flatMap((row) => columns.map((column) => row[column]));
  await connection.query('INSERT INTO `' + table + '` (' + columns.map((c) => '`' + c + '`').join(',') + ') VALUES ' + placeholders, values);
}

async function resetTables() {
  await connection.query('SET FOREIGN_KEY_CHECKS = 0');
  const [tables] = await connection.query('SHOW TABLES');
  for (const row of tables) {
    const name = Object.values(row)[0];
    await connection.query('DROP TABLE IF EXISTS `' + name + '`');
  }
  await connection.query('SET FOREIGN_KEY_CHECKS = 1');
}

async function applySchema() {
  const schema = readFileSync(new URL('../src/lib/server/schema.sql', import.meta.url), 'utf8');
  await connection.query(schema);
}

async function migrate() {
  if (RESET) await resetTables();
  await applySchema();

  const users = rows('users').map((u) => ({
    id: u.id, role: u.role, company_name: u.company_name, city: u.city, contact: u.contact, account: u.account,
    password_hash: u.password_hash, created_at: dateValue(u.created_at), name: u.name, phone: u.phone, email: u.email,
    enterprise_id: u.enterprise_id, enterprise_role: u.enterprise_role, membership_status: u.membership_status || 'active',
    reviewed_at: dateValue(u.reviewed_at), reviewed_by: u.reviewed_by, updated_at: dateValue(u.updated_at), is_admin: Number(u.is_admin || 0),
    is_super_admin: Number(u.is_super_admin || 0), admin_request_status: u.admin_request_status || '',
    admin_requested_at: dateValue(u.admin_requested_at), admin_reviewed_at: dateValue(u.admin_reviewed_at),
    admin_reviewed_by: u.admin_reviewed_by, project_type: u.project_type || 'relaxed', vip_expires_at: dateValue(u.vip_expires_at),
    is_operator: Number(u.is_operator || 0)
  }));
  await insertBatch('users', ['id','role','company_name','city','contact','account','password_hash','created_at','name','phone','email','enterprise_id','enterprise_role','membership_status','reviewed_at','reviewed_by','updated_at','is_admin','is_super_admin','admin_request_status','admin_requested_at','admin_reviewed_at','admin_reviewed_by','project_type','vip_expires_at','is_operator'], users);

  const enterprises = rows('enterprises').map((e) => ({
    id: e.id, name: e.name, credit_code: e.credit_code, city: e.city, status: e.status || 'pending_review', credit_grade: e.credit_grade,
    credit_score: e.credit_score, credit_payload: jsonValue(e.credit_payload), credit_checked_at: dateValue(e.credit_checked_at),
    created_by: e.created_by, created_at: dateValue(e.created_at), updated_at: dateValue(e.updated_at), reviewed_at: dateValue(e.reviewed_at),
    reviewed_by: e.reviewed_by, review_note: e.review_note
  }));
  await insertBatch('enterprises', ['id','name','credit_code','city','status','credit_grade','credit_score','credit_payload','credit_checked_at','created_by','created_at','updated_at','reviewed_at','reviewed_by','review_note'], enterprises);

  const requests = rows('enterprise_requests').map((r) => ({
    id: r.id, kind: r.kind, enterprise_id: r.enterprise_id, user_id: r.user_id, requested_by: r.requested_by, status: r.status || 'pending',
    note: r.note, created_at: dateValue(r.created_at), reviewed_at: dateValue(r.reviewed_at), reviewed_by: r.reviewed_by
  }));
  await insertBatch('enterprise_requests', ['id','kind','enterprise_id','user_id','requested_by','status','note','created_at','reviewed_at','reviewed_by'], requests);

  const sessions = rows('sessions').map((s) => ({ token_hash: s.token_hash, user_id: s.user_id, role: s.role, created_at: Number(s.created_at), expires_at: Number(s.expires_at) }));
  await insertBatch('sessions', ['token_hash','user_id','role','created_at','expires_at'], sessions);
  const ssoTokens = rows('sso_tokens').map((s) => ({ jti: s.jti, used_at: Number(s.used_at) }));
  await insertBatch('sso_tokens', ['jti','used_at'], ssoTokens);
  const meta = rows('meta').map((m) => ({ key: m.key, value: m.value }));
  await insertBatch('meta', ['key','value'], meta);

  for (const table of ['projects','suppliers','companies','blacklist','deals','credit_submissions','quotes']) {
    const data = rows(table).map((r) => ({ id: r.id, position: Number(r.position), data: r.data }));
    await insertBatch(table, ['id','position','data'], data);
  }

  const dispatches = rows('project_sms_dispatches').map((d) => ({
    id: d.id, project_id: d.project_id, material_id: d.material_id, created_by: d.created_by, preference: d.preference,
    remaining: Number(d.remaining || 0), status: d.status || 'active', current_round: Number(d.current_round || 0),
    total_rounds: Number(d.total_rounds), next_round_at: d.next_round_at === null ? null : Number(d.next_round_at),
    created_at: dateValue(d.created_at), updated_at: dateValue(d.updated_at), stop_reason: d.stop_reason
  }));
  await insertBatch('project_sms_dispatches', ['id','project_id','material_id','created_by','preference','remaining','status','current_round','total_rounds','next_round_at','created_at','updated_at','stop_reason'], dispatches);
  const recipients = rows('project_sms_recipients').map((r) => ({
    id: Number(r.id), dispatch_id: r.dispatch_id, round_number: Number(r.round_number), round_label: r.round_label || '',
    supplier_id: r.supplier_id, offer_id: r.offer_id, owner_id: r.owner_id, phone: r.phone, contact_name: r.contact_name || '',
    supplier_name: r.supplier_name || '', spec: r.spec || '', quality_grade: r.quality_grade || '', listing_type: r.listing_type || 'normal',
    price: Number(r.price || 0), capacity: Number(r.capacity || 0), distance: Number(r.distance || 0), full_capable: Number(r.full_capable || 0),
    response_token: r.response_token, status: r.status || 'planned', delivery_mode: r.delivery_mode || '', message: r.message || '', error: r.error || '',
    sent_at: dateValue(r.sent_at), responded_at: dateValue(r.responded_at), response_source: r.response_source || ''
  }));
  await insertBatch('project_sms_recipients', ['id','dispatch_id','round_number','round_label','supplier_id','offer_id','owner_id','phone','contact_name','supplier_name','spec','quality_grade','listing_type','price','capacity','distance','full_capable','response_token','status','delivery_mode','message','error','sent_at','responded_at','response_source'], recipients);

  const priceRules = rows('jsq_price_rules').map((r) => ({ id: Number(r.id), category: r.category, market_low: Number(r.market_low), market_high: Number(r.market_high), explainable_ratio: Number(r.explainable_ratio), note: r.note || '', updated_by: r.updated_by, updated_at: dateValue(r.updated_at) }));
  await insertBatch('jsq_price_rules', ['id','category','market_low','market_high','explainable_ratio','note','updated_by','updated_at'], priceRules);

  const listings = rows('jsq_listings').map((l) => ({
    id: Number(l.id), seller_id: l.seller_id, zone: l.zone, status: l.status || 'active', category: l.category, spec: l.spec,
    diameter: l.diameter || '', length: l.length || '', material_grade: l.material_grade || '', quantity: Number(l.quantity), unit: l.unit || '吨',
    price: Number(l.price), city: l.city || '', location: l.location || '', scene_tags: l.scene_tags || '[]', storage_duration: l.storage_duration || '',
    rust_level: l.rust_level || '', rust_description: l.rust_description || '', shape_description: l.shape_description || '', mixed_specs: Number(l.mixed_specs || 0),
    is_new: Number(l.is_new || 0), has_warranty: Number(l.has_warranty || 0), has_id_mark: Number(l.has_id_mark || 0), can_inspect: Number(l.can_inspect || 0),
    can_small_trial: Number(l.can_small_trial || 0), price_reason: l.price_reason || '', negotiable: Number(l.negotiable === null ? 1 : l.negotiable), pickup_required: Number(l.pickup_required || 0),
    contact_phone: l.contact_phone || '', contact_wechat: l.contact_wechat || '', description: l.description || '', images: l.images || '[]',
    price_ref_low: l.price_ref_low, price_ref_high: l.price_ref_high, price_ref_mid: l.price_ref_mid, price_deviation: l.price_deviation, price_check: l.price_check,
    blocked_reason: l.blocked_reason || '', appeal_text: l.appeal_text || '', appeal_result: l.appeal_result || '', appeal_at: dateValue(l.appeal_at),
    appeal_reviewed_at: dateValue(l.appeal_reviewed_at), appeal_reviewed_by: l.appeal_reviewed_by, views: Number(l.views || 0),
    created_at: dateValue(l.created_at), updated_at: dateValue(l.updated_at), published_at: dateValue(l.published_at), expires_at: dateValue(l.expires_at)
  }));
  await insertBatch('jsq_listings', ['id','seller_id','zone','status','category','spec','diameter','length','material_grade','quantity','unit','price','city','location','scene_tags','storage_duration','rust_level','rust_description','shape_description','mixed_specs','is_new','has_warranty','has_id_mark','can_inspect','can_small_trial','price_reason','negotiable','pickup_required','contact_phone','contact_wechat','description','images','price_ref_low','price_ref_high','price_ref_mid','price_deviation','price_check','blocked_reason','appeal_text','appeal_result','appeal_at','appeal_reviewed_at','appeal_reviewed_by','views','created_at','updated_at','published_at','expires_at'], listings);

  const inquiries = rows('jsq_inquiries').map((r) => ({ id: Number(r.id), listing_id: Number(r.listing_id), buyer_id: r.buyer_id, seller_id: r.seller_id, kind: r.kind || 'message', message: r.message, intent_quantity: r.intent_quantity, intent_price: r.intent_price, seller_reply: r.seller_reply || '', status: r.status || 'open', created_at: dateValue(r.created_at), replied_at: dateValue(r.replied_at) }));
  await insertBatch('jsq_inquiries', ['id','listing_id','buyer_id','seller_id','kind','message','intent_quantity','intent_price','seller_reply','status','created_at','replied_at'], inquiries);
  const contacts = rows('jsq_contact_events').map((r) => ({ id: Number(r.id), listing_id: Number(r.listing_id), buyer_id: r.buyer_id, created_at: dateValue(r.created_at) }));
  await insertBatch('jsq_contact_events', ['id','listing_id','buyer_id','created_at'], contacts);
  const favorites = rows('jsq_favorites').map((r) => ({ user_id: r.user_id, listing_id: Number(r.listing_id), created_at: dateValue(r.created_at) }));
  await insertBatch('jsq_favorites', ['user_id','listing_id','created_at'], favorites);
  const reports = rows('jsq_reports').map((r) => ({ id: Number(r.id), listing_id: Number(r.listing_id), reporter_id: r.reporter_id, kind: r.kind, reason: r.reason || '', detail: r.detail || '', status: r.status || 'open', resolution: r.resolution || '', resolved_by: r.resolved_by, resolved_at: dateValue(r.resolved_at), created_at: dateValue(r.created_at) }));
  await insertBatch('jsq_reports', ['id','listing_id','reporter_id','kind','reason','detail','status','resolution','resolved_by','resolved_at','created_at'], reports);
  const vips = rows('jsq_vip_requests').map((r) => ({ id: Number(r.id), seller_id: r.seller_id, note: r.note || '', status: r.status || 'pending', created_at: dateValue(r.created_at), reviewed_by: r.reviewed_by, reviewed_at: dateValue(r.reviewed_at), review_note: r.review_note || '' }));
  await insertBatch('jsq_vip_requests', ['id','seller_id','note','status','created_at','reviewed_by','reviewed_at','review_note'], vips);
  const events = rows('jsq_listing_events').map((r) => ({ id: Number(r.id), listing_id: Number(r.listing_id), seller_id: r.seller_id, type: r.type, detail: r.detail || '', old_price: r.old_price, new_price: r.new_price, created_at: dateValue(r.created_at) }));
  await insertBatch('jsq_listing_events', ['id','listing_id','seller_id','type','detail','old_price','new_price','created_at'], events);
  const creditEvents = rows('jsq_credit_events').map((r) => ({ id: Number(r.id), seller_id: r.seller_id, listing_id: r.listing_id === null ? null : Number(r.listing_id), type: r.type || 'violation', points: Number(r.points), detail: r.detail || '', created_by: r.created_by, created_at: dateValue(r.created_at) }));
  await insertBatch('jsq_credit_events', ['id','seller_id','listing_id','type','points','detail','created_by','created_at'], creditEvents);
  const files = rows('jsq_files').map((r) => ({ id: Number(r.id), owner_user_id: r.owner_user_id, original_name: r.original_name, stored_name: r.stored_name, mime: r.mime || 'image/jpeg', size: Number(r.size || 0), sha256: r.sha256, created_at: dateValue(r.created_at) }));
  await insertBatch('jsq_files', ['id','owner_user_id','original_name','stored_name','mime','size','sha256','created_at'], files);
  const jsqSessions = rows('jsq_sessions').map((s) => ({ token_hash: s.token_hash, user_id: s.user_id, expires_at: Number(s.expires_at), created_at: dateValue(s.created_at), ip: s.ip, user_agent: s.user_agent }));
  await insertBatch('jsq_sessions', ['token_hash','user_id','expires_at','created_at','ip','user_agent'], jsqSessions);
  const jsqSso = rows('jsq_sso_tokens').map((s) => ({ jti: s.jti, used_at: Number(s.used_at) }));
  await insertBatch('jsq_sso_tokens', ['jti','used_at'], jsqSso);

  const report = {};
  for (const table of ['users','enterprises','enterprise_requests','projects','suppliers','companies','blacklist','deals','credit_submissions','quotes','project_sms_dispatches','project_sms_recipients','jsq_listings','jsq_inquiries','jsq_contact_events','jsq_favorites','jsq_reports','jsq_vip_requests','jsq_listing_events','jsq_credit_events','jsq_files','jsq_price_rules','jsq_sessions','jsq_sso_tokens','meta']) {
    const [result] = await connection.query('SELECT COUNT(*) AS c FROM `' + table + '`');
    report[table] = Number(result[0].c);
  }
  console.log(JSON.stringify({ ok: true, database: DB_NAME, reset: RESET, counts: report }, null, 2));
}

try {
  await migrate();
} finally {
  await connection.end();
  sqlite.close();
}
