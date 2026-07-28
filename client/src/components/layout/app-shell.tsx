'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LogOut, Plus } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useMe } from '@/hooks/use-me';
import { UserAvatar } from './user-avatar';
import { SidebarNav } from './sidebar-nav';
import { MobileTabBar } from './mobile-tab-bar';
import { TopBar } from './top-bar';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { data: user } = useMe();
  const router = useRouter();
  const queryClient = useQueryClient();

  async function logout() {
    await api.post('/api/auth/logout').catch(() => undefined);
    queryClient.clear();
    router.push('/login');
  }

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-border bg-surface p-4 md:flex">
        <div className="px-2 py-3">
          <span className="text-xl font-bold text-primary">Trackly</span>
          <p className="text-xs text-muted">Subscription Tracker</p>
        </div>
        <div className="mt-4 flex-1">
          <SidebarNav />
        </div>
        <Link
          href="/subscriptions?new=1"
          className="mb-4 flex items-center justify-center gap-2 rounded-card bg-primary px-4 py-2.5 text-sm font-medium text-white hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          <Plus className="h-4 w-4" /> Add Subscription
        </Link>
        <div className="flex items-center gap-3 border-t border-border pt-4">
          <UserAvatar name={user?.name} avatarUrl={user?.avatarUrl} size={36} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-text">{user?.name ?? '—'}</p>
            <p className="truncate text-xs text-muted">{user?.email ?? ''}</p>
          </div>
          <button onClick={logout} aria-label="Log out" className="rounded p-1.5 text-muted hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </aside>

      <div className="flex min-h-screen flex-1 flex-col md:pl-60">
        <TopBar />
        <main className="flex-1 px-4 pb-24 pt-6 md:px-8 md:pb-10">{children}</main>
        <MobileTabBar />
      </div>
    </div>
  );
}
