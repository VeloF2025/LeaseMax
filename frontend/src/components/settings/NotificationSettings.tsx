// 🟢 WORKING: Notification settings component

import React, { useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  FormControlLabel,
  Switch,
  Divider,
  Alert,
  Button,
  Grid,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  Chip,
} from '@mui/material';
import {
  Notifications,
  Email,
  Smartphone,
  Sms,
  Build,
  Payment,
  Assignment,
  Settings,
  Save,
} from '@mui/icons-material';
import { useMutation } from '@tanstack/react-query';
import { useSnackbar } from 'notistack';

import { authApi } from '@/services/api/authApi';
import { useAuth } from '@/hooks/auth/useAuth';
import type { NotificationPreferences } from '@/types';

const defaultNotificationSettings: NotificationPreferences = {
  email: true,
  push: true,
  sms: false,
  categories: {
    maintenance: true,
    payments: true,
    leases: true,
    system: true,
  },
};

export const NotificationSettings: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  
  const [settings, setSettings] = useState<NotificationPreferences>(
    user?.preferences?.notifications || defaultNotificationSettings
  );

  const updateNotificationsMutation = useMutation({
    mutationFn: async (notifications: NotificationPreferences) => {
      return authApi.updateProfile({
        preferences: {
          ...user?.preferences,
          notifications,
        },
      });
    },
    onSuccess: () => {
      enqueueSnackbar('Notification settings updated successfully', { variant: 'success' });
      refreshUser();
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to update notification settings', { variant: 'error' });
    },
  });

  const handleMethodChange = (method: keyof Omit<NotificationPreferences, 'categories'>) => {
    setSettings(prev => ({
      ...prev,
      [method]: !prev[method],
    }));
  };

  const handleCategoryChange = (category: keyof NotificationPreferences['categories']) => {
    setSettings(prev => ({
      ...prev,
      categories: {
        ...prev.categories,
        [category]: !prev.categories[category],
      },
    }));
  };

  const handleSave = () => {
    updateNotificationsMutation.mutate(settings);
  };

  const handleReset = () => {
    setSettings(user?.preferences?.notifications || defaultNotificationSettings);
  };

  const notificationMethods = [
    {
      key: 'email' as const,
      label: 'Email Notifications',
      description: 'Receive notifications via email',
      icon: <Email />,
      enabled: settings.email,
    },
    {
      key: 'push' as const,
      label: 'Push Notifications',
      description: 'Receive browser push notifications',
      icon: <Smartphone />,
      enabled: settings.push,
    },
    {
      key: 'sms' as const,
      label: 'SMS Notifications',
      description: 'Receive notifications via SMS (additional charges may apply)',
      icon: <Sms />,
      enabled: settings.sms,
    },
  ];

  const notificationCategories = [
    {
      key: 'maintenance' as const,
      label: 'Maintenance Requests',
      description: 'Notifications about maintenance requests and updates',
      icon: <Build />,
      enabled: settings.categories.maintenance,
    },
    {
      key: 'payments' as const,
      label: 'Payments',
      description: 'Notifications about rent payments and financial transactions',
      icon: <Payment />,
      enabled: settings.categories.payments,
    },
    {
      key: 'leases' as const,
      label: 'Leases',
      description: 'Notifications about lease agreements and renewals',
      icon: <Assignment />,
      enabled: settings.categories.leases,
    },
    {
      key: 'system' as const,
      label: 'System Updates',
      description: 'Notifications about system maintenance and updates',
      icon: <Settings />,
      enabled: settings.categories.system,
    },
  ];

  const hasChanges = JSON.stringify(settings) !== JSON.stringify(user?.preferences?.notifications || defaultNotificationSettings);

  return (
    <Box>
      <Card>
        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 3 }}>
            <Notifications color="primary" />
            <Typography variant="h6" component="h2">
              Notification Settings
            </Typography>
          </Box>

          <Alert severity="info" sx={{ mb: 3 }}>
            Customize how and when you receive notifications. You can control both the delivery methods and the types of notifications you receive.
          </Alert>

          {/* Notification Methods */}
          <Typography variant="h6" gutterBottom sx={{ mt: 3, mb: 2 }}>
            Notification Methods
          </Typography>
          
          <List>
            {notificationMethods.map((method) => (
              <ListItem key={method.key} sx={{ px: 0 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', mr: 2 }}>
                  {method.icon}
                </Box>
                <ListItemText
                  primary={method.label}
                  secondary={method.description}
                />
                <ListItemSecondaryAction>
                  <Switch
                    edge="end"
                    onChange={() => handleMethodChange(method.key)}
                    checked={method.enabled}
                    color="primary"
                  />
                </ListItemSecondaryAction>
              </ListItem>
            ))}
          </List>

          <Divider sx={{ my: 3 }} />

          {/* Notification Categories */}
          <Typography variant="h6" gutterBottom sx={{ mb: 2 }}>
            Notification Categories
          </Typography>
          
          <List>
            {notificationCategories.map((category) => (
              <ListItem key={category.key} sx={{ px: 0 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', mr: 2 }}>
                  {category.icon}
                </Box>
                <ListItemText
                  primary={
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      {category.label}
                      {category.enabled && (
                        <Chip
                          label="Active"
                          size="small"
                          color="primary"
                          variant="outlined"
                          sx={{ height: 20, fontSize: '0.7rem' }}
                        />
                      )}
                    </Box>
                  }
                  secondary={category.description}
                />
                <ListItemSecondaryAction>
                  <Switch
                    edge="end"
                    onChange={() => handleCategoryChange(category.key)}
                    checked={category.enabled}
                    color="primary"
                  />
                </ListItemSecondaryAction>
              </ListItem>
            ))}
          </List>

          <Divider sx={{ my: 3 }} />

          {/* Summary */}
          <Box sx={{ p: 2, bgcolor: 'background.default', borderRadius: 1, mb: 3 }}>
            <Typography variant="subtitle2" gutterBottom>
              Notification Summary
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <Typography variant="body2" color="text.secondary">
                  <strong>Active Methods:</strong>
                </Typography>
                <Box sx={{ mt: 1 }}>
                  {notificationMethods
                    .filter(method => method.enabled)
                    .map(method => (
                      <Chip
                        key={method.key}
                        label={method.label}
                        size="small"
                        sx={{ mr: 1, mb: 1 }}
                        color="primary"
                        variant="outlined"
                      />
                    ))}
                  {notificationMethods.filter(method => method.enabled).length === 0 && (
                    <Typography variant="body2" color="text.secondary">
                      No notification methods enabled
                    </Typography>
                  )}
                </Box>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="body2" color="text.secondary">
                  <strong>Active Categories:</strong>
                </Typography>
                <Box sx={{ mt: 1 }}>
                  {notificationCategories
                    .filter(category => category.enabled)
                    .map(category => (
                      <Chip
                        key={category.key}
                        label={category.label}
                        size="small"
                        sx={{ mr: 1, mb: 1 }}
                        color="secondary"
                        variant="outlined"
                      />
                    ))}
                  {notificationCategories.filter(category => category.enabled).length === 0 && (
                    <Typography variant="body2" color="text.secondary">
                      No notification categories enabled
                    </Typography>
                  )}
                </Box>
              </Grid>
            </Grid>
          </Box>

          {/* Action Buttons */}
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
            <Button
              variant="outlined"
              onClick={handleReset}
              disabled={!hasChanges || updateNotificationsMutation.isPending}
            >
              Reset
            </Button>
            <Button
              variant="contained"
              startIcon={<Save />}
              onClick={handleSave}
              disabled={!hasChanges || updateNotificationsMutation.isPending}
            >
              {updateNotificationsMutation.isPending ? 'Saving...' : 'Save Settings'}
            </Button>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
};