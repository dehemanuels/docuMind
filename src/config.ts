import 'dotenv/config';
const need = (k: string) => { const v = process.env[k]; if (!v) throw new Error(`Missing env ${k}`); return v; };
export const config = {
  supabaseUrl: need('SUPABASE_URL'),
  serviceKey: need('SUPABASE_SERVICE_ROLE_KEY'),
  pollMs: Number(process.env.POLL_INTERVAL_MS ?? 3000),
  concurrency: Number(process.env.CONCURRENCY ?? 2),
  embedDim: 1536, // must match vector(N) in the schema
};
