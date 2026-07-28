import type { UserQuietHours } from '../models/user.model';

/** Local calendar date of an instant in a timezone, as `YYYY-MM-DD`. */
export function localDateKey(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/** Local wall-clock time of an instant in a timezone, as minutes since midnight. */
export function localMinutes(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  return hour * 60 + minute;
}

/** Whole calendar days from `fromKey` to `toKey` (both `YYYY-MM-DD`). */
export function daysBetweenKeys(fromKey: string, toKey: string): number {
  const from = Date.parse(`${fromKey}T00:00:00Z`);
  const to = Date.parse(`${toKey}T00:00:00Z`);
  return Math.round((to - from) / 86_400_000);
}

/** Human date in a timezone, e.g. `22 July`. */
export function formatLocalDate(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone, day: 'numeric', month: 'long' }).format(date);
}

function parseHhMm(value: string): number {
  const [h, m] = value.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/** Whether the instant falls inside the user's quiet-hours window (handles overnight windows). */
export function isInQuietHours(quiet: UserQuietHours, now: Date, timeZone: string): boolean {
  if (!quiet.enabled) return false;
  const nowMin = localMinutes(now, timeZone);
  const start = parseHhMm(quiet.start);
  const end = parseHhMm(quiet.end);
  if (start === end) return false;
  return start < end ? nowMin >= start && nowMin < end : nowMin >= start || nowMin < end;
}

/** The instant when the current quiet-hours window ends (approx: now + minutes until the end time). */
export function quietHoursEnd(quiet: UserQuietHours, now: Date, timeZone: string): Date {
  const nowMin = localMinutes(now, timeZone);
  const end = parseHhMm(quiet.end);
  const minutesUntilEnd = end > nowMin ? end - nowMin : 1440 - nowMin + end;
  return new Date(now.getTime() + minutesUntilEnd * 60_000);
}
