import { Budget, User } from '../models';
import { toPaisa } from '../utils/money';
import { currentMonthlySpend, getByCategory } from './analytics.service';
import type { UpdateBudgetInput } from '../validators/budget.validators';

function daysLeftInMonth(now = new Date()): number {
  const lastDay = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate();
  return Math.max(0, lastDay - now.getUTCDate());
}

type BudgetStatus = 'ok' | 'near' | 'over';

function statusFor(used: number, limit: number, nearThreshold: number): BudgetStatus {
  if (limit <= 0) return 'ok';
  if (used >= limit) return 'over';
  if ((used / limit) * 100 >= nearThreshold) return 'near';
  return 'ok';
}

function percentage(used: number, limit: number): number {
  if (limit <= 0) return 0;
  return Math.round((used / limit) * 1000) / 10;
}

async function baseCurrency(userId: string): Promise<string> {
  const user = await User.findById(userId).select('baseCurrency');
  return user?.baseCurrency ?? 'NPR';
}

async function buildResponse(
  userId: string,
  budget: {
    monthlyLimit: number;
    currency: string;
    thresholds: number[];
    categoryBudgets: Array<{ category: string; limit: number }>;
  },
) {
  const base = await baseCurrency(userId);
  const used = await currentMonthlySpend(userId, base);
  const nearThreshold = budget.thresholds[0] ?? 80;

  // Per-category usage from the analytics aggregation.
  const byCategory = await getByCategory(userId);
  const usedByCategory = new Map(byCategory.map((c) => [c.category, c.total]));

  const categoryBudgets = budget.categoryBudgets.map((cb) => {
    const catUsed = usedByCategory.get(cb.category) ?? 0;
    return {
      category: cb.category,
      limit: cb.limit,
      used: catUsed,
      percentage: percentage(catUsed, cb.limit),
      status: statusFor(catUsed, cb.limit, nearThreshold),
    };
  });

  return {
    monthlyLimit: budget.monthlyLimit,
    currency: budget.currency,
    thresholds: budget.thresholds,
    used,
    remaining: budget.monthlyLimit - used,
    percentage: percentage(used, budget.monthlyLimit),
    daysLeftInMonth: daysLeftInMonth(),
    status: statusFor(used, budget.monthlyLimit, nearThreshold),
    categoryBudgets,
  };
}

export async function getBudget(userId: string) {
  const budget = await Budget.findOne({ userId });
  return buildResponse(
    userId,
    budget ?? { monthlyLimit: 0, currency: 'NPR', thresholds: [80, 100], categoryBudgets: [] },
  );
}

export async function updateBudget(userId: string, input: UpdateBudgetInput) {
  const update: Record<string, unknown> = {};
  if (input.monthlyLimit != null) update.monthlyLimit = toPaisa(input.monthlyLimit);
  if (input.currency != null) update.currency = input.currency;
  if (input.thresholds != null) update.thresholds = input.thresholds;
  if (input.categoryBudgets != null) {
    update.categoryBudgets = input.categoryBudgets.map((cb) => ({
      category: cb.category,
      limit: toPaisa(cb.limit),
    }));
  }

  const budget = await Budget.findOneAndUpdate(
    { userId },
    { $set: update, $setOnInsert: { userId } },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  );

  return buildResponse(userId, budget);
}
