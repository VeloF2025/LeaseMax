// 🟢 WORKING: Notification Settings page for user preferences
import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  Grid,
  Card,
  CardContent,
  Switch,
  FormControlLabel,
  TextField,
  Button,
  Divider,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  IconButton,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Alert,
  CircularProgress,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  TimePicker,
} from '@mui/material';
import {
  Notifications as NotificationsIcon,
  Email as EmailIcon,
  Sms as SmsIcon,
  PhoneAndroid as PushIcon,
  Language as InAppIcon,
  Add as AddIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  Verified as VerifiedIcon,
  Warning as WarningIcon,
  Schedule as ScheduleIcon,
  VolumeUp as SoundIcon,
  ExpandMore as ExpandMoreIcon,
  Save as SaveIcon,
  Test as TestIcon,
} from '@mui/icons-material';
import { TimePicker } from '@mui/x-date-pickers/TimePicker';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';

import { NotificationPreferences } from '../../types/communications';
import { notificationService, NotificationChannel, CreateChannelRequest } from '../../services/notification.service';

interface ChannelDialogData extends CreateChannelRequest {
  id?: string;
}

const NotificationSettings: React.FC = () => {
  const [preferences, setPreferences] = useState<NotificationPreferences | null>(null);
  const [channels, setChannels] = useState<NotificationChannel[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Channel management
  const [showChannelDialog, setShowChannelDialog] = useState(false);
  const [editingChannel, setEditingChannel] = useState<NotificationChannel | null>(null);
  const [channelData, setChannelData] = useState<ChannelDialogData>({
    channel_type: 'email',
    destination: '',
    timezone: 'UTC',
  });

  // Verification
  const [verificationDialog, setVerificationDialog] = useState<{
    channel: NotificationChannel | null;
    code: string;
  }>({ channel: null, code: '' });

  const loadSettings = async () => {
    try {
      setLoading(true);
      setError(null);

      const [prefsResponse, channelsResponse] = await Promise.all([
        notificationService.getPreferences(),
        notificationService.getChannels(),
      ]);

      setPreferences(prefsResponse);
      setChannels(channelsResponse);

    } catch (err: any) {
      setError(err.message || 'Failed to load notification settings');
    } finally {
      setLoading(false);
    }
  };

  const savePreferences = async () => {
    if (!preferences) return;

    try {
      setSaving(true);
      setError(null);

      await notificationService.updatePreferences(preferences);
      setSuccess('Preferences saved successfully');

    } catch (err: any) {
      setError(err.message || 'Failed to save preferences');
    } finally {
      setSaving(false);
    }
  };

  const handleChannelCreate = async () => {
    try {
      if (!channelData.destination.trim()) {
        setError('Destination is required');
        return;
      }

      if (editingChannel) {
        const updatedChannel = await notificationService.updateChannel(
          editingChannel.id,
          channelData
        );
        setChannels(prev => 
          prev.map(c => c.id === editingChannel.id ? updatedChannel : c)
        );
        setSuccess('Channel updated successfully');
      } else {
        const newChannel = await notificationService.createChannel(channelData);
        setChannels(prev => [...prev, newChannel]);
        setSuccess('Channel created successfully');
      }

      setShowChannelDialog(false);
      resetChannelData();

    } catch (err: any) {
      setError(err.message || 'Failed to save channel');
    }
  };

  const handleChannelDelete = async (channelId: string) => {
    if (!confirm('Are you sure you want to delete this notification channel?')) return;

    try {
      await notificationService.deleteChannel(channelId);
      setChannels(prev => prev.filter(c => c.id !== channelId));
      setSuccess('Channel deleted successfully');
    } catch (err: any) {
      setError(err.message || 'Failed to delete channel');
    }
  };

  const handleVerifyChannel = async () => {
    if (!verificationDialog.channel || !verificationDialog.code.trim()) return;

    try {
      await notificationService.verifyChannel(
        verificationDialog.channel.id,
        verificationDialog.code
      );
      
      setChannels(prev =>
        prev.map(c =>
          c.id === verificationDialog.channel?.id
            ? { ...c, is_verified: true }
            : c
        )
      );
      
      setVerificationDialog({ channel: null, code: '' });
      setSuccess('Channel verified successfully');

    } catch (err: any) {
      setError(err.message || 'Verification failed');
    }
  };

  const handleResendVerification = async (channel: NotificationChannel) => {
    try {
      await notificationService.resendVerification(channel.id);
      setSuccess('Verification code sent');
    } catch (err: any) {
      setError(err.message || 'Failed to send verification code');
    }
  };

  const handleTestChannel = async (channel: NotificationChannel) => {
    try {
      const testMessage = `Test notification from LeaseMax at ${new Date().toLocaleString()}`;
      await notificationService.testNotification(channel.id, testMessage);
      setSuccess('Test notification sent');
    } catch (err: any) {
      setError(err.message || 'Failed to send test notification');
    }
  };

  const resetChannelData = () => {
    setChannelData({
      channel_type: 'email',
      destination: '',
      timezone: 'UTC',
    });
    setEditingChannel(null);
  };

  const updatePreference = <K extends keyof NotificationPreferences>(
    category: K,
    field: keyof NotificationPreferences[K],
    value: any
  ) => {
    if (!preferences) return;
    
    setPreferences({
      ...preferences,
      [category]: {
        ...preferences[category],
        [field]: value,
      },
    });
  };

  const getChannelIcon = (type: string) => {
    switch (type) {
      case 'email': return <EmailIcon />;
      case 'sms': return <SmsIcon />;
      case 'push': return <PushIcon />;
      case 'in_app': return <InAppIcon />;
      default: return <NotificationsIcon />;
    }
  };

  const renderChannelItem = (channel: NotificationChannel) => (
    <ListItem
      key={channel.id}
      secondaryAction={
        <Box>
          {!channel.is_verified && (
            <Button
              size="small"
              onClick={() => setVerificationDialog({ channel, code: '' })}
              startIcon={<WarningIcon />}
              color="warning"
              sx={{ mr: 1 }}
            >
              Verify
            </Button>
          )}
          <IconButton
            onClick={() => handleTestChannel(channel)}
            disabled={!channel.is_verified}
          >
            <TestIcon />
          </IconButton>
          <IconButton
            onClick={() => {
              setEditingChannel(channel);
              setChannelData({
                channel_type: channel.channel_type,
                destination: channel.destination,
                preferences: channel.preferences,
                quiet_hours_start: channel.quiet_hours_start,
                quiet_hours_end: channel.quiet_hours_end,
                timezone: channel.timezone,
              });
              setShowChannelDialog(true);
            }}
          >
            <EditIcon />
          </IconButton>
          <IconButton
            onClick={() => handleChannelDelete(channel.id)}
            color="error"
          >
            <DeleteIcon />
          </IconButton>
        </Box>
      }
    >
      <ListItemIcon>
        {getChannelIcon(channel.channel_type)}
      </ListItemIcon>
      <ListItemText
        primary={
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="body1" sx={{ textTransform: 'capitalize' }}>
              {channel.channel_type}
            </Typography>
            {channel.is_primary && (
              <Chip label="Primary" size="small" color="primary" />
            )}
            {channel.is_verified ? (
              <Chip
                label="Verified"
                size="small"
                color="success"
                icon={<VerifiedIcon />}
              />
            ) : (
              <Chip
                label="Unverified"
                size="small"
                color="warning"
                icon={<WarningIcon />}
              />
            )}
            {!channel.is_active && (
              <Chip label="Disabled" size="small" color="default" />
            )}
          </Box>
        }
        secondary={channel.destination}
      />
    </ListItem>
  );

  const renderChannelDialog = () => (
    <Dialog
      open={showChannelDialog}
      onClose={() => setShowChannelDialog(false)}
      maxWidth="sm"
      fullWidth
    >
      <DialogTitle>
        {editingChannel ? 'Edit Notification Channel' : 'Add Notification Channel'}
      </DialogTitle>
      <DialogContent>
        <Grid container spacing={2}>
          <Grid item xs={12}>
            <FormControl fullWidth margin="dense">
              <InputLabel>Channel Type</InputLabel>
              <Select
                value={channelData.channel_type}
                onChange={(e) => setChannelData(prev => ({
                  ...prev,
                  channel_type: e.target.value as any
                }))}
                label="Channel Type"
              >
                <MenuItem value="email">
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <EmailIcon />
                    Email
                  </Box>
                </MenuItem>
                <MenuItem value="sms">
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <SmsIcon />
                    SMS
                  </Box>
                </MenuItem>
                <MenuItem value="push">
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <PushIcon />
                    Push Notification
                  </Box>
                </MenuItem>
                <MenuItem value="in_app">
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <InAppIcon />
                    In-App
                  </Box>
                </MenuItem>
              </Select>
            </FormControl>
          </Grid>

          <Grid item xs={12}>
            <TextField
              fullWidth
              label={
                channelData.channel_type === 'email' ? 'Email Address' :
                channelData.channel_type === 'sms' ? 'Phone Number' :
                channelData.channel_type === 'push' ? 'Device Token' :
                'Destination'
              }
              value={channelData.destination}
              onChange={(e) => setChannelData(prev => ({
                ...prev,
                destination: e.target.value
              }))}
              margin="dense"
              placeholder={
                channelData.channel_type === 'email' ? 'user@example.com' :
                channelData.channel_type === 'sms' ? '+1234567890' :
                'Enter destination...'
              }
            />
          </Grid>

          <Grid item xs={12}>
            <Accordion>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <ScheduleIcon sx={{ mr: 1 }} />
                <Typography>Quiet Hours</Typography>
              </AccordionSummary>
              <AccordionDetails>
                <Grid container spacing={2}>
                  <Grid item xs={6}>
                    <LocalizationProvider dateAdapter={AdapterDateFns}>
                      <TimePicker
                        label="Quiet Start"
                        value={channelData.quiet_hours_start ? new Date(`1970-01-01T${channelData.quiet_hours_start}`) : null}
                        onChange={(time) => {
                          if (time) {
                            const timeStr = time.toTimeString().split(' ')[0].slice(0, 5);
                            setChannelData(prev => ({ ...prev, quiet_hours_start: timeStr }));
                          }
                        }}
                        renderInput={(params) => <TextField {...params} fullWidth size="small" />}
                      />
                    </LocalizationProvider>
                  </Grid>
                  <Grid item xs={6}>
                    <LocalizationProvider dateAdapter={AdapterDateFns}>
                      <TimePicker
                        label="Quiet End"
                        value={channelData.quiet_hours_end ? new Date(`1970-01-01T${channelData.quiet_hours_end}`) : null}
                        onChange={(time) => {
                          if (time) {
                            const timeStr = time.toTimeString().split(' ')[0].slice(0, 5);
                            setChannelData(prev => ({ ...prev, quiet_hours_end: timeStr }));
                          }
                        }}
                        renderInput={(params) => <TextField {...params} fullWidth size="small" />}
                      />
                    </LocalizationProvider>
                  </Grid>
                  <Grid item xs={12}>
                    <TextField
                      fullWidth
                      select
                      label="Timezone"
                      value={channelData.timezone}
                      onChange={(e) => setChannelData(prev => ({ ...prev, timezone: e.target.value }))}
                      size="small"
                    >
                      <MenuItem value="UTC">UTC</MenuItem>
                      <MenuItem value="America/New_York">Eastern Time</MenuItem>
                      <MenuItem value="America/Chicago">Central Time</MenuItem>
                      <MenuItem value="America/Denver">Mountain Time</MenuItem>
                      <MenuItem value="America/Los_Angeles">Pacific Time</MenuItem>
                    </TextField>
                  </Grid>
                </Grid>
              </AccordionDetails>
            </Accordion>
          </Grid>
        </Grid>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => setShowChannelDialog(false)}>Cancel</Button>
        <Button
          onClick={handleChannelCreate}
          variant="contained"
          disabled={!channelData.destination.trim()}
        >
          {editingChannel ? 'Update' : 'Add'} Channel
        </Button>
      </DialogActions>
    </Dialog>
  );

  const renderVerificationDialog = () => (
    <Dialog
      open={Boolean(verificationDialog.channel)}
      onClose={() => setVerificationDialog({ channel: null, code: '' })}
    >
      <DialogTitle>Verify Channel</DialogTitle>
      <DialogContent>
        <Typography variant="body2" sx={{ mb: 2 }}>
          Enter the verification code sent to {verificationDialog.channel?.destination}
        </Typography>
        <TextField
          fullWidth
          label="Verification Code"
          value={verificationDialog.code}
          onChange={(e) => setVerificationDialog(prev => ({
            ...prev,
            code: e.target.value
          }))}
          margin="dense"
        />
      </DialogContent>
      <DialogActions>
        <Button
          onClick={() => handleResendVerification(verificationDialog.channel!)}
        >
          Resend Code
        </Button>
        <Button onClick={() => setVerificationDialog({ channel: null, code: '' })}>
          Cancel
        </Button>
        <Button
          onClick={handleVerifyChannel}
          variant="contained"
          disabled={!verificationDialog.code.trim()}
        >
          Verify
        </Button>
      </DialogActions>
    </Dialog>
  );

  useEffect(() => {
    loadSettings();
  }, []);

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 400 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns}>
      <Box sx={{ p: 3, maxWidth: 1000, mx: 'auto' }}>
        {/* Header */}
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
          <Typography variant="h4" component="h1">
            Notification Settings
          </Typography>
          <Button
            variant="contained"
            startIcon={saving ? <CircularProgress size={16} /> : <SaveIcon />}
            onClick={savePreferences}
            disabled={saving}
          >
            Save Preferences
          </Button>
        </Box>

        {/* Alerts */}
        {error && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
            {error}
          </Alert>
        )}
        {success && (
          <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess(null)}>
            {success}
          </Alert>
        )}

        <Grid container spacing={3}>
          {/* Notification Channels */}
          <Grid item xs={12} md={6}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                  <Typography variant="h6">
                    Notification Channels
                  </Typography>
                  <Button
                    startIcon={<AddIcon />}
                    onClick={() => {
                      resetChannelData();
                      setShowChannelDialog(true);
                    }}
                  >
                    Add Channel
                  </Button>
                </Box>
                <List>
                  {channels.map(renderChannelItem)}
                </List>
                {channels.length === 0 && (
                  <Typography variant="body2" color="text.secondary" textAlign="center" sx={{ py: 4 }}>
                    No notification channels configured.
                    Add your first channel to receive notifications.
                  </Typography>
                )}
              </CardContent>
            </Card>
          </Grid>

          {/* Notification Preferences */}
          <Grid item xs={12} md={6}>
            {preferences && (
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Notification Preferences
                  </Typography>

                  {/* Email Preferences */}
                  <Accordion defaultExpanded>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                      <EmailIcon sx={{ mr: 1 }} />
                      <Typography>Email Notifications</Typography>
                    </AccordionSummary>
                    <AccordionDetails>
                      <FormControlLabel
                        control={
                          <Switch
                            checked={preferences.email.enabled}
                            onChange={(e) => updatePreference('email', 'enabled', e.target.checked)}
                          />
                        }
                        label="Enable email notifications"
                      />
                      {preferences.email.enabled && (
                        <Box sx={{ ml: 3, mt: 1 }}>
                          <FormControlLabel
                            control={
                              <Switch
                                checked={preferences.email.newMessages}
                                onChange={(e) => updatePreference('email', 'newMessages', e.target.checked)}
                              />
                            }
                            label="New messages"
                          />
                          <FormControlLabel
                            control={
                              <Switch
                                checked={preferences.email.maintenanceUpdates}
                                onChange={(e) => updatePreference('email', 'maintenanceUpdates', e.target.checked)}
                              />
                            }
                            label="Maintenance updates"
                          />
                          <FormControlLabel
                            control={
                              <Switch
                                checked={preferences.email.paymentReminders}
                                onChange={(e) => updatePreference('email', 'paymentReminders', e.target.checked)}
                              />
                            }
                            label="Payment reminders"
                          />
                          <FormControlLabel
                            control={
                              <Switch
                                checked={preferences.email.leaseExpiry}
                                onChange={(e) => updatePreference('email', 'leaseExpiry', e.target.checked)}
                              />
                            }
                            label="Lease expiry"
                          />
                          <FormControlLabel
                            control={
                              <Switch
                                checked={preferences.email.emergencyAlerts}
                                onChange={(e) => updatePreference('email', 'emergencyAlerts', e.target.checked)}
                              />
                            }
                            label="Emergency alerts"
                          />
                        </Box>
                      )}
                    </AccordionDetails>
                  </Accordion>

                  {/* Push Preferences */}
                  <Accordion>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                      <PushIcon sx={{ mr: 1 }} />
                      <Typography>Push Notifications</Typography>
                    </AccordionSummary>
                    <AccordionDetails>
                      <FormControlLabel
                        control={
                          <Switch
                            checked={preferences.push.enabled}
                            onChange={(e) => updatePreference('push', 'enabled', e.target.checked)}
                          />
                        }
                        label="Enable push notifications"
                      />
                      {preferences.push.enabled && (
                        <Box sx={{ ml: 3, mt: 1 }}>
                          <FormControlLabel
                            control={
                              <Switch
                                checked={preferences.push.newMessages}
                                onChange={(e) => updatePreference('push', 'newMessages', e.target.checked)}
                              />
                            }
                            label="New messages"
                          />
                          <FormControlLabel
                            control={
                              <Switch
                                checked={preferences.push.maintenanceUpdates}
                                onChange={(e) => updatePreference('push', 'maintenanceUpdates', e.target.checked)}
                              />
                            }
                            label="Maintenance updates"
                          />
                          <FormControlLabel
                            control={
                              <Switch
                                checked={preferences.push.paymentReminders}
                                onChange={(e) => updatePreference('push', 'paymentReminders', e.target.checked)}
                              />
                            }
                            label="Payment reminders"
                          />
                          <FormControlLabel
                            control={
                              <Switch
                                checked={preferences.push.emergencyAlerts}
                                onChange={(e) => updatePreference('push', 'emergencyAlerts', e.target.checked)}
                              />
                            }
                            label="Emergency alerts"
                          />
                        </Box>
                      )}
                    </AccordionDetails>
                  </Accordion>

                  {/* SMS Preferences */}
                  <Accordion>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                      <SmsIcon sx={{ mr: 1 }} />
                      <Typography>SMS Notifications</Typography>
                    </AccordionSummary>
                    <AccordionDetails>
                      <FormControlLabel
                        control={
                          <Switch
                            checked={preferences.sms.enabled}
                            onChange={(e) => updatePreference('sms', 'enabled', e.target.checked)}
                          />
                        }
                        label="Enable SMS notifications"
                      />
                      {preferences.sms.enabled && (
                        <Box sx={{ ml: 3, mt: 1 }}>
                          <FormControlLabel
                            control={
                              <Switch
                                checked={preferences.sms.emergencyAlerts}
                                onChange={(e) => updatePreference('sms', 'emergencyAlerts', e.target.checked)}
                              />
                            }
                            label="Emergency alerts"
                          />
                          <FormControlLabel
                            control={
                              <Switch
                                checked={preferences.sms.paymentReminders}
                                onChange={(e) => updatePreference('sms', 'paymentReminders', e.target.checked)}
                              />
                            }
                            label="Payment reminders"
                          />
                        </Box>
                      )}
                    </AccordionDetails>
                  </Accordion>

                  {/* In-App Preferences */}
                  <Accordion>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                      <InAppIcon sx={{ mr: 1 }} />
                      <Typography>In-App Notifications</Typography>
                    </AccordionSummary>
                    <AccordionDetails>
                      <FormControlLabel
                        control={
                          <Switch
                            checked={preferences.inApp.enabled}
                            onChange={(e) => updatePreference('inApp', 'enabled', e.target.checked)}
                          />
                        }
                        label="Enable in-app notifications"
                      />
                      {preferences.inApp.enabled && (
                        <Box sx={{ ml: 3, mt: 1 }}>
                          <FormControlLabel
                            control={
                              <Switch
                                checked={preferences.inApp.sound}
                                onChange={(e) => updatePreference('inApp', 'sound', e.target.checked)}
                              />
                            }
                            label="Play sound"
                          />
                          <FormControlLabel
                            control={
                              <Switch
                                checked={preferences.inApp.desktop}
                                onChange={(e) => updatePreference('inApp', 'desktop', e.target.checked)}
                              />
                            }
                            label="Desktop notifications"
                          />
                        </Box>
                      )}
                    </AccordionDetails>
                  </Accordion>
                </CardContent>
              </Card>
            )}
          </Grid>
        </Grid>

        {renderChannelDialog()}
        {renderVerificationDialog()}
      </Box>
    </LocalizationProvider>
  );
};

export default NotificationSettings;