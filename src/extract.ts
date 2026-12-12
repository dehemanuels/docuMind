import pdf from 'pdf-parse';
import mammoth from 'mammoth';

export type PageText = { page: number | null; text: string };

export async function extractText(buf: Buffer, fileType: string): Promise<PageText[]> {
  if (fileType === 'pdf') {
    const pages: string[] = [];
    await pdf(buf, {
      pagerender: async (pageData: any) => {
        const tc = await pageData.getTextContent();
        const text = tc.items.map((i: any) => i.str).join(' ');
        pages.push(text);
        return text;
      },
    });
    return pages.map((text, i) => ({ page: i + 1, text }));
  }
  if (fileType === 'docx') {
    const { value } = await mammoth.extractRawText({ buffer: buf });
    return [{ page: null, text: value }];
  }
  return [{ page: null, text: buf.toString('utf8') }];
}

/** A PDF with almost no text layer is probably a scan and needs OCR. */
export function looksScanned(pages: PageText[]): boolean {
  if (!pages.length) return true;
  const chars = pages.reduce((n, p) => n + p.text.trim().length, 0);
  return chars / pages.length < 40;
}
