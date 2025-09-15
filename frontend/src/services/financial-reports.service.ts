// 🟢 WORKING: Financial reports service for comprehensive reporting
import { api } from '@/api/client';
import { FINANCIAL_ENDPOINTS } from '@/api/endpoints';
import {
  FinancialDashboardData,
  FinancialKPI,
  ProfitLossStatement,
  BalanceSheet,
  CashFlowData,
  AccountsReceivableAging,
  ExpenseData,
  RevenueData,
  ReportDateRange
} from '@/types/financial.types';

export interface CustomReportConfig {
  name: string;
  report_type: 'profit_loss' | 'balance_sheet' | 'cash_flow' | 'custom';
  date_range: ReportDateRange;
  filters: {
    property_ids?: string[];
    tenant_ids?: string[];
    categories?: string[];
    include_subtotals?: boolean;
    group_by?: 'property' | 'tenant' | 'category' | 'month';
  };
  columns: string[];
  format: 'table' | 'chart' | 'summary';
}

export interface ReportSchedule {
  id: string;
  name: string;
  report_config: CustomReportConfig;
  frequency: 'daily' | 'weekly' | 'monthly' | 'quarterly';
  recipients: string[];
  is_active: boolean;
  next_run: string;
}

export interface TaxReportData {
  tax_year: number;
  total_rental_income: number;
  total_expenses: number;
  depreciation: number;
  net_rental_income: number;
  expense_categories: Record<string, number>;
  property_breakdown: Array<{
    property_id: string;
    property_name: string;
    rental_income: number;
    expenses: number;
    net_income: number;
  }>;
  tax_documents: Array<{
    document_type: string;
    document_url: string;
    property_id?: string;
  }>;
}

export interface RentRollData {
  property_id: string;
  property_name: string;
  units: Array<{
    unit_id: string;
    unit_number: string;
    tenant_name?: string;
    lease_start?: string;
    lease_end?: string;
    current_rent: number;
    security_deposit: number;
    occupancy_status: 'occupied' | 'vacant' | 'notice_given';
    last_payment_date?: string;
    balance_due: number;
  }>;
  totals: {
    total_units: number;
    occupied_units: number;
    vacant_units: number;
    total_rent: number;
    collected_rent: number;
    outstanding_balance: number;
    occupancy_rate: number;
  };
}

class FinancialReportsService {
  /**
   * Get financial dashboard data
   */
  async getDashboardData(
    dateRange?: ReportDateRange,
    propertyIds?: string[]
  ): Promise<FinancialDashboardData> {
    const params: Record<string, any> = {};
    
    if (dateRange) {
      params.start_date = dateRange.start_date;
      params.end_date = dateRange.end_date;
      params.period_type = dateRange.period_type;
    }
    
    if (propertyIds && propertyIds.length > 0) {
      params.property_ids = propertyIds.join(',');
    }

    return api.get('/financial/dashboard/', { params });
  }

  /**
   * Get financial KPIs
   */
  async getKPIs(
    startDate?: string,
    endDate?: string,
    propertyIds?: string[]
  ): Promise<FinancialKPI> {
    const params: Record<string, any> = {};
    
    if (startDate) params.start_date = startDate;
    if (endDate) params.end_date = endDate;
    if (propertyIds && propertyIds.length > 0) {
      params.property_ids = propertyIds.join(',');
    }

    return api.get('/financial/kpis/', { params });
  }

  /**
   * Generate Profit & Loss statement
   */
  async getProfitLossStatement(
    dateRange: ReportDateRange,
    propertyIds?: string[]
  ): Promise<ProfitLossStatement> {
    const params: Record<string, any> = {
      start_date: dateRange.start_date,
      end_date: dateRange.end_date,
      period_type: dateRange.period_type,
    };
    
    if (propertyIds && propertyIds.length > 0) {
      params.property_ids = propertyIds.join(',');
    }

    return api.get(FINANCIAL_ENDPOINTS.REPORTS.PROFIT_LOSS, { params });
  }

  /**
   * Generate Balance Sheet
   */
  async getBalanceSheet(
    asOfDate: string,
    propertyIds?: string[]
  ): Promise<BalanceSheet> {
    const params: Record<string, any> = {
      as_of_date: asOfDate,
    };
    
    if (propertyIds && propertyIds.length > 0) {
      params.property_ids = propertyIds.join(',');
    }

    return api.get(FINANCIAL_ENDPOINTS.REPORTS.BALANCE_SHEET, { params });
  }

