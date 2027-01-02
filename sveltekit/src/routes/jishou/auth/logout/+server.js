import { redirect } from '@sveltejs/kit';
import { clearJsqSession } from '#lib/server/auth.js';

export const POST = async (event) => {
  await clearJsqSession(event);
  throw redirect(303, event.locals.isJishouHost ? '/' : '/jishou');
};
