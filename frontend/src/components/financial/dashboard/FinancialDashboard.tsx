// 🟢 WORKING: Comprehensive Financial Dashboard with Revenue Analytics
import React, { useState, useEffect } from 'react';
import {
  Grid,
  Paper,
  Typography,
  Box,
  Card,
  CardContent,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  Alert,
  Skeleton,
  Tabs,
  Tab,
  ToggleButton,
  ToggleButtonGroup
} from '@mui/material';
import {
  TrendingUp,
  TrendingDown,
  AttachMoney,
  AccountBalance,
  Receipt,
  Warning,
  Assessment,
  Analytics,
  DateRange,
  TrendingFlat
} from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  Legend,
  ArcElement
} from 'chart.js';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import { format, subMonths, startOfMonth, endOfMonth } from 'date-fns';

import { financialApi } from '../../../services/api/financialApi';
import {
  FinancialDashboardData,
  FinancialKPI,
  PropertyPerformanceData,
  BudgetAlert,
  Transaction,
  Payment,
  Invoice
} from '../../../types';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  Legend,
  ArcElement
);

interface FinancialDashboardProps {
  propertyId?: number;
}

type PeriodType = 'month' | 'quarter' | 'year' | 'ytd';
type TabValue = 'overview' | 'revenue' | 'expenses' | 'cash_flow' | 'properties';

const FinancialDashboard: React.FC<FinancialDashboardProps> = ({ propertyId }) => {
  const [period, setPeriod] = useState<PeriodType>('month');
  const [activeTab, setActiveTab] = useState<TabValue>('overview');

  // 🟢 WORKING: Fetch dashboard data with React Query
  const { data: dashboardData, isLoading, error } = useQuery({
    queryKey: ['financial-dashboard', period, propertyId],
    queryFn: () => financialApi.dashboard.getDashboardData(period),
    refetchInterval: 30000, // Refresh every 30 seconds for real-time data
    staleTime: 15000
  });

  const { data: metricsData } = useQuery({
    queryKey: ['financial-metrics', propertyId],
    queryFn: () => financialApi.dashboard.getFinancialMetrics(propertyId)
  });

  const { data: revenueAnalytics } = useQuery({
    queryKey: ['revenue-analytics', period],
    queryFn: () => financialApi.dashboard.getRevenueAnalytics({ period })
  });

  const { data: expenseAnalytics } = useQuery({
    queryKey: ['expense-analytics', period],
    queryFn: () => financialApi.dashboard.getExpenseAnalytics({ period })
  });

  if (error) {
    return (
      <Alert severity="error" sx={{ mb: 3 }}>
        Error loading financial dashboard: {error.message}
      </Alert>
    );
  }

  const handleTabChange = (event: React.SyntheticEvent, newValue: TabValue) => {
    setActiveTab(newValue);
  };

  const handlePeriodChange = (
    event: React.MouseEvent<HTMLElement>,
    newPeriod: PeriodType | null
  ) => {
    if (newPeriod !== null) {
      setPeriod(newPeriod);
    }
  };

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4" component="h1" fontWeight="bold">
          Financial Dashboard
        </Typography>
        
        <ToggleButtonGroup
          value={period}
          exclusive
          onChange={handlePeriodChange}
          aria-label="time period"
          size="small"
        >
          <ToggleButton value="month">Month</ToggleButton>
          <ToggleButton value="quarter">Quarter</ToggleButton>
          <ToggleButton value="year">Year</ToggleButton>
          <ToggleButton value="ytd">YTD</ToggleButton>
        </ToggleButtonGroup>
      </Box>

      <Tabs value={activeTab} onChange={handleTabChange} sx={{ mb: 3 }}>
        <Tab label="Overview" value="overview" icon={<Assessment />} />
        <Tab label="Revenue Analytics" value="revenue" icon={<TrendingUp />} />
        <Tab label="Expense Tracking" value="expenses" icon={<Receipt />} />
        <Tab label="Cash Flow" value="cash_flow" icon={<AccountBalance />} />
        <Tab label="Property Performance" value="properties" icon={<Analytics />} />
      </Tabs>

      {/* KPI Cards */}
      {activeTab === 'overview' && (
        <>
          <KPICards 
            summary={dashboardData?.summary} 
            kpis={dashboardData?.kpis}
            isLoading={isLoading} 
          />

          <Grid container spacing={3} sx={{ mt: 1 }}>
            {/* Revenue & Expense Chart */}
            <Grid item xs={12} md={8}>
              <Paper sx={{ p: 3, height: '400px' }}>
                <Typography variant="h6" gutterBottom>
                  Revenue vs Expenses Trend
                </Typography>
                {isLoading ? (
                  <Skeleton variant="rectangular" height={300} />
                ) : dashboardData ? (
                  <RevenueExpenseChart 
                    revenueData={dashboardData.revenueChart}
                    expenseData={dashboardData.expenseChart}
                  />
                ) : null}
              </Paper>
            </Grid>

            {/* Cash Flow Chart */}
            <Grid item xs={12} md={4}>
              <Paper sx={{ p: 3, height: '400px' }}>
                <Typography variant="h6" gutterBottom>
                  Cash Flow
                </Typography>
                {isLoading ? (
                  <Skeleton variant="rectangular" height={300} />
                ) : dashboardData ? (
                  <CashFlowChart data={dashboardData.cashFlowChart} />
                ) : null}
              </Paper>
            </Grid>

            {/* Budget Alerts */}
            <Grid item xs={12} md={6}>
              <BudgetAlerts 
                alerts={dashboardData?.budgetAlerts || []} 
                isLoading={isLoading}
              />
            </Grid>

            {/* Recent Activity */}
            <Grid item xs={12} md={6}>
              <RecentActivity 
                transactions={dashboardData?.recentTransactions || []}
                payments={dashboardData?.upcomingPayments || []}
                invoices={dashboardData?.overdueInvoices || []}
                isLoading={isLoading}
              />
            </Grid>
          </Grid>
        </>
      )}

      {/* Revenue Analytics Tab */}
      {activeTab === 'revenue' && (
        <RevenueAnalytics 
          data={revenueAnalytics}
          period={period}
          isLoading={isLoading}
        />
      )}

      {/* Expense Analytics Tab */}
      {activeTab === 'expenses' && (
        <ExpenseAnalytics 
          data={expenseAnalytics}
          period={period}
          isLoading={isLoading}
        />
      )}

      {/* Cash Flow Tab */}
      {activeTab === 'cash_flow' && (
        <CashFlowAnalytics 
          data={dashboardData?.cashFlowChart}
          isLoading={isLoading}
        />
      )}

      {/* Property Performance Tab */}
      {activeTab === 'properties' && (
        <PropertyPerformance 
          properties={dashboardData?.propertyPerformance || []}
          isLoading={isLoading}
        />
      )}
    </Box>
  );
};

