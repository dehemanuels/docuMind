import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/AuthProvider';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Library from './pages/Library';
import Assistant from './pages/Assistant';
import AiSettings from './pages/AiSettings';

function Gate() {
  const { session, loading } = useAuth();
  if (loading) return <p className="p-8 text-slate2">Loading…</p>;
  if (!session) return <Login />;
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="documents" element={<Library />} />
        <Route path="assistant" element={<Assistant />} />
        <Route path="*" element={<Navigate to="/" replace />} />
        <Route path="ai-settings" element={<AiSettings />} />
      </Route>
    </Routes>
  );
}
export default function App() { return <AuthProvider><BrowserRouter basename={import.meta.env.BASE_URL}><Gate /></BrowserRouter></AuthProvider>; }
