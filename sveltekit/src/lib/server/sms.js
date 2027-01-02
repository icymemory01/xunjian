import crypto from 'node:crypto';
import XUNJIAN from '../data.js';
import { one, query, transaction, mysqlDate } from './db.js';
import { getState } from './state.js';
import { maskPhone } from './auth.js';

const SMS_BATCH_SIZE = 5;
const SMS_MAX_ROUNDS = 10;

export function getSmsConfig() {
  const mode = String(process.env.XUNJIAN_PROJECT_SMS_MODE || 'demo').toLowerCase();
  const intervalMinutes = Math.max(1, Number(process.env.XUNJIAN_SMS_ROUND_INTERVAL_MINUTES || 30));
  const publicOrigin = String(process.env.XUNJIAN_PUBLIC_ORIGIN || 'https://xunjian.wwyl-room.cn').replace(/\/+$/, '');
  return { mode, intervalMinutes, publicOrigin };
}

export function publicSmsConfig() {
  const config = getSmsConfig();
  return { mode: config.mode, intervalMinutes: config.intervalMinutes, configured: config.mode === 'demo' || config.mode === 'webhook' };
}

function smsRoadDistance(cityA, cityB) {
  if (cityA && cityB && cityA === cityB) return 32;
  const a = XUNJIAN.cities[cityA];
  const b = XUNJIAN.cities[cityB];
  if (!a || !b) return 280;
  const toRad = Math.PI / 180;
  const dLat = (b.coords[1] - a.coords[1]) * toRad;
  const dLng = (b.coords[0] - a.coords[0]) * toRad;
  const lat1 = a.coords[1] * toRad;
  const lat2 = b.coords[1] * toRad;
  const v = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return Math.max(32, Math.round(6371 * 2 * Math.atan2(Math.sqrt(v), Math.sqrt(1 - v)) * 1.22));
}

async function supplierContact(supplier) {
  const ownerId = supplier?.ownerId ? String(supplier.ownerId) : '';
  if (!ownerId) return null;
  let row = await one("SELECT phone, name FROM users WHERE enterprise_id = ? AND role = 'enterprise' AND membership_status = 'active' AND phone IS NOT NULL AND TRIM(phone) <> '' ORDER BY CASE enterprise_role WHEN 'primary' THEN 0 ELSE 1 END, created_at ASC LIMIT 1", [ownerId]);
  if (!row) row = await one("SELECT phone, name FROM users WHERE id = ? AND phone IS NOT NULL AND TRIM(phone) <> '' LIMIT 1", [ownerId]);
  if (!row || !/^1[3-9]\d{9}$/.test(String(row.phone || ''))) return null;
  return { phone: String(row.phone), name: row.name || supplier.name || '' };
}

function offerAllowed(project, offer) {
  const risk = project.riskLevel || 'medium';
  const channel = project.procurementType || 'normal';
  if (channel === 'urgent') return risk !== 'high' && (offer.listingType || 'normal') === 'urgent';
  if ((offer.listingType || 'normal') === 'urgent') return false;
  if (risk === 'high' && String(offer.qualityGrade || 'B') === 'C') return false;
  return true;
}

function normalizedSpec(value) {
  return String(value || '').trim().replace(/\s+/g, '').toLowerCase();
}

function bestOffer(supplier, material, project, remaining) {
  const offers = (supplier.offers || []).filter((offer) => offer && offer.category === material.category && offer.reviewStatus === 'approved' && offerAllowed(project, offer));
  if (!offers.length) return null;
  offers.sort((a, b) => {
    const specA = normalizedSpec(a.spec || a.category) === normalizedSpec(material.spec || material.category) ? 0 : 1;
    const specB = normalizedSpec(b.spec || b.category) === normalizedSpec(material.spec || material.category) ? 0 : 1;
    if (specA !== specB) return specA - specB;
    const fullA = Number(a.capacity) >= remaining ? 0 : 1;
    const fullB = Number(b.capacity) >= remaining ? 0 : 1;
    if (fullA !== fullB) return fullA - fullB;
    const capacity = Number(b.capacity) - Number(a.capacity);
    if (capacity !== 0) return capacity;
    return Number(a.price) - Number(b.price);
  });
  return offers[0];
}

