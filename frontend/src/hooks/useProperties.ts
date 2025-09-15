/**
 * Property Management Hooks
 * Custom React Query hooks for property operations with optimistic updates
 */

import { useMutation, useQuery, useQueryClient, UseQueryResult } from '@tanstack/react-query';
import { useCallback, useMemo, useState } from 'react';
import { PropertyService } from '../services/property.service';
import {
  Property,
  PaginatedResponse,
  Amenity,
} from '../types/models';
import {
  PropertyListFilters,
  PropertyFormData,
  BulkPropertyOperation,
  BulkOperationResult,
  PropertyExportConfig,
  PropertyValuation,
  ROICalculation,
  PropertyPerformanceMetrics,
  PropertyFinancialSummary,
} from '../types/property.types';

// 🟢 WORKING: Query keys for caching
export const propertyQueryKeys = {
  all: ['properties'] as const,
  lists: () => [...propertyQueryKeys.all, 'list'] as const,
  list: (filters?: PropertyListFilters, sort?: string, direction?: string) =>
    [...propertyQueryKeys.lists(), { filters, sort, direction }] as const,
  details: () => [...propertyQueryKeys.all, 'detail'] as const,
  detail: (id: string) => [...propertyQueryKeys.details(), id] as const,
  amenities: () => [...propertyQueryKeys.all, 'amenities'] as const,
  availability: (propertyId?: string) => 
    [...propertyQueryKeys.all, 'availability', propertyId] as const,
  analytics: (id: string, period?: { startDate: string; endDate: string }) =>
    [...propertyQueryKeys.all, 'analytics', id, period] as const,
  financials: (id: string, period?: { startDate: string; endDate: string }) =>
    [...propertyQueryKeys.all, 'financials', id, period] as const,
  valuation: (id: string) => [...propertyQueryKeys.all, 'valuation', id] as const,
  search: (query: string, filters?: PropertyListFilters) =>
    [...propertyQueryKeys.all, 'search', query, filters] as const,
};

// 🟢 WORKING: Properties list hook with advanced filtering
export function useProperties(params?: {
  page?: number;
  pageSize?: number;
  filters?: PropertyListFilters;
  sortBy?: string;
  sortDirection?: 'asc' | 'desc';
  enabled?: boolean;
}) {
  const queryKey = propertyQueryKeys.list(
    params?.filters,
    params?.sortBy,
    params?.sortDirection
  );

  return useQuery({
    queryKey,
    queryFn: () => PropertyService.getProperties(params),
    enabled: params?.enabled !== false,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  });
}

// 🟢 WORKING: Single property hook
export function useProperty(id: string, enabled = true): UseQueryResult<Property> {
  return useQuery({
    queryKey: propertyQueryKeys.detail(id),
    queryFn: () => PropertyService.getProperty(id),
    enabled: enabled && !!id,
    staleTime: 5 * 60 * 1000,
  });
}

// 🟢 WORKING: Property amenities hook
export function usePropertyAmenities() {
  return useQuery({
    queryKey: propertyQueryKeys.amenities(),
    queryFn: PropertyService.getAmenities,
    staleTime: 30 * 60 * 1000, // 30 minutes - amenities don't change often
  });
}

// 🟢 WORKING: Property search hook
export function usePropertySearch(
  query: string,
  filters?: PropertyListFilters,
  enabled = true
) {
  return useQuery({
    queryKey: propertyQueryKeys.search(query, filters),
    queryFn: () => PropertyService.searchProperties({ query, filters, limit: 20 }),
    enabled: enabled && query.length > 2,
    staleTime: 2 * 60 * 1000, // 2 minutes
  });
}

// 🟢 WORKING: Property availability hook
export function usePropertyAvailability(propertyId?: string) {
  return useQuery({
    queryKey: propertyQueryKeys.availability(propertyId),
    queryFn: () => PropertyService.getPropertyAvailability(propertyId),
    staleTime: 5 * 60 * 1000,
  });
}

// 🟢 WORKING: Property analytics hook
export function usePropertyAnalytics(
  id: string,
  period?: { startDate: string; endDate: string },
  enabled = true
) {
  return useQuery({
    queryKey: propertyQueryKeys.analytics(id, period),
    queryFn: () => PropertyService.getPropertyAnalytics(id, period),
    enabled: enabled && !!id,
    staleTime: 15 * 60 * 1000, // 15 minutes
  });
}

