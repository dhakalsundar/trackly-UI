'use client';

import { X } from 'lucide-react';
import { cn } from '@/lib/cn';

interface ChipProps {
  children: React.ReactNode;
  selected?: boolean;
  onClick?: () => void;
  onRemove?: () => void;
  className?: string;
}

export function Chip({ children, selected, onClick, onRemove, className }: ChipProps) {
  const interactive = Boolean(onClick);
  return (
    <span
      {...(interactive ? { role: 'button', tabIndex: 0, onClick, onKeyDown: (e: React.KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && onClick?.() } : {})}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm transition-colors',
        interactive && 'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
        selected
          ? 'border-primary bg-primary/10 text-primary'
          : 'border-border bg-surface text-muted hover:text-text dark:bg-admin-surface dark:border-admin-border',
        className,
      )}
    >
      {children}
      {onRemove && (
        <button type="button" aria-label="Remove" onClick={(e) => { e.stopPropagation(); onRemove(); }} className="hover:text-danger">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </span>
  );
}
