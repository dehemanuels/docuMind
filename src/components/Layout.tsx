import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../lib/AuthProvider';
import { supabase } from '../lib/supabase';

const soon = ['Folders', 'Search', 'Shared With Me', 'Settings'];

export default function Layout() {
  const { fullName, workspace } = useAuth();
  const link = ({ isActive }: { isActive: boolean }) =>
    `block rounded-lg px-3 py-2.5 text-sm ${isActive ? 'bg-brand font-semibold text-white' : 'text-slate-300 hover:bg-white/10'}`;
  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-60 shrink-0 flex-col gap-1 bg-navy p-3 text-white md:flex">
        <div className="px-3 pb-5 pt-2 text-lg font-bold">DocuMind AI</div>
        <NavLink to="/" end className={link}>Dashboard</NavLink>
        <NavLink to="/documents" className={link}>My Documents</NavLink>
        <NavLink to="/assistant" className={link}>AI Assistant</NavLink>
        <NavLink to="/ai-settings" className={link}>AI Settings</NavLink>
        {soon.map((s) => <div key={s} className="flex justify-between px-3 py-2.5 text-sm text-slate-400">{s}<span className="text-xs">Soon</span></div>)}
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-4 border-b border-slate-200 bg-white px-4 py-3 md:px-8">
          <span className="text-sm text-slate2">{workspace?.org_name}</span>
          <span className="ml-auto text-sm font-medium">{fullName}</span>
          <button className="btn2 !min-h-[36px]" onClick={() => supabase.auth.signOut()}>Sign out</button>
        </header>
        <nav className="flex gap-2 border-b bg-white px-4 py-2 md:hidden">
          <NavLink to="/" end className="text-sm font-medium">Dashboard</NavLink><NavLink to="/documents" className="text-sm font-medium">Documents</NavLink><NavLink to="/assistant" className="text-sm font-medium">AI</NavLink>
        </nav>
        <main className="flex-1 p-4 md:p-8"><Outlet /></main>
      </div>
    </div>
  );
}
