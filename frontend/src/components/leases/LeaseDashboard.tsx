// 🟢 WORKING: Comprehensive Lease Dashboard with KPIs and metrics

import React, { useState, useMemo } from 'react';
import {
  Box,
  Card,
  CardContent,
  CardHeader,
  Grid,
  Typography,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Alert,
  CircularProgress,
  Chip,
  IconButton,
  Avatar,
  List,
  ListItem,
  ListItemText,
  ListItemAvatar,
  Divider,
  useTheme,
  alpha
} from '@mui/material';
import {
  TrendingUp,
  TrendingDown,
  Home,
  People,
  Assignment,
  Payment,
  Warning,
  CalendarToday,
  Refresh,
  AttachMoney,
  BusinessCenter,
  CheckCircle,
  Error,
  Schedule
} from '@mui/icons-material';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend
} from 'recharts';
import { format, startOfMonth, endOfMonth, addDays } from 'date-fns';
import { useLeaseDashboard, useLeaseAnalytics } from '@/hooks/api/useLeases';
import type { LeaseDashboardData, DashboardAlert, DashboardActivity } from '@/types';

interface KPICardProps {
  title: string;
  value: string | number;
  change?: number;
  changeLabel?: string;
  icon: React.ElementType;
  color?: 'primary' | 'secondary' | 'success' | 'warning' | 'error';
}

const KPICard: React.FC<KPICardProps> = ({ title, value, change, changeLabel, icon: Icon, color = 'primary' }) => {
  const theme = useTheme();
  const isPositive = change && change > 0;
  const isNegative = change && change < 0;

  return (
    <Card elevation={2} sx={{ height: '100%' }}>
      <CardContent>
        <Box display="flex" alignItems="center" justifyContent="space-between">
          <Box>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              {title}
            </Typography>
            <Typography variant="h4" component="div" fontWeight="bold">
              {value}
            </Typography>
            {change !== undefined && (
              <Box display="flex" alignItems="center" mt={1}>
                {isPositive ? <TrendingUp color="success" /> : <TrendingDown color="error" />}
                <Typography
                  variant="body2"
                  color={isPositive ? 'success.main' : 'error.main'}
                  sx={{ ml: 0.5 }}
                >
                  {Math.abs(change)}%
                </Typography>
                {changeLabel && (
                  <Typography variant="body2" color="text.secondary" sx={{ ml: 1 }}>
                    {changeLabel}
                  </Typography>
                )}
              </Box>
            )}
          </Box>
          <Avatar
            sx={{
              bgcolor: alpha(theme.palette[color].main, 0.1),
              color: theme.palette[color].main,
              width: 56,
              height: 56
            }}
          >
            <Icon fontSize="large" />
          </Avatar>
        </Box>
      </CardContent>
    </Card>
  );
};

interface AlertCardProps {
  alerts: DashboardAlert[];
}

const AlertCard: React.FC<AlertCardProps> = ({ alerts }) => {
  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return 'error';
      case 'warning': return 'warning';
      case 'error': return 'error';
      default: return 'info';
    }
  };

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'critical': return <Error />;
      case 'warning': return <Warning />;
      case 'error': return <Error />;
      default: return <Schedule />;
    }
  };

  return (
    <Card elevation={2}>
      <CardHeader
        title="Alerts & Notifications"
        titleTypographyProps={{ variant: 'h6' }}
        action={
          <IconButton>
            <Refresh />
          </IconButton>
        }
      />
      <CardContent sx={{ pt: 0 }}>
        {alerts.length === 0 ? (
          <Box display="flex" alignItems="center" justifyContent="center" py={4}>
            <CheckCircle color="success" sx={{ mr: 1 }} />
            <Typography color="text.secondary">No active alerts</Typography>
          </Box>
        ) : (
          <List dense>
            {alerts.slice(0, 5).map((alert, index) => (
              <React.Fragment key={alert.id}>
                <ListItem disablePadding>
                  <ListItemAvatar>
                    <Avatar
                      sx={{
                        bgcolor: `${getSeverityColor(alert.severity)}.light`,
                        color: `${getSeverityColor(alert.severity)}.dark`,
                        width: 32,
                        height: 32
                      }}
                    >
                      {getSeverityIcon(alert.severity)}
                    </Avatar>
                  </ListItemAvatar>
                  <ListItemText
                    primary={alert.title}
                    secondary={
                      <Box>
                        <Typography variant="body2" color="text.secondary">
                          {alert.message}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {format(new Date(alert.createdAt), 'MMM dd, HH:mm')}
                        </Typography>
                      </Box>
                    }
                  />
                  <Chip
                    label={alert.severity}
                    size="small"
                    color={getSeverityColor(alert.severity) as any}
                    variant="outlined"
                  />
                </ListItem>
                {index < alerts.length - 1 && <Divider />}
              </React.Fragment>
            ))}
          </List>
        )}
      </CardContent>
    </Card>
  );
};

