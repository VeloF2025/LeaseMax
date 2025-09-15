// 🟢 WORKING: Comprehensive Maintenance API Service for Phase 5 Sprint 5
// Provides full-featured maintenance, work order, vendor, and inventory management

import { apiClient } from './axiosConfig';
import {
  WorkOrder,
  MaintenanceRequestDetailed,
  VendorDetailed,
  Technician,
  PreventiveMaintenanceSchedule,
  InventoryItem,
  MaintenanceAnalytics,
  WorkOrderCreateRequest,
  WorkOrderUpdateRequest,
  MaintenanceRequestCreate,
  MaintenanceRequestUpdate,
  VendorCreateRequest,
  MaintenanceListRequest,
  MaintenanceFilters,
  PaginatedResponse,
  ApiResponse,
  MaintenanceImage,
  MaintenanceDocument,
  TimeEntry,
  MaterialUsage,
  QualityCheckRequest,
  CustomerSatisfactionRequest,
  MaintenanceNote,
  MaintenanceTimeline,
} from '../../types';

// 🟢 WORKING: Work Order Management API

export const workOrderApi = {
  // Get work orders with advanced filtering and pagination
  getWorkOrders: async (params?: MaintenanceListRequest): Promise<PaginatedResponse<WorkOrder>> => {
    const response = await apiClient.get<PaginatedResponse<WorkOrder>>('/maintenance/work-orders/', {
      params: {
        page: params?.page || 1,
        page_size: params?.pageSize || 20,
        search: params?.filters?.search,
        status: params?.filters?.status?.join(','),
        priority: params?.filters?.priority?.join(','),
        category: params?.filters?.category?.join(','),
        property_id: params?.filters?.propertyId?.join(','),
        unit_id: params?.filters?.unitId?.join(','),
        assigned_to: params?.filters?.assignedTo?.join(','),
        vendor_id: params?.filters?.vendor?.join(','),
        date_from: params?.filters?.dateFrom,
        date_to: params?.filters?.dateTo,
        due_date_from: params?.filters?.dueDateFrom,
        due_date_to: params?.filters?.dueDateTo,
        cost_min: params?.filters?.costMin,
        cost_max: params?.filters?.costMax,
        is_emergency: params?.filters?.isEmergency,
        include_property: params?.includeProperty,
        include_unit: params?.includeUnit,
        ordering: params?.sort ? `${params.sort.direction === 'desc' ? '-' : ''}${params.sort.field}` : undefined,
      },
    });
    return response.data;
  },

  // Get single work order with full details
  getWorkOrder: async (id: number): Promise<WorkOrder> => {
    const response = await apiClient.get<ApiResponse<WorkOrder>>(`/maintenance/work-orders/${id}/`);
    return response.data.data;
  },

  // Create new work order
  createWorkOrder: async (data: WorkOrderCreateRequest): Promise<WorkOrder> => {
    const formData = new FormData();
    
    // Add text fields
    Object.entries(data).forEach(([key, value]) => {
      if (key !== 'images' && key !== 'materials' && value !== undefined) {
        if (Array.isArray(value)) {
          formData.append(key, JSON.stringify(value));
        } else {
          formData.append(key, value.toString());
        }
      }
    });

    // Add materials if provided
    if (data.materials) {
      formData.append('materials', JSON.stringify(data.materials));
    }

    // Add images if provided
    if (data.images) {
      data.images.forEach((image, index) => {
        formData.append(`images[${index}]`, image);
      });
    }

    const response = await apiClient.post<ApiResponse<WorkOrder>>('/maintenance/work-orders/', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data.data;
  },

  // Update work order
  updateWorkOrder: async (id: number, data: WorkOrderUpdateRequest): Promise<WorkOrder> => {
    const formData = new FormData();
    
    Object.entries(data).forEach(([key, value]) => {
      if (key !== 'images' && value !== undefined) {
        if (typeof value === 'object' && !Array.isArray(value)) {
          formData.append(key, JSON.stringify(value));
        } else if (Array.isArray(value)) {
          formData.append(key, JSON.stringify(value));
        } else {
          formData.append(key, value.toString());
        }
      }
    });

    if (data.images) {
      data.images.forEach((image, index) => {
        formData.append(`images[${index}]`, image);
      });
    }

    const response = await apiClient.patch<ApiResponse<WorkOrder>>(`/maintenance/work-orders/${id}/`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data.data;
  },

  // Delete work order
  deleteWorkOrder: async (id: number): Promise<void> => {
    await apiClient.delete(`/maintenance/work-orders/${id}/`);
  },

  // Assign work order to technician or vendor
  assignWorkOrder: async (id: number, assigneeId: number, assigneeType: 'technician' | 'vendor'): Promise<WorkOrder> => {
    const response = await apiClient.post<ApiResponse<WorkOrder>>(`/maintenance/work-orders/${id}/assign/`, {
      assignee_id: assigneeId,
      assignee_type: assigneeType,
    });
    return response.data.data;
  },

  // Update work order status
  updateStatus: async (id: number, status: string, notes?: string): Promise<WorkOrder> => {
    const response = await apiClient.post<ApiResponse<WorkOrder>>(`/maintenance/work-orders/${id}/status/`, {
      status,
      notes,
    });
    return response.data.data;
  },

  // Complete work order with quality check
  completeWorkOrder: async (id: number, completionData: {
    actualCost?: number;
    laborCost?: number;
    materialsCost?: number;
    qualityCheck?: QualityCheckRequest;
    customerSatisfaction?: CustomerSatisfactionRequest;
    notes?: string;
  }): Promise<WorkOrder> => {
    const response = await apiClient.post<ApiResponse<WorkOrder>>(`/maintenance/work-orders/${id}/complete/`, completionData);
    return response.data.data;
  },

  // Get work order timeline
  getWorkOrderTimeline: async (id: number): Promise<MaintenanceTimeline[]> => {
    const response = await apiClient.get<ApiResponse<MaintenanceTimeline[]>>(`/maintenance/work-orders/${id}/timeline/`);
    return response.data.data;
  },

  // Add note to work order
  addNote: async (id: number, note: Partial<MaintenanceNote>): Promise<MaintenanceNote> => {
    const response = await apiClient.post<ApiResponse<MaintenanceNote>>(`/maintenance/work-orders/${id}/notes/`, note);
    return response.data.data;
  },

  // Add time entry
  addTimeEntry: async (id: number, timeEntry: Partial<TimeEntry>): Promise<TimeEntry> => {
    const response = await apiClient.post<ApiResponse<TimeEntry>>(`/maintenance/work-orders/${id}/time-entries/`, timeEntry);
    return response.data.data;
  },

  // Record material usage
  recordMaterialUsage: async (id: number, materials: MaterialUsage[]): Promise<MaterialUsage[]> => {
    const response = await apiClient.post<ApiResponse<MaterialUsage[]>>(`/maintenance/work-orders/${id}/materials/`, { materials });
    return response.data.data;
  },

  // Upload additional images
  uploadImages: async (id: number, images: File[], type: 'before' | 'during' | 'after' | 'damage' | 'evidence'): Promise<MaintenanceImage[]> => {
    const formData = new FormData();
    images.forEach((image, index) => {
      formData.append(`images[${index}]`, image);
    });
    formData.append('type', type);

    const response = await apiClient.post<ApiResponse<MaintenanceImage[]>>(`/maintenance/work-orders/${id}/images/`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data.data;
  },

  // Upload documents
  uploadDocuments: async (id: number, documents: File[], type: string): Promise<MaintenanceDocument[]> => {
    const formData = new FormData();
    documents.forEach((doc, index) => {
      formData.append(`documents[${index}]`, doc);
    });
    formData.append('type', type);

    const response = await apiClient.post<ApiResponse<MaintenanceDocument[]>>(`/maintenance/work-orders/${id}/documents/`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data.data;
  },
};

// 🟢 WORKING: Maintenance Request Management API

export const maintenanceRequestApi = {
  // Get maintenance requests with filtering
  getRequests: async (params?: MaintenanceListRequest): Promise<PaginatedResponse<MaintenanceRequestDetailed>> => {
    const response = await apiClient.get<PaginatedResponse<MaintenanceRequestDetailed>>('/maintenance/requests/', {
      params: {
        page: params?.page || 1,
        page_size: params?.pageSize || 20,
        search: params?.filters?.search,
        status: params?.filters?.status?.join(','),
        priority: params?.filters?.priority?.join(','),
        category: params?.filters?.category?.join(','),
        property_id: params?.filters?.propertyId?.join(','),
        unit_id: params?.filters?.unitId?.join(','),
        assigned_to: params?.filters?.assignedTo?.join(','),
        date_from: params?.filters?.dateFrom,
        date_to: params?.filters?.dateTo,
        include_property: params?.includeProperty,
        include_unit: params?.includeUnit,
        include_work_orders: params?.includeWorkOrders,
        ordering: params?.sort ? `${params.sort.direction === 'desc' ? '-' : ''}${params.sort.field}` : undefined,
      },
    });
    return response.data;
  },

  // Get single maintenance request
  getRequest: async (id: number): Promise<MaintenanceRequestDetailed> => {
    const response = await apiClient.get<ApiResponse<MaintenanceRequestDetailed>>(`/maintenance/requests/${id}/`);
    return response.data.data;
  },

  // Create maintenance request (tenant-facing)
  createRequest: async (data: MaintenanceRequestCreate): Promise<MaintenanceRequestDetailed> => {
    const formData = new FormData();
    
    Object.entries(data).forEach(([key, value]) => {
      if (key !== 'images' && value !== undefined) {
        formData.append(key, value.toString());
      }
    });

    if (data.images) {
      data.images.forEach((image, index) => {
        formData.append(`images[${index}]`, image);
      });
    }

    const response = await apiClient.post<ApiResponse<MaintenanceRequestDetailed>>('/maintenance/requests/', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data.data;
  },

  // Update maintenance request
  updateRequest: async (id: number, data: MaintenanceRequestUpdate): Promise<MaintenanceRequestDetailed> => {
    const response = await apiClient.patch<ApiResponse<MaintenanceRequestDetailed>>(`/maintenance/requests/${id}/`, data);
    return response.data.data;
  },

  // Convert request to work order
  convertToWorkOrder: async (id: number, workOrderData?: Partial<WorkOrderCreateRequest>): Promise<WorkOrder> => {
    const response = await apiClient.post<ApiResponse<WorkOrder>>(`/maintenance/requests/${id}/convert-to-work-order/`, workOrderData);
    return response.data.data;
  },

  // Acknowledge request
  acknowledgeRequest: async (id: number, notes?: string): Promise<MaintenanceRequestDetailed> => {
    const response = await apiClient.post<ApiResponse<MaintenanceRequestDetailed>>(`/maintenance/requests/${id}/acknowledge/`, { notes });
    return response.data.data;
  },

  // Close request with resolution
  closeRequest: async (id: number, resolutionData: {
    resolutionSummary: string;
    satisfactionRating?: number;
    feedback?: string;
    followUpRequired?: boolean;
  }): Promise<MaintenanceRequestDetailed> => {
    const response = await apiClient.post<ApiResponse<MaintenanceRequestDetailed>>(`/maintenance/requests/${id}/close/`, resolutionData);
    return response.data.data;
  },

  // Get tenant dashboard data
  getTenantDashboard: async (): Promise<{
    openRequests: MaintenanceRequestDetailed[];
    recentRequests: MaintenanceRequestDetailed[];
    quickStats: {
      totalRequests: number;
      openRequests: number;
      completedRequests: number;
      averageResolutionTime: number;
    };
  }> => {
    const response = await apiClient.get<ApiResponse<any>>('/maintenance/requests/tenant-dashboard/');
    return response.data.data;
  },
};

// 🟢 WORKING: Vendor Management API

export const vendorApi = {
  // Get vendors with filtering
  getVendors: async (params?: {
    page?: number;
    pageSize?: number;
    search?: string;
    specialties?: string[];
    isActive?: boolean;
    serviceAreas?: string[];
  }): Promise<PaginatedResponse<VendorDetailed>> => {
    const response = await apiClient.get<PaginatedResponse<VendorDetailed>>('/maintenance/vendors/', {
      params: {
        page: params?.page || 1,
        page_size: params?.pageSize || 20,
        search: params?.search,
        specialties: params?.specialties?.join(','),
        is_active: params?.isActive,
        service_areas: params?.serviceAreas?.join(','),
      },
    });
    return response.data;
  },

  // Get single vendor
  getVendor: async (id: number): Promise<VendorDetailed> => {
    const response = await apiClient.get<ApiResponse<VendorDetailed>>(`/maintenance/vendors/${id}/`);
    return response.data.data;
  },

  // Create vendor
  createVendor: async (data: VendorCreateRequest): Promise<VendorDetailed> => {
    const formData = new FormData();
    
    Object.entries(data).forEach(([key, value]) => {
      if (key === 'insuranceInfo' && value && typeof value === 'object' && 'certificate' in value) {
        const insurance = value as any;
        const { certificate, ...insuranceData } = insurance;
        formData.append('insurance_info', JSON.stringify(insuranceData));
        if (certificate) {
          formData.append('insurance_certificate', certificate);
        }
      } else if (value !== undefined) {
        if (typeof value === 'object') {
          formData.append(key, JSON.stringify(value));
        } else {
          formData.append(key, value.toString());
        }
      }
    });

    const response = await apiClient.post<ApiResponse<VendorDetailed>>('/maintenance/vendors/', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data.data;
  },

  // Update vendor
  updateVendor: async (id: number, data: Partial<VendorCreateRequest>): Promise<VendorDetailed> => {
    const response = await apiClient.patch<ApiResponse<VendorDetailed>>(`/maintenance/vendors/${id}/`, data);
    return response.data.data;
  },

  // Activate/deactivate vendor
  setVendorStatus: async (id: number, isActive: boolean): Promise<VendorDetailed> => {
    const response = await apiClient.post<ApiResponse<VendorDetailed>>(`/maintenance/vendors/${id}/status/`, { is_active: isActive });
    return response.data.data;
  },

  // Get vendor performance metrics
  getVendorMetrics: async (id: number, timeRange?: string): Promise<any> => {
    const response = await apiClient.get<ApiResponse<any>>(`/maintenance/vendors/${id}/metrics/`, {
      params: { time_range: timeRange },
    });
    return response.data.data;
  },

  // Rate vendor performance
  rateVendor: async (id: number, workOrderId: number, rating: {
    overallRating: number;
    categories: { category: string; rating: number }[];
    review?: string;
    wouldRecommend: boolean;
  }): Promise<void> => {
    await apiClient.post(`/maintenance/vendors/${id}/rate/`, {
      work_order_id: workOrderId,
      ...rating,
    });
  },

  // Upload vendor documents
  uploadDocuments: async (id: number, documents: File[], type: string): Promise<any[]> => {
    const formData = new FormData();
    documents.forEach((doc, index) => {
      formData.append(`documents[${index}]`, doc);
    });
    formData.append('type', type);

    const response = await apiClient.post<ApiResponse<any[]>>(`/maintenance/vendors/${id}/documents/`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data.data;
  },

  // Get available vendors for specific category and area
  getAvailableVendors: async (category: string, serviceArea?: string, priority?: string): Promise<VendorDetailed[]> => {
    const response = await apiClient.get<ApiResponse<VendorDetailed[]>>('/maintenance/vendors/available/', {
      params: { category, service_area: serviceArea, priority },
    });
    return response.data.data;
  },
};

// 🟢 WORKING: Technician Management API

export const technicianApi = {
  // Get technicians
  getTechnicians: async (params?: {
    page?: number;
    pageSize?: number;
    specialties?: string[];
    isActive?: boolean;
  }): Promise<PaginatedResponse<Technician>> => {
    const response = await apiClient.get<PaginatedResponse<Technician>>('/maintenance/technicians/', {
      params: {
        page: params?.page || 1,
        page_size: params?.pageSize || 20,
        specialties: params?.specialties?.join(','),
        is_active: params?.isActive,
      },
    });
    return response.data;
  },

  // Get technician workload and availability
  getTechnicianAvailability: async (id: number, date?: string): Promise<{
    availability: any;
    currentWorkload: number;
    scheduledWorkOrders: WorkOrder[];
  }> => {
    const response = await apiClient.get<ApiResponse<any>>(`/maintenance/technicians/${id}/availability/`, {
      params: { date },
    });
    return response.data.data;
  },

  // Assign technician to work order
  assignToWorkOrder: async (technicianId: number, workOrderId: number): Promise<WorkOrder> => {
    const response = await apiClient.post<ApiResponse<WorkOrder>>(`/maintenance/technicians/${technicianId}/assign/`, {
      work_order_id: workOrderId,
    });
    return response.data.data;
  },
};

// 🟢 WORKING: Preventive Maintenance API

export const preventiveMaintenanceApi = {
  // Get preventive maintenance schedules
  getSchedules: async (params?: {
    page?: number;
    pageSize?: number;
    propertyId?: number;
    category?: string;
    isActive?: boolean;
  }): Promise<PaginatedResponse<PreventiveMaintenanceSchedule>> => {
    const response = await apiClient.get<PaginatedResponse<PreventiveMaintenanceSchedule>>('/maintenance/preventive/', {
      params: {
        page: params?.page || 1,
        page_size: params?.pageSize || 20,
        property_id: params?.propertyId,
        category: params?.category,
        is_active: params?.isActive,
      },
    });
    return response.data;
  },

  // Create preventive maintenance schedule
  createSchedule: async (data: Partial<PreventiveMaintenanceSchedule>): Promise<PreventiveMaintenanceSchedule> => {
    const response = await apiClient.post<ApiResponse<PreventiveMaintenanceSchedule>>('/maintenance/preventive/', data);
    return response.data.data;
  },

  // Get upcoming preventive maintenance tasks
  getUpcomingTasks: async (days?: number): Promise<PreventiveMaintenanceSchedule[]> => {
    const response = await apiClient.get<ApiResponse<PreventiveMaintenanceSchedule[]>>('/maintenance/preventive/upcoming/', {
      params: { days },
    });
    return response.data.data;
  },

  // Generate work orders from preventive maintenance
  generateWorkOrders: async (scheduleIds: number[]): Promise<WorkOrder[]> => {
    const response = await apiClient.post<ApiResponse<WorkOrder[]>>('/maintenance/preventive/generate-work-orders/', {
      schedule_ids: scheduleIds,
    });
    return response.data.data;
  },
};

// 🟢 WORKING: Inventory Management API

export const inventoryApi = {
  // Get inventory items
  getItems: async (params?: {
    page?: number;
    pageSize?: number;
    search?: string;
    category?: string;
    lowStock?: boolean;
  }): Promise<PaginatedResponse<InventoryItem>> => {
    const response = await apiClient.get<PaginatedResponse<InventoryItem>>('/maintenance/inventory/', {
      params: {
        page: params?.page || 1,
        page_size: params?.pageSize || 20,
        search: params?.search,
        category: params?.category,
        low_stock: params?.lowStock,
      },
    });
    return response.data;
  },

  // Get low stock alerts
  getLowStockAlerts: async (): Promise<InventoryItem[]> => {
    const response = await apiClient.get<ApiResponse<InventoryItem[]>>('/maintenance/inventory/low-stock/');
    return response.data.data;
  },

  // Update stock levels
  updateStock: async (itemId: number, quantity: number, notes?: string): Promise<InventoryItem> => {
    const response = await apiClient.post<ApiResponse<InventoryItem>>(`/maintenance/inventory/${itemId}/update-stock/`, {
      quantity,
      notes,
    });
    return response.data.data;
  },

  // Record usage for work order
  recordUsage: async (workOrderId: number, items: { itemId: number; quantity: number; notes?: string }[]): Promise<void> => {
    await apiClient.post('/maintenance/inventory/record-usage/', {
      work_order_id: workOrderId,
      items,
    });
  },

  // Generate reorder recommendations
  getReorderRecommendations: async (): Promise<any[]> => {
    const response = await apiClient.get<ApiResponse<any[]>>('/maintenance/inventory/reorder-recommendations/');
    return response.data.data;
  },
};

// 🟢 WORKING: Analytics and Reporting API

export const maintenanceAnalyticsApi = {
  // Get comprehensive analytics dashboard
  getAnalytics: async (timeRange?: string, propertyId?: number): Promise<MaintenanceAnalytics> => {
    const response = await apiClient.get<ApiResponse<MaintenanceAnalytics>>('/maintenance/analytics/', {
      params: { time_range: timeRange, property_id: propertyId },
    });
    return response.data.data;
  },

  // Get work order summary metrics
  getWorkOrderMetrics: async (timeRange?: string): Promise<any> => {
    const response = await apiClient.get<ApiResponse<any>>('/maintenance/analytics/work-orders/', {
      params: { time_range: timeRange },
    });
    return response.data.data;
  },

  // Get cost analysis
  getCostAnalysis: async (timeRange?: string, propertyId?: number): Promise<any> => {
    const response = await apiClient.get<ApiResponse<any>>('/maintenance/analytics/costs/', {
      params: { time_range: timeRange, property_id: propertyId },
    });
    return response.data.data;
  },

  // Get vendor performance analytics
  getVendorAnalytics: async (timeRange?: string): Promise<any> => {
    const response = await apiClient.get<ApiResponse<any>>('/maintenance/analytics/vendors/', {
      params: { time_range: timeRange },
    });
    return response.data.data;
  },

  // Get predictive insights
  getPredictiveInsights: async (propertyId?: number): Promise<any> => {
    const response = await apiClient.get<ApiResponse<any>>('/maintenance/analytics/predictive/', {
      params: { property_id: propertyId },
    });
    return response.data.data;
  },

  // Export maintenance data
  exportData: async (format: 'csv' | 'pdf' | 'excel', filters?: any): Promise<Blob> => {
    const response = await apiClient.post('/maintenance/analytics/export/', 
      { format, filters },
      { responseType: 'blob' }
    );
    return response.data;
  },

  // Generate maintenance report
  generateReport: async (reportType: string, params?: any): Promise<Blob> => {
    const response = await apiClient.post('/maintenance/analytics/reports/', 
      { report_type: reportType, ...params },
      { responseType: 'blob' }
    );
    return response.data;
  },
};

// 🟢 WORKING: Dashboard and Summary API

export const maintenanceDashboardApi = {
  // Get main dashboard data
  getDashboardData: async (timeRange?: string): Promise<{
    summary: any;
    recentWorkOrders: WorkOrder[];
    pendingRequests: MaintenanceRequestDetailed[];
    upcomingPreventive: PreventiveMaintenanceSchedule[];
    alerts: any[];
    metrics: any;
  }> => {
    const response = await apiClient.get<ApiResponse<any>>('/maintenance/dashboard/', {
      params: { time_range: timeRange },
    });
    return response.data.data;
  },

  // Get real-time notifications
  getNotifications: async (): Promise<any[]> => {
    const response = await apiClient.get<ApiResponse<any[]>>('/maintenance/notifications/');
    return response.data.data;
  },

  // Mark notification as read
  markNotificationRead: async (notificationId: number): Promise<void> => {
    await apiClient.post(`/maintenance/notifications/${notificationId}/read/`);
  },

  // Get emergency work orders
  getEmergencyWorkOrders: async (): Promise<WorkOrder[]> => {
    const response = await apiClient.get<ApiResponse<WorkOrder[]>>('/maintenance/emergency/');
    return response.data.data;
  },

  // Get KPI metrics
  getKPIMetrics: async (timeRange?: string): Promise<{
    responseTime: number;
    resolutionTime: number;
    firstTimeFixRate: number;
    customerSatisfaction: number;
    budgetUtilization: number;
    workOrderCompletionRate: number;
  }> => {
    const response = await apiClient.get<ApiResponse<any>>('/maintenance/kpis/', {
      params: { time_range: timeRange },
    });
    return response.data.data;
  },
};

// Default export with all APIs
export const maintenanceApi = {
  workOrders: workOrderApi,
  requests: maintenanceRequestApi,
  vendors: vendorApi,
  technicians: technicianApi,
  preventive: preventiveMaintenanceApi,
  inventory: inventoryApi,
  analytics: maintenanceAnalyticsApi,
  dashboard: maintenanceDashboardApi,
};

export default maintenanceApi;