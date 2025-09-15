/**
 * Property API Service
 * Handles all property-related API operations with comprehensive error handling
 */

import { AxiosResponse } from 'axios';
import { apiClient } from '../api/clients/axios.client';
import { PROPERTY_ENDPOINTS } from '../api/endpoints';
import {
  Property,
  Unit,
  PropertyImage,
  Amenity,
  PaginatedResponse,
} from '../types/models';
import {
  PropertyListFilters,
  PropertyFormData,
  PropertyImageUpload,
  BulkPropertyOperation,
  BulkOperationResult,
  PropertyExportConfig,
  PropertyValuation,
  ROICalculation,
  PropertyPerformanceMetrics,
  PropertyFinancialSummary,
} from '../types/property.types';

// 🟢 WORKING: Property list and search operations
export class PropertyService {
  
  /**
   * Fetch properties with filtering, sorting, and pagination
   */
  static async getProperties(params?: {
    page?: number;
    pageSize?: number;
    filters?: PropertyListFilters;
    sortBy?: string;
    sortDirection?: 'asc' | 'desc';
  }): Promise<PaginatedResponse<Property>> {
    try {
      const queryParams = new URLSearchParams();
      
      if (params?.page) queryParams.append('page', params.page.toString());
      if (params?.pageSize) queryParams.append('page_size', params.pageSize.toString());
      if (params?.sortBy) queryParams.append('ordering', 
        params.sortDirection === 'desc' ? `-${params.sortBy}` : params.sortBy);
      
      // Add filters
      if (params?.filters) {
        const filters = params.filters;
        
        if (filters.search) queryParams.append('search', filters.search);
        if (filters.propertyType?.length) {
          filters.propertyType.forEach(type => queryParams.append('property_type', type));
        }
        if (filters.status?.length) {
          filters.status.forEach(status => queryParams.append('status', status));
        }
        if (filters.priceRange) {
          if (filters.priceRange.min > 0) {
            queryParams.append('min_price', filters.priceRange.min.toString());
          }
          if (filters.priceRange.max > 0) {
            queryParams.append('max_price', filters.priceRange.max.toString());
          }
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
        if (filters.amenities?.length) {
          filters.amenities.forEach(amenity => queryParams.append('amenities', amenity));
        }
        if (filters.location?.city) {
          queryParams.append('city', filters.location.city);
        }
        if (filters.location?.state) {
          queryParams.append('state', filters.location.state);
        }
        if (filters.yearBuilt) {
          if (filters.yearBuilt.min > 0) {
            queryParams.append('min_year_built', filters.yearBuilt.min.toString());
          }
          if (filters.yearBuilt.max > 0) {
            queryParams.append('max_year_built', filters.yearBuilt.max.toString());
          }
        }
        if (filters.size) {
          if (filters.size.min > 0) {
            queryParams.append('min_size', filters.size.min.toString());
          }
          if (filters.size.max > 0) {
            queryParams.append('max_size', filters.size.max.toString());
          }
          queryParams.append('size_unit', filters.size.unit);
        }
      }
      
      const url = `${PROPERTY_ENDPOINTS.LIST}?${queryParams.toString()}`;
      const response: AxiosResponse<PaginatedResponse<Property>> = await apiClient.get(url);
      return response.data;
    } catch (error) {
      console.error('Error fetching properties:', error);
      throw error;
    }
  }

  /**
   * Get a single property by ID with full details
   */
  static async getProperty(id: string): Promise<Property> {
    try {
      const response: AxiosResponse<Property> = await apiClient.get(
        PROPERTY_ENDPOINTS.DETAIL(id)
      );
      return response.data;
    } catch (error) {
      console.error(`Error fetching property ${id}:`, error);
      throw error;
    }
  }

  /**
   * Create a new property
   */
  static async createProperty(data: PropertyFormData): Promise<Property> {
    try {
      const formData = new FormData();
      
      // Basic property data
      formData.append('name', data.name);
      formData.append('type', data.type);
      formData.append('status', data.status);
      if (data.description) formData.append('description', data.description);
      if (data.yearBuilt) formData.append('year_built', data.yearBuilt.toString());
      
      // Address
      formData.append('address', JSON.stringify(data.address));
      
      // Features and amenities
      formData.append('features', JSON.stringify(data.features));
      formData.append('amenity_ids', JSON.stringify(data.amenityIds));
      formData.append('size', JSON.stringify(data.size));
      
      // Financial details
      if (data.marketValue) formData.append('market_value', JSON.stringify(data.marketValue));
      if (data.purchasePrice) formData.append('purchase_price', JSON.stringify(data.purchasePrice));
      if (data.monthlyInsurance) formData.append('monthly_insurance', JSON.stringify(data.monthlyInsurance));
      if (data.monthlyTaxes) formData.append('monthly_taxes', JSON.stringify(data.monthlyTaxes));
      
      // Handle image uploads
      data.images.forEach((image, index) => {
        if (image.file) {
          formData.append(`images`, image.file);
          formData.append(`image_${index}_caption`, image.caption || '');
          formData.append(`image_${index}_is_primary`, image.isPrimary.toString());
          formData.append(`image_${index}_order`, image.order.toString());
        }
      });
      
      // Handle document uploads
      if (data.documents) {
        data.documents.forEach((doc, index) => {
          formData.append(`documents`, doc.file);
          formData.append(`document_${index}_category`, doc.category);
          formData.append(`document_${index}_is_public`, doc.isPublic.toString());
          if (doc.expirationDate) {
            formData.append(`document_${index}_expiration_date`, doc.expirationDate);
          }
          if (doc.tags) {
            formData.append(`document_${index}_tags`, JSON.stringify(doc.tags));
          }
        });
      }
      
      const response: AxiosResponse<Property> = await apiClient.post(
        PROPERTY_ENDPOINTS.CREATE,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        }
      );
      return response.data;
    } catch (error) {
      console.error('Error creating property:', error);
      throw error;
    }
  }

