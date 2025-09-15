// 🟢 WORKING: Payment schedule component for displaying lease payment timeline

import React, { useState } from 'react';
import {
  Card,
  CardContent,
  CardHeader,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Box,
  Button,
  IconButton,
  Tooltip,
  Alert,
  LinearProgress,
  Menu,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField
} from '@mui/material';
import {
  Payment,
  CheckCircle,
  Warning,
  Schedule,
  MoreVert,
  Email,
  Print,
  Add,
  Edit
} from '@mui/icons-material';
import { format, isAfter, isBefore, differenceInDays } from 'date-fns';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { paymentApi } from '@/services/api/leaseApi';
import type { RentPayment, PaymentStatus } from '@/types';

interface PaymentScheduleProps {
  leaseId: number;
  showActions?: boolean;
  compact?: boolean;
}

const statusConfig: Record<PaymentStatus, {
  color: 'success' | 'warning' | 'error' | 'info' | 'default';
  label: string;
}> = {
  completed: { color: 'success', label: 'Paid' },
  pending: { color: 'warning', label: 'Pending' },
  overdue: { color: 'error', label: 'Overdue' },
  cancelled: { color: 'default', label: 'Cancelled' },
  refunded: { color: 'info', label: 'Refunded' }
};

export const PaymentSchedule: React.FC<PaymentScheduleProps> = ({
  leaseId,
  showActions = true,
  compact = false
}) => {
  const queryClient = useQueryClient();
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedPayment, setSelectedPayment] = useState<RentPayment | null>(null);
  const [recordPaymentDialog, setRecordPaymentDialog] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<string>('');

  // Fetch payment schedule
  const { data: schedule, isLoading: scheduleLoading } = useQuery({
    queryKey: ['payment-schedule', leaseId],
    queryFn: () => paymentApi.getPaymentSchedule(leaseId)
  });

  // Fetch actual payments
  const { data: payments, isLoading: paymentsLoading } = useQuery({
    queryKey: ['lease-payments', leaseId],
    queryFn: () => paymentApi.getPayments(leaseId)
  });

  // Record payment mutation
  const recordPaymentMutation = useMutation({
    mutationFn: (paymentData: {
      amount: number;
      type: string;
      paidDate: string;
      method?: string;
    }) => paymentApi.recordPayment(leaseId, paymentData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lease-payments', leaseId] });
      queryClient.invalidateQueries({ queryKey: ['payment-schedule', leaseId] });
      setRecordPaymentDialog(false);
      setPaymentAmount('');
      setPaymentMethod('');
    }
  });

  // Send reminder mutation
  const sendReminderMutation = useMutation({
    mutationFn: (paymentId: number) => paymentApi.sendPaymentReminder(leaseId, paymentId)
  });

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, payment: RentPayment) => {
    setAnchorEl(event.currentTarget);
    setSelectedPayment(payment);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
    setSelectedPayment(null);
  };

  const handleRecordPayment = () => {
    if (!selectedPayment) return;
    
    setPaymentAmount(selectedPayment.amount.toString());
    setRecordPaymentDialog(true);
    handleMenuClose();
  };

  const handleSendReminder = async () => {
    if (!selectedPayment) return;
    
    await sendReminderMutation.mutateAsync(selectedPayment.id);
    handleMenuClose();
  };

  const submitPayment = async () => {
    if (!selectedPayment) return;
    
    await recordPaymentMutation.mutateAsync({
      amount: parseFloat(paymentAmount),
      type: 'rent',
      paidDate: new Date().toISOString(),
      method: paymentMethod
    });
  };

  const getPaymentStatus = (payment: RentPayment): PaymentStatus => {
    if (payment.status) return payment.status as PaymentStatus;
    
    const today = new Date();
    const dueDate = new Date(payment.dueDate);
    
    if (payment.paidDate) return 'completed';
    if (isAfter(today, dueDate)) return 'overdue';
    if (differenceInDays(dueDate, today) <= 3) return 'pending';
    
    return 'pending';
  };

  const calculatePaymentStats = () => {
    if (!payments) return { total: 0, paid: 0, overdue: 0, upcoming: 0 };
    
    const today = new Date();
    const stats = {
      total: payments.length,
      paid: payments.filter(p => p.paidDate).length,
      overdue: payments.filter(p => !p.paidDate && isAfter(today, new Date(p.dueDate))).length,
      upcoming: payments.filter(p => !p.paidDate && isBefore(today, new Date(p.dueDate))).length
    };
    
    return stats;
  };

  const stats = calculatePaymentStats();
  const paymentRate = stats.total > 0 ? (stats.paid / stats.total) * 100 : 0;

  if (scheduleLoading || paymentsLoading) {
    return (
      <Card>
        <CardContent>
          <LinearProgress />
          <Typography variant="body2" color="textSecondary" sx={{ mt: 2 }}>
            Loading payment schedule...
          </Typography>
        </CardContent>
      </Card>
    );
  }

  if (!payments || payments.length === 0) {
    return (
      <Card>
        <CardContent>
          <Alert severity="info">
            No payment schedule available for this lease.
          </Alert>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader
          title="Payment Schedule"
          subheader={`${stats.paid} of ${stats.total} payments completed (${paymentRate.toFixed(1)}%)`}
          action={
            showActions && (
              <Button
                startIcon={<Add />}
                onClick={() => setRecordPaymentDialog(true)}
                size="small"
              >
                Record Payment
              </Button>
            )
          }
        />
        
        <CardContent sx={{ p: 0 }}>
          {!compact && stats.total > 0 && (
            <Box sx={{ px: 2, pb: 2 }}>
              <Box display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                <Typography variant="body2">Payment Progress</Typography>
                <Typography variant="body2" color="textSecondary">
                  {paymentRate.toFixed(1)}%
                </Typography>
              </Box>
              <LinearProgress 
                variant="determinate" 
                value={paymentRate} 
                sx={{ height: 8, borderRadius: 4 }}
              />
              <Box display="flex" justifyContent="space-between" mt={1}>
                <Box display="flex" gap={2}>
                  <Box display="flex" alignItems="center" gap={1}>
                    <Box width={12} height={12} bgcolor="success.main" borderRadius="50%" />
                    <Typography variant="caption">Paid: {stats.paid}</Typography>
                  </Box>
                  <Box display="flex" alignItems="center" gap={1}>
                    <Box width={12} height={12} bgcolor="error.main" borderRadius="50%" />
                    <Typography variant="caption">Overdue: {stats.overdue}</Typography>
                  </Box>
                  <Box display="flex" alignItems="center" gap={1}>
                    <Box width={12} height={12} bgcolor="warning.main" borderRadius="50%" />
                    <Typography variant="caption">Upcoming: {stats.upcoming}</Typography>
                  </Box>
                </Box>
              </Box>
            </Box>
          )}

          <TableContainer sx={{ maxHeight: compact ? 300 : 600 }}>
            <Table stickyHeader size={compact ? 'small' : 'medium'}>
              <TableHead>
                <TableRow>
                  <TableCell>Due Date</TableCell>
                  <TableCell>Amount</TableCell>
                  <TableCell>Type</TableCell>
                  <TableCell>Status</TableCell>
                  {!compact && <TableCell>Paid Date</TableCell>}
                  {!compact && <TableCell>Method</TableCell>}
                  {showActions && <TableCell align="right">Actions</TableCell>}
                </TableRow>
              </TableHead>
              <TableBody>
                {payments.map((payment) => {
                  const status = getPaymentStatus(payment);
                  const config = statusConfig[status];
                  
                  return (
                    <TableRow 
                      key={payment.id}
                      sx={{ 
                        '&:hover': { backgroundColor: 'action.hover' },
                        backgroundColor: status === 'overdue' ? 'error.light' : 'inherit'
                      }}
                    >
                      <TableCell>
                        <Typography variant="body2" fontWeight="medium">
                          {format(new Date(payment.dueDate), 'MMM d, yyyy')}
                        </Typography>
                        {status === 'overdue' && (
                          <Typography variant="caption" color="error.main">
                            {differenceInDays(new Date(), new Date(payment.dueDate))} days overdue
                          </Typography>
                        )}
                      </TableCell>
                      
                      <TableCell>
                        <Typography variant="body2" fontWeight="medium">
                          ${payment.amount.toLocaleString()}
                        </Typography>
                      </TableCell>
                      
                      <TableCell>
                        <Typography variant="body2" sx={{ textTransform: 'capitalize' }}>
                          {payment.type.replace('_', ' ')}
                        </Typography>
                      </TableCell>
                      
                      <TableCell>
                        <Chip
                          label={config.label}
                          color={config.color}
                          size="small"
                          icon={
                            status === 'completed' ? <CheckCircle /> :
                            status === 'overdue' ? <Warning /> :
                            <Schedule />
                          }
                        />
                      </TableCell>
                      
                      {!compact && (
                        <TableCell>
                          <Typography variant="body2">
                            {payment.paidDate 
                              ? format(new Date(payment.paidDate), 'MMM d, yyyy')
                              : '-'
                            }
                          </Typography>
                        </TableCell>
                      )}
                      
                      {!compact && (
                        <TableCell>
                          <Typography variant="body2" sx={{ textTransform: 'capitalize' }}>
                            {payment.method || '-'}
                          </Typography>
                        </TableCell>
                      )}
                      
                      {showActions && (
                        <TableCell align="right">
                          <IconButton
                            size="small"
                            onClick={(e) => handleMenuOpen(e, payment)}
                          >
                            <MoreVert />
                          </IconButton>
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </CardContent>
      </Card>

      {/* Actions Menu */}
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleMenuClose}
      >
        <MenuItem onClick={handleRecordPayment}>
          <Payment sx={{ mr: 1 }} />
          Record Payment
        </MenuItem>
        <MenuItem onClick={handleSendReminder}>
          <Email sx={{ mr: 1 }} />
          Send Reminder
        </MenuItem>
        <MenuItem onClick={handleMenuClose}>
          <Print sx={{ mr: 1 }} />
          Print Receipt
        </MenuItem>
      </Menu>

      {/* Record Payment Dialog */}
      <Dialog open={recordPaymentDialog} onClose={() => setRecordPaymentDialog(false)}>
        <DialogTitle>Record Payment</DialogTitle>
        <DialogContent>
          <Box display="flex" flexDirection="column" gap={2} mt={1}>
            <TextField
              label="Amount"
              type="number"
              value={paymentAmount}
              onChange={(e) => setPaymentAmount(e.target.value)}
              InputProps={{ startAdornment: '$' }}
              fullWidth
            />
            <TextField
              label="Payment Method"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              select
              fullWidth
            >
              <MenuItem value="cash">Cash</MenuItem>
              <MenuItem value="check">Check</MenuItem>
              <MenuItem value="bank_transfer">Bank Transfer</MenuItem>
              <MenuItem value="credit_card">Credit Card</MenuItem>
              <MenuItem value="online_payment">Online Payment</MenuItem>
            </TextField>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRecordPaymentDialog(false)}>Cancel</Button>
          <Button 
            onClick={submitPayment}
            variant="contained"
            disabled={!paymentAmount || recordPaymentMutation.isLoading}
          >
            Record Payment
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};