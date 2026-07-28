import { formatRelativeDate } from '@/lib/format';
import { cn } from '@/lib/cn';

/** Amber when within 7 days, grey beyond. Calm, never red. */
export function DueChip({ date }: { date: string }) {
  const days = Math.round((new Date(date).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86_400_000);
  const soon = days <= 7;
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
        soon ? 'bg-warning/10 text-warning' : 'bg-muted/10 text-muted',
      )}
    >
      {formatRelativeDate(date)}
    </span>
  );
}
