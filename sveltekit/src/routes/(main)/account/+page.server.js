import { redirect } from '@sveltejs/kit';

export async function load({ locals }) {
  if (!locals.auth?.user) throw redirect(303, '/auth');
  return { user: locals.auth.user };
}
