// 🟢 WORKING: Financial Dashboard with KPIs, charts, and recent transactions
import React, { useState, useEffect } from 'react';
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Button,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  IconButton,
  Menu,
  ListItemIcon,
  ListItemText
} from '@mui/material';
import {
  TrendingUp as TrendingUpIcon,
  TrendingDown as TrendingDownIcon,
  AccountBalance as RevenueIcon,
  Receipt as OutstandingIcon,
  Assessment as CollectionIcon,
  AccountBalanceWallet as NetIncomeIcon,
  DateRange as DateRangeIcon,
  FilterList as FilterIcon,
  Download as DownloadIcon,
  Refresh as RefreshIcon
} from '@mui/icons-material';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar, Legend } from 'recharts';
import { useQuery } from '@tanstack/react-query';
import { financialReportsService } from '@/services/financial-reports.service';
import TransactionCard from '@/components/financial/TransactionCard';
import AccountBalanceCard from '@/components/financial/AccountBalanceCard';
import ExpenseChart from '@/components/financial/ExpenseChart';
import { formatCurrency, formatPercentage, formatDate } from '@/utils/format';
import { FinancialDashboardData, ReportDateRange } from '@/types/financial.types';

const FinancialDashboard: React.FC = () => {
  const [dateRange, setDateRange] = useState<ReportDateRange>({
    start_date: new Date(new Date().getFullYear(), 0, 1).toISOString().split('T')[0], // Start of current year
    end_date: new Date().toISOString().split('T')[0], // Today
    period_type: 'monthly'
  });
  const [selectedProperties, setSelectedProperties] = useState<string[]>([]);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);

  // Fetch dashboard data
  const { data: dashboardData, isLoading, refetch } = useQuery({
    queryKey: ['financial-dashboard', dateRange, selectedProperties],
    queryFn: () => financialReportsService.getDashboardData(dateRange, selectedProperties),
  });

  const handleDateRangeChange = (newDateRange: Partial<ReportDateRange>) => {
    setDateRange(prev => ({ ...prev, ...newDateRange }));
  };

  const handleRefresh = () => {
    refetch();
  };

  const handleExport = () => {
    // TODO: Implement export functionality
    console.log('Export dashboard data');
  };

  // KPI Cards Data
  const kpiCards = dashboardData ? [
    {
      title: 'Total Revenue',
      value: formatCurrency(dashboardData.kpis.total_revenue),
      icon: RevenueIcon,
      color: '#4caf50',
      bgColor: '#e8f5e8',
      trend: {
        value: 12.5,
        positive: true
      }
    },
    {
      title: 'Outstanding Balances',
      value: formatCurrency(dashboardData.kpis.outstanding_balance),
      icon: OutstandingIcon,
      color: '#ff9800',
      bgColor: '#fff3e0',
      trend: {
        value: -8.2,
        positive: false
      }
    },
    {
      title: 'Collection Rate',
      value: formatPercentage(dashboardData.kpis.collection_rate),
      icon: CollectionIcon,
      color: '#2196f3',
      bgColor: '#e3f2fd',
      trend: {
        value: 2.1,
        positive: true
      }
    },
    {
      title: 'Net Income',
      value: formatCurrency(dashboardData.kpis.total_revenue - dashboardData.kpis.total_expenses),
      icon: NetIncomeIcon,
      color: '#9c27b0',
      bgColor: '#f3e5f5',
      trend: {
        value: 15.3,
        positive: true
      }
    }
  ] : [];

  if (isLoading) {
    return (
      <Box p={3}>
        <Typography>Loading financial dashboard...</Typography>
      </Box>
    );
  }

  return (
    <Box p={3}>
      {/* Header */}
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" fontWeight="bold">
          Financial Dashboard
        </Typography>
        
        <Box display="flex" gap={2}>
          <FormControl size="small" sx={{ minWidth: 120 }}>
            <InputLabel>Period</InputLabel>
            <Select
              value={dateRange.period_type}
              label="Period"
              onChange={(e) => handleDateRangeChange({ period_type: e.target.value as any })}
            >
              <MenuItem value="monthly">Monthly</MenuItem>
              <MenuItem value="quarterly">Quarterly</MenuItem>
              <MenuItem value="annually">Annually</MenuItem>
            </Select>
          </FormControl>

          <Button
            startIcon={<RefreshIcon />}
            onClick={handleRefresh}
            variant="outlined"
          >
            Refresh
          </Button>

          <Button
            startIcon={<DownloadIcon />}
            onClick={handleExport}
            variant="contained"
          >
            Export
          </Button>
        </Box>
      </Box>

      {/* KPI Cards */}
      <Grid container spacing={3} mb={4}>
        {kpiCards.map((kpi, index) => (
          <Grid item xs={12} sm={6} md={3} key={index}>
            <Card>
              <CardContent>
                <Box display="flex" alignItems="center" justifyContent="space-between">
                  <Box>
                    <Typography variant="body2" color="text.secondary" gutterBottom>
                      {kpi.title}
                    </Typography>
                    <Typography variant="h5" fontWeight="bold" gutterBottom>
                      {kpi.value}
                    </Typography>
                    <Box display="flex" alignItems="center">
                      {kpi.trend.positive ? (
                        <TrendingUpIcon fontSize="small" color="success" />
                      ) : (
                        <TrendingDownIcon fontSize="small" color="error" />
                      )}
                      <Typography
                        variant="body2"
                        color={kpi.trend.positive ? 'success.main' : 'error.main'}
                        ml={0.5}
                      >
                        {kpi.trend.positive ? '+' : ''}{kpi.trend.value}%
                      </Typography>
                    </Box>
                  </Box>
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: 56,
                      height: 56,
                      borderRadius: 2,
                      backgroundColor: kpi.bgColor,
                      color: kpi.color,
                    }}
                  >
                    <kpi.icon fontSize="large" />
                  </Box>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Grid container spacing={3}>
        {/* Revenue Trend Chart */}
        <Grid item xs={12} lg={8}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Revenue Trend
              </Typography>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={dashboardData?.revenue_trend || []}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="period" />
                  <YAxis tickFormatter={(value) => formatCurrency(value, { minimumFractionDigits: 0 })} />
                  <Tooltip
                    formatter={(value: number) => [formatCurrency(value), 'Revenue']}
                    labelFormatter={(label) => `Period: ${label}`}
                  />
                  <Line
                    type="monotone"
                    dataKey="total"
                    stroke="#4caf50"
                    strokeWidth={2}
                    dot={{ r: 4 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="rent"
                    stroke="#2196f3"
                    strokeWidth={2}
                    dot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>

        {/* Expense Breakdown */}
        <Grid item xs={12} lg={4}>
          <Card>
            <CardContent>
              <ExpenseChart
                data={dashboardData?.expense_breakdown || []}
                title="Expense Breakdown"
                height={300}
                showLegend={false}
              />
            </CardContent>
          </Card>
        </Grid>

        {/* Cash Flow Chart */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Cash Flow
              </Typography>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={dashboardData?.cash_flow || []}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="period" />
                  <YAxis tickFormatter={(value) => formatCurrency(value, { minimumFractionDigits: 0 })} />
                  <Tooltip
                    formatter={(value: number, name: string) => [formatCurrency(value), name]}
                  />
                  <Legend />
                  <Bar dataKey="income" fill="#4caf50" name="Income" />
                  <Bar dataKey="expenses" fill="#f44336" name="Expenses" />
                  <Bar dataKey="net_cash_flow" fill="#2196f3" name="Net Cash Flow" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>

        {/* Accounts Receivable Aging */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Accounts Receivable Aging
              </Typography>
              <Box>
                {dashboardData?.ar_aging && (
                  <Grid container spacing={2}>
                    <Grid item xs={6}>
                      <Box textAlign="center" p={2}>
                        <Typography variant="h6" color="success.main">
                          {formatCurrency(dashboardData.ar_aging.current)}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Current
                        </Typography>
                      </Box>
                    </Grid>
                    <Grid item xs={6}>
                      <Box textAlign="center" p={2}>
                        <Typography variant="h6" color="warning.main">
                          {formatCurrency(dashboardData.ar_aging.days_30)}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          1-30 Days
                        </Typography>
                      </Box>
                    </Grid>
                    <Grid item xs={6}>
                      <Box textAlign="center" p={2}>
                        <Typography variant="h6" color="error.main">
                          {formatCurrency(dashboardData.ar_aging.days_60)}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          31-60 Days
                        </Typography>
                      </Box>
                    </Grid>
                    <Grid item xs={6}>
                      <Box textAlign="center" p={2}>
                        <Typography variant="h6" color="error.dark">
                          {formatCurrency(dashboardData.ar_aging.over_90)}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Over 90 Days
                        </Typography>
                      </Box>
                    </Grid>
                  </Grid>
                )}
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* Recent Transactions */}
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                <Typography variant="h6">
                  Recent Transactions
                </Typography>
                <Button size="small" color="primary">
                  View All
                </Button>
              </Box>
              
              <TableContainer>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>Date</TableCell>
                      <TableCell>Description</TableCell>
                      <TableCell>Category</TableCell>
                      <TableCell>Account</TableCell>
                      <TableCell align="right">Amount</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {dashboardData?.recent_transactions?.slice(0, 5).map((transaction) => (
                      <TableRow key={transaction.id} hover>
                        <TableCell>
                          {formatDate(transaction.transaction_date)}
                        </TableCell>
                        <TableCell>
                          <Box>
                            <Typography variant="body2" fontWeight="medium">
                              {transaction.description}
                            </Typography>
                            {transaction.reference_number && (
                              <Typography variant="caption" color="text.secondary">
                                Ref: {transaction.reference_number}
                              </Typography>
                            )}
                          </Box>
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={transaction.category}
                            size="small"
                            variant="outlined"
                          />
                        </TableCell>
                        <TableCell>{transaction.account_name}</TableCell>
                        <TableCell align="right">
                          <Typography
                            variant="body2"
                            fontWeight="medium"
                            color={transaction.type === 'expense' ? 'error.main' : 'success.main'}
                          >
                            {transaction.type === 'expense' ? '-' : '+'}
                            {formatCurrency(transaction.amount)}
                          </Typography>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};

export default FinancialDashboard;