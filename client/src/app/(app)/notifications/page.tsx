'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Check } from 'lucide-react';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query';
import { formatRelativeDate } from '@/lib/format';
import type { NotificationGroups, NotificationItem } from '@/lib/types';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { cn } from '@/lib/cn';

const FILTERS = [
  { value: '', label: 'All' },
  { value: 'renewal', label: 'Renewals' },
  { value: 'budget', label: 'Budget' },
  { value: 'priceIncrease', label: 'Price changes' },
];

function Row({ n, onRead }: { n: NotificationItem; onRead: (id: string) => void }) {
  const unread = n.status !== 'read';
  return (
    <li className="flex items-start gap-3 py-3">
      <span className={cn('mt-1 h-2 w-2 shrink-0 rounded-full', unread ? 'bg-primary' : 'bg-transparent')} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-medium text-text">{n.title}</p>
          <span className="shrink-0 text-xs text-muted">{formatRelativeDate(n.createdAt)}</span>
        </div>
        <p className="mt-0.5 text-sm text-muted">{n.body}</p>
      </div>
      {unread && <button onClick={() => onRead(n.id)} aria-label="Mark read" className="rounded p-1 text-muted hover:text-primary"><Check className="h-4 w-4" /></button>}
    </li>
  );
}

export default function NotificationsPage() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: queryKeys.notifications({ filter }),
    queryFn: () => api.get<NotificationGroups>(`/api/notifications${filter ? `?type=${filter}` : ''}`),
  });

  async function markRead(id: string) {
    await api.patch(`/api/notifications/${id}/read`).catch(() => undefined);
    await queryClient.invalidateQueries({ queryKey: ['notifications'] });
  }
  async function readAll() {
    await api.post('/api/notifications/read-all').catch(() => undefined);
    await queryClient.invalidateQueries({ queryKey: ['notifications'] });
  }

  const groups = data?.groups;
  const empty = groups && groups.today.length + groups.week.length + groups.earlier.length === 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text">Notifications</h1>
          {data && <p className="text-sm text-muted">{data.unreadCount} unread</p>}
        </div>
        <Button variant="ghost" onClick={readAll}>Mark all as read</Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => <Chip key={f.value} selected={filter === f.value} onClick={() => setFilter(f.value)}>{f.label}</Chip>)}
      </div>

      {isLoading ? <Skeleton className="h-72" /> : empty ? (
        <EmptyState icon={<Bell className="h-10 w-10" />} title="No notifications" description="You're all caught up." />
      ) : (
        <div className="space-y-4">
          {(['today', 'week', 'earlier'] as const).map((key) => {
            const list = groups?.[key] ?? [];
            if (list.length === 0) return null;
            const label = key === 'today' ? 'Today' : key === 'week' ? 'This week' : 'Earlier';
            return (
              <Card key={key}>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
                <ul className="divide-y divide-border">{list.map((n) => <Row key={n.id} n={n} onRead={markRead} />)}</ul>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
