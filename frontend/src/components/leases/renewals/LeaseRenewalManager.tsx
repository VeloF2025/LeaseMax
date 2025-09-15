// 🟢 WORKING: Lease Renewal Management System with automated notifications

import React, { useState, useMemo } from 'react';
import {
  Box,
  Card,
  CardContent,
  CardHeader,
  Grid,
  Typography,
  Button,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Alert,
  IconButton,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  ListItemSecondaryAction,
  Divider,
  Avatar,
  Stepper,
  Step,
  StepLabel,
  StepContent,
  LinearProgress,
  useTheme,
  alpha
} from '@mui/material';
import {
  Add,
  Edit,
  Delete,
  Send,
  CheckCircle,
  Schedule,
  Warning,
  TrendingUp,
  TrendingDown,
  AttachMoney,
  CalendarToday,
  Person,
  Home,
  Email,
  Refresh,
  AutoRenew,
  Timeline,
  Notifications
} from '@mui/icons-material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { useForm, Controller } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { format, addDays, addMonths, differenceInDays } from 'date-fns';
import {
  useRenewals,
  useCreateRenewalOffer,
  useLeases
} from '@/hooks/api/useLeases';
import type {
  LeaseRenewal,
  RenewalStatus,
  RenewalDecision,
  Lease
} from '@/types';

const renewalSchema = yup.object({
  newRent: yup.number().positive().required('New rent amount is required'),
  rentIncrease: yup.number().min(0).required('Rent increase is required'),
  newTermLength: yup.number().positive().required('Term length is required'),
  responseDeadline: yup.date().required('Response deadline is required'),
  specialConditions: yup.array().of(yup.string()),
  amenityChanges: yup.array().of(yup.string()),
  policyUpdates: yup.array().of(yup.string())
});

interface RenewalOfferDialogProps {
  open: boolean;
  onClose: () => void;
  lease: Lease;
  onSubmit: (data: any) => void;
}

