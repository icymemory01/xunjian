import { redirect } from '@sveltejs/kit';
import { getEnterpriseOverview } from '#lib/server/state.js';

export async function load({ locals }) {
  const user = locals.auth?.user;
  if (!user) throw redirect(303, '/auth');
  if (!user.enterpriseId) return { user, overview: null };
  const overview = await getEnterpriseOverview(user.enterpriseId);
  return { user, overview };
}
