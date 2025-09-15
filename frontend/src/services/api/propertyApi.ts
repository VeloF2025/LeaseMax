// 🟢 WORKING: Property API service with comprehensive CRUD operations

import { apiClient } from './axiosConfig';
import type {
  Property,
  Unit,
  PropertyListRequest,
  PropertyCreateRequest,
  PropertyUpdateRequest,
  UnitCreateRequest,
  UnitUpdateRequest,
  PropertyAnalytics,
  PropertyPortfolioSummary,
  BulkPropertyAction,
  ExportOptions,
  SavedSearch,
  MaintenanceRequestCreate,
  MaintenanceRequestUpdate,
  MaintenanceRequest,
  DocumentUploadRequest,
  PropertyDocument,
  PaginatedResponse,
  PropertyFilters,
  AnalyticsTimeRange,
} from '@/types';

// 🟢 WORKING: Property CRUD operations
export const propertyApi = {
  // Get all properties with filtering, sorting, and pagination
  async getProperties(request: PropertyListRequest = {}): Promise<PaginatedResponse<Property>> {
    const params = new URLSearchParams();
    
    if (request.page) params.append('page', request.page.toString());
    if (request.pageSize) params.append('page_size', request.pageSize.toString());
    
    // Add filters
    if (request.filters) {
      Object.entries(request.filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          if (Array.isArray(value)) {
            value.forEach(item => params.append(`${key}[]`, item.toString()));
          } else {
            params.append(key, value.toString());
          }
        }
      });
    }
    
    // Add sorting
    if (request.sort) {
      params.append('ordering', `${request.sort.direction === 'desc' ? '-' : ''}${request.sort.field}`);
    }
    
    // Add include options
    if (request.includeUnits) params.append('include_units', 'true');
    if (request.includeFinancials) params.append('include_financials', 'true');
    if (request.includeImages) params.append('include_images', 'true');
    
    const response = await apiClient.get(`/properties/?${params.toString()}`);
    return response.data;
  },

  // Get single property by ID
  async getProperty(
    id: number, 
    options: {
      includeUnits?: boolean;
      includeFinancials?: boolean;
      includeImages?: boolean;
      includeDocuments?: boolean;
      includeMaintenance?: boolean;
    } = {}
  ): Promise<Property> {
    const params = new URLSearchParams();
    
    Object.entries(options).forEach(([key, value]) => {
      if (value) params.append(key.replace(/([A-Z])/g, '_$1').toLowerCase(), 'true');
    });
    
    const response = await apiClient.get(`/properties/${id}/?${params.toString()}`);
    return response.data;
  },

  // Create new property
  async createProperty(data: PropertyCreateRequest): Promise<Property> {
    const formData = new FormData();
    
    // Add basic property data
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined && value !== null && key !== 'images') {
        if (typeof value === 'object' && !Array.isArray(value)) {
          formData.append(key, JSON.stringify(value));
        } else if (Array.isArray(value)) {
          value.forEach(item => formData.append(`${key}[]`, item.toString()));
        } else {
          formData.append(key, value.toString());
        }
      }
    });
    
    // Add images
    if (data.images && data.images.length > 0) {
      data.images.forEach((image, index) => {
        formData.append(`images[${index}]`, image);
      });
    }
    
    const response = await apiClient.post('/properties/', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  // Update existing property
  async updateProperty(id: number, data: PropertyUpdateRequest): Promise<Property> {
    const formData = new FormData();
    
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined && value !== null && key !== 'images' && key !== 'id') {
        if (typeof value === 'object' && !Array.isArray(value)) {
          formData.append(key, JSON.stringify(value));
        } else if (Array.isArray(value)) {
          value.forEach(item => formData.append(`${key}[]`, item.toString()));
        } else {
          formData.append(key, value.toString());
        }
      }
    });
    
    // Add new images if provided
    if (data.images && data.images.length > 0) {
      data.images.forEach((image, index) => {
        formData.append(`images[${index}]`, image);
      });
    }
    
    const response = await apiClient.put(`/properties/${id}/`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  // Delete property
  async deleteProperty(id: number): Promise<void> {
    await apiClient.delete(`/properties/${id}/`);
  },

  // Duplicate property
  async duplicateProperty(id: number, newName: string): Promise<Property> {
    const response = await apiClient.post(`/properties/${id}/duplicate/`, {
      name: newName,
    });
    return response.data;
  },

  // Bulk actions on properties
  async bulkAction(action: BulkPropertyAction): Promise<void> {
    await apiClient.post('/properties/bulk/', action);
  },

  // Export properties data
  async exportProperties(options: ExportOptions): Promise<Blob> {
    const response = await apiClient.post('/properties/export/', options, {
      responseType: 'blob',
    });
    return response.data;
  },
};

