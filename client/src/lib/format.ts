const DAY_MS = 24 * 60 * 60 * 1000;

/** Integer paisa → `"Rs 4,850"`. */
export function formatMoney(paisa: number): string {
  const rupees = Math.round(paisa / 100);
  return `Rs ${rupees.toLocaleString('en-IN')}`;
}

/** Integer paisa → `"Rs 4,850.00"` (two decimals). */
export function formatMoneyPrecise(paisa: number): string {
  return `Rs ${(paisa / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatCycle(cycle: string): string {
  switch (cycle) {
    case 'monthly':
      return '/month';
    case 'quarterly':
      return '/quarter';
    case 'yearly':
      return '/year';
    default:
      return '';
  }
}

/** `"22 July 2026"`. */
export function formatDate(input: string | Date): string {
  const date = typeof input === 'string' ? new Date(input) : input;
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(
    date,
  );
}

/** `"22 Jul"`. */
export function formatShortDate(input: string | Date): string {
  const date = typeof input === 'string' ? new Date(input) : input;
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(date);
}

/** Calm relative phrasing: `"today"`, `"in 1 day"`, `"in 3 days"`, `"3 days ago"`. */
export function formatRelativeDate(input: string | Date): string {
  const date = typeof input === 'string' ? new Date(input) : input;
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const target = new Date(date);
  target.setHours(0, 0, 0, 0);
  const days = Math.round((target.getTime() - startOfToday.getTime()) / DAY_MS);

  if (days === 0) return 'today';
  if (days === 1) return 'in 1 day';
  if (days > 1) return `in ${days} days`;
  if (days === -1) return 'yesterday';
  return `${Math.abs(days)} days ago`;
}
