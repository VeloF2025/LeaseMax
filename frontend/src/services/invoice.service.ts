// 🟢 WORKING: Invoice service for financial management
import { api } from '@/api/client';
import { FINANCIAL_ENDPOINTS } from '@/api/endpoints';
import {
  Invoice,
  InvoiceFormData,
  InvoiceFilters,
  InvoiceStatus,
  InvoiceType,
  InvoiceLineItem
} from '@/types/financial.types';

export interface InvoiceListResponse {
  results: Invoice[];
  count: number;
  next?: string;
  previous?: string;
}

export interface InvoiceTemplate {
  id: string;
  name: string;
  type: InvoiceType;
  line_items: Omit<InvoiceLineItem, 'id' | 'total_amount' | 'tax_amount'>[];
  terms?: string;
  notes?: string;
  is_default: boolean;
}

export interface BulkInvoiceRequest {
  tenant_ids: string[];
  template_id?: string;
  type: InvoiceType;
  due_date: string;
  line_items?: Omit<InvoiceLineItem, 'id' | 'total_amount' | 'tax_amount'>[];
  send_immediately?: boolean;
}

export interface InvoiceEmailRequest {
  invoice_id: string;
  to_email?: string;
  subject?: string;
  message?: string;
  include_pdf?: boolean;
}

export interface CreditNoteRequest {
  invoice_id: string;
  amount: number;
  reason: string;
  line_items?: Array<{
    description: string;
    amount: number;
  }>;
}

class InvoiceService {
  /**
   * Get all invoices with filtering and pagination
   */
  async getInvoices(
    filters?: InvoiceFilters,
    page?: number,
    pageSize?: number
  ): Promise<InvoiceListResponse> {
    const params: Record<string, any> = {
      page: page || 1,
      page_size: pageSize || 20,
      ...filters,
    };

    // Handle array parameters
    if (filters?.status && filters.status.length > 0) {
      params.status = filters.status.join(',');
    }
    if (filters?.type && filters.type.length > 0) {
      params.type = filters.type.join(',');
    }

    return api.get(FINANCIAL_ENDPOINTS.INVOICES.LIST, { params });
  }

  /**
   * Get invoice by ID
   */
  async getInvoice(invoiceId: string): Promise<Invoice> {
    return api.get(FINANCIAL_ENDPOINTS.INVOICES.DETAIL(invoiceId));
  }

  /**
   * Create a new invoice
   */
  async createInvoice(invoiceData: InvoiceFormData): Promise<Invoice> {
    // Calculate line item totals
    const processedLineItems = invoiceData.line_items.map(item => ({
      ...item,
      total_amount: item.quantity * item.unit_price,
      tax_amount: item.tax_rate ? (item.quantity * item.unit_price * item.tax_rate / 100) : 0,
    }));

    const payload = {
      ...invoiceData,
      line_items: processedLineItems,
      issue_date: new Date().toISOString().split('T')[0],
    };

    return api.post(FINANCIAL_ENDPOINTS.INVOICES.CREATE, payload);
  }

  /**
   * Update invoice
   */
  async updateInvoice(invoiceId: string, invoiceData: Partial<InvoiceFormData>): Promise<Invoice> {
    // Process line items if provided
    let processedData = { ...invoiceData };
    if (invoiceData.line_items) {
      processedData.line_items = invoiceData.line_items.map(item => ({
        ...item,
        total_amount: item.quantity * item.unit_price,
        tax_amount: item.tax_rate ? (item.quantity * item.unit_price * item.tax_rate / 100) : 0,
      }));
    }

    return api.patch(FINANCIAL_ENDPOINTS.INVOICES.DETAIL(invoiceId), processedData);
  }

  /**
   * Delete invoice (only if draft)
   */
  async deleteInvoice(invoiceId: string): Promise<void> {
    return api.delete(FINANCIAL_ENDPOINTS.INVOICES.DETAIL(invoiceId));
  }

