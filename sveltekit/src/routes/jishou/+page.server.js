import { getListingStats, listActiveListings } from '#lib/server/jishou.js';

export async function load() {
  const [stats, listings] = await Promise.all([getListingStats(), listActiveListings({})]);
  return { stats, listings: listings.slice(0, 6) };
}
