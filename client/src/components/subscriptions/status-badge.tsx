import { Badge } from '@/components/ui/badge';
import type { Subscription } from '@/lib/types';

export function StatusBadge({ sub }: { sub: Pick<Subscription, 'status' | 'isTrial'> }) {
  if (sub.status === 'active' && sub.isTrial) return <Badge tone="warning">Trial ends soon</Badge>;
  if (sub.status === 'active') return <Badge tone="success">Active</Badge>;
  if (sub.status === 'paused') return <Badge tone="neutral">Paused</Badge>;
  return <Badge tone="neutral">Cancelled</Badge>;
}