function chunk(list, size) {
  const chunks = [];
  for (let i = 0; i < list.length; i += size) chunks.push(list.slice(i, i + size));
  return chunks;
}

export async function buildSmsPlan(project, material, preference = 'complete') {
  const remaining = Math.max(0, Math.round(((Number(material.quantity) || 0) - (Number(material.locked) || 0)) * 1000) / 1000);
  if (remaining <= 0) throw new Error('该材料已经没有剩余需求。');
  const state = await getState();
  const candidates = [];
  for (const supplier of state.suppliers || []) {
    if (!supplier || supplier.verified !== true) continue;
    if (supplier.ownerId && project.ownerId && String(supplier.ownerId) === String(project.ownerId)) continue;
    const offer = bestOffer(supplier, material, project, remaining);
    if (!offer) continue;
    const contact = await supplierContact(supplier);
    if (!contact) continue;
    const capacity = Number(offer.capacity) || 0;
    if (capacity <= 0) continue;
    candidates.push({
      supplierId: supplier.id, supplierName: supplier.name || '供应商', ownerId: supplier.ownerId || '',
      offerId: offer.id || '', phone: contact.phone, contactName: contact.name,
      spec: String(offer.spec || offer.category || ''), qualityGrade: String(offer.qualityGrade || 'B'),
      listingType: offer.listingType || 'normal', price: Number(offer.price) || 0, capacity,
      distance: smsRoadDistance(project.city, supplier.city), fullCapable: capacity >= remaining
    });
  }
  const byPhone = new Map();
  for (const item of candidates) {
    const existing = byPhone.get(item.phone);
    if (!existing || (item.fullCapable && !existing.fullCapable) || (item.fullCapable === existing.fullCapable && item.capacity > existing.capacity)) byPhone.set(item.phone, item);
  }
  const decided = Array.from(byPhone.values()).sort((a, b) => a.distance - b.distance || b.capacity - a.capacity || String(a.supplierName).localeCompare(String(b.supplierName), 'zh-CN'));
  if (!decided.length) throw new Error('暂无可通知的供应商（需要已核验货源、可联系手机号，且符合当前采购通道）。');
  const rounds = [];
  if (preference === 'complete') {
    const full = decided.filter((item) => item.fullCapable);
    const fullBatches = chunk(full, SMS_BATCH_SIZE);
    if (fullBatches.length) {
      rounds.push({ label: '完整供货优先 1', recipients: fullBatches[0] });
      rounds.push({ label: fullBatches.length > 1 ? '完整供货优先 2' : '完整供货优先（再次提醒）', recipients: fullBatches[1] || fullBatches[0] });
    }
    const used = new Set();
    rounds.forEach((round) => round.recipients.forEach((item) => used.add(item.supplierId)));
    const fallback = decided.filter((item) => !used.has(item.supplierId));
    chunk(fallback, SMS_BATCH_SIZE).forEach((recipients, index) => rounds.push({ label: (fullBatches.length ? '就近兜底 ' : '就近 ') + String(index + 1), recipients }));
  } else {
    chunk(decided, SMS_BATCH_SIZE).forEach((recipients, index) => rounds.push({ label: '就近 ' + String(index + 1), recipients }));
  }
  return {
    preference: preference === 'complete' ? 'complete' : 'nearest', remaining,
    rounds: rounds.slice(0, SMS_MAX_ROUNDS).map((round, index) => ({
      roundNumber: index + 1, label: round.label,
      recipients: round.recipients.map((item) => ({ ...item, maskedPhone: maskPhone(item.phone) }))
    }))
  };
}

export function smsPlanView(plan) {
  return {
    preference: plan.preference, remaining: plan.remaining, totalRounds: plan.rounds.length,
    rounds: plan.rounds.map((round) => ({
      roundNumber: round.roundNumber, label: round.label,
      recipients: round.recipients.map((item) => ({
        supplierId: item.supplierId, supplierName: item.supplierName, contactName: item.contactName,
        maskedPhone: item.maskedPhone, spec: item.spec, qualityGrade: item.qualityGrade,
        listingType: item.listingType, price: item.price, capacity: item.capacity, distance: item.distance, fullCapable: item.fullCapable
      }))
    }))
  };
}

