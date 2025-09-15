// 🟢 WORKING: Dashboard API service with comprehensive TypeScript integration
import { apiService } from './api.service';
import {
  Dashboard,
  DashboardWidget,
  KPI,
  KPIValue,
  AnalyticsInsight,
  PerformanceMetric,
  ChartData,
  DashboardMetrics,
  FinancialDashboardData,
  LeaseDashboardData,
  DashboardActivity,
  DashboardAlert,
  DashboardCharts
} from '../types';

export interface DashboardAPIResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  timestamp: string;
}

export interface DashboardMetricsResponse {
  totalProperties: number;
  occupancyRate: number;
  totalRevenue: number;
  activeLeases: number;
  pendingMaintenance: number;
  collectionRate: number;
  averageRent: number;
  portfolioValue: number;
  trends: {
    revenue: { value: number; change: number; period: string };
    occupancy: { value: number; change: number; period: string };
    maintenance: { value: number; change: number; period: string };
    collections: { value: number; change: number; period: string };
  };
}

export interface RevenueChartData {
  period: string;
  revenue: number;
  expenses: number;
  netIncome: number;
  budget?: number;
}

export interface OccupancyData {
  occupied: number;
  vacant: number;
  maintenance: number;
  notice: number;
}

export interface PropertyPerformanceData {
  id: string;
  name: string;
  address: string;
  occupancyRate: number;
  monthlyRevenue: number;
  maintenanceScore: number;
  tenantSatisfaction: number;
  performance: 'excellent' | 'good' | 'average' | 'poor';
  trend: 'up' | 'down' | 'stable';
  location: {
    lat: number;
    lng: number;
  };
}

export interface ActivityItem {
  id: string;
  type: 'lease' | 'maintenance' | 'payment' | 'communication' | 'document';
  title: string;
  description: string;
  timestamp: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  user: {
    id: string;
    name: string;
    avatar?: string;
  };
  metadata?: Record<string, any>;
}

export interface QuickAction {
  id: string;
  label: string;
  icon: string;
  color: string;
  url: string;
  permission?: string;
  count?: number;
}

export interface DashboardExportOptions {
  format: 'pdf' | 'excel' | 'csv' | 'png' | 'jpeg';
  widgets?: string[];
  dateRange?: {
    start: string;
    end: string;
  };
  filters?: Record<string, any>;
  template?: string;
}

class DashboardService {
  private readonly baseURL = '/dashboard';

  // Main Dashboard Methods
  async getDashboardMetrics(dateRange?: { start: string; end: string }): Promise<DashboardMetricsResponse> {
    const params = dateRange ? { start_date: dateRange.start, end_date: dateRange.end } : {};
    const response = await apiService.get<DashboardAPIResponse<DashboardMetricsResponse>>(`${this.baseURL}/metrics`, { params });
    return response.data.data;
  }

  async getRevenueChart(period: 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly' = 'monthly'): Promise<RevenueChartData[]> {
    const response = await apiService.get<DashboardAPIResponse<RevenueChartData[]>>(`${this.baseURL}/revenue-chart`, {
      params: { period }
    });
    return response.data.data;
  }

  async getOccupancyData(): Promise<OccupancyData> {
    const response = await apiService.get<DashboardAPIResponse<OccupancyData>>(`${this.baseURL}/occupancy`);
    return response.data.data;
  }

  async getRecentActivities(limit = 10): Promise<ActivityItem[]> {
    const response = await apiService.get<DashboardAPIResponse<ActivityItem[]>>(`${this.baseURL}/activities`, {
      params: { limit }
    });
    return response.data.data;
  }

  async getQuickActions(): Promise<QuickAction[]> {
    const response = await apiService.get<DashboardAPIResponse<QuickAction[]>>(`${this.baseURL}/quick-actions`);
    return response.data.data;
  }

