// 🟢 WORKING: Financial API service for comprehensive financial management
import { axiosApi } from './axiosConfig';
import {
  Transaction,
  Invoice,
  Expense,
  BankAccount,
  Budget,
  FinancialReport,
  PaymentProcessingRequest,
  InvoiceCreateRequest,
  ExpenseCreateRequest,
  BankAccountCreateRequest,
  BudgetCreateRequest,
  ReportGenerationRequest,
  TransactionSearchParams,
  InvoiceSearchParams,
  ExpenseSearchParams,
  FinancialDashboardData,
  CashFlowData,
  ProfitLossData,
  TaxReportData,
  ReconciliationData,
  PaymentSchedule,
  RecurringPayment,
  FinancialMetrics,
  BudgetAnalysis
} from '../../types';

const FINANCIAL_BASE_URL = '/api/v1/financial';

// 🟢 WORKING: Transaction Management API
export const transactionApi = {
  // Get all transactions with filtering and pagination
  getTransactions: async (params: TransactionSearchParams = {}) => {
    const response = await axiosApi.get(`${FINANCIAL_BASE_URL}/transactions/`, {
      params
    });
    return response.data;
  },

  // Get transaction by ID
  getTransaction: async (id: number) => {
    const response = await axiosApi.get(`${FINANCIAL_BASE_URL}/transactions/${id}/`);
    return response.data;
  },

  // Create new transaction
  createTransaction: async (data: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>) => {
    const response = await axiosApi.post(`${FINANCIAL_BASE_URL}/transactions/`, data);
    return response.data;
  },

  // Update transaction
  updateTransaction: async (id: number, data: Partial<Transaction>) => {
    const response = await axiosApi.patch(`${FINANCIAL_BASE_URL}/transactions/${id}/`, data);
    return response.data;
  },

  // Delete transaction
  deleteTransaction: async (id: number) => {
    await axiosApi.delete(`${FINANCIAL_BASE_URL}/transactions/${id}/`);
  },

  // Bulk import transactions
  importTransactions: async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await axiosApi.post(`${FINANCIAL_BASE_URL}/transactions/import/`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return response.data;
  },

  // Categorize transaction
  categorizeTransaction: async (id: number, category: string) => {
    const response = await axiosApi.post(`${FINANCIAL_BASE_URL}/transactions/${id}/categorize/`, {
      category
    });
    return response.data;
  }
};

// 🟢 WORKING: Payment Processing API
export const paymentApi = {
  // Process payment
  processPayment: async (data: PaymentProcessingRequest) => {
    const response = await axiosApi.post(`${FINANCIAL_BASE_URL}/payments/process/`, data);
    return response.data;
  },

  // Get payment methods
  getPaymentMethods: async () => {
    const response = await axiosApi.get(`${FINANCIAL_BASE_URL}/payments/methods/`);
    return response.data;
  },

  // Add payment method
  addPaymentMethod: async (data: any) => {
    const response = await axiosApi.post(`${FINANCIAL_BASE_URL}/payments/methods/`, data);
    return response.data;
  },

  // Get payment schedules
  getPaymentSchedules: async (propertyId?: number) => {
    const response = await axiosApi.get(`${FINANCIAL_BASE_URL}/payments/schedules/`, {
      params: propertyId ? { property_id: propertyId } : {}
    });
    return response.data;
  },

  // Create payment schedule
  createPaymentSchedule: async (data: Omit<PaymentSchedule, 'id' | 'createdAt' | 'updatedAt'>) => {
    const response = await axiosApi.post(`${FINANCIAL_BASE_URL}/payments/schedules/`, data);
    return response.data;
  },

  // Get recurring payments
  getRecurringPayments: async () => {
    const response = await axiosApi.get(`${FINANCIAL_BASE_URL}/payments/recurring/`);
    return response.data;
  },

  // Create recurring payment
  createRecurringPayment: async (data: Omit<RecurringPayment, 'id' | 'createdAt' | 'updatedAt'>) => {
    const response = await axiosApi.post(`${FINANCIAL_BASE_URL}/payments/recurring/`, data);
    return response.data;
  },

  // Cancel recurring payment
  cancelRecurringPayment: async (id: number) => {
    const response = await axiosApi.post(`${FINANCIAL_BASE_URL}/payments/recurring/${id}/cancel/`);
    return response.data;
  },

  // Get failed payments
  getFailedPayments: async () => {
    const response = await axiosApi.get(`${FINANCIAL_BASE_URL}/payments/failed/`);
    return response.data;
  },

  // Retry failed payment
  retryPayment: async (paymentId: number) => {
    const response = await axiosApi.post(`${FINANCIAL_BASE_URL}/payments/${paymentId}/retry/`);
    return response.data;
  }
};

