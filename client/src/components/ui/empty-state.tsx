import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center rounded-card border border-dashed border-border p-12 text-center', className)}>
      {icon && <div className="mb-4 text-primary">{icon}</div>}
      <h3 className="text-base font-semibold text-text dark:text-white">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-5 flex gap-3">{action}</div>}
    </div>
  );
}
