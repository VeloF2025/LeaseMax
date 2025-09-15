// 🟢 WORKING: Payment Processing Interface with Multiple Payment Methods
import React, { useState, useEffect } from 'react';
import {
  Grid,
  Paper,
  Typography,
  Box,
  Card,
  CardContent,
  Button,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Switch,
  FormControlLabel,
  Chip,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  IconButton,
  Divider,
  LinearProgress,
  Stepper,
  Step,
  StepLabel,
  Avatar,
  Badge
} from '@mui/material';
import {
  CreditCard,
  AccountBalance,
  Payment,
  Schedule,
  Warning,
  CheckCircle,
  Error,
  Refresh,
  Delete,
  Edit,
  Add,
  History,
  Receipt,
  Security,
  Notifications
} from '@mui/icons-material';
import { useForm, Controller } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSnackbar } from 'notistack';
import { format, addDays, addMonths } from 'date-fns';

import { financialApi } from '../../../services/api/financialApi';
import {
  PaymentProcessingRequest,
  PaymentMethod,
  PaymentSchedule,
  RecurringPayment,
  RecurringFrequency,
  Payment as PaymentType
} from '../../../types';

// 🟢 WORKING: Payment Processing Form Schema
const paymentProcessingSchema = yup.object({
  amount: yup
    .number()
    .min(0.01, 'Amount must be greater than $0')
    .max(100000, 'Amount cannot exceed $100,000')
    .required('Amount is required'),
  currency: yup.string().default('USD'),
  paymentMethod: yup
    .string()
    .oneOf(['credit_card', 'bank_transfer', 'ach', 'check', 'cash', 'online', 'auto_pay'])
    .required('Payment method is required'),
  customerId: yup.string().optional(),
  propertyId: yup.number().optional(),
  leaseId: yup.number().optional(),
  invoiceId: yup.number().optional(),
  description: yup.string().required('Description is required'),
  autoCapture: yup.boolean().default(true),
  savePaymentMethod: yup.boolean().default(false)
});

interface PaymentProcessingProps {
  propertyId?: number;
  leaseId?: number;
  invoiceId?: number;
  initialAmount?: number;
  onPaymentComplete?: (payment: any) => void;
}

