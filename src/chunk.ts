import type { PageText } from './extract';

export type Chunk = { index: number; page: number | null; content: string };

const SIZE = 1000, OVERLAP = 150;

export function chunkPages(pages: PageText[]): Chunk[] {
  const out: Chunk[] = [];
  for (const p of pages) {
    const text = p.text.replace(/\s+/g, ' ').trim();
    for (let start = 0; start < text.length; ) {
      let end = Math.min(start + SIZE, text.length);
      if (end < text.length) {
        const cut = text.lastIndexOf('. ', end);       // prefer a sentence boundary
        if (cut > start + SIZE * 0.5) end = cut + 1;
      }
      const content = text.slice(start, end).trim();
      if (content) out.push({ index: out.length, page: p.page, content });
      if (end >= text.length) break;
      start = Math.max(end - OVERLAP, start + 1);
    }
  }
  return out;
}
