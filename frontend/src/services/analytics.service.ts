// 🟢 WORKING: Analytics API service with comprehensive data processing
import { apiService } from './api.service';
import {
  KPI,
  KPIValue,
  Report,
  ReportExecution,
  AnalyticsInsight,
  ChartData,
  DataIntegration,
  SyncResult,
  AnalyticsExport
} from '../types';

export interface AnalyticsAPIResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  timestamp: string;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

export interface FinancialAnalytics {
  totalRevenue: number;
  revenueGrowth: number;
  operatingExpenses: number;
  netOperatingIncome: number;
  cashFlow: number;
  collectionRate: number;
  averageRent: number;
  rentGrowth: number;
  expenseRatio: number;
  capRate: number;
  revenueByProperty: Array<{
    propertyId: string;
    propertyName: string;
    revenue: number;
    percentage: number;
  }>;
  revenueByMonth: Array<{
    month: string;
    revenue: number;
    budget: number;
    variance: number;
  }>;
}

export interface OperationalAnalytics {
  occupancyRate: number;
  averageLeaseLength: number;
  tenantTurnover: number;
  maintenanceRequests: number;
  averageResolutionTime: number;
  maintenanceCosts: number;
  vendorPerformance: Array<{
    vendorId: string;
    vendorName: string;
    rating: number;
    completionRate: number;
    averageTime: number;
  }>;
  maintenanceByCategory: Array<{
    category: string;
    count: number;
    totalCost: number;
  }>;
}

export interface TenantAnalytics {
  totalTenants: number;
  newLeases: number;
  renewals: number;
  evictions: number;
  satisfactionScore: number;
  communicationMetrics: {
    totalMessages: number;
    responseTime: number;
    resolutionRate: number;
  };
  leadConversionFunnel: Array<{
    stage: string;
    count: number;
    conversionRate: number;
  }>;
  demographics: {
    ageGroups: Array<{ range: string; count: number }>;
    incomeRanges: Array<{ range: string; count: number }>;
    familySize: Array<{ size: number; count: number }>;
  };
}

export interface MarketingAnalytics {
  leadSources: Array<{
    source: string;
    leads: number;
    conversions: number;
    cost: number;
    roi: number;
  }>;
  campaignPerformance: Array<{
    campaign: string;
    impressions: number;
    clicks: number;
    conversions: number;
    cost: number;
  }>;
  websiteMetrics: {
    visitors: number;
    pageViews: number;
    bounceRate: number;
    averageSession: number;
  };
  socialMediaMetrics: {
    followers: number;
    engagement: number;
    reach: number;
    mentions: number;
  };
}

export interface PropertyAnalytics {
  id: string;
  name: string;
  type: string;
  location: string;
  metrics: {
    occupancyRate: number;
    monthlyRevenue: number;
    operatingExpenses: number;
    netIncome: number;
    capRate: number;
    cashOnCashReturn: number;
    maintenanceRequests: number;
    tenantSatisfaction: number;
    marketValue: number;
    appreciation: number;
  };
  trends: {
    occupancy: Array<{ month: string; rate: number }>;
    revenue: Array<{ month: string; amount: number }>;
    expenses: Array<{ month: string; amount: number }>;
  };
  comparisons: {
    marketAverage: number;
    portfolioAverage: number;
    yearOverYear: number;
  };
}

export interface CustomReportRequest {
  name: string;
  description?: string;
  type: 'tabular' | 'chart' | 'summary' | 'detailed';
  category: 'property' | 'financial' | 'maintenance' | 'tenant' | 'occupancy' | 'marketing';
  dateRange: {
    start: string;
    end: string;
  };
  filters: Array<{
    field: string;
    operator: string;
    value: any;
  }>;
  groupBy?: string[];
  metrics: string[];
  format: 'pdf' | 'excel' | 'csv';
}

class AnalyticsService {
  private readonly baseURL = '/analytics';

  // Financial Analytics
  async getFinancialAnalytics(dateRange?: { start: string; end: string }): Promise<FinancialAnalytics> {
    const params = dateRange ? { start_date: dateRange.start, end_date: dateRange.end } : {};
    const response = await apiService.get<AnalyticsAPIResponse<FinancialAnalytics>>(`${this.baseURL}/financial`, { params });
    return response.data.data;
  }

  async getRevenueAnalysis(period: 'monthly' | 'quarterly' | 'yearly' = 'monthly'): Promise<any[]> {
    const response = await apiService.get<AnalyticsAPIResponse<any[]>>(`${this.baseURL}/revenue-analysis`, {
      params: { period }
    });
    return response.data.data;
  }

