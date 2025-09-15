// 🟢 WORKING: Analytics API service with comprehensive dashboard, reporting, and KPI management

import { apiClient } from './axiosConfig';
import { 
  Dashboard,
  DashboardWidget,
  Report,
  ReportExecution,
  KPI,
  KPIValue,
  AnalyticsExport,
  DataIntegration,
  SyncResult,
  AnalyticsInsight,
  ChartData,
  PerformanceMetric
} from '@/types/analytics';
import type { AxiosResponse } from 'axios';

// 🟢 WORKING: Dashboard management endpoints
export const dashboardApi = {
  // Get all dashboards
  getDashboards: async (params?: {
    page?: number;
    limit?: number;
    category?: string;
    search?: string;
    isPublic?: boolean;
    tags?: string[];
  }): Promise<AxiosResponse<{
    results: Dashboard[];
    count: number;
  }>> => {
    return apiClient.get('/analytics/dashboards/', { params });
  },

  // Get specific dashboard
  getDashboard: async (dashboardId: string): Promise<AxiosResponse<Dashboard>> => {
    return apiClient.get(`/analytics/dashboards/${dashboardId}/`);
  },

  // Create dashboard
  createDashboard: async (data: Partial<Dashboard>): Promise<AxiosResponse<Dashboard>> => {
    return apiClient.post('/analytics/dashboards/', data);
  },

  // Update dashboard
  updateDashboard: async (
    dashboardId: string, 
    data: Partial<Dashboard>
  ): Promise<AxiosResponse<Dashboard>> => {
    return apiClient.patch(`/analytics/dashboards/${dashboardId}/`, data);
  },

  // Delete dashboard
  deleteDashboard: async (dashboardId: string): Promise<AxiosResponse<void>> => {
    return apiClient.delete(`/analytics/dashboards/${dashboardId}/`);
  },

  // Clone dashboard
  cloneDashboard: async (dashboardId: string, name: string): Promise<AxiosResponse<Dashboard>> => {
    return apiClient.post(`/analytics/dashboards/${dashboardId}/clone/`, { name });
  },

  // Share dashboard
  shareDashboard: async (dashboardId: string, data: {
    users: string[];
    permission: 'view' | 'edit';
    expiresAt?: string;
  }): Promise<AxiosResponse<{ shareId: string; shareUrl: string }>> => {
    return apiClient.post(`/analytics/dashboards/${dashboardId}/share/`, data);
  },

  // Get dashboard data
  getDashboardData: async (
    dashboardId: string, 
    filters?: Record<string, any>
  ): Promise<AxiosResponse<Record<string, any>>> => {
    return apiClient.get(`/analytics/dashboards/${dashboardId}/data/`, { 
      params: { filters: JSON.stringify(filters) }
    });
  },

  // Export dashboard
  exportDashboard: async (dashboardId: string, format: 'pdf' | 'png' | 'json'): Promise<AxiosResponse<{
    exportId: string;
    status: string;
  }>> => {
    return apiClient.post(`/analytics/dashboards/${dashboardId}/export/`, { format });
  }
};

