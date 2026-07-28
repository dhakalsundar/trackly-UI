'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MoreVertical, Plus, Search } from 'lucide-react';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query';
import { formatMoney } from '@/lib/format';
import type { Paged, Subscription } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { Table, Td, Th } from '@/components/ui/table';
import { useToast } from '@/components/ui/toast';
import { DueChip } from '@/components/subscriptions/due-chip';
import { ServiceLogo } from '@/components/subscriptions/service-logo';
import { StatusBadge } from '@/components/subscriptions/status-badge';
import { SubscriptionFormModal } from '@/components/subscriptions/subscription-form-modal';

function SubscriptionsInner() {
  const params = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('nextRenewal');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(params.get('new') === '1');
  const [editing, setEditing] = useState<Subscription | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);

  const queryParams = { search, status, sort, page };
  const { data, isLoading } = useQuery({
    queryKey: queryKeys.subscriptions(queryParams),
    queryFn: () => {
      const qs = new URLSearchParams({ page: String(page), sort, ...(search ? { search } : {}), ...(status ? { status } : {}) });
      return api.get<Paged<Subscription>>(`/api/subscriptions?${qs.toString()}`);
    },
  });

  async function action(id: string, kind: 'pause' | 'resume' | 'delete') {
    setMenuId(null);
    try {
      if (kind === 'delete') await api.del(`/api/subscriptions/${id}`);
      else await api.patch(`/api/subscriptions/${id}/${kind}`);
      await queryClient.invalidateQueries({ queryKey: ['subscriptions'] });
      toast(kind === 'delete' ? 'Subscription removed' : `Subscription ${kind}d`, 'success');
    } catch {
      toast('Action failed', 'error');
    }
  }

  function closeModal() {
    setModalOpen(false);
    setEditing(null);
    if (params.get('new')) router.replace('/subscriptions');
  }

  const items = data?.items ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-text">Subscriptions</h1>
          {data?.aggregates && <p className="text-sm text-muted">{data.aggregates.activeCount} active · {formatMoney(data.aggregates.monthlyTotal)} per month</p>}
        </div>
        <Button onClick={() => setModalOpen(true)}><Plus className="h-4 w-4" /> Add subscription</Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search subscriptions..." className="h-10 w-full rounded-card border border-border bg-surface pl-9 pr-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" />
        </div>
        <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="w-40">
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="paused">Paused</option>
          <option value="cancelled">Cancelled</option>
        </Select>
        <Select value={sort} onChange={(e) => setSort(e.target.value)} className="w-44">
          <option value="nextRenewal">Sort: Next renewal</option>
          <option value="amount">Sort: Amount</option>
          <option value="name">Sort: Name</option>
          <option value="created">Sort: Recently added</option>
        </Select>
      </div>

      {isLoading ? (
        <Skeleton className="h-96" />
      ) : items.length === 0 ? (
        <EmptyState title="No subscriptions found" description="Try adjusting your filters, or add your first subscription." action={<Button onClick={() => setModalOpen(true)}>Add subscription</Button>} />
      ) : (
        <Card className="p-0">
          <Table className="border-0">
            <thead>
              <tr><Th>Service</Th><Th>Category</Th><Th className="text-right">Amount</Th><Th>Cycle</Th><Th>Next renewal</Th><Th>Status</Th><Th /></tr>
            </thead>
            <tbody>
              {items.map((s) => (
                <tr key={s.id} className="hover:bg-background/50">
                  <Td>
                    <Link href={`/subscriptions/${s.id}`} className="flex items-center gap-3">
                      <ServiceLogo name={s.name} size={36} />
                      <span className="font-medium text-text">{s.name}</span>
                    </Link>
                  </Td>
                  <Td><span className="text-muted">{s.category ?? '—'}</span></Td>
                  <Td className="text-right font-medium">{formatMoney(s.amount)}</Td>
                  <Td><span className="capitalize text-muted">{s.billingCycle}</span></Td>
                  <Td><DueChip date={s.nextBillingDate} /></Td>
                  <Td><StatusBadge sub={s} /></Td>
                  <Td>
                    <div className="relative">
                      <button onClick={() => setMenuId(menuId === s.id ? null : s.id)} aria-label="Actions" className="rounded p-1 text-muted hover:text-text"><MoreVertical className="h-4 w-4" /></button>
                      {menuId === s.id && (
                        <div className="absolute right-0 z-10 mt-1 w-40 rounded-card border border-border bg-surface py-1 shadow-lg">
                          <button onClick={() => { setEditing(s); setMenuId(null); }} className="block w-full px-3 py-1.5 text-left text-sm hover:bg-background">Edit</button>
                          {s.status === 'active' ? (
                            <button onClick={() => action(s.id, 'pause')} className="block w-full px-3 py-1.5 text-left text-sm hover:bg-background">Pause</button>
                          ) : (
                            <button onClick={() => action(s.id, 'resume')} className="block w-full px-3 py-1.5 text-left text-sm hover:bg-background">Resume</button>
                          )}
                          <button onClick={() => action(s.id, 'delete')} className="block w-full px-3 py-1.5 text-left text-sm text-danger hover:bg-background">Delete</button>
                        </div>
                      )}
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}

      {data && data.page.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
          <span className="text-sm text-muted">Page {data.page.page} of {data.page.totalPages}</span>
          <Button variant="outline" size="sm" disabled={page >= data.page.totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
        </div>
      )}

      <SubscriptionFormModal open={modalOpen || editing !== null} onClose={closeModal} existing={editing} />
    </div>
  );
}

export default function SubscriptionsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <SubscriptionsInner />
    </Suspense>
  );
}