interface ActivityFeedProps {
  activities: DashboardActivity[];
}

const ActivityFeed: React.FC<ActivityFeedProps> = ({ activities }) => {
  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'lease_signed': return <BusinessCenter />;
      case 'application_submitted': return <Assignment />;
      case 'payment_received': return <Payment />;
      case 'lease_expired': return <Schedule />;
      default: return <CheckCircle />;
    }
  };

  return (
    <Card elevation={2}>
      <CardHeader
        title="Recent Activity"
        titleTypographyProps={{ variant: 'h6' }}
      />
      <CardContent sx={{ pt: 0, maxHeight: 400, overflowY: 'auto' }}>
        <List dense>
          {activities.slice(0, 8).map((activity, index) => (
            <React.Fragment key={activity.id}>
              <ListItem disablePadding>
                <ListItemAvatar>
                  <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.light' }}>
                    {getActivityIcon(activity.type)}
                  </Avatar>
                </ListItemAvatar>
                <ListItemText
                  primary={activity.description}
                  secondary={format(new Date(activity.timestamp), 'MMM dd, yyyy HH:mm')}
                />
              </ListItem>
              {index < activities.length - 1 && <Divider />}
            </React.Fragment>
          ))}
        </List>
      </CardContent>
    </Card>
  );
};

