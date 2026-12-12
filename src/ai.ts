import { db } from './db';
import { config } from './config';

export type AiSettings = {
  org_id: string; provider: 'openai' | 'compatible_cloud' | 'ollama';
  endpoint_url: string | null; chat_model: string | null; embedding_model: string | null;
  summary_model: string | null; allow_external_transfer: boolean;
};
export type Ai = { s: AiSettings; apiKey: string | null };

export async function loadAi(orgId: string): Promise<Ai> {
  const { data, error } = await db.from('ai_settings').select('*').eq('org_id', orgId).single();
  if (error || !data) throw new Error('AI settings not found for this organization');
  const s = data as AiSettings;
  if (s.provider === 'ollama') return { s, apiKey: null };
  if (!s.allow_external_transfer)
    throw new Error('Cloud AI is not allowed for this organization (data transfer not enabled).');
  const { data: key } = await db.rpc('get_ai_api_key', { p_org: orgId });
  if (!key) throw new Error('No AI API key configured for this organization.');
  return { s, apiKey: key as string };
}

async function post(url: string, body: unknown, apiKey: string | null) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}) },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`AI request failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
  return res.json() as Promise<any>;
}

const base = (ai: Ai) =>
  (ai.s.endpoint_url ?? (ai.s.provider === 'ollama' ? 'http://localhost:11434' : 'https://api.openai.com/v1')).replace(/\/$/, '');

export async function embed(ai: Ai, texts: string[]): Promise<number[][]> {
  const model = ai.s.embedding_model ?? (ai.s.provider === 'ollama' ? 'nomic-embed-text' : 'text-embedding-3-small');
  const vectors: number[][] =
    ai.s.provider === 'ollama'
      ? (await post(`${base(ai)}/api/embed`, { model, input: texts }, null)).embeddings
      : (await post(`${base(ai)}/embeddings`, { model, input: texts }, ai.apiKey)).data.map((d: any) => d.embedding);
  if (vectors[0]?.length !== config.embedDim)
    throw new Error(`Embedding size ${vectors[0]?.length} does not match the database vector(${config.embedDim}).`);
  return vectors;
}

export async function chat(ai: Ai, system: string, user: string): Promise<string> {
  const model = ai.s.summary_model ?? ai.s.chat_model ?? (ai.s.provider === 'ollama' ? 'llama3.1' : 'gpt-4o-mini');
  const messages = [{ role: 'system', content: system }, { role: 'user', content: user }];
  if (ai.s.provider === 'ollama')
    return (await post(`${base(ai)}/api/chat`, { model, messages, stream: false }, null)).message.content;
  return (await post(`${base(ai)}/chat/completions`, { model, messages }, ai.apiKey)).choices[0].message.content;
}
