import { describe, expect, it } from 'vitest';
import { advanceBillingDate, normaliseToMonthly } from './billing';

const iso = (d: Date): string => d.toISOString().slice(0, 10);

describe('advanceBillingDate', () => {
  it('advances monthly, quarterly, and yearly', () => {
    const base = new Date('2026-01-15T00:00:00.000Z');
    expect(iso(advanceBillingDate(base, 'monthly'))).toBe('2026-02-15');
    expect(iso(advanceBillingDate(base, 'quarterly'))).toBe('2026-04-15');
    expect(iso(advanceBillingDate(base, 'yearly'))).toBe('2027-01-15');
  });

  it('clamps end-of-month dates instead of overflowing', () => {
    expect(iso(advanceBillingDate(new Date('2026-01-31T00:00:00.000Z'), 'monthly'))).toBe(
      '2026-02-28',
    );
    // Leap year February.
    expect(iso(advanceBillingDate(new Date('2028-01-31T00:00:00.000Z'), 'monthly'))).toBe(
      '2028-02-29',
    );
  });

  it('advances a custom cycle by the given number of days', () => {
    const base = new Date('2026-01-15T00:00:00.000Z');
    expect(iso(advanceBillingDate(base, 'custom', 10))).toBe('2026-01-25');
  });

  it('throws for a custom cycle without a valid interval', () => {
    const base = new Date('2026-01-15T00:00:00.000Z');
    expect(() => advanceBillingDate(base, 'custom')).toThrow();
    expect(() => advanceBillingDate(base, 'custom', 0)).toThrow();
  });
});

describe('normaliseToMonthly', () => {
  it('returns the monthly-equivalent amount for each cycle', () => {
    expect(normaliseToMonthly(69900, 'monthly')).toBe(69900);
    expect(normaliseToMonthly(90000, 'quarterly')).toBe(30000);
    expect(normaliseToMonthly(1200000, 'yearly')).toBe(100000);
  });

  it('normalises a custom cycle using the average month length', () => {
    // 30-day cycle ≈ one month.
    expect(Math.round(normaliseToMonthly(30000, 'custom', 30))).toBe(30438);
  });

  it('throws for a custom cycle without a valid interval', () => {
    expect(() => normaliseToMonthly(1000, 'custom')).toThrow();
  });
});
