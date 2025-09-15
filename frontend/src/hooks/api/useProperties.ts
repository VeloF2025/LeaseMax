// 🟢 WORKING: React Query hooks for property management

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSnackbar } from 'notistack';
import propertyApi from '@/services/api/propertyApi';
import type {
  Property,
  Unit,
  PropertyListRequest,
  PropertyCreateRequest,
  PropertyUpdateRequest,
  UnitCreateRequest,
  UnitUpdateRequest,
  PropertyAnalytics,
  BulkPropertyAction,
  ExportOptions,
  MaintenanceRequestCreate,
  MaintenanceRequestUpdate,
  DocumentUploadRequest,
  PropertyFilters,
  AnalyticsTimeRange,
} from '@/types';

// Query keys for caching
export const PROPERTY_QUERY_KEYS = {
  all: ['properties'] as const,
  lists: () => [...PROPERTY_QUERY_KEYS.all, 'list'] as const,
  list: (filters: PropertyListRequest) => [...PROPERTY_QUERY_KEYS.lists(), filters] as const,
  details: () => [...PROPERTY_QUERY_KEYS.all, 'detail'] as const,
  detail: (id: number) => [...PROPERTY_QUERY_KEYS.details(), id] as const,
  analytics: (id: number) => [...PROPERTY_QUERY_KEYS.all, 'analytics', id] as const,
  portfolio: () => [...PROPERTY_QUERY_KEYS.all, 'portfolio'] as const,
  units: (propertyId: number) => [...PROPERTY_QUERY_KEYS.all, 'units', propertyId] as const,
  documents: (propertyId: number) => [...PROPERTY_QUERY_KEYS.all, 'documents', propertyId] as const,
  maintenance: (propertyId: number) => [...PROPERTY_QUERY_KEYS.all, 'maintenance', propertyId] as const,
  savedSearches: () => [...PROPERTY_QUERY_KEYS.all, 'saved-searches'] as const,
};

// 🟢 WORKING: Property list hooks
export function useProperties(request: PropertyListRequest = {}) {
  return useQuery({
    queryKey: PROPERTY_QUERY_KEYS.list(request),
    queryFn: () => propertyApi.getProperties(request),
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: 2,
  });
}

export function useProperty(
  id: number, 
  options: {
    includeUnits?: boolean;
    includeFinancials?: boolean;
    includeImages?: boolean;
    includeDocuments?: boolean;
    includeMaintenance?: boolean;
  } = {}
) {
  return useQuery({
    queryKey: PROPERTY_QUERY_KEYS.detail(id),
    queryFn: () => propertyApi.getProperty(id, options),
    enabled: !!id,
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: 2,
  });
}

// 🟢 WORKING: Property CRUD mutations
export function useCreateProperty() {
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();

  return useMutation({
    mutationFn: (data: PropertyCreateRequest) => propertyApi.createProperty(data),
    onSuccess: (newProperty) => {
      // Invalidate and refetch property lists
      queryClient.invalidateQueries({ queryKey: PROPERTY_QUERY_KEYS.lists() });
      queryClient.invalidateQueries({ queryKey: PROPERTY_QUERY_KEYS.portfolio() });
      
      // Add to cache
      queryClient.setQueryData(PROPERTY_QUERY_KEYS.detail(newProperty.id), newProperty);
      
      enqueueSnackbar('Property created successfully', { variant: 'success' });
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to create property', { variant: 'error' });
    },
  });
}

export function useUpdateProperty() {
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();

  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: PropertyUpdateRequest }) => 
      propertyApi.updateProperty(id, data),
    onSuccess: (updatedProperty) => {
      // Update specific property cache
      queryClient.setQueryData(PROPERTY_QUERY_KEYS.detail(updatedProperty.id), updatedProperty);
      
      // Invalidate lists to update any aggregated data
      queryClient.invalidateQueries({ queryKey: PROPERTY_QUERY_KEYS.lists() });
      queryClient.invalidateQueries({ queryKey: PROPERTY_QUERY_KEYS.portfolio() });
      
      enqueueSnackbar('Property updated successfully', { variant: 'success' });
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to update property', { variant: 'error' });
    },
  });
}

export function useDeleteProperty() {
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();

  return useMutation({
    mutationFn: (id: number) => propertyApi.deleteProperty(id),
    onSuccess: (_, deletedId) => {
      // Remove from cache
      queryClient.removeQueries({ queryKey: PROPERTY_QUERY_KEYS.detail(deletedId) });
      
      // Invalidate lists
      queryClient.invalidateQueries({ queryKey: PROPERTY_QUERY_KEYS.lists() });
      queryClient.invalidateQueries({ queryKey: PROPERTY_QUERY_KEYS.portfolio() });
      
      enqueueSnackbar('Property deleted successfully', { variant: 'success' });
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to delete property', { variant: 'error' });
    },
  });
}

