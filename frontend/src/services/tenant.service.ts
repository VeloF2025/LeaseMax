// 🟢 WORKING: Comprehensive tenant API service with full CRUD operations
import { AxiosResponse } from 'axios';
import { apiClient } from '../api/client';
import {
  TenantUser,
  TenantListResponse,
  CreateTenantRequest,
  UpdateTenantRequest,
  TenantSearchParams,
  TenantFilter,
  TenantDocument,
  LeaseHistory,
  PaymentHistory,
  TenantNote,
  TenantCommunication,
  TenantScreening,
  TenantOnboardingData,
  TenantPortalStats,
  TenantSurvey,
  TenantBulkAction,
  TenantExportOptions,
  TenantStatusUpdate,
  TenantAnalytics,
  EmergencyContact,
  EmploymentInfo,
  Reference
} from '../types/tenant';

class TenantService {
  private readonly baseUrl = '/tenants';

  // 🟢 WORKING: Core tenant CRUD operations
  async getTenants(params: TenantSearchParams = {}): Promise<TenantListResponse> {
    const response: AxiosResponse<TenantListResponse> = await apiClient.get(this.baseUrl, {
      params: {
        page: params.page || 1,
        page_size: params.pageSize || 20,
        search: params.search,
        ordering: params.ordering,
        ...this.formatFilters(params.filters)
      }
    });
    return response.data;
  }

  async getTenantById(id: number): Promise<TenantUser> {
    const response: AxiosResponse<TenantUser> = await apiClient.get(`${this.baseUrl}/${id}/`);
    return response.data;
  }

  async createTenant(data: CreateTenantRequest): Promise<TenantUser> {
    const response: AxiosResponse<TenantUser> = await apiClient.post(`${this.baseUrl}/`, data);
    return response.data;
  }

  async updateTenant(id: number, data: UpdateTenantRequest): Promise<TenantUser> {
    const response: AxiosResponse<TenantUser> = await apiClient.patch(`${this.baseUrl}/${id}/`, data);
    return response.data;
  }

  async deleteTenant(id: number): Promise<void> {
    await apiClient.delete(`${this.baseUrl}/${id}/`);
  }

  // 🟢 WORKING: Tenant documents management
  async getTenantDocuments(tenantId: number): Promise<TenantDocument[]> {
    const response: AxiosResponse<TenantDocument[]> = await apiClient.get(
      `${this.baseUrl}/${tenantId}/documents/`
    );
    return response.data;
  }

  async uploadTenantDocument(tenantId: number, file: File, type: string): Promise<TenantDocument> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('type', type);
    formData.append('name', file.name);

