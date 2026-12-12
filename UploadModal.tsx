import { useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/AuthProvider';

const MAX = 50 * 1024 * 1024;
const EXT = ['pdf', 'docx', 'txt'];
type Item = { name: string; state: 'uploading' | 'done' | 'error'; msg?: string };

export default function UploadModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { session, workspace } = useAuth();
  const [items, setItems] = useState<Item[]>([]);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const set = (name: string, patch: Partial<Item>) => setItems((a) => a.map((i) => (i.name === name ? { ...i, ...patch } : i)));

  async function upload(files: FileList | File[]) {
    if (!session || !workspace) return;
    for (const f of Array.from(files)) {
      const ext = f.name.split('.').pop()?.toLowerCase() ?? '';
      setItems((a) => [...a, { name: f.name, state: 'uploading' }]);
      if (!EXT.includes(ext)) { set(f.name, { state: 'error', msg: 'Unsupported format (PDF, DOCX or TXT only)' }); continue; }
      if (f.size > MAX) { set(f.name, { state: 'error', msg: 'File is larger than 50 MB' }); continue; }
      const path = `${workspace.id}/${crypto.randomUUID()}/${f.name.replace(/[^\w.\-]+/g, '_')}`;
      const up = await supabase.storage.from('documents').upload(path, f, { contentType: f.type || undefined });
      if (up.error) { set(f.name, { state: 'error', msg: up.error.message }); continue; }
      const ins = await supabase.from('documents').insert({
        workspace_id: workspace.id, owner_id: session.user.id, title: f.name, file_type: ext, size_bytes: f.size, storage_path: path });
      if (ins.error) { await supabase.storage.from('documents').remove([path]); set(f.name, { state: 'error', msg: ins.error.message }); continue; }
      set(f.name, { state: 'done' }); onDone();
    }
  }

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-slate-900/60 p-4" role="dialog" aria-modal="true" aria-label="Upload documents">
      <div className="card w-full max-w-lg space-y-4 p-6">
        <div className="flex items-center justify-between"><h2 className="text-xl font-bold">Upload documents</h2>
          <button aria-label="Close" className="text-xl text-slate2" onClick={onClose}>✕</button></div>
        <div onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files); }}
          className={`flex flex-col items-center gap-2 rounded-xl border-2 border-dashed p-8 text-center ${drag ? 'border-brand bg-blue-100' : 'border-brand bg-tint'}`}>
          <b>Drag and drop files here</b><span className="text-sm text-slate2">PDF, DOCX or TXT · up to 50 MB</span>
          <button className="btn" onClick={() => input.current?.click()}>Browse Files</button>
          <input ref={input} type="file" multiple hidden accept=".pdf,.docx,.txt" onChange={(e) => e.target.files && upload(e.target.files)} />
        </div>
        <ul className="space-y-2 text-sm">
          {items.map((i, k) => (
            <li key={k} className="flex justify-between gap-3"><span className="truncate font-medium">{i.name}</span>
              <span className={i.state === 'error' ? 'text-red-700' : i.state === 'done' ? 'text-green-700' : 'text-slate2'}>
                {i.state === 'uploading' ? 'Uploading…' : i.state === 'done' ? 'Uploaded · processing will start' : i.msg}</span></li>))}
        </ul>
        <div className="flex justify-end"><button className="btn2" onClick={onClose}>Done</button></div>
      </div>
    </div>
  );
}
