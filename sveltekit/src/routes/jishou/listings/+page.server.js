import { listActiveListings, getListingStats } from '#lib/server/jishou.js';

export async function load({ url }) {
  const q = (url.searchParams.get('q') || '').trim();
  const city = (url.searchParams.get('city') || '').trim();
  const category = (url.searchParams.get('category') || '').trim();
  const minPrice = url.searchParams.get('minPrice') || '';
  const maxPrice = url.searchParams.get('maxPrice') || '';
  const sort = url.searchParams.get('sort') || '';
  const listings = await listActiveListings({ q, city, category, minPrice, maxPrice, sort });
  const stats = await getListingStats();
  return { listings, filters: { q, city, category, minPrice, maxPrice, sort }, stats };
}