const PaymentProcessing: React.FC<PaymentProcessingProps> = ({
  propertyId,
  leaseId,
  invoiceId,
  initialAmount,
  onPaymentComplete
}) => {
  const [activeStep, setActiveStep] = useState(0);
  const [showRecurringDialog, setShowRecurringDialog] = useState(false);
  const [showPaymentMethods, setShowPaymentMethods] = useState(false);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<any>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();

  const {
    control,
    handleSubmit,
    formState: { errors },
    setValue,
    watch
  } = useForm<PaymentProcessingRequest>({
    resolver: yupResolver(paymentProcessingSchema),
    defaultValues: {
      amount: initialAmount || 0,
      currency: 'USD',
      propertyId,
      leaseId,
      invoiceId,
      autoCapture: true,
      savePaymentMethod: false
    }
  });

  const watchedAmount = watch('amount');
  const watchedPaymentMethod = watch('paymentMethod');

  // 🟢 WORKING: Fetch payment methods and schedules
  const { data: paymentMethods } = useQuery({
    queryKey: ['payment-methods'],
    queryFn: () => financialApi.payments.getPaymentMethods()
  });

  const { data: paymentSchedules } = useQuery({
    queryKey: ['payment-schedules', propertyId],
    queryFn: () => financialApi.payments.getPaymentSchedules(propertyId)
  });

  const { data: recurringPayments } = useQuery({
    queryKey: ['recurring-payments'],
    queryFn: () => financialApi.payments.getRecurringPayments()
  });

  const { data: failedPayments } = useQuery({
    queryKey: ['failed-payments'],
    queryFn: () => financialApi.payments.getFailedPayments()
  });

  // 🟢 WORKING: Payment processing mutation
  const processPaymentMutation = useMutation({
    mutationFn: (data: PaymentProcessingRequest) => financialApi.payments.processPayment(data),
    onMutate: () => {
      setIsProcessing(true);
    },
    onSuccess: (payment) => {
      enqueueSnackbar('Payment processed successfully!', { variant: 'success' });
      queryClient.invalidateQueries({ queryKey: ['payment-schedules'] });
      queryClient.invalidateQueries({ queryKey: ['financial-dashboard'] });
      setActiveStep(2);
      onPaymentComplete?.(payment);
    },
    onError: (error: any) => {
      enqueueSnackbar(
        error.response?.data?.message || 'Payment processing failed',
        { variant: 'error' }
      );
    },
    onSettled: () => {
      setIsProcessing(false);
    }
  });

  const retryPaymentMutation = useMutation({
    mutationFn: (paymentId: number) => financialApi.payments.retryPayment(paymentId),
    onSuccess: () => {
      enqueueSnackbar('Payment retry initiated', { variant: 'success' });
      queryClient.invalidateQueries({ queryKey: ['failed-payments'] });
    },
    onError: (error: any) => {
      enqueueSnackbar('Failed to retry payment', { variant: 'error' });
    }
  });

  const onSubmit = (data: PaymentProcessingRequest) => {
    setActiveStep(1);
    processPaymentMutation.mutate(data);
  };

  const steps = ['Payment Details', 'Processing', 'Confirmation'];

  const getPaymentMethodIcon = (method: PaymentMethod) => {
    switch (method) {
      case 'credit_card':
        return <CreditCard />;
      case 'bank_transfer':
      case 'ach':
        return <AccountBalance />;
      case 'check':
        return <Receipt />;
      default:
        return <Payment />;
    }
  };

  const getPaymentMethodDisplay = (method: PaymentMethod) => {
    const methodMap: Record<PaymentMethod, string> = {
      credit_card: 'Credit Card',
      bank_transfer: 'Bank Transfer',
      check: 'Check',
      cash: 'Cash',
      online: 'Online Payment',
      auto_pay: 'Auto Pay',
      ach: 'ACH Transfer',
      wire_transfer: 'Wire Transfer',
      paypal: 'PayPal',
      stripe: 'Stripe',
      plaid: 'Plaid'
    };
    return methodMap[method] || method;
  };

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" gutterBottom>
        Payment Processing
      </Typography>

      <Grid container spacing={3}>
        {/* Payment Form */}
        <Grid item xs={12} md={8}>
          <Paper sx={{ p: 3 }}>
            <Stepper activeStep={activeStep} sx={{ mb: 4 }}>
              {steps.map((label) => (
                <Step key={label}>
                  <StepLabel>{label}</StepLabel>
                </Step>
              ))}
            </Stepper>

            {activeStep === 0 && (
              <form onSubmit={handleSubmit(onSubmit)}>
                <Grid container spacing={3}>
                  <Grid item xs={12} md={6}>
                    <Controller
                      name="amount"
                      control={control}
                      render={({ field }) => (
                        <TextField
                          {...field}
                          label="Amount"
                          type="number"
                          fullWidth
                          InputProps={{
                            startAdornment: <Typography sx={{ mr: 1 }}>$</Typography>
                          }}
                          error={!!errors.amount}
                          helperText={errors.amount?.message}
                        />
                      )}
                    />
                  </Grid>

                  <Grid item xs={12} md={6}>
                    <Controller
                      name="paymentMethod"
                      control={control}
                      render={({ field }) => (
                        <FormControl fullWidth error={!!errors.paymentMethod}>
                          <InputLabel>Payment Method</InputLabel>
                          <Select {...field} label="Payment Method">
                            <MenuItem value="credit_card">
                              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                <CreditCard sx={{ mr: 1 }} />
                                Credit Card
                              </Box>
                            </MenuItem>
                            <MenuItem value="ach">
                              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                <AccountBalance sx={{ mr: 1 }} />
                                ACH Transfer
                              </Box>
                            </MenuItem>
                            <MenuItem value="bank_transfer">
                              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                <AccountBalance sx={{ mr: 1 }} />
                                Bank Transfer
                              </Box>
                            </MenuItem>
                            <MenuItem value="check">
                              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                <Receipt sx={{ mr: 1 }} />
                                Check
                              </Box>
                            </MenuItem>
                          </Select>
                        </FormControl>
                      )}
                    />
                  </Grid>

                  <Grid item xs={12}>
                    <Controller
                      name="description"
                      control={control}
                      render={({ field }) => (
                        <TextField
                          {...field}
                          label="Payment Description"
                          fullWidth
                          multiline
                          rows={2}
                          error={!!errors.description}
                          helperText={errors.description?.message}
                        />
                      )}
                    />
                  </Grid>

                  <Grid item xs={12} md={6}>
                    <Controller
                      name="autoCapture"
                      control={control}
                      render={({ field }) => (
                        <FormControlLabel
                          control={<Switch {...field} checked={field.value} />}
                          label="Auto-capture payment"
                        />
                      )}
                    />
                  </Grid>

                  <Grid item xs={12} md={6}>
                    <Controller
                      name="savePaymentMethod"
                      control={control}
                      render={({ field }) => (
                        <FormControlLabel
                          control={<Switch {...field} checked={field.value} />}
                          label="Save payment method for future use"
                        />
                      )}
                    />
                  </Grid>

                  {/* Payment Method Details */}
                  {watchedPaymentMethod === 'credit_card' && (
                    <Grid item xs={12}>
                      <PaymentMethodForm 
                        method="credit_card"
                        onMethodSelect={setSelectedPaymentMethod}
                      />
                    </Grid>
                  )}

                  {watchedPaymentMethod === 'ach' && (
                    <Grid item xs={12}>
                      <PaymentMethodForm 
                        method="ach"
                        onMethodSelect={setSelectedPaymentMethod}
                      />
                    </Grid>
                  )}

                  <Grid item xs={12}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Button
                        variant="outlined"
                        onClick={() => setShowRecurringDialog(true)}
                        startIcon={<Schedule />}
                      >
                        Set up Recurring Payment
                      </Button>
                      
                      <Button
                        type="submit"
                        variant="contained"
                        size="large"
                        disabled={isProcessing}
                      >
                        Process Payment: ${watchedAmount?.toLocaleString()}
                      </Button>
                    </Box>
                  </Grid>
                </Grid>
              </form>
            )}

            {activeStep === 1 && (
              <Box sx={{ textAlign: 'center', py: 4 }}>
                <LinearProgress sx={{ mb: 3 }} />
                <Typography variant="h6" gutterBottom>
                  Processing Payment...
                </Typography>
                <Typography color="textSecondary">
                  Please wait while we process your payment securely.
                </Typography>
              </Box>
            )}

            {activeStep === 2 && (
              <Box sx={{ textAlign: 'center', py: 4 }}>
                <CheckCircle sx={{ fontSize: 64, color: 'success.main', mb: 2 }} />
                <Typography variant="h6" gutterBottom>
                  Payment Processed Successfully!
                </Typography>
                <Typography color="textSecondary" paragraph>
                  Your payment has been processed and a confirmation has been sent.
                </Typography>
                <Button
                  variant="contained"
                  onClick={() => setActiveStep(0)}
                  sx={{ mt: 2 }}
                >
                  Process Another Payment
                </Button>
              </Box>
            )}
          </Paper>
        </Grid>

        {/* Payment Information Panel */}
        <Grid item xs={12} md={4}>
          <Grid container spacing={2}>
            {/* Payment Schedule */}
            <Grid item xs={12}>
              <PaymentScheduleCard 
                schedules={paymentSchedules || []}
                onScheduleClick={(schedule) => {
                  setValue('amount', schedule.amount);
                  setValue('description', `Scheduled payment: ${schedule.description}`);
                }}
              />
            </Grid>

            {/* Failed Payments */}
            {failedPayments && failedPayments.length > 0 && (
              <Grid item xs={12}>
                <FailedPaymentsCard 
                  payments={failedPayments}
                  onRetry={(paymentId) => retryPaymentMutation.mutate(paymentId)}
                />
              </Grid>
            )}

            {/* Saved Payment Methods */}
            <Grid item xs={12}>
              <SavedPaymentMethodsCard 
                methods={paymentMethods || []}
                onMethodSelect={setSelectedPaymentMethod}
              />
            </Grid>
          </Grid>
        </Grid>
      </Grid>

      {/* Recurring Payment Setup Dialog */}
      <RecurringPaymentDialog
        open={showRecurringDialog}
        onClose={() => setShowRecurringDialog(false)}
        amount={watchedAmount}
        paymentMethod={watchedPaymentMethod}
        propertyId={propertyId}
        leaseId={leaseId}
      />
    </Box>
  );
};

