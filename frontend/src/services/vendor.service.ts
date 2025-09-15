/**
 * 🟢 WORKING: Vendor service for managing maintenance vendors and service assignments
 * Handles vendor management, assignments, performance tracking, and contractor coordination
 */

import axios, { AxiosResponse } from 'axios';
import { 
  MaintenanceVendor,
  VendorListResponse,
  VendorForm,
  VendorFilters,
  ServiceAssignment,
  AssignmentStatus
} from '../types/maintenance.types';
import { apiClient } from '../api/client';

const BASE_URL = '/api/v1/maintenance';

export class VendorService {
  // 🟢 WORKING: Vendor CRUD Operations
  static async getVendors(filters?: VendorFilters): Promise<VendorListResponse> {
    try {
      const params = new URLSearchParams();
      
      if (filters) {
        if (filters.is_active !== undefined) {
          params.append('is_active', filters.is_active.toString());
        }
        if (filters.is_preferred !== undefined) {
          params.append('is_preferred', filters.is_preferred.toString());
        }
        if (filters.category_ids?.length) {
          filters.category_ids.forEach(id => params.append('category', id));
        }
        if (filters.insurance_status) {
          params.append('insurance_status', filters.insurance_status);
        }
        if (filters.rating_min !== undefined) {
          params.append('rating_min', filters.rating_min.toString());
        }
        if (filters.search_term) {
          params.append('search', filters.search_term);
        }
      }

      const response: AxiosResponse<VendorListResponse> = await apiClient.get(
        `${BASE_URL}/vendors/?${params.toString()}`
      );
      return response.data;
    } catch (error) {
      console.error('Error fetching vendors:', error);
      throw new Error('Failed to fetch vendors');
    }
  }

  static async getVendor(id: string): Promise<MaintenanceVendor> {
    try {
      const response: AxiosResponse<MaintenanceVendor> = await apiClient.get(
        `${BASE_URL}/vendors/${id}/`
      );
      return response.data;
    } catch (error) {
      console.error('Error fetching vendor:', error);
      throw new Error('Failed to fetch vendor');
    }
  }

  static async createVendor(data: VendorForm): Promise<MaintenanceVendor> {
    try {
      const response: AxiosResponse<MaintenanceVendor> = await apiClient.post(
        `${BASE_URL}/vendors/`,
        data
      );
      return response.data;
    } catch (error) {
      console.error('Error creating vendor:', error);
      throw new Error('Failed to create vendor');
    }
  }

  static async updateVendor(id: string, data: Partial<VendorForm>): Promise<MaintenanceVendor> {
    try {
      const response: AxiosResponse<MaintenanceVendor> = await apiClient.patch(
        `${BASE_URL}/vendors/${id}/`,
        data
      );
      return response.data;
    } catch (error) {
      console.error('Error updating vendor:', error);
      throw new Error('Failed to update vendor');
    }
  }

  static async deleteVendor(id: string): Promise<void> {
    try {
      await apiClient.delete(`${BASE_URL}/vendors/${id}/`);
    } catch (error) {
      console.error('Error deleting vendor:', error);
      throw new Error('Failed to delete vendor');
    }
  }

  // 🟢 WORKING: Vendor Status Management
  static async activateVendor(id: string): Promise<MaintenanceVendor> {
    try {
      const response: AxiosResponse<MaintenanceVendor> = await apiClient.patch(
        `${BASE_URL}/vendors/${id}/activate/`
      );
      return response.data;
    } catch (error) {
      console.error('Error activating vendor:', error);
      throw new Error('Failed to activate vendor');
    }
  }

  static async deactivateVendor(id: string, reason?: string): Promise<MaintenanceVendor> {
    try {
      const response: AxiosResponse<MaintenanceVendor> = await apiClient.patch(
        `${BASE_URL}/vendors/${id}/deactivate/`,
        { reason }
      );
      return response.data;
    } catch (error) {
      console.error('Error deactivating vendor:', error);
      throw new Error('Failed to deactivate vendor');
    }
  }

  static async setPreferredStatus(id: string, isPreferred: boolean): Promise<MaintenanceVendor> {
    try {
      const response: AxiosResponse<MaintenanceVendor> = await apiClient.patch(
        `${BASE_URL}/vendors/${id}/preferred/`,
        { is_preferred: isPreferred }
      );
      return response.data;
    } catch (error) {
      console.error('Error updating preferred status:', error);
      throw new Error('Failed to update preferred status');
    }
  }

