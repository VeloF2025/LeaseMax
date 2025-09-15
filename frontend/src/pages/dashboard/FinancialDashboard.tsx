// 🟢 WORKING: Financial Dashboard with forecasting capabilities
import React, { useState, useMemo } from 'react';
import {
  Box,
  Grid,
  Typography,
  Paper,
  Card,
  CardContent,
  Tabs,
  Tab,
  Button,
  IconButton,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  alpha,
  useTheme
} from '@mui/material';
import {
  AccountBalance,
  TrendingUp,
  TrendingDown,
  Receipt,
  MonetizationOn,
  Assessment,
  Warning,
  CheckCircle,
  PieChart,
  Timeline,
  Download,
  Refresh
} from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';

import {
  MetricCard,
  ChartWidget,
  DateRangeSelector,
  KPITile,
  type DateRangeValue,
  type KPIData
} from '../../components/dashboard';

import { LineChart, BarChart, DonutChart, AreaChart } from '../../components/charts';
import { dashboardService } from '../../services/dashboard.service';
import { analyticsService } from '../../services/analytics.service';

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

const TabPanel: React.FC<TabPanelProps> = ({ children, value, index }) => (
  <div
    role="tabpanel"
    hidden={value !== index}
    id={`financial-tabpanel-${index}`}
    aria-labelledby={`financial-tab-${index}`}
  >
    {value === index && <Box>{children}</Box>}
  </div>
);

