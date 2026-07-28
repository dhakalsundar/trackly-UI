'use client';

import { useQuery } from '@tanstack/react-query';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

interface AdminStats {
  totalUsers: number;
  activeUsers30d: number;
  totalSubscriptions: number;
  notificationsToday: number;
  deliverySuccessRate: number;
  signupTrend: { month: string; count: number }[];
  mostTrackedServices: { name: string; count: number }[];
}

function Kpi({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <Card className="p-5">
      <p className="text-xs uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-1 text-2xl font-bold text-white">{value}</p>
      {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
    </Card>
  );
}

export default function AdminOverviewPage() {
  const { data, isLoading } = useQuery({ queryKey: queryKeys.adminStats, queryFn: () => api.get<AdminStats>('/api/admin/stats') });

  if (isLoading) return <div className="grid gap-4 md:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)}</div>;

  const maxTracked = Math.max(1, ...(data?.mostTrackedServices ?? []).map((s) => s.count));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Admin Overview</h1>
        <p className="text-sm text-slate-400">Platform metrics for Trackly.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Kpi label="Total users" value={String(data?.totalUsers ?? 0)} />
        <Kpi label="Active (30d)" value={String(data?.activeUsers30d ?? 0)} />
        <Kpi label="Subscriptions" value={String(data?.totalSubscriptions ?? 0)} />
        <Kpi label="Delivery rate" value={`${data?.deliverySuccessRate ?? 0}%`} sub={`${data?.notificationsToday ?? 0} sent today`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="mb-4 font-semibold text-white">User growth</h2>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={data?.signupTrend ?? []}>
              <defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#6366F1" stopOpacity={0.4} /><stop offset="100%" stopColor="#6366F1" stopOpacity={0} /></linearGradient></defs>
              <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={12} stroke="#64748B" />
              <Tooltip contentStyle={{ background: '#111827', border: '1px solid #1F2937', color: '#fff' }} />
              <Area type="monotone" dataKey="count" stroke="#6366F1" strokeWidth={2} fill="url(#ag)" />
            </AreaChart>
          </ResponsiveContainer>
        </Card>

        <Card>
          <h2 className="mb-4 font-semibold text-white">Most tracked</h2>
          <ul className="space-y-3">
            {(data?.mostTrackedServices ?? []).map((s) => (
              <li key={s.name}>
                <div className="flex items-center justify-between text-sm"><span className="text-white">{s.name}</span><span className="text-slate-400">{s.count}</span></div>
                <div className="mt-1 h-2 w-full rounded-full bg-admin-border"><div className="h-2 rounded-full bg-admin-accent" style={{ width: `${(s.count / maxTracked) * 100}%` }} /></div>
              </li>
            ))}
            {data?.mostTrackedServices.length === 0 && <p className="text-sm text-slate-500">No data yet.</p>}
          </ul>
        </Card>
      </div>
    </div>
  );
}
