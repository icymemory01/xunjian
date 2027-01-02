import { redirect } from '@sveltejs/kit';
import { getOperatorQueues } from '#lib/server/jishou.js';

export async function load({ locals }) {
  const user = locals.jsqAuth?.user;
  const raw = locals.jsqAuth?.rawUser;
  const allowed = Boolean(user?.isOperator || user?.isAdmin || user?.isSuperAdmin || Number(raw?.is_operator) === 1);
  if (!user) throw redirect(303, locals.isJishouHost ? '/auth' : '/jishou/auth');
  if (!allowed) throw redirect(303, locals.isJishouHost ? '/' : '/jishou');
  return { queues: await getOperatorQueues(), user };
}