// 🟢 WORKING: Payment Method Form Component
interface PaymentMethodFormProps {
  method: PaymentMethod;
  onMethodSelect: (method: any) => void;
}

const PaymentMethodForm: React.FC<PaymentMethodFormProps> = ({ method, onMethodSelect }) => {
  if (method === 'credit_card') {
    return (
      <Card variant="outlined">
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Credit Card Information
          </Typography>
          <Grid container spacing={2}>
            <Grid item xs={12}>
              <TextField
                label="Card Number"
                fullWidth
                placeholder="**** **** **** ****"
                InputProps={{
                  startAdornment: <CreditCard sx={{ mr: 1, color: 'action.active' }} />
                }}
              />
            </Grid>
            <Grid item xs={6}>
              <TextField label="MM/YY" fullWidth placeholder="12/25" />
            </Grid>
            <Grid item xs={6}>
              <TextField label="CVV" fullWidth placeholder="123" />
            </Grid>
            <Grid item xs={12}>
              <TextField label="Cardholder Name" fullWidth />
            </Grid>
          </Grid>
        </CardContent>
      </Card>
    );
  }

  if (method === 'ach') {
    return (
      <Card variant="outlined">
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Bank Account Information
          </Typography>
          <Grid container spacing={2}>
            <Grid item xs={12}>
              <TextField
                label="Account Number"
                fullWidth
                placeholder="Account Number"
                InputProps={{
                  startAdornment: <AccountBalance sx={{ mr: 1, color: 'action.active' }} />
                }}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField label="Routing Number" fullWidth placeholder="Routing Number" />
            </Grid>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>Account Type</InputLabel>
                <Select label="Account Type">
                  <MenuItem value="checking">Checking</MenuItem>
                  <MenuItem value="savings">Savings</MenuItem>
                </Select>
              </FormControl>
            </Grid>
          </Grid>
        </CardContent>
      </Card>
    );
  }

  return null;
};