const RenewalOfferDialog: React.FC<RenewalOfferDialogProps> = ({
  open,
  onClose,
  lease,
  onSubmit
}) => {
  const [newRent, setNewRent] = useState(lease.rent);
  const [termLength, setTermLength] = useState(12);
  const [responseDeadline, setResponseDeadline] = useState(addDays(new Date(), 30));
  const [conditions, setConditions] = useState<string[]>([]);
  const [newCondition, setNewCondition] = useState('');

  const rentIncrease = newRent - lease.rent;
  const rentIncreasePercentage = (rentIncrease / lease.rent) * 100;

  const handleSubmit = () => {
    const renewalData = {
      newRent,
      rentIncrease,
      rentIncreasePercentage,
      newTermLength: termLength,
      responseDeadline: responseDeadline.toISOString(),
      offerTerms: {
        rentIncrease,
        termLength,
        specialConditions: conditions
      }
    };
    onSubmit(renewalData);
    onClose();
  };

  const addCondition = () => {
    if (newCondition.trim()) {
      setConditions(prev => [...prev, newCondition.trim()]);
      setNewCondition('');
    }
  };

  const removeCondition = (index: number) => {
    setConditions(prev => prev.filter((_, i) => i !== index));
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>Create Renewal Offer</DialogTitle>
      <DialogContent>
        <Grid container spacing={3}>
          {/* Lease Summary */}
          <Grid item xs={12}>
            <Card variant="outlined" sx={{ mb: 2 }}>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Current Lease Details
                </Typography>
                <Grid container spacing={2}>
                  <Grid item xs={6}>
                    <Typography variant="body2" color="text.secondary">
                      Current Rent
                    </Typography>
                    <Typography variant="h6">
                      ${lease.rent.toFixed(2)}/month
                    </Typography>
                  </Grid>
                  <Grid item xs={6}>
                    <Typography variant="body2" color="text.secondary">
                      Lease End Date
                    </Typography>
                    <Typography variant="body1">
                      {format(new Date(lease.endDate), 'MMM dd, yyyy')}
                    </Typography>
                  </Grid>
                </Grid>
              </CardContent>
            </Card>
          </Grid>

          {/* New Rent */}
          <Grid item xs={12} sm={6}>
            <TextField
              fullWidth
              label="New Monthly Rent"
              type="number"
              value={newRent}
              onChange={(e) => setNewRent(Number(e.target.value))}
              InputProps={{ startAdornment: '$' }}
              helperText={
                rentIncrease > 0 
                  ? `Increase: $${rentIncrease.toFixed(2)} (${rentIncreasePercentage.toFixed(1)}%)`
                  : rentIncrease < 0
                  ? `Decrease: $${Math.abs(rentIncrease).toFixed(2)} (${Math.abs(rentIncreasePercentage).toFixed(1)}%)`
                  : 'No change'
              }
            />
          </Grid>

          {/* Term Length */}
          <Grid item xs={12} sm={6}>
            <FormControl fullWidth>
              <InputLabel>Term Length (Months)</InputLabel>
              <Select
                value={termLength}
                label="Term Length (Months)"
                onChange={(e) => setTermLength(Number(e.target.value))}
              >
                <MenuItem value={6}>6 Months</MenuItem>
                <MenuItem value={12}>12 Months</MenuItem>
                <MenuItem value={18}>18 Months</MenuItem>
                <MenuItem value={24}>24 Months</MenuItem>
              </Select>
            </FormControl>
          </Grid>

          {/* Response Deadline */}
          <Grid item xs={12} sm={6}>
            <DatePicker
              label="Response Deadline"
              value={responseDeadline}
              onChange={(date) => setResponseDeadline(date || new Date())}
              slotProps={{
                textField: {
                  fullWidth: true,
                  helperText: `${differenceInDays(responseDeadline, new Date())} days from now`
                }
              }}
            />
          </Grid>

          {/* Special Conditions */}
          <Grid item xs={12}>
            <Typography variant="h6" gutterBottom>
              Special Conditions
            </Typography>
            <Box display="flex" gap={1} mb={2}>
              <TextField
                fullWidth
                size="small"
                placeholder="Add special condition"
                value={newCondition}
                onChange={(e) => setNewCondition(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && addCondition()}
              />
              <Button variant="outlined" onClick={addCondition}>
                Add
              </Button>
            </Box>
            {conditions.length > 0 && (
              <List dense>
                {conditions.map((condition, index) => (
                  <ListItem key={index}>
                    <ListItemText primary={condition} />
                    <ListItemSecondaryAction>
                      <IconButton
                        size="small"
                        onClick={() => removeCondition(index)}
                      >
                        <Delete />
                      </IconButton>
                    </ListItemSecondaryAction>
                  </ListItem>
                ))}
              </List>
            )}
          </Grid>
        </Grid>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          onClick={handleSubmit}
          startIcon={<Send />}
        >
          Send Renewal Offer
        </Button>
      </DialogActions>
    </Dialog>
  );
};

interface RenewalTimelineProps {
  renewal: LeaseRenewal;
}

const RenewalTimeline: React.FC<RenewalTimelineProps> = ({ renewal }) => {
  const steps = [
    { label: 'Offer Created', completed: true, date: renewal.offerDate },
    { label: 'Offer Sent', completed: renewal.status !== 'pending_offer', date: renewal.offerDate },
    { label: 'Tenant Response', completed: renewal.tenantResponse !== undefined, date: renewal.tenantResponse?.responseDate },
    { label: 'Completed', completed: renewal.status === 'completed', date: renewal.status === 'completed' ? renewal.updatedAt : undefined }
  ];

  return (
    <Stepper orientation="vertical" sx={{ mt: 2 }}>
      {steps.map((step, index) => (
        <Step key={step.label} completed={step.completed}>
          <StepLabel>
            <Box>
              <Typography variant="body1">{step.label}</Typography>
              {step.date && (
                <Typography variant="caption" color="text.secondary">
                  {format(new Date(step.date), 'MMM dd, yyyy HH:mm')}
                </Typography>
              )}
            </Box>
          </StepLabel>
        </Step>
      ))}
    </Stepper>
  );
};

interface LeaseRenewalManagerProps {
  propertyId?: number;
}

export const LeaseRenewalManager: React.FC<LeaseRenewalManagerProps> = ({ propertyId }) => {
  const theme = useTheme();
  const [selectedLease, setSelectedLease] = useState<Lease | null>(null);
  const [offerDialogOpen, setOfferDialogOpen] = useState(false);
  const [timelineDialogOpen, setTimelineDialogOpen] = useState(false);
  const [selectedRenewal, setSelectedRenewal] = useState<LeaseRenewal | null>(null);

  const { data: leases } = useLeases({
    filters: { status: ['active'] },
    includeUnit: true,
    includeProperty: true,
    includeTenant: true
  });
  
  const { data: renewals } = useRenewals();
  const createRenewalOffer = useCreateRenewalOffer();

  // Filter leases expiring soon (next 90 days)
  const expiringLeases = useMemo(() => {
    if (!leases?.results) return [];
    
    const now = new Date();
    const ninetyDaysFromNow = addDays(now, 90);
    
    return leases.results.filter(lease => {
      const endDate = new Date(lease.endDate);
      return endDate >= now && endDate <= ninetyDaysFromNow;
    });
  }, [leases?.results]);

  const getStatusColor = (status: RenewalStatus) => {
    switch (status) {
      case 'completed': return 'success';
      case 'accepted': return 'success';
      case 'rejected': return 'error';
      case 'expired': return 'error';
      case 'counter_offered': return 'warning';
      case 'tenant_reviewing': return 'info';
      default: return 'default';
    }
  };

  const getStatusIcon = (status: RenewalStatus) => {
    switch (status) {
      case 'completed': return <CheckCircle />;
      case 'accepted': return <CheckCircle />;
      case 'rejected': return <Warning />;
      case 'expired': return <Schedule />;
      default: return <Schedule />;
    }
  };

  const handleCreateRenewalOffer = async (renewalData: any) => {
    if (!selectedLease) return;

    try {
      await createRenewalOffer.mutateAsync({
        leaseId: selectedLease.id,
        renewalData
      });
      setOfferDialogOpen(false);
      setSelectedLease(null);
    } catch (error) {
      console.error('Failed to create renewal offer:', error);
    }
  };

  const getDaysUntilExpiration = (endDate: string) => {
    return differenceInDays(new Date(endDate), new Date());
  };

  return (
    <Box>
      <Grid container spacing={3}>
        {/* Summary Cards */}
        <Grid item xs={12} md={4}>
          <Card elevation={2}>
            <CardContent>
              <Box display="flex" alignItems="center">
                <Avatar sx={{ bgcolor: theme.palette.warning.main, mr: 2 }}>
                  <Schedule />
                </Avatar>
                <Box>
                  <Typography variant="h4" component="div">
                    {expiringLeases.length}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Expiring Soon
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={4}>
          <Card elevation={2}>
            <CardContent>
              <Box display="flex" alignItems="center">
                <Avatar sx={{ bgcolor: theme.palette.info.main, mr: 2 }}>
                  <AutoRenew />
                </Avatar>
                <Box>
                  <Typography variant="h4" component="div">
                    {renewals?.filter(r => r.status === 'offer_sent').length || 0}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Pending Responses
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={4}>
          <Card elevation={2}>
            <CardContent>
              <Box display="flex" alignItems="center">
                <Avatar sx={{ bgcolor: theme.palette.success.main, mr: 2 }}>
                  <CheckCircle />
                </Avatar>
                <Box>
                  <Typography variant="h4" component="div">
                    {renewals?.filter(r => r.status === 'completed').length || 0}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Completed
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Grid container spacing={3} sx={{ mt: 1 }}>
        {/* Leases Expiring Soon */}
        <Grid item xs={12} lg={6}>
          <Card elevation={2}>
            <CardHeader
              title="Leases Expiring Soon"
              subheader="Next 90 days"
              action={
                <Button
                  variant="outlined"
                  startIcon={<Refresh />}
                  size="small"
                >
                  Refresh
                </Button>
              }
            />
            <CardContent>
              {expiringLeases.length === 0 ? (
                <Alert severity="info">
                  No leases expiring in the next 90 days.
                </Alert>
              ) : (
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Tenant</TableCell>
                        <TableCell>Property</TableCell>
                        <TableCell>Days Left</TableCell>
                        <TableCell>Actions</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {expiringLeases.map((lease) => {
                        const daysLeft = getDaysUntilExpiration(lease.endDate);
                        return (
                          <TableRow key={lease.id}>
                            <TableCell>
                              <Box display="flex" alignItems="center">
                                <Avatar sx={{ width: 32, height: 32, mr: 1 }}>
                                  <Person />
                                </Avatar>
                                <Box>
                                  <Typography variant="body2">
                                    {lease.tenant?.name || 'N/A'}
                                  </Typography>
                                  <Typography variant="caption" color="text.secondary">
                                    ${lease.rent}/mo
                                  </Typography>
                                </Box>
                              </Box>
                            </TableCell>
                            <TableCell>
                              <Typography variant="body2" noWrap>
                                {/* Property info would come from lease data */}
                                Unit {lease.unitId}
                              </Typography>
                            </TableCell>
                            <TableCell>
                              <Chip
                                label={`${daysLeft} days`}
                                size="small"
                                color={daysLeft <= 30 ? 'error' : daysLeft <= 60 ? 'warning' : 'default'}
                              />
                            </TableCell>
                            <TableCell>
                              <Button
                                size="small"
                                variant="outlined"
                                onClick={() => {
                                  setSelectedLease(lease);
                                  setOfferDialogOpen(true);
                                }}
                              >
                                Create Offer
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Active Renewals */}
        <Grid item xs={12} lg={6}>
          <Card elevation={2}>
            <CardHeader
              title="Active Renewal Offers"
              action={
                <Button
                  variant="outlined"
                  startIcon={<Timeline />}
                  size="small"
                >
                  View All
                </Button>
              }
            />
            <CardContent>
              {!renewals || renewals.length === 0 ? (
                <Alert severity="info">
                  No active renewal offers.
                </Alert>
              ) : (
                <List>
                  {renewals.slice(0, 5).map((renewal) => (
                    <React.Fragment key={renewal.id}>
                      <ListItem>
                        <ListItemIcon>
                          <Avatar sx={{ width: 32, height: 32 }}>
                            {getStatusIcon(renewal.status)}
                          </Avatar>
                        </ListItemIcon>
                        <ListItemText
                          primary={
                            <Box display="flex" alignItems="center" gap={1}>
                              <Typography variant="body1">
                                Lease #{renewal.originalLeaseId}
                              </Typography>
                              <Chip
                                label={renewal.status.replace('_', ' ')}
                                size="small"
                                color={getStatusColor(renewal.status) as any}
                              />
                            </Box>
                          }
                          secondary={
                            <Box>
                              <Typography variant="body2">
                                New Rent: ${renewal.newRent}/mo
                                {renewal.rentIncrease > 0 && (
                                  <Chip
                                    label={`+$${renewal.rentIncrease}`}
                                    size="small"
                                    color="success"
                                    sx={{ ml: 1 }}
                                  />
                                )}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                Deadline: {format(new Date(renewal.responseDeadline), 'MMM dd, yyyy')}
                              </Typography>
                            </Box>
                          }
                        />
                        <ListItemSecondaryAction>
                          <IconButton
                            size="small"
                            onClick={() => {
                              setSelectedRenewal(renewal);
                              setTimelineDialogOpen(true);
                            }}
                          >
                            <Timeline />
                          </IconButton>
                        </ListItemSecondaryAction>
                      </ListItem>
                      <Divider />
                    </React.Fragment>
                  ))}
                </List>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Create Renewal Offer Dialog */}
      {selectedLease && (
        <RenewalOfferDialog
          open={offerDialogOpen}
          onClose={() => {
            setOfferDialogOpen(false);
            setSelectedLease(null);
          }}
          lease={selectedLease}
          onSubmit={handleCreateRenewalOffer}
        />
      )}

      {/* Renewal Timeline Dialog */}
      <Dialog
        open={timelineDialogOpen}
        onClose={() => setTimelineDialogOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Renewal Timeline</DialogTitle>
        <DialogContent>
          {selectedRenewal && (
            <RenewalTimeline renewal={selectedRenewal} />
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTimelineDialogOpen(false)}>
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};