  /**
   * Send invoice via email
   */
  async sendInvoice(emailRequest: InvoiceEmailRequest): Promise<{
    success: boolean;
    message: string;
    sent_at: string;
  }> {
    return api.post(FINANCIAL_ENDPOINTS.INVOICES.SEND(emailRequest.invoice_id), emailRequest);
  }

  /**
   * Download invoice PDF
   */
  async downloadInvoice(invoiceId: string): Promise<Blob> {
    const response = await api.get(FINANCIAL_ENDPOINTS.INVOICES.DOWNLOAD(invoiceId), {
      responseType: 'blob',
    });
    return response;
  }

  /**
   * Generate invoice PDF preview
   */
  async previewInvoice(invoiceData: InvoiceFormData): Promise<Blob> {
    const response = await api.post('/financial/invoices/preview/', invoiceData, {
      responseType: 'blob',
    });
    return response;
  }

  /**
   * Create bulk invoices
   */
  async createBulkInvoices(bulkRequest: BulkInvoiceRequest): Promise<{
    created: number;
    failed: number;
    invoices: Invoice[];
    errors: Array<{
      tenant_id: string;
      error: string;
    }>;
  }> {
    return api.post(FINANCIAL_ENDPOINTS.INVOICES.BATCH, bulkRequest);
  }

  /**
   * Get invoice templates
   */
  async getInvoiceTemplates(): Promise<InvoiceTemplate[]> {
    const response = await api.get('/financial/invoices/templates/');
    return response.results || [];
  }

  /**
   * Create invoice template
   */
  async createInvoiceTemplate(template: Omit<InvoiceTemplate, 'id'>): Promise<InvoiceTemplate> {
    return api.post('/financial/invoices/templates/', template);
  }

  /**
   * Update invoice template
   */
  async updateInvoiceTemplate(
    templateId: string, 
    template: Partial<Omit<InvoiceTemplate, 'id'>>
  ): Promise<InvoiceTemplate> {
    return api.patch(`/financial/invoices/templates/${templateId}/`, template);
  }

  /**
   * Delete invoice template
   */
  async deleteInvoiceTemplate(templateId: string): Promise<void> {
    return api.delete(`/financial/invoices/templates/${templateId}/`);
  }

  /**
   * Get overdue invoices
   */
  async getOverdueInvoices(): Promise<Invoice[]> {
    const today = new Date().toISOString().split('T')[0];
    const params = {
      due_date__lt: today,
      status: [InvoiceStatus.SENT, InvoiceStatus.VIEWED, InvoiceStatus.PARTIALLY_PAID].join(','),
    };

    const response = await api.get(FINANCIAL_ENDPOINTS.INVOICES.LIST, { params });
    return response.results || [];
  }

  /**
   * Update invoice status
   */
  async updateInvoiceStatus(invoiceId: string, status: InvoiceStatus): Promise<Invoice> {
    return api.patch(FINANCIAL_ENDPOINTS.INVOICES.DETAIL(invoiceId), { status });
  }

  /**
   * Mark invoice as paid
   */
  async markInvoiceAsPaid(
    invoiceId: string, 
    paymentData: {
      payment_date: string;
      amount: number;
      method: string;
      reference_number?: string;
    }
  ): Promise<Invoice> {
    return api.post(`/financial/invoices/${invoiceId}/mark-paid/`, paymentData);
  }

  /**
   * Create credit note
   */
  async createCreditNote(creditNoteRequest: CreditNoteRequest): Promise<{
    credit_note_id: string;
    amount: number;
    invoice: Invoice;
  }> {
    return api.post('/financial/invoices/credit-notes/', creditNoteRequest);
  }

