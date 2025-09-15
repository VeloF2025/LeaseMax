// 🟢 WORKING: Budget service for financial management
import { api } from '@/api/client';
import { FINANCIAL_ENDPOINTS } from '@/api/endpoints';
import {
  Budget,
  BudgetFormData,
  BudgetCategory,
  ExpenseCategory
} from '@/types/financial.types';

export interface BudgetListResponse {
  results: Budget[];
  count: number;
  next?: string;
  previous?: string;
}

export interface BudgetVarianceAnalysis {
  budget_id: string;
  period: string;
  categories: Array<{
    category: ExpenseCategory;
    budgeted: number;
    actual: number;
    variance: number;
    variance_percentage: number;
    trend: 'improving' | 'worsening' | 'stable';
    forecast: number;
  }>;
  overall_variance: number;
  performance_score: number;
  recommendations: string[];
}

export interface BudgetTemplate {
  id: string;
  name: string;
  description?: string;
  categories: Array<{
    category: ExpenseCategory;
    percentage_of_revenue: number;
    fixed_amount?: number;
  }>;
  is_default: boolean;
}

export interface BudgetForecast {
  budget_id: string;
  forecast_months: number;
  projections: Array<{
    month: string;
    projected_revenue: number;
    projected_expenses: number;
    projected_net: number;
    confidence_level: number;
  }>;
  key_assumptions: string[];
  risk_factors: string[];
}

class BudgetService {
  /**
   * Get all budgets with filtering and pagination
   */
  async getBudgets(
    page?: number,
    pageSize?: number,
    propertyId?: string,
    year?: number
  ): Promise<BudgetListResponse> {
    const params: Record<string, any> = {
      page: page || 1,
      page_size: pageSize || 20,
    };

    if (propertyId) params.property_id = propertyId;
    if (year) params.year = year;

    return api.get(FINANCIAL_ENDPOINTS.BUDGETS.LIST, { params });
  }

  /**
   * Get budget by ID
   */
  async getBudget(budgetId: string): Promise<Budget> {
    return api.get(FINANCIAL_ENDPOINTS.BUDGETS.DETAIL(budgetId));
  }

  /**
   * Create new budget
   */
  async createBudget(budgetData: BudgetFormData): Promise<Budget> {
    const payload = {
      ...budgetData,
      status: 'draft' as const,
    };

    return api.post(FINANCIAL_ENDPOINTS.BUDGETS.CREATE, payload);
  }

  /**
   * Update budget
   */
  async updateBudget(budgetId: string, budgetData: Partial<BudgetFormData>): Promise<Budget> {
    return api.patch(FINANCIAL_ENDPOINTS.BUDGETS.DETAIL(budgetId), budgetData);
  }

  /**
   * Delete budget
   */
  async deleteBudget(budgetId: string): Promise<void> {
    return api.delete(FINANCIAL_ENDPOINTS.BUDGETS.DETAIL(budgetId));
  }

  /**
   * Update budget status
   */
  async updateBudgetStatus(budgetId: string, status: Budget['status']): Promise<Budget> {
    return api.patch(FINANCIAL_ENDPOINTS.BUDGETS.DETAIL(budgetId), { status });
  }

  /**
   * Copy budget from previous year
   */
  async copyBudget(
    sourceBudgetId: string,
    targetYear: number,
    adjustments?: {
      revenue_increase_percentage?: number;
      expense_increase_percentage?: number;
      category_adjustments?: Record<ExpenseCategory, number>;
    }
  ): Promise<Budget> {
    return api.post(`/financial/budgets/${sourceBudgetId}/copy/`, {
      target_year: targetYear,
      adjustments,
    });
  }

  /**
   * Get budget templates
   */
  async getBudgetTemplates(): Promise<BudgetTemplate[]> {
    const response = await api.get('/financial/budgets/templates/');
    return response.results || [];
  }

  /**
   * Create budget template
   */
  async createBudgetTemplate(template: Omit<BudgetTemplate, 'id'>): Promise<BudgetTemplate> {
    return api.post('/financial/budgets/templates/', template);
  }

  /**
   * Create budget from template
   */
  async createBudgetFromTemplate(
    templateId: string,
    budgetData: {
      name: string;
      year: number;
      property_id?: string;
      estimated_revenue: number;
    }
  ): Promise<Budget> {
    return api.post(`/financial/budgets/templates/${templateId}/create-budget/`, budgetData);
  }

  /**
   * Get budget variance analysis
   */
  async getBudgetVariance(
    budgetId: string,
    periodStart?: string,
    periodEnd?: string
  ): Promise<BudgetVarianceAnalysis> {
    const params: Record<string, any> = {};
    if (periodStart) params.period_start = periodStart;
    if (periodEnd) params.period_end = periodEnd;

    return api.get(`/financial/budgets/${budgetId}/variance/`, { params });
  }

  /**
   * Get budget performance metrics
   */
  async getBudgetPerformance(
    budgetId: string,
    comparisonType: 'previous_year' | 'previous_period' | 'industry_average' = 'previous_year'
  ): Promise<{
    current_performance: {
      budget_adherence: number;
      variance_score: number;
      forecast_accuracy: number;
    };
    comparison: {
      type: string;
      revenue_growth: number;
      expense_control: number;
      net_improvement: number;
    };
    trends: Array<{
      period: string;
      adherence_rate: number;
      variance: number;
    }>;
    alerts: Array<{
      category: ExpenseCategory;
      severity: 'low' | 'medium' | 'high';
      message: string;
      recommended_action: string;
    }>;
  }> {
    return api.get(`/financial/budgets/${budgetId}/performance/`, {
      params: { comparison_type: comparisonType },
    });
  }

