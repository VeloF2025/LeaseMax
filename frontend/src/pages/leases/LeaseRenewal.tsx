// 🟢 WORKING: Comprehensive lease renewal management system

import React, { useState, useCallback, useMemo } from 'react';
import {
  Box,
  Grid,
  Paper,
  Typography,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Alert,
  Stepper,
  Step,
  StepLabel,
  StepContent,
  Avatar,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Divider,
  IconButton,
  Tooltip,
  LinearProgress,
  CircularProgress
} from '@mui/material';
import {
  Refresh,
  Schedule,
  TrendingUp,
  Email,
  Phone,
  CompareArrows,
  CheckCircle,
  Warning,
  CalendarToday,
  AttachMoney,
  Person,
  Home,
  Edit,
  Visibility,
  Send,
  History
} from '@mui/icons-material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, Controller } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { format, addDays, differenceInDays, isBefore } from 'date-fns';

import { leaseApi, renewalApi } from '@/services/api/leaseApi';
import { LeaseStatusBadge } from '@/components/leases/LeaseStatusBadge';
import { RenewalWidget } from '@/components/leases/RenewalWidget';
import type { Lease, LeaseRenewal, RenewalStatus } from '@/types';

const renewalOfferSchema = yup.object({
  newRent: yup.number().positive().required('New rent amount is required'),
  rentIncrease: yup.number().min(0).required('Rent increase is required'),
  newTermLength: yup.number().positive().required('New term length is required'),
  responseDeadline: yup.date().min(new Date(), 'Deadline must be in the future').required('Response deadline is required'),
  offerNotes: yup.string()
});

interface RenewalOfferData {
  newRent: number;
  rentIncrease: number;
  newTermLength: number;
  responseDeadline: Date | null;
  offerNotes: string;
}

const renewalSteps = [
  { label: 'Review Lease', description: 'Review current lease terms and tenant history' },
  { label: 'Create Offer', description: 'Set new rent and terms for renewal' },
  { label: 'Send Offer', description: 'Send renewal offer to tenant' },
  { label: 'Track Response', description: 'Monitor tenant response and negotiations' },
  { label: 'Complete Renewal', description: 'Finalize and execute new lease agreement' }
];

