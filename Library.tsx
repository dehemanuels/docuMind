import { useMemo, useState } from 'react';
import { useAuth } from '../lib/AuthProvider';
import { useDocuments } from '../lib/useDocuments';
import { supabase } from '../lib/supabase';
import { Doc, fmtBytes, fmtDate } from '../lib/types';
import StatusBadge from '../components/StatusBadge';
import UploadModal from '../components/UploadModal';

export default function Library() {
  const { session, workspace } = useAuth();
  const { docs, loading, reload } = useDocuments(workspace?.id, session?.user.id);
  const [q, setQ] = useState(''); const [sort, setSort] = useState('new'); const [status, setStatus] = useState('all');
  const [view, setView] = useState<'grid' | 'list'>('grid'); const [upload, setUpload] = useState(false);

  const shown = useMemo(() => {
    const r = docs.filter((d) => d.title.toLowerCase().includes(q.toLowerCase()) && (status === 'all' || d.status === status));
    const by: Record<string, (a: Doc, b: Doc) => number> = {
      new: (a, b) => +new Date(b.created_at) - +new Date(a.created_at), old: (a, b) => +new Date(a.created_at) - +new Date(b.created_at),
      name: (a, b) => a.title.localeCompare(b.title), size: (a, b) => b.size_bytes - a.size_bytes };
    return [...r].sort(by[sort]);
  }, [docs, q, sort, status]);

  async function download(d: Doc) {
    const { data } = await supabase.storage.from('documents').createSignedUrl(d.storage_path, 60, { download: d.title });
    if (data) window.open(data.signedUrl);
  }
  async function remove(d: Doc) {
    if (!confirm(`Delete "${d.title}"? This cannot be undone.`)) return;
    await supabase.storage.from('documents').remove([d.storage_path]);
    await supabase.from('documents').delete().eq('id', d.id);
    reload();
  }
  const actions = (d: Doc) => (
    <div className="flex gap-3 text-sm font-medium text-brand"><button onClick={() => download(d)}>Download</button>
      {d.owner_id === session?.user.id && <button className="text-red-700" onClick={() => remove(d)}>Delete</button>}</div>);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3"><div><h1 className="text-2xl font-bold">My Documents</h1>
        <p className="text-sm text-slate2">{docs.length} documents</p></div>
        <button className="btn ml-auto" onClick={() => setUpload(true)}>Upload</button></div>
      <div className="flex flex-wrap gap-2">
        <input aria-label="Search documents" className="input max-w-sm flex-1" placeholder="Search in library…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="Filter by status" className="input w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">All statuses</option><option value="ready">Ready</option><option value="processing">Processing</option><option value="uploaded">Uploaded</option><option value="failed">Failed</option></select>
        <select aria-label="Sort" className="input w-auto" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="new">Newest</option><option value="old">Oldest</option><option value="name">Name</option><option value="size">Size</option></select>
        <div className="flex"><button className={`btn !rounded-r-none ${view === 'grid' ? '' : '!bg-white !text-navy border border-slate-300'}`} onClick={() => setView('grid')}>Grid</button>
          <button className={`btn !rounded-l-none ${view === 'list' ? '' : '!bg-white !text-navy border border-slate-300'}`} onClick={() => setView('list')}>List</button></div>
      </div>
      {loading ? <p className="text-slate2">Loading…</p> : shown.length === 0 ?
        <div className="card p-10 text-center text-slate2">{docs.length ? 'No documents match your search.' : 'Your library is empty. Upload a PDF, DOCX or TXT file.'}</div> :
      view === 'grid' ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{shown.map((d) => (
          <div key={d.id} className="card space-y-3 p-4"><div className="flex justify-between"><span className="rounded bg-tint px-2 py-1 text-xs font-bold uppercase text-brand">{d.file_type}</span>
            <StatusBadge status={d.status} title={d.error_message} /></div>
            <div><h3 className="truncate font-semibold">{d.title}</h3><p className="mt-1 text-xs text-slate2">{fmtBytes(d.size_bytes)} · {d.owner_name} · {fmtDate(d.created_at)}</p></div>
            {d.error_message && <p className="text-xs text-red-700">{d.error_message}</p>}{actions(d)}</div>))}</div>
      ) : (
        <div className="card overflow-x-auto"><table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b text-xs text-slate2"><tr><th className="p-3">Name</th><th>Type</th><th>Size</th><th>Owner</th><th>Modified</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{shown.map((d) => (<tr key={d.id} className="border-b border-slate-100"><td className="p-3 font-medium">{d.title}</td>
            <td className="uppercase text-slate2">{d.file_type}</td><td>{fmtBytes(d.size_bytes)}</td><td>{d.owner_name}</td><td>{fmtDate(d.updated_at)}</td>
            <td><StatusBadge status={d.status} title={d.error_message} /></td><td>{actions(d)}</td></tr>))}</tbody></table></div>)}
      {upload && <UploadModal onClose={() => setUpload(false)} onDone={reload} />}
    </div>
  );
}
