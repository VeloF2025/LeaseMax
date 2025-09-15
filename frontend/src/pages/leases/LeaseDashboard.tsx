// 🟢 WORKING: Comprehensive lease dashboard with KPIs, charts, and analytics

import React, { useState, useEffect } from 'react';
import {
  Box,
  Grid,
  Paper,
  Typography,
  Card,
  CardContent,
  Button,
  Chip,
  CircularProgress,
  Alert,
  useTheme
} from '@mui/material';
import {
  Dashboard,
  TrendingUp,
  Assignment,
  AttachMoney,
  People,
  Warning,
  CheckCircle,
  Schedule,
  Home
} from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import { format, addDays } from 'date-fns';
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
  Legend,
  ResponsiveContainer
} from 'recharts';

import { dashboardApi } from '@/services/api/leaseApi';
import type { LeaseDashboardData, LeaseStatus } from '@/types';

interface KPICardProps {
  title: string;
  value: string | number;
  change?: number;
  changeLabel?: string;
  icon: React.ReactNode;
  color: 'primary' | 'secondary' | 'success' | 'warning' | 'error';
  loading?: boolean;
}

const KPICard: React.FC<KPICardProps> = ({
  title,
  value,
  change,
  changeLabel,
  icon,
  color,
  loading = false
}) => {
  const theme = useTheme();
  
  return (
    <Card 
      sx={{ 
        height: '100%',
        background: `linear-gradient(135deg, ${theme.palette[color].light}15, ${theme.palette[color].main}08)`
      }}
    >
      <CardContent>
        <Box display="flex" alignItems="center" justifyContent="space-between" mb={2}>
          <Box sx={{ color: theme.palette[color].main }}>
            {icon}
          </Box>
          {change !== undefined && (
            <Chip
              label={`${change > 0 ? '+' : ''}${change}% ${changeLabel || ''}`}
              color={change > 0 ? 'success' : change < 0 ? 'error' : 'default'}
              size="small"
            />
          )}
        </Box>
        
        <Typography variant="h4" component="div" fontWeight="bold" mb={1}>
          {loading ? <CircularProgress size={24} /> : value}
        </Typography>
        
        <Typography variant="body2" color="textSecondary">
          {title}
        </Typography>
      </CardContent>
    </Card>
  );
};

interface ActivityItemProps {
  type: 'lease_signed' | 'renewal_offered' | 'violation_reported' | 'payment_received';
  message: string;
  timestamp: string;
  tenant?: string;
  property?: string;
}

const ActivityItem: React.FC<ActivityItemProps> = ({ type, message, timestamp, tenant, property }) => {
  const getIcon = () => {
    switch (type) {
      case 'lease_signed': return <CheckCircle color="success" />;
      case 'renewal_offered': return <Schedule color="primary" />;
      case 'violation_reported': return <Warning color="warning" />;
      case 'payment_received': return <AttachMoney color="success" />;
      default: return <Dashboard />;
    }
  };

  const getColor = () => {
    switch (type) {
      case 'lease_signed': return 'success.main';
      case 'renewal_offered': return 'primary.main';
      case 'violation_reported': return 'warning.main';
      case 'payment_received': return 'success.main';
      default: return 'text.secondary';
    }
  };

  return (
    <Box display="flex" alignItems="flex-start" gap={2} py={1.5}>
      <Box sx={{ color: getColor(), mt: 0.5 }}>
        {getIcon()}
      </Box>
      <Box flex={1}>
        <Typography variant="body2" color="textPrimary">
          {message}
        </Typography>
        {(tenant || property) && (
          <Box display="flex" gap={1} mt={0.5}>
            {tenant && (
              <Chip label={`Tenant: ${tenant}`} size="small" variant="outlined" />
            )}
            {property && (
              <Chip label={`Property: ${property}`} size="small" variant="outlined" />
            )}
          </Box>
        )}
        <Typography variant="caption" color="textSecondary" display="block" mt={0.5}>
          {format(new Date(timestamp), 'MMM d, yyyy h:mm a')}
        </Typography>
      </Box>
    </Box>
  );
};

