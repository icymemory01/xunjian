import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'xunjian-auth-enterprise-'));
const PASSWORD = 'Leader12345';
const NEW_PASSWORD = 'Leader67890';
const SUPER_ADMIN = {
  phone: '13910000005',
  email: 'super-admin@test.example',
  name: '测试总管理'
};
const LEADER = {
  phone: '13910000001',
  email: 'leader@test.example',
  name: '测试负责人',
  companyName: '测试共享建材有限公司',
  creditCode: '91330100MA2TEST001'
};
const MEMBER = {
  phone: '13910000002',
  email: 'member@test.example',
  name: '测试成员'
};
const PENDING_MEMBER = {
  phone: '13910000003',
  email: 'pending@test.example',
  name: '待审成员'
};
const PENDING_ENTERPRISE = {
  phone: '13910000004',
  email: 'pending-enterprise@test.example',
  name: '待审企业负责人',
  companyName: '测试待审建材有限公司',
  creditCode: '91330100MA2TEST002'
};

let baseUrl = '';
let serverProcess = null;
let serverLogs = '';
let enterpriseId = '';
let leaderCookie = '';
let memberCookie = '';
let pendingMemberCookie = '';
let adminCookie = '';
let pendingMemberId = '';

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

async function api(method, pathname, { body, cookie } = {}) {
  const headers = {};
  if (cookie) headers.Cookie = cookie;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(baseUrl + pathname, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  let data = null;
  const text = await response.text();
  try { data = JSON.parse(text); } catch (_) { data = text; }
  return { status: response.status, data, cookie: cookieFrom(response) };
}

async function requestCode(identifier, email, accountType, purpose) {
  const payload = { identifier, accountType, purpose };
  if (email) payload.email = email;
  const result = await api('POST', '/api/auth/request-code', { body: payload });
  assert.equal(result.status, 200, 'request-code failed: ' + JSON.stringify(result.data));
  assert.match(result.data.demoCode, /^\d{6}$/);
  return result.data.demoCode;
}

async function registerEnterprise(account) {
  const code = await requestCode(account.phone, account.email, 'enterprise', 'register');
  return api('POST', '/api/auth/register', {
    body: {
      companyName: account.companyName,
      creditCode: account.creditCode,
      name: account.name,
      city: '杭州',
      phone: account.phone,
      email: account.email,
      code,
      password: PASSWORD
    }
  });
}

async function registerPersonal(account) {
  const code = await requestCode(account.phone, account.email, 'individual', 'register');
  return api('POST', '/api/auth/register-individual', {
    body: {
      name: account.name,
      city: '杭州',
      phone: account.phone,
      email: account.email,
      code,
      password: PASSWORD
    }
  });
}

async function loginPassword(identifier, password = PASSWORD) {
  return api('POST', '/api/auth/login-password', {
    body: { identifier, password, accountType: 'enterprise' }
  });
}

async function loginWithCode(phone) {
  const code = await requestCode(phone, '', 'enterprise', 'login');
  return api('POST', '/api/auth/login', {
    body: { identifier: phone, code, accountType: 'enterprise' }
  });
}

before(async () => {
  const port = await freePort();
  baseUrl = 'http://127.0.0.1:' + port;
  serverProcess = spawn(process.execPath, [path.join(ROOT, 'server', 'server.js')], {
    cwd: ROOT,
    env: {
      ...process.env,
      PORT: String(port),
      HOST: '127.0.0.1',
      XUNJIAN_DATA_DIR: path.join(TMP_DIR, 'data'),
      XUNJIAN_UPLOADS_DIR: path.join(TMP_DIR, 'uploads'),
      XUNJIAN_SUPER_ADMIN_IDENTIFIERS: SUPER_ADMIN.phone,
      XUNJIAN_OTP_MODE: 'demo'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  serverProcess.stdout.on('data', (chunk) => { serverLogs += chunk.toString(); });
  serverProcess.stderr.on('data', (chunk) => { serverLogs += chunk.toString(); });

  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      const response = await fetch(baseUrl + '/api/health');
      if (response.ok) return;
    } catch (_) {
      /* server still starting */
    }
    await sleep(100);
  }
  throw new Error('test server did not start\n' + serverLogs);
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

test('注册与企业待审核期间，企业功能关闭', async () => {
  const registered = await registerEnterprise(LEADER);
  assert.equal(registered.status, 200, JSON.stringify(registered.data));
  assert.equal(registered.data.auth.user.role, 'enterprise');
  assert.equal(registered.data.auth.user.enterprise.status, 'pending_review');
  assert.equal(registered.data.auth.user.workspaceId, null);
  assert.equal(registered.data.auth.user.enterpriseRole, 'primary');

  const pendingLogin = await loginPassword(LEADER.email);
  assert.equal(pendingLogin.status, 200);
  leaderCookie = pendingLogin.cookie;
  assert.equal(pendingLogin.data.auth.user.workspaceId, null);

  const bootstrap = await api('GET', '/api/bootstrap', { cookie: leaderCookie });
  assert.equal(bootstrap.status, 200);
  assert.equal(bootstrap.data.restricted, true);
  const state = bootstrap.data.state;
  enterpriseId = bootstrap.data.auth.user.enterpriseId;
  state.projects.push({ id: 'pending-project', ownerId: enterpriseId, name: '未授权项目' });
  const blocked = await api('PUT', '/api/state', { cookie: leaderCookie, body: { state } });
  assert.equal(blocked.status, 403);
  assert.match(blocked.data.error, /企业尚未通过审核/);

  const overview = await api('GET', '/api/enterprise/overview', { cookie: leaderCookie });
  assert.equal(overview.status, 200);
  assert.equal(overview.data.enterprise.status, 'pending_review');
  assert.equal(overview.data.me.membershipStatus, 'active');
});

test('管理员审核企业后，第一负责人进入企业工作区', async () => {
  const admin = await registerPersonal(SUPER_ADMIN);
  assert.equal(admin.status, 200, JSON.stringify(admin.data));
  assert.equal(admin.data.auth.user.isSuperAdmin, true);
  assert.equal(admin.data.auth.user.isAdmin, true);
  adminCookie = admin.cookie;

  const list = await api('GET', '/api/admin/enterprises', { cookie: adminCookie });
  assert.equal(list.status, 200);
  assert.equal(list.data.enterprises.find((item) => item.id === enterpriseId).status, 'pending_review');

  const approved = await api('POST', '/api/admin/enterprises/' + enterpriseId + '/approve', {
    cookie: adminCookie,
    body: { creditGrade: 'A', creditScore: 88, reviewNote: '测试审核通过' }
  });
  assert.equal(approved.status, 200);

  const me = await api('GET', '/api/auth/me', { cookie: leaderCookie });
  assert.equal(me.status, 200);
  assert.equal(me.data.auth.user.workspaceId, enterpriseId);
  assert.equal(me.data.auth.user.enterprise.status, 'active');
  assert.equal(me.data.auth.user.enterprise.creditGrade, 'A');
  assert.equal(me.data.auth.user.enterprise.creditScore, 88);
});

test('后续负责人先待第一负责人审批，审批前不能写企业数据', async () => {
  const second = await api('POST', '/api/auth/register', {
    body: {
      companyName: LEADER.companyName,
      creditCode: LEADER.creditCode,
      name: MEMBER.name,
      city: '杭州',
      phone: MEMBER.phone,
      email: MEMBER.email,
      code: await requestCode(MEMBER.phone, MEMBER.email, 'enterprise', 'register'),
      password: PASSWORD
    }
  });
  assert.equal(second.status, 200, JSON.stringify(second.data));
  assert.equal(second.data.auth.user.membershipStatus, 'pending');
  assert.equal(second.data.auth.user.workspaceId, null);
  assert.equal(second.data.auth.user.enterpriseRole, 'member');
  memberCookie = (await loginPassword(MEMBER.email)).cookie;

  const pendingBootstrap = await api('GET', '/api/bootstrap', { cookie: memberCookie });
  const blocked = await api('PUT', '/api/state', {
    cookie: memberCookie,
    body: { state: pendingBootstrap.data.state }
  });
  assert.equal(blocked.status, 403);

  const leaderOverview = await api('GET', '/api/enterprise/overview', { cookie: leaderCookie });
  const pendingMember = leaderOverview.data.members.find((member) => member.phone === MEMBER.phone);
  assert.ok(pendingMember);
  assert.equal(pendingMember.membershipStatus, 'pending');

  const approved = await api('POST', '/api/enterprise/members/' + pendingMember.id + '/approve', {
    cookie: leaderCookie,
    body: {}
  });
  assert.equal(approved.status, 200);

  const me = await api('GET', '/api/auth/me', { cookie: memberCookie });
  assert.equal(me.data.auth.user.membershipStatus, 'active');
  assert.equal(me.data.auth.user.workspaceId, enterpriseId);
});

test('其他企业负责人也可以审批加入申请', async () => {
  const pending = await api('POST', '/api/auth/register', {
    body: {
      companyName: LEADER.companyName,
      creditCode: LEADER.creditCode,
      name: PENDING_MEMBER.name,
      city: '杭州',
      phone: PENDING_MEMBER.phone,
      email: PENDING_MEMBER.email,
      code: await requestCode(PENDING_MEMBER.phone, PENDING_MEMBER.email, 'enterprise', 'register'),
      password: PASSWORD
    }
  });
  assert.equal(pending.status, 200, JSON.stringify(pending.data));
  pendingMemberCookie = (await loginPassword(PENDING_MEMBER.email)).cookie;
  const overview = await api('GET', '/api/enterprise/overview', { cookie: leaderCookie });
  pendingMemberId = overview.data.members.find((member) => member.phone === PENDING_MEMBER.phone).id;

  const pendingBootstrap = await api('GET', '/api/bootstrap', { cookie: pendingMemberCookie });
  assert.equal(pendingBootstrap.data.restricted, true);

  const approved = await api('POST', '/api/enterprise/members/' + pendingMemberId + '/approve', {
    cookie: memberCookie,
    body: {}
  });
  assert.equal(approved.status, 200, JSON.stringify(approved.data));
  const me = await api('GET', '/api/auth/me', { cookie: pendingMemberCookie });
  assert.equal(me.data.auth.user.membershipStatus, 'active');
  assert.equal(me.data.auth.user.workspaceId, enterpriseId);
});

test('企业负责人共享项目数据，服务端保留创建人', async () => {
  const leaderBootstrap = await api('GET', '/api/bootstrap', { cookie: leaderCookie });
  const state = leaderBootstrap.data.state;
  state.projects.push({
    id: 'shared-project-leader',
    name: '负责人发布项目',
    ownerId: enterpriseId,
    createdBy: leaderBootstrap.data.auth.user.id,
    createdByName: LEADER.name,
    createdByUser: true,
    verified: false
  });
  const write = await api('PUT', '/api/state', { cookie: leaderCookie, body: { state } });
  assert.equal(write.status, 200, JSON.stringify(write.data));

  const memberBootstrap = await api('GET', '/api/bootstrap', { cookie: memberCookie });
  assert.ok(memberBootstrap.data.state.projects.some((project) => project.id === 'shared-project-leader'));

  const memberState = memberBootstrap.data.state;
  memberState.projects.push({
    id: 'shared-project-member',
    name: '成员发布项目',
    ownerId: enterpriseId,
    createdBy: memberBootstrap.data.auth.user.id,
    createdByName: MEMBER.name,
    createdByUser: true,
    verified: false
  });
  const memberWrite = await api('PUT', '/api/state', { cookie: memberCookie, body: { state: memberState } });
  assert.equal(memberWrite.status, 200, JSON.stringify(memberWrite.data));

  const leaderAfter = await api('GET', '/api/bootstrap', { cookie: leaderCookie });
  const shared = leaderAfter.data.state.projects.filter((project) => project.ownerId === enterpriseId);
  assert.ok(shared.some((project) => project.id === 'shared-project-member'));
  assert.equal(shared.find((project) => project.id === 'shared-project-leader').createdByName, LEADER.name);

});

test('企业负责人共享供应商、货源、报价、锁定与信用线索，并各自保留创建人', async () => {
  const adminBootstrap = await api('GET', '/api/bootstrap', { cookie: adminCookie });
  const adminState = adminBootstrap.data.state;
  adminState.companies.push({
    id: 'company-shared-offer', name: '共享已核验供应商有限公司', ownerId: enterpriseId,
    verified: true, chamberRecords: [], createdByName: LEADER.name
  });
  adminState.suppliers.push({
    id: 'supplier-shared-offer', companyId: 'company-shared-offer', name: '共享已核验供应商有限公司',
    ownerId: enterpriseId, verified: true, createdByName: LEADER.name,
    offers: [{
      id: 'offer-shared-offer', category: '螺纹钢', spec: 'HRB400 20mm',
      listingType: 'normal', qualityGrade: 'B', cost: 3000, price: 3300, capacity: 100, leadDays: 3,
      reviewStatus: 'approved', images: [{ name: 'seed.jpg', url: '/uploads/seed.jpg' }]
    }]
  });
  adminState.projects.push({
    id: 'project-shared-quote', name: '共享报价目标项目', ownerId: 'external-workspace',
    verified: true, createdByUser: true, city: '杭州', riskLevel: 'medium',
    materials: [{ id: 'material-shared-quote', category: '螺纹钢', spec: 'HRB400 20mm', quantity: 100, unit: '吨' }]
  });
  const seeded = await api('PUT', '/api/state', { cookie: adminCookie, body: { state: adminState } });
  assert.equal(seeded.status, 200, JSON.stringify(seeded.data));

  const memberBootstrap = await api('GET', '/api/bootstrap', { cookie: memberCookie });
  let memberState = memberBootstrap.data.state;
  const memberActor = memberBootstrap.data.auth.user;
  const targetedSupplier = memberState.suppliers.find((supplier) => supplier.id === 'supplier-shared-offer');
  targetedSupplier.offers.push({
    id: 'offer-shared-member', category: '螺纹钢', spec: 'HRB400 22mm',
    listingType: 'normal', qualityGrade: 'B', cost: 3100, price: 3400, capacity: 80, leadDays: 4,
    reviewStatus: 'pending', images: [{ name: 'member-offer.jpg', url: '/uploads/member-offer.jpg' }],
    createdBy: memberActor.id, createdByName: memberActor.name
  });
  memberState.companies.push({
    id: 'company-shared-member', name: '共享待核验供应商有限公司', ownerId: enterpriseId,
    verified: false, chamberRecords: [], createdByName: MEMBER.name
  });
  memberState.suppliers.push({
    id: 'supplier-shared-member', companyId: 'company-shared-member', name: '共享待核验供应商有限公司',
    city: '宁波', district: '鄞州', address: '宁波市鄞州区测试路 1 号', licenseNo: '91330200TEST000001', serviceAreas: ['宁波'],
    ownerId: enterpriseId, verified: false, createdByName: MEMBER.name, offers: []
  });
  const memberWrite = await api('PUT', '/api/state', { cookie: memberCookie, body: { state: memberState } });
  assert.equal(memberWrite.status, 200, JSON.stringify(memberWrite.data));

  const afterMember = (await api('GET', '/api/bootstrap', { cookie: leaderCookie })).data.state;
  assert.ok(afterMember.suppliers.some((supplier) => supplier.id === 'supplier-shared-member'));
  assert.ok(afterMember.suppliers.find((supplier) => supplier.id === 'supplier-shared-offer').offers
    .some((offer) => offer.id === 'offer-shared-member' && offer.createdByName === MEMBER.name));

  const leaderState = afterMember;
  leaderState.quotes.push({
    id: 'quote-shared-1', projectId: 'project-shared-quote', materialId: 'material-shared-quote',
    supplierId: 'supplier-shared-offer', offerId: 'offer-shared-offer', ownerId: enterpriseId,
    category: '螺纹钢', spec: 'HRB400 20mm', unit: '吨', listingType: 'normal', qualityGrade: 'B',
    price: 3350, quantity: 20, leadDays: 3, status: '已报价', createdByName: LEADER.name
  });
  leaderState.deals.push({
    id: 'deal-shared-1', projectId: 'project-shared-quote', materialId: 'material-shared-quote',
    supplierId: 'supplier-shared-offer', quantity: 20, unitPrice: 3350, deliveryDays: 3,
    status: '已锁定', ownerId: enterpriseId, createdByName: LEADER.name
  });
  leaderState.creditSubmissions.push({
    id: 'credit-shared-1', companyId: 'company-shared-offer', kind: 'report', type: '价格异常',
    description: '共享信用线索测试', status: '待核验', ownerId: enterpriseId, createdByName: LEADER.name
  });
  const leaderWrite = await api('PUT', '/api/state', { cookie: leaderCookie, body: { state: leaderState } });
  assert.equal(leaderWrite.status, 200, JSON.stringify(leaderWrite.data));

  const memberAfter = (await api('GET', '/api/bootstrap', { cookie: memberCookie })).data.state;
  assert.ok(memberAfter.quotes.some((quote) => quote.id === 'quote-shared-1' && quote.createdByName === LEADER.name));
  assert.ok(memberAfter.deals.some((deal) => deal.id === 'deal-shared-1' && deal.ownerId === enterpriseId));
  assert.ok(memberAfter.creditSubmissions.some((submission) => submission.id === 'credit-shared-1' && submission.ownerId === enterpriseId));

  const quoteMemberState = memberAfter;
  quoteMemberState.quotes.find((quote) => quote.id === 'quote-shared-1').price = 3320;
  const quoteMemberWrite = await api('PUT', '/api/state', { cookie: memberCookie, body: { state: quoteMemberState } });
  assert.equal(quoteMemberWrite.status, 200, JSON.stringify(quoteMemberWrite.data));
  const leaderAfterQuote = (await api('GET', '/api/bootstrap', { cookie: leaderCookie })).data.state;
  assert.equal(leaderAfterQuote.quotes.find((quote) => quote.id === 'quote-shared-1').price, 3320);
});

test('密码登录、手机号验证码登录与绑定手机重置密码', async () => {
  const emailLogin = await loginPassword(LEADER.email);
  assert.equal(emailLogin.status, 200);
  assert.equal(emailLogin.data.auth.user.workspaceId, enterpriseId);
  const phoneLogin = await loginPassword(LEADER.phone);
  assert.equal(phoneLogin.status, 200);

  const codeLogin = await loginWithCode(LEADER.phone);
  assert.equal(codeLogin.status, 200);
  assert.equal(codeLogin.data.auth.user.name, LEADER.name);

  const codeToEmail = await api('POST', '/api/auth/request-code', {
    body: { identifier: LEADER.email, accountType: 'enterprise', purpose: 'login' }
  });
  assert.equal(codeToEmail.status, 400);

  const resetCode = await requestCode(LEADER.email, '', 'enterprise', 'reset');
  const reset = await api('POST', '/api/auth/password/reset', {
    body: { identifier: LEADER.email, accountType: 'enterprise', code: resetCode, password: NEW_PASSWORD }
  });
  assert.equal(reset.status, 200);

  const oldPassword = await loginPassword(LEADER.email, PASSWORD);
  assert.equal(oldPassword.status, 401);
  const newPassword = await loginPassword(LEADER.email, NEW_PASSWORD);
  assert.equal(newPassword.status, 200);
  leaderCookie = newPassword.cookie;
});

test('管理员审核通过前，驳回企业仍关闭企业功能', async () => {
  const registered = await registerEnterprise(PENDING_ENTERPRISE);
  assert.equal(registered.status, 200);
  assert.equal(registered.data.auth.user.enterprise.status, 'pending_review');
  const pendingCookie = (await loginPassword(PENDING_ENTERPRISE.email)).cookie;
  const pendingBootstrap = await api('GET', '/api/bootstrap', { cookie: pendingCookie });
  assert.equal(pendingBootstrap.data.restricted, true);
  assert.equal(pendingBootstrap.data.state.projects.length, 0);
  const list = await api('GET', '/api/admin/enterprises', { cookie: adminCookie });
  const pendingEnterprise = list.data.enterprises.find((item) => item.creditCode === PENDING_ENTERPRISE.creditCode);
  assert.ok(pendingEnterprise);

  const rejected = await api('POST', '/api/admin/enterprises/' + pendingEnterprise.id + '/reject', {
    cookie: adminCookie,
    body: { reviewNote: '测试驳回' }
  });
  assert.equal(rejected.status, 200);

  const me = await api('GET', '/api/auth/me', { cookie: pendingCookie });
  assert.equal(me.data.auth.user.enterprise.status, 'rejected');
  assert.equal(me.data.auth.user.workspaceId, null);
});
