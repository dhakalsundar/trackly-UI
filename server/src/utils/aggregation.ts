import { FX_RATES_TO_NPR } from '../config/rates';

/** Aggregation expression: monthly-equivalent amount (paisa) for any billing cycle. */
export const monthlyEquivalentExpr: Record<string, unknown> = {
  $switch: {
    branches: [
      { case: { $eq: ['$billingCycle', 'monthly'] }, then: '$amount' },
      { case: { $eq: ['$billingCycle', 'quarterly'] }, then: { $divide: ['$amount', 3] } },
      { case: { $eq: ['$billingCycle', 'yearly'] }, then: { $divide: ['$amount', 12] } },
      {
        case: { $eq: ['$billingCycle', 'custom'] },
        then: {
          $divide: [
            { $multiply: ['$amount', 365.25 / 12] },
            { $ifNull: ['$customIntervalDays', 30] },
          ],
        },
      },
    ],
    default: '$amount',
  },
};

/** Aggregation expression: multiplier converting `$currency` into `base`. */
export function currencyToBaseExpr(base: string): Record<string, unknown> {
  const toBase = FX_RATES_TO_NPR[base] ?? 1;
  const branches = Object.entries(FX_RATES_TO_NPR).map(([currency, rate]) => ({
    case: { $eq: ['$currency', currency] },
    then: rate / toBase,
  }));
  return { $switch: { branches, default: 1 } };
}

/** Aggregation expression: monthly-equivalent amount converted to the base currency (paisa). */
export function monthlyBasePaisaExpr(base: string): Record<string, unknown> {
  return { $multiply: [monthlyEquivalentExpr, currencyToBaseExpr(base)] };
}
