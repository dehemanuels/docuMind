import { db } from './db';
import { extractText, looksScanned } from './extract';
import { chunkPages } from './chunk';
import { loadAi, embed, chat } from './ai';

type Doc = { id: string; workspace_id: string; owner_id: string; title: string; file_type: string; storage_path: string };

export async function processDocument(doc: Doc) {
  const { data: ws } = await db.from('workspaces').select('org_id').eq('id', doc.workspace_id).single();
  const orgId = ws!.org_id as string;

  // 1. download
  const { data: file, error: dlErr } = await db.storage.from('documents').download(doc.storage_path);
  if (dlErr || !file) throw new Error(`Could not download file: ${dlErr?.message}`);
  const buf = Buffer.from(await file.arrayBuffer());

  // 2. extract text
  const pages = await extractText(buf, doc.file_type);
  if (doc.file_type === 'pdf' && looksScanned(pages)) {
    await db.from('documents').update({ needs_ocr: true }).eq('id', doc.id);
    throw new Error('This looks like a scanned PDF. OCR is not configured yet.'); // see README: OCR
  }

  // 3. chunk + embed (after checking the org's AI policy)
  const ai = await loadAi(orgId);
  const chunks = chunkPages(pages);
  if (!chunks.length) throw new Error('No readable text found in this document.');

  const rows: any[] = [];
  for (let i = 0; i < chunks.length; i += 32) {
    const batch = chunks.slice(i, i + 32);
    const vectors = await embed(ai, batch.map((c) => c.content));
    batch.forEach((c, j) =>
      rows.push({ document_id: doc.id, chunk_index: c.index, page_number: c.page, content: c.content,
                  embedding: vectors[j], embedding_model: ai.s.embedding_model ?? 'default' }));
  }
  await db.from('document_chunks').delete().eq('document_id', doc.id); // re-processing is safe
  for (let i = 0; i < rows.length; i += 100) {
    const { error } = await db.from('document_chunks').insert(rows.slice(i, i + 100));
    if (error) throw new Error(`Saving chunks failed: ${error.message}`);
  }

  // 4. summary + key information (best effort: a failure here should not fail the document)
  let summary: string | null = null, extracted: unknown = {};
  try {
    const text = pages.map((p) => p.text).join('\n').slice(0, 12000);
    summary = await chat(ai, 'You summarize documents clearly and factually.',
      `Summarize this document in 5 short bullet points.\n\n${text}`);
    const json = await chat(ai, 'Reply with JSON only, no markdown.',
      `From this document return {"dates":[],"people":[],"organizations":[],"amounts":[]} with only items stated in the text.\n\n${text}`);
    extracted = JSON.parse(json.replace(/```json|```/g, '').trim());
  } catch (e) { console.warn(`[${doc.id}] summary skipped:`, (e as Error).message); }

  // 5. finish
  await db.from('documents').update({
    status: 'ready', page_count: pages.length, summary, extracted, error_message: null,
  }).eq('id', doc.id);
  await db.from('usage_events').insert([
    { org_id: orgId, user_id: doc.owner_id, kind: 'embedding', provider: ai.s.provider },
    { org_id: orgId, user_id: doc.owner_id, kind: 'summary', provider: ai.s.provider },
  ]);
}