// 🟢 WORKING: Widget management endpoints
export const widgetApi = {
  // Get widgets for dashboard
  getWidgets: async (dashboardId: string): Promise<AxiosResponse<DashboardWidget[]>> => {
    return apiClient.get(`/analytics/dashboards/${dashboardId}/widgets/`);
  },

  // Create widget
  createWidget: async (
    dashboardId: string, 
    data: Partial<DashboardWidget>
  ): Promise<AxiosResponse<DashboardWidget>> => {
    return apiClient.post(`/analytics/dashboards/${dashboardId}/widgets/`, data);
  },

  // Update widget
  updateWidget: async (
    widgetId: string, 
    data: Partial<DashboardWidget>
  ): Promise<AxiosResponse<DashboardWidget>> => {
    return apiClient.patch(`/analytics/widgets/${widgetId}/`, data);
  },

  // Delete widget
  deleteWidget: async (widgetId: string): Promise<AxiosResponse<void>> => {
    return apiClient.delete(`/analytics/widgets/${widgetId}/`);
  },

  // Get widget data
  getWidgetData: async (
    widgetId: string, 
    filters?: Record<string, any>
  ): Promise<AxiosResponse<ChartData | any[]>> => {
    return apiClient.get(`/analytics/widgets/${widgetId}/data/`, { 
      params: { filters: JSON.stringify(filters) }
    });
  },

  // Refresh widget data
  refreshWidgetData: async (widgetId: string): Promise<AxiosResponse<ChartData | any[]>> => {
    return apiClient.post(`/analytics/widgets/${widgetId}/refresh/`);
  },

  // Get available data sources
  getDataSources: async (): Promise<AxiosResponse<{
    id: string;
    name: string;
    type: string;
    fields: {
      name: string;
      type: string;
      label: string;
    }[];
  }[]>> => {
    return apiClient.get('/analytics/data-sources/');
  },

  // Preview widget with configuration
  previewWidget: async (configuration: any): Promise<AxiosResponse<ChartData | any[]>> => {
    return apiClient.post('/analytics/widgets/preview/', configuration);
  }
};

// 🟢 WORKING: Report management endpoints
export const reportApi = {
  // Get reports
  getReports: async (params?: {
    page?: number;
    limit?: number;
    category?: string;
    search?: string;
    isTemplate?: boolean;
    status?: string;
  }): Promise<AxiosResponse<{
    results: Report[];
    count: number;
  }>> => {
    return apiClient.get('/analytics/reports/', { params });
  },

  // Get specific report
  getReport: async (reportId: string): Promise<AxiosResponse<Report>> => {
    return apiClient.get(`/analytics/reports/${reportId}/`);
  },

  // Create report
  createReport: async (data: Partial<Report>): Promise<AxiosResponse<Report>> => {
    return apiClient.post('/analytics/reports/', data);
  },

  // Update report
  updateReport: async (
    reportId: string, 
    data: Partial<Report>
  ): Promise<AxiosResponse<Report>> => {
    return apiClient.patch(`/analytics/reports/${reportId}/`, data);
  },

  // Delete report
  deleteReport: async (reportId: string): Promise<AxiosResponse<void>> => {
    return apiClient.delete(`/analytics/reports/${reportId}/`);
  },

  // Generate report
  generateReport: async (
    reportId: string, 
    parameters?: Record<string, any>
  ): Promise<AxiosResponse<ReportExecution>> => {
    return apiClient.post(`/analytics/reports/${reportId}/generate/`, { parameters });
  },

  // Get report execution status
  getReportExecution: async (executionId: string): Promise<AxiosResponse<ReportExecution>> => {
    return apiClient.get(`/analytics/executions/${executionId}/`);
  },

  // Get report executions
  getReportExecutions: async (reportId: string, params?: {
    page?: number;
    limit?: number;
    status?: string;
  }): Promise<AxiosResponse<{
    results: ReportExecution[];
    count: number;
  }>> => {
    return apiClient.get(`/analytics/reports/${reportId}/executions/`, { params });
  },

  // Cancel report execution
  cancelReportExecution: async (executionId: string): Promise<AxiosResponse<void>> => {
    return apiClient.post(`/analytics/executions/${executionId}/cancel/`);
  },

  // Download report
  downloadReport: async (executionId: string): Promise<AxiosResponse<Blob>> => {
    return apiClient.get(`/analytics/executions/${executionId}/download/`, {
      responseType: 'blob',
    });
  },

  // Preview report data
  previewReport: async (
    reportId: string, 
    parameters?: Record<string, any>,
    limit?: number
  ): Promise<AxiosResponse<{
    columns: any[];
    data: any[];
    totalCount: number;
  }>> => {
    return apiClient.post(`/analytics/reports/${reportId}/preview/`, { 
      parameters, 
      limit: limit || 100 
    });
  },

  // Get report templates
  getReportTemplates: async (category?: string): Promise<AxiosResponse<Report[]>> => {
    return apiClient.get('/analytics/report-templates/', { 
      params: category ? { category } : {}
    });
  },

  // Create report from template
  createFromTemplate: async (
    templateId: string, 
    data: { name: string; description?: string }
  ): Promise<AxiosResponse<Report>> => {
    return apiClient.post(`/analytics/report-templates/${templateId}/create/`, data);
  },

  // Schedule report
  scheduleReport: async (
    reportId: string, 
    schedule: any
  ): Promise<AxiosResponse<Report>> => {
    return apiClient.patch(`/analytics/reports/${reportId}/`, { schedule });
  },

  // Get scheduled reports
  getScheduledReports: async (): Promise<AxiosResponse<Report[]>> => {
    return apiClient.get('/analytics/reports/scheduled/');
  }
};

