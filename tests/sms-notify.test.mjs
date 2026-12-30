import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'xunjian-sms-'));
const PASSWORD = 'SmsNotify12345';
const SUPER = { phone: '13920000009', email: 'sms-super@test.example', name: '短信测试总管理' };
const DB_PATH = path.join(TMP_DIR, 'data', 'xunjian.db');
let baseUrl = '';
let serverProcess = null;
let serverLogs = '';
let superCookie = '';
let superId = '';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      server.close((error) => (error ? reject(error) : resolve(port)));
    });
  });
}

function cookieFrom(response) {
  const raw = response.headers.get('set-cookie') || '';
  const match = raw.match(/xunjian_session=([^;]+)/);
  return match ? 'xunjian_session=' + match[1] : '';
}

async function api(method, pathname, { body, cookie, redirect = 'follow' } = {}) {
  const headers = {};
  if (cookie) headers.Cookie = cookie;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(baseUrl + pathname, {
    method, headers, redirect,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const text = await response.text();
  let data = null;
  try { data = JSON.parse(text); } catch (_) { data = text; }
  return { status: response.status, data, cookie: cookieFrom(response), headers: response.headers };
}

before(async () => {
  const port = await freePort();
  baseUrl = 'http://127.0.0.1:' + port;
  serverProcess = spawn(process.execPath, ['server/server.js'], {
    cwd: ROOT,
    env: {
      ...process.env,
      PORT: String(port),
      HOST: '127.0.0.1',
      XUNJIAN_DATA_DIR: path.join(TMP_DIR, 'data'),
      XUNJIAN_UPLOADS_DIR: path.join(TMP_DIR, 'uploads'),
      XUNJIAN_SUPER_ADMIN_IDENTIFIERS: SUPER.phone,
      XUNJIAN_OTP_MODE: 'demo',
      XUNJIAN_SMS_ROUND_INTERVAL_MINUTES: '60',
      XUNJIAN_SMS_SCHEDULER_INTERVAL_MS: '200',
      XUNJIAN_PUBLIC_ORIGIN: baseUrl
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  serverProcess.stdout.on('data', (chunk) => { serverLogs += chunk.toString(); });
  serverProcess.stderr.on('data', (chunk) => { serverLogs += chunk.toString(); });
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      const response = await fetch(baseUrl + '/api/health');
      if (response.ok) return;
    } catch (_) { /* server still starting */ }
    await sleep(100);
  }
  throw new Error('sms test server did not start\n' + serverLogs);
});

after(async () => {
  if (serverProcess && !serverProcess.killed) {
    serverProcess.kill();
    await new Promise((resolve) => {
      const timer = setTimeout(resolve, 3000);
      serverProcess.once('exit', () => { clearTimeout(timer); resolve(); });
    });
  }
  fs.rmSync(TMP_DIR, { recursive: true, force: true });
});

test('项目短信通知按一家解决优先 / 就近优先分轮，并支持两轮后兜底和响应停止', async () => {
  const code = await api('POST', '/api/auth/request-code', {
    body: { identifier: SUPER.phone, accountType: 'individual', purpose: 'register', email: SUPER.email }
  });
  assert.equal(code.status, 200, JSON.stringify(code.data));
  const registration = await api('POST', '/api/auth/register-individual', {
    body: { name: SUPER.name, city: '杭州', phone: SUPER.phone, email: SUPER.email, code: code.data.demoCode, password: PASSWORD }
  });
  assert.equal(registration.status, 200, JSON.stringify(registration.data));
  superCookie = registration.cookie;
  superId = registration.data.auth.user.id;

  const now = new Date().toISOString();
  const db = new DatabaseSync(DB_PATH);
  const insertUser = db.prepare(`
    INSERT INTO users (id, role, company_name, city, contact, account, password_hash, created_at, name, phone, email, enterprise_id, enterprise_role, membership_status, updated_at)
    VALUES (?, 'enterprise', ?, '杭州', ?, ?, 'x', ?, ?, ?, ?, ?, 'primary', 'active', ?)
  `);
  const suppliers = [
    { no: 1, city: '杭州', capacity: 20, phone: '13920010001' },
    { no: 2, city: '杭州', capacity: 30, phone: '13920010002' },
    { no: 3, city: '杭州', capacity: 4, phone: '13920010003' },
    { no: 4, city: '杭州', capacity: 50, phone: '13920010004' },
    { no: 5, city: '杭州', capacity: 78, phone: '13920010005' },
    { no: 6, city: '宁波', capacity: 120, phone: '13920010006' },
    { no: 7, city: '宁波', capacity: 130, phone: '13920010007' }
  ];
  suppliers.forEach((item) => {
    insertUser.run(
      'usr-sms-' + item.no, 'SMS供应商' + item.no, item.phone, item.phone, now, 'SMS供应商' + item.no,
      item.phone, 'sms-' + item.no + '@test.example', 'ent-sms-' + item.no, now
    );
  });
  db.close();

  const boot = await api('GET', '/api/bootstrap', { cookie: superCookie });
  assert.equal(boot.status, 200, JSON.stringify(boot.data));
  const state = boot.data.state;
  state.projects.push({
    id: 'sms-proj', name: '短信通知测试项目', city: '杭州', province: '浙江', district: '临平', stage: '主体施工',
    riskLevel: 'medium', procurementType: 'normal', budgetWan: 100, ownerName: '短信测试', description: '',
    deadline: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10), publishedAt: now.slice(0, 10), createdAt: now,
    verifiedAt: now, verified: true, hot: false, demo: false, createdByUser: true, ownerId: superId,
    createdBy: superId, createdByName: SUPER.name, tags: [], bidFiles: [],
    materials: [{ id: 'sms-mat', category: '螺纹钢', spec: 'HRB400 Φ20', quantity: 100, unit: '吨', locked: 0, targetPrice: 3500 }]
  });
  suppliers.forEach((item) => {
    state.suppliers.push({
      id: 'sms-sup-' + item.no, companyId: 'sms-company-' + item.no, name: 'SMS供应商' + item.no,
      city: item.city, district: '', address: '测试地址', licenseNo: '91330100SMSTEST' + String(item.no).padStart(3, '0'),
      serviceAreas: [item.city], ownerId: 'ent-sms-' + item.no, verified: true, quantity: 0,
      offers: [{
        id: 'sms-offer-' + item.no, category: '螺纹钢', spec: 'HRB400 Φ20', listingType: 'normal', qualityGrade: 'B',
        cost: 2500, price: 3000 + item.no, capacity: item.capacity, leadDays: 3,
        reviewStatus: 'approved', images: []
      }]
    });
  });
  const put = await api('PUT', '/api/state', { cookie: superCookie, body: { state } });
  assert.equal(put.status, 200, JSON.stringify(put.data));

  const completePlan = await api('GET', '/api/projects/sms-proj/materials/sms-mat/sms-plan?preference=complete', { cookie: superCookie });
  assert.equal(completePlan.status, 200, JSON.stringify(completePlan.data));
  assert.equal(completePlan.data.rounds.length, 3);
  assert.deepEqual(completePlan.data.rounds[0].recipients.map((item) => item.capacity).sort((a, b) => a - b), [120, 130]);
  assert.deepEqual(completePlan.data.rounds[1].recipients.map((item) => item.capacity).sort((a, b) => a - b), [120, 130]);
  assert.deepEqual(completePlan.data.rounds[2].recipients.map((item) => item.capacity).sort((a, b) => a - b), [4, 20, 30, 50, 78]);

  const nearestPlan = await api('GET', '/api/projects/sms-proj/materials/sms-mat/sms-plan?preference=nearest', { cookie: superCookie });
  assert.equal(nearestPlan.status, 200, JSON.stringify(nearestPlan.data));
  assert.equal(nearestPlan.data.rounds.length, 2);
  assert.deepEqual(nearestPlan.data.rounds[0].recipients.map((item) => item.capacity).sort((a, b) => a - b), [4, 20, 30, 50, 78]);
  assert.deepEqual(nearestPlan.data.rounds[1].recipients.map((item) => item.capacity).sort((a, b) => a - b), [120, 130]);

  const created = await api('POST', '/api/projects/sms-proj/materials/sms-mat/sms-notify', { cookie: superCookie, body: { preference: 'complete' } });
  assert.equal(created.status, 200, JSON.stringify(created.data));
  assert.equal(created.data.sms.mode, 'demo');
  assert.equal(created.data.dispatch.currentRound, 1);
  assert.equal(created.data.dispatch.status, 'active');
  const firstRound = created.data.dispatch.rounds[0];
  assert.ok(firstRound.recipients.every((item) => item.status === 'sent'));
  assert.ok(firstRound.recipients.every((item) => item.maskedPhone.includes('****')));
  const dispatchId = created.data.dispatch.id;

  // 自动调度：把下一轮时间拨到过去，调度器应自动发送第二轮。
  const dueDb = new DatabaseSync(DB_PATH);
  dueDb.prepare('UPDATE project_sms_dispatches SET next_round_at = 1 WHERE id = ?').run(dispatchId);
  dueDb.close();
  await sleep(700);
  const autoNext = await api('GET', '/api/projects/sms-proj/materials/sms-mat/sms-dispatch', { cookie: superCookie });
  assert.equal(autoNext.status, 200, JSON.stringify(autoNext.data));
  assert.equal(autoNext.data.dispatch.currentRound, 2, 'auto scheduler should send round 2');
  let next = await api('POST', '/api/sms-dispatches/' + dispatchId + '/next', { cookie: superCookie, body: {} });
  assert.equal(next.status, 200, JSON.stringify(next.data));
  assert.equal(next.data.dispatch.currentRound, 3);
  assert.equal(next.data.dispatch.status, 'exhausted');

  const second = await api('POST', '/api/projects/sms-proj/materials/sms-mat/sms-notify', { cookie: superCookie, body: { preference: 'nearest' } });
  assert.equal(second.status, 200, JSON.stringify(second.data));
  const secondId = second.data.dispatch.id;
  const checkDb = new DatabaseSync(DB_PATH);
  const token = checkDb.prepare("SELECT response_token FROM project_sms_recipients WHERE dispatch_id = ? AND round_number = 1 LIMIT 1").get(secondId).response_token;
  checkDb.close();
  const link = await api('GET', '/api/sms-response/' + token, { redirect: 'manual' });
  assert.equal(link.status, 302);
  assert.match(String(link.headers.get('location') || ''), /view=project/);
  const afterResponse = await api('GET', '/api/projects/sms-proj/materials/sms-mat/sms-dispatch', { cookie: superCookie });
  assert.equal(afterResponse.status, 200, JSON.stringify(afterResponse.data));
  assert.equal(afterResponse.data.dispatch.status, 'responded');
  assert.equal(afterResponse.data.dispatch.currentRound, 1);
  const blocked = await api('POST', '/api/sms-dispatches/' + secondId + '/next', { cookie: superCookie, body: {} });
  assert.equal(blocked.status, 200, JSON.stringify(blocked.data));
  assert.equal(blocked.data.dispatch.status, 'responded');
  assert.equal(blocked.data.dispatch.currentRound, 1);
});
