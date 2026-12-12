import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';

export interface Workspace { id: string; name: string; org_id: string; org_name: string }
interface Ctx { session: Session | null; loading: boolean; workspace: Workspace | null; fullName: string }
const AuthCtx = createContext<Ctx>({ session: null, loading: true, workspace: null, fullName: '' });
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [fullName, setFullName] = useState('');

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setLoading(false); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) { setWorkspace(null); return; }
    (async () => {
      const { data: p } = await supabase.from('profiles').select('full_name').eq('id', session.user.id).single();
      setFullName(p?.full_name ?? session.user.email ?? '');
      const { data: ws } = await supabase.from('workspaces')
        .select('id, name, org_id, organizations(name)').is('archived_at', null).order('created_at').limit(1);
      const w: any = ws?.[0];
      if (w) setWorkspace({ id: w.id, name: w.name, org_id: w.org_id, org_name: w.organizations?.name ?? '' });
    })();
  }, [session]);

  return <AuthCtx.Provider value={{ session, loading, workspace, fullName }}>{children}</AuthCtx.Provider>;
}
