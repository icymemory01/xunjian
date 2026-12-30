import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'xunjian-role-model-'));
const PASSWORD = 'RoleModel12345';
const SUPER = { phone: '13910000009', email: 'super@test.example', name: '测试总管理' };
const APPLICANT = { phone: '13910000010', email: 'applicant@test.example', name: '测试申请管理员' };
const LEADER_A = { phone: '13910000011', email: 'leader-a@test.example', name: '测试企业负责人甲' };
const MEMBER_B = { phone: '13910000012', email: 'member-b@test.example', name: '测试企业负责人乙' };
const INVITEE_C = { phone: '13910000013', email: 'invitee-c@test.example', name: '测试受邀负责人丙' };
const JOINER_D = { phone: '13910000014', email: 'joiner-d@test.example', name: '测试申请加入负责人丁' };
const ENTERPRISE = { name: '角色测试建筑工程有限公司', creditCode: '91330100MA2ROLE001', city: '杭州' };

let baseUrl = '';
let serverProcess = null;
let serverLogs = '';
let superCookie = '';
let applicantCookie = '';
let leaderACookie = '';
let memberBCookie = '';
let inviteeCCookie = '';
let joinerDCookie = '';
let applicantId = '';
let memberBId = '';
let applicantAdminUserId = '';
let enterpriseId = '';
let joinRequestId = '';
let inviteRequestId = '';
let joinRequestDId = '';
let exitRequestId = '';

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
  const text = await response.text();
  let data = null;
  try { data = JSON.parse(text); } catch (_) { data = text; }
  return { status: response.status, data, cookie: cookieFrom(response) };
}

async function requestCode(identifier, email, purpose) {
  const result = await api('POST', '/api/auth/request-code', {
    body: { identifier, accountType: 'individual', purpose, email }
  });
  assert.equal(result.status, 200, 'request-code failed: ' + JSON.stringify(result.data));
  return result.data.demoCode;
}

async function registerPersonal(account, { applyAdmin = false } = {}) {
  const result = await api('POST', '/api/auth/register-individual', {
    body: {
      name: account.name,
      city: '杭州',
      phone: account.phone,
      email: account.email,
      code: await requestCode(account.phone, account.email, 'register'),
      password: PASSWORD,
      applyAdmin
    }
  });
  assert.equal(result.status, 200, 'personal register failed: ' + JSON.stringify(result.data));
  return result;
}

async function loginPassword(identifier, accountType = 'individual') {
  return api('POST', '/api/auth/login-password', {
    body: { identifier, password: PASSWORD, accountType }
  });
}

