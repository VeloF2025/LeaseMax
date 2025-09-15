// 🟢 WORKING: Enhanced template service for lease agreement builders

import { apiClient } from './api/axiosConfig';
import type { 
  LeaseTemplate, 
  LeaseClause, 
  LeaseVariable, 
  PropertyType,
  ApiResponse, 
  PaginatedResponse 
} from '@/types';

export const templateService = {
  // Template Management
  getTemplates: async (params?: {
    propertyType?: PropertyType;
    jurisdiction?: string;
    isActive?: boolean;
    page?: number;
    pageSize?: number;
  }): Promise<PaginatedResponse<LeaseTemplate>> => {
    const searchParams = new URLSearchParams();
    
    if (params?.propertyType) searchParams.append('property_type', params.propertyType);
    if (params?.jurisdiction) searchParams.append('jurisdiction', params.jurisdiction);
    if (params?.isActive !== undefined) searchParams.append('is_active', params.isActive.toString());
    if (params?.page) searchParams.append('page', params.page.toString());
    if (params?.pageSize) searchParams.append('page_size', params.pageSize.toString());

    const response = await apiClient.get<PaginatedResponse<LeaseTemplate>>(
      `/leases/templates/?${searchParams.toString()}`
    );
    return response.data;
  },

  getTemplate: async (id: number): Promise<LeaseTemplate> => {
    const response = await apiClient.get<ApiResponse<LeaseTemplate>>(`/leases/templates/${id}/`);
    return response.data.data;
  },

  createTemplate: async (templateData: Omit<LeaseTemplate, 'id' | 'createdBy' | 'version'>): Promise<LeaseTemplate> => {
    const response = await apiClient.post<ApiResponse<LeaseTemplate>>(
      '/leases/templates/',
      templateData
    );
    return response.data.data;
  },

  updateTemplate: async (id: number, updates: Partial<LeaseTemplate>): Promise<LeaseTemplate> => {
    const response = await apiClient.patch<ApiResponse<LeaseTemplate>>(
      `/leases/templates/${id}/`,
      updates
    );
    return response.data.data;
  },

  deleteTemplate: async (id: number): Promise<void> => {
    await apiClient.delete(`/leases/templates/${id}/`);
  },

  duplicateTemplate: async (id: number, newName: string): Promise<LeaseTemplate> => {
    const response = await apiClient.post<ApiResponse<LeaseTemplate>>(
      `/leases/templates/${id}/duplicate/`,
      { name: newName }
    );
    return response.data.data;
  },

  // Template Version Management
  getTemplateVersions: async (id: number): Promise<LeaseTemplate[]> => {
    const response = await apiClient.get<ApiResponse<LeaseTemplate[]>>(
      `/leases/templates/${id}/versions/`
    );
    return response.data.data;
  },

  createTemplateVersion: async (
    id: number, 
    versionData: {
      changes?: string;
      notes?: string;
    }
  ): Promise<LeaseTemplate> => {
    const response = await apiClient.post<ApiResponse<LeaseTemplate>>(
      `/leases/templates/${id}/versions/`,
      versionData
    );
    return response.data.data;
  },

  revertToVersion: async (id: number, versionId: number): Promise<LeaseTemplate> => {
    const response = await apiClient.post<ApiResponse<LeaseTemplate>>(
      `/leases/templates/${id}/revert/${versionId}/`
    );
    return response.data.data;
  },

  // Clause Management
  getStandardClauses: async (category?: string): Promise<LeaseClause[]> => {
    const url = category 
      ? `/leases/templates/clauses/?category=${category}`
      : '/leases/templates/clauses/';
    
    const response = await apiClient.get<ApiResponse<LeaseClause[]>>(url);
    return response.data.data;
  },

  createCustomClause: async (clauseData: Omit<LeaseClause, 'id'>): Promise<LeaseClause> => {
    const response = await apiClient.post<ApiResponse<LeaseClause>>(
      '/leases/templates/clauses/',
      clauseData
    );
    return response.data.data;
  },

  updateClause: async (id: number, updates: Partial<LeaseClause>): Promise<LeaseClause> => {
    const response = await apiClient.patch<ApiResponse<LeaseClause>>(
      `/leases/templates/clauses/${id}/`,
      updates
    );
    return response.data.data;
  },

  deleteClause: async (id: number): Promise<void> => {
    await apiClient.delete(`/leases/templates/clauses/${id}/`);
  },

  // Variable Management
  getTemplateVariables: async (templateId: number): Promise<LeaseVariable[]> => {
    const response = await apiClient.get<ApiResponse<LeaseVariable[]>>(
      `/leases/templates/${templateId}/variables/`
    );
    return response.data.data;
  },

  createVariable: async (
    templateId: number,
    variableData: Omit<LeaseVariable, 'name'>
  ): Promise<LeaseVariable> => {
    const response = await apiClient.post<ApiResponse<LeaseVariable>>(
      `/leases/templates/${templateId}/variables/`,
      variableData
    );
    return response.data.data;
  },

  updateVariable: async (
    templateId: number,
    variableName: string,
    updates: Partial<LeaseVariable>
  ): Promise<LeaseVariable> => {
    const response = await apiClient.patch<ApiResponse<LeaseVariable>>(
      `/leases/templates/${templateId}/variables/${variableName}/`,
      updates
    );
    return response.data.data;
  },

  deleteVariable: async (templateId: number, variableName: string): Promise<void> => {
    await apiClient.delete(`/leases/templates/${templateId}/variables/${variableName}/`);
  },

  // Template Validation and Preview
  validateTemplate: async (templateData: Partial<LeaseTemplate>): Promise<{
    isValid: boolean;
    errors: Array<{
      field: string;
      message: string;
      severity: 'error' | 'warning';
    }>;
    warnings: string[];
  }> => {
    const response = await apiClient.post('/leases/templates/validate/', templateData);
    return response.data;
  },

  previewTemplate: async (
    templateId: number,
    variables: Record<string, any>
  ): Promise<{
    html: string;
    pdf?: string; // Base64 encoded PDF
    variables_used: string[];
    variables_missing: string[];
  }> => {
    const response = await apiClient.post(`/leases/templates/${templateId}/preview/`, {
      variables
    });
    return response.data;
  },

  // Template Analytics
  getTemplateUsage: async (id: number): Promise<{
    totalUses: number;
    recentUses: Array<{
      leaseId: number;
      tenant: string;
      property: string;
      createdAt: string;
    }>;
    popularVariables: Array<{
      variable: string;
      usageCount: number;
    }>;
  }> => {
    const response = await apiClient.get(`/leases/templates/${id}/usage/`);
    return response.data;
  },

  getTemplateStats: async (): Promise<{
    totalTemplates: number;
    activeTemplates: number;
    templatesByType: Record<PropertyType, number>;
    templatesByJurisdiction: Record<string, number>;
    mostUsedTemplates: Array<{
      template: LeaseTemplate;
      usageCount: number;
    }>;
  }> => {
    const response = await apiClient.get('/leases/templates/stats/');
    return response.data;
  },

  // Template Import/Export
  exportTemplate: async (id: number, format: 'json' | 'pdf' | 'docx'): Promise<Blob> => {
    const response = await apiClient.get(
      `/leases/templates/${id}/export/?format=${format}`,
      { responseType: 'blob' }
    );
    return response.data;
  },

  importTemplate: async (file: File, options?: {
    overwriteExisting?: boolean;
    validateOnly?: boolean;
  }): Promise<{
    template?: LeaseTemplate;
    errors?: string[];
    warnings?: string[];
  }> => {
    const formData = new FormData();
    formData.append('file', file);
    
    if (options?.overwriteExisting) {
      formData.append('overwrite_existing', 'true');
    }
    
    if (options?.validateOnly) {
      formData.append('validate_only', 'true');
    }

    const response = await apiClient.post('/leases/templates/import/', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  // Template Collaboration
  shareTemplate: async (
    id: number,
    shareData: {
      userEmails: string[];
      permissions: 'view' | 'edit' | 'admin';
      message?: string;
    }
  ): Promise<void> => {
    await apiClient.post(`/leases/templates/${id}/share/`, shareData);
  },

  getTemplatePermissions: async (id: number): Promise<Array<{
    user: {
      id: number;
      email: string;
      name: string;
    };
    permission: 'view' | 'edit' | 'admin';
    grantedAt: string;
    grantedBy: string;
  }>> => {
    const response = await apiClient.get(`/leases/templates/${id}/permissions/`);
    return response.data;
  },

  updateTemplatePermission: async (
    id: number,
    userId: number,
    permission: 'view' | 'edit' | 'admin'
  ): Promise<void> => {
    await apiClient.patch(`/leases/templates/${id}/permissions/${userId}/`, {
      permission
    });
  },

  revokeTemplateAccess: async (id: number, userId: number): Promise<void> => {
    await apiClient.delete(`/leases/templates/${id}/permissions/${userId}/`);
  }
};