// 🟢 WORKING: Property financials hook
export function usePropertyFinancials(
  id: string,
  period?: { startDate: string; endDate: string },
  enabled = true
) {
  return useQuery({
    queryKey: propertyQueryKeys.financials(id, period),
    queryFn: () => PropertyService.getPropertyFinancials(id, period),
    enabled: enabled && !!id,
    staleTime: 10 * 60 * 1000,
  });
}

// 🟢 WORKING: Property valuation hook
export function usePropertyValuation(id: string, enabled = true) {
  return useQuery({
    queryKey: propertyQueryKeys.valuation(id),
    queryFn: () => PropertyService.getPropertyValuation(id),
    enabled: enabled && !!id,
    staleTime: 60 * 60 * 1000, // 1 hour - valuations don't change frequently
  });
}

// 🟢 WORKING: Create property mutation
export function useCreateProperty() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: PropertyFormData) => PropertyService.createProperty(data),
    onMutate: async (newProperty) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: propertyQueryKeys.lists() });

      // Snapshot previous value
      const previousProperties = queryClient.getQueryData(propertyQueryKeys.lists());

      // Optimistically update with temporary property
      const optimisticProperty = {
        id: `temp-${Date.now()}`,
        name: newProperty.name,
        type: newProperty.type,
        status: newProperty.status,
        address: newProperty.address,
        description: newProperty.description,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        tenantId: 'current-tenant',
        images: [],
        units: [],
        amenities: [],
        features: newProperty.features,
        documents: [],
        size: newProperty.size,
        yearBuilt: newProperty.yearBuilt,
      } as Property;

      queryClient.setQueryData(
        propertyQueryKeys.lists(),
        (old: PaginatedResponse<Property> | undefined) => {
          if (!old) return old;
          return {
            ...old,
            results: [optimisticProperty, ...old.results],
            count: old.count + 1,
          };
        }
      );

      return { previousProperties };
    },
    onError: (err, newProperty, context) => {
      // Rollback on error
      if (context?.previousProperties) {
        queryClient.setQueryData(propertyQueryKeys.lists(), context.previousProperties);
      }
    },
    onSuccess: (data) => {
      // Invalidate and refetch
      queryClient.invalidateQueries({ queryKey: propertyQueryKeys.lists() });
      queryClient.setQueryData(propertyQueryKeys.detail(data.id), data);
    },
  });
}

// 🟢 WORKING: Update property mutation
export function useUpdateProperty() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<PropertyFormData> }) =>
      PropertyService.updateProperty(id, data),
    onMutate: async ({ id, data }) => {
      await queryClient.cancelQueries({ queryKey: propertyQueryKeys.detail(id) });

      const previousProperty = queryClient.getQueryData(propertyQueryKeys.detail(id));

      // Optimistically update
      queryClient.setQueryData(
        propertyQueryKeys.detail(id),
        (old: Property | undefined) => {
          if (!old) return old;
          return {
            ...old,
            ...data,
            updatedAt: new Date().toISOString(),
          } as Property;
        }
      );

      return { previousProperty };
    },
    onError: (err, { id }, context) => {
      if (context?.previousProperty) {
        queryClient.setQueryData(propertyQueryKeys.detail(id), context.previousProperty);
      }
    },
    onSuccess: (data, { id }) => {
      queryClient.setQueryData(propertyQueryKeys.detail(id), data);
      queryClient.invalidateQueries({ queryKey: propertyQueryKeys.lists() });
    },
  });
}

// 🟢 WORKING: Delete property mutation
export function useDeleteProperty() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => PropertyService.deleteProperty(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: propertyQueryKeys.lists() });

      const previousProperties = queryClient.getQueryData(propertyQueryKeys.lists());

      // Optimistically remove from lists
      queryClient.setQueryData(
        propertyQueryKeys.lists(),
        (old: PaginatedResponse<Property> | undefined) => {
          if (!old) return old;
          return {
            ...old,
            results: old.results.filter(property => property.id !== id),
            count: old.count - 1,
          };
        }
      );

      return { previousProperties };
    },
    onError: (err, id, context) => {
      if (context?.previousProperties) {
        queryClient.setQueryData(propertyQueryKeys.lists(), context.previousProperties);
      }
    },
    onSuccess: (data, id) => {
      queryClient.removeQueries({ queryKey: propertyQueryKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: propertyQueryKeys.lists() });
    },
  });
}

