import { getState } from '#lib/server/state.js';

export async function load() {
  const state = await getState();
  const companies = state.companies
    .filter((c) => c.verified !== false)
    .sort((a, b) => Number(b.creditScore || 0) - Number(a.creditScore || 0));
  const blacklist = state.blacklist || [];
  const chamberRecords = companies.flatMap((company) => (company.chamberRecords || []).map((record) => ({ ...record, companyName: company.name, companyCity: company.city })));
  return { companies, blacklist, chamberRecords };
}