  /**
   * Update an existing property
   */
  static async updateProperty(id: string, data: Partial<PropertyFormData>): Promise<Property> {
    try {
      const formData = new FormData();
      
      // Only append changed fields
      if (data.name !== undefined) formData.append('name', data.name);
      if (data.type !== undefined) formData.append('type', data.type);
      if (data.status !== undefined) formData.append('status', data.status);
      if (data.description !== undefined) formData.append('description', data.description);
      if (data.yearBuilt !== undefined) formData.append('year_built', data.yearBuilt.toString());
      
      if (data.address) formData.append('address', JSON.stringify(data.address));
      if (data.features) formData.append('features', JSON.stringify(data.features));
      if (data.amenityIds) formData.append('amenity_ids', JSON.stringify(data.amenityIds));
      if (data.size) formData.append('size', JSON.stringify(data.size));
      
      if (data.marketValue) formData.append('market_value', JSON.stringify(data.marketValue));
      if (data.purchasePrice) formData.append('purchase_price', JSON.stringify(data.purchasePrice));
      if (data.monthlyInsurance) formData.append('monthly_insurance', JSON.stringify(data.monthlyInsurance));
      if (data.monthlyTaxes) formData.append('monthly_taxes', JSON.stringify(data.monthlyTaxes));
      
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
      
      const response: AxiosResponse<Property> = await apiClient.patch(
        PROPERTY_ENDPOINTS.UPDATE(id),
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        }
      );
      return response.data;
    } catch (error) {
      console.error(`Error updating property ${id}:`, error);
      throw error;
    }
  }

  /**
   * Delete a property
   */
  static async deleteProperty(id: string): Promise<void> {
    try {
      await apiClient.delete(PROPERTY_ENDPOINTS.DELETE(id));
    } catch (error) {
      console.error(`Error deleting property ${id}:`, error);
      throw error;
    }
  }

  /**
   * Get available amenities for properties
   */
  static async getAmenities(): Promise<Amenity[]> {
    try {
      const response: AxiosResponse<Amenity[]> = await apiClient.get(
        PROPERTY_ENDPOINTS.AMENITIES
      );
      return response.data;
    } catch (error) {
      console.error('Error fetching amenities:', error);
      throw error;
    }
  }

  /**
   * Search properties with advanced filters
   */
  static async searchProperties(params: {
    query: string;
    filters?: PropertyListFilters;
    limit?: number;
  }): Promise<Property[]> {
    try {
      const queryParams = new URLSearchParams();
      queryParams.append('q', params.query);
      if (params.limit) queryParams.append('limit', params.limit.toString());
      
      // Add filters if provided
      if (params.filters) {
        const filters = params.filters;
        if (filters.propertyType?.length) {
          filters.propertyType.forEach(type => queryParams.append('property_type', type));
        }
        if (filters.status?.length) {
          filters.status.forEach(status => queryParams.append('status', status));
        }
      }
      
      const url = `${PROPERTY_ENDPOINTS.SEARCH}?${queryParams.toString()}`;
      const response: AxiosResponse<Property[]> = await apiClient.get(url);
      return response.data;
    } catch (error) {
      console.error('Error searching properties:', error);
      throw error;
    }
  }

  /**
   * Get property availability data
   */
  static async getPropertyAvailability(propertyId?: string): Promise<{
    propertyId: string;
    totalUnits: number;
    availableUnits: number;
    occupiedUnits: number;
    maintenanceUnits: number;
    occupancyRate: number;
  }[]> {
    try {
      const queryParams = new URLSearchParams();
      if (propertyId) queryParams.append('property_id', propertyId);
      
      const url = `${PROPERTY_ENDPOINTS.AVAILABILITY}?${queryParams.toString()}`;
      const response = await apiClient.get(url);
      return response.data;
    } catch (error) {
      console.error('Error fetching property availability:', error);
      throw error;
    }
  }

  /**
   * Bulk operations on properties
   */
  static async bulkOperation(operation: BulkPropertyOperation): Promise<BulkOperationResult> {
    try {
      const response: AxiosResponse<BulkOperationResult> = await apiClient.post(
        `${PROPERTY_ENDPOINTS.LIST}bulk/`,
        operation
      );
      return response.data;
    } catch (error) {
      console.error('Error performing bulk operation:', error);
      throw error;
    }
  }

  /**
   * Export properties data
   */
  static async exportProperties(config: PropertyExportConfig): Promise<Blob> {
    try {
      const response = await apiClient.post(
        PROPERTY_ENDPOINTS.EXPORT,
        config,
        {
          responseType: 'blob',
        }
      );
      return response.data;
    } catch (error) {
      console.error('Error exporting properties:', error);
      throw error;
    }
  }

  /**
   * Import properties from file
   */
  static async importProperties(file: File): Promise<{
    successful: number;
    failed: number;
    errors: Array<{ row: number; error: string }>;
  }> {
    try {
      const formData = new FormData();
      formData.append('file', file);
      
      const response = await apiClient.post(
        PROPERTY_ENDPOINTS.IMPORT,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        }
      );
      return response.data;
    } catch (error) {
      console.error('Error importing properties:', error);
      throw error;
    }
  }

  /**
   * Get property analytics
   */
  static async getPropertyAnalytics(id: string, period?: {
    startDate: string;
    endDate: string;
  }): Promise<PropertyPerformanceMetrics> {
    try {
      const queryParams = new URLSearchParams();
      if (period) {
        queryParams.append('start_date', period.startDate);
        queryParams.append('end_date', period.endDate);
      }
      
      const url = `${PROPERTY_ENDPOINTS.ANALYTICS(id)}?${queryParams.toString()}`;
      const response: AxiosResponse<PropertyPerformanceMetrics> = await apiClient.get(url);
      return response.data;
    } catch (error) {
      console.error(`Error fetching property analytics for ${id}:`, error);
      throw error;
    }
  }

  /**
   * Get property financial summary
   */
  static async getPropertyFinancials(id: string, period?: {
    startDate: string;
    endDate: string;
  }): Promise<PropertyFinancialSummary> {
    try {
      const queryParams = new URLSearchParams();
      if (period) {
        queryParams.append('start_date', period.startDate);
        queryParams.append('end_date', period.endDate);
      }
      
      const url = `${PROPERTY_ENDPOINTS.DETAIL(id)}/financials?${queryParams.toString()}`;
      const response: AxiosResponse<PropertyFinancialSummary> = await apiClient.get(url);
      return response.data;
    } catch (error) {
      console.error(`Error fetching property financials for ${id}:`, error);
      throw error;
    }
  }

  /**
   * Get property valuation
   */
  static async getPropertyValuation(id: string): Promise<PropertyValuation> {
    try {
      const response: AxiosResponse<PropertyValuation> = await apiClient.get(
        `${PROPERTY_ENDPOINTS.DETAIL(id)}/valuation`
      );
      return response.data;
    } catch (error) {
      console.error(`Error fetching property valuation for ${id}:`, error);
      throw error;
    }
  }

  /**
   * Calculate ROI for a property
   */
  static async calculateROI(propertyId: string, params: {
    purchasePrice: number;
    downPayment: number;
    interestRate: number;
    loanTerm: number;
    monthlyRent: number;
    monthlyExpenses: number;
  }): Promise<ROICalculation> {
    try {
      const response: AxiosResponse<ROICalculation> = await apiClient.post(
        `${PROPERTY_ENDPOINTS.DETAIL(propertyId)}/roi`,
        params
      );
      return response.data;
    } catch (error) {
      console.error(`Error calculating ROI for property ${propertyId}:`, error);
      throw error;
    }
  }

  /**
   * Upload property images
   */
  static async uploadPropertyImages(
    propertyId: string, 
    images: PropertyImageUpload[]
  ): Promise<PropertyImage[]> {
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
      
      const response: AxiosResponse<PropertyImage[]> = await apiClient.post(
        `${PROPERTY_ENDPOINTS.DETAIL(propertyId)}/images`,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        }
      );
      return response.data;
    } catch (error) {
      console.error(`Error uploading images for property ${propertyId}:`, error);
      throw error;
    }
  }

  /**
   * Delete property image
   */
  static async deletePropertyImage(propertyId: string, imageId: string): Promise<void> {
    try {
      await apiClient.delete(`${PROPERTY_ENDPOINTS.DETAIL(propertyId)}/images/${imageId}`);
    } catch (error) {
      console.error(`Error deleting image ${imageId} for property ${propertyId}:`, error);
      throw error;
    }
  }

  /**
   * Update image order
   */
  static async updateImageOrder(
    propertyId: string, 
    imageOrders: Array<{ id: string; order: number }>
  ): Promise<void> {
    try {
      await apiClient.patch(
        `${PROPERTY_ENDPOINTS.DETAIL(propertyId)}/images/reorder`,
        { image_orders: imageOrders }
      );
    } catch (error) {
      console.error(`Error updating image order for property ${propertyId}:`, error);
      throw error;
    }
  }
}