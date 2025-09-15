// 🟢 WORKING: Lease API service functions for comprehensive lease management

import { apiClient } from './axiosConfig';
import type {
  // Core lease types
  Lease,
  LeaseApplication,
  LeaseRenewal,
  LeaseViolation,
  LeaseDocument,
  LeaseTemplate,
  RentPayment,
  PaymentSchedule,
  
  // Dashboard and analytics
  LeaseDashboardData,
  TenantPortalDashboard,
  
  // Request/Response types
  LeaseListRequest,
  LeaseCreateRequest,
  LeaseUpdateRequest,
  PaginatedResponse,
  ApiResponse
} from '@/types';

// 🟢 WORKING: Lease CRUD operations
export const leaseApi = {
  // Get all leases with filtering and pagination
  getLeases: async (params?: LeaseListRequest): Promise<PaginatedResponse<Lease>> => {
    const searchParams = new URLSearchParams();
    
    if (params?.page) searchParams.append('page', params.page.toString());
    if (params?.pageSize) searchParams.append('page_size', params.pageSize.toString());
    if (params?.includeUnit) searchParams.append('include_unit', 'true');
    if (params?.includeProperty) searchParams.append('include_property', 'true');
    if (params?.includeTenant) searchParams.append('include_tenant', 'true');
    
    // Apply filters
    if (params?.filters) {
      const { filters } = params;
      if (filters.search) searchParams.append('search', filters.search);
      if (filters.status) filters.status.forEach(s => searchParams.append('status', s));
      if (filters.propertyId) filters.propertyId.forEach(id => searchParams.append('property_id', id.toString()));
      if (filters.unitType) filters.unitType.forEach(type => searchParams.append('unit_type', type));
      if (filters.rentMin) searchParams.append('rent_min', filters.rentMin.toString());
      if (filters.rentMax) searchParams.append('rent_max', filters.rentMax.toString());
      if (filters.startDateFrom) searchParams.append('start_date_from', filters.startDateFrom);
      if (filters.startDateTo) searchParams.append('start_date_to', filters.startDateTo);
      if (filters.endDateFrom) searchParams.append('end_date_from', filters.endDateFrom);
      if (filters.endDateTo) searchParams.append('end_date_to', filters.endDateTo);
      if (filters.managerId) filters.managerId.forEach(id => searchParams.append('manager_id', id.toString()));
    }
    
    // Apply sorting
    if (params?.sort) {
      const sortParam = `${params.sort.direction === 'desc' ? '-' : ''}${params.sort.field}`;
      searchParams.append('ordering', sortParam);
    }
    
    const response = await apiClient.get<PaginatedResponse<Lease>>(`/leases/?${searchParams.toString()}`);
    return response.data;
  },

  // Get single lease by ID
  getLease: async (id: number, includeDetails = true): Promise<Lease> => {
    const params = includeDetails ? '?include_unit=true&include_property=true&include_tenant=true' : '';
    const response = await apiClient.get<ApiResponse<Lease>>(`/leases/${id}/${params}`);
    return response.data.data;
  },

  // Create new lease
  createLease: async (leaseData: LeaseCreateRequest): Promise<Lease> => {
    const response = await apiClient.post<ApiResponse<Lease>>('/leases/', leaseData);
    return response.data.data;
  },

  // Update existing lease
  updateLease: async (id: number, updates: LeaseUpdateRequest): Promise<Lease> => {
    const response = await apiClient.patch<ApiResponse<Lease>>(`/leases/${id}/`, updates);
    return response.data.data;
  },

  // Delete lease
  deleteLease: async (id: number): Promise<void> => {
    await apiClient.delete(`/leases/${id}/`);
  },

  // Terminate lease
  terminateLease: async (id: number, terminationData: {
    terminationDate: string;
    reason: string;
    notice?: string;
  }): Promise<Lease> => {
    const response = await apiClient.post<ApiResponse<Lease>>(`/leases/${id}/terminate/`, terminationData);
    return response.data.data;
  }
};