export const LeaseRenewal: React.FC = () => {
  const queryClient = useQueryClient();
  const [selectedLease, setSelectedLease] = useState<Lease | null>(null);
  const [renewalDialogOpen, setRenewalDialogOpen] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [bulkRenewalMode, setBulkRenewalMode] = useState(false);
  const [selectedLeases, setSelectedLeases] = useState<number[]>([]);

  // Form for renewal offer
  const { control, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm<RenewalOfferData>({
    resolver: yupResolver(renewalOfferSchema),
    defaultValues: {
      newRent: 0,
      rentIncrease: 0,
      newTermLength: 12,
      responseDeadline: null,
      offerNotes: ''
    }
  });

  const newRent = watch('newRent');
  const currentRent = selectedLease?.rent || 0;

  // Calculate rent increase percentage
  React.useEffect(() => {
    if (newRent && currentRent) {
      const increase = newRent - currentRent;
      setValue('rentIncrease', increase);
    }
  }, [newRent, currentRent, setValue]);

  // Fetch expiring leases
  const { data: expiringLeases, isLoading: expiringLoading } = useQuery({
    queryKey: ['expiring-leases'],
    queryFn: () => leaseApi.getLeases({
      filters: {
        status: ['active'],
        endDateFrom: format(new Date(), 'yyyy-MM-dd'),
        endDateTo: format(addDays(new Date(), 90), 'yyyy-MM-dd')
      },
      includeUnit: true,
      includeProperty: true,
      includeTenant: true,
      pageSize: 100
    }),
    select: (data) => data.results.sort((a, b) => 
      new Date(a.endDate).getTime() - new Date(b.endDate).getTime()
    )
  });

  // Fetch renewal history
  const { data: renewals, isLoading: renewalsLoading } = useQuery({
    queryKey: ['lease-renewals'],
    queryFn: () => renewalApi.getRenewals()
  });

  // Create renewal offer mutation
  const createRenewalMutation = useMutation({
    mutationFn: ({ leaseId, data }: { leaseId: number; data: RenewalOfferData }) => 
      renewalApi.createRenewalOffer(leaseId, {
        newRent: data.newRent,
        rentIncrease: data.rentIncrease,
        newTermLength: data.newTermLength,
        responseDeadline: data.responseDeadline!.toISOString(),
        offerTerms: {
          notes: data.offerNotes
        }
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lease-renewals'] });
      setRenewalDialogOpen(false);
      setActiveStep(0);
      reset();
    }
  });

  const handleCreateRenewal = useCallback((lease: Lease) => {
    setSelectedLease(lease);
    setValue('newRent', lease.rent * 1.03); // Default 3% increase
    setValue('newTermLength', lease.terms.duration);
    setValue('responseDeadline', addDays(new Date(), 30));
    setRenewalDialogOpen(true);
  }, [setValue]);

  const handleSubmitRenewal = useCallback(async (data: RenewalOfferData) => {
    if (!selectedLease) return;
    
    await createRenewalMutation.mutateAsync({
      leaseId: selectedLease.id,
      data
    });
  }, [selectedLease, createRenewalMutation]);

  const getDaysUntilExpiry = useCallback((endDate: string) => {
    return differenceInDays(new Date(endDate), new Date());
  }, []);

  const getExpiryUrgency = useCallback((endDate: string) => {
    const days = getDaysUntilExpiry(endDate);
    if (days <= 30) return 'error';
    if (days <= 60) return 'warning';
    return 'success';
  }, [getDaysUntilExpiry]);

  const renewalStats = useMemo(() => {
    const total = expiringLeases?.length || 0;
    const urgent = expiringLeases?.filter(lease => getDaysUntilExpiry(lease.endDate) <= 30).length || 0;
    const pending = renewals?.filter(renewal => renewal.status === 'pending').length || 0;
    const completed = renewals?.filter(renewal => renewal.status === 'completed').length || 0;
    
    return { total, urgent, pending, completed };
  }, [expiringLeases, renewals, getDaysUntilExpiry]);

  const renderRenewalDashboard = () => (
    <Grid container spacing={3} mb={4}>
      <Grid item xs={12} md={3}>
        <Card>
          <CardContent sx={{ textAlign: 'center' }}>
            <Schedule sx={{ fontSize: 40, color: 'primary.main', mb: 1 }} />
            <Typography variant="h4" fontWeight="bold">
              {renewalStats.total}
            </Typography>
            <Typography variant="body2" color="textSecondary">
              Expiring Soon
            </Typography>
          </CardContent>
        </Card>
      </Grid>

      <Grid item xs={12} md={3}>
        <Card>
          <CardContent sx={{ textAlign: 'center' }}>
            <Warning sx={{ fontSize: 40, color: 'error.main', mb: 1 }} />
            <Typography variant="h4" fontWeight="bold" color="error.main">
              {renewalStats.urgent}
            </Typography>
            <Typography variant="body2" color="textSecondary">
              Urgent (≤30 days)
            </Typography>
          </CardContent>
        </Card>
      </Grid>

      <Grid item xs={12} md={3}>
        <Card>
          <CardContent sx={{ textAlign: 'center' }}>
            <Schedule sx={{ fontSize: 40, color: 'warning.main', mb: 1 }} />
            <Typography variant="h4" fontWeight="bold" color="warning.main">
              {renewalStats.pending}
            </Typography>
            <Typography variant="body2" color="textSecondary">
              Pending Response
            </Typography>
          </CardContent>
        </Card>
      </Grid>

      <Grid item xs={12} md={3}>
        <Card>
          <CardContent sx={{ textAlign: 'center' }}>
            <CheckCircle sx={{ fontSize: 40, color: 'success.main', mb: 1 }} />
            <Typography variant="h4" fontWeight="bold" color="success.main">
              {renewalStats.completed}
            </Typography>
            <Typography variant="body2" color="textSecondary">
              Completed
            </Typography>
          </CardContent>
        </Card>
      </Grid>
    </Grid>
  );

  const renderExpiringLeases = () => (
    <Card>
      <CardHeader 
        title="Upcoming Lease Expirations"
        action={
          <Box display="flex" gap={1}>
            <Button
              variant="outlined"
              size="small"
              onClick={() => setBulkRenewalMode(!bulkRenewalMode)}
            >
              {bulkRenewalMode ? 'Cancel Bulk' : 'Bulk Actions'}
            </Button>
            {bulkRenewalMode && selectedLeases.length > 0 && (
              <Button
                variant="contained"
                size="small"
                startIcon={<Email />}
              >
                Send Renewals ({selectedLeases.length})
              </Button>
            )}
          </Box>
        }
      />
      <CardContent sx={{ p: 0 }}>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                {bulkRenewalMode && <TableCell padding="checkbox" />}
                <TableCell>Tenant</TableCell>
                <TableCell>Property</TableCell>
                <TableCell>Current Rent</TableCell>
                <TableCell>Expires</TableCell>
                <TableCell>Days Left</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {expiringLoading ? (
                <TableRow>
                  <TableCell colSpan={bulkRenewalMode ? 8 : 7} align="center">
                    <CircularProgress size={24} />
                  </TableCell>
                </TableRow>
              ) : expiringLeases?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={bulkRenewalMode ? 8 : 7} align="center">
                    <Alert severity="info">No leases expiring in the next 90 days</Alert>
                  </TableCell>
                </TableRow>
              ) : (
                expiringLeases?.map((lease) => {
                  const daysLeft = getDaysUntilExpiry(lease.endDate);
                  const urgency = getExpiryUrgency(lease.endDate);
                  
                  return (
                    <TableRow key={lease.id} hover>
                      {bulkRenewalMode && (
                        <TableCell padding="checkbox">
                          <input
                            type="checkbox"
                            checked={selectedLeases.includes(lease.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedLeases(prev => [...prev, lease.id]);
                              } else {
                                setSelectedLeases(prev => prev.filter(id => id !== lease.id));
                              }
                            }}
                          />
                        </TableCell>
                      )}
                      <TableCell>
                        <Box display="flex" alignItems="center" gap={2}>
                          <Avatar>
                            {lease.tenant.firstName.charAt(0)}{lease.tenant.lastName.charAt(0)}
                          </Avatar>
                          <Box>
                            <Typography variant="body2" fontWeight="medium">
                              {lease.tenant.firstName} {lease.tenant.lastName}
                            </Typography>
                            <Typography variant="caption" color="textSecondary">
                              {lease.tenant.email}
                            </Typography>
                          </Box>
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Box>
                          <Typography variant="body2">
                            {lease.unit?.property?.name}
                          </Typography>
                          <Typography variant="caption" color="textSecondary">
                            Unit {lease.unit?.unitNumber}
                          </Typography>
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" fontWeight="medium">
                          ${lease.rent.toLocaleString()}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">
                          {format(new Date(lease.endDate), 'MMM d, yyyy')}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={`${daysLeft} days`}
                          color={urgency}
                          size="small"
                        />
                      </TableCell>
                      <TableCell>
                        <LeaseStatusBadge status={lease.status} />
                      </TableCell>
                      <TableCell>
                        <Box display="flex" gap={1}>
                          <Tooltip title="View Lease">
                            <IconButton size="small" href={`/leases/${lease.id}`}>
                              <Visibility />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Create Renewal Offer">
                            <IconButton 
                              size="small"
                              onClick={() => handleCreateRenewal(lease)}
                              color="primary"
                            >
                              <Refresh />
                            </IconButton>
                          </Tooltip>
                        </Box>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </CardContent>
    </Card>
  );

  const renderRenewalHistory = () => (
    <Card>
      <CardHeader title="Recent Renewal Activity" />
      <CardContent>
        {renewalsLoading ? (
          <Box display="flex" justifyContent="center" p={3}>
            <CircularProgress />
          </Box>
        ) : renewals?.length === 0 ? (
          <Alert severity="info">No renewal activity yet</Alert>
        ) : (
          <List>
            {renewals?.slice(0, 5).map((renewal) => (
              <ListItem key={renewal.id} divider>
                <ListItemIcon>
                  <Refresh color={renewal.status === 'completed' ? 'success' : 'primary'} />
                </ListItemIcon>
                <ListItemText
                  primary={`Lease #${renewal.originalLeaseId} Renewal`}
                  secondary={
                    <Box>
                      <Typography variant="body2" color="textSecondary">
                        New Rent: ${renewal.newRent.toLocaleString()} 
                        ({renewal.rentIncreasePercentage > 0 ? '+' : ''}{renewal.rentIncreasePercentage.toFixed(1)}%)
                      </Typography>
                      <Typography variant="caption" color="textSecondary">
                        Offered {format(new Date(renewal.offerDate), 'MMM d, yyyy')}
                      </Typography>
                    </Box>
                  }
                />
                <Chip
                  label={renewal.status.replace('_', ' ').toUpperCase()}
                  color={
                    renewal.status === 'completed' ? 'success' :
                    renewal.status === 'pending' ? 'warning' :
                    renewal.status === 'rejected' ? 'error' : 'default'
                  }
                  size="small"
                />
              </ListItem>
            ))}
          </List>
        )}
      </CardContent>
    </Card>
  );

  const renderRenewalDialog = () => (
    <Dialog open={renewalDialogOpen} onClose={() => setRenewalDialogOpen(false)} maxWidth="md" fullWidth>
      <DialogTitle>
        Create Renewal Offer - Lease #{selectedLease?.id}
      </DialogTitle>
      <DialogContent>
        <Box mb={3}>
          <Alert severity="info">
            Current lease expires on {selectedLease && format(new Date(selectedLease.endDate), 'MMM d, yyyy')} 
            ({selectedLease && getDaysUntilExpiry(selectedLease.endDate)} days from now)
          </Alert>
        </Box>

        {selectedLease && (
          <Grid container spacing={3}>
            {/* Current Lease Info */}
            <Grid item xs={12} md={6}>
              <Typography variant="h6" gutterBottom>
                Current Lease Terms
              </Typography>
              <List dense>
                <ListItem>
                  <ListItemText primary="Current Rent" secondary={`$${selectedLease.rent.toLocaleString()}/month`} />
                </ListItem>
                <ListItem>
                  <ListItemText primary="Term Length" secondary={`${selectedLease.terms.duration} months`} />
                </ListItem>
                <ListItem>
                  <ListItemText primary="Security Deposit" secondary={`$${selectedLease.deposit.toLocaleString()}`} />
                </ListItem>
              </List>
            </Grid>

            {/* Renewal Terms Form */}
            <Grid item xs={12} md={6}>
              <Typography variant="h6" gutterBottom>
                Proposed Renewal Terms
              </Typography>
              <Grid container spacing={2}>
                <Grid item xs={12}>
                  <Controller
                    name="newRent"
                    control={control}
                    render={({ field, fieldState }) => (
                      <TextField
                        {...field}
                        fullWidth
                        label="New Monthly Rent"
                        type="number"
                        InputProps={{ startAdornment: '$' }}
                        error={!!fieldState.error}
                        helperText={fieldState.error?.message}
                      />
                    )}
                  />
                </Grid>

                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    label="Rent Increase"
                    value={`$${watch('rentIncrease').toLocaleString()} (${currentRent ? ((watch('rentIncrease') / currentRent) * 100).toFixed(1) : 0}%)`}
                    disabled
                    InputProps={{ 
                      startAdornment: watch('rentIncrease') >= 0 ? '+' : '',
                    }}
                  />
                </Grid>

                <Grid item xs={12}>
                  <Controller
                    name="newTermLength"
                    control={control}
                    render={({ field, fieldState }) => (
                      <FormControl fullWidth error={!!fieldState.error}>
                        <InputLabel>New Term Length</InputLabel>
                        <Select {...field} label="New Term Length">
                          <MenuItem value={6}>6 Months</MenuItem>
                          <MenuItem value={12}>12 Months</MenuItem>
                          <MenuItem value={24}>24 Months</MenuItem>
                        </Select>
                      </FormControl>
                    )}
                  />
                </Grid>

                <Grid item xs={12}>
                  <Controller
                    name="responseDeadline"
                    control={control}
                    render={({ field, fieldState }) => (
                      <DatePicker
                        {...field}
                        label="Response Deadline"
                        minDate={new Date()}
                        slotProps={{
                          textField: {
                            fullWidth: true,
                            error: !!fieldState.error,
                            helperText: fieldState.error?.message
                          }
                        }}
                      />
                    )}
                  />
                </Grid>

                <Grid item xs={12}>
                  <Controller
                    name="offerNotes"
                    control={control}
                    render={({ field }) => (
                      <TextField
                        {...field}
                        fullWidth
                        label="Additional Notes"
                        multiline
                        rows={3}
                        placeholder="Any special terms or notes for the renewal offer..."
                      />
                    )}
                  />
                </Grid>
              </Grid>
            </Grid>
          </Grid>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={() => setRenewalDialogOpen(false)}>
          Cancel
        </Button>
        <Button 
          onClick={handleSubmit(handleSubmitRenewal)}
          variant="contained"
          disabled={createRenewalMutation.isLoading}
          startIcon={createRenewalMutation.isLoading ? <CircularProgress size={20} /> : <Send />}
        >
          Send Renewal Offer
        </Button>
      </DialogActions>
    </Dialog>
  );

  return (
    <Box p={3}>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" component="h1" fontWeight="bold">
          Lease Renewals
        </Typography>
        <Button variant="contained" startIcon={<TrendingUp />}>
          Renewal Analytics
        </Button>
      </Box>

      {renderRenewalDashboard()}

      <Grid container spacing={3}>
        <Grid item xs={12} md={8}>
          {renderExpiringLeases()}
        </Grid>
        
        <Grid item xs={12} md={4}>
          {renderRenewalHistory()}
        </Grid>
      </Grid>

      {renderRenewalDialog()}
    </Box>
  );
};