// 🟢 WORKING: Invoice Management API
export const invoiceApi = {
  // Get all invoices with filtering
  getInvoices: async (params: InvoiceSearchParams = {}) => {
    const response = await axiosApi.get(`${FINANCIAL_BASE_URL}/invoices/`, {
      params
    });
    return response.data;
  },

  // Get invoice by ID
  getInvoice: async (id: number) => {
    const response = await axiosApi.get(`${FINANCIAL_BASE_URL}/invoices/${id}/`);
    return response.data;
  },

  // Create invoice
  createInvoice: async (data: InvoiceCreateRequest) => {
    const response = await axiosApi.post(`${FINANCIAL_BASE_URL}/invoices/`, data);
    return response.data;
  },

  // Update invoice
  updateInvoice: async (id: number, data: Partial<Invoice>) => {
    const response = await axiosApi.patch(`${FINANCIAL_BASE_URL}/invoices/${id}/`, data);
    return response.data;
  },

  // Delete invoice
  deleteInvoice: async (id: number) => {
    await axiosApi.delete(`${FINANCIAL_BASE_URL}/invoices/${id}/`);
  },

  // Send invoice
  sendInvoice: async (id: number, email?: string) => {
    const response = await axiosApi.post(`${FINANCIAL_BASE_URL}/invoices/${id}/send/`, {
      email
    });
    return response.data;
  },

  // Mark invoice as paid
  markAsPaid: async (id: number, paymentData?: any) => {
    const response = await axiosApi.post(`${FINANCIAL_BASE_URL}/invoices/${id}/mark-paid/`, paymentData);
    return response.data;
  },

  // Generate recurring invoices
  generateRecurringInvoices: async () => {
    const response = await axiosApi.post(`${FINANCIAL_BASE_URL}/invoices/generate-recurring/`);
    return response.data;
  },

  // Download invoice PDF
  downloadInvoicePDF: async (id: number) => {
    const response = await axiosApi.get(`${FINANCIAL_BASE_URL}/invoices/${id}/pdf/`, {
      responseType: 'blob'
    });
    return response.data;
  },

  // Batch invoice operations
  batchInvoiceOperations: async (invoiceIds: number[], operation: string, data?: any) => {
    const response = await axiosApi.post(`${FINANCIAL_BASE_URL}/invoices/batch/`, {
      invoice_ids: invoiceIds,
      operation,
      data
    });
    return response.data;
  }
};

