export const BILLING_CYCLES = ['monthly', 'quarterly', 'yearly', 'custom'] as const;
export type BillingCycle = (typeof BILLING_CYCLES)[number];

/** Average days per month (365.25 / 12), used to normalise custom cycles. */
const AVG_DAYS_PER_MONTH = 365.25 / 12;

/**
 * Add whole months to a UTC date, clamping the day to the last valid day of the
 * target month (e.g. Jan 31 + 1 month → Feb 28/29, not Mar 3).
 */
function addMonthsUTC(date: Date, months: number): Date {
  const result = new Date(date.getTime());
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const daysInTargetMonth = new Date(
    Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0),
  ).getUTCDate();
  result.setUTCDate(Math.min(day, daysInTargetMonth));
  return result;
}

/**
 * Shift a billing date by `periods` cycles (negative moves backward). Pure —
 * returns a new Date. `custom` requires a positive `customIntervalDays`.
 */
export function shiftBillingDate(
  date: Date,
  cycle: BillingCycle,
  periods: number,
  customIntervalDays?: number,
): Date {
  switch (cycle) {
    case 'monthly':
      return addMonthsUTC(date, periods);
    case 'quarterly':
      return addMonthsUTC(date, 3 * periods);
    case 'yearly':
      return addMonthsUTC(date, 12 * periods);
    case 'custom': {
      if (!customIntervalDays || customIntervalDays <= 0) {
        throw new Error('customIntervalDays must be a positive number for custom billing cycles');
      }
      const next = new Date(date.getTime());
      next.setUTCDate(next.getUTCDate() + customIntervalDays * periods);
      return next;
    }
  }
}

/** Advance a billing date forward by exactly one cycle. */
export function advanceBillingDate(
  date: Date,
  cycle: BillingCycle,
  customIntervalDays?: number,
): Date {
  return shiftBillingDate(date, cycle, 1, customIntervalDays);
}

/**
 * Normalise an amount charged on any cycle to its monthly equivalent, in the same
 * unit as the input (paisa in → fractional paisa out; round at the call site).
 */
export function normaliseToMonthly(
  amount: number,
  cycle: BillingCycle,
  customIntervalDays?: number,
): number {
  switch (cycle) {
    case 'monthly':
      return amount;
    case 'quarterly':
      return amount / 3;
    case 'yearly':
      return amount / 12;
    case 'custom': {
      if (!customIntervalDays || customIntervalDays <= 0) {
        throw new Error('customIntervalDays must be a positive number for custom billing cycles');
      }
      return (amount * AVG_DAYS_PER_MONTH) / customIntervalDays;
    }
  }
}
