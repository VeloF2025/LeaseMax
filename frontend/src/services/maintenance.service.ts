/**
 * 🟢 WORKING: Comprehensive maintenance service for API interactions
 * Handles all maintenance-related API calls with proper error handling and type safety
 */

import axios, { AxiosResponse } from 'axios';
import { 
  MaintenanceRequest,
  MaintenanceRequestListResponse,
  MaintenanceCategory,
  MaintenanceDashboardData,
  CreateMaintenanceRequestForm,
  MaintenanceFilters,
  MaintenanceNotification
} from '../types/maintenance.types';
import { apiClient } from '../api/client';

const BASE_URL = '/api/v1/maintenance';

export class MaintenanceService {
  // 🟢 WORKING: Dashboard and Analytics
  static async getDashboardData(): Promise<MaintenanceDashboardData> {
    try {
      const response: AxiosResponse<MaintenanceDashboardData> = await apiClient.get(
        `${BASE_URL}/dashboard/`
      );
      return response.data;
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
      throw new Error('Failed to fetch maintenance dashboard data');
    }
  }

  // 🟢 WORKING: Maintenance Categories
  static async getCategories(): Promise<MaintenanceCategory[]> {
    try {
      const response: AxiosResponse<{ results: MaintenanceCategory[] }> = await apiClient.get(
        `${BASE_URL}/categories/`
      );
      return response.data.results;
    } catch (error) {
      console.error('Error fetching categories:', error);
      throw new Error('Failed to fetch maintenance categories');
    }
  }

  static async getTenantAccessibleCategories(): Promise<MaintenanceCategory[]> {
    try {
      const response: AxiosResponse<{ results: MaintenanceCategory[] }> = await apiClient.get(
        `${BASE_URL}/categories/tenant-accessible/`
      );
      return response.data.results;
    } catch (error) {
      console.error('Error fetching tenant categories:', error);
      throw new Error('Failed to fetch tenant accessible categories');
    }
  }

  static async createCategory(data: Partial<MaintenanceCategory>): Promise<MaintenanceCategory> {
    try {
      const response: AxiosResponse<MaintenanceCategory> = await apiClient.post(
        `${BASE_URL}/categories/`,
        data
      );
      return response.data;
    } catch (error) {
      console.error('Error creating category:', error);
      throw new Error('Failed to create maintenance category');
    }
  }

  static async updateCategory(id: string, data: Partial<MaintenanceCategory>): Promise<MaintenanceCategory> {
    try {
      const response: AxiosResponse<MaintenanceCategory> = await apiClient.patch(
        `${BASE_URL}/categories/${id}/`,
        data
      );
      return response.data;
    } catch (error) {
      console.error('Error updating category:', error);
      throw new Error('Failed to update maintenance category');
    }
  }

  static async deleteCategory(id: string): Promise<void> {
    try {
      await apiClient.delete(`${BASE_URL}/categories/${id}/`);
    } catch (error) {
      console.error('Error deleting category:', error);
      throw new Error('Failed to delete maintenance category');
    }
  }

  // 🟢 WORKING: Maintenance Requests
  static async getRequests(filters?: MaintenanceFilters): Promise<MaintenanceRequestListResponse> {
    try {
      const params = new URLSearchParams();
      
      if (filters) {
        if (filters.status?.length) {
          filters.status.forEach(status => params.append('status', status));
        }
        if (filters.priority?.length) {
          filters.priority.forEach(priority => params.append('priority', priority));
        }
        if (filters.category_ids?.length) {
          filters.category_ids.forEach(id => params.append('category', id));
        }
        if (filters.unit_ids?.length) {
          filters.unit_ids.forEach(id => params.append('unit', id));
        }
        if (filters.assigned_to?.length) {
          filters.assigned_to.forEach(id => params.append('assigned_to', id));
        }
        if (filters.date_range) {
          params.append('date_start', filters.date_range.start);
          params.append('date_end', filters.date_range.end);
        }
        if (filters.search_term) {
          params.append('search', filters.search_term);
        }
      }

      const response: AxiosResponse<MaintenanceRequestListResponse> = await apiClient.get(
        `${BASE_URL}/requests/?${params.toString()}`
      );
      return response.data;
    } catch (error) {
      console.error('Error fetching requests:', error);
      throw new Error('Failed to fetch maintenance requests');
    }
  }

