import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';

const ALLOWED = new Set(['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png', '.webp']);
const MIME = {
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp'
};

export function uploadsDir() {
  return path.resolve(process.env.XUNJIAN_UPLOADS_DIR || path.join(process.cwd(), 'uploads'));
}

export function ensureUploadsDir() {
  const dir = uploadsDir();
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function mimeFor(name) {
  return MIME[path.extname(String(name || '')).toLowerCase()] || 'application/octet-stream';
}

export async function saveUpload(file) {
  if (!file || typeof file === 'string') throw new Error('请选择需要上传的文件。');
  const originalName = String(file.name || 'file').slice(0, 180);
  const ext = path.extname(originalName).toLowerCase();
  if (!ALLOWED.has(ext)) throw new Error('仅支持 PDF、DOC、DOCX、JPG、JPEG、PNG、WEBP 文件。');
  if (file.size > 10 * 1024 * 1024) throw new Error('单个文件不能超过 10MB。');
  if (!file.size) throw new Error('文件内容为空。');
  const dir = ensureUploadsDir();
  const storedName = Date.now() + '-' + crypto.randomBytes(5).toString('hex') + ext;
  const buffer = Buffer.from(await file.arrayBuffer());
  await fsp.writeFile(path.join(dir, storedName), buffer);
  return {
    storedName,
    originalName,
    size: buffer.length,
    mime: file.type || mimeFor(originalName),
    url: '/uploads/' + storedName
  };
}

export function uploadPath(name) {
  const safe = path.basename(String(name || ''));
  if (!safe || safe.startsWith('.') || safe !== String(name || '')) return null;
  return path.join(uploadsDir(), safe);
}
