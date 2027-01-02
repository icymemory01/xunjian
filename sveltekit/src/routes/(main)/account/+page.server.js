import crypto from 'node:crypto';
import { fail, redirect } from '@sveltejs/kit';
import { one, query, mysqlDate, transaction } from '#lib/server/db.js';

export async function load({ locals }) {
  if (!locals.auth?.user) throw redirect(303, '/auth');
  const user = locals.auth.user;
  const invitations = await query("SELECT er.id, er.note, er.created_at, e.name AS enterprise_name FROM enterprise_requests er JOIN enterprises e ON e.id = er.enterprise_id WHERE er.user_id = ? AND er.kind = 'invite' AND er.status = 'pending' ORDER BY er.created_at DESC", [user.id]);
  const pendingRequests = await query("SELECT er.id, er.kind, er.note, er.created_at, e.name AS enterprise_name FROM enterprise_requests er JOIN enterprises e ON e.id = er.enterprise_id WHERE er.user_id = ? AND er.kind IN ('join','exit') AND er.status = 'pending' ORDER BY er.created_at DESC", [user.id]);
  return { user, invitations, pendingRequests };
}

async function currentUser(locals) {
  return locals.auth?.user || null;
}

export const actions = {
  applyAdmin: async ({ locals }) => {
    const user = await currentUser(locals);
    if (!user) throw redirect(303, '/auth');
    if (user.isAdmin) return fail(409, { error: '当前账号已经是平台管理员。' });
    if (user.role !== 'individual' || user.enterpriseId) return fail(409, { error: '只有未加入企业的个人账号可以申请平台管理员。' });
    if (user.adminRequestStatus === 'pending') return fail(409, { error: '管理员申请正在等待总管理审批。' });
    const now = mysqlDate();
    await query("UPDATE users SET admin_request_status = 'pending', admin_requested_at = ?, admin_reviewed_at = NULL, admin_reviewed_by = NULL, updated_at = ? WHERE id = ?", [now, now, user.id]);
    return { message: '管理员申请已提交，等待总管理审批。' };
  },

  createEnterprise: async ({ request, locals }) => {
    const user = await currentUser(locals);
    if (!user) throw redirect(303, '/auth');
    if (user.role !== 'individual' || user.enterpriseId) return fail(409, { error: '当前账号已有企业身份，不能再创建企业。' });
    const form = await request.formData();
    const name = String(form.get('name') || '').trim().replace(/\s+/g, ' ');
    const creditCode = String(form.get('creditCode') || '').trim().toUpperCase();
    const city = String(form.get('city') || '').trim() || user.city || '杭州';
    if (name.length < 2 || name.length > 80) return fail(400, { error: '企业名称需为 2-80 个字符。' });
    if (!/^[0-9A-Z]{18}$/.test(creditCode)) return fail(400, { error: '统一社会信用代码需为 18 位字母或数字。' });
    const sameCode = await one('SELECT * FROM enterprises WHERE credit_code = ?', [creditCode]);
    if (sameCode) return fail(409, { error: '该统一社会信用代码已存在，请使用“申请加入企业”。' });
    const id = 'ent-' + crypto.randomBytes(8).toString('hex');
    const now = mysqlDate();
    await transaction(async (connection) => {
      await connection.query('INSERT INTO enterprises (id, name, credit_code, city, status, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [id, name, creditCode, city, 'pending_review', user.id, now, now]);
      await connection.query("UPDATE users SET role = 'enterprise', company_name = ?, enterprise_id = ?, enterprise_role = 'primary', membership_status = 'active', updated_at = ? WHERE id = ?", [name, id, now, user.id]);
    });
    throw redirect(303, '/enterprise');
  },

  joinEnterprise: async ({ request, locals }) => {
    const user = await currentUser(locals);
    if (!user) throw redirect(303, '/auth');
    if (user.role !== 'individual' || user.enterpriseId) return fail(409, { error: '只有未加入企业的个人账号可以申请加入企业。' });
    const form = await request.formData();
    const creditCode = String(form.get('creditCode') || '').trim().toUpperCase();
    const enterprise = await one('SELECT * FROM enterprises WHERE credit_code = ?', [creditCode]);
    if (!enterprise) return fail(404, { error: '未找到该统一社会信用代码对应的企业。' });
    const existing = await one("SELECT id FROM enterprise_requests WHERE enterprise_id = ? AND user_id = ? AND kind = 'join' AND status = 'pending' LIMIT 1", [enterprise.id, user.id]);
    if (existing) return fail(409, { error: '你已经提交过加入申请，请等待企业负责人审批。' });
    const now = mysqlDate();
    await query("INSERT INTO enterprise_requests (id, kind, enterprise_id, user_id, requested_by, status, note, created_at) VALUES (?, 'join', ?, ?, ?, 'pending', ?, ?)", ['req-' + crypto.randomBytes(8).toString('hex'), enterprise.id, user.id, user.id, '通过账号页面申请加入企业', now]);
    return { message: '加入申请已提交，请等待企业负责人审批。' };
  },

  respondInvite: async ({ request, locals }) => {
    const user = await currentUser(locals);
    if (!user) throw redirect(303, '/auth');
    const form = await request.formData();
    const id = String(form.get('id') || '');
    const decision = String(form.get('decision') || '');
    const invite = await one("SELECT * FROM enterprise_requests WHERE id = ? AND kind = 'invite'", [id]);
    if (!invite || invite.user_id !== user.id) return fail(404, { error: '企业邀请不存在。' });
    if (invite.status !== 'pending') return fail(409, { error: '该邀请已经处理。' });
    const now = mysqlDate();
    if (decision === 'reject') {
      await query("UPDATE enterprise_requests SET status = 'rejected', reviewed_at = ?, reviewed_by = ? WHERE id = ?", [now, user.id, id]);
      return { message: '已拒绝企业邀请。' };
    }
    if (user.role !== 'individual' || user.enterpriseId || user.isAdmin) return fail(409, { error: '当前账号不能加入企业。' });
    const enterprise = await one('SELECT * FROM enterprises WHERE id = ?', [invite.enterprise_id]);
    if (!enterprise || enterprise.status !== 'active') return fail(409, { error: '该企业目前不在可加入状态。' });
    await transaction(async (connection) => {
      await connection.query("UPDATE users SET role = 'enterprise', company_name = ?, enterprise_id = ?, enterprise_role = 'member', membership_status = 'active', updated_at = ? WHERE id = ?", [enterprise.name, enterprise.id, now, user.id]);
      await connection.query("UPDATE enterprise_requests SET status = 'approved', reviewed_at = ?, reviewed_by = ? WHERE id = ?", [now, user.id, id]);
      await connection.query("UPDATE enterprise_requests SET status = 'cancelled', reviewed_at = ?, reviewed_by = ? WHERE user_id = ? AND status = 'pending' AND id <> ?", [now, user.id, user.id, id]);
    });
    return { message: '已接受企业邀请，请刷新页面查看企业身份。' };
  },

  cancelRequest: async ({ request, locals }) => {
    const user = await currentUser(locals);
    if (!user) throw redirect(303, '/auth');
    const form = await request.formData();
    const id = String(form.get('id') || '');
    const req = await one("SELECT * FROM enterprise_requests WHERE id = ? AND user_id = ? AND kind IN ('join','exit')", [id, user.id]);
    if (!req) return fail(404, { error: '申请不存在。' });
    if (req.status !== 'pending') return fail(409, { error: '申请已经处理。' });
    await query("UPDATE enterprise_requests SET status = 'cancelled', reviewed_at = ?, reviewed_by = ? WHERE id = ?", [mysqlDate(), user.id, id]);
    return { message: '申请已取消。' };
  },

  requestExit: async ({ locals }) => {
    const user = await currentUser(locals);
    if (!user) throw redirect(303, '/auth');
    if (user.role !== 'enterprise' || !user.enterpriseId) return fail(409, { error: '当前账号没有企业身份。' });
    if (user.enterpriseRole === 'primary') return fail(409, { error: '第一负责人请先在企业后台转交第一负责人，再申请退出。' });
    const existing = await one("SELECT id FROM enterprise_requests WHERE user_id = ? AND kind = 'exit' AND status = 'pending' LIMIT 1", [user.id]);
    if (existing) return fail(409, { error: '退出申请正在等待其他负责人审批。' });
    await query("INSERT INTO enterprise_requests (id, kind, enterprise_id, user_id, requested_by, status, note, created_at) VALUES (?, 'exit', ?, ?, ?, 'pending', ?, ?)", ['req-' + crypto.randomBytes(8).toString('hex'), user.enterpriseId, user.id, user.id, '通过个人中心申请退出企业', mysqlDate()]);
    return { message: '退出申请已提交，等待其他负责人审批。' };
  }
};