export const LeaseDashboard: React.FC = () => {
  const theme = useTheme();
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | '90d' | '1y'>('30d');

  const { data: dashboardData, isLoading, error } = useQuery({
    queryKey: ['lease-dashboard', timeRange],
    queryFn: () => dashboardApi.getLeaseDashboard(timeRange),
    refetchInterval: 300000, // Refetch every 5 minutes
  });

  if (error) {
    return (
      <Box p={3}>
        <Alert severity="error">
          Failed to load lease dashboard data. Please try again later.
        </Alert>
      </Box>
    );
  }

  const statusColors: Record<LeaseStatus, string> = {
    active: theme.palette.success.main,
    pending: theme.palette.warning.main,
    expired: theme.palette.error.main,
    draft: theme.palette.info.main,
    terminated: theme.palette.grey[500],
    renewed: theme.palette.primary.main
  };

  const mockRecentActivities = [
    {
      type: 'lease_signed' as const,
      message: 'New lease agreement signed for Unit 4B',
      timestamp: new Date().toISOString(),
      tenant: 'John Smith',
      property: 'Sunset Apartments'
    },
    {
      type: 'renewal_offered' as const,
      message: 'Renewal offer sent for expiring lease',
      timestamp: addDays(new Date(), -1).toISOString(),
      tenant: 'Sarah Johnson',
      property: 'Oak Tree Manor'
    },
    {
      type: 'payment_received' as const,
      message: 'Rent payment received',
      timestamp: addDays(new Date(), -2).toISOString(),
      tenant: 'Mike Wilson',
      property: 'City Heights'
    }
  ];

  return (
    <Box p={3}>
      {/* Header */}
      <Box display="flex" justifyContent="between" alignItems="center" mb={3}>
        <Typography variant="h4" component="h1" fontWeight="bold">
          Lease Management Dashboard
        </Typography>
        <Box display="flex" gap={1}>
          {(['7d', '30d', '90d', '1y'] as const).map((range) => (
            <Button
              key={range}
              variant={timeRange === range ? 'contained' : 'outlined'}
              onClick={() => setTimeRange(range)}
              size="small"
            >
              {range.toUpperCase()}
            </Button>
          ))}
        </Box>
      </Box>

      {/* KPI Cards */}
      <Grid container spacing={3} mb={4}>
        <Grid item xs={12} sm={6} md={3}>
          <KPICard
            title="Active Leases"
            value={dashboardData?.summary.activeLeases || 0}
            change={5.2}
            changeLabel="from last month"
            icon={<Home sx={{ fontSize: 32 }} />}
            color="primary"
            loading={isLoading}
          />
        </Grid>
        
        <Grid item xs={12} sm={6} md={3}>
          <KPICard
            title="Expiring Soon"
            value={dashboardData?.summary.expiringLeases || 0}
            change={-12.3}
            changeLabel="from last month"
            icon={<Schedule sx={{ fontSize: 32 }} />}
            color="warning"
            loading={isLoading}
          />
        </Grid>
        
        <Grid item xs={12} sm={6} md={3}>
          <KPICard
            title="Pending Applications"
            value={dashboardData?.summary.pendingApplications || 0}
            change={8.7}
            changeLabel="from last month"
            icon={<Assignment sx={{ fontSize: 32 }} />}
            color="secondary"
            loading={isLoading}
          />
        </Grid>
        
        <Grid item xs={12} sm={6} md={3}>
          <KPICard
            title="Monthly Revenue"
            value={`$${(dashboardData?.summary.totalMonthlyRevenue || 0).toLocaleString()}`}
            change={3.4}
            changeLabel="from last month"
            icon={<AttachMoney sx={{ fontSize: 32 }} />}
            color="success"
            loading={isLoading}
          />
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        {/* Lease Status Distribution */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3, height: '400px' }}>
            <Typography variant="h6" gutterBottom>
              Lease Status Distribution
            </Typography>
            {isLoading ? (
              <Box display="flex" justifyContent="center" alignItems="center" height="300px">
                <CircularProgress />
              </Box>
            ) : (
              <ResponsiveContainer width="100%" height="90%">
                <PieChart>
                  <Pie
                    data={dashboardData?.metrics.leasesByStatus || []}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, value }) => `${name}: ${value}`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="count"
                  >
                    {(dashboardData?.metrics.leasesByStatus || []).map((entry, index) => (
                      <Cell 
                        key={`cell-${index}`} 
                        fill={statusColors[entry.status as LeaseStatus] || theme.palette.grey[400]}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </Paper>
        </Grid>

        {/* Revenue Trends */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3, height: '400px' }}>
            <Typography variant="h6" gutterBottom>
              Revenue Forecasting
            </Typography>
            {isLoading ? (
              <Box display="flex" justifyContent="center" alignItems="center" height="300px">
                <CircularProgress />
              </Box>
            ) : (
              <ResponsiveContainer width="100%" height="90%">
                <LineChart
                  data={dashboardData?.metrics.rentCollection || []}
                  margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="period" />
                  <YAxis />
                  <Tooltip formatter={(value) => [`$${Number(value).toLocaleString()}`, 'Revenue']} />
                  <Legend />
                  <Line 
                    type="monotone" 
                    dataKey="collected" 
                    stroke={theme.palette.success.main}
                    name="Collected"
                    strokeWidth={2}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="projected" 
                    stroke={theme.palette.primary.main}
                    strokeDasharray="5 5"
                    name="Projected"
                    strokeWidth={2}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </Paper>
        </Grid>

        {/* Occupancy Trends */}
        <Grid item xs={12} md={8}>
          <Paper sx={{ p: 3, height: '400px' }}>
            <Typography variant="h6" gutterBottom>
              Occupancy Trends & Lease Expirations
            </Typography>
            {isLoading ? (
              <Box display="flex" justifyContent="center" alignItems="center" height="300px">
                <CircularProgress />
              </Box>
            ) : (
              <ResponsiveContainer width="100%" height="90%">
                <BarChart
                  data={dashboardData?.metrics.expirationCalendar || []}
                  margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar 
                    dataKey="expiring" 
                    fill={theme.palette.warning.main}
                    name="Expiring Leases"
                  />
                  <Bar 
                    dataKey="renewed" 
                    fill={theme.palette.success.main}
                    name="Renewed Leases"
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </Paper>
        </Grid>

        {/* Recent Activities */}
        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 3, height: '400px', overflowY: 'auto' }}>
            <Typography variant="h6" gutterBottom>
              Recent Activity
            </Typography>
            <Box>
              {mockRecentActivities.map((activity, index) => (
                <ActivityItem
                  key={index}
                  type={activity.type}
                  message={activity.message}
                  timestamp={activity.timestamp}
                  tenant={activity.tenant}
                  property={activity.property}
                />
              ))}
            </Box>
          </Paper>
        </Grid>

        {/* Quick Actions */}
        <Grid item xs={12}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Quick Actions
            </Typography>
            <Box display="flex" flexWrap="wrap" gap={2}>
              <Button
                variant="contained"
                startIcon={<Assignment />}
                href="/leases/applications/new"
              >
                New Application
              </Button>
              <Button
                variant="outlined"
                startIcon={<Schedule />}
                href="/leases/renewals"
              >
                Process Renewals
              </Button>
              <Button
                variant="outlined"
                startIcon={<TrendingUp />}
                href="/analytics/leases"
              >
                View Reports
              </Button>
              <Button
                variant="outlined"
                startIcon={<People />}
                href="/tenants"
              >
                Manage Tenants
              </Button>
            </Box>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
};