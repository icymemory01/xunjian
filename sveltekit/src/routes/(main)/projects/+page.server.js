import { getState } from '#lib/server/state.js';
import XUNJIAN from '#lib/data.js';

export async function load({ url }) {
  const state = await getState();
  const q = (url.searchParams.get('q') || '').trim();
  const city = (url.searchParams.get('city') || '').trim();
  const category = (url.searchParams.get('category') || '').trim();
  const procurementType = (url.searchParams.get('procurementType') || '').trim();
  const riskLevel = (url.searchParams.get('riskLevel') || '').trim();

  let projects = state.projects.filter((p) => p.verified !== false);
  if (q) {
    const needle = q.toLowerCase();
    projects = projects.filter((p) => [p.name, p.description, p.city, p.district, p.stage, ...(p.materials || []).map((m) => m.category + ' ' + m.spec)]
      .filter(Boolean).some((value) => String(value).toLowerCase().includes(needle)));
  }
  if (city) projects = projects.filter((p) => p.city === city);
  if (category) projects = projects.filter((p) => (p.materials || []).some((m) => m.category === category));
  if (procurementType) projects = projects.filter((p) => (p.procurementType || 'normal') === procurementType);
  if (riskLevel) projects = projects.filter((p) => p.riskLevel === riskLevel);

  projects = projects.sort((a, b) => Number(Boolean(b.hot)) - Number(Boolean(a.hot)) || String(b.publishedAt || '').localeCompare(String(a.publishedAt || '')));

  return {
    projects,
    filters: { q, city, category, procurementType, riskLevel },
    cities: Object.keys(XUNJIAN.cities),
    categories: Object.keys(XUNJIAN.catalog)
  };
}