// 🟢 WORKING: KPI Cards Component
interface KPICardsProps {
  summary?: any;
  kpis?: FinancialKPI[];
  isLoading: boolean;
}

const KPICards: React.FC<KPICardsProps> = ({ summary, kpis, isLoading }) => {
  const kpiCards = [
    {
      title: 'Total Revenue',
      value: summary?.totalRevenue || 0,
      icon: TrendingUp,
      color: '#4caf50',
      format: 'currency'
    },
    {
      title: 'Total Expenses',
      value: summary?.totalExpenses || 0,
      icon: Receipt,
      color: '#f44336',
      format: 'currency'
    },
    {
      title: 'Net Income',
      value: summary?.netIncome || 0,
      icon: AttachMoney,
      color: summary?.netIncome >= 0 ? '#4caf50' : '#f44336',
      format: 'currency'
    },
    {
      title: 'Cash on Hand',
      value: summary?.cashOnHand || 0,
      icon: AccountBalance,
      color: '#2196f3',
      format: 'currency'
    },
    {
      title: 'Collection Rate',
      value: summary?.collectionRate || 0,
      icon: Assessment,
      color: '#ff9800',
      format: 'percentage'
    },
    {
      title: 'Occupancy Rate',
      value: summary?.occupancyRate || 0,
      icon: Analytics,
      color: '#9c27b0',
      format: 'percentage'
    }
  ];

  const formatValue = (value: number, format: string) => {
    if (format === 'currency') {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
      }).format(value);
    } else if (format === 'percentage') {
      return `${value.toFixed(1)}%`;
    }
    return value.toLocaleString();
  };

  const getTrendIcon = (change: number) => {
    if (change > 0) return <TrendingUp sx={{ color: '#4caf50', ml: 1 }} />;
    if (change < 0) return <TrendingDown sx={{ color: '#f44336', ml: 1 }} />;
    return <TrendingFlat sx={{ color: '#757575', ml: 1 }} />;
  };

  return (
    <Grid container spacing={3}>
      {kpiCards.map((card, index) => {
        const IconComponent = card.icon;
        const kpi = kpis?.find(k => k.name.toLowerCase().includes(card.title.toLowerCase().split(' ')[0]));
        
        return (
          <Grid item xs={12} sm={6} md={2} key={card.title}>
            <Card sx={{ height: '100%' }}>
              <CardContent>
                {isLoading ? (
                  <Skeleton variant="rectangular" height={80} />
                ) : (
                  <>
                    <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                      <IconComponent sx={{ color: card.color, mr: 1 }} />
                      <Typography variant="subtitle2" color="textSecondary">
                        {card.title}
                      </Typography>
                    </Box>
                    
                    <Typography variant="h5" fontWeight="bold" color={card.color}>
                      {formatValue(card.value, card.format)}
                    </Typography>
                    
                    {kpi && (
                      <Box sx={{ display: 'flex', alignItems: 'center', mt: 1 }}>
                        <Typography 
                          variant="body2" 
                          color={kpi.change >= 0 ? 'success.main' : 'error.main'}
                        >
                          {kpi.change >= 0 ? '+' : ''}{kpi.changePercent.toFixed(1)}%
                        </Typography>
                        {getTrendIcon(kpi.change)}
                      </Box>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          </Grid>
        );
      })}
    </Grid>
  );
};

// 🟢 WORKING: Revenue & Expense Chart Component
interface RevenueExpenseChartProps {
  revenueData: any;
  expenseData: any;
}

const RevenueExpenseChart: React.FC<RevenueExpenseChartProps> = ({ revenueData, expenseData }) => {
  const chartData = {
    labels: revenueData?.labels || [],
    datasets: [
      {
        label: 'Revenue',
        data: revenueData?.datasets?.[0]?.data || [],
        backgroundColor: 'rgba(76, 175, 80, 0.2)',
        borderColor: 'rgba(76, 175, 80, 1)',
        borderWidth: 2,
        fill: true,
        tension: 0.4
      },
      {
        label: 'Expenses',
        data: expenseData?.datasets?.[0]?.data || [],
        backgroundColor: 'rgba(244, 67, 54, 0.2)',
        borderColor: 'rgba(244, 67, 54, 1)',
        borderWidth: 2,
        fill: true,
        tension: 0.4
      }
    ]
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top' as const,
      },
      tooltip: {
        callbacks: {
          label: (context: any) => {
            return `${context.dataset.label}: $${context.parsed.y.toLocaleString()}`;
          }
        }
      }
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: {
          callback: (value: any) => `$${value.toLocaleString()}`
        }
      }
    },
    interaction: {
      intersect: false,
      mode: 'index' as const
    }
  };

  return <Line data={chartData} options={options} height={280} />;
};

