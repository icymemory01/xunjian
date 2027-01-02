import crypto from 'node:crypto';
import { fail, redirect } from '@sveltejs/kit';
import { getState, updateStateItem, bumpDataVersion } from '#lib/server/state.js';
import { fetchChamberPreview } from '#lib/server/chamber.js';

async function requireAdmin(locals) {
  const user = locals.auth?.user;
  if (!user?.isAdmin) throw redirect(303, '/');
  return user;
}

export async function load({ locals }) {
  await requireAdmin(locals);
  const state = await getState();
  const companies = state.companies;
  const records = companies.flatMap((company) => (company.chamberRecords || []).map((record) => ({ ...record, companyId: company.id, companyName: company.name, companyCity: company.city })))
    .sort((a, b) => String(b.createdAt || b.date || '').localeCompare(String(a.createdAt || a.date || '')));
  return { companies: companies.map((company) => ({ id: company.id, name: company.name, city: company.city })), records };
}

export const actions = {
  fetch: async ({ request, locals }) => {
    await requireAdmin(locals);
    const form = await request.formData();
    const url = String(form.get('url') || '').trim();
    if (!url) return fail(400, { error: '请填写公告原文链接。' });
    try {
      const preview = await fetchChamberPreview(url);
      return { preview, url };
    } catch (error) {
      return fail(400, { error: error?.message || '原文抓取失败。', url });
    }
  },

  save: async ({ request, locals }) => {
    await requireAdmin(locals);
    const form = await request.formData();
    const companyId = String(form.get('companyId') || '');
    const title = String(form.get('title') || '').trim();
    const publisher = String(form.get('publisher') || '').trim();
    const date = String(form.get('date') || '').trim();
    const type = form.get('type') === 'warning' ? 'warning' : 'honor';
    const summary = String(form.get('summary') || '').trim().slice(0, 1800);
    const sourceUrl = String(form.get('sourceUrl') || '').trim();
    if (!companyId || !title) return fail(400, { error: '请选择企业并填写公告标题。' });
    const state = await getState();
    const company = state.companies.find((item) => item.id === companyId);
    if (!company) return fail(404, { error: '企业不存在。' });
    const record = {
      id: 'rec-' + crypto.randomBytes(8).toString('hex'), title, type, summary,
      source: publisher || '手动录入', sourceUrl, date: date || new Date().toISOString().slice(0, 10),
      status: '已公示', createdAt: new Date().toISOString()
    };
    await updateStateItem('companies', companyId, (item) => ({ ...item, chamberRecords: [...(item.chamberRecords || []), record] }));
    await bumpDataVersion();
    return { message: '商会 / 协会记录已导入企业信用档案。' };
  }
};