async function me(cookie) {
  const result = await api('GET', '/api/auth/me', { cookie });
  assert.equal(result.status, 200, JSON.stringify(result.data));
  return result.data.auth;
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
      XUNJIAN_SSO_SECRET: 'xunjian-sso-test-secret-0123456789abcdef',
      XUNJIAN_JISHOU_ORIGIN: 'https://xunjian-jishou.wwyl-room.cn',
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
  throw new Error('role model test server did not start\n' + serverLogs);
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

test('总管理账号由手机号识别，管理员申请由总管理审批并可撤销', async () => {
  const superRegistration = await registerPersonal(SUPER);
  superCookie = superRegistration.cookie;
  const superAuth = await me(superCookie);
  assert.equal(superAuth.user.isSuperAdmin, true);
  assert.equal(superAuth.user.isAdmin, true);

  const applicant = await registerPersonal(APPLICANT, { applyAdmin: true });
  applicantCookie = applicant.cookie;
  applicantId = applicant.data.auth.user.id;
  assert.equal(applicant.data.auth.user.isAdmin, false);
  assert.equal(applicant.data.auth.user.adminRequestStatus, 'pending');

  const queue = await api('GET', '/api/admin/admins', { cookie: superCookie });
  assert.equal(queue.status, 200);
  assert.ok(queue.data.pending.some((item) => item.id === applicantId));
  const application = queue.data.pending.find((item) => item.id === applicantId);
  applicantAdminUserId = application.id;

  const approved = await api('POST', '/api/admin/admin-applications/' + applicantAdminUserId + '/approve', {
    cookie: superCookie,
    body: {}
  });
  assert.equal(approved.status, 200, JSON.stringify(approved.data));
  const applicantAfter = await me(applicantCookie);
  assert.equal(applicantAfter.user.isAdmin, true);
  assert.equal(applicantAfter.user.adminRequestStatus, 'approved');

  const adminPage = await api('GET', '/api/admin/enterprises', { cookie: applicantCookie });
  assert.equal(adminPage.status, 200);

  const blockedEnterprise = await api('POST', '/api/account/enterprise/create', {
    cookie: applicantCookie,
    body: { companyName: '管理员不能创建的企业', creditCode: '91330100MA2ROLE999', city: '杭州' }
  });
  assert.equal(blockedEnterprise.status, 409);
  assert.match(blockedEnterprise.data.error, /管理员|个人身份/);
});

test('企业创建、个人申请、企业邀请、非第一负责人审批、退出与总管理撤销', async () => {
  // 该用例在下方创建企业，供后续成员与审批流程使用。
  const leaderARegistration = await registerPersonal(LEADER_A);
  leaderACookie = leaderARegistration.cookie;
  const created = await api('POST', '/api/account/enterprise/create', {
    cookie: leaderACookie,
    body: { companyName: ENTERPRISE.name, creditCode: ENTERPRISE.creditCode, city: ENTERPRISE.city }
  });
  assert.equal(created.status, 200, JSON.stringify(created.data));
  assert.equal(created.data.auth.user.enterpriseRole, 'primary');
  enterpriseId = created.data.auth.user.enterpriseId;
  assert.equal(created.data.enterprise.status, 'pending_review');

  const approveEnterprise = await api('POST', '/api/admin/enterprises/' + enterpriseId + '/approve', {
    cookie: superCookie,
    body: { creditGrade: 'A', creditScore: 90, reviewNote: '角色测试通过' }
  });
  assert.equal(approveEnterprise.status, 200, JSON.stringify(approveEnterprise.data));

  const memberBRegistration = await registerPersonal(MEMBER_B);
  memberBCookie = memberBRegistration.cookie;
  memberBId = memberBRegistration.data.auth.user.id;
  const joinB = await api('POST', '/api/account/enterprise/join', {
    cookie: memberBCookie,
    body: { companyName: ENTERPRISE.name, creditCode: ENTERPRISE.creditCode }
  });
  assert.equal(joinB.status, 200, JSON.stringify(joinB.data));
  joinRequestId = joinB.data.request.id;

  const leaderOverview = await api('GET', '/api/enterprise/overview', { cookie: leaderACookie });
  assert.equal(leaderOverview.status, 200);
  assert.ok(leaderOverview.data.joinRequests.some((item) => item.id === joinRequestId));
  const approveB = await api('POST', '/api/enterprise/requests/' + joinRequestId + '/approve', {
    cookie: leaderACookie,
    body: {}
  });
  assert.equal(approveB.status, 200, JSON.stringify(approveB.data));
  const bAfter = await me(memberBCookie);
  assert.equal(bAfter.role, 'enterprise');
  assert.equal(bAfter.user.enterpriseRole, 'member');

  const inviteeCRegistration = await registerPersonal(INVITEE_C);
  inviteeCCookie = inviteeCRegistration.cookie;
  const inviteC = await api('POST', '/api/enterprise/invitations', {
    cookie: leaderACookie,
    body: { identifier: INVITEE_C.phone }
  });
  assert.equal(inviteC.status, 200, JSON.stringify(inviteC.data));
  inviteRequestId = inviteC.data.request.id;
  const inviteeAccount = await api('GET', '/api/account/overview', { cookie: inviteeCCookie });
  assert.equal(inviteeAccount.status, 200);
  assert.ok(inviteeAccount.data.invitations.some((item) => item.id === inviteRequestId));
  const acceptC = await api('POST', '/api/account/enterprise/invitations/' + inviteRequestId + '/accept', {
    cookie: inviteeCCookie,
    body: {}
  });
  assert.equal(acceptC.status, 200, JSON.stringify(acceptC.data));
  const cAfter = await me(inviteeCCookie);
  assert.equal(cAfter.role, 'enterprise');

  const joinerDRegistration = await registerPersonal(JOINER_D);
  joinerDCookie = joinerDRegistration.cookie;
  const joinD = await api('POST', '/api/account/enterprise/join', {
    cookie: joinerDCookie,
    body: { companyName: ENTERPRISE.name, creditCode: ENTERPRISE.creditCode }
  });
  assert.equal(joinD.status, 200, JSON.stringify(joinD.data));
  joinRequestDId = joinD.data.request.id;

  const memberBOverview = await api('GET', '/api/enterprise/overview', { cookie: memberBCookie });
  assert.equal(memberBOverview.status, 200);
  assert.ok(memberBOverview.data.joinRequests.some((item) => item.id === joinRequestDId));
  const approveDByMember = await api('POST', '/api/enterprise/requests/' + joinRequestDId + '/approve', {
    cookie: memberBCookie,
    body: {}
  });
  assert.equal(approveDByMember.status, 200, JSON.stringify(approveDByMember.data));
  const dAfter = await me(joinerDCookie);
  assert.equal(dAfter.role, 'enterprise');

  const primaryExitBlocked = await api('POST', '/api/account/enterprise/exit', {
    cookie: leaderACookie,
    body: {}
  });
  assert.equal(primaryExitBlocked.status, 409);

  const transfer = await api('POST', '/api/enterprise/transfer-primary', {
    cookie: leaderACookie,
    body: { userId: memberBId }
  });
  assert.equal(transfer.status, 200, JSON.stringify(transfer.data));
  const aAfterTransfer = await me(leaderACookie);
  assert.equal(aAfterTransfer.user.enterpriseRole, 'member');
  const bAfterTransfer = await me(memberBCookie);
  assert.equal(bAfterTransfer.user.enterpriseRole, 'primary');

  const newPrimaryExitBlocked = await api('POST', '/api/account/enterprise/exit', {
    cookie: memberBCookie,
    body: {}
  });
  assert.equal(newPrimaryExitBlocked.status, 409);

  const exitA = await api('POST', '/api/account/enterprise/exit', {
    cookie: leaderACookie,
    body: {}
  });
  assert.equal(exitA.status, 200, JSON.stringify(exitA.data));
  exitRequestId = exitA.data.request.id;
  const bOverviewForExit = await api('GET', '/api/enterprise/overview', { cookie: memberBCookie });
  assert.ok(bOverviewForExit.data.exitRequests.some((item) => item.id === exitRequestId));
  const approveExitA = await api('POST', '/api/enterprise/requests/' + exitRequestId + '/approve', {
    cookie: memberBCookie,
    body: {}
  });
  assert.equal(approveExitA.status, 200, JSON.stringify(approveExitA.data));
  const aAfterExit = await me(leaderACookie);
  assert.equal(aAfterExit.role, 'individual');
  assert.equal(aAfterExit.user.enterpriseId, null);

  const wrongTabLogin = await loginPassword(LEADER_A.phone, 'enterprise');
  assert.equal(wrongTabLogin.status, 200, JSON.stringify(wrongTabLogin.data));
  assert.equal(wrongTabLogin.data.auth.role, 'individual');

  const revoke = await api('POST', '/api/admin/admins/' + applicantAdminUserId + '/revoke', {
    cookie: superCookie,
    body: {}
  });
  assert.equal(revoke.status, 200, JSON.stringify(revoke.data));
  const revokedLogin = await loginPassword(APPLICANT.email, 'individual');
  assert.equal(revokedLogin.status, 200, JSON.stringify(revokedLogin.data));
  assert.equal(revokedLogin.data.auth.user.isAdmin, false);
  assert.equal(revokedLogin.data.auth.user.adminRequestStatus, 'revoked');
  const revokedAdminPage = await api('GET', '/api/admin/enterprises', { cookie: revokedLogin.cookie });
  assert.equal(revokedAdminPage.status, 403);
});

test('待审核企业创建人可以取消注册并恢复个人身份', async () => {
  const account = { phone: '13910000015', email: 'cancel-leader@test.example', name: '测试待审核企业负责人' };
  const registration = await registerPersonal(account);
  const created = await api('POST', '/api/account/enterprise/create', {
    cookie: registration.cookie,
    body: { companyName: '待审核取消注册有限公司', creditCode: '91330100MA2ROLE002', city: '杭州' }
  });
  assert.equal(created.status, 200, JSON.stringify(created.data));
  assert.equal(created.data.enterprise.status, 'pending_review');
  assert.equal(created.data.auth.user.role, 'enterprise');

  const canceled = await api('POST', '/api/account/enterprise/cancel', {
    cookie: registration.cookie,
    body: {}
  });
  assert.equal(canceled.status, 200, JSON.stringify(canceled.data));
  assert.equal(canceled.data.auth.user.role, 'individual');
  assert.equal(canceled.data.auth.user.enterpriseId, null);
});

test('旧管理员代码入口已移除', async () => {
  const result = await api('POST', '/api/auth/admin-login', { body: { code: 'testadmin' } });
  assert.equal(result.status, 404);
  assert.equal(result.cookie, '');
});

test('个人用户可在个人中心补申请管理员，由总管理审批', async () => {
  const account = { phone: '13910000016', email: 'late-admin@test.example', name: '后续申请管理员' };
  const registration = await registerPersonal(account);
  const before = await me(registration.cookie);
  assert.equal(before.user.isAdmin, false);
  assert.equal(before.user.adminRequestStatus, '');

  const applied = await api('POST', '/api/account/admin-apply', {
    cookie: registration.cookie,
    body: {}
  });
  assert.equal(applied.status, 200, JSON.stringify(applied.data));
  assert.equal(applied.data.adminRequestStatus, 'pending');

  const afterApply = await me(registration.cookie);
  assert.equal(afterApply.user.isAdmin, false);
  assert.equal(afterApply.user.adminRequestStatus, 'pending');

  const duplicate = await api('POST', '/api/account/admin-apply', {
    cookie: registration.cookie,
    body: {}
  });
  assert.equal(duplicate.status, 409);

  const queue = await api('GET', '/api/admin/admins', { cookie: superCookie });
  assert.equal(queue.status, 200);
  const application = queue.data.pending.find((item) => item.id === registration.data.auth.user.id);
  assert.ok(application);

  const approved = await api('POST', '/api/admin/admin-applications/' + application.id + '/approve', {
    cookie: superCookie,
    body: {}
  });
  assert.equal(approved.status, 200, JSON.stringify(approved.data));
  const afterApproval = await me(registration.cookie);
  assert.equal(afterApproval.user.isAdmin, true);
  assert.equal(afterApproval.user.adminRequestStatus, 'approved');
});

test('同一企业不能重复发布相同项目、供应商和信用线索', async () => {
  const bootstrap = await api('GET', '/api/bootstrap', { cookie: memberBCookie });
  assert.equal(bootstrap.status, 200);
  assert.equal(bootstrap.data.restricted, false);
  const workspaceId = bootstrap.data.auth.user.workspaceId;
  assert.ok(workspaceId);

  // 同名同城市项目：同一请求里也不能出现两条。
  let state = bootstrap.data.state;
  state.projects.push(
    { id: 'dup-project-a', name: '重复项目', city: '杭州', ownerId: workspaceId, verified: false, createdByUser: true, riskLevel: 'medium', materials: [] },
    { id: 'dup-project-b', name: '重复项目', city: '杭州', ownerId: workspaceId, verified: false, createdByUser: true, riskLevel: 'medium', materials: [] }
  );
  let result = await api('PUT', '/api/state', { cookie: memberBCookie, body: { state } });
  assert.equal(result.status, 409, JSON.stringify(result.data));
  assert.match(result.data.error, /项目/);

  // 同名同城市供应商：同一企业不能重复提交。
  state = (await api('GET', '/api/bootstrap', { cookie: memberBCookie })).data.state;
  state.companies.push(
    { id: 'dup-company-a', name: '重复供应商', ownerId: workspaceId, verified: false, chamberRecords: [] },
    { id: 'dup-company-b', name: '重复供应商', ownerId: workspaceId, verified: false, chamberRecords: [] }
  );
  state.suppliers.push(
    { id: 'dup-supplier-a', companyId: 'dup-company-a', name: '重复供应商', city: '杭州', district: '临平', address: '杭州市临平区测试路 1 号', licenseNo: '91330100TEST000001', serviceAreas: ['杭州'], ownerId: workspaceId, verified: false, offers: [] },
    { id: 'dup-supplier-b', companyId: 'dup-company-b', name: '重复供应商', city: '杭州', district: '临平', address: '杭州市临平区测试路 1 号', licenseNo: '91330100TEST000002', serviceAreas: ['杭州'], ownerId: workspaceId, verified: false, offers: [] }
  );
  result = await api('PUT', '/api/state', { cookie: memberBCookie, body: { state } });
  assert.equal(result.status, 409, JSON.stringify(result.data));
  assert.match(result.data.error, /供应商/);

  // 相同信用线索：同一企业不能重复提交。
  state = (await api('GET', '/api/bootstrap', { cookie: memberBCookie })).data.state;
  state.creditSubmissions.push(
    { id: 'dup-submission-a', kind: 'report', companyId: 'company-dup', type: '质量问题', description: '同一件事重复提交', status: '待核验', ownerId: workspaceId },
    { id: 'dup-submission-b', kind: 'report', companyId: 'company-dup', type: '质量问题', description: '同一件事重复提交', status: '待核验', ownerId: workspaceId }
  );
  result = await api('PUT', '/api/state', { cookie: memberBCookie, body: { state } });
  assert.equal(result.status, 409, JSON.stringify(result.data));
  assert.match(result.data.error, /信用线索/);
});

test('普通/急售采购通道分流、供应商资料校验与运营看板', async () => {
  let state = (await api('GET', '/api/bootstrap', { cookie: memberBCookie })).data.state;
  const workspaceId = state.projects[0] && state.projects[0].ownerId;
  // 优先使用当前企业工作区；测试数据至少包含企业项目。
  let ownerId = workspaceId;
  if (!ownerId) {
    const boot = await api('GET', '/api/bootstrap', { cookie: memberBCookie });
    ownerId = boot.data.auth.user.workspaceId;
    state = boot.data.state;
  }
  state.projects.push({
    id: 'probe-urgent-high', name: '高安全急售探测项目', city: '杭州', ownerId,
    verified: false, createdByUser: true, riskLevel: 'high', procurementType: 'urgent', materials: []
  });
  let result = await api('PUT', '/api/state', { cookie: memberBCookie, body: { state } });
  assert.equal(result.status, 403, JSON.stringify(result.data));
  assert.match(result.data.error, /急售采购通道/);

  state = (await api('GET', '/api/bootstrap', { cookie: memberBCookie })).data.state;
  state.projects.push({
    id: 'probe-urgent-low', name: '急售采购探测项目', city: '杭州', ownerId,
    verified: false, createdByUser: true, riskLevel: 'low', procurementType: 'urgent', materials: []
  });
  result = await api('PUT', '/api/state', { cookie: memberBCookie, body: { state } });
  assert.equal(result.status, 200, JSON.stringify(result.data));

  state = (await api('GET', '/api/bootstrap', { cookie: memberBCookie })).data.state;
  state.companies.push({ id: 'probe-company', name: '资质校验供应商', ownerId, verified: false, chamberRecords: [] });
  state.suppliers.push({
    id: 'probe-supplier', companyId: 'probe-company', name: '资质校验供应商', city: '杭州',
    ownerId, verified: false, offers: []
  });
  result = await api('PUT', '/api/state', { cookie: memberBCookie, body: { state } });
  assert.equal(result.status, 400, JSON.stringify(result.data));
  assert.match(result.data.error, /经营地址|营业执照/);

  state = (await api('GET', '/api/bootstrap', { cookie: memberBCookie })).data.state;
  state.companies.push({ id: 'probe-company', name: '资质校验供应商', ownerId, verified: false, chamberRecords: [] });
  state.suppliers.push({
    id: 'probe-supplier', companyId: 'probe-company', name: '资质校验供应商', city: '杭州',
    district: '临平', address: '杭州市临平区测试路 2 号', licenseNo: '91330100TEST000003',
    serviceAreas: ['杭州', '嘉兴'], ownerId, verified: false, offers: []
  });
  result = await api('PUT', '/api/state', { cookie: memberBCookie, body: { state } });
  assert.equal(result.status, 200, JSON.stringify(result.data));

  const dashboard = await api('GET', '/api/admin/dashboard', { cookie: superCookie });
  assert.equal(dashboard.status, 200, JSON.stringify(dashboard.data));
  assert.ok(dashboard.data.projects.urgentDemand >= 1);
  assert.ok(dashboard.data.suppliers.profileComplete >= 1);
  assert.ok(dashboard.data.generatedAt);
});

test('主站登录后可生成急售区一次性登录令牌', async () => {
  const unauthorized = await api('POST', '/api/auth/sso-jishou', { body: {} });
  assert.equal(unauthorized.status, 401);

  const result = await api('POST', '/api/auth/sso-jishou', { cookie: superCookie, body: {} });
  assert.equal(result.status, 200, JSON.stringify(result.data));
  assert.match(result.data.url, /^https:\/\/xunjian-jishou\.wwyl-room\.cn\/#\/sso\?token=/);
  const token = decodeURIComponent(result.data.url.split('token=')[1]);
  const payload = JSON.parse(Buffer.from(token.split('.')[0], 'base64url').toString('utf8'));
  assert.equal(payload.aud, 'xunjian-jishou');
  assert.equal(payload.phone, SUPER.phone);
  assert.ok(payload.exp > Math.floor(Date.now() / 1000));
  assert.ok(payload.jti);
});