export function useDuplicateProperty() {
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();

  return useMutation({
    mutationFn: ({ id, newName }: { id: number; newName: string }) => 
      propertyApi.duplicateProperty(id, newName),
    onSuccess: (newProperty) => {
      // Invalidate lists to include the new property
      queryClient.invalidateQueries({ queryKey: PROPERTY_QUERY_KEYS.lists() });
      queryClient.invalidateQueries({ queryKey: PROPERTY_QUERY_KEYS.portfolio() });
      
      enqueueSnackbar('Property duplicated successfully', { variant: 'success' });
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to duplicate property', { variant: 'error' });
    },
  });
}

export function useBulkPropertyAction() {
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();

  return useMutation({
    mutationFn: (action: BulkPropertyAction) => propertyApi.bulkAction(action),
    onSuccess: () => {
      // Invalidate all property data
      queryClient.invalidateQueries({ queryKey: PROPERTY_QUERY_KEYS.all });
      
      enqueueSnackbar('Bulk action completed successfully', { variant: 'success' });
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Bulk action failed', { variant: 'error' });
    },
  });
}

export function useExportProperties() {
  const { enqueueSnackbar } = useSnackbar();

  return useMutation({
    mutationFn: (options: ExportOptions) => propertyApi.exportProperties(options),
    onSuccess: (blob, variables) => {
      // Create download link
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `properties-export.${variables.format}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      enqueueSnackbar('Properties exported successfully', { variant: 'success' });
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Export failed', { variant: 'error' });
    },
  });
}

// 🟢 WORKING: Unit management hooks
export function useUnits(propertyId: number) {
  return useQuery({
    queryKey: PROPERTY_QUERY_KEYS.units(propertyId),
    queryFn: () => propertyApi.units.getUnits(propertyId),
    enabled: !!propertyId,
    staleTime: 5 * 60 * 1000,
    retry: 2,
  });
}

export function useCreateUnit() {
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();

  return useMutation({
    mutationFn: (data: UnitCreateRequest) => propertyApi.units.createUnit(data),
    onSuccess: (newUnit) => {
      // Invalidate units list for the property
      queryClient.invalidateQueries({ queryKey: PROPERTY_QUERY_KEYS.units(newUnit.propertyId) });
      
      // Invalidate property details to update unit counts
      queryClient.invalidateQueries({ queryKey: PROPERTY_QUERY_KEYS.detail(newUnit.propertyId) });
      
      enqueueSnackbar('Unit created successfully', { variant: 'success' });
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to create unit', { variant: 'error' });
    },
  });
}

export function useUpdateUnit() {
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();

  return useMutation({
    mutationFn: ({ propertyId, unitId, data }: { 
      propertyId: number; 
      unitId: number; 
      data: UnitUpdateRequest;
    }) => propertyApi.units.updateUnit(propertyId, unitId, data),
    onSuccess: (updatedUnit) => {
      // Invalidate units list
      queryClient.invalidateQueries({ queryKey: PROPERTY_QUERY_KEYS.units(updatedUnit.propertyId) });
      
      // Invalidate property details
      queryClient.invalidateQueries({ queryKey: PROPERTY_QUERY_KEYS.detail(updatedUnit.propertyId) });
      
      enqueueSnackbar('Unit updated successfully', { variant: 'success' });
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to update unit', { variant: 'error' });
    },
  });
}

export function useDeleteUnit() {
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();

  return useMutation({
    mutationFn: ({ propertyId, unitId }: { propertyId: number; unitId: number }) => 
      propertyApi.units.deleteUnit(propertyId, unitId),
    onSuccess: (_, { propertyId }) => {
      // Invalidate units list
      queryClient.invalidateQueries({ queryKey: PROPERTY_QUERY_KEYS.units(propertyId) });
      
      // Invalidate property details
      queryClient.invalidateQueries({ queryKey: PROPERTY_QUERY_KEYS.detail(propertyId) });
      
      enqueueSnackbar('Unit deleted successfully', { variant: 'success' });
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to delete unit', { variant: 'error' });
    },
  });
}

// 🟢 WORKING: Analytics hooks
export function usePropertyAnalytics(
  propertyId: number, 
  timeRange: AnalyticsTimeRange,
  startDate?: string,
  endDate?: string
) {
  return useQuery({
    queryKey: [...PROPERTY_QUERY_KEYS.analytics(propertyId), timeRange, startDate, endDate],
    queryFn: () => propertyApi.analytics.getPropertyAnalytics(propertyId, timeRange, startDate, endDate),
    enabled: !!propertyId,
    staleTime: 10 * 60 * 1000, // 10 minutes for analytics
    retry: 2,
  });
}

export function usePortfolioSummary() {
  return useQuery({
    queryKey: PROPERTY_QUERY_KEYS.portfolio(),
    queryFn: () => propertyApi.analytics.getPortfolioSummary(),
    staleTime: 10 * 60 * 1000, // 10 minutes
    retry: 2,
  });
}

// 🟢 WORKING: Document management hooks
export function usePropertyDocuments(propertyId: number) {
  return useQuery({
    queryKey: PROPERTY_QUERY_KEYS.documents(propertyId),
    queryFn: () => propertyApi.documents.getDocuments(propertyId),
    enabled: !!propertyId,
    staleTime: 5 * 60 * 1000,
    retry: 2,
  });
}

export function useUploadDocument() {
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();

  return useMutation({
    mutationFn: (data: DocumentUploadRequest) => propertyApi.documents.uploadDocument(data),
    onSuccess: (newDocument) => {
      // Invalidate documents list
      queryClient.invalidateQueries({ 
        queryKey: PROPERTY_QUERY_KEYS.documents(newDocument.propertyId) 
      });
      
      enqueueSnackbar('Document uploaded successfully', { variant: 'success' });
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to upload document', { variant: 'error' });
    },
  });
}

export function useDeleteDocument() {
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();

  return useMutation({
    mutationFn: ({ propertyId, documentId }: { propertyId: number; documentId: number }) => 
      propertyApi.documents.deleteDocument(propertyId, documentId),
    onSuccess: (_, { propertyId }) => {
      // Invalidate documents list
      queryClient.invalidateQueries({ queryKey: PROPERTY_QUERY_KEYS.documents(propertyId) });
      
      enqueueSnackbar('Document deleted successfully', { variant: 'success' });
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to delete document', { variant: 'error' });
    },
  });
}

// 🟢 WORKING: Maintenance hooks
export function useMaintenanceRequests(propertyId: number, unitId?: number) {
  return useQuery({
    queryKey: [...PROPERTY_QUERY_KEYS.maintenance(propertyId), unitId],
    queryFn: () => propertyApi.maintenance.getMaintenanceRequests(propertyId, unitId),
    enabled: !!propertyId,
    staleTime: 2 * 60 * 1000, // 2 minutes for maintenance requests
    retry: 2,
  });
}

export function useCreateMaintenanceRequest() {
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();

  return useMutation({
    mutationFn: (data: MaintenanceRequestCreate) => 
      propertyApi.maintenance.createMaintenanceRequest(data),
    onSuccess: (newRequest) => {
      // Invalidate maintenance requests
      queryClient.invalidateQueries({ 
        queryKey: PROPERTY_QUERY_KEYS.maintenance(newRequest.propertyId) 
      });
      
      enqueueSnackbar('Maintenance request created successfully', { variant: 'success' });
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to create maintenance request', { variant: 'error' });
    },
  });
}

// 🟢 WORKING: Search hooks
export function usePropertySearch(query: string, filters?: PropertyFilters) {
  return useQuery({
    queryKey: [...PROPERTY_QUERY_KEYS.all, 'search', query, filters],
    queryFn: () => propertyApi.search.searchProperties(query, filters),
    enabled: !!query && query.length > 2, // Only search with 3+ characters
    staleTime: 2 * 60 * 1000, // 2 minutes for search results
    retry: 1,
  });
}

export function useSavedSearches() {
  return useQuery({
    queryKey: PROPERTY_QUERY_KEYS.savedSearches(),
    queryFn: () => propertyApi.search.getSavedSearches(),
    staleTime: 10 * 60 * 1000, // 10 minutes
    retry: 2,
  });
}

export function useSaveSearch() {
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();

  return useMutation({
    mutationFn: ({ name, filters }: { name: string; filters: PropertyFilters }) => 
      propertyApi.search.saveSearch(name, filters),
    onSuccess: () => {
      // Invalidate saved searches
      queryClient.invalidateQueries({ queryKey: PROPERTY_QUERY_KEYS.savedSearches() });
      
      enqueueSnackbar('Search saved successfully', { variant: 'success' });
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to save search', { variant: 'error' });
    },
  });
}