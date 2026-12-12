import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/AuthProvider';
import { useDocuments } from '../lib/useDocuments';
import { supabase } from '../lib/supabase';
import { fmtBytes, fmtDate } from '../lib/types';
import StatusBadge from '../components/StatusBadge';
import UploadModal from '../components/UploadModal';

export default function Dashboard() {
  const { session, workspace, fullName } = useAuth();
  const { docs, reload } = useDocuments(workspace?.id, session?.user.id);
  const [queries, setQueries] = useState(0);
  const [upload, setUpload] = useState(false);
  useEffect(() => {
    if (!workspace) return;
    supabase.from('usage_events').select('id', { count: 'exact', head: true }).eq('org_id', workspace.org_id).eq('kind', 'ai_query')
      .then(({ count }) => setQueries(count ?? 0));
  }, [workspace]);

  const h = new Date().getHours();
  const hello = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  const weekAgo = Date.now() - 7 * 864e5;
  const stats = [
    ['Total Documents', String(docs.length)],
    ['Storage Used', fmtBytes(docs.reduce((n, d) => n + d.size_bytes, 0))],
    ['AI Queries', String(queries)],
    ['Recently Processed', String(docs.filter((d) => d.status === 'ready' && new Date(d.updated_at).getTime() > weekAgo).length)],
  ];
  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-bold">{hello}, {fullName.split(' ')[0]}</h1>
        <p className="mt-1 text-slate2">Manage your documents and discover insights with AI.</p></div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map(([l, v]) => <div key={l} className="card p-4"><p className="text-sm text-slate2">{l}</p><p className="mt-1 text-2xl font-bold">{v}</p></div>)}
      </div>
      <div className="flex flex-wrap gap-3"><button className="btn" onClick={() => setUpload(true)}>Upload Document</button>
        <Link to="/documents" className="btn2">View all documents</Link></div>
      <div className="card overflow-x-auto">
        <h2 className="p-4 font-semibold">Recent documents</h2>
        {docs.length === 0 ? <p className="p-6 pt-0 text-sm text-slate2">No documents yet. Upload your first one to get started.</p> :
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="border-y border-slate-200 text-xs text-slate2"><tr><th className="px-4 py-2">Name</th><th>Type</th><th>Owner</th><th>Modified</th><th>Status</th></tr></thead>
            <tbody>{docs.slice(0, 5).map((d) => (
              <tr key={d.id} className="border-b border-slate-100"><td className="px-4 py-3 font-medium">{d.title}</td>
                <td className="uppercase text-slate2">{d.file_type}</td><td>{d.owner_name}</td><td className="text-slate2">{fmtDate(d.updated_at)}</td>
                <td><StatusBadge status={d.status} title={d.error_message} /></td></tr>))}</tbody></table>}
      </div>
      {upload && <UploadModal onClose={() => setUpload(false)} onDone={reload} />}
    </div>
  );
}
