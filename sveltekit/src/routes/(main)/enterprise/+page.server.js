import crypto from 'node:crypto';
import { fail, redirect } from '@sveltejs/kit';
import { one, query, mysqlDate, transaction } from '#lib/server/db.js';
import { getEnterpriseOverview } from '#lib/server/state.js';

export async function load({ locals }) {
  const user = locals.auth?.user;
  if (!user) throw redirect(303, '/auth');
  if (!user.enterpriseId) return { user, overview: null };
  const overview = await getEnterpriseOverview(user.enterpriseId);
  return { user, overview };
}

function actor(event) {
  return event.locals.auth?.user || null;
}

async function requireLeader(event) {
  const user = actor(event);
  if (!user?.enterpriseId || user.role !== 'enterprise' || user.enterprise?.status !== 'active' || user.membershipStatus !== 'active') {
    throw redirect(303, '/enterprise');
  }
  return user;
}

async function findUserByIdentifier(value) {
  const raw = String(value || '').trim();
  if (!raw) return null;
  if (raw.includes('@')) return one('SELECT * FROM users WHERE LOWER(email) = ? OR LOWER(account) = ? LIMIT 1', [raw.toLowerCase(), raw.toLowerCase()]);
  return one('SELECT * FROM users WHERE phone = ? OR account = ? LIMIT 1', [raw, raw]);
}

async function eligibilityProblem(user) {
  if (!user) return '目标账号不存在。';
  if (user.role !== 'individual' || user.enterprise_id) return '目标账号已有企业身份，不能加入另一家企业。';
  if (Number(user.is_admin) === 1) return '平台管理员不能加入企业。';
  return '';
}

async function attachMember(connection, user, enterprise, now) {
  await connection.query("UPDATE users SET role = 'enterprise', company_name = ?, enterprise_id = ?, enterprise_role = 'member', membership_status = 'active', updated_at = ? WHERE id = ?", [enterprise.name, enterprise.id, now, user.id]);
  await connection.query("UPDATE enterprise_requests SET status = 'cancelled', reviewed_at = ?, reviewed_by = ? WHERE user_id = ? AND status = 'pending' AND id <> ?", [now, user.id, user.id, '']);
}

async function releaseMember(connection, user, now) {
  await connection.query("UPDATE users SET role = 'individual', company_name = COALESCE(name, company_name), enterprise_id = NULL, enterprise_role = NULL, membership_status = 'active', updated_at = ? WHERE id = ?", [now, user.id]);
}

export const actions = {
  approveRequest: async (event) => {
    const user = await requireLeader(event);
    const form = await event.request.formData();
    const id = String(form.get('id') || '');
    const request = await one('SELECT * FROM enterprise_requests WHERE id = ?', [id]);
    if (!request || request.enterprise_id !== user.enterpriseId) return fail(404, { error: '申请不存在。' });
    if (request.status !== 'pending') return fail(409, { error: '申请已经处理。' });
    if (request.kind !== 'join' && request.kind !== 'exit') return fail(400, { error: '该申请需要由本人确认。' });
    const target = await one('SELECT * FROM users WHERE id = ?', [request.user_id]);
    const now = mysqlDate();
    if (request.kind === 'join') {
      const problem = await eligibilityProblem(target);
      if (problem) return fail(409, { error: problem });
      const enterprise = await one('SELECT * FROM enterprises WHERE id = ?', [user.enterpriseId]);
      await transaction(async (connection) => {
        await attachMember(connection, target, enterprise, now);
        await connection.query("UPDATE enterprise_requests SET status = 'approved', reviewed_at = ?, reviewed_by = ? WHERE id = ?", [now, user.id, id]);
        await connection.query("UPDATE enterprise_requests SET status = 'cancelled', reviewed_at = ?, reviewed_by = ? WHERE user_id = ? AND status = 'pending' AND id <> ?", [now, user.id, target.id, id]);
      });
      return { message: '已通过加入申请。' };
    }
    if (target.id === user.id) return fail(403, { error: '不能审批自己的退出申请。' });
    if (target.enterprise_id !== user.enterpriseId) return fail(409, { error: '该负责人已经不在本企业。' });
    if (target.enterprise_role === 'primary') return fail(409, { error: '第一负责人必须先转交第一负责人后才能退出。' });
    await transaction(async (connection) => {
      await connection.query("UPDATE enterprise_requests SET status = 'approved', reviewed_at = ?, reviewed_by = ? WHERE id = ?", [now, user.id, id]);
      await releaseMember(connection, target, now);
      await connection.query("UPDATE enterprise_requests SET status = 'cancelled', reviewed_at = ?, reviewed_by = ? WHERE user_id = ? AND status = 'pending'", [now, user.id, target.id]);
    });
    return { message: '已通过退出申请。' };
  },

  rejectRequest: async (event) => {
    const user = await requireLeader(event);
    const form = await event.request.formData();
    const id = String(form.get('id') || '');
    const request = await one('SELECT * FROM enterprise_requests WHERE id = ?', [id]);
    if (!request || request.enterprise_id !== user.enterpriseId) return fail(404, { error: '申请不存在。' });
    if (request.status !== 'pending') return fail(409, { error: '申请已经处理。' });
    await query("UPDATE enterprise_requests SET status = 'rejected', reviewed_at = ?, reviewed_by = ? WHERE id = ?", [mysqlDate(), user.id, id]);
    return { message: '已驳回申请。' };
  },

  invite: async (event) => {
    const user = await requireLeader(event);
    const form = await event.request.formData();
    const identifier = String(form.get('identifier') || '').trim();
    const target = await findUserByIdentifier(identifier);
    if (!target) return fail(404, { error: '没有找到该手机号或邮箱，请让对方先注册个人账号。' });
    const problem = await eligibilityProblem(target);
    if (problem) return fail(409, { error: problem });
    const existing = await one("SELECT id FROM enterprise_requests WHERE enterprise_id = ? AND user_id = ? AND kind = 'invite' AND status = 'pending' LIMIT 1", [user.enterpriseId, target.id]);
    if (existing) return fail(409, { error: '已经向该用户发送过邀请。' });
    const now = mysqlDate();
    await query("INSERT INTO enterprise_requests (id, kind, enterprise_id, user_id, requested_by, status, note, created_at) VALUES (?, 'invite', ?, ?, ?, 'pending', ?, ?)", ['req-' + crypto.randomBytes(8).toString('hex'), user.enterpriseId, target.id, user.id, '企业负责人邀请加入', now]);
    return { message: '邀请已发送。' };
  },

  transferPrimary: async (event) => {
    const user = await requireLeader(event);
    if (user.enterpriseRole !== 'primary') return fail(403, { error: '只有第一负责人可以转交第一负责人。' });
    const form = await event.request.formData();
    const targetId = String(form.get('userId') || '');
    const target = await one('SELECT * FROM users WHERE id = ?', [targetId]);
    if (!target || target.enterprise_id !== user.enterpriseId || target.role !== 'enterprise') return fail(404, { error: '目标负责人不存在。' });
    if (target.id === user.id) return fail(400, { error: '不能转交给自己。' });
    if (target.membership_status !== 'active') return fail(409, { error: '只能转交给已生效的其他负责人。' });
    const now = mysqlDate();
    await transaction(async (connection) => {
      await connection.query("UPDATE users SET enterprise_role = 'member', updated_at = ? WHERE id = ?", [now, user.id]);
      await connection.query("UPDATE users SET enterprise_role = 'primary', updated_at = ? WHERE id = ?", [now, target.id]);
    });
    return { message: '第一负责人已转交。' };
  }
};