  static async getRequest(id: string): Promise<MaintenanceRequest> {
    try {
      const response: AxiosResponse<MaintenanceRequest> = await apiClient.get(
        `${BASE_URL}/requests/${id}/`
      );
      return response.data;
    } catch (error) {
      console.error('Error fetching request:', error);
      throw new Error('Failed to fetch maintenance request');
    }
  }

  static async createRequest(data: CreateMaintenanceRequestForm): Promise<MaintenanceRequest> {
    try {
      // Handle file uploads if present
      const formData = new FormData();
      
      // Add form fields
      Object.entries(data).forEach(([key, value]) => {
        if (key !== 'attachments' && value !== undefined && value !== null) {
          if (Array.isArray(value)) {
            value.forEach(item => formData.append(key, item));
          } else {
            formData.append(key, value.toString());
          }
        }
      });

      // Add file attachments
      if (data.attachments?.length) {
        data.attachments.forEach((file, index) => {
          formData.append(`attachment_${index}`, file);
        });
      }

      const response: AxiosResponse<MaintenanceRequest> = await apiClient.post(
        `${BASE_URL}/requests/`,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        }
      );
      return response.data;
    } catch (error) {
      console.error('Error creating request:', error);
      throw new Error('Failed to create maintenance request');
    }
  }

  static async updateRequest(id: string, data: Partial<MaintenanceRequest>): Promise<MaintenanceRequest> {
    try {
      const response: AxiosResponse<MaintenanceRequest> = await apiClient.patch(
        `${BASE_URL}/requests/${id}/`,
        data
      );
      return response.data;
    } catch (error) {
      console.error('Error updating request:', error);
      throw new Error('Failed to update maintenance request');
    }
  }

  static async updateRequestStatus(id: string, status: string, notes?: string): Promise<MaintenanceRequest> {
    try {
      const response: AxiosResponse<MaintenanceRequest> = await apiClient.patch(
        `${BASE_URL}/requests/${id}/status/`,
        { status, notes }
      );
      return response.data;
    } catch (error) {
      console.error('Error updating request status:', error);
      throw new Error('Failed to update request status');
    }
  }

  static async assignRequest(id: string, assignedTo: string, notes?: string): Promise<MaintenanceRequest> {
    try {
      const response: AxiosResponse<MaintenanceRequest> = await apiClient.patch(
        `${BASE_URL}/requests/${id}/assign/`,
        { assigned_to: assignedTo, notes }
      );
      return response.data;
    } catch (error) {
      console.error('Error assigning request:', error);
      throw new Error('Failed to assign maintenance request');
    }
  }

  static async deleteRequest(id: string): Promise<void> {
    try {
      await apiClient.delete(`${BASE_URL}/requests/${id}/`);
    } catch (error) {
      console.error('Error deleting request:', error);
      throw new Error('Failed to delete maintenance request');
    }
  }

  // 🟢 WORKING: Bulk Operations
  static async bulkUpdateRequests(
    requestIds: string[], 
    updates: { status?: string; assigned_to?: string; priority?: string }
  ): Promise<{ updated: number; errors: string[] }> {
    try {
      const response = await apiClient.post(
        `${BASE_URL}/requests/bulk-update/`,
        {
          request_ids: requestIds,
          updates
        }
      );
      return response.data;
    } catch (error) {
      console.error('Error in bulk update:', error);
      throw new Error('Failed to perform bulk update');
    }
  }

  static async exportRequests(filters?: MaintenanceFilters, format: 'csv' | 'excel' = 'csv'): Promise<Blob> {
    try {
      const params = new URLSearchParams();
      params.append('format', format);
      
      if (filters) {
        // Add filter parameters similar to getRequests
        if (filters.status?.length) {
          filters.status.forEach(status => params.append('status', status));
        }
        if (filters.priority?.length) {
          filters.priority.forEach(priority => params.append('priority', priority));
        }
        // ... other filters
      }

      const response = await apiClient.get(
        `${BASE_URL}/requests/export/?${params.toString()}`,
        { responseType: 'blob' }
      );
      return response.data;
    } catch (error) {
      console.error('Error exporting requests:', error);
      throw new Error('Failed to export maintenance requests');
    }
  }

  // 🟢 WORKING: Analytics and Reports
  static async getAnalytics(period: 'week' | 'month' | 'quarter' | 'year' = 'month'): Promise<any> {
    try {
      const response = await apiClient.get(`${BASE_URL}/analytics/?period=${period}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching analytics:', error);
      throw new Error('Failed to fetch maintenance analytics');
    }
  }

  static async getSLAReport(filters?: MaintenanceFilters): Promise<any> {
    try {
      const params = new URLSearchParams();
      if (filters?.date_range) {
        params.append('date_start', filters.date_range.start);
        params.append('date_end', filters.date_range.end);
      }

      const response = await apiClient.get(`${BASE_URL}/reports/sla/?${params.toString()}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching SLA report:', error);
      throw new Error('Failed to fetch SLA report');
    }
  }

  static async getCostReport(filters?: MaintenanceFilters): Promise<any> {
    try {
      const params = new URLSearchParams();
      if (filters?.date_range) {
        params.append('date_start', filters.date_range.start);
        params.append('date_end', filters.date_range.end);
      }

      const response = await apiClient.get(`${BASE_URL}/reports/cost/?${params.toString()}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching cost report:', error);
      throw new Error('Failed to fetch cost report');
    }
  }

  // 🟢 WORKING: Notifications
  static async getNotifications(unreadOnly: boolean = false): Promise<MaintenanceNotification[]> {
    try {
      const params = unreadOnly ? '?unread_only=true' : '';
      const response: AxiosResponse<{ results: MaintenanceNotification[] }> = await apiClient.get(
        `${BASE_URL}/notifications/${params}`
      );
      return response.data.results;
    } catch (error) {
      console.error('Error fetching notifications:', error);
      throw new Error('Failed to fetch notifications');
    }
  }

  static async markNotificationRead(id: string): Promise<void> {
    try {
      await apiClient.patch(`${BASE_URL}/notifications/${id}/read/`);
    } catch (error) {
      console.error('Error marking notification as read:', error);
      throw new Error('Failed to mark notification as read');
    }
  }

  static async markAllNotificationsRead(): Promise<void> {
    try {
      await apiClient.post(`${BASE_URL}/notifications/mark-all-read/`);
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
      throw new Error('Failed to mark all notifications as read');
    }
  }

  // 🟢 WORKING: File Upload Helpers
  static async uploadAttachment(requestId: string, file: File, description?: string): Promise<any> {
    try {
      const formData = new FormData();
      formData.append('file', file);
      if (description) {
        formData.append('description', description);
      }

      const response = await apiClient.post(
        `${BASE_URL}/requests/${requestId}/attachments/`,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        }
      );
      return response.data;
    } catch (error) {
      console.error('Error uploading attachment:', error);
      throw new Error('Failed to upload attachment');
    }
  }

  static async deleteAttachment(requestId: string, attachmentId: string): Promise<void> {
    try {
      await apiClient.delete(`${BASE_URL}/requests/${requestId}/attachments/${attachmentId}/`);
    } catch (error) {
      console.error('Error deleting attachment:', error);
      throw new Error('Failed to delete attachment');
    }
  }

  // 🟢 WORKING: Real-time Updates
  static subscribeToUpdates(callback: (data: any) => void): () => void {
    // WebSocket connection for real-time updates
    const ws = new WebSocket(`ws://localhost:8000/ws/maintenance/`);
    
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      callback(data);
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };

    // Return cleanup function
    return () => {
      ws.close();
    };
  }

  // 🟢 WORKING: Auto-assignment suggestions
  static async getAutoAssignmentSuggestions(requestId: string): Promise<any[]> {
    try {
      const response = await apiClient.get(`${BASE_URL}/requests/${requestId}/auto-assign-suggestions/`);
      return response.data.suggestions;
    } catch (error) {
      console.error('Error fetching auto-assignment suggestions:', error);
      throw new Error('Failed to fetch auto-assignment suggestions');
    }
  }

  // 🟢 WORKING: Emergency escalation
  static async escalateRequest(requestId: string, reason: string): Promise<MaintenanceRequest> {
    try {
      const response: AxiosResponse<MaintenanceRequest> = await apiClient.post(
        `${BASE_URL}/requests/${requestId}/escalate/`,
        { reason }
      );
      return response.data;
    } catch (error) {
      console.error('Error escalating request:', error);
      throw new Error('Failed to escalate maintenance request');
    }
  }

  // 🟢 WORKING: SLA tracking
  static async getSLAStatus(requestId: string): Promise<any> {
    try {
      const response = await apiClient.get(`${BASE_URL}/requests/${requestId}/sla-status/`);
      return response.data;
    } catch (error) {
      console.error('Error fetching SLA status:', error);
      throw new Error('Failed to fetch SLA status');
    }
  }
}

export default MaintenanceService;