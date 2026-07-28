'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, Td, Th } from '@/components/ui/table';
import { cn } from '@/lib/cn';

interface Reports {
  cohorts: { cohort: string; size: number; activeLast30d: number; retention: number }[];
  categoryDistribution: { category: string; count: number }[];
  averages: { subscriptionsPerUser: number };
}

export default function AdminReportsPage() {
  const { data, isLoading } = useQuery({ queryKey: queryKeys.adminReports, queryFn: () => api.get<Reports>('/api/admin/reports') });
  if (isLoading) return <Skeleton className="h-96" />;

  const totalCat = Math.max(1, (data?.categoryDistribution ?? []).reduce((s, c) => s + c.count, 0));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white">Analytics &amp; Reports</h1>

      <div className="grid gap-4 md:grid-cols-3">
        <Card><p className="text-xs uppercase tracking-wide text-slate-400">Avg subs / user</p><p className="mt-1 text-2xl font-bold text-white">{data?.averages.subscriptionsPerUser ?? 0}</p></Card>
        <Card><p className="text-xs uppercase tracking-wide text-slate-400">Cohorts tracked</p><p className="mt-1 text-2xl font-bold text-white">{data?.cohorts.length ?? 0}</p></Card>
        <Card><p className="text-xs uppercase tracking-wide text-slate-400">Categories</p><p className="mt-1 text-2xl font-bold text-white">{data?.categoryDistribution.length ?? 0}</p></Card>
      </div>

      <Card>
        <h2 className="mb-4 font-semibold text-white">Cohort retention</h2>
        <Table className="border-0">
          <thead><tr><Th>Cohort</Th><Th className="text-right">Size</Th><Th className="text-right">Active (30d)</Th><Th className="text-right">Retention</Th></tr></thead>
          <tbody>
            {(data?.cohorts ?? []).map((c) => (
              <tr key={c.cohort}>
                <Td className="font-medium">{c.cohort}</Td>
                <Td className="text-right text-slate-300">{c.size}</Td>
                <Td className="text-right text-slate-300">{c.activeLast30d}</Td>
                <Td className="text-right"><span className={cn('rounded px-2 py-0.5 text-xs font-medium', c.retention >= 60 ? 'bg-success/20 text-success' : c.retention >= 30 ? 'bg-warning/20 text-warning' : 'bg-admin-border text-slate-300')}>{c.retention}%</span></Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>

      <Card>
        <h2 className="mb-4 font-semibold text-white">Category distribution</h2>
        <ul className="space-y-3">
          {(data?.categoryDistribution ?? []).map((c) => (
            <li key={c.category}>
              <div className="flex items-center justify-between text-sm"><span className="text-white">{c.category}</span><span className="text-slate-400">{Math.round((c.count / totalCat) * 100)}%</span></div>
              <div className="mt-1 h-2 w-full rounded-full bg-admin-border"><div className="h-2 rounded-full bg-admin-accent" style={{ width: `${(c.count / totalCat) * 100}%` }} /></div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
