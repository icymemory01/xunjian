import { json } from '@sveltejs/kit';
import { chatWithAi, getAiConfig } from '#lib/server/ai.js';

const hits = new Map();

function rateLimited(key) {
  const now = Date.now();
  const list = (hits.get(key) || []).filter((time) => now - time < 60000);
  if (list.length >= 20) { hits.set(key, list); return true; }
  list.push(now);
  hits.set(key, list);
  if (hits.size > 1000) hits.clear();
  return false;
}

export async function POST({ request, getClientAddress }) {
  if (!getAiConfig().enabled) return json({ ok: false, error: 'AI 助手尚未配置，请管理员在服务端配置 API Key。' }, { status: 503 });
  if (rateLimited(getClientAddress())) return json({ ok: false, error: 'AI 请求过于频繁，请稍后再试。' }, { status: 429 });
  try {
    const body = await request.json();
    const result = await chatWithAi(body.message, body.history);
    return json({ ok: true, mode: 'llm', ...result });
  } catch (error) {
    return json({ ok: false, error: error?.message || 'AI 服务暂时不可用，请稍后重试。' }, { status: 502 });
  }
}