export const LeaseDashboard: React.FC = () => {
  const theme = useTheme();
  const [timeRange, setTimeRange] = useState<string>('last_30_days');
  
  const { data: dashboardData, isLoading, error, refetch } = useLeaseDashboard(timeRange);
  const { data: analyticsData } = useLeaseAnalytics({ dateRange: timeRange });

  // Format currency values
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  // Format percentage values
  const formatPercentage = (value: number) => {
    return `${value.toFixed(1)}%`;
  };

  // Chart colors
  const chartColors = [
    theme.palette.primary.main,
    theme.palette.secondary.main,
    theme.palette.success.main,
    theme.palette.warning.main,
    theme.palette.error.main,
    theme.palette.info.main,
  ];

  // Prepare chart data
  const occupancyTrendData = useMemo(() => {
    return dashboardData?.charts?.occupancyTrend?.map(point => ({
      date: format(new Date(point.date || ''), 'MMM dd'),
      occupancy: point.value
    })) || [];
  }, [dashboardData?.charts?.occupancyTrend]);

  const revenueData = useMemo(() => {
    return dashboardData?.charts?.rentRevenue?.map(point => ({
      month: format(new Date(point.date || ''), 'MMM'),
      revenue: point.value
    })) || [];
  }, [dashboardData?.charts?.rentRevenue]);

  const leaseStatusData = useMemo(() => {
    return dashboardData?.metrics?.leasesByStatus?.map((metric, index) => ({
      name: metric.status.charAt(0).toUpperCase() + metric.status.slice(1).replace('_', ' '),
      value: metric.count,
      percentage: metric.percentage,
      fill: chartColors[index % chartColors.length]
    })) || [];
  }, [dashboardData?.metrics?.leasesByStatus, chartColors]);

  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" height={400}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="error" action={
        <IconButton size="small" onClick={() => refetch()}>
          <Refresh />
        </IconButton>
      }>
        Failed to load dashboard data. Click refresh to try again.
      </Alert>
    );
  }

  if (!dashboardData) {
    return (
      <Alert severity="info">
        No dashboard data available. Please check your lease data.
      </Alert>
    );
  }

  const { summary, metrics, recentActivity, alerts } = dashboardData;

  return (
    <Box>
      {/* Header with Time Range Selector */}
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" component="h1" fontWeight="bold">
          Lease Management Dashboard
        </Typography>
        <FormControl size="small" sx={{ minWidth: 200 }}>
          <InputLabel>Time Range</InputLabel>
          <Select
            value={timeRange}
            label="Time Range"
            onChange={(e) => setTimeRange(e.target.value)}
          >
            <MenuItem value="last_7_days">Last 7 Days</MenuItem>
            <MenuItem value="last_30_days">Last 30 Days</MenuItem>
            <MenuItem value="last_90_days">Last 90 Days</MenuItem>
            <MenuItem value="last_6_months">Last 6 Months</MenuItem>
            <MenuItem value="last_year">Last Year</MenuItem>
            <MenuItem value="year_to_date">Year to Date</MenuItem>
          </Select>
        </FormControl>
      </Box>

      {/* KPI Cards */}
      <Grid container spacing={3} mb={3}>
        <Grid item xs={12} sm={6} md={3}>
          <KPICard
            title="Total Leases"
            value={summary.totalLeases}
            icon={Home}
            color="primary"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <KPICard
            title="Active Leases"
            value={summary.activeLeases}
            icon={CheckCircle}
            color="success"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <KPICard
            title="Occupancy Rate"
            value={formatPercentage(summary.occupancyRate)}
            change={5.2}
            changeLabel="vs last month"
            icon={People}
            color="info"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <KPICard
            title="Monthly Revenue"
            value={formatCurrency(summary.totalMonthlyRevenue)}
            change={8.1}
            changeLabel="vs last month"
            icon={AttachMoney}
            color="success"
          />
        </Grid>
      </Grid>

      {/* Secondary KPI Cards */}
      <Grid container spacing={3} mb={3}>
        <Grid item xs={12} sm={6} md={3}>
          <KPICard
            title="Expiring Leases"
            value={summary.expiringLeases}
            icon={Schedule}
            color="warning"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <KPICard
            title="Pending Applications"
            value={summary.pendingApplications}
            icon={Assignment}
            color="secondary"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <KPICard
            title="Average Rent"
            value={formatCurrency(summary.averageRent)}
            icon={BusinessCenter}
            color="primary"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <KPICard
            title="Collection Rate"
            value={formatPercentage(summary.collectionRate)}
            change={-2.1}
            changeLabel="vs last month"
            icon={Payment}
            color="warning"
          />
        </Grid>
      </Grid>

      {/* Charts Section */}
      <Grid container spacing={3} mb={3}>
        {/* Occupancy Trend Chart */}
        <Grid item xs={12} md={8}>
          <Card elevation={2}>
            <CardHeader
              title="Occupancy Trend"
              titleTypographyProps={{ variant: 'h6' }}
            />
            <CardContent>
              <Box height={300}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={occupancyTrendData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis domain={[0, 100]} />
                    <Tooltip
                      formatter={(value: any) => [`${value}%`, 'Occupancy Rate']}
                    />
                    <Line
                      type="monotone"
                      dataKey="occupancy"
                      stroke={theme.palette.primary.main}
                      strokeWidth={2}
                      dot={{ fill: theme.palette.primary.main }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* Lease Status Distribution */}
        <Grid item xs={12} md={4}>
          <Card elevation={2}>
            <CardHeader
              title="Lease Status"
              titleTypographyProps={{ variant: 'h6' }}
            />
            <CardContent>
              <Box height={300}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={leaseStatusData}
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      dataKey="value"
                      label={({ name, percentage }) => `${name}: ${percentage.toFixed(1)}%`}
                    >
                      {leaseStatusData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.fill} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Revenue and Collection Charts */}
      <Grid container spacing={3} mb={3}>
        <Grid item xs={12} md={6}>
          <Card elevation={2}>
            <CardHeader
              title="Monthly Revenue"
              titleTypographyProps={{ variant: 'h6' }}
            />
            <CardContent>
              <Box height={300}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={revenueData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis />
                    <Tooltip
                      formatter={(value: any) => [formatCurrency(value), 'Revenue']}
                    />
                    <Bar
                      dataKey="revenue"
                      fill={theme.palette.success.main}
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card elevation={2}>
            <CardHeader
              title="Rent Collection"
              titleTypographyProps={{ variant: 'h6' }}
            />
            <CardContent>
              <Box height={300}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={metrics.rentCollection}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Bar
                      dataKey="collected"
                      fill={theme.palette.success.main}
                      name="Collected"
                      radius={[2, 2, 0, 0]}
                    />
                    <Bar
                      dataKey="outstanding"
                      fill={theme.palette.warning.main}
                      name="Outstanding"
                      radius={[2, 2, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Alerts and Activity */}
      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <AlertCard alerts={alerts} />
        </Grid>
        <Grid item xs={12} md={6}>
          <ActivityFeed activities={recentActivity} />
        </Grid>
      </Grid>
    </Box>
  );
};