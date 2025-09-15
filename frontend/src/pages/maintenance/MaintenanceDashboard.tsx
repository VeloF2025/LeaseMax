/**
 * 🟢 WORKING: Comprehensive maintenance dashboard for LeaseMax Phase 5 Sprint 3
 * Advanced maintenance operations dashboard with real-time KPIs, analytics, charts,
 * and comprehensive management capabilities.
 */

import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Grid,
  Card,
  CardContent,
  CardActions,
  CardHeader,
  Typography,
  Button,
  Chip,
  LinearProgress,
  Alert,
  Avatar,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Divider,
  Paper,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  IconButton,
  Tooltip,
  Badge,
  Skeleton,
  Tab,
  Tabs
} from '@mui/material';
import {
  Assignment,
  Build,
  Schedule,
  Error as ErrorIcon,
  CheckCircle,
  TrendingUp,
  TrendingDown,
  AccessTime,
  AttachMoney,
  Person,
  Warning,
  Refresh,
  FilterList,
  Notifications,
  Analytics,
  CalendarToday,
  Settings,
  MoreVert,
  Speed,
  Handyman,
  PriorityHigh
} from '@mui/icons-material';
import { format, startOfWeek, endOfWeek, isToday } from 'date-fns';
import { useQuery, useQueryClient } from '@tanstack/react-query';

// Chart components
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line, AreaChart, Area } from 'recharts';

// Services and Types
import MaintenanceService from '../../services/maintenance.service';
import WorkOrderService from '../../services/workorder.service';
import {
  MaintenanceDashboardData,
  MaintenanceRequest,
  WorkOrder,
  Priority,
  RequestStatus
} from '../../types/maintenance.types';

// Components
import MaintenanceCard from '../../components/maintenance/MaintenanceCard';
import PriorityBadge from '../../components/maintenance/PriorityBadge';
import TechnicianCard from '../../components/maintenance/TechnicianCard';

// Color palette for charts
const CHART_COLORS = {
  emergency: '#d32f2f',
  high: '#ed6c02', 
  medium: '#0288d1',
  low: '#2e7d32',
  primary: '#1976d2',
  secondary: '#dc004e',
  success: '#2e7d32',
  warning: '#ed6c02',
  error: '#d32f2f'
};

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

const TabPanel: React.FC<TabPanelProps> = ({ children, value, index, ...other }) => (
  <div
    role="tabpanel"
    hidden={value !== index}
    id={`maintenance-tabpanel-${index}`}
    aria-labelledby={`maintenance-tab-${index}`}
    {...other}
  >
    {value === index && <Box sx={{ py: 3 }}>{children}</Box>}
  </div>
);

