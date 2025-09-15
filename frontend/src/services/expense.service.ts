// 🟢 WORKING: Expense service for financial management
import { api } from '@/api/client';
import { FINANCIAL_ENDPOINTS } from '@/api/endpoints';
import {
  Expense,
  ExpenseFormData,
  ExpenseFilters,
  ExpenseCategory,
  ExpenseStatus
} from '@/types/financial.types';

export interface ExpenseListResponse {
  results: Expense[];
  count: number;
  next?: string;
  previous?: string;
}

export interface ExpenseApprovalRequest {
  expense_id: string;
  action: 'approve' | 'reject';
  notes?: string;
}

export interface BulkExpenseRequest {
  expenses: Array<{
    amount: number;
    category: ExpenseCategory;
    description: string;
    vendor_id?: string;
    property_id?: string;
    expense_date: string;
  }>;
}

export interface ExpenseReceiptUpload {
  expense_id: string;
  file: File;
  description?: string;
}

export interface RecurringExpenseSetup {
  expense_id: string;
  frequency: 'monthly' | 'quarterly' | 'annually';
  start_date: string;
  end_date?: string;
  max_occurrences?: number;
}

class ExpenseService {
  /**
   * Get all expenses with filtering and pagination
   */
  async getExpenses(
    filters?: ExpenseFilters,
    page?: number,
    pageSize?: number
  ): Promise<ExpenseListResponse> {
    const params: Record<string, any> = {
      page: page || 1,
      page_size: pageSize || 20,
      ...filters,
    };

    // Handle array parameters
    if (filters?.status && filters.status.length > 0) {
      params.status = filters.status.join(',');
    }
    if (filters?.category && filters.category.length > 0) {
      params.category = filters.category.join(',');
    }

    return api.get(FINANCIAL_ENDPOINTS.EXPENSES.LIST, { params });
  }

  /**
   * Get expense by ID
   */
  async getExpense(expenseId: string): Promise<Expense> {
    return api.get(FINANCIAL_ENDPOINTS.EXPENSES.DETAIL(expenseId));
  }

  /**
   * Create new expense
   */
  async createExpense(expenseData: ExpenseFormData): Promise<Expense> {
    const payload = {
      ...expenseData,
      status: ExpenseStatus.DRAFT,
    };

    return api.post(FINANCIAL_ENDPOINTS.EXPENSES.CREATE, payload);
  }

  /**
   * Update expense
   */
  async updateExpense(expenseId: string, expenseData: Partial<ExpenseFormData>): Promise<Expense> {
    return api.patch(FINANCIAL_ENDPOINTS.EXPENSES.DETAIL(expenseId), expenseData);
  }

  /**
   * Delete expense
   */
  async deleteExpense(expenseId: string): Promise<void> {
    return api.delete(FINANCIAL_ENDPOINTS.EXPENSES.DETAIL(expenseId));
  }

  /**
   * Submit expense for approval
   */
  async submitForApproval(expenseId: string): Promise<Expense> {
    return api.post(`/financial/expenses/${expenseId}/submit/`, {});
  }

  /**
   * Approve or reject expense
   */
  async processApproval(approvalRequest: ExpenseApprovalRequest): Promise<Expense> {
    return api.post(
      FINANCIAL_ENDPOINTS.EXPENSES.APPROVE(approvalRequest.expense_id),
      {
        action: approvalRequest.action,
        notes: approvalRequest.notes,
      }
    );
  }

