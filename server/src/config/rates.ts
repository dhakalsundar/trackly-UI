/**
 * Static FX rate table — how many NPR one unit of each currency is worth.
 *
 * TODO: These are hand-maintained approximations. There is deliberately no
 * external FX API (out of scope per the proposal). Update manually if needed.
 */
export const FX_RATES_TO_NPR: Record<string, number> = {
  NPR: 1,
  USD: 133,
  EUR: 145,
  GBP: 168,
  INR: 1.6,
  AUD: 88,
};

/** Multiplier to convert an amount in `currency` into `base`. */
export function rateToBase(currency: string, base: string): number {
  const from = FX_RATES_TO_NPR[currency] ?? 1;
  const toBase = FX_RATES_TO_NPR[base] ?? 1;
  return from / toBase;
}

/** Convert an integer-paisa amount from `currency` into `base` (integer paisa). */
export function convertToBase(amountPaisa: number, currency: string, base: string): number {
  return Math.round(amountPaisa * rateToBase(currency, base));
}