// 🟢 WORKING: Unit management operations
export const unitApi = {
  // Get units for a property
  async getUnits(propertyId: number): Promise<Unit[]> {
    const response = await apiClient.get(`/properties/${propertyId}/units/`);
    return response.data;
  },

  // Get single unit
  async getUnit(propertyId: number, unitId: number): Promise<Unit> {
    const response = await apiClient.get(`/properties/${propertyId}/units/${unitId}/`);
    return response.data;
  },

  // Create new unit
  async createUnit(data: UnitCreateRequest): Promise<Unit> {
    const formData = new FormData();
    
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined && value !== null && key !== 'images') {
        if (Array.isArray(value)) {
          formData.append(key, JSON.stringify(value));
        } else {
          formData.append(key, value.toString());
        }
      }
    });
    
    // Add images
    if (data.images && data.images.length > 0) {
      data.images.forEach((image, index) => {
        formData.append(`images[${index}]`, image);
      });
    }
    
    const response = await apiClient.post(`/properties/${data.propertyId}/units/`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  // Update unit
  async updateUnit(propertyId: number, unitId: number, data: UnitUpdateRequest): Promise<Unit> {
    const formData = new FormData();
    
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined && value !== null && key !== 'images' && key !== 'id' && key !== 'propertyId') {
        if (Array.isArray(value)) {
          formData.append(key, JSON.stringify(value));
        } else {
          formData.append(key, value.toString());
        }
      }
    });
    
    // Add new images if provided
    if (data.images && data.images.length > 0) {
      data.images.forEach((image, index) => {
        formData.append(`images[${index}]`, image);
      });
    }
    
    const response = await apiClient.put(`/properties/${propertyId}/units/${unitId}/`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  // Delete unit
  async deleteUnit(propertyId: number, unitId: number): Promise<void> {
    await apiClient.delete(`/properties/${propertyId}/units/${unitId}/`);
  },

  // Update unit status
  async updateUnitStatus(propertyId: number, unitId: number, status: string): Promise<Unit> {
    const response = await apiClient.patch(`/properties/${propertyId}/units/${unitId}/status/`, {
      status,
    });
    return response.data;
  },
};

// 🟢 WORKING: Property analytics operations
export const analyticsApi = {
  // Get property analytics
  async getPropertyAnalytics(
    propertyId: number, 
    timeRange: AnalyticsTimeRange,
    startDate?: string,
    endDate?: string
  ): Promise<PropertyAnalytics> {
    const params = new URLSearchParams();
    params.append('time_range', timeRange);
    if (startDate) params.append('start_date', startDate);
    if (endDate) params.append('end_date', endDate);
    
    const response = await apiClient.get(`/properties/${propertyId}/analytics/?${params.toString()}`);
    return response.data;
  },

  // Get portfolio summary
  async getPortfolioSummary(): Promise<PropertyPortfolioSummary> {
    const response = await apiClient.get('/properties/portfolio/summary/');
    return response.data;
  },

  // Get comparative analytics
  async getComparativeAnalytics(propertyIds: number[], timeRange: AnalyticsTimeRange): Promise<any> {
    const response = await apiClient.post('/properties/analytics/compare/', {
      property_ids: propertyIds,
      time_range: timeRange,
    });
    return response.data;
  },
};

