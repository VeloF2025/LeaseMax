// 🟢 WORKING: React Query client configuration

import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      gcTime: 10 * 60 * 1000, // 10 minutes (formerly cacheTime)
      retry: (failureCount, error: any) => {
        // Don't retry on 4xx errors except 408 (timeout)
        if (error?.status >= 400 && error?.status < 500 && error?.status !== 408) {
          return false;
        }
        return failureCount < 3;
      },
      refetchOnWindowFocus: false,
      refetchOnMount: true,
      refetchOnReconnect: 'always',
    },
    mutations: {
      retry: (failureCount, error: any) => {
        // Don't retry mutations on client errors
        if (error?.status >= 400 && error?.status < 500) {
          return false;
        }
        return failureCount < 2;
      },
    },
  },
});

// Query keys factory for consistent key management
export const queryKeys = {
  // Auth queries
  auth: {
    currentUser: ['auth', 'currentUser'] as const,
    profile: ['auth', 'profile'] as const,
  },
  
  // Properties queries  
  properties: {
    all: ['properties'] as const,
    list: (filters?: Record<string, unknown>) => ['properties', 'list', filters] as const,
    detail: (id: number) => ['properties', 'detail', id] as const,
    units: (propertyId: number) => ['properties', propertyId, 'units'] as const,
  },

  // Tenants queries
  tenants: {
    all: ['tenants'] as const,
    list: (filters?: Record<string, unknown>) => ['tenants', 'list', filters] as const,
    detail: (id: number) => ['tenants', 'detail', id] as const,
  },

  // Leases queries
  leases: {
    all: ['leases'] as const,
    list: (filters?: Record<string, unknown>) => ['leases', 'list', filters] as const,
    detail: (id: number) => ['leases', 'detail', id] as const,
    byProperty: (propertyId: number) => ['leases', 'property', propertyId] as const,
    byTenant: (tenantId: number) => ['leases', 'tenant', tenantId] as const,
  },

  // Maintenance queries
  maintenance: {
    all: ['maintenance'] as const,
    list: (filters?: Record<string, unknown>) => ['maintenance', 'list', filters] as const,
    detail: (id: number) => ['maintenance', 'detail', id] as const,
    byProperty: (propertyId: number) => ['maintenance', 'property', propertyId] as const,
  },

  // Dashboard queries
  dashboard: {
    overview: ['dashboard', 'overview'] as const,
    stats: ['dashboard', 'stats'] as const,
    recent: ['dashboard', 'recent'] as const,
  },
} as const;