  async getExpenseAnalysis(period: 'monthly' | 'quarterly' | 'yearly' = 'monthly'): Promise<any[]> {
    const response = await apiService.get<AnalyticsAPIResponse<any[]>>(`${this.baseURL}/expense-analysis`, {
      params: { period }
    });
    return response.data.data;
  }

  async getProfitabilityAnalysis(): Promise<any> {
    const response = await apiService.get<AnalyticsAPIResponse<any>>(`${this.baseURL}/profitability`);
    return response.data.data;
  }

  // Operational Analytics
  async getOperationalAnalytics(dateRange?: { start: string; end: string }): Promise<OperationalAnalytics> {
    const params = dateRange ? { start_date: dateRange.start, end_date: dateRange.end } : {};
    const response = await apiService.get<AnalyticsAPIResponse<OperationalAnalytics>>(`${this.baseURL}/operational`, { params });
    return response.data.data;
  }

  async getMaintenanceAnalytics(): Promise<any> {
    const response = await apiService.get<AnalyticsAPIResponse<any>>(`${this.baseURL}/maintenance`);
    return response.data.data;
  }

  async getVendorPerformance(): Promise<any[]> {
    const response = await apiService.get<AnalyticsAPIResponse<any[]>>(`${this.baseURL}/vendor-performance`);
    return response.data.data;
  }

  // Tenant Analytics
  async getTenantAnalytics(dateRange?: { start: string; end: string }): Promise<TenantAnalytics> {
    const params = dateRange ? { start_date: dateRange.start, end_date: dateRange.end } : {};
    const response = await apiService.get<AnalyticsAPIResponse<TenantAnalytics>>(`${this.baseURL}/tenant`, { params });
    return response.data.data;
  }

  async getLeaseAnalytics(): Promise<any> {
    const response = await apiService.get<AnalyticsAPIResponse<any>>(`${this.baseURL}/lease`);
    return response.data.data;
  }

  async getTenantRetentionAnalysis(): Promise<any> {
    const response = await apiService.get<AnalyticsAPIResponse<any>>(`${this.baseURL}/tenant-retention`);
    return response.data.data;
  }

  // Marketing Analytics
  async getMarketingAnalytics(dateRange?: { start: string; end: string }): Promise<MarketingAnalytics> {
    const params = dateRange ? { start_date: dateRange.start, end_date: dateRange.end } : {};
    const response = await apiService.get<AnalyticsAPIResponse<MarketingAnalytics>>(`${this.baseURL}/marketing`, { params });
    return response.data.data;
  }

  async getLeadAnalytics(): Promise<any> {
    const response = await apiService.get<AnalyticsAPIResponse<any>>(`${this.baseURL}/leads`);
    return response.data.data;
  }

  async getCampaignAnalytics(): Promise<any[]> {
    const response = await apiService.get<AnalyticsAPIResponse<any[]>>(`${this.baseURL}/campaigns`);
    return response.data.data;
  }

  // Property Analytics
  async getPropertyAnalytics(propertyId?: string): Promise<PropertyAnalytics[]> {
    const url = propertyId ? `${this.baseURL}/properties/${propertyId}` : `${this.baseURL}/properties`;
    const response = await apiService.get<AnalyticsAPIResponse<PropertyAnalytics[]>>(url);
    return response.data.data;
  }

  async getPortfolioAnalytics(): Promise<any> {
    const response = await apiService.get<AnalyticsAPIResponse<any>>(`${this.baseURL}/portfolio`);
    return response.data.data;
  }

  async getPropertyComparison(propertyIds: string[]): Promise<any> {
    const response = await apiService.post<AnalyticsAPIResponse<any>>(`${this.baseURL}/property-comparison`, {
      propertyIds
    });
    return response.data.data;
  }

  // KPI Management
  async getKPIs(category?: string): Promise<KPI[]> {
    const params = category ? { category } : {};
    const response = await apiService.get<AnalyticsAPIResponse<KPI[]>>(`${this.baseURL}/kpis`, { params });
    return response.data.data;
  }

  async getKPIValues(kpiId: string, dateRange?: { start: string; end: string }): Promise<KPIValue[]> {
    const params = dateRange ? { start_date: dateRange.start, end_date: dateRange.end } : {};
    const response = await apiService.get<AnalyticsAPIResponse<KPIValue[]>>(`${this.baseURL}/kpis/${kpiId}/values`, { params });
    return response.data.data;
  }