// 🟢 WORKING: Lease Application API
export const applicationApi = {
  // Get all applications
  getApplications: async (params?: {
    page?: number;
    pageSize?: number;
    status?: string[];
    propertyId?: number[];
  }): Promise<PaginatedResponse<LeaseApplication>> => {
    const searchParams = new URLSearchParams();
    
    if (params?.page) searchParams.append('page', params.page.toString());
    if (params?.pageSize) searchParams.append('page_size', params.pageSize.toString());
    if (params?.status) params.status.forEach(s => searchParams.append('status', s));
    if (params?.propertyId) params.propertyId.forEach(id => searchParams.append('property_id', id.toString()));
    
    const response = await apiClient.get<PaginatedResponse<LeaseApplication>>(`/leases/applications/?${searchParams.toString()}`);
    return response.data;
  },

  // Get single application
  getApplication: async (id: number): Promise<LeaseApplication> => {
    const response = await apiClient.get<ApiResponse<LeaseApplication>>(`/leases/applications/${id}/`);
    return response.data.data;
  },

  // Create new application
  createApplication: async (applicationData: Partial<LeaseApplication>): Promise<LeaseApplication> => {
    const response = await apiClient.post<ApiResponse<LeaseApplication>>('/leases/applications/', applicationData);
    return response.data.data;
  },

  // Update application
  updateApplication: async (id: number, updates: Partial<LeaseApplication>): Promise<LeaseApplication> => {
    const response = await apiClient.patch<ApiResponse<LeaseApplication>>(`/leases/applications/${id}/`, updates);
    return response.data.data;
  },

  // Review application (approve/reject)
  reviewApplication: async (id: number, reviewData: {
    approved: boolean;
    reason?: string;
    conditions?: string[];
    alternativeOffers?: any[];
  }): Promise<LeaseApplication> => {
    const response = await apiClient.post<ApiResponse<LeaseApplication>>(`/leases/applications/${id}/review/`, reviewData);
    return response.data.data;
  },

  // Submit application
  submitApplication: async (id: number): Promise<LeaseApplication> => {
    const response = await apiClient.post<ApiResponse<LeaseApplication>>(`/leases/applications/${id}/submit/`);
    return response.data.data;
  },

  // Upload application document
  uploadDocument: async (applicationId: number, file: File, documentType: string): Promise<void> => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('type', documentType);
    
    await apiClient.post(`/leases/applications/${applicationId}/documents/`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
  }
};

// 🟢 WORKING: Lease Renewal API
export const renewalApi = {
  // Get lease renewals
  getRenewals: async (leaseId?: number): Promise<LeaseRenewal[]> => {
    const url = leaseId ? `/leases/${leaseId}/renewals/` : '/leases/renewals/';
    const response = await apiClient.get<ApiResponse<LeaseRenewal[]>>(url);
    return response.data.data;
  },

  // Create renewal offer
  createRenewalOffer: async (leaseId: number, renewalData: {
    newRent: number;
    rentIncrease: number;
    newTermLength: number;
    responseDeadline: string;
    offerTerms?: any;
  }): Promise<LeaseRenewal> => {
    const response = await apiClient.post<ApiResponse<LeaseRenewal>>(`/leases/${leaseId}/renewals/`, renewalData);
    return response.data.data;
  },

  // Tenant response to renewal
  respondToRenewal: async (renewalId: number, responseData: {
    decision: string;
    counterOffers?: any[];
    notes?: string;
  }): Promise<LeaseRenewal> => {
    const response = await apiClient.post<ApiResponse<LeaseRenewal>>(`/leases/renewals/${renewalId}/respond/`, responseData);
    return response.data.data;
  },

  // Complete renewal process
  completeRenewal: async (renewalId: number): Promise<LeaseRenewal> => {
    const response = await apiClient.post<ApiResponse<LeaseRenewal>>(`/leases/renewals/${renewalId}/complete/`);
    return response.data.data;
  }
};

// 🟢 WORKING: Payment and Rent Collection API
export const paymentApi = {
  // Get lease payments
  getPayments: async (leaseId: number): Promise<RentPayment[]> => {
    const response = await apiClient.get<ApiResponse<RentPayment[]>>(`/leases/${leaseId}/payments/`);
    return response.data.data;
  },

  // Get payment schedule
  getPaymentSchedule: async (leaseId: number): Promise<PaymentSchedule> => {
    const response = await apiClient.get<ApiResponse<PaymentSchedule>>(`/leases/${leaseId}/payment-schedule/`);
    return response.data.data;
  },

  // Record payment
  recordPayment: async (leaseId: number, paymentData: {
    amount: number;
    type: string;
    paidDate: string;
    method?: string;
    reference?: string;
  }): Promise<RentPayment> => {
    const response = await apiClient.post<ApiResponse<RentPayment>>(`/leases/${leaseId}/payments/`, paymentData);
    return response.data.data;
  },

  // Generate payment schedule
  generatePaymentSchedule: async (leaseId: number): Promise<PaymentSchedule> => {
    const response = await apiClient.post<ApiResponse<PaymentSchedule>>(`/leases/${leaseId}/generate-schedule/`);
    return response.data.data;
  },

  // Send payment reminder
  sendPaymentReminder: async (leaseId: number, paymentId: number): Promise<void> => {
    await apiClient.post(`/leases/${leaseId}/payments/${paymentId}/remind/`);
  }
};