  /**
   * Upload expense receipt
   */
  async uploadReceipt(receiptData: ExpenseReceiptUpload): Promise<Expense> {
    const formData = new FormData();
    formData.append('file', receiptData.file);
    if (receiptData.description) {
      formData.append('description', receiptData.description);
    }

    return api.post(`/financial/expenses/${receiptData.expense_id}/receipt/`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
  }

  /**
   * Download expense receipt
   */
  async downloadReceipt(expenseId: string): Promise<Blob> {
    const response = await api.get(`/financial/expenses/${expenseId}/receipt/`, {
      responseType: 'blob',
    });
    return response;
  }

  /**
   * Get expense categories
   */
  async getExpenseCategories(): Promise<Array<{
    category: ExpenseCategory;
    name: string;
    description?: string;
    budget_allocation?: number;
    is_active: boolean;
  }>> {
    const response = await api.get(FINANCIAL_ENDPOINTS.EXPENSES.CATEGORIES);
    return response.results || [];
  }

  /**
   * Create bulk expenses
   */
  async createBulkExpenses(bulkRequest: BulkExpenseRequest): Promise<{
    created: number;
    failed: number;
    expenses: Expense[];
    errors: Array<{
      index: number;
      error: string;
    }>;
  }> {
    return api.post('/financial/expenses/bulk/', bulkRequest);
  }

  /**
   * Get expenses by property
   */
  async getPropertyExpenses(
    propertyId: string,
    startDate?: string,
    endDate?: string
  ): Promise<Expense[]> {
    const params: Record<string, any> = {
      property_id: propertyId,
    };
    
    if (startDate) params.start_date = startDate;
    if (endDate) params.end_date = endDate;

    const response = await api.get(FINANCIAL_ENDPOINTS.EXPENSES.LIST, { params });
    return response.results || [];
  }

  /**
   * Get expenses by vendor
   */
  async getVendorExpenses(
    vendorId: string,
    startDate?: string,
    endDate?: string
  ): Promise<Expense[]> {
    const params: Record<string, any> = {
      vendor_id: vendorId,
    };
    
    if (startDate) params.start_date = startDate;
    if (endDate) params.end_date = endDate;

    const response = await api.get(FINANCIAL_ENDPOINTS.EXPENSES.LIST, { params });
    return response.results || [];
  }

  /**
   * Get pending approvals
   */
  async getPendingApprovals(): Promise<Expense[]> {
    const params = {
      status: ExpenseStatus.PENDING_APPROVAL,
    };

    const response = await api.get(FINANCIAL_ENDPOINTS.EXPENSES.LIST, { params });
    return response.results || [];
  }

  /**
   * Setup recurring expense
   */
  async setupRecurringExpense(setup: RecurringExpenseSetup): Promise<{
    recurring_expense_id: string;
    next_expense_date: string;
    total_scheduled: number;
  }> {
    return api.post(`/financial/expenses/${setup.expense_id}/setup-recurring/`, setup);
  }

  /**
   * Get recurring expenses
   */
  async getRecurringExpenses(): Promise<Array<{
    id: string;
    original_expense_id: string;
    frequency: string;
    next_expense_date: string;
    is_active: boolean;
    expenses_created: number;
    template_data: Expense;
  }>> {
    const response = await api.get('/financial/expenses/recurring/');
    return response.results || [];
  }

  /**
   * Cancel recurring expense
   */
  async cancelRecurringExpense(recurringExpenseId: string): Promise<void> {
    return api.post(`/financial/expenses/recurring/${recurringExpenseId}/cancel/`);
  }

  /**
   * Get expense statistics
   */
  async getExpenseStatistics(
    startDate?: string,
    endDate?: string,
    propertyId?: string
  ): Promise<{
    total_expenses: number;
    total_amount: number;
    average_expense: number;
    pending_approvals: number;
    approved_amount: number;
    rejected_count: number;
    category_breakdown: Record<ExpenseCategory, number>;
    monthly_trend: Array<{
      month: string;
      amount: number;
      count: number;
    }>;
    top_vendors: Array<{
      vendor_id: string;
      vendor_name: string;
      total_amount: number;
      expense_count: number;
    }>;
  }> {
    const params: Record<string, any> = {};
    if (startDate) params.start_date = startDate;
    if (endDate) params.end_date = endDate;
    if (propertyId) params.property_id = propertyId;

    return api.get('/financial/expenses/statistics/', { params });
  }

  /**
   * Get expense reports
   */
  async getExpenseReport(
    startDate: string,
    endDate: string,
    groupBy: 'category' | 'vendor' | 'property' | 'month' = 'category',
    propertyIds?: string[]
  ): Promise<{
    report_period: string;
    total_amount: number;
    total_count: number;
    groups: Array<{
      group_name: string;
      group_id?: string;
      total_amount: number;
      expense_count: number;
      percentage: number;
      expenses: Expense[];
    }>;
  }> {
    const params: Record<string, any> = {
      start_date: startDate,
      end_date: endDate,
      group_by: groupBy,
    };
    
    if (propertyIds && propertyIds.length > 0) {
      params.property_ids = propertyIds.join(',');
    }

    return api.get('/financial/expenses/report/', { params });
  }

  /**
   * Export expenses
   */
  async exportExpenses(
    filters?: ExpenseFilters,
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
    if (filters?.category && filters.category.length > 0) {
      params.category = filters.category.join(',');
    }

    const response = await api.get('/financial/expenses/export/', {
      params,
      responseType: 'blob',
    });

    return response;
  }

  /**
   * Mark expense as paid
   */
  async markAsPaid(
    expenseId: string,
    paymentData: {
      payment_date: string;
      payment_method: string;
      reference_number?: string;
      notes?: string;
    }
  ): Promise<Expense> {
    return api.post(`/financial/expenses/${expenseId}/mark-paid/`, paymentData);
  }

  /**
   * Duplicate expense
   */
  async duplicateExpense(
    expenseId: string,
    modifications?: {
      expense_date?: string;
      amount?: number;
      description?: string;
    }
  ): Promise<Expense> {
    return api.post(`/financial/expenses/${expenseId}/duplicate/`, modifications || {});
  }

  /**
   * OCR receipt processing (placeholder implementation)
   */
  async processReceiptOCR(file: File): Promise<{
    amount?: number;
    vendor?: string;
    date?: string;
    category?: ExpenseCategory;
    description?: string;
    confidence_score: number;
    raw_text: string;
  }> {
    const formData = new FormData();
    formData.append('receipt', file);

    return api.post('/financial/expenses/ocr/', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
  }

  /**
   * Get expense approval workflow
   */
  async getApprovalWorkflow(): Promise<{
    approval_levels: Array<{
      level: number;
      name: string;
      amount_threshold: number;
      approver_roles: string[];
      is_required: boolean;
    }>;
    current_user_level: number;
    can_approve: boolean;
  }> {
    return api.get('/financial/expenses/approval-workflow/');
  }

  /**
   * Update expense category budget
   */
  async updateCategoryBudget(
    category: ExpenseCategory,
    budgetData: {
      monthly_budget: number;
      annual_budget: number;
      alert_threshold: number;
    }
  ): Promise<void> {
    return api.patch(`/financial/expenses/categories/${category}/budget/`, budgetData);
  }

  /**
   * Get expense alerts
   */
  async getExpenseAlerts(): Promise<Array<{
    id: string;
    type: 'budget_exceeded' | 'approval_pending' | 'duplicate_expense' | 'missing_receipt';
    category?: ExpenseCategory;
    property_id?: string;
    expense_id?: string;
    message: string;
    severity: 'low' | 'medium' | 'high';
    created_at: string;
  }>> {
    const response = await api.get('/financial/expenses/alerts/');
    return response.results || [];
  }
}

export const expenseService = new ExpenseService();
export default expenseService;