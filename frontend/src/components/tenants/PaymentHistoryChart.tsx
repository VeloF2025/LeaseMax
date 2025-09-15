// 🟢 WORKING: Payment history chart component for visualizing tenant payment data
import React from 'react';
import {
  Card,
  CardContent,
  CardHeader,
  Box,
  Typography,
  useTheme,
  Chip,
  Grid
} from '@mui/material';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import { format, parseISO } from 'date-fns';
import { PaymentHistory } from '../../types/tenant';

export interface PaymentHistoryChartProps {
  payments: PaymentHistory[];
  chartType?: 'line' | 'bar' | 'pie';
  showSummary?: boolean;
  period?: 'month' | 'year';
  height?: number;
}

const PaymentHistoryChart: React.FC<PaymentHistoryChartProps> = ({
  payments,
  chartType = 'line',
  showSummary = true,
  period = 'month',
  height = 300
}) => {
  const theme = useTheme();

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0
    }).format(amount);
  };

  const formatTooltipCurrency = (value: number) => {
    return formatCurrency(value);
  };

  const formatDate = (dateString: string) => {
    const date = parseISO(dateString);
    return period === 'month' 
      ? format(date, 'MMM dd') 
      : format(date, 'MMM yyyy');
  };

  // Process payment data for charts
  const processPaymentData = () => {
    const monthlyData = payments.reduce((acc, payment) => {
      const date = parseISO(payment.date);
      const key = period === 'month' 
        ? format(date, 'yyyy-MM') 
        : format(date, 'yyyy');
      
      if (!acc[key]) {
        acc[key] = {
          period: key,
          displayPeriod: period === 'month' 
            ? format(date, 'MMM yyyy') 
            : format(date, 'yyyy'),
          totalAmount: 0,
          paidAmount: 0,
          overdueAmount: 0,
          paymentCount: 0,
          onTimePayments: 0,
          latePayments: 0
        };
      }

      acc[key].totalAmount += payment.amount;
      acc[key].paymentCount += 1;

      if (payment.status === 'paid') {
        acc[key].paidAmount += payment.amount;
        // Assuming on-time if paid before or on due date
        if (payment.dueDate && new Date(payment.date) <= new Date(payment.dueDate)) {
          acc[key].onTimePayments += 1;
        } else {
          acc[key].latePayments += 1;
        }
      } else if (payment.status === 'overdue') {
        acc[key].overdueAmount += payment.amount;
        acc[key].latePayments += 1;
      }

      return acc;
    }, {} as Record<string, any>);

    return Object.values(monthlyData).sort((a: any, b: any) => 
      a.period.localeCompare(b.period)
    );
  };

  // Calculate summary statistics
  const calculateSummary = () => {
    const totalPaid = payments
      .filter(p => p.status === 'paid')
      .reduce((sum, p) => sum + p.amount, 0);
    
    const totalOverdue = payments
      .filter(p => p.status === 'overdue')
      .reduce((sum, p) => sum + p.amount, 0);
    
    const onTimePayments = payments.filter(p => 
      p.status === 'paid' && 
      p.dueDate && 
      new Date(p.date) <= new Date(p.dueDate)
    ).length;
    
    const totalPayments = payments.filter(p => p.status === 'paid').length;
    const onTimePercentage = totalPayments > 0 ? (onTimePayments / totalPayments) * 100 : 0;
    
    const averagePayment = totalPayments > 0 ? totalPaid / totalPayments : 0;

    return {
      totalPaid,
      totalOverdue,
      onTimePercentage,
      averagePayment,
      totalPayments
    };
  };

  const chartData = processPaymentData();
  const summary = calculateSummary();

  // Payment status distribution for pie chart
  const statusDistribution = [
    {
      name: 'Paid',
      value: payments.filter(p => p.status === 'paid').length,
      color: theme.palette.success.main
    },
    {
      name: 'Pending',
      value: payments.filter(p => p.status === 'pending').length,
      color: theme.palette.warning.main
    },
    {
      name: 'Overdue',
      value: payments.filter(p => p.status === 'overdue').length,
      color: theme.palette.error.main
    },
    {
      name: 'Failed',
      value: payments.filter(p => p.status === 'failed').length,
      color: theme.palette.grey[500]
    }
  ];

  const renderChart = () => {
    switch (chartType) {
      case 'line':
        return (
          <ResponsiveContainer width="100%" height={height}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis 
                dataKey="displayPeriod" 
                tick={{ fontSize: 12 }}
              />
              <YAxis 
                tickFormatter={formatCurrency}
                tick={{ fontSize: 12 }}
              />
              <Tooltip 
                formatter={(value: number) => [formatTooltipCurrency(value), 'Amount']}
                labelStyle={{ color: theme.palette.text.primary }}
              />
              <Legend />
              <Line 
                type="monotone" 
                dataKey="paidAmount" 
                stroke={theme.palette.success.main} 
                strokeWidth={3}
                name="Paid"
                dot={{ fill: theme.palette.success.main, strokeWidth: 2, r: 4 }}
              />
              <Line 
                type="monotone" 
                dataKey="overdueAmount" 
                stroke={theme.palette.error.main}
                strokeWidth={3}
                name="Overdue"
                dot={{ fill: theme.palette.error.main, strokeWidth: 2, r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        );

      case 'bar':
        return (
          <ResponsiveContainer width="100%" height={height}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis 
                dataKey="displayPeriod" 
                tick={{ fontSize: 12 }}
              />
              <YAxis 
                tickFormatter={formatCurrency}
                tick={{ fontSize: 12 }}
              />
              <Tooltip 
                formatter={(value: number) => [formatTooltipCurrency(value), 'Amount']}
                labelStyle={{ color: theme.palette.text.primary }}
              />
              <Legend />
              <Bar 
                dataKey="paidAmount" 
                fill={theme.palette.success.main} 
                name="Paid"
                radius={[2, 2, 0, 0]}
              />
              <Bar 
                dataKey="overdueAmount" 
                fill={theme.palette.error.main}
                name="Overdue"
                radius={[2, 2, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        );

      case 'pie':
        return (
          <ResponsiveContainer width="100%" height={height}>
            <PieChart>
              <Pie
                data={statusDistribution}
                cx="50%"
                cy="50%"
                outerRadius={80}
                fill="#8884d8"
                dataKey="value"
                label={({ name, value, percent }) => 
                  `${name}: ${value} (${(percent * 100).toFixed(1)}%)`
                }
              >
                {statusDistribution.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        );

      default:
        return null;
    }
  };

  return (
    <Card>
      <CardHeader 
        title="Payment History"
        titleTypographyProps={{ variant: 'h6' }}
        action={
          <Chip 
            label={`${payments.length} payments`} 
            size="small" 
            variant="outlined"
          />
        }
      />
      <CardContent>
        {/* Summary Statistics */}
        {showSummary && (
          <Grid container spacing={2} sx={{ mb: 3 }}>
            <Grid item xs={6} sm={3}>
              <Box textAlign="center">
                <Typography variant="h6" color="success.main">
                  {formatCurrency(summary.totalPaid)}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Total Paid
                </Typography>
              </Box>
            </Grid>
            <Grid item xs={6} sm={3}>
              <Box textAlign="center">
                <Typography variant="h6" color="error.main">
                  {formatCurrency(summary.totalOverdue)}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Total Overdue
                </Typography>
              </Box>
            </Grid>
            <Grid item xs={6} sm={3}>
              <Box textAlign="center">
                <Typography variant="h6" color="primary.main">
                  {summary.onTimePercentage.toFixed(1)}%
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  On-Time Rate
                </Typography>
              </Box>
            </Grid>
            <Grid item xs={6} sm={3}>
              <Box textAlign="center">
                <Typography variant="h6">
                  {formatCurrency(summary.averagePayment)}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Avg Payment
                </Typography>
              </Box>
            </Grid>
          </Grid>
        )}

        {/* Chart */}
        <Box sx={{ width: '100%' }}>
          {chartData.length > 0 ? (
            renderChart()
          ) : (
            <Box 
              display="flex" 
              justifyContent="center" 
              alignItems="center" 
              height={height}
            >
              <Typography color="text.secondary">
                No payment data available
              </Typography>
            </Box>
          )}
        </Box>
      </CardContent>
    </Card>
  );
};

export default PaymentHistoryChart;