// 🟢 WORKING: Document management operations
export const documentApi = {
  // Get property documents
  async getDocuments(propertyId: number): Promise<PropertyDocument[]> {
    const response = await apiClient.get(`/properties/${propertyId}/documents/`);
    return response.data;
  },

  // Upload document
  async uploadDocument(data: DocumentUploadRequest): Promise<PropertyDocument> {
    const formData = new FormData();
    formData.append('property_id', data.propertyId.toString());
    formData.append('name', data.name);
    formData.append('type', data.type);
    formData.append('file', data.file);
    if (data.isPublic !== undefined) formData.append('is_public', data.isPublic.toString());
    if (data.expiresAt) formData.append('expires_at', data.expiresAt);
    
    const response = await apiClient.post(`/properties/${data.propertyId}/documents/`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  // Delete document
  async deleteDocument(propertyId: number, documentId: number): Promise<void> {
    await apiClient.delete(`/properties/${propertyId}/documents/${documentId}/`);
  },

  // Download document
  async downloadDocument(propertyId: number, documentId: number): Promise<Blob> {
    const response = await apiClient.get(`/properties/${propertyId}/documents/${documentId}/download/`, {
      responseType: 'blob',
    });
    return response.data;
  },
};

// 🟢 WORKING: Maintenance request operations
export const maintenanceApi = {
  // Get property maintenance requests
  async getMaintenanceRequests(propertyId: number, unitId?: number): Promise<MaintenanceRequest[]> {
    const params = new URLSearchParams();
    if (unitId) params.append('unit_id', unitId.toString());
    
    const response = await apiClient.get(`/properties/${propertyId}/maintenance/?${params.toString()}`);
    return response.data;
  },

  // Create maintenance request
  async createMaintenanceRequest(data: MaintenanceRequestCreate): Promise<MaintenanceRequest> {
    const formData = new FormData();
    
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined && value !== null && key !== 'images') {
        formData.append(key, value.toString());
      }
    });
    
    // Add images
    if (data.images && data.images.length > 0) {
      data.images.forEach((image, index) => {
        formData.append(`images[${index}]`, image);
      });
    }
    
    const response = await apiClient.post(`/properties/${data.propertyId}/maintenance/`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  // Update maintenance request
  async updateMaintenanceRequest(
    propertyId: number, 
    requestId: number, 
    data: MaintenanceRequestUpdate
  ): Promise<MaintenanceRequest> {
    const response = await apiClient.put(`/properties/${propertyId}/maintenance/${requestId}/`, data);
    return response.data;
  },

  // Delete maintenance request
  async deleteMaintenanceRequest(propertyId: number, requestId: number): Promise<void> {
    await apiClient.delete(`/properties/${propertyId}/maintenance/${requestId}/`);
  },
};

// 🟢 WORKING: Search and filter operations
export const searchApi = {
  // Search properties
  async searchProperties(query: string, filters?: PropertyFilters): Promise<Property[]> {
    const params = new URLSearchParams();
    params.append('search', query);
    
    if (filters) {
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          if (Array.isArray(value)) {
            value.forEach(item => params.append(`${key}[]`, item.toString()));
          } else {
            params.append(key, value.toString());
          }
        }
      });
    }
    
    const response = await apiClient.get(`/properties/search/?${params.toString()}`);
    return response.data;
  },

  // Get saved searches
  async getSavedSearches(): Promise<SavedSearch[]> {
    const response = await apiClient.get('/properties/searches/');
    return response.data;
  },

  // Save search
  async saveSearch(name: string, filters: PropertyFilters): Promise<SavedSearch> {
    const response = await apiClient.post('/properties/searches/', {
      name,
      filters,
    });
    return response.data;
  },

  // Delete saved search
  async deleteSavedSearch(id: number): Promise<void> {
    await apiClient.delete(`/properties/searches/${id}/`);
  },
};

export default {
  ...propertyApi,
  units: unitApi,
  analytics: analyticsApi,
  documents: documentApi,
  maintenance: maintenanceApi,
  search: searchApi,
};