  /**
   * Get invoice history for tenant
   */
  async getTenantInvoiceHistory(
    tenantId: string,
    startDate?: string,
    endDate?: string
  ): Promise<Invoice[]> {
    const params: Record<string, any> = {
      tenant_id: tenantId,
    };
    
    if (startDate) params.start_date = startDate;
    if (endDate) params.end_date = endDate;

    const response = await api.get(FINANCIAL_ENDPOINTS.INVOICES.LIST, { params });
    return response.results || [];
  }

  /**
   * Get invoice statistics
   */
  async getInvoiceStatistics(
    startDate?: string,
    endDate?: string,
    propertyId?: string
  ): Promise<{
    total_invoices: number;
    total_amount: number;
    paid_amount: number;
    outstanding_amount: number;
    overdue_amount: number;
    average_days_to_pay: number;
    collection_rate: number;
    status_breakdown: Record<InvoiceStatus, number>;
    type_breakdown: Record<InvoiceType, number>;
  }> {
    const params: Record<string, any> = {};
    if (startDate) params.start_date = startDate;
    if (endDate) params.end_date = endDate;
    if (propertyId) params.property_id = propertyId;

    return api.get('/financial/invoices/statistics/', { params });
  }

  /**
   * Send invoice reminders
   */
  async sendInvoiceReminders(
    invoiceIds: string[],
    reminderType: 'first' | 'second' | 'final' = 'first'
  ): Promise<{
    sent: number;
    failed: number;
    details: Array<{
      invoice_id: string;
      success: boolean;
      error?: string;
    }>;
  }> {
    return api.post('/financial/invoices/send-reminders/', {
      invoice_ids: invoiceIds,
      reminder_type: reminderType,
    });
  }

  /**
   * Setup recurring invoice
   */
  async setupRecurringInvoice(invoiceId: string, recurringData: {
    frequency: 'monthly' | 'quarterly' | 'annually';
    start_date: string;
    end_date?: string;
    max_occurrences?: number;
  }): Promise<{
    recurring_invoice_id: string;
    next_invoice_date: string;
    total_scheduled: number;
  }> {
    return api.post(`/financial/invoices/${invoiceId}/setup-recurring/`, recurringData);
  }

  /**
   * Get recurring invoices
   */
  async getRecurringInvoices(): Promise<Array<{
    id: string;
    original_invoice_id: string;
    frequency: string;
    next_invoice_date: string;
    is_active: boolean;
    invoices_created: number;
    template_data: Invoice;
  }>> {
    const response = await api.get('/financial/invoices/recurring/');
    return response.results || [];
  }

  /**
   * Cancel recurring invoice
   */
  async cancelRecurringInvoice(recurringInvoiceId: string): Promise<void> {
    return api.post(`/financial/invoices/recurring/${recurringInvoiceId}/cancel/`);
  }

  /**
   * Export invoices
   */
  async exportInvoices(
    filters?: InvoiceFilters,
    format: 'csv' | 'xlsx' | 'pdf' = 'csv'
  ): Promise<Blob> {
    const params: Record<string, any> = {
      format,
      ...filters,
    };

    // Handle array parameters
    if (filters?.status && filters.status.length > 0) {
      params.status = filters.status.join(',');
    }
    if (filters?.type && filters.type.length > 0) {
      params.type = filters.type.join(',');
    }

    const response = await api.get('/financial/invoices/export/', {
      params,
      responseType: 'blob',
    });

    return response;
  }

  /**
   * Duplicate invoice
   */
  async duplicateInvoice(invoiceId: string, modifications?: {
    tenant_id?: string;
    due_date?: string;
    type?: InvoiceType;
  }): Promise<Invoice> {
    return api.post(`/financial/invoices/${invoiceId}/duplicate/`, modifications || {});
  }

  /**
   * Void invoice
   */
  async voidInvoice(invoiceId: string, reason: string): Promise<Invoice> {
    return api.post(`/financial/invoices/${invoiceId}/void/`, { reason });
  }
}

export const invoiceService = new InvoiceService();
export default invoiceService;