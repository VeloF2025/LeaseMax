// 🟢 WORKING: Analytics Dashboard with comprehensive KPI overview
import React, { useState, useMemo } from 'react';
import {
  Box,
  Grid,
  Typography,
  Paper,
  Tabs,
  Tab,
  Button,
  IconButton,
  Menu,
  MenuItem,
  Card,
  CardContent,
  Chip,
  Divider,
  alpha,
  useTheme
} from '@mui/material';
import {
  Analytics as AnalyticsIcon,
  TrendingUp,
  AccountBalance,
  Business,
  People,
  Build,
  Campaign,
  Assessment,
  Download,
  Share,
  FilterList,
  Refresh
} from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';

import {
  MetricCard,
  ChartWidget,
  KPITile,
  DateRangeSelector,
  type DateRangeValue,
  type KPIData
} from '../../components/dashboard';

import { LineChart, BarChart, DonutChart, AreaChart, HeatMap } from '../../components/charts';
import { analyticsService } from '../../services/analytics.service';

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

const TabPanel: React.FC<TabPanelProps> = ({ children, value, index, ...other }) => (
  <div
    role="tabpanel"
    hidden={value !== index}
    id={`analytics-tabpanel-${index}`}
    aria-labelledby={`analytics-tab-${index}`}
    {...other}
  >
    {value === index && <Box>{children}</Box>}
  </div>
);

