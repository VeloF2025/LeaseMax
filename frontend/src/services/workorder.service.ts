/**
 * 🟢 WORKING: Work Order service for managing work order operations
 * Handles work order creation, assignment, tracking, and completion
 */

import axios, { AxiosResponse } from 'axios';
import { 
  WorkOrder,
  WorkOrderListResponse,
  CreateWorkOrderForm,
  WorkOrderFilters,
  LaborEntry,
  WorkOrderPart,
  TechnicianSchedule,
  WorkOrderStatus
} from '../types/maintenance.types';
import { apiClient } from '../api/client';

const BASE_URL = '/api/v1/maintenance';

export class WorkOrderService {
  // 🟢 WORKING: Work Order CRUD Operations
  static async getWorkOrders(filters?: WorkOrderFilters): Promise<WorkOrderListResponse> {
    try {
      const params = new URLSearchParams();
      
      if (filters) {
        if (filters.status?.length) {
          filters.status.forEach(status => params.append('status', status));
        }
        if (filters.assigned_to?.length) {
          filters.assigned_to.forEach(id => params.append('assigned_to', id));
        }
        if (filters.due_date_range) {
          params.append('due_date_start', filters.due_date_range.start);
          params.append('due_date_end', filters.due_date_range.end);
        }
        if (filters.cost_range) {
          params.append('cost_min', filters.cost_range.min.toString());
          params.append('cost_max', filters.cost_range.max.toString());
        }
        if (filters.search_term) {
          params.append('search', filters.search_term);
        }
      }

      const response: AxiosResponse<WorkOrderListResponse> = await apiClient.get(
        `${BASE_URL}/work-orders/?${params.toString()}`
      );
      return response.data;
    } catch (error) {
      console.error('Error fetching work orders:', error);
      throw new Error('Failed to fetch work orders');
    }
  }

  static async getWorkOrder(id: string): Promise<WorkOrder> {
    try {
      const response: AxiosResponse<WorkOrder> = await apiClient.get(
        `${BASE_URL}/work-orders/${id}/`
      );
      return response.data;
    } catch (error) {
      console.error('Error fetching work order:', error);
      throw new Error('Failed to fetch work order');
    }
  }

  static async createWorkOrder(data: CreateWorkOrderForm): Promise<WorkOrder> {
    try {
      const response: AxiosResponse<WorkOrder> = await apiClient.post(
        `${BASE_URL}/work-orders/`,
        data
      );
      return response.data;
    } catch (error) {
      console.error('Error creating work order:', error);
      throw new Error('Failed to create work order');
    }
  }

  static async updateWorkOrder(id: string, data: Partial<WorkOrder>): Promise<WorkOrder> {
    try {
      const response: AxiosResponse<WorkOrder> = await apiClient.patch(
        `${BASE_URL}/work-orders/${id}/`,
        data
      );
      return response.data;
    } catch (error) {
      console.error('Error updating work order:', error);
      throw new Error('Failed to update work order');
    }
  }

  static async deleteWorkOrder(id: string): Promise<void> {
    try {
      await apiClient.delete(`${BASE_URL}/work-orders/${id}/`);
    } catch (error) {
      console.error('Error deleting work order:', error);
      throw new Error('Failed to delete work order');
    }
  }

  // 🟢 WORKING: Status Management
  static async updateStatus(id: string, status: WorkOrderStatus, notes?: string): Promise<WorkOrder> {
    try {
      const response: AxiosResponse<WorkOrder> = await apiClient.patch(
        `${BASE_URL}/work-orders/${id}/status/`,
        { status, notes }
      );
      return response.data;
    } catch (error) {
      console.error('Error updating work order status:', error);
      throw new Error('Failed to update work order status');
    }
  }

  static async startWork(id: string): Promise<WorkOrder> {
    try {
      const response: AxiosResponse<WorkOrder> = await apiClient.post(
        `${BASE_URL}/work-orders/${id}/start/`
      );
      return response.data;
    } catch (error) {
      console.error('Error starting work order:', error);
      throw new Error('Failed to start work order');
    }
  }

