'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query';
import { formatMoney } from '@/lib/format';
import type { Subscription } from '@/lib/types';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/cn';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function CalendarPage() {
  const [cursor, setCursor] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });

  const { data, isLoading } = useQuery({
    queryKey: queryKeys.upcoming(60),
    queryFn: () => api.get<{ items: Subscription[] }>('/api/subscriptions/upcoming?days=90').then((d) => d.items),
  });

  const byDay = useMemo(() => {
    const map = new Map<string, Subscription[]>();
    for (const s of data ?? []) {
      const key = s.nextBillingDate.slice(0, 10);
      map.set(key, [...(map.get(key) ?? []), s]);
    }
    return map;
  }, [data]);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(firstDay).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  const monthTotal = (data ?? []).filter((s) => { const d = new Date(s.nextBillingDate); return d.getFullYear() === year && d.getMonth() === month; }).reduce((sum, s) => sum + s.amount, 0);

  const todayKey = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => setCursor(new Date(year, month - 1, 1))} aria-label="Previous month"><ChevronLeft className="h-4 w-4" /></Button>
          <h1 className="text-xl font-bold text-text">{cursor.toLocaleString('en-GB', { month: 'long', year: 'numeric' })}</h1>
          <Button variant="outline" size="sm" onClick={() => setCursor(new Date(year, month + 1, 1))} aria-label="Next month"><ChevronRight className="h-4 w-4" /></Button>
          <Button variant="ghost" size="sm" onClick={() => { const d = new Date(); setCursor(new Date(d.getFullYear(), d.getMonth(), 1)); }}>Today</Button>
        </div>
        <div className="rounded-card bg-primary px-4 py-2 text-sm font-medium text-white">This month: {formatMoney(monthTotal)}</div>
      </div>

      {isLoading ? <Skeleton className="h-[520px]" /> : (
        <Card className="p-0">
          <div className="grid grid-cols-7 border-b border-border">
            {WEEKDAYS.map((d) => <div key={d} className="px-2 py-3 text-center text-xs font-semibold uppercase text-muted">{d}</div>)}
          </div>
          <div className="grid grid-cols-7">
            {cells.map((day, i) => {
              const key = day ? `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}` : '';
              const events = day ? byDay.get(key) ?? [] : [];
              return (
                <div key={i} className={cn('min-h-[96px] border-b border-r border-border p-1.5', key === todayKey && 'ring-1 ring-inset ring-primary')}>
                  {day && <span className={cn('text-xs', key === todayKey ? 'font-bold text-primary' : 'text-muted')}>{day}</span>}
                  <div className="mt-1 space-y-1">
                    {events.slice(0, 3).map((e) => (
                      <div key={e.id} className="truncate rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">{e.name} {formatMoney(e.amount)}</div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}