  async createKPI(kpi: Omit<KPI, 'id' | 'createdAt' | 'updatedAt'>): Promise<KPI> {
    const response = await apiService.post<AnalyticsAPIResponse<KPI>>(`${this.baseURL}/kpis`, kpi);
    return response.data.data;
  }

  async updateKPI(kpiId: string, updates: Partial<KPI>): Promise<KPI> {
    const response = await apiService.patch<AnalyticsAPIResponse<KPI>>(`${this.baseURL}/kpis/${kpiId}`, updates);
    return response.data.data;
  }

  async deleteKPI(kpiId: string): Promise<void> {
    await apiService.delete(`${this.baseURL}/kpis/${kpiId}`);
  }

  // Report Management
  async getReports(): Promise<Report[]> {
    const response = await apiService.get<AnalyticsAPIResponse<Report[]>>(`${this.baseURL}/reports`);
    return response.data.data;
  }

  async getReport(reportId: string): Promise<Report> {
    const response = await apiService.get<AnalyticsAPIResponse<Report>>(`${this.baseURL}/reports/${reportId}`);
    return response.data.data;
  }

  async createReport(report: Omit<Report, 'id' | 'createdAt' | 'updatedAt'>): Promise<Report> {
    const response = await apiService.post<AnalyticsAPIResponse<Report>>(`${this.baseURL}/reports`, report);
    return response.data.data;
  }

  async updateReport(reportId: string, updates: Partial<Report>): Promise<Report> {
    const response = await apiService.patch<AnalyticsAPIResponse<Report>>(`${this.baseURL}/reports/${reportId}`, updates);
    return response.data.data;
  }

  async deleteReport(reportId: string): Promise<void> {
    await apiService.delete(`${this.baseURL}/reports/${reportId}`);
  }

  async executeReport(reportId: string, parameters?: Record<string, any>): Promise<ReportExecution> {
    const response = await apiService.post<AnalyticsAPIResponse<ReportExecution>>(`${this.baseURL}/reports/${reportId}/execute`, {
      parameters
    });
    return response.data.data;
  }

  async getReportExecution(executionId: string): Promise<ReportExecution> {
    const response = await apiService.get<AnalyticsAPIResponse<ReportExecution>>(`${this.baseURL}/executions/${executionId}`);
    return response.data.data;
  }

  async getReportExecutions(reportId: string): Promise<ReportExecution[]> {
    const response = await apiService.get<AnalyticsAPIResponse<ReportExecution[]>>(`${this.baseURL}/reports/${reportId}/executions`);
    return response.data.data;
  }

  // Custom Reports
  async generateCustomReport(request: CustomReportRequest): Promise<ReportExecution> {
    const response = await apiService.post<AnalyticsAPIResponse<ReportExecution>>(`${this.baseURL}/custom-report`, request);
    return response.data.data;
  }

  async getReportTemplates(): Promise<Report[]> {
    const response = await apiService.get<AnalyticsAPIResponse<Report[]>>(`${this.baseURL}/templates`);
    return response.data.data;
  }

  // Insights and Predictions
  async getInsights(category?: string): Promise<AnalyticsInsight[]> {
    const params = category ? { category } : {};
    const response = await apiService.get<AnalyticsAPIResponse<AnalyticsInsight[]>>(`${this.baseURL}/insights`, { params });
    return response.data.data;
  }

  async getPredictions(type: 'occupancy' | 'revenue' | 'maintenance' | 'market'): Promise<any[]> {
    const response = await apiService.get<AnalyticsAPIResponse<any[]>>(`${this.baseURL}/predictions/${type}`);
    return response.data.data;
  }

  async getAnomalies(): Promise<any[]> {
    const response = await apiService.get<AnalyticsAPIResponse<any[]>>(`${this.baseURL}/anomalies`);
    return response.data.data;
  }

  // Data Export
  async exportData(exportRequest: {
    type: 'dashboard' | 'report' | 'chart' | 'raw';
    sourceId: string;
    format: 'pdf' | 'excel' | 'csv' | 'json';
    filters?: Record<string, any>;
  }): Promise<AnalyticsExport> {
    const response = await apiService.post<AnalyticsAPIResponse<AnalyticsExport>>(`${this.baseURL}/export`, exportRequest);
    return response.data.data;
  }

  async getExportStatus(exportId: string): Promise<AnalyticsExport> {
    const response = await apiService.get<AnalyticsAPIResponse<AnalyticsExport>>(`${this.baseURL}/exports/${exportId}`);
    return response.data.data;
  }

