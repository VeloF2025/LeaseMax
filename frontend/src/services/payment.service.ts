// 🟢 WORKING: Payment service for financial management
import { api } from '@/api/client';
import { FINANCIAL_ENDPOINTS } from '@/api/endpoints';
import {
  Payment,
  PaymentFormData,
  PaymentFilters,
  PaymentPlan,
  PaymentPlanInstallment,
  PaymentMethod
} from '@/types/financial.types';

export interface PaymentListResponse {
  results: Payment[];
  count: number;
  next?: string;
  previous?: string;
}

export interface PaymentProcessRequest {
  payment_id: string;
  payment_method: PaymentMethod;
  amount: number;
  external_reference?: string;
  metadata?: Record<string, any>;
}

export interface PaymentProcessResponse {
  success: boolean;
  payment: Payment;
  transaction_id?: string;
  message?: string;
}

export interface BulkPaymentRequest {
  payment_ids: string[];
  payment_method: PaymentMethod;
  total_amount: number;
}

export interface PaymentReceiptRequest {
  payment_id: string;
  email?: string;
  include_invoice?: boolean;
}

class PaymentService {
  /**
   * Get all payments with filtering and pagination
   */
  async getPayments(
    filters?: PaymentFilters,
    page?: number,
    pageSize?: number
  ): Promise<PaymentListResponse> {
    const params: Record<string, any> = {
      page: page || 1,
      page_size: pageSize || 20,
      ...filters,
    };

    // Handle array parameters
    if (filters?.status && filters.status.length > 0) {
      params.status = filters.status.join(',');
    }
    if (filters?.method && filters.method.length > 0) {
      params.method = filters.method.join(',');
    }

    return api.get(FINANCIAL_ENDPOINTS.PAYMENTS.LIST, { params });
  }

  /**
   * Get payment by ID
   */
  async getPayment(paymentId: string): Promise<Payment> {
    return api.get(FINANCIAL_ENDPOINTS.PAYMENTS.DETAIL(paymentId));
  }

  /**
   * Create a new payment record
   */
  async createPayment(paymentData: PaymentFormData): Promise<Payment> {
    const payload = {
      ...paymentData,
      payment_date: paymentData.payment_date || new Date().toISOString().split('T')[0],
    };

    return api.post(FINANCIAL_ENDPOINTS.PAYMENTS.CREATE, payload);
  }

  /**
   * Update payment information
   */
  async updatePayment(paymentId: string, paymentData: Partial<PaymentFormData>): Promise<Payment> {
    return api.patch(FINANCIAL_ENDPOINTS.PAYMENTS.DETAIL(paymentId), paymentData);
  }

  /**
   * Process payment (charge payment method)
   */
  async processPayment(processRequest: PaymentProcessRequest): Promise<PaymentProcessResponse> {
    return api.post(FINANCIAL_ENDPOINTS.PAYMENTS.PROCESS, processRequest);
  }

  /**
   * Process multiple payments in bulk
   */
  async processBulkPayments(bulkRequest: BulkPaymentRequest): Promise<{
    success: number;
    failed: number;
    results: { payment_id: string; success: boolean; error?: string }[];
  }> {
    return api.post('/financial/payments/bulk-process/', bulkRequest);
  }

  /**
   * Refund a payment
   */
  async refundPayment(paymentId: string, amount?: number, reason?: string): Promise<Payment> {
    const payload: any = {};
    if (amount !== undefined) payload.amount = amount;
    if (reason) payload.reason = reason;

    return api.post(FINANCIAL_ENDPOINTS.PAYMENTS.REFUND(paymentId), payload);
  }

  /**
   * Get available payment methods
   */
  async getPaymentMethods(): Promise<{
    methods: PaymentMethod[];
    default_method: PaymentMethod;
  }> {
    return api.get(FINANCIAL_ENDPOINTS.PAYMENTS.METHODS);
  }

  /**
   * Generate and send payment receipt
   */
  async generateReceipt(receiptRequest: PaymentReceiptRequest): Promise<{
    receipt_url: string;
    email_sent: boolean;
  }> {
    return api.post('/financial/payments/receipt/', receiptRequest);
  }