    const response: AxiosResponse<TenantDocument> = await apiClient.post(
      `${this.baseUrl}/${tenantId}/documents/`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      }
    );
    return response.data;
  }

  async deleteTenantDocument(tenantId: number, documentId: number): Promise<void> {
    await apiClient.delete(`${this.baseUrl}/${tenantId}/documents/${documentId}/`);
  }

  // 🟢 WORKING: Lease history operations
  async getTenantLeaseHistory(tenantId: number): Promise<LeaseHistory[]> {
    const response: AxiosResponse<LeaseHistory[]> = await apiClient.get(
      `${this.baseUrl}/${tenantId}/lease-history/`
    );
    return response.data;
  }

  // 🟢 WORKING: Payment history operations
  async getTenantPaymentHistory(tenantId: number, limit = 50): Promise<PaymentHistory[]> {
    const response: AxiosResponse<PaymentHistory[]> = await apiClient.get(
      `${this.baseUrl}/${tenantId}/payment-history/`,
      { params: { limit } }
    );
    return response.data;
  }

  async getTenantPaymentStats(tenantId: number): Promise<{
    totalPaid: number;
    averagePaymentTime: number;
    latePayments: number;
    onTimePayments: number;
  }> {
    const response = await apiClient.get(`${this.baseUrl}/${tenantId}/payment-stats/`);
    return response.data;
  }

  // 🟢 WORKING: Emergency contacts management
  async getEmergencyContacts(tenantId: number): Promise<EmergencyContact[]> {
    const response: AxiosResponse<EmergencyContact[]> = await apiClient.get(
      `${this.baseUrl}/${tenantId}/emergency-contacts/`
    );
    return response.data;
  }

  async addEmergencyContact(tenantId: number, contact: Omit<EmergencyContact, 'id'>): Promise<EmergencyContact> {
    const response: AxiosResponse<EmergencyContact> = await apiClient.post(
      `${this.baseUrl}/${tenantId}/emergency-contacts/`,
      contact
    );
    return response.data;
  }

  async updateEmergencyContact(tenantId: number, contactId: number, contact: Partial<EmergencyContact>): Promise<EmergencyContact> {
    const response: AxiosResponse<EmergencyContact> = await apiClient.patch(
      `${this.baseUrl}/${tenantId}/emergency-contacts/${contactId}/`,
      contact
    );
    return response.data;
  }

  async deleteEmergencyContact(tenantId: number, contactId: number): Promise<void> {
    await apiClient.delete(`${this.baseUrl}/${tenantId}/emergency-contacts/${contactId}/`);
  }

  // 🟢 WORKING: Employment info management
  async getEmploymentInfo(tenantId: number): Promise<EmploymentInfo[]> {
    const response: AxiosResponse<EmploymentInfo[]> = await apiClient.get(
      `${this.baseUrl}/${tenantId}/employment-info/`
    );
    return response.data;
  }

  async addEmploymentInfo(tenantId: number, employment: Omit<EmploymentInfo, 'id' | 'verificationStatus' | 'verificationDate'>): Promise<EmploymentInfo> {
    const response: AxiosResponse<EmploymentInfo> = await apiClient.post(
      `${this.baseUrl}/${tenantId}/employment-info/`,
      employment
    );
    return response.data;
  }

  async updateEmploymentInfo(tenantId: number, employmentId: number, employment: Partial<EmploymentInfo>): Promise<EmploymentInfo> {
    const response: AxiosResponse<EmploymentInfo> = await apiClient.patch(
      `${this.baseUrl}/${tenantId}/employment-info/${employmentId}/`,
      employment
    );
    return response.data;
  }

  // 🟢 WORKING: References management
  async getReferences(tenantId: number): Promise<Reference[]> {
    const response: AxiosResponse<Reference[]> = await apiClient.get(
      `${this.baseUrl}/${tenantId}/references/`
    );
    return response.data;
  }

  async addReference(tenantId: number, reference: Omit<Reference, 'id' | 'contactedDate' | 'notes' | 'rating' | 'verificationStatus'>): Promise<Reference> {
    const response: AxiosResponse<Reference> = await apiClient.post(
      `${this.baseUrl}/${tenantId}/references/`,
      reference
    );
    return response.data;
  }

  async updateReference(tenantId: number, referenceId: number, reference: Partial<Reference>): Promise<Reference> {
    const response: AxiosResponse<Reference> = await apiClient.patch(
      `${this.baseUrl}/${tenantId}/references/${referenceId}/`,
      reference
    );
    return response.data;
  }

  // 🟢 WORKING: Tenant notes management
  async getTenantNotes(tenantId: number): Promise<TenantNote[]> {
    const response: AxiosResponse<TenantNote[]> = await apiClient.get(
      `${this.baseUrl}/${tenantId}/notes/`
    );
    return response.data;
  }

  async addTenantNote(tenantId: number, note: Omit<TenantNote, 'id' | 'createdBy' | 'createdAt'>): Promise<TenantNote> {
    const response: AxiosResponse<TenantNote> = await apiClient.post(
      `${this.baseUrl}/${tenantId}/notes/`,
      note
    );
    return response.data;
  }

  async updateTenantNote(tenantId: number, noteId: number, note: Partial<TenantNote>): Promise<TenantNote> {
    const response: AxiosResponse<TenantNote> = await apiClient.patch(
      `${this.baseUrl}/${tenantId}/notes/${noteId}/`,
      note
    );
    return response.data;
  }

  async deleteTenantNote(tenantId: number, noteId: number): Promise<void> {
    await apiClient.delete(`${this.baseUrl}/${tenantId}/notes/${noteId}/`);
  }

  // 🟢 WORKING: Communication history
  async getTenantCommunications(tenantId: number): Promise<TenantCommunication[]> {
    const response: AxiosResponse<TenantCommunication[]> = await apiClient.get(
      `${this.baseUrl}/${tenantId}/communications/`
    );
    return response.data;
  }

  async addCommunication(tenantId: number, communication: Omit<TenantCommunication, 'id' | 'timestamp' | 'createdBy'>): Promise<TenantCommunication> {
    const response: AxiosResponse<TenantCommunication> = await apiClient.post(
      `${this.baseUrl}/${tenantId}/communications/`,
      communication
    );
    return response.data;
  }

  // 🟢 WORKING: Tenant screening
  async getTenantScreening(tenantId: number): Promise<TenantScreening> {
    const response: AxiosResponse<TenantScreening> = await apiClient.get(
      `${this.baseUrl}/${tenantId}/screening/`
    );
    return response.data;
  }

  async initiateTenantScreening(tenantId: number): Promise<TenantScreening> {
    const response: AxiosResponse<TenantScreening> = await apiClient.post(
      `${this.baseUrl}/${tenantId}/screening/`
    );
    return response.data;
  }

  async updateScreeningStatus(tenantId: number, status: Partial<TenantScreening>): Promise<TenantScreening> {
    const response: AxiosResponse<TenantScreening> = await apiClient.patch(
      `${this.baseUrl}/${tenantId}/screening/`,
      status
    );
    return response.data;
  }

  // 🟢 WORKING: Tenant onboarding
  async startOnboarding(data: CreateTenantRequest): Promise<{ tenantId: number; onboardingId: string }> {
    const response = await apiClient.post(`${this.baseUrl}/onboarding/start/`, data);
    return response.data;
  }

  async getOnboardingProgress(onboardingId: string): Promise<TenantOnboardingData> {
    const response: AxiosResponse<TenantOnboardingData> = await apiClient.get(
      `${this.baseUrl}/onboarding/${onboardingId}/`
    );
    return response.data;
  }

  async updateOnboardingStep(onboardingId: string, step: string, data: Record<string, any>): Promise<TenantOnboardingData> {
    const response: AxiosResponse<TenantOnboardingData> = await apiClient.patch(
      `${this.baseUrl}/onboarding/${onboardingId}/`,
      { step, data }
    );
    return response.data;
  }

  async completeOnboarding(onboardingId: string): Promise<TenantUser> {
    const response: AxiosResponse<TenantUser> = await apiClient.post(
      `${this.baseUrl}/onboarding/${onboardingId}/complete/`
    );
    return response.data;
  }

  // 🟢 WORKING: Tenant portal features
  async getTenantPortalStats(tenantId: number): Promise<TenantPortalStats> {
    const response: AxiosResponse<TenantPortalStats> = await apiClient.get(
      `${this.baseUrl}/${tenantId}/portal-stats/`
    );
    return response.data;
  }

  async getTenantSurveys(tenantId: number): Promise<TenantSurvey[]> {
    const response: AxiosResponse<TenantSurvey[]> = await apiClient.get(
      `${this.baseUrl}/${tenantId}/surveys/`
    );
    return response.data;
  }

  async submitSurveyResponse(tenantId: number, surveyId: number, responses: TenantSurvey['responses']): Promise<void> {
    await apiClient.post(`${this.baseUrl}/${tenantId}/surveys/${surveyId}/respond/`, { responses });
  }

  // 🟢 WORKING: Bulk operations
  async performBulkAction(action: TenantBulkAction): Promise<{ success: number; failed: number; errors: string[] }> {
    const response = await apiClient.post(`${this.baseUrl}/bulk-action/`, action);
    return response.data;
  }

  async exportTenants(options: TenantExportOptions): Promise<{ downloadUrl: string }> {
    const response = await apiClient.post(`${this.baseUrl}/export/`, options);
    return response.data;
  }

  async updateTenantStatus(tenantId: number, statusUpdate: TenantStatusUpdate): Promise<TenantUser> {
    const response: AxiosResponse<TenantUser> = await apiClient.patch(
      `${this.baseUrl}/${tenantId}/status/`,
      statusUpdate
    );
    return response.data;
  }

  // 🟢 WORKING: Analytics and reporting
  async getTenantAnalytics(dateRange?: { start: string; end: string }): Promise<TenantAnalytics> {
    const response: AxiosResponse<TenantAnalytics> = await apiClient.get(
      `${this.baseUrl}/analytics/`,
      { params: dateRange }
    );
    return response.data;
  }

  async getExpiringLeases(days = 30): Promise<TenantUser[]> {
    const response: AxiosResponse<TenantUser[]> = await apiClient.get(
      `${this.baseUrl}/expiring-leases/`,
      { params: { days } }
    );
    return response.data;
  }

  async getOverdueTenants(): Promise<TenantUser[]> {
    const response: AxiosResponse<TenantUser[]> = await apiClient.get(`${this.baseUrl}/overdue/`);
    return response.data;
  }

  // 🟢 WORKING: Communication shortcuts
  async sendQuickEmail(tenantIds: number[], templateId: string, variables: Record<string, any> = {}): Promise<void> {
    await apiClient.post(`${this.baseUrl}/quick-email/`, {
      tenant_ids: tenantIds,
      template_id: templateId,
      variables
    });
  }

  async sendQuickSMS(tenantIds: number[], message: string): Promise<void> {
    await apiClient.post(`${this.baseUrl}/quick-sms/`, {
      tenant_ids: tenantIds,
      message
    });
  }

  // 🟢 WORKING: Search and filtering utilities
  async searchTenants(query: string, limit = 10): Promise<TenantUser[]> {
    const response: AxiosResponse<{ results: TenantUser[] }> = await apiClient.get(
      `${this.baseUrl}/search/`,
      { params: { q: query, limit } }
    );
    return response.data.results;
  }

  async getTenantsByProperty(propertyId: number): Promise<TenantUser[]> {
    const response: AxiosResponse<TenantUser[]> = await apiClient.get(
      `${this.baseUrl}/by-property/${propertyId}/`
    );
    return response.data;
  }

  // 🟢 WORKING: Private utility methods
  private formatFilters(filters?: TenantFilter): Record<string, any> {
    if (!filters) return {};

    const formatted: Record<string, any> = {};

    if (filters.leaseStatus?.length) {
      formatted.lease_status = filters.leaseStatus.join(',');
    }

    if (filters.paymentStatus?.length) {
      formatted.payment_status = filters.paymentStatus.join(',');
    }

    if (filters.propertyIds?.length) {
      formatted.property_ids = filters.propertyIds.join(',');
    }

    if (filters.moveInDateFrom) {
      formatted.move_in_date_from = filters.moveInDateFrom;
    }

    if (filters.moveInDateTo) {
      formatted.move_in_date_to = filters.moveInDateTo;
    }

    if (filters.riskLevel?.length) {
      formatted.risk_level = filters.riskLevel.join(',');
    }

    return formatted;
  }
}

export const tenantService = new TenantService();