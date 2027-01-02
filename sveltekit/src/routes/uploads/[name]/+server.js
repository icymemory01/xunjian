import fsp from 'node:fs/promises';
import { error } from '@sveltejs/kit';
import { mimeFor, uploadPath } from '#lib/server/uploads.js';

const IMAGE_EXT = /\.(jpe?g|png|webp)$/i;

export async function GET({ params, locals }) {
  if (!IMAGE_EXT.test(params.name) && !locals.auth && !locals.jsqAuth) throw error(401, '请先登录后再查看附件。');
  const filePath = uploadPath(params.name);
  if (!filePath) throw error(404, '文件不存在。');
  let buffer;
  try { buffer = await fsp.readFile(filePath); } catch { throw error(404, '文件不存在。'); }
  return new Response(buffer, {
    headers: {
      'Content-Type': mimeFor(params.name),
      'Content-Disposition': 'inline; filename="' + encodeURIComponent(params.name) + '"',
      'Cache-Control': 'private, max-age=3600'
    }
  });
}