const MaintenanceDashboard: React.FC = () => {
  const [timeRange, setTimeRange] = useState<'today' | 'week' | 'month' | 'quarter'>('week');
  const [refreshKey, setRefreshKey] = useState(0);
  const [currentTab, setCurrentTab] = useState(0);
  const queryClient = useQueryClient();

  // Fetch dashboard data
  const { 
    data: dashboardData, 
    isLoading, 
    error,
    refetch 
  } = useQuery({
    queryKey: ['maintenance-dashboard', timeRange, refreshKey],
    queryFn: () => MaintenanceService.getDashboardData(),
    refetchInterval: 60000, // Refresh every minute
    staleTime: 30000 // Consider data stale after 30 seconds
  });

  // Fetch recent requests
  const { data: recentRequests } = useQuery({
    queryKey: ['maintenance-requests-recent', refreshKey],
    queryFn: () => MaintenanceService.getRequests({ 
      status: ['submitted', 'assigned', 'in_progress'],
      date_range: {
        start: format(startOfWeek(new Date()), 'yyyy-MM-dd'),
        end: format(endOfWeek(new Date()), 'yyyy-MM-dd')
      }
    }),
    refetchInterval: 30000
  });

  // Fetch work order analytics
  const { data: workOrderAnalytics } = useQuery({
    queryKey: ['work-order-analytics', timeRange],
    queryFn: () => WorkOrderService.getWorkOrderAnalytics(timeRange === 'today' ? 'week' : timeRange),
    staleTime: 300000 // 5 minutes
  });

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(value);
  };

  const formatPercentage = (value: number) => {
    return `${value > 0 ? '+' : ''}${value.toFixed(1)}%`;
  };

  const handleRefresh = () => {
    setRefreshKey(prev => prev + 1);
    queryClient.invalidateQueries({ queryKey: ['maintenance'] });
  };

  const getTrendIcon = (trend: 'up' | 'down' | 'stable') => {
    switch (trend) {
      case 'up': return <TrendingUp color="success" />;
      case 'down': return <TrendingDown color="error" />;
      default: return null;
    }
  };

  const getPriorityData = () => {
    if (!dashboardData?.charts?.priority_distribution) return [];
    return dashboardData.charts.priority_distribution.map(item => ({
      name: item.priority.toUpperCase(),
      value: item.count,
      percentage: item.percentage,
      color: CHART_COLORS[item.priority as keyof typeof CHART_COLORS]
    }));
  };

  const getStatusData = () => {
    if (!dashboardData?.charts?.status_breakdown) return [];
    return dashboardData.charts.status_breakdown.map(item => ({
      name: item.status.replace('_', ' ').toUpperCase(),
      value: item.count,
      percentage: item.percentage
    }));
  };

  if (error) {
    return (
      <Container maxWidth="xl" sx={{ py: 4 }}>
        <Alert severity="error" action={
          <Button color="inherit" size="small" onClick={() => refetch()}>
            Retry
          </Button>
        }>
          Failed to load dashboard data. Please try again.
        </Alert>
      </Container>
    );
  }

  // KPI Card Component
  const KPICard: React.FC<{
    title: string;
    value: number | string;
    change?: number;
    trend?: 'up' | 'down' | 'stable';
    icon: React.ReactNode;
    color?: string;
    format?: 'number' | 'currency' | 'percentage' | 'duration';
  }> = ({ title, value, change, trend, icon, color = 'primary', format = 'number' }) => {
    const formatValue = (val: number | string) => {
      if (typeof val === 'string') return val;
      switch (format) {
        case 'currency': return formatCurrency(val);
        case 'percentage': return `${val.toFixed(1)}%`;
        case 'duration': return `${val.toFixed(1)}h`;
        default: return val.toString();
      }
    };

    return (
      <Card sx={{ height: '100%' }}>
        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <Box>
              <Typography color="text.secondary" gutterBottom variant="body2">
                {title}
              </Typography>
              <Typography variant="h4" sx={{ mb: 1, color: `${color}.main` }}>
                {isLoading ? <Skeleton width={80} /> : formatValue(value)}
              </Typography>
              {change !== undefined && trend && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  {getTrendIcon(trend)}
                  <Typography 
                    variant="body2" 
                    color={trend === 'up' ? 'success.main' : trend === 'down' ? 'error.main' : 'text.secondary'}
                  >
                    {formatPercentage(change)}
                  </Typography>
                </Box>
              )}
            </Box>
            <Avatar sx={{ bgcolor: `${color}.main` }}>
              {icon}
            </Avatar>
          </Box>
        </CardContent>
      </Card>
    );
  };

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
        <Box>
          <Typography variant="h4" component="h1" gutterBottom>
            Maintenance Dashboard
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Comprehensive overview of maintenance operations and performance
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <FormControl size="small" sx={{ minWidth: 120 }}>
            <InputLabel>Time Range</InputLabel>
            <Select
              value={timeRange}
              label="Time Range"
              onChange={(e) => setTimeRange(e.target.value as any)}
            >
              <MenuItem value="today">Today</MenuItem>
              <MenuItem value="week">This Week</MenuItem>
              <MenuItem value="month">This Month</MenuItem>
              <MenuItem value="quarter">This Quarter</MenuItem>
            </Select>
          </FormControl>
          
          <Tooltip title="Refresh Data">
            <IconButton onClick={handleRefresh} disabled={isLoading}>
              <Refresh />
            </IconButton>
          </Tooltip>
          
          <Tooltip title="Notifications">
            <IconButton>
              <Badge badgeContent={4} color="error">
                <Notifications />
              </Badge>
            </IconButton>
          </Tooltip>
          
          <Tooltip title="Settings">
            <IconButton>
              <Settings />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>

      {/* Loading Progress */}
      {isLoading && <LinearProgress sx={{ mb: 2 }} />}

      {/* Tabs */}
      <Tabs 
        value={currentTab} 
        onChange={(e, newValue) => setCurrentTab(newValue)}
        sx={{ mb: 3 }}
      >
        <Tab label="Overview" icon={<Analytics />} iconPosition="start" />
        <Tab label="Work Orders" icon={<Build />} iconPosition="start" />
        <Tab label="Requests" icon={<Assignment />} iconPosition="start" />
        <Tab label="Performance" icon={<Speed />} iconPosition="start" />
      </Tabs>

      {/* Overview Tab */}
      <TabPanel value={currentTab} index={0}>
        {/* KPI Cards */}
        <Grid container spacing={3} sx={{ mb: 4 }}>
          <Grid item xs={12} sm={6} md={4} lg={2}>
            <KPICard
              title="Open Requests"
              value={dashboardData?.kpis.open_requests.value || 0}
              change={dashboardData?.kpis.open_requests.change}
              trend={dashboardData?.kpis.open_requests.trend}
              icon={<Assignment />}
              color="warning"
            />
          </Grid>
          
          <Grid item xs={12} sm={6} md={4} lg={2}>
            <KPICard
              title="In Progress"
              value={dashboardData?.kpis.in_progress.value || 0}
              change={dashboardData?.kpis.in_progress.change}
              trend={dashboardData?.kpis.in_progress.trend}
              icon={<Build />}
              color="info"
            />
          </Grid>
          
          <Grid item xs={12} sm={6} md={4} lg={2}>
            <KPICard
              title="Completed Today"
              value={dashboardData?.kpis.completed_today.value || 0}
              change={dashboardData?.kpis.completed_today.change}
              trend={dashboardData?.kpis.completed_today.trend}
              icon={<CheckCircle />}
              color="success"
            />
          </Grid>
          
          <Grid item xs={12} sm={6} md={4} lg={2}>
            <KPICard
              title="Avg Resolution"
              value={dashboardData?.kpis.average_resolution_time.value || 0}
              change={dashboardData?.kpis.average_resolution_time.change}
              trend={dashboardData?.kpis.average_resolution_time.trend}
              icon={<AccessTime />}
              format="duration"
              color="primary"
            />
          </Grid>
          
          <Grid item xs={12} sm={6} md={4} lg={2}>
            <KPICard
              title="Monthly Cost"
              value={dashboardData?.kpis.total_cost_this_month.value || 0}
              change={dashboardData?.kpis.total_cost_this_month.change}
              trend={dashboardData?.kpis.total_cost_this_month.trend}
              icon={<AttachMoney />}
              format="currency"
              color="secondary"
            />
          </Grid>
          
          <Grid item xs={12} sm={6} md={4} lg={2}>
            <KPICard
              title="SLA Compliance"
              value={dashboardData?.kpis.sla_compliance.value || 0}
              change={dashboardData?.kpis.sla_compliance.change}
              trend={dashboardData?.kpis.sla_compliance.trend}
              icon={<Speed />}
              format="percentage"
              color="success"
            />
          </Grid>
        </Grid>

        {/* Charts Row */}
        <Grid container spacing={3} sx={{ mb: 4 }}>
          {/* Priority Distribution */}
          <Grid item xs={12} md={6}>
            <Card sx={{ height: 400 }}>
              <CardHeader title="Priority Distribution" />
              <CardContent>
                <ResponsiveContainer width="100%" height={280}>
                  <PieChart>
                    <Pie
                      data={getPriorityData()}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, percentage }) => `${name} ${percentage}%`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {getPriorityData().map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </Grid>

          {/* Status Breakdown */}
          <Grid item xs={12} md={6}>
            <Card sx={{ height: 400 }}>
              <CardHeader title="Status Breakdown" />
              <CardContent>
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={getStatusData()}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="value" fill={CHART_COLORS.primary} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Bottom Row */}
        <Grid container spacing={3}>
          {/* Recent Activities */}
          <Grid item xs={12} md={6}>
            <Card sx={{ height: 400 }}>
              <CardHeader title="Recent Activities" />
              <CardContent>
                <List>
                  {dashboardData?.recent_activities.slice(0, 6).map((activity, index) => (
                    <React.Fragment key={activity.id}>
                      <ListItem alignItems="flex-start">
                        <ListItemAvatar>
                          <Avatar sx={{ bgcolor: 'primary.main' }}>
                            <Person />
                          </Avatar>
                        </ListItemAvatar>
                        <ListItemText
                          primary={activity.description}
                          secondary={
                            <Box>
                              <Typography variant="body2" color="text.secondary">
                                By {activity.user.first_name} {activity.user.last_name}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                {format(new Date(activity.timestamp), 'MMM dd, HH:mm')}
                              </Typography>
                            </Box>
                          }
                        />
                      </ListItem>
                      {index < 5 && <Divider variant="inset" component="li" />}
                    </React.Fragment>
                  ))}
                </List>
              </CardContent>
            </Card>
          </Grid>

          {/* Technician Workload */}
          <Grid item xs={12} md={6}>
            <Card sx={{ height: 400 }}>
              <CardHeader title="Technician Workload" />
              <CardContent>
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={dashboardData?.charts.technician_workload || []}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="technician" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="active_jobs" fill={CHART_COLORS.info} name="Active Jobs" />
                    <Bar dataKey="completion_rate" fill={CHART_COLORS.success} name="Completion Rate %" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </TabPanel>

      {/* Work Orders Tab */}
      <TabPanel value={currentTab} index={1}>
        <Grid container spacing={3}>
          <Grid item xs={12} md={8}>
            <Card>
              <CardHeader title="Cost Trends" />
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <AreaChart data={dashboardData?.charts.cost_trends || []}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis />
                    <Tooltip formatter={(value) => [formatCurrency(value as number), 'Cost']} />
                    <Area type="monotone" dataKey="cost" stroke={CHART_COLORS.primary} fill={CHART_COLORS.primary} fillOpacity={0.6} />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </Grid>
          
          <Grid item xs={12} md={4}>
            <Card>
              <CardHeader title="Upcoming Maintenance" />
              <CardContent>
                <List>
                  {dashboardData?.upcoming_maintenance.slice(0, 5).map((item, index) => (
                    <React.Fragment key={item.id}>
                      <ListItem>
                        <ListItemAvatar>
                          <PriorityBadge priority={item.priority} showText={false} />
                        </ListItemAvatar>
                        <ListItemText
                          primary={item.title}
                          secondary={
                            <Box>
                              <Typography variant="body2">{item.unit}</Typography>
                              <Typography variant="caption" color="text.secondary">
                                {format(new Date(item.scheduled_date), 'MMM dd, yyyy')}
                              </Typography>
                            </Box>
                          }
                        />
                      </ListItem>
                      {index < 4 && <Divider />}
                    </React.Fragment>
                  ))}
                </List>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </TabPanel>

      {/* Requests Tab */}
      <TabPanel value={currentTab} index={2}>
        <Grid container spacing={3}>
          {recentRequests?.results.slice(0, 6).map((request) => (
            <Grid item xs={12} md={6} lg={4} key={request.id}>
              <MaintenanceCard 
                request={request} 
                variant="compact" 
                onView={(req) => console.log('View request:', req.id)}
                onEdit={(req) => console.log('Edit request:', req.id)}
                onAssign={(req) => console.log('Assign request:', req.id)}
                onUpdateStatus={(req, status) => console.log('Update status:', req.id, status)}
              />
            </Grid>
          ))}
        </Grid>
      </TabPanel>

      {/* Performance Tab */}
      <TabPanel value={currentTab} index={3}>
        <Grid container spacing={3}>
          <Grid item xs={12}>
            <Card>
              <CardHeader title="Performance Metrics Over Time" />
              <CardContent>
                <ResponsiveContainer width="100%" height={400}>
                  <LineChart data={dashboardData?.charts.cost_trends || []}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="requests" stroke={CHART_COLORS.primary} name="Requests" />
                    <Line type="monotone" dataKey="cost" stroke={CHART_COLORS.secondary} name="Cost ($)" />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </TabPanel>
    </Container>
  );
};

export default MaintenanceDashboard;