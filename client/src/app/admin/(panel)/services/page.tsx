'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query';
import { formatMoney } from '@/lib/format';
import type { ServiceCatalogItem } from '@/lib/types';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { ServiceLogo } from '@/components/subscriptions/service-logo';
import { errorMessage } from '@/lib/error-messages';

export default function AdminServicesPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', slug: '', category: 'Streaming', defaultPrice: '' });
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading } = useQuery({ queryKey: queryKeys.adminServices, queryFn: () => api.get<{ services: ServiceCatalogItem[] }>('/api/admin/services').then((d) => d.services) });

  async function create() {
    setError(null);
    try {
      await api.post('/api/admin/services', { name: form.name, slug: form.slug, category: form.category, defaultPrice: Number(form.defaultPrice) || 0 });
      await queryClient.invalidateQueries({ queryKey: queryKeys.adminServices });
      toast('Service added', 'success');
      setOpen(false); setForm({ name: '', slug: '', category: 'Streaming', defaultPrice: '' });
    } catch (err) { setError(errorMessage(err)); }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Service Catalog</h1>
        <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Add service</Button>
      </div>

      {isLoading ? <Skeleton className="h-64" /> : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {(data ?? []).map((s) => (
            <Card key={s.id}>
              <ServiceLogo name={s.name} size={40} />
              <p className="mt-3 font-medium text-white">{s.name}</p>
              <p className="text-xs uppercase tracking-wide text-slate-400">{s.category}</p>
              <p className="mt-2 text-lg font-bold text-white">{formatMoney(s.defaultPrice)}<span className="text-xs font-normal text-slate-400">/mo</span></p>
            </Card>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Add service" className="dark bg-admin-surface">
        <div className="grid grid-cols-2 gap-3">
          <Input label="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value, slug: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') })} />
          <Input label="Slug" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} />
          <Input label="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
          <Input label="Default price" prefix="NPR" type="number" value={form.defaultPrice} onChange={(e) => setForm({ ...form, defaultPrice: e.target.value })} />
        </div>
        {error && <p className="mt-3 text-sm text-danger">{error}</p>}
        <div className="mt-5 flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={create} disabled={!form.name || !form.slug}>Add service</Button>
        </div>
      </Modal>
    </div>
  );
}