// 🟢 WORKING: KPI management endpoints
export const kpiApi = {
  // Get KPIs
  getKPIs: async (params?: {
    page?: number;
    limit?: number;
    category?: string;
    search?: string;
    isActive?: boolean;
  }): Promise<AxiosResponse<{
    results: KPI[];
    count: number;
  }>> => {
    return apiClient.get('/analytics/kpis/', { params });
  },

  // Get specific KPI
  getKPI: async (kpiId: string): Promise<AxiosResponse<KPI>> => {
    return apiClient.get(`/analytics/kpis/${kpiId}/`);
  },

  // Create KPI
  createKPI: async (data: Partial<KPI>): Promise<AxiosResponse<KPI>> => {
    return apiClient.post('/analytics/kpis/', data);
  },

  // Update KPI
  updateKPI: async (kpiId: string, data: Partial<KPI>): Promise<AxiosResponse<KPI>> => {
    return apiClient.patch(`/analytics/kpis/${kpiId}/`, data);
  },

  // Delete KPI
  deleteKPI: async (kpiId: string): Promise<AxiosResponse<void>> => {
    return apiClient.delete(`/analytics/kpis/${kpiId}/`);
  },

  // Get KPI values
  getKPIValues: async (kpiId: string, params?: {
    dateFrom?: string;
    dateTo?: string;
    period?: string;
    limit?: number;
  }): Promise<AxiosResponse<{
    results: KPIValue[];
    count: number;
  }>> => {
    return apiClient.get(`/analytics/kpis/${kpiId}/values/`, { params });
  },

  // Get current KPI value
  getCurrentKPIValue: async (kpiId: string): Promise<AxiosResponse<KPIValue>> => {
    return apiClient.get(`/analytics/kpis/${kpiId}/current/`);
  },

  // Recalculate KPI
  recalculateKPI: async (kpiId: string): Promise<AxiosResponse<KPIValue>> => {
    return apiClient.post(`/analytics/kpis/${kpiId}/recalculate/`);
  },

  // Get KPI summary
  getKPISummary: async (category?: string): Promise<AxiosResponse<{
    total: number;
    byCategory: Record<string, number>;
    byStatus: Record<string, number>;
    alerts: number;
  }>> => {
    return apiClient.get('/analytics/kpis/summary/', { 
      params: category ? { category } : {}
    });
  },

  // Get KPI alerts
  getKPIAlerts: async (params?: {
    severity?: string;
    isActive?: boolean;
    kpiId?: string;
  }): Promise<AxiosResponse<{
    id: string;
    kpiId: string;
    kpiName: string;
    severity: string;
    message: string;
    value: number;
    threshold: number;
    triggeredAt: string;
    acknowledgedAt?: string;
  }[]>> => {
    return apiClient.get('/analytics/kpi-alerts/', { params });
  },

  // Acknowledge KPI alert
  acknowledgeAlert: async (alertId: string): Promise<AxiosResponse<void>> => {
    return apiClient.post(`/analytics/kpi-alerts/${alertId}/acknowledge/`);
  }
};