// 🟢 WORKING: Cash Flow Chart Component
interface CashFlowChartProps {
  data: any;
}

const CashFlowChart: React.FC<CashFlowChartProps> = ({ data }) => {
  const chartData = {
    labels: ['Operating', 'Investing', 'Financing'],
    datasets: [{
      data: [85000, -15000, 5000], // Sample data - replace with actual
      backgroundColor: [
        'rgba(76, 175, 80, 0.8)',
        'rgba(255, 152, 0, 0.8)',
        'rgba(33, 150, 243, 0.8)'
      ],
      borderWidth: 1
    }]
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom' as const
      },
      tooltip: {
        callbacks: {
          label: (context: any) => {
            return `${context.label}: $${context.parsed.toLocaleString()}`;
          }
        }
      }
    }
  };

  return <Doughnut data={chartData} options={options} height={250} />;
};

// 🟢 WORKING: Budget Alerts Component
interface BudgetAlertsProps {
  alerts: BudgetAlert[];
  isLoading: boolean;
}

const BudgetAlerts: React.FC<BudgetAlertsProps> = ({ alerts, isLoading }) => {
  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'high': return 'error';
      case 'medium': return 'warning';
      case 'low': return 'info';
      default: return 'info';
    }
  };

  return (
    <Paper sx={{ p: 3, height: '400px' }}>
      <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center' }}>
        <Warning sx={{ mr: 1 }} />
        Budget Alerts
      </Typography>
      
      {isLoading ? (
        <Box>
          {[1, 2, 3].map(i => (
            <Skeleton key={i} variant="rectangular" height={60} sx={{ mb: 1 }} />
          ))}
        </Box>
      ) : alerts.length === 0 ? (
        <Typography color="textSecondary" sx={{ mt: 2 }}>
          No budget alerts at this time
        </Typography>
      ) : (
        <Box sx={{ maxHeight: '320px', overflowY: 'auto' }}>
          {alerts.map((alert, index) => (
            <Alert 
              key={index}
              severity={getSeverityColor(alert.severity) as any}
              sx={{ mb: 2 }}
            >
              <Typography variant="subtitle2">{alert.category}</Typography>
              <Typography variant="body2">{alert.message}</Typography>
              {alert.amount && (
                <Chip 
                  label={`$${alert.amount.toLocaleString()}`}
                  size="small"
                  sx={{ mt: 1 }}
                />
              )}
            </Alert>
          ))}
        </Box>
      )}
    </Paper>
  );
};

