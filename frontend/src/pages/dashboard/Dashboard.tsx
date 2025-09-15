// 🟢 WORKING: Dashboard page with overview cards and statistics

import React from 'react';
import {
  Box,
  Grid,
  Paper,
  Typography,
  Card,
  CardContent,
  Avatar,
  LinearProgress,
} from '@mui/material';
import {
  TrendingUp,
  Home,
  People,
  Assignment,
  AttachMoney,
  Build,
  Warning,
} from '@mui/icons-material';
import { useAuth } from '@/hooks/auth/useAuth';

interface StatCardProps {
  title: string;
  value: string | number;
  icon: React.ReactElement;
  color: 'primary' | 'secondary' | 'success' | 'warning' | 'error';
  subtitle?: string;
  trend?: {
    value: number;
    isPositive: boolean;
  };
}

const StatCard: React.FC<StatCardProps> = ({ 
  title, 
  value, 
  icon, 
  color, 
  subtitle,
  trend 
}) => (
  <Card 
    sx={{ 
      height: '100%',
      position: 'relative',
      transition: 'all 0.3s ease-in-out',
      '&:hover': {
        elevation: 6,
        transform: 'translateY(-2px)',
        '& .stat-icon': {
          transform: 'scale(1.1)',
        }
      },
      cursor: 'pointer',
      border: '1px solid',
      borderColor: 'divider',
      borderRadius: 2,
    }}
    role="button"
    tabIndex={0}
    aria-label={`${title}: ${value}. ${subtitle || ''}${trend ? ` Trend: ${trend.isPositive ? 'up' : 'down'} ${trend.value}% from last month` : ''}`}
  >
    <CardContent sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', mb: 2 }}>
        <Avatar
          className="stat-icon"
          sx={{
            bgcolor: `${color}.main`,
            color: `${color}.contrastText`,
            mr: 2,
            width: 56,
            height: 56,
            transition: 'transform 0.3s ease-in-out',
            boxShadow: (theme) => `0 4px 12px ${theme.palette[color].main}25`,
          }}
          aria-hidden="true"
        >
          {icon}
        </Avatar>
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <Typography 
            color="text.secondary" 
            gutterBottom 
            variant="body2"
            sx={{ fontWeight: 500, letterSpacing: '0.02em' }}
            id={`stat-title-${title.replace(/\s+/g, '-').toLowerCase()}`}
          >
            {title}
          </Typography>
          <Typography 
            variant="h3" 
            component="div" 
            sx={{ 
              fontWeight: 700,
              lineHeight: 1.2,
              color: 'text.primary',
              mb: 0.5
            }}
            aria-describedby={`stat-title-${title.replace(/\s+/g, '-').toLowerCase()}`}
          >
            {value}
          </Typography>
        </Box>
      </Box>
      
      {subtitle && (
        <Typography 
          variant="body2" 
          color="text.secondary"
          sx={{ mb: trend ? 1 : 0, fontSize: '0.813rem' }}
        >
          {subtitle}
        </Typography>
      )}
      
      {trend && (
        <Box sx={{ display: 'flex', alignItems: 'center', mt: 2 }}>
          <TrendingUp 
            sx={{ 
              mr: 1, 
              fontSize: 18, 
              color: trend.isPositive ? 'success.main' : 'error.main',
              transform: trend.isPositive ? 'none' : 'rotate(180deg)',
            }}
            aria-hidden="true"
          />
          <Typography 
            variant="body2" 
            sx={{ 
              color: trend.isPositive ? 'success.main' : 'error.main',
              fontWeight: 600,
              fontSize: '0.813rem',
            }}
          >
            {trend.isPositive ? '+' : ''}{trend.value}%
          </Typography>
          <Typography 
            variant="body2" 
            color="text.secondary" 
            sx={{ ml: 1, fontSize: '0.813rem' }}
          >
            from last month
          </Typography>
        </Box>
      )}
    </CardContent>
  </Card>
);

const QuickActionCard: React.FC<{
  title: string;
  description: string;
  icon: React.ReactElement;
  color: string;
}> = ({ title, description, icon, color }) => (
  <Card sx={{ height: '100%', cursor: 'pointer', '&:hover': { elevation: 4 } }}>
    <CardContent sx={{ textAlign: 'center', py: 3 }}>
      <Avatar
        sx={{
          bgcolor: color,
          width: 56,
          height: 56,
          mx: 'auto',
          mb: 2,
        }}
      >
        {icon}
      </Avatar>
      <Typography variant="h6" component="div" sx={{ mb: 1 }}>
        {title}
      </Typography>
      <Typography variant="body2" color="textSecondary">
        {description}
      </Typography>
    </CardContent>
  </Card>
);

