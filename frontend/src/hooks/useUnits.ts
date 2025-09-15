/**
 * Unit Management Hooks
 * Custom React Query hooks for unit operations with optimistic updates
 */

import { useMutation, useQuery, useQueryClient, UseQueryResult } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { UnitService } from '../services/unit.service';
import { Unit, PaginatedResponse } from '../types/models';
import {
  UnitFormData,
  UnitListFilters,
  BulkUnitOperation,
  BulkOperationResult,
} from '../types/property.types';

// 🟢 WORKING: Query keys for unit caching
export const unitQueryKeys = {
  all: ['units'] as const,
  lists: () => [...unitQueryKeys.all, 'list'] as const,
  list: (
    propertyId: string,
    filters?: UnitListFilters,
    sort?: string,
    direction?: string
  ) => [...unitQueryKeys.lists(), propertyId, { filters, sort, direction }] as const,
  details: () => [...unitQueryKeys.all, 'detail'] as const,
  detail: (propertyId: string, unitId: string) =>
    [...unitQueryKeys.details(), propertyId, unitId] as const,
  availability: (propertyId: string, unitId?: string) =>
    [...unitQueryKeys.all, 'availability', propertyId, unitId] as const,
  pricing: (propertyId: string, unitId: string) =>
    [...unitQueryKeys.all, 'pricing', propertyId, unitId] as const,
  maintenance: (propertyId: string, unitId: string) =>
    [...unitQueryKeys.all, 'maintenance', propertyId, unitId] as const,
  similar: (propertyId: string, unitId: string) =>
    [...unitQueryKeys.all, 'similar', propertyId, unitId] as const,
};

// 🟢 WORKING: Units list hook for a property
export function useUnits(
  propertyId: string,
  params?: {
    page?: number;
    pageSize?: number;
    filters?: UnitListFilters;
    sortBy?: string;
    sortDirection?: 'asc' | 'desc';
    enabled?: boolean;
  }
) {
  const queryKey = unitQueryKeys.list(
    propertyId,
    params?.filters,
    params?.sortBy,
    params?.sortDirection
  );

  return useQuery({
    queryKey,
    queryFn: () => UnitService.getUnits(propertyId, params),
    enabled: (params?.enabled !== false) && !!propertyId,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  });
}

// 🟢 WORKING: Single unit hook
export function useUnit(
  propertyId: string,
  unitId: string,
  enabled = true
): UseQueryResult<Unit> {
  return useQuery({
    queryKey: unitQueryKeys.detail(propertyId, unitId),
    queryFn: () => UnitService.getUnit(propertyId, unitId),
    enabled: enabled && !!propertyId && !!unitId,
    staleTime: 5 * 60 * 1000,
  });
}

// 🟢 WORKING: Unit availability calendar hook
export function useUnitAvailability(
  propertyId: string,
  unitId?: string,
  dateRange?: { startDate: string; endDate: string },
  enabled = true
) {
  return useQuery({
    queryKey: unitQueryKeys.availability(propertyId, unitId),
    queryFn: () => UnitService.getUnitAvailability(propertyId, unitId, dateRange),
    enabled: enabled && !!propertyId,
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
}

// 🟢 WORKING: Unit pricing history hook
export function useUnitPricingHistory(
  propertyId: string,
  unitId: string,
  enabled = true
) {
  return useQuery({
    queryKey: unitQueryKeys.pricing(propertyId, unitId),
    queryFn: () => UnitService.getUnitPricingHistory(propertyId, unitId),
    enabled: enabled && !!propertyId && !!unitId,
    staleTime: 15 * 60 * 1000, // 15 minutes
  });
}

// 🟢 WORKING: Unit maintenance history hook
export function useUnitMaintenanceHistory(
  propertyId: string,
  unitId: string,
  limit?: number,
  enabled = true
) {
  return useQuery({
    queryKey: unitQueryKeys.maintenance(propertyId, unitId),
    queryFn: () => UnitService.getUnitMaintenanceHistory(propertyId, unitId, limit),
    enabled: enabled && !!propertyId && !!unitId,
    staleTime: 5 * 60 * 1000,
  });
}

// 🟢 WORKING: Similar units hook
export function useSimilarUnits(
  propertyId: string,
  unitId: string,
  enabled = true
) {
  return useQuery({
    queryKey: unitQueryKeys.similar(propertyId, unitId),
    queryFn: () => UnitService.getSimilarUnits(propertyId, unitId),
    enabled: enabled && !!propertyId && !!unitId,
    staleTime: 30 * 60 * 1000, // 30 minutes
  });
}

// 🟢 WORKING: Create unit mutation
export function useCreateUnit(propertyId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: UnitFormData) => UnitService.createUnit(propertyId, data),
    onMutate: async (newUnit) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: unitQueryKeys.lists() });

      // Snapshot previous value
      const previousUnits = queryClient.getQueryData(unitQueryKeys.lists());

      // Optimistically update with temporary unit
      const optimisticUnit = {
        id: `temp-${Date.now()}`,
        propertyId,
        unitNumber: newUnit.unitNumber,
        bedrooms: newUnit.bedrooms,
        bathrooms: newUnit.bathrooms,
        status: newUnit.status,
        floor: newUnit.floor,
        size: newUnit.size,
        rent: newUnit.rent,
        deposit: newUnit.deposit,
        features: newUnit.features,
        amenities: newUnit.amenities,
        images: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        tenantId: 'current-tenant',
      } as Unit;

      queryClient.setQueryData(
        unitQueryKeys.lists(),
        (old: PaginatedResponse<Unit> | undefined) => {
          if (!old) return old;
          return {
            ...old,
            results: [optimisticUnit, ...old.results],
            count: old.count + 1,
          };
        }
      );

      return { previousUnits };
    },
    onError: (err, newUnit, context) => {
      // Rollback on error
      if (context?.previousUnits) {
        queryClient.setQueryData(unitQueryKeys.lists(), context.previousUnits);
      }
    },
    onSuccess: (data) => {
      // Invalidate and refetch
      queryClient.invalidateQueries({ queryKey: unitQueryKeys.lists() });
      queryClient.setQueryData(unitQueryKeys.detail(propertyId, data.id), data);
      
      // Also invalidate property data as it may include unit counts
      queryClient.invalidateQueries({ queryKey: ['properties', 'detail', propertyId] });
    },
  });
}