// 🟢 WORKING: Export management endpoints
export const exportApi = {
  // Get exports
  getExports: async (params?: {
    page?: number;
    limit?: number;
    type?: string;
    status?: string;
    dateFrom?: string;
    dateTo?: string;
  }): Promise<AxiosResponse<{
    results: AnalyticsExport[];
    count: number;
  }>> => {
    return apiClient.get('/analytics/exports/', { params });
  },

  // Create export
  createExport: async (data: {
    type: 'dashboard' | 'report' | 'kpi' | 'raw_data';
    sourceId: string;
    format: 'pdf' | 'excel' | 'csv' | 'json' | 'pptx';
    filters?: Record<string, any>;
    parameters?: Record<string, any>;
    name?: string;
  }): Promise<AxiosResponse<AnalyticsExport>> => {
    return apiClient.post('/analytics/exports/', data);
  },

  // Get export status
  getExport: async (exportId: string): Promise<AxiosResponse<AnalyticsExport>> => {
    return apiClient.get(`/analytics/exports/${exportId}/`);
  },

  // Download export
  downloadExport: async (exportId: string): Promise<AxiosResponse<Blob>> => {
    return apiClient.get(`/analytics/exports/${exportId}/download/`, {
      responseType: 'blob',
    });
  },

  // Cancel export
  cancelExport: async (exportId: string): Promise<AxiosResponse<void>> => {
    return apiClient.post(`/analytics/exports/${exportId}/cancel/`);
  },

  // Delete export
  deleteExport: async (exportId: string): Promise<AxiosResponse<void>> => {
    return apiClient.delete(`/analytics/exports/${exportId}/`);
  },

  // Bulk export data
  bulkExport: async (data: {
    type: string;
    filters: Record<string, any>;
    format: string;
    tables: string[];
  }): Promise<AxiosResponse<AnalyticsExport>> => {
    return apiClient.post('/analytics/exports/bulk/', data);
  }
};

// 🟢 WORKING: Data integration endpoints
export const integrationApi = {
  // Get integrations
  getIntegrations: async (): Promise<AxiosResponse<DataIntegration[]>> => {
    return apiClient.get('/analytics/integrations/');
  },

  // Create integration
  createIntegration: async (data: Partial<DataIntegration>): Promise<AxiosResponse<DataIntegration>> => {
    return apiClient.post('/analytics/integrations/', data);
  },

  // Update integration
  updateIntegration: async (
    integrationId: string, 
    data: Partial<DataIntegration>
  ): Promise<AxiosResponse<DataIntegration>> => {
    return apiClient.patch(`/analytics/integrations/${integrationId}/`, data);
  },

  // Delete integration
  deleteIntegration: async (integrationId: string): Promise<AxiosResponse<void>> => {
    return apiClient.delete(`/analytics/integrations/${integrationId}/`);
  },

  // Test integration
  testIntegration: async (integrationId: string): Promise<AxiosResponse<{
    success: boolean;
    message: string;
    details?: any;
  }>> => {
    return apiClient.post(`/analytics/integrations/${integrationId}/test/`);
  },

  // Run sync
  runSync: async (integrationId: string): Promise<AxiosResponse<SyncResult>> => {
    return apiClient.post(`/analytics/integrations/${integrationId}/sync/`);
  },

  // Get sync history
  getSyncHistory: async (integrationId: string, params?: {
    page?: number;
    limit?: number;
    status?: string;
  }): Promise<AxiosResponse<{
    results: SyncResult[];
    count: number;
  }>> => {
    return apiClient.get(`/analytics/integrations/${integrationId}/sync-history/`, { params });
  },

  // Get sync result
  getSyncResult: async (syncId: string): Promise<AxiosResponse<SyncResult>> => {
    return apiClient.get(`/analytics/sync-results/${syncId}/`);
  },

  // Cancel sync
  cancelSync: async (syncId: string): Promise<AxiosResponse<void>> => {
    return apiClient.post(`/analytics/sync-results/${syncId}/cancel/`);
  },

  // Get available providers
  getProviders: async (): Promise<AxiosResponse<{
    id: string;
    name: string;
    type: string;
    features: string[];
    configurationSchema: any;
  }[]>> => {
    return apiClient.get('/analytics/providers/');
  }
};

