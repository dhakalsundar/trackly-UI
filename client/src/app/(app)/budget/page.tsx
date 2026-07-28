'use client';

import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query';
import { formatMoney } from '@/lib/format';
import type { BudgetData } from '@/lib/types';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';

function Gauge({ percentage, status }: { percentage: number; status: string }) {
  const clamped = Math.min(100, percentage);
  const color = status === 'over' ? '#DC2626' : status === 'near' ? '#D97706' : '#4338CA';
  const radius = 80;
  const circ = Math.PI * radius;
  const offset = circ - (clamped / 100) * circ;
  return (
    <svg viewBox="0 0 200 110" className="w-full max-w-xs">
      <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="#E2E8F0" strokeWidth={16} strokeLinecap="round" />
      <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke={color} strokeWidth={16} strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={offset} />
    </svg>
  );
}

export default function BudgetPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [limit, setLimit] = useState('');

  const { data, isLoading } = useQuery({ queryKey: queryKeys.budget, queryFn: () => api.get<BudgetData>('/api/budget') });
  useEffect(() => { if (data && data.monthlyLimit > 0) setLimit(String(Math.round(data.monthlyLimit / 100))); }, [data]);

  async function save() {
    await api.put('/api/budget', { monthlyLimit: Number(limit) });
    await queryClient.invalidateQueries({ queryKey: queryKeys.budget });
    toast('Budget updated', 'success');
  }

  if (isLoading) return <div className="grid gap-4 lg:grid-cols-2"><Skeleton className="h-64" /><Skeleton className="h-64" /></div>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-text">Budget</h1>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="flex flex-col items-center">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">Current monthly spend</p>
          <Gauge percentage={data?.percentage ?? 0} status={data?.status ?? 'ok'} />
          <p className="-mt-6 text-3xl font-bold text-text">{formatMoney(data?.used ?? 0)}</p>
          <p className="text-sm text-muted">of {data && data.monthlyLimit > 0 ? formatMoney(data.monthlyLimit) : 'no limit set'}</p>
          {data && data.monthlyLimit > 0 && (
            <p className="mt-3 text-sm"><span className="font-medium text-primary">{formatMoney(Math.max(0, data.remaining))} left</span> <span className="text-muted">· {data.daysLeftInMonth} days remaining</span></p>
          )}
        </Card>

        <Card>
          <h2 className="mb-4 font-semibold text-text">Set your budget</h2>
          <div className="flex items-end gap-3">
            <div className="flex-1"><Input label="Monthly limit" prefix="NPR" type="number" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="6000" /></div>
            <Button onClick={save}>Save</Button>
          </div>
          {data && data.status === 'over' && <p className="mt-3 text-sm text-danger">You&apos;re over budget this month.</p>}
          {data && data.status === 'near' && <p className="mt-3 text-sm text-warning">You&apos;re close to your limit.</p>}
        </Card>
      </div>

      {data && data.categoryBudgets.length > 0 && (
        <Card>
          <h2 className="mb-4 font-semibold text-text">Category budgets</h2>
          <ul className="space-y-4">
            {data.categoryBudgets.map((c) => (
              <li key={c.category}>
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 font-medium text-text">{c.category}
                    {c.status === 'over' && <Badge tone="danger">Over</Badge>}
                    {c.status === 'near' && <Badge tone="warning">Near limit</Badge>}
                  </span>
                  <span className="text-muted">{formatMoney(c.used)} / {formatMoney(c.limit)}</span>
                </div>
                <div className="mt-1 h-2 w-full rounded-full bg-border"><div className="h-2 rounded-full" style={{ width: `${Math.min(100, c.percentage)}%`, backgroundColor: c.status === 'over' ? '#DC2626' : c.status === 'near' ? '#D97706' : '#4338CA' }} /></div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
