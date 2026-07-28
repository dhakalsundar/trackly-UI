'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowLeft, Pause, Pencil, Play } from 'lucide-react';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query';
import { formatDate, formatMoney, formatRelativeDate } from '@/lib/format';
import type { Subscription } from '@/lib/types';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, Td, Th } from '@/components/ui/table';
import { useToast } from '@/components/ui/toast';
import { ServiceLogo } from '@/components/subscriptions/service-logo';
import { StatusBadge } from '@/components/subscriptions/status-badge';
import { SubscriptionFormModal } from '@/components/subscriptions/subscription-form-modal';

interface PaymentEntry { date: string; amount: number; description: string; status: string }
type DetailResponse = { subscription: Subscription & { paymentHistory: PaymentEntry[] } };

export default function SubscriptionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [editOpen, setEditOpen] = useState(false);

  const { data, isLoading, isError } = useQuery({
    queryKey: queryKeys.subscription(id),
    queryFn: () => api.get<DetailResponse>(`/api/subscriptions/${id}`).then((d) => d.subscription),
  });

  async function toggle() {
    if (!data) return;
    const kind = data.status === 'active' ? 'pause' : 'resume';
    await api.patch(`/api/subscriptions/${id}/${kind}`).catch(() => undefined);
    await queryClient.invalidateQueries();
    toast(`Subscription ${kind}d`, 'success');
  }

  if (isLoading) return <div className="space-y-4"><Skeleton className="h-24" /><Skeleton className="h-64" /></div>;
  if (isError || !data) return <Card><p className="text-sm text-muted">This subscription could not be found. <Link href="/subscriptions" className="text-primary">Back to list</Link></p></Card>;

  const chartData = [...data.priceHistory.map((p) => ({ label: formatDate(p.changedAt).slice(0, 6), amount: Math.round(p.amount / 100) })), { label: 'Now', amount: Math.round(data.amount / 100) }];
  const lifetime = data.paymentHistory.reduce((sum, p) => sum + p.amount, 0);

  return (
    <div className="space-y-6">
      <button onClick={() => router.back()} className="flex items-center gap-1 text-sm text-muted hover:text-text"><ArrowLeft className="h-4 w-4" /> Back</button>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <ServiceLogo name={data.name} size={56} />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-text">{data.name}</h1>
              {data.planName && <Badge tone="neutral">{data.planName}</Badge>}
              <StatusBadge sub={data} />
            </div>
            <p className="mt-1 text-lg font-semibold text-text">{formatMoney(data.amount)} <span className="text-sm font-normal text-muted">/{data.billingCycle}</span></p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setEditOpen(true)}><Pencil className="h-4 w-4" /> Edit</Button>
          <Button variant="outline" onClick={toggle}>{data.status === 'active' ? <><Pause className="h-4 w-4" /> Pause</> : <><Play className="h-4 w-4" /> Resume</>}</Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted">Next renewal</span>
              <Badge tone="warning">{formatRelativeDate(data.nextBillingDate)}</Badge>
            </div>
            <p className="mt-2 text-2xl font-bold text-text">{formatDate(data.nextBillingDate)}</p>
            <p className="mt-1 text-sm text-muted">{formatMoney(data.amount)} will be charged on this date.</p>
          </Card>

          {chartData.length > 1 && (
            <Card>
              <h2 className="mb-4 font-semibold text-text">Cost over time</h2>
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={chartData}>
                  <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} stroke="#64748B" />
                  <YAxis hide />
                  <Tooltip formatter={(v: number) => `Rs ${v.toLocaleString('en-IN')}`} />
                  <Line type="monotone" dataKey="amount" stroke="#4338CA" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </Card>
          )}

          <Card>
            <h2 className="mb-4 font-semibold text-text">Payment history</h2>
            {data.paymentHistory.length > 0 ? (
              <Table className="border-0">
                <thead><tr><Th>Date</Th><Th>Description</Th><Th className="text-right">Amount</Th><Th>Status</Th></tr></thead>
                <tbody>
                  {data.paymentHistory.map((p, i) => (
                    <tr key={i}>
                      <Td>{formatDate(p.date)}</Td>
                      <Td><span className="text-muted">{p.description}</span></Td>
                      <Td className="text-right font-medium">{formatMoney(p.amount)}</Td>
                      <Td><Badge tone="success">Successful</Badge></Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            ) : <p className="text-sm text-muted">No payment history yet.</p>}
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="bg-primary text-white">
            <p className="text-sm text-white/80">Lifetime spend</p>
            <p className="mt-1 text-3xl font-bold">{formatMoney(lifetime)}</p>
            {data.startedAt && <p className="mt-1 text-sm text-white/70">Since {formatDate(data.startedAt)}</p>}
          </Card>
          <Card>
            <h3 className="mb-3 font-semibold text-text">Details</h3>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-muted">Category</dt><dd className="font-medium text-text">{data.category ?? '—'}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Payment method</dt><dd className="font-medium text-text">{data.paymentMethod ?? '—'}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Billing cycle</dt><dd className="font-medium capitalize text-text">{data.billingCycle}</dd></div>
              {data.startedAt && <div className="flex justify-between"><dt className="text-muted">Subscribed on</dt><dd className="font-medium text-text">{formatDate(data.startedAt)}</dd></div>}
            </dl>
          </Card>
          <Card className="bg-primary/5">
            <h3 className="font-semibold text-text">Thinking of cancelling?</h3>
            <p className="mt-2 text-sm text-muted">Cancel directly through the provider before your next renewal date to avoid the charge.</p>
          </Card>
        </div>
      </div>

      <SubscriptionFormModal open={editOpen} onClose={() => setEditOpen(false)} existing={data} />
    </div>
  );
}