  async getExports(): Promise<AnalyticsExport[]> {
    const response = await apiService.get<AnalyticsAPIResponse<AnalyticsExport[]>>(`${this.baseURL}/exports`);
    return response.data.data;
  }

  // Data Integration
  async getIntegrations(): Promise<DataIntegration[]> {
    const response = await apiService.get<AnalyticsAPIResponse<DataIntegration[]>>(`${this.baseURL}/integrations`);
    return response.data.data;
  }

  async createIntegration(integration: Omit<DataIntegration, 'id' | 'createdAt' | 'updatedAt'>): Promise<DataIntegration> {
    const response = await apiService.post<AnalyticsAPIResponse<DataIntegration>>(`${this.baseURL}/integrations`, integration);
    return response.data.data;
  }

  async syncIntegration(integrationId: string): Promise<SyncResult> {
    const response = await apiService.post<AnalyticsAPIResponse<SyncResult>>(`${this.baseURL}/integrations/${integrationId}/sync`);
    return response.data.data;
  }

  async getSyncResults(integrationId: string): Promise<SyncResult[]> {
    const response = await apiService.get<AnalyticsAPIResponse<SyncResult[]>>(`${this.baseURL}/integrations/${integrationId}/syncs`);
    return response.data.data;
  }

  // Chart Data Processing
  async processChartData(data: any[], chartType: string, options?: any): Promise<ChartData> {
    // Client-side data processing for charts
    switch (chartType) {
      case 'line':
      case 'area':
        return this.processTimeSeriesData(data, options);
      case 'bar':
      case 'column':
        return this.processCategoricalData(data, options);
      case 'pie':
      case 'doughnut':
        return this.processProportionalData(data, options);
      default:
        throw new Error(`Unsupported chart type: ${chartType}`);
    }
  }

  private processTimeSeriesData(data: any[], options?: any): ChartData {
    const labels = data.map(item => item.label || item.date || item.period);
    const datasets = [];

    if (options?.series) {
      options.series.forEach((series: any) => {
        datasets.push({
          label: series.label,
          data: data.map(item => item[series.field] || 0),
          backgroundColor: series.backgroundColor,
          borderColor: series.borderColor,
          fill: options.chartType === 'area'
        });
      });
    } else {
      datasets.push({
        label: options?.label || 'Value',
        data: data.map(item => item.value || item.amount || 0),
        backgroundColor: options?.backgroundColor || 'rgba(75, 192, 192, 0.2)',
        borderColor: options?.borderColor || 'rgba(75, 192, 192, 1)',
        fill: options?.chartType === 'area'
      });
    }

    return { labels, datasets };
  }

  private processCategoricalData(data: any[], options?: any): ChartData {
    const labels = data.map(item => item.label || item.category || item.name);
    const datasets = [{
      label: options?.label || 'Value',
      data: data.map(item => item.value || item.amount || item.count || 0),
      backgroundColor: options?.backgroundColor || data.map((_, index) => 
        `hsla(${index * 360 / data.length}, 70%, 60%, 0.8)`
      ),
      borderColor: options?.borderColor || data.map((_, index) => 
        `hsla(${index * 360 / data.length}, 70%, 50%, 1)`
      ),
      borderWidth: 1
    }];

    return { labels, datasets };
  }

  private processProportionalData(data: any[], options?: any): ChartData {
    const labels = data.map(item => item.label || item.category || item.name);
    const datasets = [{
      label: options?.label || 'Distribution',
      data: data.map(item => item.value || item.amount || item.count || 0),
      backgroundColor: options?.backgroundColor || data.map((_, index) => 
        `hsla(${index * 360 / data.length}, 70%, 60%, 0.8)`
      ),
      borderColor: options?.borderColor || '#ffffff',
      borderWidth: 2
    }];

    return { labels, datasets };
  }

  // Utility Methods
  async validateQuery(query: any): Promise<{ isValid: boolean; errors: string[] }> {
    const response = await apiService.post<AnalyticsAPIResponse<{ isValid: boolean; errors: string[] }>>(
      `${this.baseURL}/validate-query`,
      { query }
    );
    return response.data.data;
  }

  async getDataSources(): Promise<any[]> {
    const response = await apiService.get<AnalyticsAPIResponse<any[]>>(`${this.baseURL}/data-sources`);
    return response.data.data;
  }

  async getFieldMetadata(dataSource: string): Promise<any[]> {
    const response = await apiService.get<AnalyticsAPIResponse<any[]>>(`${this.baseURL}/data-sources/${dataSource}/fields`);
    return response.data.data;
  }
}

export const analyticsService = new AnalyticsService();
export default analyticsService;