  // Property Dashboard Methods
  async getPropertyPerformance(): Promise<PropertyPerformanceData[]> {
    const response = await apiService.get<DashboardAPIResponse<PropertyPerformanceData[]>>(`${this.baseURL}/property-performance`);
    return response.data.data;
  }

  async getPropertyMetrics(propertyId: string): Promise<any> {
    const response = await apiService.get<DashboardAPIResponse<any>>(`${this.baseURL}/properties/${propertyId}/metrics`);
    return response.data.data;
  }

  // Financial Dashboard Methods
  async getFinancialMetrics(dateRange?: { start: string; end: string }): Promise<FinancialDashboardData> {
    const params = dateRange ? { start_date: dateRange.start, end_date: dateRange.end } : {};
    const response = await apiService.get<DashboardAPIResponse<FinancialDashboardData>>(`${this.baseURL}/financial`, { params });
    return response.data.data;
  }

  async getCashFlowData(period: 'monthly' | 'quarterly' | 'yearly' = 'monthly'): Promise<any[]> {
    const response = await apiService.get<DashboardAPIResponse<any[]>>(`${this.baseURL}/cash-flow`, {
      params: { period }
    });
    return response.data.data;
  }

  async getPaymentStatus(): Promise<any> {
    const response = await apiService.get<DashboardAPIResponse<any>>(`${this.baseURL}/payment-status`);
    return response.data.data;
  }

  async getOutstandingInvoices(): Promise<any[]> {
    const response = await apiService.get<DashboardAPIResponse<any[]>>(`${this.baseURL}/outstanding-invoices`);
    return response.data.data;
  }

  async getBudgetComparison(): Promise<any> {
    const response = await apiService.get<DashboardAPIResponse<any>>(`${this.baseURL}/budget-comparison`);
    return response.data.data;
  }

  // Widget Management
  async getDashboardWidgets(dashboardId?: string): Promise<DashboardWidget[]> {
    const url = dashboardId ? `${this.baseURL}/${dashboardId}/widgets` : `${this.baseURL}/widgets`;
    const response = await apiService.get<DashboardAPIResponse<DashboardWidget[]>>(url);
    return response.data.data;
  }

  async createWidget(widget: Omit<DashboardWidget, 'id' | 'createdAt' | 'updatedAt'>): Promise<DashboardWidget> {
    const response = await apiService.post<DashboardAPIResponse<DashboardWidget>>(`${this.baseURL}/widgets`, widget);
    return response.data.data;
  }

  async updateWidget(widgetId: string, updates: Partial<DashboardWidget>): Promise<DashboardWidget> {
    const response = await apiService.patch<DashboardAPIResponse<DashboardWidget>>(`${this.baseURL}/widgets/${widgetId}`, updates);
    return response.data.data;
  }

  async deleteWidget(widgetId: string): Promise<void> {
    await apiService.delete(`${this.baseURL}/widgets/${widgetId}`);
  }

  async updateWidgetPosition(widgetId: string, position: { x: number; y: number; width: number; height: number }): Promise<void> {
    await apiService.patch(`${this.baseURL}/widgets/${widgetId}/position`, { position });
  }

  // Dashboard Management
  async getDashboards(): Promise<Dashboard[]> {
    const response = await apiService.get<DashboardAPIResponse<Dashboard[]>>(`${this.baseURL}`);
    return response.data.data;
  }

  async getDashboard(dashboardId: string): Promise<Dashboard> {
    const response = await apiService.get<DashboardAPIResponse<Dashboard>>(`${this.baseURL}/${dashboardId}`);
    return response.data.data;
  }

  async createDashboard(dashboard: Omit<Dashboard, 'id' | 'createdAt' | 'updatedAt' | 'viewCount'>): Promise<Dashboard> {
    const response = await apiService.post<DashboardAPIResponse<Dashboard>>(`${this.baseURL}`, dashboard);
    return response.data.data;
  }