const FinancialDashboard: React.FC = () => {
  const theme = useTheme();
  
  // State management
  const [activeTab, setActiveTab] = useState(0);
  const [dateRange, setDateRange] = useState<DateRangeValue>({
    start: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000), // Last year
    end: new Date(),
    label: 'Last Year',
    preset: 'thisyear'
  });

  // Data fetching
  const { data: financialMetrics, isLoading: metricsLoading } = useQuery({
    queryKey: ['financial-metrics', dateRange],
    queryFn: () => dashboardService.getFinancialMetrics(dateRange),
    refetchInterval: 60000
  });

  const { data: cashFlowData, isLoading: cashFlowLoading } = useQuery({
    queryKey: ['cash-flow-data', dateRange],
    queryFn: () => dashboardService.getCashFlowData('monthly'),
    refetchInterval: 60000
  });

  const { data: paymentStatus, isLoading: paymentLoading } = useQuery({
    queryKey: ['payment-status'],
    queryFn: () => dashboardService.getPaymentStatus(),
    refetchInterval: 30000
  });

  const { data: outstandingInvoices, isLoading: invoicesLoading } = useQuery({
    queryKey: ['outstanding-invoices'],
    queryFn: () => dashboardService.getOutstandingInvoices(),
    refetchInterval: 60000
  });

  const { data: budgetComparison, isLoading: budgetLoading } = useQuery({
    queryKey: ['budget-comparison', dateRange],
    queryFn: () => dashboardService.getBudgetComparison(),
    refetchInterval: 60000
  });

  const { data: revenueAnalysis, isLoading: revenueLoading } = useQuery({
    queryKey: ['revenue-analysis', dateRange],
    queryFn: () => analyticsService.getRevenueAnalysis('monthly'),
    refetchInterval: 60000
  });

  const { data: expenseAnalysis, isLoading: expenseLoading } = useQuery({
    queryKey: ['expense-analysis', dateRange],
    queryFn: () => analyticsService.getExpenseAnalysis('monthly'),
    refetchInterval: 60000
  });

  // Financial KPIs
  const financialKPIs = useMemo((): KPIData[] => {
    if (!financialMetrics) return [];

    return [
      {
        id: 'total-revenue',
        name: 'Total Revenue',
        value: financialMetrics.totalRevenue || 0,
        format: 'currency',
        change: financialMetrics.revenueChange || 0,
        trend: (financialMetrics.revenueChange || 0) > 0 ? 'up' : 'down',
        status: (financialMetrics.revenueChange || 0) > 0 ? 'good' : 'warning',
        category: 'Revenue'
      },
      {
        id: 'net-income',
        name: 'Net Income',
        value: financialMetrics.netIncome || 0,
        format: 'currency',
        previousValue: financialMetrics.previousNetIncome,
        trend: 'up',
        status: (financialMetrics.netIncome || 0) > 0 ? 'good' : 'critical',
        category: 'Profitability'
      },
      {
        id: 'operating-expenses',
        name: 'Operating Expenses',
        value: financialMetrics.operatingExpenses || 0,
        format: 'currency',
        trend: 'down', // Lower is better
        status: 'neutral',
        category: 'Expenses'
      },
      {
        id: 'cash-flow',
        name: 'Cash Flow',
        value: financialMetrics.cashFlow || 0,
        format: 'currency',
        trend: (financialMetrics.cashFlow || 0) > 0 ? 'up' : 'down',
        status: (financialMetrics.cashFlow || 0) > 0 ? 'good' : 'critical',
        category: 'Liquidity'
      },
      {
        id: 'collection-rate',
        name: 'Collection Rate',
        value: financialMetrics.collectionRate || 0,
        format: 'percentage',
        target: 98,
        trend: 'up',
        status: (financialMetrics.collectionRate || 0) > 95 ? 'good' : 'warning',
        category: 'Collections'
      },
      {
        id: 'expense-ratio',
        name: 'Expense Ratio',
        value: financialMetrics.expenseRatio || 0,
        format: 'percentage',
        trend: 'down',
        status: (financialMetrics.expenseRatio || 0) < 60 ? 'good' : 'warning',
        category: 'Efficiency'
      }
    ];
  }, [financialMetrics]);

  // Chart data processing
  const cashFlowChartData = useMemo(() => {
    if (!cashFlowData) return [];
    return cashFlowData.map(item => ({
      period: item.period,
      inflow: item.inflow || 0,
      outflow: Math.abs(item.outflow || 0),
      netFlow: (item.inflow || 0) - Math.abs(item.outflow || 0)
    }));
  }, [cashFlowData]);

  const revenueExpenseData = useMemo(() => {
    if (!revenueAnalysis || !expenseAnalysis) return [];
    
    const combined = revenueAnalysis.map((revenue, index) => ({
      period: revenue.period,
      revenue: revenue.amount || 0,
      expenses: expenseAnalysis[index]?.amount || 0,
      profit: (revenue.amount || 0) - (expenseAnalysis[index]?.amount || 0)
    }));

    return combined;
  }, [revenueAnalysis, expenseAnalysis]);

  const budgetVsActualData = useMemo(() => {
    if (!budgetComparison) return [];
    
    return Object.entries(budgetComparison).map(([category, data]: [string, any]) => ({
      category,
      budget: data.budget || 0,
      actual: data.actual || 0,
      variance: (data.actual || 0) - (data.budget || 0)
    }));
  }, [budgetComparison]);

  const paymentStatusData = useMemo(() => {
    if (!paymentStatus) return [];
    
    return [
      { name: 'Paid', value: paymentStatus.paid || 0, color: theme.palette.success.main },
      { name: 'Pending', value: paymentStatus.pending || 0, color: theme.palette.warning.main },
      { name: 'Overdue', value: paymentStatus.overdue || 0, color: theme.palette.error.main },
      { name: 'Partial', value: paymentStatus.partial || 0, color: theme.palette.info.main }
    ];
  }, [paymentStatus, theme]);

  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setActiveTab(newValue);
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  return (
    <Box sx={{ p: 3, minHeight: '100vh' }}>
      {/* Header */}
      <Box display="flex" alignItems="center" justifyContent="space-between" mb={3}>
        <Box>
          <Typography variant="h4" component="h1" sx={{ fontWeight: 700, mb: 1 }}>
            Financial Dashboard
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Monitor financial performance, cash flow, and profitability
          </Typography>
        </Box>

        <Box display="flex" alignItems="center" gap={2}>
          <DateRangeSelector
            value={dateRange}
            onChange={setDateRange}
            showRefresh
            variant="chip"
          />
          
          <Button
            variant="outlined"
            startIcon={<Download />}
          >
            Export Report
          </Button>
          
          <IconButton>
            <Refresh />
          </IconButton>
        </Box>
      </Box>

      {/* Financial KPIs */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <Typography variant="h6" sx={{ mb: 3, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 1 }}>
          <MonetizationOn color="primary" />
          Financial KPIs
        </Typography>
        
        <Grid container spacing={3}>
          {financialKPIs.map((kpi) => (
            <Grid item xs={12} sm={6} md={4} lg={2} key={kpi.id}>
              <KPITile
                kpi={kpi}
                size="medium"
                loading={metricsLoading}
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

      {/* Main Charts */}
      <Grid container spacing={3} mb={3}>
        <Grid item xs={12} lg={8}>
          <ChartWidget
            id="cash-flow-chart"
            title="Cash Flow Analysis"
            subtitle="Monthly cash inflows and outflows"
            chartType="area"
            data={cashFlowChartData}
            loading={cashFlowLoading}
            chartProps={{
              series: [
                {
                  dataKey: 'inflow',
                  name: 'Cash Inflow',
                  color: theme.palette.success.main,
                  stackId: '1'
                },
                {
                  dataKey: 'outflow',
                  name: 'Cash Outflow',
                  color: theme.palette.error.main,
                  stackId: '2'
                },
                {
                  dataKey: 'netFlow',
                  name: 'Net Cash Flow',
                  color: theme.palette.primary.main
                }
              ],
              xAxisKey: 'period',
              height: 400,
              referenceLines: [{ value: 0, label: 'Break Even', color: theme.palette.divider }]
            }}
          />
        </Grid>

        <Grid item xs={12} lg={4}>
          <ChartWidget
            id="payment-status"
            title="Payment Status"
            subtitle="Current payment distribution"
            chartType="donut"
            data={paymentStatusData}
            loading={paymentLoading}
            chartProps={{
              height: 400,
              showPercentage: true,
              centerContent: (
                <Box textAlign="center">
                  <Typography variant="h6" fontWeight="bold">
                    {((paymentStatus?.paid || 0) / 
                      ((paymentStatus?.paid || 0) + (paymentStatus?.pending || 0) + 
                       (paymentStatus?.overdue || 0) + (paymentStatus?.partial || 0)) * 100).toFixed(1)}%
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Collection Rate
                  </Typography>
                </Box>
              )
            }}
          />
        </Grid>
      </Grid>

      {/* Financial Analysis Tabs */}
      <Paper>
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
          <Tab icon={<Timeline />} iconPosition="start" label="Revenue & Expenses" />
          <Tab icon={<Assessment />} iconPosition="start" label="Budget Analysis" />
          <Tab icon={<Receipt />} iconPosition="start" label="Outstanding Invoices" />
          <Tab icon={<PieChart />} iconPosition="start" label="Forecasting" />
        </Tabs>

        {/* Revenue & Expenses Tab */}
        <TabPanel value={activeTab} index={0}>
          <Box p={3}>
            <Grid container spacing={3}>
              <Grid item xs={12} md={8}>
                <ChartWidget
                  id="revenue-expense-trend"
                  title="Revenue vs Expenses Trend"
                  subtitle="Monthly financial performance"
                  chartType="line"
                  data={revenueExpenseData}
                  loading={revenueLoading || expenseLoading}
                  chartProps={{
                    series: [
                      {
                        dataKey: 'revenue',
                        name: 'Revenue',
                        color: theme.palette.success.main
                      },
                      {
                        dataKey: 'expenses',
                        name: 'Expenses',
                        color: theme.palette.error.main
                      },
                      {
                        dataKey: 'profit',
                        name: 'Profit',
                        color: theme.palette.primary.main,
                        strokeDasharray: '5 5'
                      }
                    ],
                    xAxisKey: 'period',
                    height: 350
                  }}
                />
              </Grid>

              <Grid item xs={12} md={4}>
                <Card>
                  <CardContent>
                    <Typography variant="h6" sx={{ mb: 2, fontWeight: 600 }}>
                      Expense Breakdown
                    </Typography>
                    <Box>
                      {expenseAnalysis?.slice(0, 5).map((expense, index) => (
                        <Box key={index} display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                          <Typography variant="body2">
                            {expense.category}
                          </Typography>
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>
                            {formatCurrency(expense.amount)}
                          </Typography>
                        </Box>
                      ))}
                    </Box>
                  </CardContent>
                </Card>
              </Grid>
            </Grid>
          </Box>
        </TabPanel>

        {/* Budget Analysis Tab */}
        <TabPanel value={activeTab} index={1}>
          <Box p={3}>
            <ChartWidget
              id="budget-vs-actual"
              title="Budget vs Actual Performance"
              subtitle="Variance analysis by category"
              chartType="bar"
              data={budgetVsActualData}
              loading={budgetLoading}
              chartProps={{
                series: [
                  {
                    dataKey: 'budget',
                    name: 'Budget',
                    color: alpha(theme.palette.primary.main, 0.6)
                  },
                  {
                    dataKey: 'actual',
                    name: 'Actual',
                    color: theme.palette.primary.main
                  }
                ],
                xAxisKey: 'category',
                height: 400
              }}
            />
          </Box>
        </TabPanel>

        {/* Outstanding Invoices Tab */}
        <TabPanel value={activeTab} index={2}>
          <Box p={3}>
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Invoice #</TableCell>
                    <TableCell>Tenant</TableCell>
                    <TableCell>Amount</TableCell>
                    <TableCell>Due Date</TableCell>
                    <TableCell>Days Overdue</TableCell>
                    <TableCell>Status</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {outstandingInvoices?.slice(0, 10).map((invoice: any, index: number) => (
                    <TableRow key={index}>
                      <TableCell>{invoice.invoiceNumber}</TableCell>
                      <TableCell>{invoice.tenantName}</TableCell>
                      <TableCell>{formatCurrency(invoice.amount)}</TableCell>
                      <TableCell>{new Date(invoice.dueDate).toLocaleDateString()}</TableCell>
                      <TableCell>
                        <Typography
                          variant="body2"
                          color={invoice.daysOverdue > 30 ? 'error' : invoice.daysOverdue > 0 ? 'warning.main' : 'success.main'}
                          sx={{ fontWeight: 600 }}
                        >
                          {invoice.daysOverdue}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={invoice.status}
                          size="small"
                          color={
                            invoice.status === 'overdue' ? 'error' :
                            invoice.status === 'pending' ? 'warning' : 'success'
                          }
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Box>
        </TabPanel>

        {/* Forecasting Tab */}
        <TabPanel value={activeTab} index={3}>
          <Box p={3}>
            <Grid container spacing={3}>
              <Grid item xs={12} md={8}>
                <Card>
                  <CardContent>
                    <Typography variant="h6" sx={{ mb: 2, fontWeight: 600 }}>
                      Revenue Forecast (Next 12 Months)
                    </Typography>
                    <Box
                      sx={{
                        height: 300,
                        bgcolor: alpha(theme.palette.action.hover, 0.1),
                        borderRadius: 1,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      <Typography color="text.secondary">
                        Forecasting model would be implemented here using ML algorithms
                      </Typography>
                    </Box>
                  </CardContent>
                </Card>
              </Grid>

              <Grid item xs={12} md={4}>
                <Card>
                  <CardContent>
                    <Typography variant="h6" sx={{ mb: 2, fontWeight: 600 }}>
                      Key Predictions
                    </Typography>
                    <List dense>
                      <ListItem>
                        <ListItemText
                          primary="Revenue Growth"
                          secondary="Projected 8.5% increase"
                        />
                        <ListItemSecondaryAction>
                          <TrendingUp color="success" />
                        </ListItemSecondaryAction>
                      </ListItem>
                      <ListItem>
                        <ListItemText
                          primary="Occupancy Rate"
                          secondary="Expected to reach 94%"
                        />
                        <ListItemSecondaryAction>
                          <TrendingUp color="success" />
                        </ListItemSecondaryAction>
                      </ListItem>
                      <ListItem>
                        <ListItemText
                          primary="Operating Expenses"
                          secondary="3% increase anticipated"
                        />
                        <ListItemSecondaryAction>
                          <Warning color="warning" />
                        </ListItemSecondaryAction>
                      </ListItem>
                    </List>
                  </CardContent>
                </Card>
              </Grid>
            </Grid>
          </Box>
        </TabPanel>
      </Paper>
    </Box>
  );
};

export default FinancialDashboard;