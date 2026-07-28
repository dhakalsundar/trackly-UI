export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  phoneNumber?: string;
  address?: string;
  role: 'user' | 'admin' | 'superadmin';
  status: string;
  emailVerified: boolean;
  baseCurrency: string;
  timezone: string;
  reminderDays: number[];
  channels: { email: boolean; push: boolean; sms: boolean };
  quietHours: { enabled: boolean; start: string; end: string };
  notifyOn: Record<string, boolean>;
  createdAt: string;
}

export interface Subscription {
  id: string;
  name: string;
  planName?: string;
  amount: number;
  currency: string;
  billingCycle: 'monthly' | 'quarterly' | 'yearly' | 'custom';
  customIntervalDays?: number;
  nextBillingDate: string;
  startedAt?: string;
  category?: string;
  paymentMethod?: string;
  status: 'active' | 'paused' | 'cancelled';
  isTrial: boolean;
  trialEndsAt?: string;
  notes?: string;
  priceHistory: { amount: number; changedAt: string }[];
  monthlyEquivalent: number;
  yearlyEquivalent: number;
}

export interface Paged<T> {
  items: T[];
  page: { page: number; limit: number; total: number; totalPages: number };
  aggregates?: { activeCount: number; monthlyTotal: number; yearlyTotal: number };
}

export interface ServiceCatalogItem {
  id: string;
  name: string;
  slug: string;
  logoUrl?: string;
  category: string;
  defaultPrice: number;
  defaultCycle: string;
  cancellationSteps: string[];
  cancellationUrl?: string;
}

export interface AnalyticsSummary {
  totalThisMonth: number;
  totalThisYear: number;
  activeCount: number;
  nextCharge: { name: string; amount: number; date: string; daysUntil: number } | null;
  deltas: { month: number; year: number };
}

export interface CategoryDatum {
  category: string;
  total: number;
  count: number;
  percentage: number;
  color: string;
}

export interface TrendData {
  months: { month: string; total: number; byCategory: Record<string, number> }[];
  average: number;
  categories: string[];
}

export interface TopSub {
  subscriptionId: string;
  name: string;
  category: string;
  monthly: number;
  share: number;
}

export interface Insight {
  type: string;
  message: string;
  actionable: boolean;
  subscriptionId?: string;
}

export interface BudgetData {
  monthlyLimit: number;
  currency: string;
  thresholds: number[];
  used: number;
  remaining: number;
  percentage: number;
  daysLeftInMonth: number;
  status: 'ok' | 'near' | 'over';
  categoryBudgets: { category: string; limit: number; used: number; percentage: number; status: string }[];
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  status: string;
  createdAt: string;
  subscriptionId?: string;
}

export interface NotificationGroups {
  groups: { today: NotificationItem[]; week: NotificationItem[]; earlier: NotificationItem[] };
  unreadCount: number;
}