  /**
   * Generate Cash Flow statement
   */
  async getCashFlowStatement(
    dateRange: ReportDateRange,
    propertyIds?: string[]
  ): Promise<{
    period: string;
    operating_activities: {
      net_income: number;
      depreciation: number;
      accounts_receivable_change: number;
      accounts_payable_change: number;
      net_cash_from_operations: number;
    };
    investing_activities: {
      property_purchases: number;
      property_sales: number;
      capital_improvements: number;
      net_cash_from_investing: number;
    };
    financing_activities: {
      loan_proceeds: number;
      loan_payments: number;
      owner_contributions: number;
      owner_distributions: number;
      net_cash_from_financing: number;
    };
    net_change_in_cash: number;
    beginning_cash: number;
    ending_cash: number;
  }> {
    const params: Record<string, any> = {
      start_date: dateRange.start_date,
      end_date: dateRange.end_date,
      period_type: dateRange.period_type,
    };
    
    if (propertyIds && propertyIds.length > 0) {
      params.property_ids = propertyIds.join(',');
    }

    return api.get(FINANCIAL_ENDPOINTS.REPORTS.CASH_FLOW, { params });
  }

  /**
   * Get Accounts Receivable aging report
   */
  async getAccountsReceivableAging(
    asOfDate?: string,
    propertyIds?: string[]
  ): Promise<{
    as_of_date: string;
    aging_buckets: AccountsReceivableAging;
    tenant_details: Array<{
      tenant_id: string;
      tenant_name: string;
      property_name: string;
      current: number;
      days_30: number;
      days_60: number;
      days_90: number;
      over_90: number;
      total_due: number;
    }>;
    total_outstanding: number;
  }> {
    const params: Record<string, any> = {};
    
    if (asOfDate) params.as_of_date = asOfDate;
    if (propertyIds && propertyIds.length > 0) {
      params.property_ids = propertyIds.join(',');
    }

    return api.get(FINANCIAL_ENDPOINTS.REPORTS.AGING, { params });
  }

  /**
   * Get revenue trend data
   */
  async getRevenueTrend(
    dateRange: ReportDateRange,
    propertyIds?: string[]
  ): Promise<RevenueData[]> {
    const params: Record<string, any> = {
      start_date: dateRange.start_date,
      end_date: dateRange.end_date,
      period_type: dateRange.period_type,
    };
    
    if (propertyIds && propertyIds.length > 0) {
      params.property_ids = propertyIds.join(',');
    }

    const response = await api.get('/financial/reports/revenue-trend/', { params });
    return response.data || [];
  }

  /**
   * Get expense breakdown data
   */
  async getExpenseBreakdown(
    dateRange: ReportDateRange,
    propertyIds?: string[]
  ): Promise<ExpenseData[]> {
    const params: Record<string, any> = {
      start_date: dateRange.start_date,
      end_date: dateRange.end_date,
      period_type: dateRange.period_type,
    };
    
    if (propertyIds && propertyIds.length > 0) {
      params.property_ids = propertyIds.join(',');
    }

    const response = await api.get('/financial/reports/expense-breakdown/', { params });
    return response.data || [];
  }

  /**
   * Generate rent roll report
   */
  async getRentRoll(
    asOfDate: string,
    propertyIds?: string[]
  ): Promise<RentRollData[]> {
    const params: Record<string, any> = {
      as_of_date: asOfDate,
    };
    
    if (propertyIds && propertyIds.length > 0) {
      params.property_ids = propertyIds.join(',');
    }

    const response = await api.get('/financial/reports/rent-roll/', { params });
    return response.results || [];
  }

  /**
   * Generate tax report
   */
  async getTaxReport(taxYear: number, propertyIds?: string[]): Promise<TaxReportData> {
    const params: Record<string, any> = {
      tax_year: taxYear,
    };
    
    if (propertyIds && propertyIds.length > 0) {
      params.property_ids = propertyIds.join(',');
    }

    return api.get(FINANCIAL_ENDPOINTS.REPORTS.TAX, { params });
  }

  /**
   * Create custom report
   */
  async createCustomReport(config: CustomReportConfig): Promise<{
    report_id: string;
    data: any;
    metadata: {
      generated_at: string;
      total_rows: number;
      filters_applied: Record<string, any>;
    };
  }> {
    return api.post(FINANCIAL_ENDPOINTS.REPORTS.CUSTOM, config);
  }