  /**
   * Generate budget forecast
   */
  async generateBudgetForecast(
    budgetId: string,
    forecastMonths: number = 12
  ): Promise<BudgetForecast> {
    return api.post(`/financial/budgets/${budgetId}/forecast/`, {
      forecast_months: forecastMonths,
    });
  }

  /**
   * Update budget category allocation
   */
  async updateCategoryAllocation(
    budgetId: string,
    categoryUpdates: Array<{
      category: ExpenseCategory;
      budgeted_amount: number;
    }>
  ): Promise<Budget> {
    return api.patch(`/financial/budgets/${budgetId}/categories/`, {
      category_updates: categoryUpdates,
    });
  }

  /**
   * Get budget recommendations
   */
  async getBudgetRecommendations(budgetId: string): Promise<{
    optimization_suggestions: Array<{
      category: ExpenseCategory;
      current_allocation: number;
      recommended_allocation: number;
      reason: string;
      potential_savings: number;
    }>;
    revenue_opportunities: Array<{
      opportunity: string;
      potential_increase: number;
      implementation_effort: 'low' | 'medium' | 'high';
      timeline: string;
    }>;
    cost_reduction_ideas: Array<{
      category: ExpenseCategory;
      suggestion: string;
      estimated_savings: number;
      risk_level: 'low' | 'medium' | 'high';
    }>;
  }> {
    return api.get(`/financial/budgets/${budgetId}/recommendations/`);
  }

  /**
   * Export budget data
   */
  async exportBudget(
    budgetId: string,
    format: 'csv' | 'xlsx' | 'pdf' = 'xlsx',
    includeActuals: boolean = true
  ): Promise<Blob> {
    const params = {
      format,
      include_actuals: includeActuals,
    };

    const response = await api.get(`/financial/budgets/${budgetId}/export/`, {
      params,
      responseType: 'blob',
    });

    return response;
  }

  /**
   * Get budget comparison
   */
  async compareBudgets(
    budgetIds: string[],
    metrics: string[] = ['total_revenue', 'total_expenses', 'net_income']
  ): Promise<{
    budgets: Array<{
      budget_id: string;
      budget_name: string;
      year: number;
      property_name?: string;
      metrics: Record<string, number>;
    }>;
    comparison_matrix: Record<string, Record<string, number>>;
    insights: string[];
  }> {
    return api.post('/financial/budgets/compare/', {
      budget_ids: budgetIds,
      metrics,
    });
  }

  /**
   * Get budget alerts and notifications
   */
  async getBudgetAlerts(budgetId?: string): Promise<Array<{
    id: string;
    budget_id: string;
    budget_name: string;
    alert_type: 'budget_exceeded' | 'variance_threshold' | 'forecast_deviation';
    category?: ExpenseCategory;
    severity: 'low' | 'medium' | 'high';
    message: string;
    current_value: number;
    threshold_value: number;
    recommended_action: string;
    created_at: string;
  }>> {
    const params: Record<string, any> = {};
    if (budgetId) params.budget_id = budgetId;

    const response = await api.get('/financial/budgets/alerts/', { params });
    return response.results || [];
  }

  /**
   * Set budget alerts
   */
  async setBudgetAlert(
    budgetId: string,
    alertConfig: {
      category?: ExpenseCategory;
      threshold_type: 'percentage' | 'amount';
      threshold_value: number;
      alert_type: 'budget_exceeded' | 'variance_threshold';
      notification_methods: ('email' | 'dashboard' | 'sms')[];
    }
  ): Promise<void> {
    return api.post(`/financial/budgets/${budgetId}/alerts/`, alertConfig);
  }

  /**
   * Get department/property budgets
   */
  async getDepartmentBudgets(
    year: number,
    propertyIds?: string[]
  ): Promise<Array<{
    department_id: string;
    department_name: string;
    property_id?: string;
    property_name?: string;
    total_budget: number;
    actual_spend: number;
    remaining_budget: number;
    utilization_rate: number;
    categories: BudgetCategory[];
  }>> {
    const params: Record<string, any> = { year };
    if (propertyIds && propertyIds.length > 0) {
      params.property_ids = propertyIds.join(',');
    }

    const response = await api.get('/financial/budgets/departments/', { params });
    return response.results || [];
  }

  /**
   * Generate budget summary report
   */
  async getBudgetSummary(
    year: number,
    propertyIds?: string[]
  ): Promise<{
    total_budgeted_revenue: number;
    total_actual_revenue: number;
    total_budgeted_expenses: number;
    total_actual_expenses: number;
    overall_variance: number;
    performance_score: number;
    top_performing_properties: Array<{
      property_id: string;
      property_name: string;
      performance_score: number;
    }>;
    budget_adherence_by_category: Record<ExpenseCategory, number>;
    quarterly_performance: Array<{
      quarter: string;
      budgeted: number;
      actual: number;
      variance: number;
    }>;
  }> {
    const params: Record<string, any> = { year };
    if (propertyIds && propertyIds.length > 0) {
      params.property_ids = propertyIds.join(',');
    }

    return api.get('/financial/budgets/summary/', { params });
  }

  /**
   * Reforecast budget
   */
  async reforecastBudget(
    budgetId: string,
    adjustments: {
      revenue_adjustment?: number;
      category_adjustments?: Record<ExpenseCategory, number>;
      assumptions?: string[];
    }
  ): Promise<Budget> {
    return api.post(`/financial/budgets/${budgetId}/reforecast/`, adjustments);
  }
}

export const budgetService = new BudgetService();
export default budgetService;