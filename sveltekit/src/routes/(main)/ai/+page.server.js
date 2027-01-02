import { publicAiConfig } from '#lib/server/ai.js';

export async function load() {
  return { ai: publicAiConfig() };
}
