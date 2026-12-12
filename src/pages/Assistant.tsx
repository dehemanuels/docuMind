import { ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../lib/AuthProvider';
import { useDocuments } from '../lib/useDocuments';
import { supabase } from '../lib/supabase';

interface Src { id: string; n: number; document_id: string; page_number: number | null; section_title: string | null; snippet: string | null; documents: { title: string } | null }
interface Msg { id: string; role: 'user' | 'assistant'; content: string; message_sources?: Src[] }
interface Conv { id: string; title: string }

const PROMPTS = ['Summarize my latest document.', 'Find important dates in my documents.', 'Compare two documents.', 'Extract key information.', 'Explain this document in simple language.'];

function inline(text: string, srcs: Src[], onCite: (s: Src) => void): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\[\d+\])/g).map((p, i) => {
    if (p.startsWith('**') && p.endsWith('**') && p.length > 4) return <strong key={i}>{p.slice(2, -2)}</strong>;
    const m = p.match(/^\[(\d+)\]$/);
    const s = m && srcs.find((x) => x.n === Number(m[1]));
    if (s) return <button key={i} aria-label={`Source ${s.n}`} onClick={() => onCite(s)} className="mx-0.5 rounded bg-tint px-1.5 text-xs font-semibold text-brand">{s.n}</button>;
    return p;
  });
}
function Rich({ text, srcs, onCite }: { text: string; srcs: Src[]; onCite: (s: Src) => void }) {
  const blocks: ReactNode[] = []; let list: string[] = [];
  const flush = () => { if (list.length) { const l = list; blocks.push(<ul key={blocks.length} className="ml-5 list-disc space-y-1">{l.map((t, i) => <li key={i}>{inline(t, srcs, onCite)}</li>)}</ul>); list = []; } };
  for (const line of text.split('\n')) {
    const b = line.match(/^\s*[-*]\s+(.*)/);
    if (b) { list.push(b[1]); continue; }
    flush();
    if (/^#{1,3}\s/.test(line)) blocks.push(<h3 key={blocks.length} className="font-semibold">{line.replace(/^#+\s/, '')}</h3>);
    else if (line.trim()) blocks.push(<p key={blocks.length}>{inline(line, srcs, onCite)}</p>);
  }
  flush();
  return <div className="space-y-2 text-sm leading-relaxed">{blocks}</div>;
}

export default function Assistant() {
  const { session, workspace } = useAuth();
  const { docs } = useDocuments(workspace?.id, session?.user.id);
  const ready = docs.filter((d) => d.status === 'ready');
  const [convs, setConvs] = useState<Conv[]>([]); const [active, setActive] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]); const [picked, setPicked] = useState<string[]>([]);
  const [showPicker, setShowPicker] = useState(false); const [text, setText] = useState('');
  const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [source, setSource] = useState<Src | null>(null);
  const end = useRef<HTMLDivElement>(null);

  const loadConvs = useCallback(async () => {
    const { data } = await supabase.from('conversations').select('id, title').order('updated_at', { ascending: false });
    setConvs((data ?? []) as Conv[]);
  }, []);
  const loadMsgs = useCallback(async (id: string) => {
    const { data } = await supabase.from('messages').select('id, role, content, message_sources(id, n, document_id, page_number, section_title, snippet, documents(title))')
      .eq('conversation_id', id).order('created_at');
    setMsgs((data ?? []) as any);
  }, []);
  useEffect(() => { loadConvs(); }, [loadConvs]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, busy]);

  async function open(id: string | null) {
    setActive(id); setSource(null); setError('');
    if (!id) { setMsgs([]); setPicked([]); return; }
    await loadMsgs(id);
    const { data } = await supabase.from('conversation_documents').select('document_id').eq('conversation_id', id);
    setPicked((data ?? []).map((r: any) => r.document_id));
  }

  async function send(message: string) {
    if (!message.trim() || busy || !workspace || !session) return;
    setBusy(true); setError(''); setText('');
    setMsgs((m) => [...m, { id: 'tmp', role: 'user', content: message }]);
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/chat`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ conversationId: active ?? undefined, orgId: active ? undefined : workspace.org_id, message, documentIds: picked }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? 'Request failed');
      setActive(body.conversationId); await loadMsgs(body.conversationId); loadConvs();
    } catch (e) {
      setError((e as Error).message); if (active) await loadMsgs(active); else setMsgs([]);
    } finally { setBusy(false); }
  }

  async function openPage(s: Src) {
    const { data: d } = await supabase.from('documents').select('storage_path, file_type').eq('id', s.document_id).single();
    if (!d) return;
    const { data } = await supabase.storage.from('documents').createSignedUrl(d.storage_path, 120);
    if (data) window.open(d.file_type === 'pdf' && s.page_number ? `${data.signedUrl}#page=${s.page_number}` : data.signedUrl);
  }
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
    <div className="flex h-[calc(100vh-9rem)] min-h-[480px] gap-4">
      <aside className="card hidden w-60 shrink-0 flex-col gap-2 overflow-y-auto p-3 lg:flex">
        <button className="btn" onClick={() => open(null)}>+ New Chat</button>
        <p className="mt-2 text-xs font-semibold text-slate2">CONVERSATION HISTORY</p>
        {convs.map((c) => <button key={c.id} onClick={() => open(c.id)} className={`truncate rounded-lg px-3 py-2 text-left text-sm ${c.id === active ? 'bg-tint font-semibold text-brand' : 'hover:bg-slate-100'}`}>{c.title}</button>)}
      </aside>
      <section className="card flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3 text-sm">
          <span className="text-slate2">Chatting with:</span>
          {picked.length === 0 && <span className="text-slate2">all ready documents</span>}
          {picked.map((id) => <span key={id} className="flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-800">{docs.find((d) => d.id === id)?.title ?? 'Document'}
            <button aria-label="Remove" onClick={() => toggle(id)}>✕</button></span>)}
          <button className="btn2 !min-h-[36px] ml-auto" onClick={() => setShowPicker(!showPicker)}>+ Add documents</button>
        </div>
        {showPicker && <div className="max-h-48 space-y-1 overflow-y-auto border-b border-slate-200 p-3 text-sm">
          {ready.length === 0 ? <p className="text-slate2">No processed documents yet.</p> : ready.map((d) => (
            <label key={d.id} className="flex min-h-[32px] items-center gap-2"><input type="checkbox" checked={picked.includes(d.id)} onChange={() => toggle(d.id)} />
              <span className="truncate">{d.title}</span><span className="text-xs uppercase text-slate2">{d.file_type}</span></label>))}</div>}
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {msgs.length === 0 && <div className="space-y-3"><p className="font-medium">Hello! I'm DocuMind AI. Ask me anything about your documents.</p>
            <div className="flex flex-wrap gap-2">{PROMPTS.map((p) => <button key={p} className="btn2 !min-h-[40px]" onClick={() => send(p)}>{p}</button>)}</div></div>}
          {msgs.map((m, i) => m.role === 'user'
            ? <div key={i} className="ml-auto max-w-[80%] rounded-2xl rounded-br-sm bg-brand px-4 py-2.5 text-sm text-white">{m.content}</div>
            : <div key={i} className="card max-w-[90%] p-4"><Rich text={m.content} srcs={m.message_sources ?? []} onCite={setSource} />
                {!!m.message_sources?.length && <div className="mt-3 flex flex-wrap gap-2">{[...m.message_sources].sort((a, b) => a.n - b.n).map((s) =>
                  <button key={s.id} onClick={() => setSource(s)} className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-800">[{s.n}] {s.documents?.title}{s.page_number ? ` · p. ${s.page_number}` : ''}</button>)}</div>}</div>)}
          {busy && <p className="text-sm text-slate2">DocuMind AI is reading your documents…</p>}
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <div ref={end} />
        </div>
        <form className="flex gap-2 border-t border-slate-200 p-3" onSubmit={(e) => { e.preventDefault(); send(text); }}>
          <input aria-label="Message" className="input" placeholder="Ask me anything about your documents…" value={text} onChange={(e) => setText(e.target.value)} />
          <button className="btn" disabled={busy || !text.trim()}>Send</button>
        </form>
      </section>
      {source && <aside className="card hidden w-72 shrink-0 space-y-3 overflow-y-auto p-4 xl:block">
        <div className="flex justify-between"><h2 className="font-semibold">Source [{source.n}]</h2><button aria-label="Close" onClick={() => setSource(null)}>✕</button></div>
        <div className="rounded-lg bg-page p-3 text-sm leading-relaxed"><b>{source.documents?.title}</b>
          {source.page_number && <><br /><span className="text-slate2">Page:</span> {source.page_number}</>}
          {source.section_title && <><br /><span className="text-slate2">Relevant section:</span> {source.section_title}</>}</div>
        {source.snippet && <p className="rounded-lg border border-slate-200 p-3 text-xs leading-relaxed text-slate-700">{source.snippet}…</p>}
        <button className="btn2 w-full" onClick={() => openPage(source)}>Open document{source.page_number ? ` at page ${source.page_number}` : ''}</button>
      </aside>}
    </div>
  );
}