function smsMessage(project, material, preference, remaining, link) {
  const projectName = String(project.name || '项目').slice(0, 20);
  const spec = material.spec ? ' ' + material.spec : '';
  const invite = preference === 'complete' ? '如可一次性全部供货，请优先点开链接确认。' : '如可供货，请点开链接确认。';
  return '寻建项目「' + projectName + '」求购' + material.category + spec + '，还缺 ' + remaining + (material.unit || '') + '。' + invite + link;
}

function roundDate(value) {
  return value ? new Date(value).toISOString() : null;
}

export async function dispatchView(dispatch) {
  if (!dispatch) return null;
  const config = getSmsConfig();
  const recipients = await query('SELECT * FROM project_sms_recipients WHERE dispatch_id = ? ORDER BY round_number ASC, id ASC', [dispatch.id]);
  const rounds = new Map();
  for (const row of recipients) {
    if (!rounds.has(row.round_number)) rounds.set(row.round_number, { roundNumber: row.round_number, label: row.round_label, recipients: [] });
    rounds.get(row.round_number).recipients.push({
      supplierId: row.supplier_id, supplierName: row.supplier_name, contactName: row.contact_name,
      maskedPhone: maskPhone(row.phone), spec: row.spec, qualityGrade: row.quality_grade,
      listingType: row.listing_type, price: row.price, capacity: row.capacity, distance: row.distance,
      fullCapable: Boolean(row.full_capable), status: row.status, deliveryMode: row.delivery_mode,
      error: row.error, sentAt: roundDate(row.sent_at), respondedAt: roundDate(row.responded_at), responseSource: row.response_source
    });
  }
  return {
    id: dispatch.id, projectId: dispatch.project_id, materialId: dispatch.material_id, preference: dispatch.preference,
    remaining: Number(dispatch.remaining) || 0, status: dispatch.status, currentRound: dispatch.current_round,
    totalRounds: dispatch.total_rounds, nextRoundAt: dispatch.next_round_at, createdAt: roundDate(dispatch.created_at),
    updatedAt: roundDate(dispatch.updated_at), stopReason: dispatch.stop_reason || '',
    smsMode: config.mode, intervalMinutes: config.intervalMinutes,
    rounds: Array.from(rounds.values()).sort((a, b) => a.roundNumber - b.roundNumber)
  };
}

