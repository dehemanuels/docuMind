import { db } from './db';
import { config } from './config';
import { processDocument } from './process';

let stopping = false;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function loop(id: number) {
  while (!stopping) {
    const { data, error } = await db.rpc('claim_next_document');
    if (error) { console.error(`[w${id}] claim failed:`, error.message); await sleep(config.pollMs * 2); continue; }
    const doc = Array.isArray(data) ? data[0] : data;
    if (!doc) { await sleep(config.pollMs); continue; }
    console.log(`[w${id}] processing ${doc.title}`);
    try {
      await processDocument(doc);
      console.log(`[w${id}] ready: ${doc.title}`);
    } catch (e) {
      const msg = (e as Error).message.slice(0, 500);
      console.error(`[w${id}] failed: ${doc.title}: ${msg}`);
      await db.from('documents').update({ status: 'failed', error_message: msg }).eq('id', doc.id);
    }
  }
}

setInterval(() => { db.rpc('requeue_stale_documents', { p_minutes: 15 }).then(() => {}); }, 5 * 60_000);
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { stopping = true; console.log('Stopping after current jobs…'); });

console.log(`DocuMind worker started (${config.concurrency} parallel)`);
await Promise.all(Array.from({ length: config.concurrency }, (_, i) => loop(i + 1)));
