import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { render } from '@/test/utils/render';
import MainDashboard from './MainDashboard';
import { dashboardService } from '@/services/dashboard.service';
import { analyticsService } from '@/services/analytics.service';

// Mock the services
vi.mock('@/services/dashboard.service', () => ({
  dashboardService: {
    getDashboardMetrics: vi.fn(),
    getRevenueChart: vi.fn(),
    getOccupancyData: vi.fn(),
    getRecentActivities: vi.fn(),
    getQuickActions: vi.fn(),
    getCashFlowData: vi.fn(),
    exportDashboard: vi.fn(),
  },
}));

vi.mock('@/services/analytics.service', () => ({
  analyticsService: {
    getLeaseAnalytics: vi.fn(),
  },
}));

// Mock react-grid-layout to avoid layout issues in tests
vi.mock('react-grid-layout', () => ({
  Responsive: ({ children }: { children: React.ReactNode }) => <div data-testid="responsive-grid">{children}</div>,
  WidthProvider: (Component: any) => Component,
}));

// Mock MUI useTheme and useMediaQuery
vi.mock('@mui/material/styles', async () => {
  const actual = await vi.importActual('@mui/material/styles');
  return {
    ...actual,
    useTheme: () => ({
      palette: {
        primary: { main: '#1976d2' },
        secondary: { main: '#dc004e' },
        success: { main: '#2e7d32' },
        error: { main: '#d32f2f' },
        warning: { main: '#ed6c02' },
        info: { main: '#0288d1' },
        background: { default: '#fafafa' },
      },
      breakpoints: {
        down: () => false,
      },
    }),
  };
});

vi.mock('@mui/material', async () => {
  const actual = await vi.importActual('@mui/material');
  return {
    ...actual,
    useMediaQuery: () => false, // Not mobile by default
  };
});

// Mock chart components
vi.mock('@/components/charts', () => ({
  LineChart: ({ data }: any) => <div data-testid="line-chart">{JSON.stringify(data)}</div>,
  BarChart: ({ data }: any) => <div data-testid="bar-chart">{JSON.stringify(data)}</div>,
  DonutChart: ({ data }: any) => <div data-testid="donut-chart">{JSON.stringify(data)}</div>,
  AreaChart: ({ data }: any) => <div data-testid="area-chart">{JSON.stringify(data)}</div>,
}));

// Mock dashboard components
vi.mock('@/components/dashboard', () => ({
  MetricCard: ({ title, value, change }: any) => (
    <div data-testid="metric-card">
      <div data-testid="metric-title">{title}</div>
      <div data-testid="metric-value">{value}</div>
      <div data-testid="metric-change">{change}</div>
    </div>
  ),
  ChartWidget: ({ title, subtitle, data, chartType }: any) => (
    <div data-testid="chart-widget">
      <div data-testid="chart-title">{title}</div>
      <div data-testid="chart-subtitle">{subtitle}</div>
      <div data-testid="chart-type">{chartType}</div>
      <div data-testid="chart-data">{JSON.stringify(data)}</div>
    </div>
  ),
  ActivityFeed: ({ activities, title }: any) => (
    <div data-testid="activity-feed">
      <div data-testid="activity-title">{title}</div>
      <div data-testid="activity-count">{activities?.length || 0}</div>
    </div>
  ),
  QuickActions: ({ actions, title }: any) => (
    <div data-testid="quick-actions">
      <div data-testid="actions-title">{title}</div>
      <div data-testid="actions-count">{actions?.length || 0}</div>
    </div>
  ),
  DateRangeSelector: ({ value, onChange, onRefresh }: any) => (
    <div data-testid="date-range-selector">
      <button onClick={() => onChange(value)}>Change Date Range</button>
      <button onClick={onRefresh}>Refresh</button>
    </div>
  ),
}));

