import { useEffect, useState } from 'react';
import { useAuth } from '../lib/AuthProvider';
import { supabase } from '../lib/supabase';

type Provider = 'openai' | 'compatible_cloud' | 'ollama';
const LABEL: Record<Provider, string> = { openai: 'OpenAI', compatible_cloud: 'Other compatible provider', ollama: 'Ollama (local)' };
const COLS = 'provider, endpoint_url, chat_model, embedding_model, summary_model, allow_external_transfer, monthly_query_limit, connection_status';

export default function AiSettings() {
  const { session, workspace } = useAuth();
  const org = workspace?.org_id;
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [f, setF] = useState({ provider: 'openai' as Provider, endpoint_url: '', chat_model: '', embedding_model: '', summary_model: '', allow_external_transfer: false, monthly_query_limit: '' });
  const [key, setKey] = useState(''); const [status, setStatus] = useState('untested');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null); const [busy, setBusy] = useState('');
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }));
  const cloud = f.provider !== 'ollama';

  useEffect(() => {
    if (!org || !session) return;
    (async () => {
      const { data: m } = await supabase.from('memberships').select('role').eq('org_id', org).eq('user_id', session.user.id).single();
      const admin = m?.role === 'owner' || m?.role === 'admin';
      setIsAdmin(admin); if (!admin) return;
      const { data } = await supabase.from('ai_settings').select(COLS).eq('org_id', org).single();
      if (data) {
        const d: any = data; setStatus(d.connection_status);
        setF({ provider: d.provider, endpoint_url: d.endpoint_url ?? '', chat_model: d.chat_model ?? '', embedding_model: d.embedding_model ?? '',
          summary_model: d.summary_model ?? '', allow_external_transfer: d.allow_external_transfer, monthly_query_limit: d.monthly_query_limit?.toString() ?? '' });
      }
    })();
  }, [org, session]);

  async function save() {
    if (!org) return; setBusy('save'); setMsg(null);
    const { error } = await supabase.from('ai_settings').update({
      provider: f.provider, endpoint_url: f.endpoint_url.trim() || null, chat_model: f.chat_model.trim() || null,
      embedding_model: f.embedding_model.trim() || null, summary_model: f.summary_model.trim() || null,
      allow_external_transfer: cloud ? f.allow_external_transfer : false,
      monthly_query_limit: f.monthly_query_limit ? Number(f.monthly_query_limit) : null, connection_status: 'untested',
    }).eq('org_id', org);
    if (error) { setBusy(''); return setMsg({ ok: false, text: error.message.includes('ai_cloud_requires_consent') ? 'Tick the data-transfer permission to use a cloud provider.' : error.message }); }
    if (cloud && key.trim()) {
      const { error: e2 } = await supabase.rpc('set_ai_api_key', { p_org: org, p_key: key.trim() });
      if (e2) { setBusy(''); return setMsg({ ok: false, text: e2.message }); }
      setKey('');
    }
    setStatus('untested'); setBusy(''); setMsg({ ok: true, text: 'Settings saved. Run the connection test next.' });
  }

  async function test() {
    if (!org || !session) return; setBusy('test'); setMsg(null);
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/ai/test`, { method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ orgId: org }) });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      setStatus(body.status);
      setMsg({ ok: body.status === 'ok', text: body.status === 'ok' ? 'Connection works: embeddings and chat both responded.' : body.detail });
    } catch (e) { setMsg({ ok: false, text: (e as Error).message || 'Could not reach the API.' }); }
    setBusy('');
  }

  if (isAdmin === null) return <p className="text-slate2">Loading…</p>;
  if (!isAdmin) return <div className="card p-6 text-slate2">Only organization owners and admins can change AI settings.</div>;

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center gap-3"><h1 className="text-2xl font-bold">AI Settings</h1>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${status === 'ok' ? 'bg-green-100 text-green-800' : status === 'failed' ? 'bg-red-100 text-red-800' : 'bg-slate-100 text-slate-700'}`}>
          {status === 'ok' ? 'Connected' : status === 'failed' ? 'Connection failed' : 'Not tested'}</span></div>

      <fieldset className="card space-y-2 p-5"><legend className="px-1 text-sm font-semibold">Provider</legend>
        {(Object.keys(LABEL) as Provider[]).map((p) => (
          <label key={p} className="flex min-h-[40px] items-center gap-2 text-sm"><input type="radio" name="p" checked={f.provider === p} onChange={() => set({ provider: p })} />
            {LABEL[p]} <span className="text-xs text-slate2">{p === 'ollama' ? 'Local AI' : 'Cloud AI'}</span></label>))}
      </fieldset>

      {cloud && <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
        <b>Data leaves your environment.</b> With a cloud provider, document text and questions are sent to {LABEL[f.provider]} for processing.
        <label className="mt-2 flex items-start gap-2"><input type="checkbox" className="mt-1" checked={f.allow_external_transfer} onChange={(e) => set({ allow_external_transfer: e.target.checked })} />
          I understand and allow my organization's documents to be sent to this provider.</label></div>}

      <div className="card space-y-4 p-5">
        {(f.provider !== 'openai') && <div><label className="mb-1 block text-sm font-medium" htmlFor="ep">{f.provider === 'ollama' ? 'Ollama address' : 'API address'}</label>
          <input id="ep" className="input" placeholder={f.provider === 'ollama' ? 'http://localhost:11434' : 'https://api.example.com/v1'} value={f.endpoint_url} onChange={(e) => set({ endpoint_url: e.target.value })} />
          {f.provider === 'ollama' && <p className="mt-1 text-xs text-slate2">This address must be reachable from the server running documind-api and the worker, not from your browser.</p>}</div>}
        {cloud && <div><label className="mb-1 block text-sm font-medium" htmlFor="k">API key</label>
          <input id="k" type="password" autoComplete="off" className="input" placeholder="Leave blank to keep the current key" value={key} onChange={(e) => setKey(e.target.value)} />
          <p className="mt-1 text-xs text-slate2">Stored encrypted. It is never shown again.</p></div>}
        {([['chat_model', 'Chat model', f.provider === 'ollama' ? 'llama3.1' : 'gpt-4o-mini'], ['embedding_model', 'Embedding model', f.provider === 'ollama' ? 'nomic-embed-text' : 'text-embedding-3-small'],
          ['summary_model', 'Summary model (optional)', 'defaults to the chat model']] as const).map(([k, l, ph]) => (
          <div key={k}><label className="mb-1 block text-sm font-medium" htmlFor={k}>{l}</label>
            <input id={k} className="input" placeholder={ph} value={f[k]} onChange={(e) => set({ [k]: e.target.value } as any)} /></div>))}
        <p className="text-xs text-slate2">The database is set up for 1536-dimension embeddings. Models like nomic-embed-text produce 768 and need a schema change first.</p>
        <div><label className="mb-1 block text-sm font-medium" htmlFor="lim">Monthly AI query limit (optional)</label>
          <input id="lim" type="number" min={1} className="input" value={f.monthly_query_limit} onChange={(e) => set({ monthly_query_limit: e.target.value })} /></div>
      </div>

      {msg && <p role="alert" className={`text-sm ${msg.ok ? 'text-green-700' : 'text-red-700'}`}>{msg.text}</p>}
      <div className="flex gap-3"><button className="btn" onClick={save} disabled={!!busy}>{busy === 'save' ? 'Saving…' : 'Save settings'}</button>
        <button className="btn2" onClick={test} disabled={!!busy}>{busy === 'test' ? 'Testing…' : 'Test connection'}</button></div>
    </div>
  );
}
