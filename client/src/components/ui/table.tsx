'use client';

import { ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/cn';

export function Table({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('overflow-x-auto rounded-card border border-border dark:border-admin-border', className)}>
      <table className="w-full text-left text-sm">{children}</table>
    </div>
  );
}

export function Th({
  children,
  sortable,
  active,
  direction,
  onSort,
  className,
}: {
  children?: React.ReactNode;
  sortable?: boolean;
  active?: boolean;
  direction?: 'asc' | 'desc';
  onSort?: () => void;
  className?: string;
}) {
  return (
    <th className={cn('bg-background px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted dark:bg-admin-bg', className)}>
      {sortable ? (
        <button onClick={onSort} className="inline-flex items-center gap-1 hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          {children}
          {active && (direction === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
        </button>
      ) : (
        children
      )}
    </th>
  );
}

export function Td({ children, className }: { children?: React.ReactNode; className?: string }) {
  return <td className={cn('border-t border-border px-4 py-3 text-text dark:border-admin-border dark:text-white', className)}>{children}</td>;
}