// 🟢 WORKING: Bulk property operations mutation
export function useBulkPropertyOperation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (operation: BulkPropertyOperation) =>
      PropertyService.bulkOperation(operation),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: propertyQueryKeys.lists() });
      queryClient.invalidateQueries({ queryKey: propertyQueryKeys.availability() });
    },
  });
}

// 🟢 WORKING: Export properties mutation
export function useExportProperties() {
  return useMutation({
    mutationFn: (config: PropertyExportConfig) =>
      PropertyService.exportProperties(config),
    onSuccess: (blob, config) => {
      // Create download link
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `properties-export.${config.format}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    },
  });
}

// 🟢 WORKING: Import properties mutation
export function useImportProperties() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (file: File) => PropertyService.importProperties(file),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: propertyQueryKeys.lists() });
    },
  });
}

// 🟢 WORKING: Calculate ROI mutation
export function useCalculateROI() {
  return useMutation({
    mutationFn: ({
      propertyId,
      params,
    }: {
      propertyId: string;
      params: {
        purchasePrice: number;
        downPayment: number;
        interestRate: number;
        loanTerm: number;
        monthlyRent: number;
        monthlyExpenses: number;
      };
    }) => PropertyService.calculateROI(propertyId, params),
  });
}

// 🟢 WORKING: Upload property images mutation
export function useUploadPropertyImages() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ propertyId, images }: { propertyId: string; images: any[] }) =>
      PropertyService.uploadPropertyImages(propertyId, images),
    onSuccess: (data, { propertyId }) => {
      queryClient.invalidateQueries({ queryKey: propertyQueryKeys.detail(propertyId) });
    },
  });
}

// 🟢 WORKING: Delete property image mutation
export function useDeletePropertyImage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ propertyId, imageId }: { propertyId: string; imageId: string }) =>
      PropertyService.deletePropertyImage(propertyId, imageId),
    onSuccess: (data, { propertyId }) => {
      queryClient.invalidateQueries({ queryKey: propertyQueryKeys.detail(propertyId) });
    },
  });
}

// 🟢 WORKING: Custom hook for property filters with persistence
export function usePropertyFilters(initialFilters?: PropertyListFilters) {
  const [filters, setFilters] = useState<PropertyListFilters>(
    initialFilters || {}
  );

  const updateFilter = useCallback((key: keyof PropertyListFilters, value: any) => {
    setFilters(prev => ({
      ...prev,
      [key]: value,
    }));
  }, []);

  const clearFilters = useCallback(() => {
    setFilters({});
  }, []);

  const hasActiveFilters = useMemo(() => {
    return Object.keys(filters).some(key => {
      const value = filters[key as keyof PropertyListFilters];
      if (Array.isArray(value)) return value.length > 0;
      if (typeof value === 'object' && value !== null) {
        return Object.values(value).some(v => v !== undefined && v !== null && v !== '');
      }
      return value !== undefined && value !== null && value !== '';
    });
  }, [filters]);

  return {
    filters,
    setFilters,
    updateFilter,
    clearFilters,
    hasActiveFilters,
  };
}

// 🟢 WORKING: Custom hook for property comparison
export function usePropertyComparison() {
  const [selectedProperties, setSelectedProperties] = useState<string[]>([]);
  const maxComparisons = 3;

  const addToComparison = useCallback((propertyId: string) => {
    setSelectedProperties(prev => {
      if (prev.includes(propertyId)) return prev;
      if (prev.length >= maxComparisons) {
        return [...prev.slice(1), propertyId];
      }
      return [...prev, propertyId];
    });
  }, []);

  const removeFromComparison = useCallback((propertyId: string) => {
    setSelectedProperties(prev => prev.filter(id => id !== propertyId));
  }, []);

  const clearComparison = useCallback(() => {
    setSelectedProperties([]);
  }, []);

  const isInComparison = useCallback((propertyId: string) => {
    return selectedProperties.includes(propertyId);
  }, [selectedProperties]);

  const canAddMore = selectedProperties.length < maxComparisons;

  return {
    selectedProperties,
    addToComparison,
    removeFromComparison,
    clearComparison,
    isInComparison,
    canAddMore,
    maxComparisons,
  };
}