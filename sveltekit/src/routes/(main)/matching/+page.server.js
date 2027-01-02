import { getState } from '#lib/server/state.js';

export async function load() {
  const state = await getState();
  const offers = state.suppliers
    .filter((s) => s.verified)
    .flatMap((supplier) => (supplier.offers || []).filter((o) => o.reviewStatus === 'approved').map((offer) => ({ ...offer, supplierName: supplier.name, supplierId: supplier.id })));
  const projects = state.projects.filter((p) => p.verified).map((project) => ({
    ...project,
    materials: (project.materials || []).map((material) => ({
      ...material,
      matchCount: offers.filter((offer) => {
        if (offer.category !== material.category) return false;
        if (offer.listingType !== (project.procurementType || 'normal')) return false;
        if (project.riskLevel === 'high' && (offer.listingType === 'urgent' || offer.qualityGrade === 'C')) return false;
        return true;
      }).length
    }))
  }));
  return { projects, offers: offers.length, suppliers: state.suppliers.filter((s) => s.verified).length };
}
