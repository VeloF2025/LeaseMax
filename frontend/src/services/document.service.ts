// 🟢 WORKING: Enhanced document service for lease management

import { apiClient } from './api/axiosConfig';
import type { LeaseDocument, LeaseTemplate, ApiResponse, PaginatedResponse } from '@/types';

export const documentService = {
  // Document Management
  getDocuments: async (leaseId: number): Promise<LeaseDocument[]> => {
    const response = await apiClient.get<ApiResponse<LeaseDocument[]>>(`/leases/${leaseId}/documents/`);
    return response.data.data;
  },

  uploadDocument: async (
    leaseId: number, 
    file: File, 
    documentType: string,
    metadata?: Record<string, any>
  ): Promise<LeaseDocument> => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('type', documentType);
    
    if (metadata) {
      Object.keys(metadata).forEach(key => {
        formData.append(`metadata[${key}]`, metadata[key]);
      });
    }
    
    const response = await apiClient.post<ApiResponse<LeaseDocument>>(
      `/leases/${leaseId}/documents/`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    );
    return response.data.data;
  },

  generateDocument: async (
    leaseId: number,
    templateId: number,
    variables: Record<string, any>
  ): Promise<LeaseDocument> => {
    const response = await apiClient.post<ApiResponse<LeaseDocument>>(
      `/leases/${leaseId}/documents/generate/`,
      {
        templateId,
        variables
      }
    );
    return response.data.data;
  },

  downloadDocument: async (documentId: number): Promise<Blob> => {
    const response = await apiClient.get(
      `/leases/documents/${documentId}/download/`,
      { responseType: 'blob' }
    );
    return response.data;
  },

  previewDocument: async (documentId: number): Promise<string> => {
    const response = await apiClient.get<{ previewUrl: string }>(
      `/leases/documents/${documentId}/preview/`
    );
    return response.data.previewUrl;
  },

  signDocument: async (
    documentId: number,
    signatureData: {
      signerRole: string;
      signatureImage?: string;
      ipAddress?: string;
    }
  ): Promise<void> => {
    await apiClient.post(`/leases/documents/${documentId}/sign/`, signatureData);
  },

  updateDocument: async (
    documentId: number,
    updates: Partial<LeaseDocument>
  ): Promise<LeaseDocument> => {
    const response = await apiClient.patch<ApiResponse<LeaseDocument>>(
      `/leases/documents/${documentId}/`,
      updates
    );
    return response.data.data;
  },

  deleteDocument: async (documentId: number): Promise<void> => {
    await apiClient.delete(`/leases/documents/${documentId}/`);
  },

  // Document Version Management
  getDocumentVersions: async (documentId: number): Promise<LeaseDocument[]> => {
    const response = await apiClient.get<ApiResponse<LeaseDocument[]>>(
      `/leases/documents/${documentId}/versions/`
    );
    return response.data.data;
  },

  createDocumentVersion: async (
    documentId: number,
    file: File,
    versionNotes?: string
  ): Promise<LeaseDocument> => {
    const formData = new FormData();
    formData.append('file', file);
    if (versionNotes) {
      formData.append('version_notes', versionNotes);
    }

    const response = await apiClient.post<ApiResponse<LeaseDocument>>(
      `/leases/documents/${documentId}/versions/`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    );
    return response.data.data;
  },

  // Bulk Document Operations
  bulkDownload: async (documentIds: number[]): Promise<Blob> => {
    const response = await apiClient.post(
      '/leases/documents/bulk-download/',
      { document_ids: documentIds },
      { responseType: 'blob' }
    );
    return response.data;
  },

  bulkDelete: async (documentIds: number[]): Promise<void> => {
    await apiClient.post('/leases/documents/bulk-delete/', {
      document_ids: documentIds
    });
  },

  // Document Search and Filtering
  searchDocuments: async (params: {
    query?: string;
    type?: string[];
    status?: string[];
    dateFrom?: string;
    dateTo?: string;
    leaseId?: number[];
    page?: number;
    pageSize?: number;
  }): Promise<PaginatedResponse<LeaseDocument>> => {
    const searchParams = new URLSearchParams();
    
    if (params.query) searchParams.append('q', params.query);
    if (params.type) params.type.forEach(t => searchParams.append('type', t));
    if (params.status) params.status.forEach(s => searchParams.append('status', s));
    if (params.dateFrom) searchParams.append('date_from', params.dateFrom);
    if (params.dateTo) searchParams.append('date_to', params.dateTo);
    if (params.leaseId) params.leaseId.forEach(id => searchParams.append('lease_id', id.toString()));
    if (params.page) searchParams.append('page', params.page.toString());
    if (params.pageSize) searchParams.append('page_size', params.pageSize.toString());

    const response = await apiClient.get<PaginatedResponse<LeaseDocument>>(
      `/leases/documents/search/?${searchParams.toString()}`
    );
    return response.data;
  },

  // Document Analytics
  getDocumentStats: async (leaseId?: number): Promise<{
    totalDocuments: number;
    documentsByType: Record<string, number>;
    documentsByStatus: Record<string, number>;
    recentActivity: Array<{
      action: string;
      document: LeaseDocument;
      timestamp: string;
      user: string;
    }>;
  }> => {
    const url = leaseId ? `/leases/${leaseId}/documents/stats/` : '/leases/documents/stats/';
    const response = await apiClient.get(url);
    return response.data;
  }
};