// 🟢 WORKING: Violation and Notice API
export const violationApi = {
  // Get lease violations
  getViolations: async (leaseId: number): Promise<LeaseViolation[]> => {
    const response = await apiClient.get<ApiResponse<LeaseViolation[]>>(`/leases/${leaseId}/violations/`);
    return response.data.data;
  },

  // Report violation
  reportViolation: async (leaseId: number, violationData: {
    type: string;
    category: string;
    description: string;
    severity: string;
    dateOccurred: string;
    evidence?: File[];
  }): Promise<LeaseViolation> => {
    const formData = new FormData();
    Object.keys(violationData).forEach(key => {
      const value = violationData[key as keyof typeof violationData];
      if (key === 'evidence' && Array.isArray(value)) {
        value.forEach((file, index) => {
          formData.append(`evidence_${index}`, file);
        });
      } else if (value !== undefined) {
        formData.append(key, String(value));
      }
    });

    const response = await apiClient.post<ApiResponse<LeaseViolation>>(`/leases/${leaseId}/violations/`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data.data;
  },

  // Send violation notice
  sendNotice: async (violationId: number, noticeData: {
    type: string;
    title: string;
    content: string;
    responseDeadline: string;
    deliveryMethod: string;
  }): Promise<void> => {
    await apiClient.post(`/leases/violations/${violationId}/notices/`, noticeData);
  },

  // Resolve violation
  resolveViolation: async (violationId: number, resolutionData: {
    type: string;
    description: string;
    cost?: number;
    followUpRequired?: boolean;
    followUpDate?: string;
  }): Promise<LeaseViolation> => {
    const response = await apiClient.post<ApiResponse<LeaseViolation>>(`/leases/violations/${violationId}/resolve/`, resolutionData);
    return response.data.data;
  }
};

// 🟢 WORKING: Document Management API
export const documentApi = {
  // Get lease documents
  getDocuments: async (leaseId: number): Promise<LeaseDocument[]> => {
    const response = await apiClient.get<ApiResponse<LeaseDocument[]>>(`/leases/${leaseId}/documents/`);
    return response.data.data;
  },

  // Generate lease document
  generateDocument: async (leaseId: number, documentData: {
    type: string;
    templateId?: number;
    variables?: Record<string, any>;
  }): Promise<LeaseDocument> => {
    const response = await apiClient.post<ApiResponse<LeaseDocument>>(`/leases/${leaseId}/documents/generate/`, documentData);
    return response.data.data;
  },

  // Upload document
  uploadDocument: async (leaseId: number, file: File, documentType: string): Promise<LeaseDocument> => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('type', documentType);
    
    const response = await apiClient.post<ApiResponse<LeaseDocument>>(`/leases/${leaseId}/documents/`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data.data;
  },

  // Download document
  downloadDocument: async (documentId: number): Promise<Blob> => {
    const response = await apiClient.get(`/leases/documents/${documentId}/download/`, {
      responseType: 'blob',
    });
    return response.data;
  },

  // Sign document
  signDocument: async (documentId: number, signatureData: {
    signerRole: string;
    signatureImage?: string;
  }): Promise<void> => {
    await apiClient.post(`/leases/documents/${documentId}/sign/`, signatureData);
  }
};

// 🟢 WORKING: Template Management API
export const templateApi = {
  // Get lease templates
  getTemplates: async (propertyType?: string): Promise<LeaseTemplate[]> => {
    const params = propertyType ? `?property_type=${propertyType}` : '';
    const response = await apiClient.get<ApiResponse<LeaseTemplate[]>>(`/leases/templates/${params}`);
    return response.data.data;
  },

  // Get template by ID
  getTemplate: async (id: number): Promise<LeaseTemplate> => {
    const response = await apiClient.get<ApiResponse<LeaseTemplate>>(`/leases/templates/${id}/`);
    return response.data.data;
  },

  // Create template
  createTemplate: async (templateData: Partial<LeaseTemplate>): Promise<LeaseTemplate> => {
    const response = await apiClient.post<ApiResponse<LeaseTemplate>>('/leases/templates/', templateData);
    return response.data.data;
  },

  // Update template
  updateTemplate: async (id: number, updates: Partial<LeaseTemplate>): Promise<LeaseTemplate> => {
    const response = await apiClient.patch<ApiResponse<LeaseTemplate>>(`/leases/templates/${id}/`, updates);
    return response.data.data;
  },

  // Delete template
  deleteTemplate: async (id: number): Promise<void> => {
    await apiClient.delete(`/leases/templates/${id}/`);
  }
};

// 🟢 WORKING: Dashboard and Analytics API
export const dashboardApi = {
  // Get lease dashboard data
  getLeaseDashboard: async (timeRange?: string): Promise<LeaseDashboardData> => {
    const params = timeRange ? `?time_range=${timeRange}` : '';
    const response = await apiClient.get<ApiResponse<LeaseDashboardData>>(`/leases/dashboard/${params}`);
    return response.data.data;
  },

  // Get tenant portal data
  getTenantPortal: async (leaseId: number): Promise<TenantPortalDashboard> => {
    const response = await apiClient.get<ApiResponse<TenantPortalDashboard>>(`/tenant/portal/${leaseId}/`);
    return response.data.data;
  },

  // Get lease analytics
  getLeaseAnalytics: async (filters?: {
    propertyId?: number[];
    dateRange?: string;
    groupBy?: string;
  }): Promise<any> => {
    const searchParams = new URLSearchParams();
    if (filters?.propertyId) filters.propertyId.forEach(id => searchParams.append('property_id', id.toString()));
    if (filters?.dateRange) searchParams.append('date_range', filters.dateRange);
    if (filters?.groupBy) searchParams.append('group_by', filters.groupBy);
    
    const response = await apiClient.get<ApiResponse<any>>(`/leases/analytics/?${searchParams.toString()}`);
    return response.data.data;
  }
};

// APIs are already exported above