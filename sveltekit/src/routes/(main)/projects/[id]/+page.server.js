import { error } from '@sveltejs/kit';
import { getState } from '#lib/server/state.js';

export async function load({ params, locals }) {
  const state = await getState();
  const project = state.projects.find((p) => p.id === params.id);
  if (!project) throw error(404, '项目不存在');
  const auth = locals.auth;
  const workspaceId = auth?.user?.workspaceId;
  const canManage = Boolean(auth?.user?.isAdmin || (workspaceId && project.ownerId === workspaceId));
  if (!project.verified && !canManage) throw error(404, '项目尚未通过核验');

  const quotes = state.quotes.filter((q) => q.projectId === project.id);
  const dealList = state.deals.filter((d) => d.projectId === project.id);
  const supplierMap = Object.fromEntries(state.suppliers.map((s) => [s.id, s]));

  const offers = state.suppliers
    .filter((s) => s.verified && s.ownerId !== project.ownerId)
    .flatMap((supplier) => (supplier.offers || [])
      .filter((offer) => offer.reviewStatus === 'approved')
      .map((offer) => ({ ...offer, supplierId: supplier.id, supplierName: supplier.name, supplierCity: supplier.city, supplierDistrict: supplier.district })));

  const matched = {};
  for (const material of project.materials || []) {
    const required = material.category;
    const projectType = project.procurementType || 'normal';
    matched[material.id] = offers.filter((offer) => {
      if (offer.category !== required) return false;
      if (offer.listingType !== projectType) return false;
      if (project.riskLevel === 'high' && (offer.listingType === 'urgent' || offer.qualityGrade === 'C')) return false;
      return true;
    }).sort((a, b) => Number(b.capacity || 0) - Number(a.capacity || 0)).slice(0, 4);
  }

  return {
    project,
    quotes,
    deals: dealList,
    matched,
    canManage,
    supplierMap
  };
}