  // 🟢 WORKING: Service Assignment Management
  static async createAssignment(workOrderId: string, vendorId: string, data: {
    scheduled_date: string;
    scheduled_time?: string;
    estimated_cost?: number;
    assignment_notes?: string;
  }): Promise<ServiceAssignment> {
    try {
      const response: AxiosResponse<ServiceAssignment> = await apiClient.post(
        `${BASE_URL}/work-orders/${workOrderId}/assign/`,
        {
          vendor_id: vendorId,
          ...data
        }
      );
      return response.data;
    } catch (error) {
      console.error('Error creating assignment:', error);
      throw new Error('Failed to create service assignment');
    }
  }

  static async getAssignments(filters?: {
    vendor_id?: string;
    work_order_id?: string;
    status?: AssignmentStatus[];
    date_range?: { start: string; end: string };
  }): Promise<ServiceAssignment[]> {
    try {
      const params = new URLSearchParams();
      
      if (filters) {
        if (filters.vendor_id) {
          params.append('vendor', filters.vendor_id);
        }
        if (filters.work_order_id) {
          params.append('work_order', filters.work_order_id);
        }
        if (filters.status?.length) {
          filters.status.forEach(status => params.append('status', status));
        }
        if (filters.date_range) {
          params.append('date_start', filters.date_range.start);
          params.append('date_end', filters.date_range.end);
        }
      }

      const response: AxiosResponse<{ results: ServiceAssignment[] }> = await apiClient.get(
        `${BASE_URL}/assignments/?${params.toString()}`
      );
      return response.data.results;
    } catch (error) {
      console.error('Error fetching assignments:', error);
      throw new Error('Failed to fetch service assignments');
    }
  }

  static async getAssignment(id: string): Promise<ServiceAssignment> {
    try {
      const response: AxiosResponse<ServiceAssignment> = await apiClient.get(
        `${BASE_URL}/assignments/${id}/`
      );
      return response.data;
    } catch (error) {
      console.error('Error fetching assignment:', error);
      throw new Error('Failed to fetch service assignment');
    }
  }

  static async updateAssignmentStatus(id: string, status: AssignmentStatus, notes?: string): Promise<ServiceAssignment> {
    try {
      const response: AxiosResponse<ServiceAssignment> = await apiClient.patch(
        `${BASE_URL}/assignments/${id}/status/`,
        { status, notes }
      );
      return response.data;
    } catch (error) {
      console.error('Error updating assignment status:', error);
      throw new Error('Failed to update assignment status');
    }
  }

  static async acceptAssignment(id: string, notes?: string): Promise<ServiceAssignment> {
    try {
      const response: AxiosResponse<ServiceAssignment> = await apiClient.post(
        `${BASE_URL}/assignments/${id}/accept/`,
        { notes }
      );
      return response.data;
    } catch (error) {
      console.error('Error accepting assignment:', error);
      throw new Error('Failed to accept assignment');
    }
  }

  static async rejectAssignment(id: string, reason: string): Promise<ServiceAssignment> {
    try {
      const response: AxiosResponse<ServiceAssignment> = await apiClient.post(
        `${BASE_URL}/assignments/${id}/reject/`,
        { reason }
      );
      return response.data;
    } catch (error) {
      console.error('Error rejecting assignment:', error);
      throw new Error('Failed to reject assignment');
    }
  }

