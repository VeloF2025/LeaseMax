// 🟢 WORKING: Main Dashboard with responsive grid layout and comprehensive analytics
import React, { useState, useEffect, useMemo } from 'react';
import {
  Box,
  Grid,
  Typography,
  Paper,
  Button,
  IconButton,
  Menu,
  MenuItem,
  Alert,
  Skeleton,
  Fab,
  useTheme,
  useMediaQuery,
  alpha
} from '@mui/material';
import {
  Dashboard as DashboardIcon,
  Refresh,
  Settings,
  Fullscreen,
  GetApp,
  Add,
  GridView,
  ViewModule,
  Tune
} from '@mui/icons-material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Responsive, WidthProvider } from 'react-grid-layout';
import 'react-grid-layout/css/styles.css';
import 'react-resizable/css/styles.css';

import {
  MetricCard,
  ChartWidget,
  ActivityFeed,
  QuickActions,
  DateRangeSelector,
  KPITile,
  type ActivityItem,
  type QuickAction,
  type DateRangeValue,
  type KPIData
} from '../../components/dashboard';

import { LineChart, BarChart, DonutChart, AreaChart } from '../../components/charts';
import { dashboardService } from '../../services/dashboard.service';
import { analyticsService } from '../../services/analytics.service';

const ResponsiveGridLayout = WidthProvider(Responsive);

interface DashboardLayout {
  i: string;
  x: number;
  y: number;
  w: number;
  h: number;
  minW?: number;
  minH?: number;
  maxW?: number;
  maxH?: number;
}