// 🟢 WORKING: Update unit mutation
export function useUpdateUnit(propertyId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ unitId, data }: { unitId: string; data: Partial<UnitFormData> }) =>
      UnitService.updateUnit(propertyId, unitId, data),
    onMutate: async ({ unitId, data }) => {
      await queryClient.cancelQueries({ 
        queryKey: unitQueryKeys.detail(propertyId, unitId) 
      });

      const previousUnit = queryClient.getQueryData(
        unitQueryKeys.detail(propertyId, unitId)
      );

      // Optimistically update
      queryClient.setQueryData(
        unitQueryKeys.detail(propertyId, unitId),
        (old: Unit | undefined) => {
          if (!old) return old;
          return {
            ...old,
            ...data,
            updatedAt: new Date().toISOString(),
          } as Unit;
        }
      );

      return { previousUnit };
    },
    onError: (err, { unitId }, context) => {
      if (context?.previousUnit) {
        queryClient.setQueryData(
          unitQueryKeys.detail(propertyId, unitId),
          context.previousUnit
        );
      }
    },
    onSuccess: (data, { unitId }) => {
      queryClient.setQueryData(unitQueryKeys.detail(propertyId, unitId), data);
      queryClient.invalidateQueries({ queryKey: unitQueryKeys.lists() });
      
      // Invalidate related property data
      queryClient.invalidateQueries({ queryKey: ['properties', 'detail', propertyId] });
      queryClient.invalidateQueries({ queryKey: ['properties', 'availability'] });
    },
  });
}

// 🟢 WORKING: Delete unit mutation
export function useDeleteUnit(propertyId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (unitId: string) => UnitService.deleteUnit(propertyId, unitId),
    onMutate: async (unitId) => {
      await queryClient.cancelQueries({ queryKey: unitQueryKeys.lists() });

      const previousUnits = queryClient.getQueryData(unitQueryKeys.lists());

      // Optimistically remove from lists
      queryClient.setQueryData(
        unitQueryKeys.lists(),
        (old: PaginatedResponse<Unit> | undefined) => {
          if (!old) return old;
          return {
            ...old,
            results: old.results.filter(unit => unit.id !== unitId),
            count: old.count - 1,
          };
        }
      );

      return { previousUnits };
    },
    onError: (err, unitId, context) => {
      if (context?.previousUnits) {
        queryClient.setQueryData(unitQueryKeys.lists(), context.previousUnits);
      }
    },
    onSuccess: (data, unitId) => {
      queryClient.removeQueries({ 
        queryKey: unitQueryKeys.detail(propertyId, unitId) 
      });
      queryClient.invalidateQueries({ queryKey: unitQueryKeys.lists() });
      queryClient.invalidateQueries({ queryKey: ['properties', 'detail', propertyId] });
    },
  });
}

// 🟢 WORKING: Bulk create units mutation
export function useBulkCreateUnits(propertyId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (params: {
      template: UnitFormData;
      count: number;
      startingNumber: string;
      numberPattern: 'sequential' | 'floor_based' | 'custom';
      customNumbers?: string[];
    }) => UnitService.bulkCreateUnits(propertyId, params),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: unitQueryKeys.lists() });
      queryClient.invalidateQueries({ queryKey: ['properties', 'detail', propertyId] });
      queryClient.invalidateQueries({ queryKey: ['properties', 'availability'] });
    },
  });
}

// 🟢 WORKING: Bulk unit operations mutation
export function useBulkUnitOperation(propertyId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (operation: BulkUnitOperation) =>
      UnitService.bulkUpdateUnits(propertyId, operation),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: unitQueryKeys.lists() });
      queryClient.invalidateQueries({ queryKey: ['properties', 'detail', propertyId] });
      queryClient.invalidateQueries({ queryKey: ['properties', 'availability'] });
    },
  });
}

