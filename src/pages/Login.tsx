import { FormEvent, useState } from 'react';
import { supabase } from '../lib/supabase';

export default function Login() {
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [name, setName] = useState(''); const [email, setEmail] = useState('');
  const [pw, setPw] = useState(''); const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault(); setMsg(null);
    if (mode === 'up' && pw !== pw2) return setMsg({ ok: false, text: 'Passwords do not match.' });
    setBusy(true);
    const res = mode === 'in'
      ? await supabase.auth.signInWithPassword({ email, password: pw })
      : await supabase.auth.signUp({ email, password: pw, options: { data: { full_name: name } } });
    setBusy(false);
    if (res.error) setMsg({ ok: false, text: res.error.message });
    else if (mode === 'up' && !res.data.session) setMsg({ ok: true, text: 'Account created. Check your email to verify it, then sign in.' });
  }
  async function reset() {
    if (!email) return setMsg({ ok: false, text: 'Enter your email first.' });
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
    setMsg(error ? { ok: false, text: error.message } : { ok: true, text: 'If that email exists, a reset link is on its way.' });
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-tint p-4">
      <form onSubmit={submit} className="card w-full max-w-md space-y-4 p-8">
        <h1 className="text-2xl font-bold">{mode === 'in' ? 'Sign in to DocuMind AI' : 'Create your account'}</h1>
        {mode === 'up' && <div><label className="mb-1 block text-sm font-medium" htmlFor="n">Full name</label><input id="n" className="input" required value={name} onChange={(e) => setName(e.target.value)} /></div>}
        <div><label className="mb-1 block text-sm font-medium" htmlFor="e">Email</label><input id="e" type="email" className="input" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div><label className="mb-1 block text-sm font-medium" htmlFor="p">Password</label><input id="p" type="password" minLength={8} className="input" required value={pw} onChange={(e) => setPw(e.target.value)} /></div>
        {mode === 'up' && <div><label className="mb-1 block text-sm font-medium" htmlFor="p2">Confirm password</label><input id="p2" type="password" className="input" required value={pw2} onChange={(e) => setPw2(e.target.value)} /></div>}
        {msg && <p role="alert" className={`text-sm ${msg.ok ? 'text-green-700' : 'text-red-700'}`}>{msg.text}</p>}
        <button className="btn w-full" disabled={busy}>{busy ? 'Please wait…' : mode === 'in' ? 'Sign In' : 'Create Account'}</button>
        <div className="flex justify-between text-sm">
          <button type="button" className="font-medium text-brand" onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setMsg(null); }}>
            {mode === 'in' ? 'Create an account' : 'I already have an account'}</button>
          {mode === 'in' && <button type="button" className="text-slate2" onClick={reset}>Forgot password?</button>}
        </div>
      </form>
    </div>
  );
}
