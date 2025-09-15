// 🟢 WORKING: React Query hooks for dashboard data with real-time updates
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { dashboardService } from '../services/dashboard.service';
import { analyticsService } from '../services/analytics.service';
import type {
  DashboardMetricsResponse,
  RevenueChartData,
  OccupancyData,
  ActivityItem,
  QuickAction,
  PropertyPerformanceData,
  DashboardExportOptions
} from '../services/dashboard.service';
import type {
  FinancialAnalytics,
  OperationalAnalytics,
  TenantAnalytics,
  MarketingAnalytics,
  PropertyAnalytics
} from '../services/analytics.service';

// Dashboard Metrics Hook
export const useDashboardMetrics = (dateRange?: { start: string; end: string }) => {
  return useQuery({
    queryKey: ['dashboard-metrics', dateRange],
    queryFn: () => dashboardService.getDashboardMetrics(dateRange),
    staleTime: 30000, // 30 seconds
    refetchInterval: 60000, // 1 minute
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: true
  });
};

// Revenue Chart Hook
export const useRevenueChart = (period: 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly' = 'monthly') => {
  return useQuery({
    queryKey: ['revenue-chart', period],
    queryFn: () => dashboardService.getRevenueChart(period),
    staleTime: 60000, // 1 minute
    refetchInterval: 300000, // 5 minutes
    enabled: true
  });
};

// Occupancy Data Hook
export const useOccupancyData = () => {
  return useQuery({
    queryKey: ['occupancy-data'],
    queryFn: () => dashboardService.getOccupancyData(),
    staleTime: 60000,
    refetchInterval: 120000 // 2 minutes
  });
};

// Recent Activities Hook
export const useRecentActivities = (limit = 10) => {
  return useQuery({
    queryKey: ['recent-activities', limit],
    queryFn: () => dashboardService.getRecentActivities(limit),
    staleTime: 15000, // 15 seconds
    refetchInterval: 30000 // 30 seconds
  });
};

// Quick Actions Hook
export const useQuickActions = () => {
  return useQuery({
    queryKey: ['quick-actions'],
    queryFn: () => dashboardService.getQuickActions(),
    staleTime: 300000, // 5 minutes
    refetchInterval: 600000 // 10 minutes
  });
};

// Property Performance Hook
export const usePropertyPerformance = () => {
  return useQuery({
    queryKey: ['property-performance'],
    queryFn: () => dashboardService.getPropertyPerformance(),
    staleTime: 60000,
    refetchInterval: 300000 // 5 minutes
  });
};

// Property Metrics Hook
export const usePropertyMetrics = (propertyId: string | null) => {
  return useQuery({
    queryKey: ['property-metrics', propertyId],
    queryFn: () => propertyId ? dashboardService.getPropertyMetrics(propertyId) : null,
    enabled: !!propertyId,
    staleTime: 60000,
    refetchInterval: 120000 // 2 minutes
  });
};

// Financial Metrics Hook
export const useFinancialMetrics = (dateRange?: { start: string; end: string }) => {
  return useQuery({
    queryKey: ['financial-metrics', dateRange],
    queryFn: () => dashboardService.getFinancialMetrics(dateRange),
    staleTime: 60000,
    refetchInterval: 300000 // 5 minutes
  });
};

// Cash Flow Data Hook
export const useCashFlowData = (period: 'monthly' | 'quarterly' | 'yearly' = 'monthly') => {
  return useQuery({
    queryKey: ['cash-flow-data', period],
    queryFn: () => dashboardService.getCashFlowData(period),
    staleTime: 60000,
    refetchInterval: 300000
  });
};

// Payment Status Hook
export const usePaymentStatus = () => {
  return useQuery({
    queryKey: ['payment-status'],
    queryFn: () => dashboardService.getPaymentStatus(),
    staleTime: 30000,
    refetchInterval: 60000 // 1 minute
  });
};

// Outstanding Invoices Hook
export const useOutstandingInvoices = () => {
  return useQuery({
    queryKey: ['outstanding-invoices'],
    queryFn: () => dashboardService.getOutstandingInvoices(),
    staleTime: 60000,
    refetchInterval: 300000 // 5 minutes
  });
};

// Budget Comparison Hook
export const useBudgetComparison = () => {
  return useQuery({
    queryKey: ['budget-comparison'],
    queryFn: () => dashboardService.getBudgetComparison(),
    staleTime: 300000, // 5 minutes
    refetchInterval: 600000 // 10 minutes
  });
};

// Analytics Hooks
export const useFinancialAnalytics = (dateRange?: { start: string; end: string }) => {
  return useQuery({
    queryKey: ['financial-analytics', dateRange],
    queryFn: () => analyticsService.getFinancialAnalytics(dateRange),
    staleTime: 60000,
    refetchInterval: 300000
  });
};

export const useOperationalAnalytics = (dateRange?: { start: string; end: string }) => {
  return useQuery({
    queryKey: ['operational-analytics', dateRange],
    queryFn: () => analyticsService.getOperationalAnalytics(dateRange),
    staleTime: 60000,
    refetchInterval: 300000
  });
};

export const useTenantAnalytics = (dateRange?: { start: string; end: string }) => {
  return useQuery({
    queryKey: ['tenant-analytics', dateRange],
    queryFn: () => analyticsService.getTenantAnalytics(dateRange),
    staleTime: 60000,
    refetchInterval: 300000
  });
};

export const useMarketingAnalytics = (dateRange?: { start: string; end: string }) => {
  return useQuery({
    queryKey: ['marketing-analytics', dateRange],
    queryFn: () => analyticsService.getMarketingAnalytics(dateRange),
    staleTime: 60000,
    refetchInterval: 300000
  });
};

