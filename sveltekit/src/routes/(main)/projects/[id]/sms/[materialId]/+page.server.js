import { error, fail, redirect } from '@sveltejs/kit';
import { getState } from '#lib/server/state.js';
import { one } from '#lib/server/db.js';
import { buildSmsPlan, createSmsDispatch, dispatchView, getSmsConfig, publicSmsConfig, sendNextSmsRound, sendSmsRound, smsPlanView, stopSmsDispatch } from '#lib/server/sms.js';

function findTarget(state, projectId, materialId) {
  const project = state.projects.find((p) => p.id === projectId);
  if (!project || !project.verified) return null;
  const material = (project.materials || []).find((m) => m.id === materialId);
  if (!material) return null;
  return { project, material };
}

function canManageProject(user, project) {
  return Boolean(user && (user.isAdmin || (user.workspaceId && project.ownerId === user.workspaceId)));
}

async function requireTarget(locals, params) {
  const user = locals.auth?.user;
  if (!user) throw redirect(303, '/auth');
  const state = await getState();
  const target = findTarget(state, params.id, params.materialId);
  if (!target) throw error(404, '项目或材料不存在。');
  if (!canManageProject(user, target.project)) throw error(403, '只有项目发布方或平台管理员可以操作短信通知。');
  return { user, ...target };
}

export async function load({ params, locals, url }) {
  const user = locals.auth?.user;
  if (!user) throw redirect(303, '/auth');
  const state = await getState();
  const target = findTarget(state, params.id, params.materialId);
  if (!target) throw error(404, '项目或材料不存在。');
  if (!canManageProject(user, target.project)) throw error(403, '只有项目发布方或平台管理员可以查看短信通知。');
  const preference = url.searchParams.get('preference') === 'nearest' ? 'nearest' : 'complete';
  let plan = null;
  let planError = '';
  try { plan = smsPlanView(await buildSmsPlan(target.project, target.material, preference)); }
  catch (err) { planError = err?.message || '暂时无法生成短信通知方案。'; }
  const latest = await one('SELECT * FROM project_sms_dispatches WHERE project_id = ? AND material_id = ? ORDER BY created_at DESC LIMIT 1', [target.project.id, target.material.id]);
  const dispatch = latest ? await dispatchView(latest) : null;
  return {
    user, project: target.project, material: target.material, preference, plan, planError,
    dispatch, sms: publicSmsConfig(), smsConfig: getSmsConfig(), canManage: true
  };
}

export const actions = {
  start: async ({ params, locals, request }) => {
    const user = locals.auth?.user;
    if (!user) throw redirect(303, '/auth');
    const state = await getState();
    const target = findTarget(state, params.id, params.materialId);
    if (!target) return fail(404, { error: '项目或材料不存在。' });
    if (!canManageProject(user, target.project)) return fail(403, { error: '只有项目发布方或平台管理员可以发送短信通知。' });
    const form = await request.formData();
    const preference = String(form.get('preference') || 'complete') === 'nearest' ? 'nearest' : 'complete';
    try {
      const id = await createSmsDispatch(target.project, target.material, preference, user);
      await sendSmsRound(id, 1);
    } catch (err) {
      return fail(400, { error: err?.message || '短信通知创建失败。' });
    }
    throw redirect(303, '/projects/' + params.id + '/sms/' + params.materialId + '?preference=' + preference);
  },

  next: async ({ params, locals, request }) => {
    const user = locals.auth?.user;
    if (!user) throw redirect(303, '/auth');
    const state = await getState();
    const target = findTarget(state, params.id, params.materialId);
    if (!target || !canManageProject(user, target.project)) return fail(403, { error: '没有操作权限。' });
    const form = await request.formData();
    const dispatch = await one('SELECT * FROM project_sms_dispatches WHERE id = ?', [String(form.get('id') || '')]);
    if (!dispatch || dispatch.project_id !== target.project.id || dispatch.material_id !== target.material.id) return fail(404, { error: '短信通知记录不存在。' });
    try { await sendNextSmsRound(dispatch.id); } catch (err) { return fail(400, { error: err?.message || '发送下一轮失败。' }); }
    throw redirect(303, '/projects/' + params.id + '/sms/' + params.materialId);
  },

  stop: async ({ params, locals, request }) => {
    const user = locals.auth?.user;
    if (!user) throw redirect(303, '/auth');
    const state = await getState();
    const target = findTarget(state, params.id, params.materialId);
    if (!target || !canManageProject(user, target.project)) return fail(403, { error: '没有操作权限。' });
    const form = await request.formData();
    const dispatch = await one('SELECT * FROM project_sms_dispatches WHERE id = ?', [String(form.get('id') || '')]);
    if (!dispatch || dispatch.project_id !== target.project.id || dispatch.material_id !== target.material.id) return fail(404, { error: '短信通知记录不存在。' });
    await stopSmsDispatch(dispatch.id);
    throw redirect(303, '/projects/' + params.id + '/sms/' + params.materialId);
  }
};
