import { redirect } from '@sveltejs/kit';
import { clearSession } from '#lib/server/auth.js';

export const POST = async (event) => {
  await clearSession(event);
  throw redirect(303, '/');
};
