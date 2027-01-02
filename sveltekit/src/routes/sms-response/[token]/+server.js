import { error, redirect } from '@sveltejs/kit';
import { respondToSmsToken } from '#lib/server/sms.js';

export async function GET({ params }) {
  const dispatch = await respondToSmsToken(params.token);
  if (!dispatch) throw error(404, '短信响应链接无效。');
  throw redirect(303, '/projects/' + dispatch.project_id);
}