  async updateDashboard(dashboardId: string, updates: Partial<Dashboard>): Promise<Dashboard> {
    const response = await apiService.patch<DashboardAPIResponse<Dashboard>>(`${this.baseURL}/${dashboardId}`, updates);
    return response.data.data;
  }

  async deleteDashboard(dashboardId: string): Promise<void> {
    await apiService.delete(`${this.baseURL}/${dashboardId}`);
  }

  async duplicateDashboard(dashboardId: string, name: string): Promise<Dashboard> {
    const response = await apiService.post<DashboardAPIResponse<Dashboard>>(`${this.baseURL}/${dashboardId}/duplicate`, { name });
    return response.data.data;
  }

  // KPI Methods
  async getKPIs(): Promise<KPI[]> {
    const response = await apiService.get<DashboardAPIResponse<KPI[]>>(`${this.baseURL}/kpis`);
    return response.data.data;
  }

  async getKPIValues(kpiId: string, period?: string): Promise<KPIValue[]> {
    const params = period ? { period } : {};
    const response = await apiService.get<DashboardAPIResponse<KPIValue[]>>(`${this.baseURL}/kpis/${kpiId}/values`, { params });
    return response.data.data;
  }

  // Insights and Alerts
  async getInsights(category?: string): Promise<AnalyticsInsight[]> {
    const params = category ? { category } : {};
    const response = await apiService.get<DashboardAPIResponse<AnalyticsInsight[]>>(`${this.baseURL}/insights`, { params });
    return response.data.data;
  }

  async getDashboardAlerts(): Promise<DashboardAlert[]> {
    const response = await apiService.get<DashboardAPIResponse<DashboardAlert[]>>(`${this.baseURL}/alerts`);
    return response.data.data;
  }

  async dismissAlert(alertId: string): Promise<void> {
    await apiService.patch(`${this.baseURL}/alerts/${alertId}/dismiss`);
  }

  // Export and Sharing
  async exportDashboard(dashboardId: string, options: DashboardExportOptions): Promise<{ downloadUrl: string; expiresAt: string }> {
    const response = await apiService.post<DashboardAPIResponse<{ downloadUrl: string; expiresAt: string }>>(
      `${this.baseURL}/${dashboardId}/export`,
      options
    );
    return response.data.data;
  }

  async shareDashboard(dashboardId: string, shareOptions: { userIds: string[]; permission: 'view' | 'edit'; expiresAt?: string }): Promise<{ shareUrl: string }> {
    const response = await apiService.post<DashboardAPIResponse<{ shareUrl: string }>>(
      `${this.baseURL}/${dashboardId}/share`,
      shareOptions
    );
    return response.data.data;
  }

  // Performance Monitoring
  async getPerformanceMetrics(): Promise<PerformanceMetric[]> {
    const response = await apiService.get<DashboardAPIResponse<PerformanceMetric[]>>(`${this.baseURL}/performance`);
    return response.data.data;
  }

  // Real-time Updates
  async subscribeToUpdates(dashboardId: string, callback: (data: any) => void): Promise<() => void> {
    // This will be implemented with WebSocket integration
    console.log(`Subscribing to dashboard ${dashboardId} updates`);
    
    // Return unsubscribe function
    return () => {
      console.log(`Unsubscribing from dashboard ${dashboardId} updates`);
    };
  }

  // Cache Management
  async refreshCache(type?: 'all' | 'metrics' | 'charts' | 'activities'): Promise<void> {
    await apiService.post(`${this.baseURL}/cache/refresh`, { type });
  }

  // User Preferences
  async getUserPreferences(): Promise<any> {
    const response = await apiService.get<DashboardAPIResponse<any>>(`${this.baseURL}/preferences`);
    return response.data.data;
  }

  async updateUserPreferences(preferences: any): Promise<void> {
    await apiService.patch(`${this.baseURL}/preferences`, preferences);
  }
}

export const dashboardService = new DashboardService();
export default dashboardService;