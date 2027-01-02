import { getState, publicProjectStats, publicSupplyStats, publicCreditStats, publicUrgentStats } from '#lib/server/state.js';

export async function load() {
  const state = await getState();
  const projectStats = publicProjectStats(state.projects);
  const supplyStats = publicSupplyStats(state);
  const creditStats = publicCreditStats(state);
  const urgent = await publicUrgentStats();

  const featuredProjects = [...state.projects]
    .filter((p) => p.verified)
    .sort((a, b) => Number(Boolean(b.hot)) - Number(Boolean(a.hot)) || String(b.publishedAt || '').localeCompare(String(a.publishedAt || '')))
    .slice(0, 3);

  const featuredSuppliers = [...state.suppliers]
    .filter((s) => s.verified)
    .sort((a, b) => Number(b.rating || b.creditScore || 0) - Number(a.rating || a.creditScore || 0))
    .slice(0, 3);

  const featuredOffers = state.suppliers
    .filter((s) => s.verified)
    .flatMap((supplier) => (supplier.offers || []).filter((o) => o.reviewStatus === 'approved').map((offer) => ({ ...offer, supplierName: supplier.name, supplierCity: supplier.city })))
    .slice(0, 4);

  const featuredCompanies = [...state.companies]
    .filter((c) => c.verified !== false)
    .sort((a, b) => Number(b.creditScore || 0) - Number(a.creditScore || 0))
    .slice(0, 4);

  return {
    stats: { ...projectStats, ...supplyStats, ...creditStats, urgent },
    featuredProjects,
    featuredSuppliers,
    featuredOffers,
    featuredCompanies,
    blacklist: state.blacklist.slice(0, 2)
  };
}