// 🟢 WORKING: Expense Management API
export const expenseApi = {
  // Get all expenses with filtering
  getExpenses: async (params: ExpenseSearchParams = {}) => {
    const response = await axiosApi.get(`${FINANCIAL_BASE_URL}/expenses/`, {
      params
    });
    return response.data;
  },

  // Get expense by ID
  getExpense: async (id: number) => {
    const response = await axiosApi.get(`${FINANCIAL_BASE_URL}/expenses/${id}/`);
    return response.data;
  },

  // Create expense
  createExpense: async (data: ExpenseCreateRequest) => {
    const response = await axiosApi.post(`${FINANCIAL_BASE_URL}/expenses/`, data);
    return response.data;
  },

  // Update expense
  updateExpense: async (id: number, data: Partial<Expense>) => {
    const response = await axiosApi.patch(`${FINANCIAL_BASE_URL}/expenses/${id}/`, data);
    return response.data;
  },

  // Delete expense
  deleteExpense: async (id: number) => {
    await axiosApi.delete(`${FINANCIAL_BASE_URL}/expenses/${id}/`);
  },

  // Upload receipt
  uploadReceipt: async (expenseId: number, file: File) => {
    const formData = new FormData();
    formData.append('receipt', file);
    const response = await axiosApi.post(`${FINANCIAL_BASE_URL}/expenses/${expenseId}/receipt/`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return response.data;
  },

  // Get expense categories
  getExpenseCategories: async () => {
    const response = await axiosApi.get(`${FINANCIAL_BASE_URL}/expenses/categories/`);
    return response.data;
  },

  // OCR receipt processing
  processReceiptOCR: async (file: File) => {
    const formData = new FormData();
    formData.append('receipt', file);
    const response = await axiosApi.post(`${FINANCIAL_BASE_URL}/expenses/ocr/`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return response.data;
  },

  // Get recurring expenses
  getRecurringExpenses: async () => {
    const response = await axiosApi.get(`${FINANCIAL_BASE_URL}/expenses/recurring/`);
    return response.data;
  },

  // Create recurring expense
  createRecurringExpense: async (data: any) => {
    const response = await axiosApi.post(`${FINANCIAL_BASE_URL}/expenses/recurring/`, data);
    return response.data;
  }
};

// 🟢 WORKING: Budget Management API
export const budgetApi = {
  // Get all budgets
  getBudgets: async (year?: number) => {
    const response = await axiosApi.get(`${FINANCIAL_BASE_URL}/budgets/`, {
      params: year ? { year } : {}
    });
    return response.data;
  },

  // Get budget by ID
  getBudget: async (id: number) => {
    const response = await axiosApi.get(`${FINANCIAL_BASE_URL}/budgets/${id}/`);
    return response.data;
  },

  // Create budget
  createBudget: async (data: BudgetCreateRequest) => {
    const response = await axiosApi.post(`${FINANCIAL_BASE_URL}/budgets/`, data);
    return response.data;
  },

  // Update budget
  updateBudget: async (id: number, data: Partial<Budget>) => {
    const response = await axiosApi.patch(`${FINANCIAL_BASE_URL}/budgets/${id}/`, data);
    return response.data;
  },

  // Delete budget
  deleteBudget: async (id: number) => {
    await axiosApi.delete(`${FINANCIAL_BASE_URL}/budgets/${id}/`);
  },

  // Get budget analysis
  getBudgetAnalysis: async (budgetId: number): Promise<BudgetAnalysis> => {
    const response = await axiosApi.get(`${FINANCIAL_BASE_URL}/budgets/${budgetId}/analysis/`);
    return response.data;
  },

  // Get budget vs actual comparison
  getBudgetComparison: async (budgetId: number, period: string) => {
    const response = await axiosApi.get(`${FINANCIAL_BASE_URL}/budgets/${budgetId}/comparison/`, {
      params: { period }
    });
    return response.data;
  },

  // Forecast budget
  forecastBudget: async (budgetId: number, months: number) => {
    const response = await axiosApi.post(`${FINANCIAL_BASE_URL}/budgets/${budgetId}/forecast/`, {
      months
    });
    return response.data;
  }
};

// 🟢 WORKING: Bank Account Management API
export const bankAccountApi = {
  // Get all bank accounts
  getBankAccounts: async () => {
    const response = await axiosApi.get(`${FINANCIAL_BASE_URL}/accounts/`);
    return response.data;
  },

  // Get bank account by ID
  getBankAccount: async (id: number) => {
    const response = await axiosApi.get(`${FINANCIAL_BASE_URL}/accounts/${id}/`);
    return response.data;
  },

  // Create bank account
  createBankAccount: async (data: BankAccountCreateRequest) => {
    const response = await axiosApi.post(`${FINANCIAL_BASE_URL}/accounts/`, data);
    return response.data;
  },

  // Update bank account
  updateBankAccount: async (id: number, data: Partial<BankAccount>) => {
    const response = await axiosApi.patch(`${FINANCIAL_BASE_URL}/accounts/${id}/`, data);
    return response.data;
  },

  // Delete bank account
  deleteBankAccount: async (id: number) => {
    await axiosApi.delete(`${FINANCIAL_BASE_URL}/accounts/${id}/`);
  },

  // Sync transactions
  syncTransactions: async (accountId: number) => {
    const response = await axiosApi.post(`${FINANCIAL_BASE_URL}/accounts/${accountId}/sync/`);
    return response.data;
  },

  // Get reconciliation data
  getReconciliationData: async (accountId: number, date: string): Promise<ReconciliationData> => {
    const response = await axiosApi.get(`${FINANCIAL_BASE_URL}/accounts/${accountId}/reconciliation/`, {
      params: { date }
    });
    return response.data;
  },

  // Reconcile transactions
  reconcileTransactions: async (accountId: number, data: any) => {
    const response = await axiosApi.post(`${FINANCIAL_BASE_URL}/accounts/${accountId}/reconcile/`, data);
    return response.data;
  }
};

// 🟢 WORKING: Financial Reporting API
export const reportApi = {
  // Generate financial report
  generateReport: async (request: ReportGenerationRequest): Promise<FinancialReport> => {
    const response = await axiosApi.post(`${FINANCIAL_BASE_URL}/reports/generate/`, request);
    return response.data;
  },

  // Get saved reports
  getSavedReports: async () => {
    const response = await axiosApi.get(`${FINANCIAL_BASE_URL}/reports/`);
    return response.data;
  },

  // Save report
  saveReport: async (reportData: any) => {
    const response = await axiosApi.post(`${FINANCIAL_BASE_URL}/reports/save/`, reportData);
    return response.data;
  },

  // Delete saved report
  deleteReport: async (id: number) => {
    await axiosApi.delete(`${FINANCIAL_BASE_URL}/reports/${id}/`);
  },

  // Export report
  exportReport: async (reportId: number, format: 'pdf' | 'excel' | 'csv') => {
    const response = await axiosApi.get(`${FINANCIAL_BASE_URL}/reports/${reportId}/export/`, {
      params: { format },
      responseType: 'blob'
    });
    return response.data;
  },

  // Get P&L statement
  getProfitLossStatement: async (params: any): Promise<ProfitLossData> => {
    const response = await axiosApi.get(`${FINANCIAL_BASE_URL}/reports/profit-loss/`, {
      params
    });
    return response.data;
  },

  // Get cash flow statement
  getCashFlowStatement: async (params: any): Promise<CashFlowData> => {
    const response = await axiosApi.get(`${FINANCIAL_BASE_URL}/reports/cash-flow/`, {
      params
    });
    return response.data;
  },

  // Get tax reports
  getTaxReports: async (year: number): Promise<TaxReportData> => {
    const response = await axiosApi.get(`${FINANCIAL_BASE_URL}/reports/tax/`, {
      params: { year }
    });
    return response.data;
  },

  // Generate 1099 forms
  generate1099Forms: async (year: number) => {
    const response = await axiosApi.post(`${FINANCIAL_BASE_URL}/reports/1099/`, { year });
    return response.data;
  }
};

// 🟢 WORKING: Financial Dashboard API
export const dashboardApi = {
  // Get dashboard data
  getDashboardData: async (period: string = 'month'): Promise<FinancialDashboardData> => {
    const response = await axiosApi.get(`${FINANCIAL_BASE_URL}/dashboard/`, {
      params: { period }
    });
    return response.data;
  },

  // Get financial metrics
  getFinancialMetrics: async (propertyId?: number): Promise<FinancialMetrics> => {
    const response = await axiosApi.get(`${FINANCIAL_BASE_URL}/metrics/`, {
      params: propertyId ? { property_id: propertyId } : {}
    });
    return response.data;
  },

  // Get revenue analytics
  getRevenueAnalytics: async (params: any) => {
    const response = await axiosApi.get(`${FINANCIAL_BASE_URL}/analytics/revenue/`, {
      params
    });
    return response.data;
  },

  // Get expense analytics
  getExpenseAnalytics: async (params: any) => {
    const response = await axiosApi.get(`${FINANCIAL_BASE_URL}/analytics/expenses/`, {
      params
    });
    return response.data;
  },

  // Get property performance
  getPropertyPerformance: async (propertyId: number, period: string = 'year') => {
    const response = await axiosApi.get(`${FINANCIAL_BASE_URL}/analytics/property/${propertyId}/`, {
      params: { period }
    });
    return response.data;
  }
};

// 🟢 WORKING: Export all APIs
export const financialApi = {
  transactions: transactionApi,
  payments: paymentApi,
  invoices: invoiceApi,
  expenses: expenseApi,
  budgets: budgetApi,
  accounts: bankAccountApi,
  reports: reportApi,
  dashboard: dashboardApi
};

export default financialApi;