  static async completeWork(id: string, completionNotes: string, actualCost?: number): Promise<WorkOrder> {
    try {
      const response: AxiosResponse<WorkOrder> = await apiClient.post(
        `${BASE_URL}/work-orders/${id}/complete/`,
        {
          completion_notes: completionNotes,
          actual_cost: actualCost
        }
      );
      return response.data;
    } catch (error) {
      console.error('Error completing work order:', error);
      throw new Error('Failed to complete work order');
    }
  }

  // 🟢 WORKING: Parts and Materials Management
  static async addPart(workOrderId: string, part: Omit<WorkOrderPart, 'id' | 'work_order' | 'created_at' | 'updated_at'>): Promise<WorkOrderPart> {
    try {
      const response: AxiosResponse<WorkOrderPart> = await apiClient.post(
        `${BASE_URL}/work-orders/${workOrderId}/parts/`,
        part
      );
      return response.data;
    } catch (error) {
      console.error('Error adding part:', error);
      throw new Error('Failed to add part to work order');
    }
  }

  static async updatePart(workOrderId: string, partId: string, updates: Partial<WorkOrderPart>): Promise<WorkOrderPart> {
    try {
      const response: AxiosResponse<WorkOrderPart> = await apiClient.patch(
        `${BASE_URL}/work-orders/${workOrderId}/parts/${partId}/`,
        updates
      );
      return response.data;
    } catch (error) {
      console.error('Error updating part:', error);
      throw new Error('Failed to update part');
    }
  }

  static async deletePart(workOrderId: string, partId: string): Promise<void> {
    try {
      await apiClient.delete(`${BASE_URL}/work-orders/${workOrderId}/parts/${partId}/`);
    } catch (error) {
      console.error('Error deleting part:', error);
      throw new Error('Failed to delete part');
    }
  }

  static async getParts(workOrderId: string): Promise<WorkOrderPart[]> {
    try {
      const response: AxiosResponse<{ results: WorkOrderPart[] }> = await apiClient.get(
        `${BASE_URL}/work-orders/${workOrderId}/parts/`
      );
      return response.data.results;
    } catch (error) {
      console.error('Error fetching parts:', error);
      throw new Error('Failed to fetch work order parts');
    }
  }

  // 🟢 WORKING: Labor Tracking
  static async addLaborEntry(workOrderId: string, labor: Omit<LaborEntry, 'id' | 'work_order' | 'created_at' | 'updated_at'>): Promise<LaborEntry> {
    try {
      const response: AxiosResponse<LaborEntry> = await apiClient.post(
        `${BASE_URL}/work-orders/${workOrderId}/labor/`,
        labor
      );
      return response.data;
    } catch (error) {
      console.error('Error adding labor entry:', error);
      throw new Error('Failed to add labor entry');
    }
  }

  static async updateLaborEntry(workOrderId: string, laborId: string, updates: Partial<LaborEntry>): Promise<LaborEntry> {
    try {
      const response: AxiosResponse<LaborEntry> = await apiClient.patch(
        `${BASE_URL}/work-orders/${workOrderId}/labor/${laborId}/`,
        updates
      );
      return response.data;
    } catch (error) {
      console.error('Error updating labor entry:', error);
      throw new Error('Failed to update labor entry');
    }
  }

  static async deleteLaborEntry(workOrderId: string, laborId: string): Promise<void> {
    try {
      await apiClient.delete(`${BASE_URL}/work-orders/${workOrderId}/labor/${laborId}/`);
    } catch (error) {
      console.error('Error deleting labor entry:', error);
      throw new Error('Failed to delete labor entry');
    }
  }

  static async getLaborEntries(workOrderId: string): Promise<LaborEntry[]> {
    try {
      const response: AxiosResponse<{ results: LaborEntry[] }> = await apiClient.get(
        `${BASE_URL}/work-orders/${workOrderId}/labor/`
      );
      return response.data.results;
    } catch (error) {
      console.error('Error fetching labor entries:', error);
      throw new Error('Failed to fetch labor entries');
    }
  }

  // 🟢 WORKING: Time Tracking
  static async startTimer(workOrderId: string, technicianId: string): Promise<LaborEntry> {
    try {
      const response: AxiosResponse<LaborEntry> = await apiClient.post(
        `${BASE_URL}/work-orders/${workOrderId}/start-timer/`,
        { technician_id: technicianId }
      );
      return response.data;
    } catch (error) {
      console.error('Error starting timer:', error);
      throw new Error('Failed to start work timer');
    }
  }