export const Dashboard: React.FC = () => {
  const { user } = useAuth();

  // Mock data - in real app, this would come from API
  const stats = [
    {
      title: 'Total Properties',
      value: 24,
      icon: <Home />,
      color: 'primary' as const,
      subtitle: 'Across 3 locations',
      trend: { value: 12, isPositive: true },
    },
    {
      title: 'Active Tenants',
      value: 89,
      icon: <People />,
      color: 'success' as const,
      subtitle: '95% occupancy rate',
      trend: { value: 5, isPositive: true },
    },
    {
      title: 'Monthly Revenue',
      value: '$42,500',
      icon: <AttachMoney />,
      color: 'secondary' as const,
      subtitle: 'Expected this month',
      trend: { value: 8, isPositive: true },
    },
    {
      title: 'Maintenance Requests',
      value: 7,
      icon: <Build />,
      color: 'warning' as const,
      subtitle: '3 urgent, 4 routine',
      trend: { value: 15, isPositive: false },
    },
  ];

  const quickActions = [
    {
      title: 'Add Property',
      description: 'Register a new property to your portfolio',
      icon: <Home />,
      color: '#2563eb',
    },
    {
      title: 'New Lease',
      description: 'Create a lease agreement for a tenant',
      icon: <Assignment />,
      color: '#10b981',
    },
    {
      title: 'Maintenance',
      description: 'Log a new maintenance request',
      icon: <Build />,
      color: '#f59e0b',
    },
    {
      title: 'Reports',
      description: 'View financial and occupancy reports',
      icon: <TrendingUp />,
      color: '#8b5cf6',
    },
  ];

  return (
    <Box>
      {/* Welcome Header */}
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" component="h1" sx={{ fontWeight: 600, mb: 1 }}>
          Welcome back, {user?.firstName}!
        </Typography>
        <Typography variant="body1" color="textSecondary">
          Here's what's happening with your properties today.
        </Typography>
      </Box>

      {/* Statistics Cards */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        {stats.map((stat, index) => (
          <Grid item xs={12} sm={6} lg={3} key={index}>
            <StatCard {...stat} />
          </Grid>
        ))}
      </Grid>

      {/* Main Content Grid */}
      <Grid container spacing={3}>
        {/* Quick Actions */}
        <Grid item xs={12} md={8}>
          <Paper sx={{ p: 3, mb: 3 }}>
            <Typography variant="h6" sx={{ mb: 3, fontWeight: 600 }}>
              Quick Actions
            </Typography>
            <Grid container spacing={2}>
              {quickActions.map((action, index) => (
                <Grid item xs={12} sm={6} key={index}>
                  <QuickActionCard {...action} />
                </Grid>
              ))}
            </Grid>
          </Paper>

          {/* Recent Activity */}
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ mb: 3, fontWeight: 600 }}>
              Recent Activity
            </Typography>
            <Box>
              {[
                { action: 'New lease signed', detail: 'Unit 4B - Sunset Apartments', time: '2 hours ago' },
                { action: 'Maintenance completed', detail: 'Plumbing repair - Unit 2A', time: '5 hours ago' },
                { action: 'Rent payment received', detail: '$1,200 from John Doe', time: '1 day ago' },
                { action: 'Property inspection scheduled', detail: 'Downtown Complex - Next Monday', time: '2 days ago' },
              ].map((item, index) => (
                <Box
                  key={index}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    py: 2,
                    borderBottom: index < 3 ? '1px solid' : 'none',
                    borderColor: 'divider',
                  }}
                >
                  <Box sx={{ flexGrow: 1 }}>
                    <Typography variant="body2" sx={{ fontWeight: 500 }}>
                      {item.action}
                    </Typography>
                    <Typography variant="caption" color="textSecondary">
                      {item.detail}
                    </Typography>
                  </Box>
                  <Typography variant="caption" color="textSecondary">
                    {item.time}
                  </Typography>
                </Box>
              ))}
            </Box>
          </Paper>
        </Grid>

        {/* Sidebar */}
        <Grid item xs={12} md={4}>
          {/* Occupancy Overview */}
          <Paper sx={{ p: 3, mb: 3 }}>
            <Typography variant="h6" sx={{ mb: 3, fontWeight: 600 }}>
              Occupancy Overview
            </Typography>
            <Box sx={{ mb: 2 }}>
              <Typography variant="body2" sx={{ mb: 1 }}>
                Overall Occupancy: 95%
              </Typography>
              <LinearProgress 
                variant="determinate" 
                value={95} 
                sx={{ height: 8, borderRadius: 4 }}
              />
            </Box>
            <Box sx={{ mb: 2 }}>
              <Typography variant="body2" sx={{ mb: 1 }}>
                Rent Collection: 88%
              </Typography>
              <LinearProgress 
                variant="determinate" 
                value={88} 
                color="secondary"
                sx={{ height: 8, borderRadius: 4 }}
              />
            </Box>
          </Paper>

          {/* Alerts */}
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ mb: 3, fontWeight: 600 }}>
              Alerts & Reminders
            </Typography>
            <Box>
              {[
                { type: 'Lease expires in 30 days', unit: 'Unit 3C', severity: 'warning' },
                { type: 'Overdue rent payment', unit: 'Unit 1A', severity: 'error' },
                { type: 'Maintenance inspection due', unit: 'Building B', severity: 'info' },
              ].map((alert, index) => (
                <Box
                  key={index}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    py: 1.5,
                    borderBottom: index < 2 ? '1px solid' : 'none',
                    borderColor: 'divider',
                  }}
                >
                  <Warning 
                    sx={{ 
                      mr: 2, 
                      color: alert.severity === 'error' ? 'error.main' : 
                             alert.severity === 'warning' ? 'warning.main' : 'info.main',
                      fontSize: 20,
                    }} 
                  />
                  <Box sx={{ flexGrow: 1 }}>
                    <Typography variant="body2" sx={{ fontWeight: 500 }}>
                      {alert.type}
                    </Typography>
                    <Typography variant="caption" color="textSecondary">
                      {alert.unit}
                    </Typography>
                  </Box>
                </Box>
              ))}
            </Box>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
};