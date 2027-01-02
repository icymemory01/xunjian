import { getState } from '#lib/server/state.js';
import XUNJIAN from '#lib/data.js';

export async function load({ url }) {
  const state = await getState();
  const q = (url.searchParams.get('q') || '').trim();
  const city = (url.searchParams.get('city') || '').trim();
  const category = (url.searchParams.get('category') || '').trim();
  const listingType = (url.searchParams.get('listingType') || '').trim();
  const qualityGrade = (url.searchParams.get('qualityGrade') || '').trim();
  const supplier = (url.searchParams.get('supplier') || '').trim();

  let offers = state.suppliers.filter((s) => s.verified).flatMap((s) => (s.offers || [])
    .filter((offer) => offer.reviewStatus === 'approved')
    .map((offer) => ({
      ...offer,
      supplierId: s.id,
      supplierName: s.name,
      supplierCity: s.city,
      supplierDistrict: s.district,
      supplierServiceAreas: s.serviceAreas || [],
      supplierQualifications: s.qualifications || []
    })));

  if (q) {
    const needle = q.toLowerCase();
    offers = offers.filter((o) => [o.category, o.spec, o.supplierName, o.supplierCity, o.note, o.warehouse]
      .filter(Boolean).some((value) => String(value).toLowerCase().includes(needle)));
  }
  if (city) offers = offers.filter((o) => o.supplierCity === city);
  if (category) offers = offers.filter((o) => o.category === category);
  if (listingType) offers = offers.filter((o) => (o.listingType || 'normal') === listingType);
  if (qualityGrade) offers = offers.filter((o) => o.qualityGrade === qualityGrade);
  if (supplier) offers = offers.filter((o) => o.supplierId === supplier);

  offers = offers.sort((a, b) => Number(a.listingType === 'urgent') - Number(b.listingType === 'urgent') || Number(b.capacity || 0) - Number(a.capacity || 0));

  return {
    offers,
    filters: { q, city, category, listingType, qualityGrade, supplier },
    cities: Object.keys(XUNJIAN.cities),
    categories: Object.keys(XUNJIAN.catalog)
  };
}
