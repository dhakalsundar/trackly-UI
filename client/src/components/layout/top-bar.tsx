'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, ChevronDown, LogOut, Moon, Settings, Sun, User } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { formatRelativeDate } from '@/lib/format';
import { queryKeys } from '@/lib/query';
import type { NotificationGroups, NotificationItem } from '@/lib/types';
import { notificationStyle } from '@/components/notifications/notification-style';
import { useTheme } from '@/components/theme-provider';
import { useMe } from '@/hooks/use-me';
import { UserAvatar } from './user-avatar';

export function TopBar({ title }: { title?: string }) {
  const { theme, toggle } = useTheme();
  const { data: user } = useMe();
  const queryClient = useQueryClient();
  const router = useRouter();
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const bellRef = useRef<HTMLDivElement | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);

  const notificationsQuery = useQuery({
    queryKey: queryKeys.notifications(),
    queryFn: () => api.get<NotificationGroups>('/api/notifications'),
    enabled: notificationsOpen,
  });

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      const target = event.target as Node;
      if (bellRef.current && !bellRef.current.contains(target)) setNotificationsOpen(false);
      if (profileRef.current && !profileRef.current.contains(target)) setProfileOpen(false);
    }
    function onEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setNotificationsOpen(false);
        setProfileOpen(false);
      }
    }
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onEscape);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onEscape);
    };
  }, []);

  async function markRead(id: string) {
    await api.patch(`/api/notifications/${id}/read`).catch(() => undefined);
    await queryClient.invalidateQueries({ queryKey: queryKeys.notifications() });
  }

  async function logout() {
    await api.post('/api/auth/logout').catch(() => undefined);
    queryClient.clear();
    router.push('/login');
  }

  const notifications = notificationsQuery.data
    ? [...notificationsQuery.data.groups.today, ...notificationsQuery.data.groups.week, ...notificationsQuery.data.groups.earlier].slice(0, 4)
    : [];
  const unreadCount = notificationsQuery.data?.unreadCount ?? 0;

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-background/80 px-4 backdrop-blur md:px-8">
      <h1 className="text-lg font-semibold text-text">{title}</h1>
      <div className="flex items-center gap-2">
        <button onClick={toggle} aria-label="Toggle theme" className="rounded-card p-2 text-muted hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
        <div ref={bellRef} className="relative">
          <button
            type="button"
            aria-label="Notifications"
            aria-expanded={notificationsOpen}
            onClick={() => {
              setProfileOpen(false);
              setNotificationsOpen((current) => !current);
            }}
            className="relative rounded-card p-2 text-muted hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 min-w-4 rounded-full bg-primary px-1 text-[10px] font-semibold leading-4 text-white">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>
          <div
            className={cn(
              'absolute right-0 top-full mt-3 w-[min(24rem,calc(100vw-2rem))] rounded-card border border-border bg-surface shadow-xl transition-all duration-150 dark:bg-admin-surface dark:border-admin-border',
              notificationsOpen ? 'translate-y-0 scale-100 opacity-100' : 'pointer-events-none -translate-y-2 scale-95 opacity-0',
            )}
          >
            <div className="flex items-center justify-between border-b border-border px-4 py-3 dark:border-admin-border">
              <div>
                <p className="text-sm font-semibold text-text dark:text-white">Notifications</p>
                <p className="text-xs text-muted dark:text-slate-400">Latest updates from your account</p>
              </div>
              <span className="text-xs text-muted">{unreadCount} unread</span>
            </div>
            <div className="max-h-[24rem] overflow-auto p-2">
              {notificationsQuery.isLoading ? (
                <p className="px-2 py-6 text-center text-sm text-muted">Loading notifications…</p>
              ) : notifications.length === 0 ? (
                <p className="px-2 py-6 text-center text-sm text-muted">You&apos;re all caught up.</p>
              ) : (
                <div className="space-y-1">
                  {notifications.map((notification) => {
                    const unread = notification.status !== 'read';
                    const style = notificationStyle(notification.type);
                    const Icon = style.icon;
                    return (
                      <button
                        key={notification.id}
                        type="button"
                        onClick={async () => {
                          if (unread) await markRead(notification.id);
                          setNotificationsOpen(false);
                        }}
                        className={cn(
                          'flex w-full items-start gap-3 rounded-xl px-3 py-3 text-left transition-colors',
                          unread ? 'bg-primary/5 hover:bg-primary/10' : 'hover:bg-background dark:hover:bg-white/5',
                        )}
                      >
                        <span className={cn('mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border', style.tone)}>
                          <Icon className="h-4.5 w-4.5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-3">
                            <p className="truncate text-sm font-medium text-text dark:text-white">{notification.title}</p>
                            <span className="shrink-0 text-xs text-muted">{formatRelativeDate(notification.createdAt)}</span>
                          </div>
                          <p className="mt-0.5 line-clamp-2 text-sm text-muted dark:text-slate-300">{notification.body}</p>
                        </div>
                        {unread && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-primary" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="border-t border-border p-2 dark:border-admin-border">
              <Link href="/notifications" onClick={() => setNotificationsOpen(false)} className="block rounded-xl px-3 py-2 text-center text-sm font-medium text-primary hover:bg-primary/5">
                View All Notifications
              </Link>
            </div>
          </div>
        </div>
        <span className="hidden text-sm text-muted sm:inline">NPR</span>
        <div ref={profileRef} className="relative">
          <button
            type="button"
            aria-label="Open profile menu"
            aria-expanded={profileOpen}
            onClick={() => {
              setNotificationsOpen(false);
              setProfileOpen((current) => !current);
            }}
            className="flex items-center gap-2 rounded-card p-1.5 hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <UserAvatar name={user?.name} avatarUrl={user?.avatarUrl} size={34} />
            <ChevronDown className="h-4 w-4 text-muted" />
          </button>
          <div
            className={cn(
              'absolute right-0 top-full mt-3 w-[min(19rem,calc(100vw-2rem))] rounded-card border border-border bg-surface shadow-xl transition-all duration-150 dark:bg-admin-surface dark:border-admin-border',
              profileOpen ? 'translate-y-0 scale-100 opacity-100' : 'pointer-events-none -translate-y-2 scale-95 opacity-0',
            )}
          >
            <div className="flex items-center gap-3 border-b border-border p-4 dark:border-admin-border">
              <UserAvatar name={user?.name} avatarUrl={user?.avatarUrl} size={44} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-text dark:text-white">{user?.name ?? 'Account'}</p>
                <p className="truncate text-xs text-muted dark:text-slate-400">{user?.email ?? ''}</p>
              </div>
            </div>
            <div className="p-2">
              <Link href="/profile" onClick={() => setProfileOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-text hover:bg-background dark:text-white dark:hover:bg-white/5">
                <User className="h-4 w-4 text-muted" /> Profile
              </Link>
              <Link href="/settings" onClick={() => setProfileOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-text hover:bg-background dark:text-white dark:hover:bg-white/5">
                <Settings className="h-4 w-4 text-muted" /> Settings
              </Link>
              <button type="button" onClick={logout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-text hover:bg-background dark:text-white dark:hover:bg-white/5">
                <LogOut className="h-4 w-4 text-muted" /> Logout
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
