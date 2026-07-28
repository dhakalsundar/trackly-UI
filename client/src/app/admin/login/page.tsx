'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { api } from '@/lib/api';
import type { User } from '@/lib/types';
import { errorMessage } from '@/lib/error-messages';

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api.post('/api/auth/login', { email, password });
      const me = await api.get<{ user: User }>('/api/auth/me').then((d) => d.user);
      if (me.role === 'admin' || me.role === 'superadmin') router.push('/admin');
      else setError('This account does not have admin access.');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="dark flex min-h-screen items-center justify-center bg-admin-bg p-4">
      <div className="w-full max-w-sm rounded-card border border-admin-border bg-admin-surface p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-admin-accent"><ShieldCheck className="h-6 w-6 text-white" /></span>
          <h1 className="text-xl font-bold text-white">Trackly Admin</h1>
          <p className="text-xs uppercase tracking-wide text-slate-400">Authorised access only</p>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs uppercase tracking-wide text-slate-400">Admin email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin@trackly.app" className="h-10 w-full rounded-card border border-admin-border bg-admin-bg px-3 text-sm text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-admin-accent" />
          </div>
          <div>
            <label className="mb-1 block text-xs uppercase tracking-wide text-slate-400">Security password</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="h-10 w-full rounded-card border border-admin-border bg-admin-bg px-3 text-sm text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-admin-accent" />
          </div>
          {error && <p className="rounded-card bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}
          <button type="submit" disabled={loading} className="h-10 w-full rounded-card bg-admin-accent text-sm font-medium text-white hover:bg-admin-accent/90 disabled:opacity-60">{loading ? 'Signing in…' : 'Sign in to Admin'}</button>
        </form>
        <p className="mt-4 text-center text-xs text-slate-500">All admin activity is logged.</p>
      </div>
    </div>
  );
}