// 🟢 WORKING: Update unit pricing mutation
export function useUpdateUnitPricing(propertyId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      unitId,
      pricing,
    }: {
      unitId: string;
      pricing: {
        rent: { amount: number; currency: string };
        deposit: { amount: number; currency: string };
        effectiveDate: string;
      };
    }) => UnitService.updateUnitPricing(propertyId, unitId, pricing),
    onSuccess: (data, { unitId }) => {
      queryClient.setQueryData(unitQueryKeys.detail(propertyId, unitId), data);
      queryClient.invalidateQueries({ queryKey: unitQueryKeys.lists() });
      queryClient.invalidateQueries({ 
        queryKey: unitQueryKeys.pricing(propertyId, unitId) 
      });
    },
  });
}

// 🟢 WORKING: Upload unit images mutation
export function useUploadUnitImages(propertyId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ unitId, images }: { unitId: string; images: any[] }) =>
      UnitService.uploadUnitImages(propertyId, unitId, images),
    onSuccess: (data, { unitId }) => {
      queryClient.invalidateQueries({ 
        queryKey: unitQueryKeys.detail(propertyId, unitId) 
      });
    },
  });
}

// 🟢 WORKING: Copy unit mutation
export function useCopyUnit(propertyId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      sourceUnitId,
      targetUnitNumbers,
    }: {
      sourceUnitId: string;
      targetUnitNumbers: string[];
    }) => UnitService.copyUnit(propertyId, sourceUnitId, targetUnitNumbers),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: unitQueryKeys.lists() });
      queryClient.invalidateQueries({ queryKey: ['properties', 'detail', propertyId] });
    },
  });
}

// 🟢 WORKING: Generate unit report mutation
export function useGenerateUnitReport(propertyId: string) {
  return useMutation({
    mutationFn: (params: {
      unitIds?: string[];
      includeFinancials: boolean;
      includeMaintenance: boolean;
      includeImages: boolean;
      format: 'pdf' | 'excel' | 'csv';
      dateRange?: { startDate: string; endDate: string };
    }) => UnitService.generateUnitReport(propertyId, params),
    onSuccess: (blob, params) => {
      // Create download link
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `units-report.${params.format}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    },
  });
}

// 🟢 WORKING: Custom hook for unit filters
export function useUnitFilters(initialFilters?: UnitListFilters) {
  const [filters, setFilters] = useState<UnitListFilters>(
    initialFilters || {}
  );

  const updateFilter = useCallback((key: keyof UnitListFilters, value: any) => {
    setFilters(prev => ({
      ...prev,
      [key]: value,
    }));
  }, []);

  const clearFilters = useCallback(() => {
    setFilters({});
  }, []);

  const hasActiveFilters = Object.keys(filters).some(key => {
    const value = filters[key as keyof UnitListFilters];
    if (Array.isArray(value)) return value.length > 0;
    if (typeof value === 'object' && value !== null) {
      return Object.values(value).some(v => v !== undefined && v !== null && v !== '');
    }
    return value !== undefined && value !== null && value !== '';
  });

  return {
    filters,
    setFilters,
    updateFilter,
    clearFilters,
    hasActiveFilters,
  };
}

// 🟢 WORKING: Custom hook for unit selection
export function useUnitSelection() {
  const [selectedUnits, setSelectedUnits] = useState<string[]>([]);

  const toggleUnit = useCallback((unitId: string) => {
    setSelectedUnits(prev =>
      prev.includes(unitId)
        ? prev.filter(id => id !== unitId)
        : [...prev, unitId]
    );
  }, []);

  const selectAll = useCallback((unitIds: string[]) => {
    setSelectedUnits(unitIds);
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedUnits([]);
  }, []);

  const isSelected = useCallback((unitId: string) => {
    return selectedUnits.includes(unitId);
  }, [selectedUnits]);

  const selectRange = useCallback((startId: string, endId: string, allUnits: Unit[]) => {
    const startIndex = allUnits.findIndex(unit => unit.id === startId);
    const endIndex = allUnits.findIndex(unit => unit.id === endId);
    
    if (startIndex === -1 || endIndex === -1) return;
    
    const min = Math.min(startIndex, endIndex);
    const max = Math.max(startIndex, endIndex);
    const rangeIds = allUnits.slice(min, max + 1).map(unit => unit.id);
    
    setSelectedUnits(prev => {
      const newSelection = [...prev];
      rangeIds.forEach(id => {
        if (!newSelection.includes(id)) {
          newSelection.push(id);
        }
      });
      return newSelection;
    });
  }, []);

  return {
    selectedUnits,
    toggleUnit,
    selectAll,
    clearSelection,
    isSelected,
    selectRange,
    hasSelection: selectedUnits.length > 0,
    selectedCount: selectedUnits.length,
  };
}