'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query';
import type { User } from '@/lib/types';

export function useMe() {
  return useQuery({
    queryKey: queryKeys.me,
    queryFn: () => api.get<{ user: User }>('/api/auth/me').then((d) => d.user),
    retry: false,
    staleTime: 60_000,
  });
}