// 🟢 WORKING: Analytics insights endpoints
export const insightApi = {
  // Get insights
  getInsights: async (params?: {
    type?: string;
    category?: string;
    importance?: string;
    isViewed?: boolean;
    limit?: number;
  }): Promise<AxiosResponse<AnalyticsInsight[]>> => {
    return apiClient.get('/analytics/insights/', { params });
  },

  // Mark insight as viewed
  markInsightViewed: async (insightId: string): Promise<AxiosResponse<void>> => {
    return apiClient.post(`/analytics/insights/${insightId}/view/`);
  },

  // Dismiss insight
  dismissInsight: async (insightId: string): Promise<AxiosResponse<void>> => {
    return apiClient.post(`/analytics/insights/${insightId}/dismiss/`);
  },

  // Execute insight action
  executeInsightAction: async (
    insightId: string, 
    actionId: string
  ): Promise<AxiosResponse<{ success: boolean; message?: string }>> => {
    return apiClient.post(`/analytics/insights/${insightId}/actions/${actionId}/`);
  },

  // Get insight recommendations
  getRecommendations: async (context?: {
    propertyId?: string;
    category?: string;
    timeframe?: string;
  }): Promise<AxiosResponse<AnalyticsInsight[]>> => {
    return apiClient.get('/analytics/recommendations/', { params: context });
  }
};

// 🟢 WORKING: Performance monitoring endpoints
export const performanceApi = {
  // Get performance metrics
  getMetrics: async (params?: {
    category?: string;
    timeframe?: string;
    limit?: number;
  }): Promise<AxiosResponse<PerformanceMetric[]>> => {
    return apiClient.get('/analytics/performance/', { params });
  },

  // Log performance metric
  logMetric: async (data: {
    name: string;
    value: number;
    unit: string;
    category: string;
    metadata?: Record<string, any>;
  }): Promise<AxiosResponse<void>> => {
    return apiClient.post('/analytics/performance/', data);
  },

  // Get system health
  getSystemHealth: async (): Promise<AxiosResponse<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    services: {
      name: string;
      status: string;
      responseTime: number;
      uptime: number;
    }[];
    alerts: number;
  }>> => {
    return apiClient.get('/analytics/health/');
  }
};

// 🟢 WORKING: Utility functions
export const analyticsUtils = {
  // Format chart data for different chart types
  formatChartData: (data: any[], chartType: string, groupBy?: string) => {
    // Implementation would depend on chart library requirements
    return data;
  },

  // Calculate percentage change
  calculatePercentageChange: (current: number, previous: number): number => {
    if (previous === 0) return current > 0 ? 100 : 0;
    return ((current - previous) / previous) * 100;
  },

  // Format numbers for display
  formatNumber: (value: number, type: 'currency' | 'percentage' | 'number' = 'number'): string => {
    switch (type) {
      case 'currency':
        return new Intl.NumberFormat('en-US', {
          style: 'currency',
          currency: 'USD'
        }).format(value);
      case 'percentage':
        return `${value.toFixed(2)}%`;
      default:
        return new Intl.NumberFormat('en-US').format(value);
    }
  },

  // Generate color palette
  generateColorPalette: (count: number): string[] => {
    const colors = [
      '#1f77b4', '#ff7f0e', '#2ca02c', '#d62728', '#9467bd',
      '#8c564b', '#e377c2', '#7f7f7f', '#bcbd22', '#17becf'
    ];
    
    const palette: string[] = [];
    for (let i = 0; i < count; i++) {
      palette.push(colors[i % colors.length]);
    }
    return palette;
  }
};