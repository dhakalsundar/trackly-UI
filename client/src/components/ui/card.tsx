import { cn } from '@/lib/cn';

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-card border border-border bg-surface p-6',
        'dark:bg-admin-surface dark:border-admin-border',
        className,
      )}
      {...props}
    />
  );
}
