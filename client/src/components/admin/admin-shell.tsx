'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { BarChart3, Bell, FileText, LayoutDashboard, LogOut, Package, Settings, Users } from 'lucide-react';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';

const NAV = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard },
  { href: '/admin/users', label: 'Users', icon: Users },
  { href: '/admin/services', label: 'Services', icon: Package },
  { href: '/admin/notifications', label: 'Notifications', icon: Bell },
  { href: '/admin/reports', label: 'Reports', icon: BarChart3 },
  { href: '/admin/audit-logs', label: 'Audit logs', icon: FileText },
  { href: '/admin/settings', label: 'Settings', icon: Settings },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();

  async function logout() {
    await api.post('/api/auth/logout').catch(() => undefined);
    queryClient.clear();
    router.push('/admin/login');
  }

  return (
    <div className="dark flex min-h-screen bg-admin-bg text-white">
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-admin-border bg-admin-surface p-4 md:flex">
        <div className="px-2 py-3">
          <span className="text-xl font-bold text-admin-accent">Trackly</span>
          <p className="text-xs uppercase tracking-wide text-slate-400">Admin Console</p>
        </div>
        <nav className="mt-4 flex flex-1 flex-col gap-1">
          {NAV.map((item) => {
            const active = pathname === item.href || (item.href !== '/admin' && pathname.startsWith(item.href));
            const Icon = item.icon;
            return (
              <Link key={item.href} href={item.href} className={cn('flex items-center gap-3 rounded-card px-3 py-2 text-sm font-medium', active ? 'bg-admin-accent/15 text-admin-accent' : 'text-slate-400 hover:text-white')}>
                <Icon className="h-5 w-5" /> {item.label}
              </Link>
            );
          })}
        </nav>
        <button onClick={logout} className="flex items-center gap-2 border-t border-admin-border pt-4 text-sm text-slate-400 hover:text-danger"><LogOut className="h-4 w-4" /> Sign out</button>
      </aside>
      <main className="flex-1 p-6 md:pl-[276px] md:pr-8">{children}</main>
    </div>
  );
}