  static async stopTimer(workOrderId: string, laborId: string, description?: string): Promise<LaborEntry> {
    try {
      const response: AxiosResponse<LaborEntry> = await apiClient.post(
        `${BASE_URL}/work-orders/${workOrderId}/stop-timer/`,
        { labor_id: laborId, description }
      );
      return response.data;
    } catch (error) {
      console.error('Error stopping timer:', error);
      throw new Error('Failed to stop work timer');
    }
  }

  // 🟢 WORKING: Scheduling
  static async getTechnicianSchedule(technicianId: string, date: string): Promise<TechnicianSchedule> {
    try {
      const response: AxiosResponse<TechnicianSchedule> = await apiClient.get(
        `${BASE_URL}/technicians/${technicianId}/schedule/?date=${date}`
      );
      return response.data;
    } catch (error) {
      console.error('Error fetching technician schedule:', error);
      throw new Error('Failed to fetch technician schedule');
    }
  }

  static async scheduleWorkOrder(workOrderId: string, scheduledStart: string, technicianId?: string): Promise<WorkOrder> {
    try {
      const response: AxiosResponse<WorkOrder> = await apiClient.patch(
        `${BASE_URL}/work-orders/${workOrderId}/schedule/`,
        {
          scheduled_start: scheduledStart,
          technician_id: technicianId
        }
      );
      return response.data;
    } catch (error) {
      console.error('Error scheduling work order:', error);
      throw new Error('Failed to schedule work order');
    }
  }

  static async rescheduleWorkOrder(workOrderId: string, newScheduledStart: string, reason?: string): Promise<WorkOrder> {
    try {
      const response: AxiosResponse<WorkOrder> = await apiClient.patch(
        `${BASE_URL}/work-orders/${workOrderId}/reschedule/`,
        {
          scheduled_start: newScheduledStart,
          reason
        }
      );
      return response.data;
    } catch (error) {
      console.error('Error rescheduling work order:', error);
      throw new Error('Failed to reschedule work order');
    }
  }

  // 🟢 WORKING: Cost Management
  static async updateCostEstimate(workOrderId: string, estimatedCost: number, notes?: string): Promise<WorkOrder> {
    try {
      const response: AxiosResponse<WorkOrder> = await apiClient.patch(
        `${BASE_URL}/work-orders/${workOrderId}/cost-estimate/`,
        {
          estimated_cost: estimatedCost,
          notes
        }
      );
      return response.data;
    } catch (error) {
      console.error('Error updating cost estimate:', error);
      throw new Error('Failed to update cost estimate');
    }
  }

  static async getCostBreakdown(workOrderId: string): Promise<any> {
    try {
      const response = await apiClient.get(`${BASE_URL}/work-orders/${workOrderId}/cost-breakdown/`);
      return response.data;
    } catch (error) {
      console.error('Error fetching cost breakdown:', error);
      throw new Error('Failed to fetch cost breakdown');
    }
  }

