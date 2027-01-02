import { json } from '@sveltejs/kit';
import { saveUpload } from '#lib/server/uploads.js';

export async function POST({ request, locals }) {
  if (!locals.auth && !locals.jsqAuth) return json({ ok: false, error: '请先登录后再上传文件。' }, { status: 401 });
  try {
    const form = await request.formData();
    const file = form.get('file');
    const result = await saveUpload(file);
    return json({ ok: true, ...result });
  } catch (error) {
    return json({ ok: false, error: error?.message || '文件上传失败。' }, { status: 400 });
  }
}
