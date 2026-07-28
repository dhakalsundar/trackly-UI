'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { CalendarClock, Layers, TrendingUp, Wallet, X } from 'lucide-react';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query';
import { formatMoney, formatShortDate } from '@/lib/format';
import type { AnalyticsSummary, BudgetData, CategoryDatum, Insight, Subscription, TrendData } from '@/lib/types';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { Button } from '@/components/ui/button';
import { DueChip } from '@/components/subscriptions/due-chip';
import { ServiceLogo } from '@/components/subscriptions/service-logo';

function StatCard({ label, value, hero, sub }: { label: string; value: string; hero?: boolean; sub?: string }) {
  return (
    <Card className="p-5">
      <p className="text-sm text-muted">{label}</p>
      <p className={hero ? 'mt-1 text-4xl font-bold text-text' : 'mt-1 text-2xl font-semibold text-text'}>{value}</p>
      {sub && <p className="mt-1 text-xs text-muted">{sub}</p>}
    </Card>
  );
}

export default function DashboardPage() {
  const [dismissed, setDismissed] = useState(false);

  const summary = useQuery({ queryKey: queryKeys.analyticsSummary, queryFn: () => api.get<AnalyticsSummary>('/api/analytics/summary') });
  const upcoming = useQuery({ queryKey: queryKeys.upcoming(30), queryFn: () => api.get<{ items: (Subscription & { daysUntil: number })[] }>('/api/subscriptions/upcoming?days=30').then((d) => d.items) });
  const byCategory = useQuery({ queryKey: queryKeys.analyticsByCategory, queryFn: () => api.get<{ items: CategoryDatum[] }>('/api/analytics/by-category').then((d) => d.items) });
  const trend = useQuery({ queryKey: queryKeys.analyticsTrend(6), queryFn: () => api.get<TrendData>('/api/analytics/trend?months=6') });
  const budget = useQuery({ queryKey: queryKeys.budget, queryFn: () => api.get<BudgetData>('/api/budget') });
  const insights = useQuery({ queryKey: queryKeys.analyticsInsights, queryFn: () => api.get<{ items: Insight[] }>('/api/analytics/insights').then((d) => d.items) });

  const isLoading = summary.isLoading || byCategory.isLoading;
  const noSubs = summary.data?.activeCount === 0;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}</div>
        <div className="grid gap-4 lg:grid-cols-3"><Skeleton className="h-72 lg:col-span-2" /><Skeleton className="h-72" /></div>
      </div>
    );
  }

  if (noSubs) {
    return (
      <EmptyState
        icon={<Layers className="h-10 w-10" />}
        title="No subscriptions yet"
        description="Start your financial clarity journey by adding your first recurring expense."
        action={<Link href="/subscriptions?new=1"><Button>Add subscription</Button></Link>}
      />
    );
  }

  const firstInsight = insights.data?.[0];
  const trendData = trend.data?.months.map((m) => ({ month: m.month.slice(5), total: Math.round(m.total / 100) })) ?? [];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-4">
        <StatCard label="This month" hero value={formatMoney(summary.data?.totalThisMonth ?? 0)} sub={summary.data ? `${summary.data.deltas.month >= 0 ? '+' : ''}${summary.data.deltas.month}% vs last month` : ''} />
        <StatCard label="This year" value={formatMoney(summary.data?.totalThisYear ?? 0)} />
        <StatCard label="Active" value={String(summary.data?.activeCount ?? 0)} sub="subscriptions" />
        <StatCard label="Next charge" value={summary.data?.nextCharge ? formatMoney(summary.data.nextCharge.amount) : '—'} sub={summary.data?.nextCharge ? `${summary.data.nextCharge.name} · ${formatShortDate(summary.data.nextCharge.date)}` : ''} />
      </div>

      {firstInsight && !dismissed && (
        <Card className="flex items-start justify-between gap-4 bg-primary/5">
          <div className="flex items-start gap-3">
            <TrendingUp className="mt-0.5 h-5 w-5 text-primary" />
            <p className="text-sm text-text">{firstInsight.message}</p>
          </div>
          <button onClick={() => setDismissed(true)} aria-label="Dismiss" className="text-muted hover:text-text"><X className="h-4 w-4" /></button>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="mb-4 flex items-center gap-2"><CalendarClock className="h-5 w-5 text-primary" /><h2 className="font-semibold text-text">Upcoming renewals</h2></div>
          {upcoming.data && upcoming.data.length > 0 ? (
            <ul className="divide-y divide-border">
              {upcoming.data.slice(0, 6).map((s) => (
                <li key={s.id} className="flex items-center gap-3 py-3">
                  <ServiceLogo name={s.name} size={36} />
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-text">{s.name}</p><p className="text-xs text-muted">{s.category}</p></div>
                  <span className="text-sm font-medium text-text">{formatMoney(s.amount)}</span>
                  <DueChip date={s.nextBillingDate} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-8 text-center text-sm text-muted">No upcoming renewals in the next 30 days.</p>
          )}
        </Card>

        <Card>
          <h2 className="mb-4 font-semibold text-text">Spending by category</h2>
          {byCategory.data && byCategory.data.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={160}>
                <PieChart>
                  <Pie data={byCategory.data} dataKey="total" nameKey="category" innerRadius={45} outerRadius={70} paddingAngle={2}>
                    {byCategory.data.map((c) => <Cell key={c.category} fill={c.color} />)}
                  </Pie>
                  <Tooltip formatter={(v: number) => formatMoney(v)} />
                </PieChart>
              </ResponsiveContainer>
              <ul className="mt-3 space-y-1.5">
                {byCategory.data.slice(0, 4).map((c) => (
                  <li key={c.category} className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2 text-muted"><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.color }} />{c.category}</span>
                    <span className="font-medium text-text">{formatMoney(c.total)}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="py-8 text-center text-sm text-muted">No data yet.</p>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="mb-4 font-semibold text-text">Monthly spend trend</h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={trendData}>
              <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={12} stroke="#64748B" />
              <Tooltip formatter={(v: number) => `Rs ${v.toLocaleString('en-IN')}`} cursor={{ fill: '#F1F5F9' }} />
              <Bar dataKey="total" fill="#4338CA" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card>
          <div className="mb-4 flex items-center gap-2"><Wallet className="h-5 w-5 text-primary" /><h2 className="font-semibold text-text">Budget</h2></div>
          {budget.data && budget.data.monthlyLimit > 0 ? (
            <div>
              <div className="flex items-baseline justify-between">
                <span className="text-2xl font-bold text-text">{formatMoney(budget.data.used)}</span>
                <span className="text-sm text-muted">of {formatMoney(budget.data.monthlyLimit)}</span>
              </div>
              <div className="mt-3 h-2.5 w-full rounded-full bg-border">
                <div className="h-2.5 rounded-full" style={{ width: `${Math.min(100, budget.data.percentage)}%`, backgroundColor: budget.data.status === 'over' ? '#DC2626' : budget.data.status === 'near' ? '#D97706' : '#4338CA' }} />
              </div>
              <p className="mt-2 text-xs text-muted">{formatMoney(Math.max(0, budget.data.remaining))} left · {budget.data.daysLeftInMonth} days remaining</p>
            </div>
          ) : (
            <Link href="/budget" className="text-sm text-primary hover:underline">Set a monthly budget →</Link>
          )}
        </Card>
      </div>
    </div>
  );
}