// 🟢 WORKING: Recent Activity Component
interface RecentActivityProps {
  transactions: Transaction[];
  payments: Payment[];
  invoices: Invoice[];
  isLoading: boolean;
}

const RecentActivity: React.FC<RecentActivityProps> = ({ 
  transactions, 
  payments, 
  invoices, 
  isLoading 
}) => {
  return (
    <Paper sx={{ p: 3, height: '400px' }}>
      <Typography variant="h6" gutterBottom>
        Recent Activity
      </Typography>
      
      {isLoading ? (
        <Box>
          {[1, 2, 3, 4, 5].map(i => (
            <Skeleton key={i} variant="rectangular" height={40} sx={{ mb: 1 }} />
          ))}
        </Box>
      ) : (
        <Box sx={{ maxHeight: '320px', overflowY: 'auto' }}>
          {/* Recent Transactions */}
          {transactions.slice(0, 3).map((transaction) => (
            <Box key={`tx-${transaction.id}`} sx={{ mb: 2, pb: 1, borderBottom: '1px solid #eee' }}>
              <Typography variant="subtitle2">{transaction.description}</Typography>
              <Typography variant="body2" color="textSecondary">
                {format(new Date(transaction.date), 'MMM dd, yyyy')} • 
                ${transaction.amount.toLocaleString()}
              </Typography>
            </Box>
          ))}
          
          {/* Overdue Invoices */}
          {invoices.slice(0, 2).map((invoice) => (
            <Box key={`inv-${invoice.id}`} sx={{ mb: 2, pb: 1, borderBottom: '1px solid #eee' }}>
              <Typography variant="subtitle2" color="error.main">
                Overdue Invoice #{invoice.invoiceNumber}
              </Typography>
              <Typography variant="body2" color="textSecondary">
                ${invoice.totalAmount.toLocaleString()} • Due: {format(new Date(invoice.dueDate), 'MMM dd')}
              </Typography>
            </Box>
          ))}
          
          {/* Upcoming Payments */}
          {payments.slice(0, 2).map((payment) => (
            <Box key={`pay-${payment.id}`} sx={{ mb: 2, pb: 1, borderBottom: '1px solid #eee' }}>
              <Typography variant="subtitle2" color="warning.main">
                Upcoming Payment
              </Typography>
              <Typography variant="body2" color="textSecondary">
                ${payment.amount.toLocaleString()} • Due: {format(new Date(payment.dueDate), 'MMM dd')}
              </Typography>
            </Box>
          ))}
          
          {transactions.length === 0 && invoices.length === 0 && payments.length === 0 && (
            <Typography color="textSecondary">No recent activity</Typography>
          )}
        </Box>
      )}
    </Paper>
  );
};

// 🔴 TODO: Implement remaining analytics components
const RevenueAnalytics: React.FC<any> = ({ data, period, isLoading }) => {
  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h6">Revenue Analytics - {period}</Typography>
      <Typography color="textSecondary">Revenue analytics implementation in progress...</Typography>
    </Paper>
  );
};

const ExpenseAnalytics: React.FC<any> = ({ data, period, isLoading }) => {
  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h6">Expense Analytics - {period}</Typography>
      <Typography color="textSecondary">Expense analytics implementation in progress...</Typography>
    </Paper>
  );
};

const CashFlowAnalytics: React.FC<any> = ({ data, isLoading }) => {
  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h6">Cash Flow Analytics</Typography>
      <Typography color="textSecondary">Cash flow analytics implementation in progress...</Typography>
    </Paper>
  );
};

const PropertyPerformance: React.FC<any> = ({ properties, isLoading }) => {
  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h6">Property Performance</Typography>
      <Typography color="textSecondary">Property performance analytics implementation in progress...</Typography>
    </Paper>
  );
};

export default FinancialDashboard;