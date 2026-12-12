import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';
import type { Doc } from './types';

export function useDocuments(workspaceId: string | undefined, myId: string | undefined) {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!workspaceId) return;
    const { data } = await supabase.from('documents').select('*').eq('workspace_id', workspaceId)
      .order('created_at', { ascending: false });
    const rows = (data ?? []) as Doc[];
    const ids = [...new Set(rows.map((d) => d.owner_id))];
    const { data: profs } = ids.length ? await supabase.from('profiles').select('id, full_name').in('id', ids) : { data: [] };
    const names = new Map((profs ?? []).map((p: any) => [p.id, p.full_name]));
    setDocs(rows.map((d) => ({ ...d, owner_name: d.owner_id === myId ? 'You' : names.get(d.owner_id) ?? 'Unknown' })));
    setLoading(false);
  }, [workspaceId, myId]);

  useEffect(() => {
    load();
    if (!workspaceId) return;
    const ch = supabase.channel(`docs-${workspaceId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'documents', filter: `workspace_id=eq.${workspaceId}` }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [workspaceId, load]);

  return { docs, loading, reload: load };
}
