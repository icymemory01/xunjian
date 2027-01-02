import { json } from '@sveltejs/kit';
import { getAiConfig, parseBidText } from '#lib/server/ai.js';

export async function POST({ request }) {
  if (!getAiConfig().enabled) return json({ ok: false, error: 'AI 尚未配置，无法解析招标文本。' }, { status: 503 });
  try {
    const body = await request.json();
    const result = await parseBidText(body.text);
    return json({ ok: true, mode: 'llm', result });
  } catch (error) {
    return json({ ok: false, error: error?.message || '招标文本解析失败。' }, { status: 400 });
  }
}
