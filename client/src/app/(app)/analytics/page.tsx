'use client';

import { useQuery } from '@tanstack/react-query';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { Lightbulb, TrendingUp } from 'lucide-react';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query';
import { formatMoney } from '@/lib/format';
import type { AnalyticsSummary, CategoryDatum, Insight, TopSub, TrendData } from '@/lib/types';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, Td, Th } from '@/components/ui/table';

function Kpi({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return <Card className="p-5"><p className="text-sm text-muted">{label}</p><p className="mt-1 text-2xl font-semibold text-text">{value}</p>{sub && <p className="mt-1 text-xs text-muted">{sub}</p>}</Card>;
}

export default function AnalyticsPage() {
  const summary = useQuery({ queryKey: queryKeys.analyticsSummary, queryFn: () => api.get<AnalyticsSummary>('/api/analytics/summary') });
  const byCategory = useQuery({ queryKey: queryKeys.analyticsByCategory, queryFn: () => api.get<{ items: CategoryDatum[] }>('/api/analytics/by-category').then((d) => d.items) });
  const trend = useQuery({ queryKey: queryKeys.analyticsTrend(12), queryFn: () => api.get<TrendData>('/api/analytics/trend?months=12') });
  const top = useQuery({ queryKey: queryKeys.analyticsTop(5), queryFn: () => api.get<{ items: TopSub[] }>('/api/analytics/top?limit=5').then((d) => d.items) });
  const insights = useQuery({ queryKey: queryKeys.analyticsInsights, queryFn: () => api.get<{ items: Insight[] }>('/api/analytics/insights').then((d) => d.items) });

  if (summary.isLoading) return <div className="grid gap-4 md:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)}</div>;

  const trendData = trend.data?.months.map((m) => ({ month: m.month.slice(5), total: Math.round(m.total / 100) })) ?? [];
  const maxCat = Math.max(1, ...(byCategory.data ?? []).map((c) => c.total));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-text">Analytics</h1>

      <div className="grid gap-4 md:grid-cols-4">
        <Kpi label="This month" value={formatMoney(summary.data?.totalThisMonth ?? 0)} sub={`${summary.data?.deltas.month ?? 0}% vs last month`} />
        <Kpi label="This year" value={formatMoney(summary.data?.totalThisYear ?? 0)} />
        <Kpi label="Active" value={String(summary.data?.activeCount ?? 0)} sub="subscriptions" />
        <Kpi label="Top category" value={byCategory.data?.[0]?.category ?? '—'} sub={byCategory.data?.[0] ? `${byCategory.data[0].percentage}% of spend` : ''} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="mb-4 font-semibold text-text">Spending trend</h2>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={trendData}>
              <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#4338CA" stopOpacity={0.3} /><stop offset="100%" stopColor="#4338CA" stopOpacity={0} /></linearGradient></defs>
              <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={12} stroke="#64748B" />
              <Tooltip formatter={(v: number) => `Rs ${v.toLocaleString('en-IN')}`} />
              <Area type="monotone" dataKey="total" stroke="#4338CA" strokeWidth={2} fill="url(#g)" />
            </AreaChart>
          </ResponsiveContainer>
        </Card>

        <Card>
          <div className="mb-4 flex items-center gap-2"><Lightbulb className="h-5 w-5 text-primary" /><h2 className="font-semibold text-text">Insights</h2></div>
          <ul className="space-y-3">
            {(insights.data ?? []).slice(0, 5).map((ins, i) => (
              <li key={i} className="rounded-card bg-primary/5 p-3 text-sm text-text">{ins.message}</li>
            ))}
            {insights.data?.length === 0 && <p className="text-sm text-muted">No insights right now — you&apos;re all set.</p>}
          </ul>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-4 font-semibold text-text">Spending by category</h2>
          <ul className="space-y-3">
            {(byCategory.data ?? []).map((c) => (
              <li key={c.category}>
                <div className="flex items-center justify-between text-sm"><span className="font-medium text-text">{c.category}</span><span className="text-muted">{formatMoney(c.total)}</span></div>
                <div className="mt-1 h-2 w-full rounded-full bg-border"><div className="h-2 rounded-full" style={{ width: `${(c.total / maxCat) * 100}%`, backgroundColor: c.color }} /></div>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <div className="mb-4 flex items-center gap-2"><TrendingUp className="h-5 w-5 text-primary" /><h2 className="font-semibold text-text">Top subscriptions</h2></div>
          <Table className="border-0">
            <thead><tr><Th>Service</Th><Th className="text-right">Monthly</Th><Th className="text-right">Share</Th></tr></thead>
            <tbody>
              {(top.data ?? []).map((t) => (
                <tr key={t.subscriptionId}><Td className="font-medium">{t.name}</Td><Td className="text-right">{formatMoney(t.monthly)}</Td><Td className="text-right text-muted">{t.share}%</Td></tr>
              ))}
            </tbody>
          </Table>
        </Card>
      </div>
    </div>
  );
}