export const usePropertyAnalytics = (propertyId?: string) => {
  return useQuery({
    queryKey: ['property-analytics', propertyId],
    queryFn: () => analyticsService.getPropertyAnalytics(propertyId),
    staleTime: 60000,
    refetchInterval: 300000
  });
};

export const usePortfolioAnalytics = () => {
  return useQuery({
    queryKey: ['portfolio-analytics'],
    queryFn: () => analyticsService.getPortfolioAnalytics(),
    staleTime: 300000,
    refetchInterval: 600000
  });
};

// KPI Hooks
export const useKPIs = (category?: string) => {
  return useQuery({
    queryKey: ['kpis', category],
    queryFn: () => analyticsService.getKPIs(category),
    staleTime: 300000,
    refetchInterval: 600000
  });
};

export const useKPIValues = (kpiId: string, dateRange?: { start: string; end: string }) => {
  return useQuery({
    queryKey: ['kpi-values', kpiId, dateRange],
    queryFn: () => analyticsService.getKPIValues(kpiId, dateRange),
    enabled: !!kpiId,
    staleTime: 60000,
    refetchInterval: 300000
  });
};

// Insights Hook
export const useInsights = (category?: string) => {
  return useQuery({
    queryKey: ['insights', category],
    queryFn: () => dashboardService.getInsights(category),
    staleTime: 60000,
    refetchInterval: 300000
  });
};

// Dashboard Alerts Hook
export const useDashboardAlerts = () => {
  return useQuery({
    queryKey: ['dashboard-alerts'],
    queryFn: () => dashboardService.getDashboardAlerts(),
    staleTime: 30000,
    refetchInterval: 60000
  });
};

// Performance Metrics Hook
export const usePerformanceMetrics = () => {
  return useQuery({
    queryKey: ['performance-metrics'],
    queryFn: () => dashboardService.getPerformanceMetrics(),
    staleTime: 60000,
    refetchInterval: 300000
  });
};

// Mutation Hooks for Dashboard Actions
export const useDashboardExport = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ dashboardId, options }: { dashboardId: string; options: DashboardExportOptions }) =>
      dashboardService.exportDashboard(dashboardId, options),
    onSuccess: () => {
      // Could trigger notifications or update UI state
    },
    onError: (error) => {
      console.error('Export failed:', error);
    }
  });
};

export const useDismissAlert = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (alertId: string) => dashboardService.dismissAlert(alertId),
    onSuccess: () => {
      // Invalidate alerts query to refresh the list
      queryClient.invalidateQueries({ queryKey: ['dashboard-alerts'] });
    }
  });
};

export const useRefreshCache = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (type?: 'all' | 'metrics' | 'charts' | 'activities') =>
      dashboardService.refreshCache(type),
    onSuccess: () => {
      // Invalidate all dashboard-related queries
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    }
  });
};

// Custom hook for dashboard data refresh
export const useDashboardRefresh = () => {
  const queryClient = useQueryClient();

  const refreshAll = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['analytics'] });
  }, [queryClient]);

  const refreshMetrics = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['dashboard-metrics'] });
    queryClient.invalidateQueries({ queryKey: ['financial-metrics'] });
  }, [queryClient]);

  const refreshCharts = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['revenue-chart'] });
    queryClient.invalidateQueries({ queryKey: ['cash-flow-data'] });
  }, [queryClient]);

  const refreshActivities = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['recent-activities'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard-alerts'] });
  }, [queryClient]);

  return {
    refreshAll,
    refreshMetrics,
    refreshCharts,
    refreshActivities
  };
};

// Custom hook for real-time dashboard updates
export const useRealTimeDashboard = (enabled = false) => {
  const queryClient = useQueryClient();

  const startRealTimeUpdates = useCallback(() => {
    // This would typically connect to WebSocket or Server-Sent Events
    const interval = setInterval(() => {
      queryClient.invalidateQueries({ queryKey: ['dashboard-metrics'] });
      queryClient.invalidateQueries({ queryKey: ['recent-activities'] });
      queryClient.invalidateQueries({ queryKey: ['payment-status'] });
    }, 30000); // Update every 30 seconds

    return () => clearInterval(interval);
  }, [queryClient]);

  return {
    startRealTimeUpdates
  };
};

// Custom hook for dashboard preferences
export const useDashboardPreferences = () => {
  return useQuery({
    queryKey: ['dashboard-preferences'],
    queryFn: () => dashboardService.getUserPreferences(),
    staleTime: Infinity, // Cache indefinitely until manually invalidated
    refetchOnMount: false,
    refetchOnWindowFocus: false
  });
};

export const useUpdateDashboardPreferences = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (preferences: any) => dashboardService.updateUserPreferences(preferences),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard-preferences'] });
    }
  });
};

// Export all hooks for easy importing
export default {
  useDashboardMetrics,
  useRevenueChart,
  useOccupancyData,
  useRecentActivities,
  useQuickActions,
  usePropertyPerformance,
  usePropertyMetrics,
  useFinancialMetrics,
  useCashFlowData,
  usePaymentStatus,
  useOutstandingInvoices,
  useBudgetComparison,
  useFinancialAnalytics,
  useOperationalAnalytics,
  useTenantAnalytics,
  useMarketingAnalytics,
  usePropertyAnalytics,
  usePortfolioAnalytics,
  useKPIs,
  useKPIValues,
  useInsights,
  useDashboardAlerts,
  usePerformanceMetrics,
  useDashboardExport,
  useDismissAlert,
  useRefreshCache,
  useDashboardRefresh,
  useRealTimeDashboard,
  useDashboardPreferences,
  useUpdateDashboardPreferences
};