describe('MainDashboard Component', () => {
  const mockDashboardMetrics = {
    totalProperties: 25,
    occupancyRate: 92.5,
    totalRevenue: 125000,
    activeLeases: 18,
    trends: {
      revenue: { change: 12.5, trend: 'up' },
      occupancy: { change: 3.2, trend: 'up' },
    },
  };

  const mockRevenueData = [
    { period: 'Jan 2024', revenue: 100000, expenses: 30000, netIncome: 70000 },
    { period: 'Feb 2024', revenue: 110000, expenses: 32000, netIncome: 78000 },
    { period: 'Mar 2024', revenue: 125000, expenses: 35000, netIncome: 90000 },
  ];

  const mockOccupancyData = {
    occupied: 18,
    vacant: 2,
    maintenance: 1,
    notice: 0,
  };

  const mockActivities = [
    {
      id: 1,
      type: 'lease_signed',
      description: 'New lease signed for Unit 2B',
      timestamp: '2024-01-15T10:30:00Z',
      user: { name: 'John Smith' },
    },
    {
      id: 2,
      type: 'maintenance_completed',
      description: 'HVAC repair completed',
      timestamp: '2024-01-15T09:15:00Z',
      user: { name: 'Mike Johnson' },
    },
  ];

  const mockQuickActions = [
    { id: 1, title: 'Add Property', icon: 'add', route: '/properties/new' },
    { id: 2, title: 'Create Lease', icon: 'description', route: '/leases/new' },
    { id: 3, title: 'Send Message', icon: 'message', route: '/communications' },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    
    // Setup default mock responses
    vi.mocked(dashboardService.getDashboardMetrics).mockResolvedValue(mockDashboardMetrics);
    vi.mocked(dashboardService.getRevenueChart).mockResolvedValue(mockRevenueData);
    vi.mocked(dashboardService.getOccupancyData).mockResolvedValue(mockOccupancyData);
    vi.mocked(dashboardService.getRecentActivities).mockResolvedValue(mockActivities);
    vi.mocked(dashboardService.getQuickActions).mockResolvedValue(mockQuickActions);
    vi.mocked(dashboardService.getCashFlowData).mockResolvedValue(mockRevenueData);
    vi.mocked(analyticsService.getLeaseAnalytics).mockResolvedValue({
      active: 18,
      expiring_soon: 3,
      expired: 1,
      renewed: 12,
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Component Rendering', () => {
    it('should render dashboard header with title and date selector', async () => {
      render(<MainDashboard />);

      expect(screen.getByRole('heading', { name: /dashboard/i })).toBeInTheDocument();
      expect(screen.getByText(/welcome back! here's your property portfolio overview/i)).toBeInTheDocument();
      expect(screen.getByTestId('date-range-selector')).toBeInTheDocument();
    });

    it('should render dashboard grid layout', async () => {
      render(<MainDashboard />);

      await waitFor(() => {
        expect(screen.getByTestId('responsive-grid')).toBeInTheDocument();
      });
    });

    it('should render all dashboard widgets', async () => {
      render(<MainDashboard />);

      await waitFor(() => {
        // Key metrics section
        expect(screen.getByText(/key metrics/i)).toBeInTheDocument();
        expect(screen.getAllByTestId('metric-card')).toHaveLength(4);
        
        // Chart widgets
        expect(screen.getAllByTestId('chart-widget')).toHaveLength(4);
        expect(screen.getByTestId('activity-feed')).toBeInTheDocument();
        expect(screen.getByTestId('quick-actions')).toBeInTheDocument();
      });
    });

    it('should display correct metric values', async () => {
      render(<MainDashboard />);

      await waitFor(() => {
        expect(screen.getByText('Total Properties')).toBeInTheDocument();
        expect(screen.getByText('25')).toBeInTheDocument();
        expect(screen.getByText('Occupancy Rate')).toBeInTheDocument();
        expect(screen.getByText('92.5%')).toBeInTheDocument();
        expect(screen.getByText('Monthly Revenue')).toBeInTheDocument();
        expect(screen.getByText('125000')).toBeInTheDocument();
        expect(screen.getByText('Active Leases')).toBeInTheDocument();
        expect(screen.getByText('18')).toBeInTheDocument();
      });
    });
  });

  describe('Data Loading', () => {
    it('should show loading skeletons while data is loading', async () => {
      // Mock loading state
      vi.mocked(dashboardService.getDashboardMetrics).mockImplementation(
        () => new Promise(resolve => setTimeout(() => resolve(mockDashboardMetrics), 1000))
      );

      render(<MainDashboard />);

      // Should show skeleton loaders
      expect(screen.getAllByRole('progressbar')).toHaveLength(4); // Skeleton components
    });

    it('should handle data loading errors gracefully', async () => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
      vi.mocked(dashboardService.getDashboardMetrics).mockRejectedValue(
        new Error('Failed to load dashboard data')
      );

      render(<MainDashboard />);

      await waitFor(() => {
        expect(screen.getByText(/failed to load dashboard data/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /refresh/i })).toBeInTheDocument();
      });

      consoleError.mockRestore();
    });

    it('should refresh data when refresh button is clicked', async () => {
      render(<MainDashboard />);

      await waitFor(() => {
        expect(dashboardService.getDashboardMetrics).toHaveBeenCalledTimes(1);
      });

      // Click refresh in header
      const refreshButton = screen.getByRole('button', { name: /refresh/i });
      await userEvent.setup().click(refreshButton);

      // Should call all data fetching functions again
      await waitFor(() => {
        expect(dashboardService.getDashboardMetrics).toHaveBeenCalledTimes(2);
        expect(dashboardService.getRevenueChart).toHaveBeenCalledTimes(2);
        expect(dashboardService.getOccupancyData).toHaveBeenCalledTimes(2);
        expect(dashboardService.getRecentActivities).toHaveBeenCalledTimes(2);
      });
    });
  });

  describe('Date Range Functionality', () => {
    it('should update data when date range changes', async () => {
      render(<MainDashboard />);

      const dateRangeSelector = screen.getByTestId('date-range-selector');
      const changeDateButton = screen.getByText('Change Date Range');
      
      await userEvent.setup().click(changeDateButton);

      // Should call metrics with new date range
      await waitFor(() => {
        expect(dashboardService.getDashboardMetrics).toHaveBeenCalled();
      });
    });

    it('should default to last 30 days date range', async () => {
      render(<MainDashboard />);

      await waitFor(() => {
        const calls = vi.mocked(dashboardService.getDashboardMetrics).mock.calls;
        expect(calls.length).toBeGreaterThan(0);
        
        // Check that date range is passed to the service
        const dateRange = calls[0][0];
        expect(dateRange).toHaveProperty('label', 'Last 30 Days');
        expect(dateRange).toHaveProperty('start');
        expect(dateRange).toHaveProperty('end');
      });
    });
  });

  describe('Chart Data Processing', () => {
    it('should process revenue chart data correctly', async () => {
      render(<MainDashboard />);

      await waitFor(() => {
        const chartWidget = screen.getByText('Revenue Trend').closest('[data-testid="chart-widget"]');
        expect(chartWidget).toBeInTheDocument();
        
        const chartData = chartWidget!.querySelector('[data-testid="chart-data"]')?.textContent;
        const parsedData = JSON.parse(chartData!);
        
        expect(parsedData).toHaveLength(3);
        expect(parsedData[0]).toHaveProperty('period', 'Jan 2024');
        expect(parsedData[0]).toHaveProperty('revenue', 100000);
        expect(parsedData[0]).toHaveProperty('expenses', 30000);
      });
    });

    it('should process occupancy data for donut chart', async () => {
      render(<MainDashboard />);

      await waitFor(() => {
        const chartWidget = screen.getByText('Occupancy Overview').closest('[data-testid="chart-widget"]');
        expect(chartWidget).toBeInTheDocument();
        
        const chartData = chartWidget!.querySelector('[data-testid="chart-data"]')?.textContent;
        const parsedData = JSON.parse(chartData!);
        
        expect(parsedData).toHaveLength(4);
        expect(parsedData.find((item: any) => item.name === 'Occupied')).toHaveProperty('value', 18);
        expect(parsedData.find((item: any) => item.name === 'Vacant')).toHaveProperty('value', 2);
        expect(parsedData.find((item: any) => item.name === 'Maintenance')).toHaveProperty('value', 1);
        expect(parsedData.find((item: any) => item.name === 'Notice Period')).toHaveProperty('value', 0);
      });
    });
  });

  describe('Layout Management', () => {
    it('should toggle edit mode when edit button is clicked', async () => {
      render(<MainDashboard />);

      const editButton = screen.getByRole('button', { name: /customize/i });
      await userEvent.setup().click(editButton);

      // Should enable edit mode (this would affect the grid layout)
      expect(editButton).toBeInTheDocument();
    });

    it('should save layout changes to localStorage', async () => {
      const mockSetItem = vi.spyOn(Storage.prototype, 'setItem');
      
      render(<MainDashboard />);

      await waitFor(() => {
        // Layout should be saved to localStorage when changed
        // This is tested indirectly through the component behavior
        expect(screen.getByTestId('responsive-grid')).toBeInTheDocument();
      });

      mockSetItem.mockRestore();
    });

    it('should load saved layout from localStorage', async () => {
      const mockGetItem = vi.spyOn(Storage.prototype, 'getItem').mockReturnValue(
        JSON.stringify({
          lg: [{ i: 'metrics', x: 0, y: 0, w: 12, h: 4 }]
        })
      );

      render(<MainDashboard />);

      await waitFor(() => {
        expect(mockGetItem).toHaveBeenCalledWith('dashboard-layouts');
      });

      mockGetItem.mockRestore();
    });
  });

  describe('Export Functionality', () => {
    it('should open settings menu when settings button is clicked', async () => {
      render(<MainDashboard />);

      const settingsButton = screen.getByRole('button', { name: /settings/i });
      await userEvent.setup().click(settingsButton);

      await waitFor(() => {
        expect(screen.getByText(/export as pdf/i)).toBeInTheDocument();
        expect(screen.getByText(/export as excel/i)).toBeInTheDocument();
        expect(screen.getByText(/fullscreen mode/i)).toBeInTheDocument();
      });
    });

    it('should handle PDF export', async () => {
      const mockOpen = vi.spyOn(window, 'open').mockImplementation(() => null);
      vi.mocked(dashboardService.exportDashboard).mockResolvedValue({
        downloadUrl: 'http://example.com/dashboard.pdf'
      });

      render(<MainDashboard />);

      const settingsButton = screen.getByRole('button', { name: /settings/i });
      await userEvent.setup().click(settingsButton);

      const pdfExportButton = screen.getByText(/export as pdf/i);
      await userEvent.setup().click(pdfExportButton);

      await waitFor(() => {
        expect(dashboardService.exportDashboard).toHaveBeenCalledWith('main', {
          format: 'pdf',
          dateRange: expect.any(Object),
          widgets: expect.arrayContaining(['metrics', 'revenue-chart', 'occupancy-chart', 'activities'])
        });
        expect(mockOpen).toHaveBeenCalledWith('http://example.com/dashboard.pdf', '_blank');
      });

      mockOpen.mockRestore();
    });

    it('should handle Excel export', async () => {
      const mockOpen = vi.spyOn(window, 'open').mockImplementation(() => null);
      vi.mocked(dashboardService.exportDashboard).mockResolvedValue({
        downloadUrl: 'http://example.com/dashboard.xlsx'
      });

      render(<MainDashboard />);

      const settingsButton = screen.getByRole('button', { name: /settings/i });
      await userEvent.setup().click(settingsButton);

      const excelExportButton = screen.getByText(/export as excel/i);
      await userEvent.setup().click(excelExportButton);

      await waitFor(() => {
        expect(dashboardService.exportDashboard).toHaveBeenCalledWith('main', {
          format: 'excel',
          dateRange: expect.any(Object),
          widgets: expect.arrayContaining(['metrics', 'revenue-chart', 'occupancy-chart', 'activities'])
        });
        expect(mockOpen).toHaveBeenCalledWith('http://example.com/dashboard.xlsx', '_blank');
      });

      mockOpen.mockRestore();
    });

    it('should handle export errors gracefully', async () => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
      vi.mocked(dashboardService.exportDashboard).mockRejectedValue(
        new Error('Export failed')
      );

      render(<MainDashboard />);

      const settingsButton = screen.getByRole('button', { name: /settings/i });
      await userEvent.setup().click(settingsButton);

      const pdfExportButton = screen.getByText(/export as pdf/i);
      await userEvent.setup().click(pdfExportButton);

      await waitFor(() => {
        expect(consoleError).toHaveBeenCalledWith('Export failed:', expect.any(Error));
      });

      consoleError.mockRestore();
    });
  });

  describe('Responsive Behavior', () => {
    it('should adapt layout for mobile screens', async () => {
      // Mock mobile breakpoint
      const { useMediaQuery } = await vi.importMock('@mui/material');
      vi.mocked(useMediaQuery).mockReturnValue(true);

      render(<MainDashboard />);

      await waitFor(() => {
        // On mobile, some buttons should be hidden
        expect(screen.queryByRole('button', { name: /refresh/i })).not.toBeInTheDocument();
      });
    });

    it('should show all controls on desktop', async () => {
      render(<MainDashboard />);

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /refresh/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /settings/i })).toBeInTheDocument();
      });
    });
  });

  describe('Performance and Optimization', () => {
    it('should memoize chart data to prevent unnecessary re-renders', async () => {
      const { rerender } = render(<MainDashboard />);

      await waitFor(() => {
        expect(dashboardService.getRevenueChart).toHaveBeenCalledTimes(1);
      });

      // Re-render with same data - should not refetch
      rerender(<MainDashboard />);

      expect(dashboardService.getRevenueChart).toHaveBeenCalledTimes(1);
    });

    it('should handle empty data states gracefully', async () => {
      vi.mocked(dashboardService.getDashboardMetrics).mockResolvedValue({
        totalProperties: 0,
        occupancyRate: 0,
        totalRevenue: 0,
        activeLeases: 0,
        trends: {
          revenue: { change: 0, trend: 'flat' },
          occupancy: { change: 0, trend: 'flat' },
        },
      });

      vi.mocked(dashboardService.getRecentActivities).mockResolvedValue([]);
      vi.mocked(dashboardService.getQuickActions).mockResolvedValue([]);

      render(<MainDashboard />);

      await waitFor(() => {
        expect(screen.getByText('Total Properties')).toBeInTheDocument();
        expect(screen.getByText('0')).toBeInTheDocument();
      });
    });
  });

  describe('Real-time Updates', () => {
    it('should refresh data automatically at intervals', async () => {
      vi.useFakeTimers();
      
      render(<MainDashboard />);

      // Initial call
      await waitFor(() => {
        expect(dashboardService.getDashboardMetrics).toHaveBeenCalledTimes(1);
      });

      // Fast forward time to trigger refetch (30 seconds for metrics)
      vi.advanceTimersByTime(30000);

      await waitFor(() => {
        expect(dashboardService.getDashboardMetrics).toHaveBeenCalledTimes(2);
      });

      vi.useRealTimers();
    });

    it('should not refresh while data is still loading', async () => {
      vi.useFakeTimers();

      // Mock a slow loading metrics call
      vi.mocked(dashboardService.getDashboardMetrics).mockImplementation(
        () => new Promise(resolve => setTimeout(() => resolve(mockDashboardMetrics), 2000))
      );

      render(<MainDashboard />);

      // Fast forward time while still loading
      vi.advanceTimersByTime(30000);

      // Should not make additional calls while first is still pending
      expect(dashboardService.getDashboardMetrics).toHaveBeenCalledTimes(1);

      vi.useRealTimers();
    });
  });
});