  /**
   * Get payment history for a tenant
   */
  async getTenantPaymentHistory(
    tenantId: string,
    startDate?: string,
    endDate?: string
  ): Promise<Payment[]> {
    const params: Record<string, any> = {
      tenant_id: tenantId,
    };
    
    if (startDate) params.start_date = startDate;
    if (endDate) params.end_date = endDate;

    const response = await api.get(FINANCIAL_ENDPOINTS.PAYMENTS.LIST, { params });
    return response.results || [];
  }

  /**
   * Get payment history for a property
   */
  async getPropertyPaymentHistory(
    propertyId: string,
    startDate?: string,
    endDate?: string
  ): Promise<Payment[]> {
    const params: Record<string, any> = {
      property_id: propertyId,
    };
    
    if (startDate) params.start_date = startDate;
    if (endDate) params.end_date = endDate;

    const response = await api.get(FINANCIAL_ENDPOINTS.PAYMENTS.LIST, { params });
    return response.results || [];
  }

  /**
   * Get overdue payments
   */
  async getOverduePayments(): Promise<Payment[]> {
    const today = new Date().toISOString().split('T')[0];
    const params = {
      status: 'pending',
      due_date__lt: today,
    };

    const response = await api.get(FINANCIAL_ENDPOINTS.PAYMENTS.LIST, { params });
    return response.results || [];
  }

  /**
   * Create payment plan for tenant
   */
  async createPaymentPlan(data: {
    tenant_id: string;
    total_amount: number;
    down_payment: number;
    installments: Omit<PaymentPlanInstallment, 'id' | 'status'>[];
    notes?: string;
  }): Promise<PaymentPlan> {
    return api.post('/financial/payment-plans/', data);
  }

  /**
   * Get payment plans
   */
  async getPaymentPlans(tenantId?: string): Promise<PaymentPlan[]> {
    const params: Record<string, any> = {};
    if (tenantId) params.tenant_id = tenantId;

    const response = await api.get('/financial/payment-plans/', { params });
    return response.results || [];
  }

  /**
   * Update payment plan status
   */
  async updatePaymentPlan(
    planId: string, 
    status: PaymentPlan['status']
  ): Promise<PaymentPlan> {
    return api.patch(`/financial/payment-plans/${planId}/`, { status });
  }

  /**
   * Record payment for payment plan installment
   */
  async recordInstallmentPayment(
    planId: string,
    installmentId: string,
    paymentData: {
      amount: number;
      method: PaymentMethod;
      reference_number?: string;
    }
  ): Promise<PaymentPlan> {
    return api.post(`/financial/payment-plans/${planId}/installments/${installmentId}/pay/`, paymentData);
  }

  /**
   * Export payments data
   */
  async exportPayments(
    filters?: PaymentFilters,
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
    if (filters?.method && filters.method.length > 0) {
      params.method = filters.method.join(',');
    }

    const response = await api.get(FINANCIAL_ENDPOINTS.TRANSACTIONS.EXPORT, {
      params,
      responseType: 'blob',
    });

    return response;
  }

  /**
   * Get payment statistics
   */
  async getPaymentStatistics(
    startDate?: string,
    endDate?: string,
    propertyId?: string
  ): Promise<{
    total_payments: number;
    total_amount: number;
    average_payment: number;
    on_time_rate: number;
    late_payments: number;
    failed_payments: number;
    collection_rate: number;
    payment_methods: Record<PaymentMethod, number>;
  }> {
    const params: Record<string, any> = {};
    if (startDate) params.start_date = startDate;
    if (endDate) params.end_date = endDate;
    if (propertyId) params.property_id = propertyId;

    return api.get('/financial/payments/statistics/', { params });
  }

  /**
   * Calculate late fees for overdue payments
   */
  async calculateLateFees(paymentId?: string): Promise<{
    payments_updated: number;
    total_late_fees: number;
    details: Array<{
      payment_id: string;
      late_fee_amount: number;
      days_overdue: number;
    }>;
  }> {
    const params: Record<string, any> = {};
    if (paymentId) params.payment_id = paymentId;

    return api.post('/financial/payments/calculate-late-fees/', params);
  }

  /**
   * Send payment reminders
   */
  async sendPaymentReminders(paymentIds: string[]): Promise<{
    sent: number;
    failed: number;
    details: Array<{
      payment_id: string;
      success: boolean;
      error?: string;
    }>;
  }> {
    return api.post('/financial/payments/send-reminders/', { payment_ids: paymentIds });
  }
}

export const paymentService = new PaymentService();
export default paymentService;