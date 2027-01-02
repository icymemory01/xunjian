import crypto from 'node:crypto';
import { fail } from '@sveltejs/kit';
import { getState } from '#lib/server/state.js';
import { transaction, nowIso } from '#lib/server/db.js';

export async function load({ locals }) {
  const state = await getState();
  const companies = state.companies
    .filter((c) => c.verified !== false)
    .sort((a, b) => Number(b.creditScore || 0) - Number(a.creditScore || 0));
  const blacklist = state.blacklist || [];
  const chamberRecords = companies.flatMap((company) => (company.chamberRecords || []).map((record) => ({ ...record, companyName: company.name, companyCity: company.city })));
  const user = locals.auth?.user || null;
  const ownerId = user?.workspaceId || user?.id;
  const mySubmissions = user ? state.creditSubmissions.filter((item) => item.ownerId === ownerId).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))) : [];
  return { companies, blacklist, chamberRecords, user, mySubmissions };
}

export const actions = {
  submitCredit: async ({ request, locals }) => {
    const user = locals.auth?.user;
    if (!user) return fail(401, { error: '请先登录。' });
    const form = await request.formData();
    const get = (key) => String(form.get(key) || '').trim();
    const companyId = get('companyId');
    const kind = get('kind') || 'report';
    const type = get('type');
    const description = get('description');
    if (!companyId || !type) return fail(400, { error: '请选择企业和线索类型。' });
    if (description.length < 4 || description.length > 1000) return fail(400, { error: '情况说明需为 4-1000 个字符。' });
    if (kind !== 'report' && kind !== 'update') return fail(400, { error: '线索类型无效。' });
    const state = await getState();
    if (!state.companies.some((c) => c.id === companyId)) return fail(404, { error: '企业不存在。' });
    const ownerId = user.workspaceId || user.id;
    const duplicate = state.creditSubmissions.some((item) => item && item.status !== '已驳回' && item.ownerId === ownerId && item.kind === kind && item.companyId === companyId && item.type === type && String(item.description || '').replace(/\s+/g, '') === description.replace(/\s+/g, ''));
    if (duplicate) return fail(409, { error: '当前账号已经提交过相同的信用线索。' });
    const now = nowIso();
    const submission = {
      id: 'submission-' + crypto.randomBytes(8).toString('hex'), kind, companyId, type, description,
      evidence: get('evidence'), contact: get('contact') || user.name || '', phone: get('phone') || user.phone || '',
      status: '待核验', ownerId, createdBy: user.id, createdByName: user.name, createdAt: now
    };
    await transaction(async (connection) => {
      const [rows] = await connection.query('SELECT COALESCE(MAX(position), -1) AS maxPosition FROM credit_submissions');
      await connection.query('INSERT INTO credit_submissions (id, position, data) VALUES (?, ?, ?)', [submission.id, Number(rows[0].maxPosition) + 1, JSON.stringify(submission)]);
    });
    return { message: kind === 'update' ? '信用档案更新申请已提交，等待平台核验。' : '信用线索已提交，等待平台核验。' };
  }
};
