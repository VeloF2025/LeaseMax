/**
 * Unit API Service
 * Handles all unit-related API operations with comprehensive error handling
 */

import { AxiosResponse } from 'axios';
import { apiClient } from '../api/clients/axios.client';
import { PROPERTY_ENDPOINTS } from '../api/endpoints';
import { Unit, PaginatedResponse } from '../types/models';
import {
  UnitFormData,
  UnitListFilters,
  BulkUnitOperation,
  BulkOperationResult,
  PropertyImageUpload,
} from '../types/property.types';

// 🟢 WORKING: Unit management operations
export class UnitService {
  
  /**
   * Get all units for a property with filtering and pagination
   */
  static async getUnits(
    propertyId: string,
    params?: {
      page?: number;
      pageSize?: number;
      filters?: UnitListFilters;
      sortBy?: string;
      sortDirection?: 'asc' | 'desc';
    }
  ): Promise<PaginatedResponse<Unit>> {
    try {
      const queryParams = new URLSearchParams();
      
      if (params?.page) queryParams.append('page', params.page.toString());
      if (params?.pageSize) queryParams.append('page_size', params.pageSize.toString());
      if (params?.sortBy) {
        queryParams.append('ordering', 
          params.sortDirection === 'desc' ? `-${params.sortBy}` : params.sortBy);
      }
      
      // Add filters
      if (params?.filters) {
        const filters = params.filters;
        
        if (filters.search) queryParams.append('search', filters.search);
        if (filters.status?.length) {
          filters.status.forEach(status => queryParams.append('status', status));
        }
        if (filters.bedrooms) {
          if (filters.bedrooms.min > 0) {
            queryParams.append('min_bedrooms', filters.bedrooms.min.toString());
          }
          if (filters.bedrooms.max > 0) {
            queryParams.append('max_bedrooms', filters.bedrooms.max.toString());
          }
        }
        if (filters.bathrooms) {
          if (filters.bathrooms.min > 0) {
            queryParams.append('min_bathrooms', filters.bathrooms.min.toString());
          }
          if (filters.bathrooms.max > 0) {
            queryParams.append('max_bathrooms', filters.bathrooms.max.toString());
          }
        }
        if (filters.rentRange) {
          if (filters.rentRange.min > 0) {
            queryParams.append('min_rent', filters.rentRange.min.toString());
          }
          if (filters.rentRange.max > 0) {
            queryParams.append('max_rent', filters.rentRange.max.toString());
          }
        }
        if (filters.floor?.length) {
          filters.floor.forEach(floor => queryParams.append('floor', floor.toString()));
        }
        if (filters.availability !== undefined) {
          queryParams.append('available', filters.availability.toString());
        }
      }
      
      const url = `${PROPERTY_ENDPOINTS.UNITS.LIST(propertyId)}?${queryParams.toString()}`;
      const response: AxiosResponse<PaginatedResponse<Unit>> = await apiClient.get(url);
      return response.data;
    } catch (error) {
      console.error(`Error fetching units for property ${propertyId}:`, error);
      throw error;
    }
  }

  /**
   * Get a single unit by ID
   */
  static async getUnit(propertyId: string, unitId: string): Promise<Unit> {
    try {
      const response: AxiosResponse<Unit> = await apiClient.get(
        PROPERTY_ENDPOINTS.UNITS.DETAIL(propertyId, unitId)
      );
      return response.data;
    } catch (error) {
      console.error(`Error fetching unit ${unitId} for property ${propertyId}:`, error);
      throw error;
    }
  }

