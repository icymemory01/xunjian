import crypto from 'node:crypto';
import { fail, redirect } from '@sveltejs/kit';
import { one, query, mysqlDate, nowIso, transaction } from '#lib/server/db.js';
import { getEnterpriseOverview, getState, updateStateItem } from '#lib/server/state.js';
import XUNJIAN from '#lib/data.js';
import { saveUpload } from '#lib/server/uploads.js';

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

function splitList(value) {
  return String(value || '').split(/[,，、\n]/).map((item) => item.trim()).filter(Boolean);
}

function round(value, digits = 3) {
  const factor = 10 ** digits;
  return Math.round(Number(value) * factor) / factor;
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
  },

  onboardSupplier: async (event) => {
    const user = await requireLeader(event);
    const form = await event.request.formData();
    const get = (key) => String(form.get(key) || '').trim();
    const name = get('name');
    const address = get('address');
    const city = get('city');
    const district = get('district');
    const licenseNo = get('licenseNo').toUpperCase();
    const serviceAreas = splitList(get('serviceAreas'));
    const qualifications = splitList(get('qualifications'));
    const category = get('category');
    const spec = get('spec');
    const capacity = Number(get('capacity'));
    const cost = Number(get('cost'));
    const price = Number(get('price'));
    const leadDays = Number(get('days'));
    const note = get('note');
    if (!name || !city || !category || !XUNJIAN.catalog[category] || !spec) return fail(400, { error: '请完整填写企业、城市、主营材料和规格。' });
    if (address.length < 5 || address.length > 120) return fail(400, { error: '经营地址需为 5-120 个字符。' });
    if (!/^[0-9A-Z]{8,30}$/.test(licenseNo)) return fail(400, { error: '请填写有效的营业执照号 / 统一社会信用代码。' });
    if (!serviceAreas.length || serviceAreas.length > 12) return fail(400, { error: '请填写 1-12 个可服务区域。' });
    if (!Number.isFinite(capacity) || capacity <= 0 || !Number.isFinite(cost) || cost <= 0 || !Number.isFinite(price) || price <= 0) return fail(400, { error: '请填写有效的可供数量、成本价和报价。' });
    if (!Number.isFinite(leadDays) || leadDays < 0) return fail(400, { error: '请填写有效的预计交期。' });
    const state = await getState();
    if (state.suppliers.some((supplier) => supplier.name === name)) return fail(409, { error: '该企业已经提交过供应商入驻。' });
    let imageUrl = '';
    const imageFile = form.get('image');
    if (imageFile && typeof imageFile !== 'string' && imageFile.size) {
      try { imageUrl = (await saveUpload(imageFile)).url; }
      catch (error) { return fail(400, { error: error?.message || '图片上传失败。' }); }
    }
    const id = 'sup-' + crypto.randomBytes(8).toString('hex');
    const now = nowIso();
    const unit = XUNJIAN.catalog[category].unit;
    const quals = qualifications.length ? qualifications : ['营业执照'];
    const supplier = {
      id, companyId: id, name, short: name.slice(0, 1), city, district, address, licenseNo, serviceAreas,
      verified: false, createdByUser: true, ownerId: user.workspaceId, createdBy: user.id, createdByName: user.name,
      createdAt: now, qualifications: quals,
      offers: [{
        id: 'offer-' + crypto.randomBytes(8).toString('hex'), category, spec, listingType: 'normal', qualityGrade: 'B',
        cost: round(cost, 2), price: round(price, 2), capacity: round(capacity), leadDays: Math.round(leadDays),
        note: note || '月供 ' + capacity + ' ' + unit, images: imageUrl ? [imageUrl] : [], createdBy: user.id, createdByName: user.name,
        reviewStatus: 'pending', reviewNote: '', reviewedAt: null, source: 'onboarding', createdAt: now, updatedAt: now
      }]
    };
    const company = {
      id, name, short: name.slice(0, 1), type: '建材供应商', city, district, address, licenseNo, serviceAreas,
      province: XUNJIAN.cities[city]?.province || '', verified: false, ownerId: user.workspaceId, createdBy: user.id,
      createdByName: user.name, creditScore: 70, creditNo: 'XJ-CR-' + new Date().getFullYear() + '-' + String(state.companies.length + 1).padStart(3, '0'),
      joinedAt: now.slice(0, 7), certificates: quals,
      metrics: { qualification: 60, performance: 60, chamber: 60, completeness: 75 }, chamberRecords: []
    };
    await transaction(async (connection) => {
      const [sMax] = await connection.query('SELECT COALESCE(MAX(position), -1) AS maxPosition FROM suppliers');
      await connection.query('INSERT INTO suppliers (id, position, data) VALUES (?, ?, ?)', [id, Number(sMax[0].maxPosition) + 1, JSON.stringify(supplier)]);
      const [cMax] = await connection.query('SELECT COALESCE(MAX(position), -1) AS maxPosition FROM companies');
      await connection.query('INSERT INTO companies (id, position, data) VALUES (?, ?, ?)', [id, Number(cMax[0].maxPosition) + 1, JSON.stringify(company)]);
    });
    return { message: '供应商入驻申请已提交，等待平台核验。' };
  },

  addOffer: async (event) => {
    const user = await requireLeader(event);
    const form = await event.request.formData();
    const get = (key) => String(form.get(key) || '').trim();
    const category = get('category');
    const spec = get('spec');
    const listingType = get('listingType') || 'normal';
    const qualityGrade = get('qualityGrade') || 'B';
    const capacity = Number(get('capacity'));
    const cost = Number(get('cost'));
    const price = Number(get('price'));
    const leadDays = Number(get('days'));
    if (!XUNJIAN.catalog[category] || !spec) return fail(400, { error: '请选择材料品类并填写规格。' });
    if (!Number.isFinite(capacity) || capacity <= 0 || !Number.isFinite(cost) || cost < 0 || !Number.isFinite(price) || price <= 0) return fail(400, { error: '请填写有效的可供数量、成本价和报价。' });
    if (!Number.isFinite(leadDays) || leadDays < 0) return fail(400, { error: '请填写有效的预计交期。' });
    if (listingType === 'urgent' && (!get('urgentReason') || !get('batchNo') || !get('warehouse') || !get('usageNote'))) return fail(400, { error: '急售货源需填写急售原因、批次、仓库和适用说明。' });
    const state = await getState();
    const supplier = state.suppliers.find((item) => item.ownerId === user.workspaceId);
    if (!supplier) return fail(409, { error: '请先提交供应商入驻申请。' });
    const duplicate = (supplier.offers || []).some((offer) => offer && offer.reviewStatus !== 'rejected' && offer.category === category && String(offer.spec || '').trim().toLowerCase() === spec.trim().toLowerCase());
    if (duplicate) return fail(409, { error: '已存在相同品类和规格的有效货源挂单。' });
    let imageUrl = '';
    const imageFile = form.get('image');
    if (imageFile && typeof imageFile !== 'string' && imageFile.size) {
      try { imageUrl = (await saveUpload(imageFile)).url; }
      catch (error) { return fail(400, { error: error?.message || '图片上传失败。' }); }
    }
    const now = nowIso();
    const offer = {
      id: 'offer-' + crypto.randomBytes(8).toString('hex'), category, spec, listingType, qualityGrade,
      cost: round(cost, 2), price: round(price, 2), capacity: round(capacity), leadDays: Math.round(leadDays),
      note: get('note') || '月供 ' + capacity + ' ' + XUNJIAN.catalog[category].unit, images: imageUrl ? [imageUrl] : [],
      batchNo: get('batchNo'), warehouse: get('warehouse'), urgentReason: get('urgentReason'), productionDate: get('productionDate'),
      usageNote: get('usageNote'), testReport: get('testReport'), createdBy: user.id, createdByName: user.name,
      reviewStatus: 'pending', reviewNote: '', reviewedAt: null, source: 'listing', createdAt: now, updatedAt: now
    };
    await updateStateItem('suppliers', supplier.id, (item) => ({ ...item, offers: [...(item.offers || []), offer] }));
    return { message: '货源已提交人工核验。' };
  },

  deleteOffer: async (event) => {
    const user = await requireLeader(event);
    const form = await event.request.formData();
    const supplierId = String(form.get('supplierId') || '');
    const offerId = String(form.get('offerId') || '');
    const state = await getState();
    const supplier = state.suppliers.find((item) => item.id === supplierId && item.ownerId === user.workspaceId);
    if (!supplier) return fail(404, { error: '供应商不存在。' });
    if (!(supplier.offers || []).some((offer) => offer.id === offerId)) return fail(404, { error: '货源不存在。' });
    await updateStateItem('suppliers', supplier.id, (item) => ({ ...item, offers: (item.offers || []).filter((offer) => offer.id !== offerId) }));
    return { message: '货源挂单已删除。' };
  },

  approveMember: async (event) => {
    const user = await requireLeader(event);
    const form = await event.request.formData();
    const id = String(form.get('id') || '');
    const target = await one("SELECT * FROM users WHERE id = ? AND enterprise_id = ? AND role = 'enterprise'", [id, user.enterpriseId]);
    if (!target) return fail(404, { error: '企业成员申请不存在。' });
    if (target.enterprise_role === 'primary') return fail(409, { error: '第一负责人不能在这里处理。' });
    if (target.membership_status !== 'pending') return fail(409, { error: '该成员申请已经处理。' });
    const now = mysqlDate();
    await query("UPDATE users SET membership_status = 'active', reviewed_at = ?, reviewed_by = ?, updated_at = ? WHERE id = ?", [now, user.id, now, id]);
    return { message: '成员已通过审批。' };
  },

  rejectMember: async (event) => {
    const user = await requireLeader(event);
    const form = await event.request.formData();
    const id = String(form.get('id') || '');
    const target = await one("SELECT * FROM users WHERE id = ? AND enterprise_id = ? AND role = 'enterprise'", [id, user.enterpriseId]);
    if (!target) return fail(404, { error: '企业成员申请不存在。' });
    if (target.enterprise_role === 'primary') return fail(409, { error: '第一负责人不能在这里处理。' });
    if (target.membership_status !== 'pending') return fail(409, { error: '该成员申请已经处理。' });
    const now = mysqlDate();
    await query("UPDATE users SET membership_status = 'rejected', reviewed_at = ?, reviewed_by = ?, updated_at = ? WHERE id = ?", [now, user.id, now, id]);
    return { message: '成员申请已驳回。' };
  }
};
