import crypto from 'node:crypto';
import { fail, redirect } from '@sveltejs/kit';
import { one, transaction } from '#lib/server/db.js';
import XUNJIAN from '#lib/data.js';
import { saveUpload } from '#lib/server/uploads.js';

export async function load({ locals }) {
  const user = locals.auth?.user;
  if (!user) throw redirect(303, '/auth');
  if (user.role === 'enterprise' && !user.workspaceId) throw redirect(303, '/enterprise');
  return { user };
}

export const actions = {
  default: async ({ request, locals }) => {
    const user = locals.auth?.user;
    if (!user) throw redirect(303, '/auth');
    if (user.role === 'enterprise' && !user.workspaceId) return fail(403, { error: '企业未生效，暂时不能发布项目。' });
    const form = await request.formData();
    const get = (key) => String(form.get(key) || '').trim();
    const name = get('name');
    const city = get('city');
    const district = get('district');
    const stage = get('stage');
    const riskLevel = get('riskLevel') || 'low';
    const procurementType = get('procurementType') || 'normal';
    const budgetWan = Number(get('budgetWan'));
    const description = get('description');
    const deadline = get('deadline');

    if (!name || !city || !stage || !deadline) return fail(400, { error: '请填写项目名称、城市、阶段和截止日期。', values: Object.fromEntries(form) });
    if (!Number.isFinite(budgetWan) || budgetWan <= 0) return fail(400, { error: '预算需为大于 0 的数字。', values: Object.fromEntries(form) });
    if (riskLevel === 'high' && procurementType === 'urgent') return fail(400, { error: '高安全项目不能选择急售采购通道。', values: Object.fromEntries(form) });

    const materials = [];
    for (let i = 1; i <= 4; i += 1) {
      const category = get('materialCategory' + i);
      const spec = get('materialSpec' + i);
      const quantity = Number(get('materialQuantity' + i));
      const targetPrice = Number(get('materialTargetPrice' + i));
      if (!category || !spec || !Number.isFinite(quantity) || quantity <= 0) continue;
      const unit = XUNJIAN.catalog[category]?.unit || '吨';
      materials.push({ id: '', category, spec, quantity, unit, locked: 0, targetPrice: Number.isFinite(targetPrice) && targetPrice > 0 ? targetPrice : 0 });
    }
    if (!materials.length) return fail(400, { error: '至少填写一项材料需求。', values: Object.fromEntries(form) });

    const bidFiles = [];
    for (const file of form.getAll('bidFiles')) {
      if (!file || typeof file === 'string' || !file.size) continue;
      try { bidFiles.push(await saveUpload(file)); }
      catch (error) { return fail(400, { error: error?.message || '标书文件上传失败。', values: Object.fromEntries(form) }); }
    }

    const id = 'proj-' + crypto.randomBytes(8).toString('hex');
    materials.forEach((material, index) => { material.id = id + '-m' + (index + 1); });
    const now = new Date();
    const project = {
      id,
      name,
      city,
      province: XUNJIAN.cities[city]?.province || '',
      district,
      stage,
      riskLevel,
      procurementType,
      budgetWan,
      ownerName: user.companyName || user.name,
      description,
      deadline,
      publishedAt: now.toISOString().slice(0, 10),
      createdAt: now.toISOString(),
      verifiedAt: null,
      verified: false,
      hot: false,
      demo: false,
      createdByUser: true,
      ownerId: user.workspaceId || user.id,
      createdBy: user.id,
      createdByName: user.name,
      tags: [],
      bidFiles,
      materials
    };

    await transaction(async (connection) => {
      const [rows] = await connection.query('SELECT COALESCE(MAX(position), -1) AS maxPosition FROM projects');
      const position = Number(rows[0].maxPosition) + 1;
      await connection.query('INSERT INTO projects (id, position, data) VALUES (?, ?, ?)', [id, position, JSON.stringify(project)]);
      await connection.query("INSERT INTO `meta` (`key`, `value`) VALUES ('data_version', '1') ON DUPLICATE KEY UPDATE `value` = CAST(`value` AS UNSIGNED) + 1");
    });

    throw redirect(303, '/projects/' + id);
  }
};
