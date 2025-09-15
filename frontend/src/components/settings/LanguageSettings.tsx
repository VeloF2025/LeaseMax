// 🟢 WORKING: Language and locale settings component

import React, { useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Button,
  Divider,
  Alert,
  Grid,
} from '@mui/material';
import {
  Language,
  Save,
  Public,
  Schedule,
  AttachMoney,
  CalendarToday,
} from '@mui/icons-material';
import { useMutation } from '@tanstack/react-query';
import { useSnackbar } from 'notistack';

import { authApi } from '@/services/api/authApi';
import { useAuth } from '@/hooks/auth/useAuth';

const languages = [
  { code: 'en', name: 'English', nativeName: 'English' },
  { code: 'es', name: 'Spanish', nativeName: 'Español' },
  { code: 'fr', name: 'French', nativeName: 'Français' },
  { code: 'de', name: 'German', nativeName: 'Deutsch' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português' },
  { code: 'zh', name: 'Chinese', nativeName: '中文' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語' },
];

const timezones = [
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Asia/Tokyo',
  'Asia/Shanghai',
  'Australia/Sydney',
];

const currencies = [
  { code: 'USD', name: 'US Dollar', symbol: '$' },
  { code: 'EUR', name: 'Euro', symbol: '€' },
  { code: 'GBP', name: 'British Pound', symbol: '£' },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥' },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$' },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$' },
];

const dateFormats = [
  { format: 'MM/dd/yyyy', example: '12/31/2023', label: 'MM/dd/yyyy (US)' },
  { format: 'dd/MM/yyyy', example: '31/12/2023', label: 'dd/MM/yyyy (UK)' },
  { format: 'yyyy-MM-dd', example: '2023-12-31', label: 'yyyy-MM-dd (ISO)' },
  { format: 'dd.MM.yyyy', example: '31.12.2023', label: 'dd.MM.yyyy (German)' },
];

export const LanguageSettings: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  
  const [settings, setSettings] = useState({
    language: user?.preferences?.language || 'en',
    timezone: user?.preferences?.timezone || 'America/New_York',
    currency: user?.tenant?.settings?.currency || 'USD',
    dateFormat: user?.tenant?.settings?.dateFormat || 'MM/dd/yyyy',
  });

  const updateLanguageSettingsMutation = useMutation({
    mutationFn: async (newSettings: typeof settings) => {
      return authApi.updateProfile({
        preferences: {
          ...user?.preferences,
          language: newSettings.language,
          timezone: newSettings.timezone,
        },
      });
    },
    onSuccess: () => {
      enqueueSnackbar('Language settings updated successfully', { variant: 'success' });
      refreshUser();
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to update language settings', { variant: 'error' });
    },
  });

  const handleChange = (field: keyof typeof settings, value: string) => {
    setSettings(prev => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleSave = () => {
    updateLanguageSettingsMutation.mutate(settings);
  };

  const handleReset = () => {
    setSettings({
      language: user?.preferences?.language || 'en',
      timezone: user?.preferences?.timezone || 'America/New_York',
      currency: user?.tenant?.settings?.currency || 'USD',
      dateFormat: user?.tenant?.settings?.dateFormat || 'MM/dd/yyyy',
    });
  };

  const hasChanges = 
    settings.language !== (user?.preferences?.language || 'en') ||
    settings.timezone !== (user?.preferences?.timezone || 'America/New_York');

  const currentLanguage = languages.find(lang => lang.code === settings.language);
  const currentCurrency = currencies.find(curr => curr.code === settings.currency);
  const currentDateFormat = dateFormats.find(format => format.format === settings.dateFormat);

  return (
    <Box>
      <Card>
        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 3 }}>
            <Language color="primary" />
            <Typography variant="h6" component="h2">
              Language & Regional Settings
            </Typography>
          </Box>

          <Alert severity="info" sx={{ mb: 3 }}>
            Configure your language preferences and regional settings. Some settings may require page refresh to take effect.
          </Alert>

          <Grid container spacing={3}>
            {/* Language Selection */}
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Language</InputLabel>
                <Select
                  value={settings.language}
                  label="Language"
                  onChange={(e) => handleChange('language', e.target.value)}
                  startAdornment={<Public sx={{ mr: 1, color: 'action.active' }} />}
                >
                  {languages.map((lang) => (
                    <MenuItem key={lang.code} value={lang.code}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Typography variant="body2">
                          {lang.nativeName}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          ({lang.name})
                        </Typography>
                      </Box>
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>

            {/* Timezone Selection */}
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Timezone</InputLabel>
                <Select
                  value={settings.timezone}
                  label="Timezone"
                  onChange={(e) => handleChange('timezone', e.target.value)}
                  startAdornment={<Schedule sx={{ mr: 1, color: 'action.active' }} />}
                >
                  {timezones.map((tz) => (
                    <MenuItem key={tz} value={tz}>
                      {tz.replace('_', ' ')}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>

            {/* Currency Display (Read-only) */}
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth disabled>
                <InputLabel>Currency</InputLabel>
                <Select
                  value={settings.currency}
                  label="Currency"
                  startAdornment={<AttachMoney sx={{ mr: 1, color: 'action.active' }} />}
                >
                  {currencies.map((curr) => (
                    <MenuItem key={curr.code} value={curr.code}>
                      {curr.symbol} {curr.name} ({curr.code})
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
                Currency is managed by your organization administrator
              </Typography>
            </Grid>

            {/* Date Format Display (Read-only) */}
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth disabled>
                <InputLabel>Date Format</InputLabel>
                <Select
                  value={settings.dateFormat}
                  label="Date Format"
                  startAdornment={<CalendarToday sx={{ mr: 1, color: 'action.active' }} />}
                >
                  {dateFormats.map((format) => (
                    <MenuItem key={format.format} value={format.format}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Typography variant="body2">
                          {format.label}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          ({format.example})
                        </Typography>
                      </Box>
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
                Date format is managed by your organization administrator
              </Typography>
            </Grid>
          </Grid>

          <Divider sx={{ my: 3 }} />

          {/* Current Settings Preview */}
          <Box sx={{ p: 2, bgcolor: 'background.default', borderRadius: 1, mb: 3 }}>
            <Typography variant="subtitle2" gutterBottom>
              Current Settings Preview
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <Typography variant="body2" color="text.secondary">
                  <strong>Language:</strong> {currentLanguage?.nativeName} ({currentLanguage?.name})
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  <strong>Timezone:</strong> {settings.timezone.replace('_', ' ')}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="body2" color="text.secondary">
                  <strong>Currency:</strong> {currentCurrency?.symbol} {currentCurrency?.name}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  <strong>Date Format:</strong> {currentDateFormat?.example}
                </Typography>
              </Grid>
            </Grid>
          </Box>

          {/* Action Buttons */}
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
            <Button
              variant="outlined"
              onClick={handleReset}
              disabled={!hasChanges || updateLanguageSettingsMutation.isPending}
            >
              Reset
            </Button>
            <Button
              variant="contained"
              startIcon={<Save />}
              onClick={handleSave}
              disabled={!hasChanges || updateLanguageSettingsMutation.isPending}
            >
              {updateLanguageSettingsMutation.isPending ? 'Saving...' : 'Save Settings'}
            </Button>
          </Box>

          <Alert severity="warning" sx={{ mt: 3 }}>
            <Typography variant="body2">
              <strong>Note:</strong> Language changes will take effect immediately, but some parts of the interface may require a page refresh. Timezone changes will affect how dates and times are displayed throughout the application.
            </Typography>
          </Alert>
        </CardContent>
      </Card>
    </Box>
  );
};