// 🟢 WORKING: Payment Schedule Card
interface PaymentScheduleCardProps {
  schedules: PaymentSchedule[];
  onScheduleClick: (schedule: PaymentSchedule) => void;
}

const PaymentScheduleCard: React.FC<PaymentScheduleCardProps> = ({ schedules, onScheduleClick }) => {
  return (
    <Card>
      <CardContent>
        <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center' }}>
          <Schedule sx={{ mr: 1 }} />
          Payment Schedule
        </Typography>
        
        {schedules.length === 0 ? (
          <Typography color="textSecondary">No scheduled payments</Typography>
        ) : (
          <List dense>
            {schedules.slice(0, 3).map((schedule) => (
              <ListItem
                key={schedule.id}
                button
                onClick={() => onScheduleClick(schedule)}
                divider
              >
                <ListItemText
                  primary={schedule.description}
                  secondary={`Due: ${format(new Date(schedule.nextPaymentDate), 'MMM dd')} • $${schedule.amount?.toLocaleString()}`}
                />
                <Badge badgeContent={schedule.scheduleItems?.length} color="primary">
                  <Notifications />
                </Badge>
              </ListItem>
            ))}
          </List>
        )}
      </CardContent>
    </Card>
  );
};

// 🟢 WORKING: Failed Payments Card
interface FailedPaymentsCardProps {
  payments: any[];
  onRetry: (paymentId: number) => void;
}

const FailedPaymentsCard: React.FC<FailedPaymentsCardProps> = ({ payments, onRetry }) => {
  return (
    <Card>
      <CardContent>
        <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center' }}>
          <Warning sx={{ mr: 1, color: 'warning.main' }} />
          Failed Payments
        </Typography>
        
        <List dense>
          {payments.slice(0, 3).map((payment) => (
            <ListItem key={payment.id} divider>
              <ListItemText
                primary={`$${payment.amount?.toLocaleString()}`}
                secondary={payment.failureReason || 'Payment failed'}
              />
              <ListItemSecondaryAction>
                <IconButton onClick={() => onRetry(payment.id)} color="primary">
                  <Refresh />
                </IconButton>
              </ListItemSecondaryAction>
            </ListItem>
          ))}
        </List>
      </CardContent>
    </Card>
  );
};

// 🟢 WORKING: Saved Payment Methods Card
interface SavedPaymentMethodsCardProps {
  methods: any[];
  onMethodSelect: (method: any) => void;
}

const SavedPaymentMethodsCard: React.FC<SavedPaymentMethodsCardProps> = ({ methods, onMethodSelect }) => {
  return (
    <Card>
      <CardContent>
        <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center' }}>
          <Security sx={{ mr: 1 }} />
          Saved Payment Methods
        </Typography>
        
        {methods.length === 0 ? (
          <Typography color="textSecondary">No saved payment methods</Typography>
        ) : (
          <List dense>
            {methods.map((method) => (
              <ListItem
                key={method.id}
                button
                onClick={() => onMethodSelect(method)}
                divider
              >
                <Avatar sx={{ mr: 2, bgcolor: 'primary.main' }}>
                  {method.type === 'card' ? <CreditCard /> : <AccountBalance />}
                </Avatar>
                <ListItemText
                  primary={method.displayName || `${method.type} ending in ${method.last4}`}
                  secondary={method.isDefault ? 'Default method' : ''}
                />
              </ListItem>
            ))}
          </List>
        )}
      </CardContent>
    </Card>
  );
};

// 🔴 TODO: Implement Recurring Payment Dialog
interface RecurringPaymentDialogProps {
  open: boolean;
  onClose: () => void;
  amount?: number;
  paymentMethod?: PaymentMethod;
  propertyId?: number;
  leaseId?: number;
}

const RecurringPaymentDialog: React.FC<RecurringPaymentDialogProps> = ({
  open,
  onClose,
  amount,
  paymentMethod,
  propertyId,
  leaseId
}) => {
  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>Set up Recurring Payment</DialogTitle>
      <DialogContent>
        <Typography color="textSecondary">
          Recurring payment setup implementation in progress...
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={onClose}>
          Set up Recurring Payment
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default PaymentProcessing;