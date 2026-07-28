import { QueryClient } from '@tanstack/react-query';

export function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        retry: 1,
      },
    },
  });
}

/** Central query-key factory. */
export const queryKeys = {
  me: ['me'] as const,
  subscriptions: (params?: Record<string, unknown>) => ['subscriptions', params ?? {}] as const,
  subscription: (id: string) => ['subscription', id] as const,
  upcoming: (days: number) => ['subscriptions', 'upcoming', days] as const,
  services: (search?: string) => ['services', search ?? ''] as const,
  analyticsSummary: ['analytics', 'summary'] as const,
  analyticsByCategory: ['analytics', 'by-category'] as const,
  analyticsTrend: (months: number) => ['analytics', 'trend', months] as const,
  analyticsTop: (limit: number) => ['analytics', 'top', limit] as const,
  analyticsInsights: ['analytics', 'insights'] as const,
  budget: ['budget'] as const,
  notifications: (params?: Record<string, unknown>) => ['notifications', params ?? {}] as const,
  notificationPrefs: ['notifications', 'preferences'] as const,
  // Admin
  adminStats: ['admin', 'stats'] as const,
  adminUsers: (params?: Record<string, unknown>) => ['admin', 'users', params ?? {}] as const,
  adminUser: (id: string) => ['admin', 'user', id] as const,
  adminServices: ['admin', 'services'] as const,
  adminAuditLogs: (params?: Record<string, unknown>) => ['admin', 'audit', params ?? {}] as const,
  adminReports: ['admin', 'reports'] as const,
};