  /**
   * Get saved custom reports
   */
  async getSavedReports(): Promise<Array<{
    id: string;
    name: string;
    config: CustomReportConfig;
    created_at: string;
    last_run: string;
    is_scheduled: boolean;
  }>> {
    const response = await api.get('/financial/reports/saved/');
    return response.results || [];
  }

  /**
   * Schedule report
   */
  async scheduleReport(schedule: Omit<ReportSchedule, 'id' | 'next_run'>): Promise<ReportSchedule> {
    return api.post('/financial/reports/schedule/', schedule);
  }

  /**
   * Get scheduled reports
   */
  async getScheduledReports(): Promise<ReportSchedule[]> {
    const response = await api.get('/financial/reports/schedule/');
    return response.results || [];
  }

  /**
   * Update report schedule
   */
  async updateReportSchedule(
    scheduleId: string, 
    updates: Partial<Omit<ReportSchedule, 'id' | 'next_run'>>
  ): Promise<ReportSchedule> {
    return api.patch(`/financial/reports/schedule/${scheduleId}/`, updates);
  }

  /**
   * Delete report schedule
   */
  async deleteReportSchedule(scheduleId: string): Promise<void> {
    return api.delete(`/financial/reports/schedule/${scheduleId}/`);
  }

  /**
   * Export report to various formats
   */
  async exportReport(
    reportType: string,
    config: any,
    format: 'pdf' | 'xlsx' | 'csv' = 'pdf'
  ): Promise<Blob> {
    const response = await api.post(
      `/financial/reports/export/`,
      { report_type: reportType, config, format },
      { responseType: 'blob' }
    );

    return response;
  }

  /**
   * Get report history
   */
  async getReportHistory(
    reportType?: string,
    page?: number,
    pageSize?: number
  ): Promise<{
    results: Array<{
      id: string;
      report_type: string;
      generated_at: string;
      generated_by: string;
      file_url?: string;
      parameters: Record<string, any>;
    }>;
    count: number;
  }> {
    const params: Record<string, any> = {
      page: page || 1,
      page_size: pageSize || 20,
    };
    
    if (reportType) params.report_type = reportType;

    return api.get('/financial/reports/history/', { params });
  }

  /**
   * Get property performance comparison
   */
  async getPropertyComparison(
    propertyIds: string[],
    dateRange: ReportDateRange,
    metrics: string[] = ['revenue', 'expenses', 'net_income', 'occupancy_rate']
  ): Promise<Array<{
    property_id: string;
    property_name: string;
    metrics: Record<string, number>;
    rank: number;
    percentile: number;
  }>> {
    const params = {
      property_ids: propertyIds.join(','),
      start_date: dateRange.start_date,
      end_date: dateRange.end_date,
      metrics: metrics.join(','),
    };

    const response = await api.get('/financial/reports/property-comparison/', { params });
    return response.results || [];
  }

  /**
   * Get budget variance report
   */
  async getBudgetVarianceReport(
    budgetId: string,
    dateRange?: ReportDateRange
  ): Promise<{
    budget_name: string;
    period: string;
    categories: Array<{
      category: string;
      budgeted: number;
      actual: number;
      variance: number;
      variance_percentage: number;
      status: 'over' | 'under' | 'on_track';
    }>;
    summary: {
      total_budgeted: number;
      total_actual: number;
      total_variance: number;
      variance_percentage: number;
    };
  }> {
    const params: Record<string, any> = {
      budget_id: budgetId,
    };
    
    if (dateRange) {
      params.start_date = dateRange.start_date;
      params.end_date = dateRange.end_date;
    }

    return api.get('/financial/reports/budget-variance/', { params });
  }

  /**
   * Get cash flow forecast
   */
  async getCashFlowForecast(
    months: number = 12,
    propertyIds?: string[]
  ): Promise<Array<{
    period: string;
    projected_income: number;
    projected_expenses: number;
    projected_cash_flow: number;
    confidence_level: number;
    assumptions: string[];
  }>> {
    const params: Record<string, any> = {
      months,
    };
    
    if (propertyIds && propertyIds.length > 0) {
      params.property_ids = propertyIds.join(',');
    }

    const response = await api.get('/financial/reports/cash-flow-forecast/', { params });
    return response.data || [];
  }
}

export const financialReportsService = new FinancialReportsService();
export default financialReportsService;