  /**
   * Create a new unit
   */
  static async createUnit(propertyId: string, data: UnitFormData): Promise<Unit> {
    try {
      const formData = new FormData();
      
      // Basic unit data
      formData.append('unit_number', data.unitNumber);
      formData.append('bedrooms', data.bedrooms.toString());
      formData.append('bathrooms', data.bathrooms.toString());
      formData.append('status', data.status);
      
      if (data.floor !== undefined) {
        formData.append('floor', data.floor.toString());
      }
      
      // Size and pricing
      formData.append('size', JSON.stringify(data.size));
      formData.append('rent', JSON.stringify(data.rent));
      formData.append('deposit', JSON.stringify(data.deposit));
      
      // Features and amenities
      formData.append('features', JSON.stringify(data.features));
      formData.append('amenities', JSON.stringify(data.amenities));
      
      // Handle image uploads
      data.images.forEach((image, index) => {
        if (image.file) {
          formData.append(`images`, image.file);
          formData.append(`image_${index}_caption`, image.caption || '');
          formData.append(`image_${index}_is_primary`, image.isPrimary.toString());
          formData.append(`image_${index}_order`, image.order.toString());
        }
      });
      
      const response: AxiosResponse<Unit> = await apiClient.post(
        PROPERTY_ENDPOINTS.UNITS.CREATE(propertyId),
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        }
      );
      return response.data;
    } catch (error) {
      console.error(`Error creating unit for property ${propertyId}:`, error);
      throw error;
    }
  }

  /**
   * Update an existing unit
   */
  static async updateUnit(
    propertyId: string, 
    unitId: string, 
    data: Partial<UnitFormData>
  ): Promise<Unit> {
    try {
      const formData = new FormData();
      
      // Only append changed fields
      if (data.unitNumber !== undefined) {
        formData.append('unit_number', data.unitNumber);
      }
      if (data.bedrooms !== undefined) {
        formData.append('bedrooms', data.bedrooms.toString());
      }
      if (data.bathrooms !== undefined) {
        formData.append('bathrooms', data.bathrooms.toString());
      }
      if (data.status !== undefined) {
        formData.append('status', data.status);
      }
      if (data.floor !== undefined) {
        formData.append('floor', data.floor.toString());
      }
      
      if (data.size) formData.append('size', JSON.stringify(data.size));
      if (data.rent) formData.append('rent', JSON.stringify(data.rent));
      if (data.deposit) formData.append('deposit', JSON.stringify(data.deposit));
      if (data.features) formData.append('features', JSON.stringify(data.features));
      if (data.amenities) formData.append('amenities', JSON.stringify(data.amenities));
      
      // Handle image updates
      if (data.images) {
        // Send existing image IDs to keep
        const existingImages = data.images.filter(img => img.isExisting && img.id);
        if (existingImages.length > 0) {
          formData.append('existing_images', JSON.stringify(existingImages.map(img => img.id)));
        }
        
        // Upload new images
        const newImages = data.images.filter(img => !img.isExisting && img.file);
        newImages.forEach((image, index) => {
          if (image.file) {
            formData.append(`new_images`, image.file);
            formData.append(`new_image_${index}_caption`, image.caption || '');
            formData.append(`new_image_${index}_is_primary`, image.isPrimary.toString());
            formData.append(`new_image_${index}_order`, image.order.toString());
          }
        });
      }
      
      const response: AxiosResponse<Unit> = await apiClient.patch(
        PROPERTY_ENDPOINTS.UNITS.UPDATE(propertyId, unitId),
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        }
      );
      return response.data;
    } catch (error) {
      console.error(`Error updating unit ${unitId} for property ${propertyId}:`, error);
      throw error;
    }
  }

  /**
   * Delete a unit
   */
  static async deleteUnit(propertyId: string, unitId: string): Promise<void> {
    try {
      await apiClient.delete(PROPERTY_ENDPOINTS.UNITS.DELETE(propertyId, unitId));
    } catch (error) {
      console.error(`Error deleting unit ${unitId} for property ${propertyId}:`, error);
      throw error;
    }
  }

  /**
   * Bulk create units with template
   */
  static async bulkCreateUnits(
    propertyId: string,
    params: {
      template: UnitFormData;
      count: number;
      startingNumber: string;
      numberPattern: 'sequential' | 'floor_based' | 'custom';
      customNumbers?: string[];
    }
  ): Promise<BulkOperationResult> {
    try {
      const response: AxiosResponse<BulkOperationResult> = await apiClient.post(
        `${PROPERTY_ENDPOINTS.UNITS.LIST(propertyId)}bulk-create/`,
        params
      );
      return response.data;
    } catch (error) {
      console.error(`Error bulk creating units for property ${propertyId}:`, error);
      throw error;
    }
  }

  /**
   * Bulk update units
   */
  static async bulkUpdateUnits(
    propertyId: string,
    operation: BulkUnitOperation
  ): Promise<BulkOperationResult> {
    try {
      const response: AxiosResponse<BulkOperationResult> = await apiClient.post(
        `${PROPERTY_ENDPOINTS.UNITS.LIST(propertyId)}bulk/`,
        operation
      );
      return response.data;
    } catch (error) {
      console.error(`Error performing bulk unit operation for property ${propertyId}:`, error);
      throw error;
    }
  }

  /**
   * Get unit availability calendar
   */
  static async getUnitAvailability(
    propertyId: string,
    unitId?: string,
    dateRange?: {
      startDate: string;
      endDate: string;
    }
  ): Promise<Array<{
    unitId: string;
    unitNumber: string;
    availability: Array<{
      date: string;
      isAvailable: boolean;
      leaseId?: string;
      tenantName?: string;
      checkIn?: string;
      checkOut?: string;
    }>;
  }>> {
    try {
      const queryParams = new URLSearchParams();
      if (unitId) queryParams.append('unit_id', unitId);
      if (dateRange) {
        queryParams.append('start_date', dateRange.startDate);
        queryParams.append('end_date', dateRange.endDate);
      }
      
      const url = `${PROPERTY_ENDPOINTS.UNITS.LIST(propertyId)}availability/?${queryParams.toString()}`;
      const response = await apiClient.get(url);
      return response.data;
    } catch (error) {
      console.error(`Error fetching unit availability for property ${propertyId}:`, error);
      throw error;
    }
  }

  /**
   * Update unit pricing
   */
  static async updateUnitPricing(
    propertyId: string,
    unitId: string,
    pricing: {
      rent: {
        amount: number;
        currency: string;
      };
      deposit: {
        amount: number;
        currency: string;
      };
      effectiveDate: string;
    }
  ): Promise<Unit> {
    try {
      const response: AxiosResponse<Unit> = await apiClient.patch(
        `${PROPERTY_ENDPOINTS.UNITS.DETAIL(propertyId, unitId)}/pricing/`,
        pricing
      );
      return response.data;
    } catch (error) {
      console.error(`Error updating pricing for unit ${unitId}:`, error);
      throw error;
    }
  }

  /**
   * Get unit pricing history
   */
  static async getUnitPricingHistory(
    propertyId: string,
    unitId: string
  ): Promise<Array<{
    id: string;
    rent: {
      amount: number;
      currency: string;
    };
    deposit: {
      amount: number;
      currency: string;
    };
    effectiveDate: string;
    endDate?: string;
    createdBy: string;
    createdAt: string;
  }>> {
    try {
      const response = await apiClient.get(
        `${PROPERTY_ENDPOINTS.UNITS.DETAIL(propertyId, unitId)}/pricing-history/`
      );
      return response.data;
    } catch (error) {
      console.error(`Error fetching pricing history for unit ${unitId}:`, error);
      throw error;
    }
  }

  /**
   * Get unit maintenance history
   */
  static async getUnitMaintenanceHistory(
    propertyId: string,
    unitId: string,
    limit?: number
  ): Promise<Array<{
    id: string;
    title: string;
    category: string;
    priority: string;
    status: string;
    cost?: {
      amount: number;
      currency: string;
    };
    reportedDate: string;
    completedDate?: string;
    assignedTo?: string;
  }>> {
    try {
      const queryParams = new URLSearchParams();
      if (limit) queryParams.append('limit', limit.toString());
      
      const url = `${PROPERTY_ENDPOINTS.UNITS.DETAIL(propertyId, unitId)}/maintenance/?${queryParams.toString()}`;
      const response = await apiClient.get(url);
      return response.data;
    } catch (error) {
      console.error(`Error fetching maintenance history for unit ${unitId}:`, error);
      throw error;
    }
  }

  /**
   * Upload unit images
   */
  static async uploadUnitImages(
    propertyId: string,
    unitId: string,
    images: PropertyImageUpload[]
  ): Promise<Array<{
    id: string;
    url: string;
    thumbnailUrl: string;
    caption?: string;
    isPrimary: boolean;
    order: number;
  }>> {
    try {
      const formData = new FormData();
      
      images.forEach((image, index) => {
        if (image.file) {
          formData.append(`images`, image.file);
          formData.append(`image_${index}_caption`, image.caption || '');
          formData.append(`image_${index}_is_primary`, image.isPrimary.toString());
          formData.append(`image_${index}_order`, image.order.toString());
        }
      });
      
      const response = await apiClient.post(
        `${PROPERTY_ENDPOINTS.UNITS.DETAIL(propertyId, unitId)}/images/`,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        }
      );
      return response.data;
    } catch (error) {
      console.error(`Error uploading images for unit ${unitId}:`, error);
      throw error;
    }
  }

  /**
   * Get similar units (same property, similar characteristics)
   */
  static async getSimilarUnits(
    propertyId: string,
    unitId: string
  ): Promise<Unit[]> {
    try {
      const response: AxiosResponse<Unit[]> = await apiClient.get(
        `${PROPERTY_ENDPOINTS.UNITS.DETAIL(propertyId, unitId)}/similar/`
      );
      return response.data;
    } catch (error) {
      console.error(`Error fetching similar units for unit ${unitId}:`, error);
      throw error;
    }
  }

  /**
   * Copy unit configuration to create new units
   */
  static async copyUnit(
    propertyId: string,
    sourceUnitId: string,
    targetUnitNumbers: string[]
  ): Promise<BulkOperationResult> {
    try {
      const response: AxiosResponse<BulkOperationResult> = await apiClient.post(
        `${PROPERTY_ENDPOINTS.UNITS.DETAIL(propertyId, sourceUnitId)}/copy/`,
        { target_unit_numbers: targetUnitNumbers }
      );
      return response.data;
    } catch (error) {
      console.error(`Error copying unit ${sourceUnitId}:`, error);
      throw error;
    }
  }

  /**
   * Generate unit report
   */
  static async generateUnitReport(
    propertyId: string,
    params: {
      unitIds?: string[];
      includeFinancials: boolean;
      includeMaintenance: boolean;
      includeImages: boolean;
      format: 'pdf' | 'excel' | 'csv';
      dateRange?: {
        startDate: string;
        endDate: string;
      };
    }
  ): Promise<Blob> {
    try {
      const response = await apiClient.post(
        `${PROPERTY_ENDPOINTS.UNITS.LIST(propertyId)}report/`,
        params,
        {
          responseType: 'blob',
        }
      );
      return response.data;
    } catch (error) {
      console.error(`Error generating unit report for property ${propertyId}:`, error);
      throw error;
    }
  }
}