  // 🟢 WORKING: Photo and Documentation
  static async uploadPhoto(workOrderId: string, file: File, type: 'before' | 'progress' | 'after', description?: string): Promise<any> {
    try {
      const formData = new FormData();
      formData.append('photo', file);
      formData.append('type', type);
      if (description) {
        formData.append('description', description);
      }

      const response = await apiClient.post(
        `${BASE_URL}/work-orders/${workOrderId}/photos/`,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        }
      );
      return response.data;
    } catch (error) {
      console.error('Error uploading photo:', error);
      throw new Error('Failed to upload photo');
    }
  }

  static async getPhotos(workOrderId: string): Promise<any[]> {
    try {
      const response = await apiClient.get(`${BASE_URL}/work-orders/${workOrderId}/photos/`);
      return response.data.results;
    } catch (error) {
      console.error('Error fetching photos:', error);
      throw new Error('Failed to fetch work order photos');
    }
  }

  static async deletePhoto(workOrderId: string, photoId: string): Promise<void> {
    try {
      await apiClient.delete(`${BASE_URL}/work-orders/${workOrderId}/photos/${photoId}/`);
    } catch (error) {
      console.error('Error deleting photo:', error);
      throw new Error('Failed to delete photo');
    }
  }

  // 🟢 WORKING: Completion and Sign-off
  static async submitCompletion(workOrderId: string, data: {
    completion_notes: string;
    checklist_items?: Array<{ item: string; completed: boolean }>;
    customer_signature?: string;
    technician_signature?: string;
  }): Promise<WorkOrder> {
    try {
      const response: AxiosResponse<WorkOrder> = await apiClient.post(
        `${BASE_URL}/work-orders/${workOrderId}/submit-completion/`,
        data
      );
      return response.data;
    } catch (error) {
      console.error('Error submitting completion:', error);
      throw new Error('Failed to submit work order completion');
    }
  }

  static async approveCompletion(workOrderId: string, approverNotes?: string): Promise<WorkOrder> {
    try {
      const response: AxiosResponse<WorkOrder> = await apiClient.post(
        `${BASE_URL}/work-orders/${workOrderId}/approve-completion/`,
        { approver_notes: approverNotes }
      );
      return response.data;
    } catch (error) {
      console.error('Error approving completion:', error);
      throw new Error('Failed to approve work order completion');
    }
  }

  static async rejectCompletion(workOrderId: string, rejectionReason: string): Promise<WorkOrder> {
    try {
      const response: AxiosResponse<WorkOrder> = await apiClient.post(
        `${BASE_URL}/work-orders/${workOrderId}/reject-completion/`,
        { rejection_reason: rejectionReason }
      );
      return response.data;
    } catch (error) {
      console.error('Error rejecting completion:', error);
      throw new Error('Failed to reject work order completion');
    }
  }

  // 🟢 WORKING: Reporting and Analytics
  static async getWorkOrderAnalytics(period: 'week' | 'month' | 'quarter' | 'year' = 'month'): Promise<any> {
    try {
      const response = await apiClient.get(`${BASE_URL}/work-orders/analytics/?period=${period}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching work order analytics:', error);
      throw new Error('Failed to fetch work order analytics');
    }
  }

  static async generateInvoice(workOrderId: string, includePhotos: boolean = true): Promise<Blob> {
    try {
      const response = await apiClient.get(
        `${BASE_URL}/work-orders/${workOrderId}/invoice/?include_photos=${includePhotos}`,
        { responseType: 'blob' }
      );
      return response.data;
    } catch (error) {
      console.error('Error generating invoice:', error);
      throw new Error('Failed to generate work order invoice');
    }
  }

  static async exportWorkOrders(filters?: WorkOrderFilters, format: 'csv' | 'excel' = 'csv'): Promise<Blob> {
    try {
      const params = new URLSearchParams();
      params.append('format', format);
      
      if (filters) {
        // Add filter parameters similar to getWorkOrders
        if (filters.status?.length) {
          filters.status.forEach(status => params.append('status', status));
        }
        // ... other filters
      }

      const response = await apiClient.get(
        `${BASE_URL}/work-orders/export/?${params.toString()}`,
        { responseType: 'blob' }
      );
      return response.data;
    } catch (error) {
      console.error('Error exporting work orders:', error);
      throw new Error('Failed to export work orders');
    }
  }

  // 🟢 WORKING: Mobile and Offline Support
  static async syncOfflineData(offlineData: any[]): Promise<{ synced: number; errors: string[] }> {
    try {
      const response = await apiClient.post(`${BASE_URL}/work-orders/sync/`, { data: offlineData });
      return response.data;
    } catch (error) {
      console.error('Error syncing offline data:', error);
      throw new Error('Failed to sync offline data');
    }
  }

  // 🟢 WORKING: QR Code Support
  static async generateQRCode(workOrderId: string): Promise<string> {
    try {
      const response = await apiClient.get(`${BASE_URL}/work-orders/${workOrderId}/qr-code/`);
      return response.data.qr_code_url;
    } catch (error) {
      console.error('Error generating QR code:', error);
      throw new Error('Failed to generate QR code');
    }
  }
}

export default WorkOrderService;