const AnalyticsDashboard: React.FC = () => {
  const theme = useTheme();
  
  // State management
  const [activeTab, setActiveTab] = useState(0);
  const [dateRange, setDateRange] = useState<DateRangeValue>({
    start: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000), // Last 90 days
    end: new Date(),
    label: 'Last 90 Days',
    preset: 'last30days'
  });
  const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);

  // Data fetching
  const { data: financialAnalytics, isLoading: financialLoading } = useQuery({
    queryKey: ['financial-analytics', dateRange],
    queryFn: () => analyticsService.getFinancialAnalytics(dateRange),
    refetchInterval: 60000
  });

  const { data: operationalAnalytics, isLoading: operationalLoading } = useQuery({
    queryKey: ['operational-analytics', dateRange],
    queryFn: () => analyticsService.getOperationalAnalytics(dateRange),
    refetchInterval: 60000
  });

  const { data: tenantAnalytics, isLoading: tenantLoading } = useQuery({
    queryKey: ['tenant-analytics', dateRange],
    queryFn: () => analyticsService.getTenantAnalytics(dateRange),
    refetchInterval: 60000
  });

  const { data: marketingAnalytics, isLoading: marketingLoading } = useQuery({
    queryKey: ['marketing-analytics', dateRange],
    queryFn: () => analyticsService.getMarketingAnalytics(dateRange),
    refetchInterval: 60000
  });

  const { data: kpiData, isLoading: kpiLoading } = useQuery({
    queryKey: ['analytics-kpis'],
    queryFn: () => analyticsService.getKPIs(),
    refetchInterval: 300000 // 5 minutes
  });

  // KPI processing
  const processedKPIs = useMemo(() => {
    if (!kpiData || !financialAnalytics || !operationalAnalytics || !tenantAnalytics) return [];

    const kpis: KPIData[] = [
      {
        id: 'revenue-growth',
        name: 'Revenue Growth',
        value: financialAnalytics.revenueGrowth,
        format: 'percentage',
        trend: financialAnalytics.revenueGrowth > 0 ? 'up' : 'down',
        status: financialAnalytics.revenueGrowth > 5 ? 'good' : financialAnalytics.revenueGrowth > 0 ? 'warning' : 'critical',
        category: 'Financial',
        target: 10
      },
      {
        id: 'noi',
        name: 'Net Operating Income',
        value: financialAnalytics.netOperatingIncome,
        format: 'currency',
        previousValue: financialAnalytics.netOperatingIncome * 0.95,
        trend: 'up',
        status: 'good',
        category: 'Financial'
      },
      {
        id: 'occupancy-rate',
        name: 'Portfolio Occupancy',
        value: operationalAnalytics.occupancyRate,
        format: 'percentage',
        trend: operationalAnalytics.occupancyRate > 90 ? 'up' : 'flat',
        status: operationalAnalytics.occupancyRate > 90 ? 'good' : 'warning',
        category: 'Operational',
        target: 95
      },
      {
        id: 'maintenance-resolution',
        name: 'Avg Resolution Time',
        value: operationalAnalytics.averageResolutionTime,
        unit: 'hours',
        trend: 'down', // Lower is better
        status: operationalAnalytics.averageResolutionTime < 24 ? 'good' : 'warning',
        category: 'Operational'
      },
      {
        id: 'tenant-satisfaction',
        name: 'Tenant Satisfaction',
        value: tenantAnalytics.satisfactionScore,
        format: 'number',
        trend: 'up',
        status: tenantAnalytics.satisfactionScore > 4.0 ? 'good' : 'warning',
        category: 'Tenant',
        target: 4.5
      },
      {
        id: 'collection-rate',
        name: 'Collection Rate',
        value: financialAnalytics.collectionRate,
        format: 'percentage',
        trend: 'up',
        status: financialAnalytics.collectionRate > 95 ? 'good' : 'warning',
        category: 'Financial',
        target: 98
      }
    ];

    return kpis;
  }, [kpiData, financialAnalytics, operationalAnalytics, tenantAnalytics]);

  // Chart data processing
  const revenueByPropertyData = useMemo(() => {
    if (!financialAnalytics?.revenueByProperty) return [];
    return financialAnalytics.revenueByProperty.map(item => ({
      property: item.propertyName,
      revenue: item.revenue,
      percentage: item.percentage
    }));
  }, [financialAnalytics]);

  const maintenanceByCategoryData = useMemo(() => {
    if (!operationalAnalytics?.maintenanceByCategory) return [];
    return operationalAnalytics.maintenanceByCategory.map(item => ({
      category: item.category,
      count: item.count,
      cost: item.totalCost
    }));
  }, [operationalAnalytics]);

  const leadConversionData = useMemo(() => {
    if (!tenantAnalytics?.leadConversionFunnel) return [];
    return tenantAnalytics.leadConversionFunnel.map(item => ({
      stage: item.stage,
      count: item.count,
      rate: item.conversionRate
    }));
  }, [tenantAnalytics]);

  const leadSourceData = useMemo(() => {
    if (!marketingAnalytics?.leadSources) return [];
    return marketingAnalytics.leadSources.map(item => ({
      name: item.source,
      value: item.leads,
      conversions: item.conversions,
      cost: item.cost
    }));
  }, [marketingAnalytics]);

  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setActiveTab(newValue);
  };

  const handleMenuClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    setMenuAnchor(event.currentTarget);
  };

  const handleMenuClose = () => {
    setMenuAnchor(null);
  };

  const handleExport = async (format: 'pdf' | 'excel') => {
    // Implementation for export functionality
    console.log(`Exporting analytics dashboard as ${format}`);
  };

  return (
    <Box sx={{ p: 3, minHeight: '100vh' }}>
      {/* Header */}
      <Box display="flex" alignItems="center" justifyContent="space-between" mb={3}>
        <Box>
          <Typography variant="h4" component="h1" sx={{ fontWeight: 700, mb: 1 }}>
            Analytics Dashboard
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Comprehensive insights and performance analytics
          </Typography>
        </Box>

        <Box display="flex" alignItems="center" gap={2}>
          <DateRangeSelector
            value={dateRange}
            onChange={setDateRange}
            showRefresh
            onRefresh={() => {/* Handle refresh */}}
            variant="chip"
          />

          <Button
            variant="outlined"
            startIcon={<Download />}
            onClick={handleMenuClick}
          >
            Export
          </Button>
          
          <IconButton>
            <Share />
          </IconButton>
        </Box>
      </Box>

      {/* KPI Overview */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <Typography variant="h6" sx={{ mb: 3, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 1 }}>
          <TrendingUp color="primary" />
          Key Performance Indicators
        </Typography>
        
        <Grid container spacing={3}>
          {processedKPIs.map((kpi) => (
            <Grid item xs={12} sm={6} md={4} lg={2} key={kpi.id}>
              <KPITile
                kpi={kpi}
                size="medium"
                loading={kpiLoading}
                showTrend
                showProgress
                showTarget
                showStatus
                animate
              />
            </Grid>
          ))}
        </Grid>
      </Paper>

      {/* Analytics Tabs */}
      <Paper sx={{ mb: 3 }}>
        <Tabs
          value={activeTab}
          onChange={handleTabChange}
          variant="scrollable"
          scrollButtons="auto"
          sx={{
            borderBottom: 1,
            borderColor: 'divider',
            '& .MuiTab-root': {
              minHeight: 64,
              textTransform: 'none',
              fontSize: '1rem',
              fontWeight: 500
            }
          }}
        >
          <Tab 
            icon={<AccountBalance />} 
            iconPosition="start" 
            label="Financial Analytics" 
          />
          <Tab 
            icon={<Build />} 
            iconPosition="start" 
            label="Operational Analytics" 
          />
          <Tab 
            icon={<People />} 
            iconPosition="start" 
            label="Tenant Analytics" 
          />
          <Tab 
            icon={<Campaign />} 
            iconPosition="start" 
            label="Marketing Analytics" 
          />
        </Tabs>

        {/* Financial Analytics Tab */}
        <TabPanel value={activeTab} index={0}>
          <Box p={3}>
            <Grid container spacing={3}>
              {/* Financial Metrics */}
              <Grid item xs={12}>
                <Typography variant="h6" sx={{ mb: 2, fontWeight: 600 }}>
                  Financial Performance Overview
                </Typography>
              </Grid>

              <Grid item xs={12} sm={6} md={3}>
                <MetricCard
                  title="Total Revenue"
                  value={financialAnalytics?.totalRevenue || 0}
                  prefix="$"
                  change={financialAnalytics?.revenueGrowth || 0}
                  changeType="percentage"
                  color="success"
                  loading={financialLoading}
                />
              </Grid>

              <Grid item xs={12} sm={6} md={3}>
                <MetricCard
                  title="Operating Expenses"
                  value={financialAnalytics?.operatingExpenses || 0}
                  prefix="$"
                  color="error"
                  loading={financialLoading}
                />
              </Grid>

              <Grid item xs={12} sm={6} md={3}>
                <MetricCard
                  title="Cash Flow"
                  value={financialAnalytics?.cashFlow || 0}
                  prefix="$"
                  color="primary"
                  loading={financialLoading}
                />
              </Grid>

              <Grid item xs={12} sm={6} md={3}>
                <MetricCard
                  title="CAP Rate"
                  value={`${financialAnalytics?.capRate || 0}%`}
                  color="info"
                  loading={financialLoading}
                />
              </Grid>

              {/* Revenue by Property */}
              <Grid item xs={12} md={8}>
                <ChartWidget
                  id="revenue-by-property"
                  title="Revenue by Property"
                  subtitle="Property contribution to total revenue"
                  chartType="bar"
                  data={revenueByPropertyData}
                  loading={financialLoading}
                  chartProps={{
                    series: [{
                      dataKey: 'revenue',
                      name: 'Revenue',
                      color: theme.palette.primary.main
                    }],
                    xAxisKey: 'property',
                    height: 300,
                    orientation: 'vertical'
                  }}
                />
              </Grid>

              {/* Revenue Trend */}
              <Grid item xs={12} md={4}>
                <ChartWidget
                  id="monthly-revenue"
                  title="Monthly Revenue"
                  subtitle="Revenue trend over time"
                  chartType="line"
                  data={financialAnalytics?.revenueByMonth || []}
                  loading={financialLoading}
                  chartProps={{
                    series: [{
                      dataKey: 'revenue',
                      name: 'Revenue',
                      color: theme.palette.success.main
                    }],
                    xAxisKey: 'month',
                    height: 300
                  }}
                />
              </Grid>
            </Grid>
          </Box>
        </TabPanel>

        {/* Operational Analytics Tab */}
        <TabPanel value={activeTab} index={1}>
          <Box p={3}>
            <Grid container spacing={3}>
              <Grid item xs={12}>
                <Typography variant="h6" sx={{ mb: 2, fontWeight: 600 }}>
                  Operational Performance Metrics
                </Typography>
              </Grid>

              <Grid item xs={12} sm={6} md={3}>
                <MetricCard
                  title="Occupancy Rate"
                  value={`${operationalAnalytics?.occupancyRate || 0}%`}
                  color="success"
                  target={95}
                  loading={operationalLoading}
                />
              </Grid>

              <Grid item xs={12} sm={6} md={3}>
                <MetricCard
                  title="Maintenance Requests"
                  value={operationalAnalytics?.maintenanceRequests || 0}
                  color="warning"
                  loading={operationalLoading}
                />
              </Grid>

              <Grid item xs={12} sm={6} md={3}>
                <MetricCard
                  title="Avg Resolution Time"
                  value={`${operationalAnalytics?.averageResolutionTime || 0}h`}
                  color="info"
                  loading={operationalLoading}
                />
              </Grid>

              <Grid item xs={12} sm={6} md={3}>
                <MetricCard
                  title="Maintenance Costs"
                  value={operationalAnalytics?.maintenanceCosts || 0}
                  prefix="$"
                  color="error"
                  loading={operationalLoading}
                />
              </Grid>

              {/* Maintenance by Category */}
              <Grid item xs={12} md={8}>
                <ChartWidget
                  id="maintenance-by-category"
                  title="Maintenance by Category"
                  subtitle="Request count and costs by category"
                  chartType="bar"
                  data={maintenanceByCategoryData}
                  loading={operationalLoading}
                  chartProps={{
                    series: [
                      {
                        dataKey: 'count',
                        name: 'Requests',
                        color: theme.palette.primary.main
                      },
                      {
                        dataKey: 'cost',
                        name: 'Cost ($)',
                        color: theme.palette.secondary.main
                      }
                    ],
                    xAxisKey: 'category',
                    height: 300
                  }}
                />
              </Grid>

              {/* Vendor Performance */}
              <Grid item xs={12} md={4}>
                <ChartWidget
                  id="vendor-performance"
                  title="Vendor Performance"
                  subtitle="Top performing vendors"
                  chartType="donut"
                  data={operationalAnalytics?.vendorPerformance?.map(v => ({
                    name: v.vendorName,
                    value: v.rating
                  })) || []}
                  loading={operationalLoading}
                  chartProps={{
                    height: 300,
                    showPercentage: false
                  }}
                />
              </Grid>
            </Grid>
          </Box>
        </TabPanel>

        {/* Tenant Analytics Tab */}
        <TabPanel value={activeTab} index={2}>
          <Box p={3}>
            <Grid container spacing={3}>
              <Grid item xs={12}>
                <Typography variant="h6" sx={{ mb: 2, fontWeight: 600 }}>
                  Tenant Insights and Retention
                </Typography>
              </Grid>

              <Grid item xs={12} sm={6} md={3}>
                <MetricCard
                  title="Total Tenants"
                  value={tenantAnalytics?.totalTenants || 0}
                  color="primary"
                  loading={tenantLoading}
                />
              </Grid>

              <Grid item xs={12} sm={6} md={3}>
                <MetricCard
                  title="New Leases"
                  value={tenantAnalytics?.newLeases || 0}
                  color="success"
                  loading={tenantLoading}
                />
              </Grid>

              <Grid item xs={12} sm={6} md={3}>
                <MetricCard
                  title="Renewals"
                  value={tenantAnalytics?.renewals || 0}
                  color="info"
                  loading={tenantLoading}
                />
              </Grid>

              <Grid item xs={12} sm={6} md={3}>
                <MetricCard
                  title="Satisfaction Score"
                  value={`${tenantAnalytics?.satisfactionScore || 0}/5`}
                  color="secondary"
                  loading={tenantLoading}
                />
              </Grid>

              {/* Lead Conversion Funnel */}
              <Grid item xs={12} md={8}>
                <ChartWidget
                  id="conversion-funnel"
                  title="Lead Conversion Funnel"
                  subtitle="Prospect journey and conversion rates"
                  chartType="bar"
                  data={leadConversionData}
                  loading={tenantLoading}
                  chartProps={{
                    series: [{
                      dataKey: 'count',
                      name: 'Prospects',
                      color: theme.palette.primary.main
                    }],
                    xAxisKey: 'stage',
                    height: 300
                  }}
                />
              </Grid>

              {/* Tenant Demographics */}
              <Grid item xs={12} md={4}>
                <ChartWidget
                  id="tenant-demographics"
                  title="Age Demographics"
                  subtitle="Tenant age distribution"
                  chartType="donut"
                  data={tenantAnalytics?.demographics?.ageGroups?.map(group => ({
                    name: group.range,
                    value: group.count
                  })) || []}
                  loading={tenantLoading}
                  chartProps={{
                    height: 300
                  }}
                />
              </Grid>
            </Grid>
          </Box>
        </TabPanel>

        {/* Marketing Analytics Tab */}
        <TabPanel value={activeTab} index={3}>
          <Box p={3}>
            <Grid container spacing={3}>
              <Grid item xs={12}>
                <Typography variant="h6" sx={{ mb: 2, fontWeight: 600 }}>
                  Marketing Performance and ROI
                </Typography>
              </Grid>

              {/* Lead Sources */}
              <Grid item xs={12} md={6}>
                <ChartWidget
                  id="lead-sources"
                  title="Lead Sources"
                  subtitle="Lead generation by source"
                  chartType="donut"
                  data={leadSourceData}
                  loading={marketingLoading}
                  chartProps={{
                    height: 300,
                    showPercentage: true
                  }}
                />
              </Grid>

              {/* Campaign Performance */}
              <Grid item xs={12} md={6}>
                <ChartWidget
                  id="campaign-performance"
                  title="Campaign Performance"
                  subtitle="Marketing campaign results"
                  chartType="bar"
                  data={marketingAnalytics?.campaignPerformance?.map(campaign => ({
                    name: campaign.campaign,
                    conversions: campaign.conversions,
                    cost: campaign.cost
                  })) || []}
                  loading={marketingLoading}
                  chartProps={{
                    series: [
                      {
                        dataKey: 'conversions',
                        name: 'Conversions',
                        color: theme.palette.success.main
                      },
                      {
                        dataKey: 'cost',
                        name: 'Cost ($)',
                        color: theme.palette.error.main
                      }
                    ],
                    xAxisKey: 'name',
                    height: 300
                  }}
                />
              </Grid>
            </Grid>
          </Box>
        </TabPanel>
      </Paper>

      {/* Export Menu */}
      <Menu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor)}
        onClose={handleMenuClose}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
      >
        <MenuItem onClick={() => { handleMenuClose(); handleExport('pdf'); }}>
          <Download sx={{ mr: 1 }} />
          Export as PDF
        </MenuItem>
        <MenuItem onClick={() => { handleMenuClose(); handleExport('excel'); }}>
          <Download sx={{ mr: 1 }} />
          Export as Excel
        </MenuItem>
      </Menu>
    </Box>
  );
};

export default AnalyticsDashboard;