const MainDashboard: React.FC = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const queryClient = useQueryClient();

  // State management
  const [dateRange, setDateRange] = useState<DateRangeValue>({
    start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // Last 30 days
    end: new Date(),
    label: 'Last 30 Days',
    preset: 'last30days'
  });

  const [settingsMenu, setSettingsMenu] = useState<null | HTMLElement>(null);
  const [editMode, setEditMode] = useState(false);
  const [layouts, setLayouts] = useState<{ [key: string]: DashboardLayout[] }>({});

  // Default layout configuration
  const defaultLayouts = useMemo(() => ({
    lg: [
      { i: 'metrics', x: 0, y: 0, w: 12, h: 4, minH: 3, maxH: 6 },
      { i: 'revenue-chart', x: 0, y: 4, w: 8, h: 6, minW: 4, minH: 4 },
      { i: 'occupancy-chart', x: 8, y: 4, w: 4, h: 6, minW: 3, minH: 4 },
      { i: 'lease-status', x: 0, y: 10, w: 6, h: 5, minW: 4, minH: 4 },
      { i: 'collections', x: 6, y: 10, w: 6, h: 5, minW: 4, minH: 4 },
      { i: 'activities', x: 0, y: 15, w: 8, h: 8, minW: 6, minH: 6 },
      { i: 'quick-actions', x: 8, y: 15, w: 4, h: 8, minW: 3, minH: 6 }
    ],
    md: [
      { i: 'metrics', x: 0, y: 0, w: 10, h: 4, minH: 3 },
      { i: 'revenue-chart', x: 0, y: 4, w: 6, h: 6, minW: 4, minH: 4 },
      { i: 'occupancy-chart', x: 6, y: 4, w: 4, h: 6, minW: 3, minH: 4 },
      { i: 'lease-status', x: 0, y: 10, w: 5, h: 5, minW: 4, minH: 4 },
      { i: 'collections', x: 5, y: 10, w: 5, h: 5, minW: 4, minH: 4 },
      { i: 'activities', x: 0, y: 15, w: 6, h: 8, minW: 4, minH: 6 },
      { i: 'quick-actions', x: 6, y: 15, w: 4, h: 8, minW: 3, minH: 6 }
    ],
    sm: [
      { i: 'metrics', x: 0, y: 0, w: 6, h: 5, minH: 4 },
      { i: 'revenue-chart', x: 0, y: 5, w: 6, h: 6, minH: 4 },
      { i: 'occupancy-chart', x: 0, y: 11, w: 6, h: 6, minH: 4 },
      { i: 'lease-status', x: 0, y: 17, w: 6, h: 5, minH: 4 },
      { i: 'collections', x: 0, y: 22, w: 6, h: 5, minH: 4 },
      { i: 'activities', x: 0, y: 27, w: 6, h: 8, minH: 6 },
      { i: 'quick-actions', x: 0, y: 35, w: 6, h: 6, minH: 4 }
    ],
    xs: [
      { i: 'metrics', x: 0, y: 0, w: 4, h: 6, minH: 5 },
      { i: 'revenue-chart', x: 0, y: 6, w: 4, h: 6, minH: 4 },
      { i: 'occupancy-chart', x: 0, y: 12, w: 4, h: 6, minH: 4 },
      { i: 'lease-status', x: 0, y: 18, w: 4, h: 5, minH: 4 },
      { i: 'collections', x: 0, y: 23, w: 4, h: 5, minH: 4 },
      { i: 'activities', x: 0, y: 28, w: 4, h: 8, minH: 6 },
      { i: 'quick-actions', x: 0, y: 36, w: 4, h: 6, minH: 4 }
    ]
  }), []);

  // Data fetching with React Query
  const { data: dashboardMetrics, isLoading: metricsLoading, error: metricsError } = useQuery({
    queryKey: ['dashboard-metrics', dateRange],
    queryFn: () => dashboardService.getDashboardMetrics(dateRange),
    refetchInterval: 30000, // Refresh every 30 seconds
    staleTime: 10000
  });

  const { data: revenueData, isLoading: revenueLoading } = useQuery({
    queryKey: ['revenue-chart', dateRange],
    queryFn: () => dashboardService.getRevenueChart('monthly'),
    refetchInterval: 60000
  });

  const { data: occupancyData, isLoading: occupancyLoading } = useQuery({
    queryKey: ['occupancy-data'],
    queryFn: () => dashboardService.getOccupancyData(),
    refetchInterval: 60000
  });

  const { data: activities, isLoading: activitiesLoading } = useQuery({
    queryKey: ['recent-activities'],
    queryFn: () => dashboardService.getRecentActivities(10),
    refetchInterval: 30000
  });

  const { data: quickActions, isLoading: actionsLoading } = useQuery({
    queryKey: ['quick-actions'],
    queryFn: () => dashboardService.getQuickActions(),
    refetchInterval: 300000 // Refresh every 5 minutes
  });

  const { data: leaseStatusData, isLoading: leaseStatusLoading } = useQuery({
    queryKey: ['lease-status', dateRange],
    queryFn: () => analyticsService.getLeaseAnalytics(),
    refetchInterval: 60000
  });

  const { data: collectionsData, isLoading: collectionsLoading } = useQuery({
    queryKey: ['collections-data', dateRange],
    queryFn: () => dashboardService.getCashFlowData('monthly'),
    refetchInterval: 60000
  });

  // Layout management
  useEffect(() => {
    const savedLayouts = localStorage.getItem('dashboard-layouts');
    if (savedLayouts) {
      try {
        setLayouts(JSON.parse(savedLayouts));
      } catch (error) {
        console.warn('Failed to parse saved layouts, using defaults');
        setLayouts(defaultLayouts);
      }
    } else {
      setLayouts(defaultLayouts);
    }
  }, [defaultLayouts]);

  const handleLayoutChange = (layout: DashboardLayout[], layouts: { [key: string]: DashboardLayout[] }) => {
    if (editMode) {
      setLayouts(layouts);
      localStorage.setItem('dashboard-layouts', JSON.stringify(layouts));
    }
  };

  const handleRefresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    await queryClient.invalidateQueries({ queryKey: ['revenue-chart'] });
    await queryClient.invalidateQueries({ queryKey: ['occupancy-data'] });
    await queryClient.invalidateQueries({ queryKey: ['recent-activities'] });
  };

  const handleExport = async (format: 'pdf' | 'excel') => {
    try {
      const result = await dashboardService.exportDashboard('main', {
        format,
        dateRange,
        widgets: ['metrics', 'revenue-chart', 'occupancy-chart', 'activities']
      });
      window.open(result.downloadUrl, '_blank');
    } catch (error) {
      console.error('Export failed:', error);
    }
  };

  const handleSettingsClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    setSettingsMenu(event.currentTarget);
  };

  const handleSettingsClose = () => {
    setSettingsMenu(null);
  };

  // Chart data processing
  const revenueChartData = useMemo(() => {
    if (!revenueData) return [];
    return revenueData.map(item => ({
      period: item.period,
      revenue: item.revenue,
      expenses: item.expenses,
      netIncome: item.netIncome
    }));
  }, [revenueData]);

  const occupancyChartData = useMemo(() => {
    if (!occupancyData) return [];
    return [
      { name: 'Occupied', value: occupancyData.occupied, color: theme.palette.success.main },
      { name: 'Vacant', value: occupancyData.vacant, color: theme.palette.warning.main },
      { name: 'Maintenance', value: occupancyData.maintenance, color: theme.palette.error.main },
      { name: 'Notice Period', value: occupancyData.notice, color: theme.palette.info.main }
    ];
  }, [occupancyData, theme]);

  const leaseStatusChartData = useMemo(() => {
    if (!leaseStatusData) return [];
    return Object.entries(leaseStatusData).map(([status, count]) => ({
      status,
      count: count as number
    }));
  }, [leaseStatusData]);

  const collectionsChartData = useMemo(() => {
    if (!collectionsData) return [];
    return collectionsData.map(item => ({
      period: item.period || 'N/A',
      collections: item.collections || 0,
      outstanding: item.outstanding || 0
    }));
  }, [collectionsData]);

  const metricCards = useMemo(() => {
    if (!dashboardMetrics) return [];

    return [
      {
        title: 'Total Properties',
        value: dashboardMetrics.totalProperties,
        change: dashboardMetrics.trends.revenue.change,
        color: 'primary' as const,
        icon: <DashboardIcon />
      },
      {
        title: 'Occupancy Rate',
        value: `${dashboardMetrics.occupancyRate}%`,
        change: dashboardMetrics.trends.occupancy.change,
        color: 'success' as const,
        target: 95
      },
      {
        title: 'Monthly Revenue',
        value: dashboardMetrics.totalRevenue,
        change: dashboardMetrics.trends.revenue.change,
        changeType: 'percentage' as const,
        color: 'info' as const,
        prefix: '$'
      },
      {
        title: 'Active Leases',
        value: dashboardMetrics.activeLeases,
        change: 2.1,
        color: 'secondary' as const
      }
    ];
  }, [dashboardMetrics]);

  return (
    <Box sx={{ p: 3, minHeight: '100vh', bgcolor: alpha(theme.palette.background.default, 0.3) }}>
      {/* Header */}
      <Box display="flex" alignItems="center" justifyContent="space-between" mb={3}>
        <Box>
          <Typography variant="h4" component="h1" sx={{ fontWeight: 700, mb: 1 }}>
            Dashboard
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Welcome back! Here's your property portfolio overview.
          </Typography>
        </Box>

        <Box display="flex" alignItems="center" gap={2}>
          <DateRangeSelector
            value={dateRange}
            onChange={setDateRange}
            showRefresh
            onRefresh={handleRefresh}
            variant="chip"
          />

          {!isMobile && (
            <>
              <Button
                variant="outlined"
                startIcon={<Refresh />}
                onClick={handleRefresh}
                disabled={metricsLoading}
              >
                Refresh
              </Button>

              <IconButton onClick={handleSettingsClick}>
                <Settings />
              </IconButton>
            </>
          )}
        </Box>
      </Box>

      {/* Error Alert */}
      {metricsError && (
        <Alert severity="error" sx={{ mb: 3 }}>
          Failed to load dashboard data. Please try refreshing the page.
        </Alert>
      )}

      {/* Dashboard Grid */}
      <ResponsiveGridLayout
        className="layout"
        layouts={layouts}
        onLayoutChange={handleLayoutChange}
        breakpoints={{ lg: 1200, md: 996, sm: 768, xs: 480, xxs: 0 }}
        cols={{ lg: 12, md: 10, sm: 6, xs: 4, xxs: 2 }}
        rowHeight={60}
        margin={[16, 16]}
        containerPadding={[0, 0]}
        isDraggable={editMode}
        isResizable={editMode}
        useCSSTransforms={true}
      >
        {/* Metrics Cards */}
        <Paper key="metrics" sx={{ p: 2, overflow: 'hidden' }}>
          <Typography variant="h6" sx={{ mb: 2, fontWeight: 600 }}>
            Key Metrics
          </Typography>
          {metricsLoading ? (
            <Grid container spacing={2}>
              {Array.from({ length: 4 }).map((_, index) => (
                <Grid item xs={12} sm={6} md={3} key={index}>
                  <Skeleton variant="rectangular" height={120} sx={{ borderRadius: 1 }} />
                </Grid>
              ))}
            </Grid>
          ) : (
            <Grid container spacing={2}>
              {metricCards.map((metric, index) => (
                <Grid item xs={12} sm={6} md={3} key={index}>
                  <MetricCard
                    {...metric}
                    loading={metricsLoading}
                    size="small"
                    animate
                  />
                </Grid>
              ))}
            </Grid>
          )}
        </Paper>

        {/* Revenue Chart */}
        <Paper key="revenue-chart" sx={{ overflow: 'hidden' }}>
          <ChartWidget
            id="revenue-chart"
            title="Revenue Trend"
            subtitle="Monthly revenue and expenses"
            chartType="area"
            data={revenueChartData}
            loading={revenueLoading}
            chartProps={{
              series: [
                {
                  dataKey: 'revenue',
                  name: 'Revenue',
                  color: theme.palette.success.main,
                  fillOpacity: 0.6
                },
                {
                  dataKey: 'expenses',
                  name: 'Expenses',
                  color: theme.palette.error.main,
                  fillOpacity: 0.4
                }
              ],
              xAxisKey: 'period',
              height: 280
            }}
            onExport={handleExport}
          />
        </Paper>

        {/* Occupancy Chart */}
        <Paper key="occupancy-chart" sx={{ overflow: 'hidden' }}>
          <ChartWidget
            id="occupancy-chart"
            title="Occupancy Overview"
            subtitle="Current unit status distribution"
            chartType="donut"
            data={occupancyChartData}
            loading={occupancyLoading}
            chartProps={{
              height: 280,
              showPercentage: true,
              centerContent: (
                <Box textAlign="center">
                  <Typography variant="h6" fontWeight="bold">
                    {dashboardMetrics?.occupancyRate || 0}%
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Occupied
                  </Typography>
                </Box>
              )
            }}
          />
        </Paper>

        {/* Lease Status */}
        <Paper key="lease-status" sx={{ overflow: 'hidden' }}>
          <ChartWidget
            id="lease-status"
            title="Lease Status Distribution"
            subtitle="Active lease status breakdown"
            chartType="bar"
            data={leaseStatusChartData}
            loading={leaseStatusLoading}
            chartProps={{
              series: [{
                dataKey: 'count',
                name: 'Leases',
                color: theme.palette.primary.main
              }],
              xAxisKey: 'status',
              height: 240
            }}
          />
        </Paper>

        {/* Collections */}
        <Paper key="collections" sx={{ overflow: 'hidden' }}>
          <ChartWidget
            id="collections"
            title="Payment Collections"
            subtitle="Monthly collection performance"
            chartType="line"
            data={collectionsChartData}
            loading={collectionsLoading}
            chartProps={{
              series: [
                {
                  dataKey: 'collections',
                  name: 'Collections',
                  color: theme.palette.success.main
                },
                {
                  dataKey: 'outstanding',
                  name: 'Outstanding',
                  color: theme.palette.warning.main,
                  strokeDasharray: '5 5'
                }
              ],
              xAxisKey: 'period',
              height: 240
            }}
          />
        </Paper>

        {/* Recent Activities */}
        <Paper key="activities" sx={{ overflow: 'hidden' }}>
          <ActivityFeed
            activities={activities || []}
            title="Recent Activities"
            loading={activitiesLoading}
            height={420}
            showUserAvatars
            showStatus
            showPriority
            onRefresh={handleRefresh}
          />
        </Paper>

        {/* Quick Actions */}
        <Paper key="quick-actions" sx={{ overflow: 'hidden' }}>
          <QuickActions
            actions={quickActions || []}
            title="Quick Actions"
            loading={actionsLoading}
            layout="grid"
            columns={2}
            showDescriptions
            showBadges
          />
        </Paper>
      </ResponsiveGridLayout>

      {/* Edit Mode FAB */}
      <Fab
        color={editMode ? 'secondary' : 'primary'}
        sx={{ position: 'fixed', bottom: 24, right: 24 }}
        onClick={() => setEditMode(!editMode)}
      >
        {editMode ? <GridView /> : <Tune />}
      </Fab>

      {/* Settings Menu */}
      <Menu
        anchorEl={settingsMenu}
        open={Boolean(settingsMenu)}
        onClose={handleSettingsClose}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
      >
        <MenuItem onClick={() => { handleSettingsClose(); setEditMode(!editMode); }}>
          <Tune sx={{ mr: 1 }} />
          {editMode ? 'Exit Edit Mode' : 'Customize Layout'}
        </MenuItem>
        <MenuItem onClick={() => { handleSettingsClose(); handleExport('pdf'); }}>
          <GetApp sx={{ mr: 1 }} />
          Export as PDF
        </MenuItem>
        <MenuItem onClick={() => { handleSettingsClose(); handleExport('excel'); }}>
          <GetApp sx={{ mr: 1 }} />
          Export as Excel
        </MenuItem>
        <MenuItem onClick={() => { handleSettingsClose(); /* Handle fullscreen */ }}>
          <Fullscreen sx={{ mr: 1 }} />
          Fullscreen Mode
        </MenuItem>
      </Menu>
    </Box>
  );
};

export default MainDashboard;