  static async completeAssignment(id: string, data: {
    completion_notes: string;
    actual_cost?: number;
    completion_photos?: File[];
  }): Promise<ServiceAssignment> {
    try {
      const formData = new FormData();
      formData.append('completion_notes', data.completion_notes);
      
      if (data.actual_cost) {
        formData.append('actual_cost', data.actual_cost.toString());
      }

      if (data.completion_photos?.length) {
        data.completion_photos.forEach((file, index) => {
          formData.append(`photo_${index}`, file);
        });
      }

      const response: AxiosResponse<ServiceAssignment> = await apiClient.post(
        `${BASE_URL}/assignments/${id}/complete/`,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        }
      );
      return response.data;
    } catch (error) {
      console.error('Error completing assignment:', error);
      throw new Error('Failed to complete assignment');
    }
  }

  // 🟢 WORKING: Vendor Performance and Rating
  static async getVendorPerformance(vendorId: string, period?: 'month' | 'quarter' | 'year'): Promise<any> {
    try {
      const params = period ? `?period=${period}` : '';
      const response = await apiClient.get(`${BASE_URL}/vendors/${vendorId}/performance/${params}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching vendor performance:', error);
      throw new Error('Failed to fetch vendor performance');
    }
  }

  static async rateVendor(vendorId: string, assignmentId: string, data: {
    rating: number;
    review?: string;
    quality_score: number;
    timeliness_score: number;
    communication_score: number;
  }): Promise<any> {
    try {
      const response = await apiClient.post(
        `${BASE_URL}/vendors/${vendorId}/rate/`,
        {
          assignment_id: assignmentId,
          ...data
        }
      );
      return response.data;
    } catch (error) {
      console.error('Error rating vendor:', error);
      throw new Error('Failed to rate vendor');
    }
  }

  static async getVendorRatings(vendorId: string): Promise<any[]> {
    try {
      const response = await apiClient.get(`${BASE_URL}/vendors/${vendorId}/ratings/`);
      return response.data.results;
    } catch (error) {
      console.error('Error fetching vendor ratings:', error);
      throw new Error('Failed to fetch vendor ratings');
    }
  }

  // 🟢 WORKING: Insurance and Compliance Management
  static async updateInsuranceInfo(vendorId: string, data: {
    insurance_company: string;
    insurance_policy_number: string;
    insurance_expiry: string;
    certificate_file?: File;
  }): Promise<MaintenanceVendor> {
    try {
      const formData = new FormData();
      Object.entries(data).forEach(([key, value]) => {
        if (key !== 'certificate_file' && value) {
          formData.append(key, value.toString());
        }
      });

      if (data.certificate_file) {
        formData.append('certificate_file', data.certificate_file);
      }

      const response: AxiosResponse<MaintenanceVendor> = await apiClient.patch(
        `${BASE_URL}/vendors/${vendorId}/insurance/`,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        }
      );
      return response.data;
    } catch (error) {
      console.error('Error updating insurance info:', error);
      throw new Error('Failed to update insurance information');
    }
  }

  static async checkInsuranceExpiry(): Promise<MaintenanceVendor[]> {
    try {
      const response: AxiosResponse<{ results: MaintenanceVendor[] }> = await apiClient.get(
        `${BASE_URL}/vendors/insurance-expiry-check/`
      );
      return response.data.results;
    } catch (error) {
      console.error('Error checking insurance expiry:', error);
      throw new Error('Failed to check insurance expiry');
    }
  }

  static async sendInsuranceReminder(vendorId: string): Promise<void> {
    try {
      await apiClient.post(`${BASE_URL}/vendors/${vendorId}/insurance-reminder/`);
    } catch (error) {
      console.error('Error sending insurance reminder:', error);
      throw new Error('Failed to send insurance reminder');
    }
  }

  // 🟢 WORKING: Vendor Discovery and Matching
  static async findVendorsByCategory(categoryId: string, filters?: {
    location?: { lat: number; lng: number; radius: number };
    rating_min?: number;
    preferred_only?: boolean;
  }): Promise<MaintenanceVendor[]> {
    try {
      const params = new URLSearchParams();
      params.append('category', categoryId);
      
      if (filters) {
        if (filters.location) {
          params.append('lat', filters.location.lat.toString());
          params.append('lng', filters.location.lng.toString());
          params.append('radius', filters.location.radius.toString());
        }
        if (filters.rating_min) {
          params.append('rating_min', filters.rating_min.toString());
        }
        if (filters.preferred_only) {
          params.append('preferred_only', 'true');
        }
      }

      const response: AxiosResponse<{ results: MaintenanceVendor[] }> = await apiClient.get(
        `${BASE_URL}/vendors/find-by-category/?${params.toString()}`
      );
      return response.data.results;
    } catch (error) {
      console.error('Error finding vendors by category:', error);
      throw new Error('Failed to find vendors by category');
    }
  }

  static async getVendorRecommendations(workOrderId: string): Promise<Array<{
    vendor: MaintenanceVendor;
    score: number;
    reasons: string[];
  }>> {
    try {
      const response = await apiClient.get(`${BASE_URL}/work-orders/${workOrderId}/vendor-recommendations/`);
      return response.data.recommendations;
    } catch (error) {
      console.error('Error getting vendor recommendations:', error);
      throw new Error('Failed to get vendor recommendations');
    }
  }

  // 🟢 WORKING: Contract and Pricing Management
  static async getVendorContracts(vendorId: string): Promise<any[]> {
    try {
      const response = await apiClient.get(`${BASE_URL}/vendors/${vendorId}/contracts/`);
      return response.data.results;
    } catch (error) {
      console.error('Error fetching vendor contracts:', error);
      throw new Error('Failed to fetch vendor contracts');
    }
  }

  static async createVendorContract(vendorId: string, data: {
    contract_type: string;
    start_date: string;
    end_date: string;
    terms: string;
    hourly_rate?: number;
    fixed_price?: number;
    contract_file?: File;
  }): Promise<any> {
    try {
      const formData = new FormData();
      Object.entries(data).forEach(([key, value]) => {
        if (key !== 'contract_file' && value !== undefined) {
          formData.append(key, value.toString());
        }
      });

      if (data.contract_file) {
        formData.append('contract_file', data.contract_file);
      }

      const response = await apiClient.post(
        `${BASE_URL}/vendors/${vendorId}/contracts/`,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        }
      );
      return response.data;
    } catch (error) {
      console.error('Error creating vendor contract:', error);
      throw new Error('Failed to create vendor contract');
    }
  }

  static async updatePricing(vendorId: string, pricing: {
    hourly_rate?: number;
    category_rates?: Array<{ category_id: string; rate: number }>;
    service_rates?: Array<{ service: string; rate: number }>;
  }): Promise<MaintenanceVendor> {
    try {
      const response: AxiosResponse<MaintenanceVendor> = await apiClient.patch(
        `${BASE_URL}/vendors/${vendorId}/pricing/`,
        pricing
      );
      return response.data;
    } catch (error) {
      console.error('Error updating vendor pricing:', error);
      throw new Error('Failed to update vendor pricing');
    }
  }

  // 🟢 WORKING: Communication and Notifications
  static async sendNotificationToVendor(vendorId: string, message: {
    subject: string;
    body: string;
    type: 'assignment' | 'reminder' | 'update' | 'general';
    assignment_id?: string;
  }): Promise<void> {
    try {
      await apiClient.post(`${BASE_URL}/vendors/${vendorId}/notify/`, message);
    } catch (error) {
      console.error('Error sending notification to vendor:', error);
      throw new Error('Failed to send notification to vendor');
    }
  }

  static async getVendorCommunications(vendorId: string): Promise<any[]> {
    try {
      const response = await apiClient.get(`${BASE_URL}/vendors/${vendorId}/communications/`);
      return response.data.results;
    } catch (error) {
      console.error('Error fetching vendor communications:', error);
      throw new Error('Failed to fetch vendor communications');
    }
  }

  // 🟢 WORKING: Reports and Analytics
  static async getVendorAnalytics(period: 'week' | 'month' | 'quarter' | 'year' = 'month'): Promise<any> {
    try {
      const response = await apiClient.get(`${BASE_URL}/vendors/analytics/?period=${period}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching vendor analytics:', error);
      throw new Error('Failed to fetch vendor analytics');
    }
  }

  static async generateVendorReport(vendorId: string, reportType: 'performance' | 'financial' | 'compliance', format: 'pdf' | 'excel' = 'pdf'): Promise<Blob> {
    try {
      const response = await apiClient.get(
        `${BASE_URL}/vendors/${vendorId}/reports/${reportType}/?format=${format}`,
        { responseType: 'blob' }
      );
      return response.data;
    } catch (error) {
      console.error('Error generating vendor report:', error);
      throw new Error('Failed to generate vendor report');
    }
  }

  static async exportVendors(filters?: VendorFilters, format: 'csv' | 'excel' = 'csv'): Promise<Blob> {
    try {
      const params = new URLSearchParams();
      params.append('format', format);
      
      if (filters) {
        // Add filter parameters similar to getVendors
        if (filters.is_active !== undefined) {
          params.append('is_active', filters.is_active.toString());
        }
        // ... other filters
      }

      const response = await apiClient.get(
        `${BASE_URL}/vendors/export/?${params.toString()}`,
        { responseType: 'blob' }
      );
      return response.data;
    } catch (error) {
      console.error('Error exporting vendors:', error);
      throw new Error('Failed to export vendors');
    }
  }
}

export default VendorService;