export async function createSmsDispatch(project, material, preference, user) {
  const plan = await buildSmsPlan(project, material, preference);
  const existing = await one("SELECT * FROM project_sms_dispatches WHERE project_id = ? AND material_id = ? AND status = 'active' ORDER BY created_at DESC LIMIT 1", [project.id, material.id]);
  if (existing) throw new Error('该材料已有进行中的短信通知，请先查看当前进度或停止后再重新发送。');
  const id = 'sms-' + Date.now().toString(36) + '-' + crypto.randomBytes(4).toString('hex');
  const now = new Date();
  await transaction(async (connection) => {
    await connection.query("INSERT INTO project_sms_dispatches (id, project_id, material_id, created_by, preference, remaining, status, current_round, total_rounds, next_round_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 'active', 0, ?, NULL, ?, ?)", [id, project.id, material.id, user.id, plan.preference, plan.remaining, plan.rounds.length, mysqlDate(now), mysqlDate(now)]);
    for (const round of plan.rounds) {
      for (const item of round.recipients) {
        await connection.query(`INSERT INTO project_sms_recipients
          (dispatch_id, round_number, round_label, supplier_id, offer_id, owner_id, phone, contact_name, supplier_name, spec, quality_grade, listing_type, price, capacity, distance, full_capable, response_token, message, error)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [id, round.roundNumber, round.label, item.supplierId, item.offerId, item.ownerId, item.phone, item.contactName, item.supplierName, item.spec, item.qualityGrade, item.listingType, item.price, item.capacity, item.distance, item.fullCapable ? 1 : 0, crypto.randomBytes(16).toString('hex'), '', '']);
      }
    }
  });
  return id;
}

async function deliverSms(config, payload) {
  if (config.mode === 'demo') return { provider: 'demo' };
  if (config.mode === 'webhook') {
    const url = String(process.env.XUNJIAN_PROJECT_SMS_WEBHOOK_URL || '').trim();
    if (!url) throw new Error('项目通知短信 Webhook 尚未配置');
    const headers = { 'Content-Type': 'application/json' };
    const token = String(process.env.XUNJIAN_PROJECT_SMS_WEBHOOK_TOKEN || '').trim();
    if (token) headers.Authorization = 'Bearer ' + token;
    const response = await fetch(url, {
      method: 'POST', headers, body: JSON.stringify({ target: payload.phone, channel: 'phone', purpose: 'project-notify', message: payload.message, projectId: payload.projectId, materialId: payload.materialId, dispatchId: payload.dispatchId, roundNumber: payload.roundNumber }),
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) throw new Error('项目通知短信发送失败');
    return { provider: 'webhook' };
  }
  throw new Error('项目通知短信通道尚未配置');
}

export async function sendSmsRound(dispatchId, roundNumber) {
  let dispatch = await one('SELECT * FROM project_sms_dispatches WHERE id = ?', [dispatchId]);
  if (!dispatch) throw new Error('短信通知记录不存在。');
  if (dispatch.status !== 'active') return dispatchView(dispatch);
  const config = getSmsConfig();
  const recipients = await query("SELECT * FROM project_sms_recipients WHERE dispatch_id = ? AND round_number = ? AND status = 'planned' ORDER BY id ASC", [dispatchId, roundNumber]);
  if (!recipients.length) {
    await query("UPDATE project_sms_dispatches SET status = 'failed', next_round_at = NULL, stop_reason = ?, updated_at = ? WHERE id = ?", ['本轮没有可发送对象', mysqlDate(), dispatchId]);
    return dispatchView(await one('SELECT * FROM project_sms_dispatches WHERE id = ?', [dispatchId]));
  }
  const state = await getState();
  const project = state.projects.find((p) => p.id === dispatch.project_id);
  const material = project?.materials?.find((m) => m.id === dispatch.material_id);
  if (!project || !material) {
    await query("UPDATE project_sms_dispatches SET status = 'failed', next_round_at = NULL, stop_reason = ?, updated_at = ? WHERE id = ?", ['项目或材料已不存在', mysqlDate(), dispatchId]);
    return dispatchView(await one('SELECT * FROM project_sms_dispatches WHERE id = ?', [dispatchId]));
  }
  const remaining = Math.max(0, Math.round(((Number(material.quantity) || 0) - (Number(material.locked) || 0)) * 1000) / 1000);
  let sent = 0;
  for (const row of recipients) {
    const link = config.publicOrigin + '/sms-response/' + row.response_token;
    const message = smsMessage(project, material, dispatch.preference, remaining, link);
    try {
      const delivery = await deliverSms(config, { phone: row.phone, message, projectId: dispatch.project_id, materialId: dispatch.material_id, dispatchId, roundNumber });
      await query("UPDATE project_sms_recipients SET status = 'sent', delivery_mode = ?, message = ?, error = '', sent_at = ? WHERE id = ?", [delivery.provider || config.mode, message, mysqlDate(), row.id]);
      sent += 1;
    } catch (error) {
      await query("UPDATE project_sms_recipients SET status = 'failed', delivery_mode = ?, message = ?, error = ?, sent_at = ? WHERE id = ?", [config.mode, message, String(error.message || '发送失败'), mysqlDate(), row.id]);
    }
  }
  const now = Date.now();
  if (sent > 0) {
    if (roundNumber >= dispatch.total_rounds) await query("UPDATE project_sms_dispatches SET current_round = ?, status = 'exhausted', next_round_at = NULL, updated_at = ? WHERE id = ?", [roundNumber, mysqlDate(), dispatchId]);
    else await query("UPDATE project_sms_dispatches SET current_round = ?, status = 'active', next_round_at = ?, updated_at = ? WHERE id = ?", [roundNumber, now + config.intervalMinutes * 60 * 1000, mysqlDate(), dispatchId]);
  } else {
    await query("UPDATE project_sms_dispatches SET current_round = ?, status = 'failed', next_round_at = NULL, stop_reason = '本轮短信全部发送失败', updated_at = ? WHERE id = ?", [roundNumber, mysqlDate(), dispatchId]);
  }
  return dispatchView(await one('SELECT * FROM project_sms_dispatches WHERE id = ?', [dispatchId]));
}

export async function detectSmsResponses(dispatch) {
  if (!dispatch) return false;
  const state = await getState();
  const dispatchTime = new Date(dispatch.created_at).getTime();
  const quotes = (state.quotes || []).filter((quote) => quote && quote.projectId === dispatch.project_id && quote.materialId === dispatch.material_id && new Date(quote.createdAt || 0).getTime() >= dispatchTime);
  const rows = await query("SELECT * FROM project_sms_recipients WHERE dispatch_id = ? AND status = 'sent'", [dispatch.id]);
  let changed = false;
  for (const row of rows) {
    if (!quotes.some((quote) => String(quote.ownerId || '') === String(row.owner_id || ''))) continue;
    await query("UPDATE project_sms_recipients SET status = 'responded', responded_at = ?, response_source = 'quote' WHERE id = ?", [mysqlDate(), row.id]);
    changed = true;
  }
  const responded = await one("SELECT 1 AS ok FROM project_sms_recipients WHERE dispatch_id = ? AND status = 'responded' LIMIT 1", [dispatch.id]);
  if (responded && dispatch.status !== 'responded') {
    await query("UPDATE project_sms_dispatches SET status = 'responded', next_round_at = NULL, updated_at = ? WHERE id = ?", [mysqlDate(), dispatch.id]);
    changed = true;
  }
  return changed;
}

export async function sendNextSmsRound(dispatchId) {
  let dispatch = await one('SELECT * FROM project_sms_dispatches WHERE id = ?', [dispatchId]);
  if (!dispatch) throw new Error('短信通知记录不存在。');
  await detectSmsResponses(dispatch);
  dispatch = await one('SELECT * FROM project_sms_dispatches WHERE id = ?', [dispatchId]);
  if (dispatch.status !== 'active') return dispatchView(dispatch);
  if (dispatch.current_round >= dispatch.total_rounds) {
    await query("UPDATE project_sms_dispatches SET status = 'exhausted', next_round_at = NULL, updated_at = ? WHERE id = ?", [mysqlDate(), dispatchId]);
    return dispatchView(await one('SELECT * FROM project_sms_dispatches WHERE id = ?', [dispatchId]));
  }
  return sendSmsRound(dispatchId, dispatch.current_round + 1);
}

export async function stopSmsDispatch(dispatchId, reason = '项目方主动停止') {
  await query("UPDATE project_sms_dispatches SET status = 'stopped', next_round_at = NULL, stop_reason = ?, updated_at = ? WHERE id = ? AND status = 'active'", [reason, mysqlDate(), dispatchId]);
  return dispatchView(await one('SELECT * FROM project_sms_dispatches WHERE id = ?', [dispatchId]));
}

export async function respondToSmsToken(token) {
  const recipient = await one('SELECT * FROM project_sms_recipients WHERE response_token = ?', [token]);
  if (!recipient) return null;
  const dispatch = await one('SELECT * FROM project_sms_dispatches WHERE id = ?', [recipient.dispatch_id]);
  if (!dispatch) return null;
  if (recipient.status !== 'responded') await query("UPDATE project_sms_recipients SET status = 'responded', responded_at = ?, response_source = 'link' WHERE id = ?", [mysqlDate(), recipient.id]);
  if (dispatch.status !== 'responded') await query("UPDATE project_sms_dispatches SET status = 'responded', next_round_at = NULL, updated_at = ? WHERE id = ?", [mysqlDate(), dispatch.id]);
  return dispatch;
}

export async function processDueSmsDispatches() {
  const due = await query("SELECT id FROM project_sms_dispatches WHERE status = 'active' AND next_round_at IS NOT NULL AND next_round_at <= ? ORDER BY next_round_at ASC LIMIT 20", [Date.now()]);
  for (const row of due) {
    try { await sendNextSmsRound(row.id); } catch (error) { console.error('Auto SMS round failed:', row.id, error?.message || String(error)); }
  }
}

export function startSmsScheduler() {
  if (globalThis.__xunjianSmsScheduler) return;
  const timer = setInterval(() => { processDueSmsDispatches().catch((error) => console.error('SMS scheduler error:', error?.message || String(error))); }, 60000);
  if (timer.unref) timer.unref();
  globalThis.__xunjianSmsScheduler = timer;
}
