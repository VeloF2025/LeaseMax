// 🟢 WORKING: Payment Management page with advanced filtering and processing
import React, { useState, useEffect } from 'react';
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  Button,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  Checkbox,
  IconButton,
  Menu,
  ListItemIcon,
  ListItemText,
  Fab,
  Tooltip,
  LinearProgress,
  Alert,
  SelectChangeEvent
} from '@mui/material';
import {
  Add as AddIcon,
  FilterList as FilterIcon,
  Download as DownloadIcon,
  Print as PrintIcon,
  Send as SendIcon,
  MoreVert as MoreVertIcon,
  Payment as PaymentIcon,
  Receipt as ReceiptIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Email as EmailIcon,
  Refresh as RefreshIcon
} from '@mui/icons-material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, Controller } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';

import { paymentService } from '@/services/payment.service';
import PaymentStatusBadge from '@/components/financial/PaymentStatusBadge';
import { 
  Payment, 
  PaymentStatus, 
  PaymentMethod, 
  PaymentFilters,
  PaymentFormData 
} from '@/types/financial.types';
import { formatCurrency, formatDate } from '@/utils/format';

// Form validation schema
const paymentSchema = yup.object({
  amount: yup.number().required('Amount is required').min(0.01, 'Amount must be greater than 0'),
  method: yup.string().required('Payment method is required'),
  tenant_id: yup.string().required('Tenant is required'),
  property_id: yup.string(),
  invoice_id: yup.string(),
  payment_date: yup.string().required('Payment date is required'),
  reference_number: yup.string(),
  notes: yup.string(),
});

const PaymentManagement: React.FC = () => {
  const [filters, setFilters] = useState<PaymentFilters>({});
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [selectedPayments, setSelectedPayments] = useState<string[]>([]);
  const [showFilters, setShowFilters] = useState(false);
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<Payment | null>(null);
  const [bulkActionAnchor, setBulkActionAnchor] = useState<null | HTMLElement>(null);
  const [processingPayments, setProcessingPayments] = useState<string[]>([]);

  const queryClient = useQueryClient();

  // Form handling
  const { control, handleSubmit, reset, watch, formState: { errors } } = useForm<PaymentFormData>({
    resolver: yupResolver(paymentSchema),
    defaultValues: {
      amount: 0,
      method: PaymentMethod.CARD,
      tenant_id: '',
      property_id: '',
      invoice_id: '',
      payment_date: new Date().toISOString().split('T')[0],
      reference_number: '',
      notes: '',
    },
  });

  // Fetch payments
  const { data: paymentsData, isLoading, refetch } = useQuery({
    queryKey: ['payments', filters, page, pageSize],
    queryFn: () => paymentService.getPayments(filters, page + 1, pageSize),
  });

  // Create/Update payment mutation
  const createPaymentMutation = useMutation({
    mutationFn: (data: PaymentFormData) => 
      editingPayment 
        ? paymentService.updatePayment(editingPayment.id, data)
        : paymentService.createPayment(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      handleClosePaymentDialog();
    },
  });

  // Process payment mutation
  const processPaymentMutation = useMutation({
    mutationFn: ({ paymentId, method, amount }: { paymentId: string; method: PaymentMethod; amount: number }) =>
      paymentService.processPayment({
        payment_id: paymentId,
        payment_method: method,
        amount,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      setProcessingPayments([]);
    },
  });

  // Delete payment mutation
  const deletePaymentMutation = useMutation({
    mutationFn: (paymentId: string) => paymentService.refundPayment(paymentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payments'] });
    },
  });

  const handleFilterChange = (key: keyof PaymentFilters, value: any) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    setPage(0);
  };

  const handleClearFilters = () => {
    setFilters({});
    setPage(0);
  };

  const handleSelectPayment = (paymentId: string, checked: boolean) => {
    setSelectedPayments(prev => 
      checked 
        ? [...prev, paymentId]
        : prev.filter(id => id !== paymentId)
    );
  };

  const handleSelectAllPayments = (checked: boolean) => {
    if (checked) {
      setSelectedPayments(paymentsData?.results.map(p => p.id) || []);
    } else {
      setSelectedPayments([]);
    }
  };

  const handleNewPayment = () => {
    setEditingPayment(null);
    reset();
    setPaymentDialogOpen(true);
  };

  const handleEditPayment = (payment: Payment) => {
    setEditingPayment(payment);
    reset({
      amount: payment.amount,
      method: payment.method,
      tenant_id: payment.tenant_id,
      property_id: payment.property_id || '',
      invoice_id: payment.invoice_id || '',
      payment_date: payment.payment_date || payment.due_date,
      reference_number: payment.reference_number,
      notes: payment.notes || '',
    });
    setPaymentDialogOpen(true);
  };

  const handleClosePaymentDialog = () => {
    setPaymentDialogOpen(false);
    setEditingPayment(null);
    reset();
  };

  const handleProcessPayment = (payment: Payment) => {
    setProcessingPayments(prev => [...prev, payment.id]);
    processPaymentMutation.mutate({
      paymentId: payment.id,
      method: payment.method,
      amount: payment.amount,
    });
  };

  const handleBulkAction = (action: string) => {
    switch (action) {
      case 'export':
        // TODO: Export selected payments
        break;
      case 'send_reminders':
        // TODO: Send payment reminders
        break;
      case 'mark_paid':
        // TODO: Mark payments as paid
        break;
    }
    setBulkActionAnchor(null);
  };

  const handleExport = () => {
    // TODO: Export all payments with current filters
    console.log('Export payments', filters);
  };

  const onSubmit = (data: PaymentFormData) => {
    createPaymentMutation.mutate(data);
  };

  const payments = paymentsData?.results || [];
  const totalPayments = paymentsData?.count || 0;

  return (
    <Box p={3}>
      {/* Header */}
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" fontWeight="bold">
          Payment Management
        </Typography>
        
        <Box display="flex" gap={2}>
          <Button
            startIcon={<FilterIcon />}
            onClick={() => setShowFilters(!showFilters)}
            variant={showFilters ? 'contained' : 'outlined'}
          >
            Filters
          </Button>
          
          <Button
            startIcon={<RefreshIcon />}
            onClick={() => refetch()}
            variant="outlined"
          >
            Refresh
          </Button>

          <Button
            startIcon={<DownloadIcon />}
            onClick={handleExport}
            variant="outlined"
          >
            Export
          </Button>

          <Button
            startIcon={<AddIcon />}
            onClick={handleNewPayment}
            variant="contained"
          >
            Record Payment
          </Button>
        </Box>
      </Box>

      {/* Filters */}
      {showFilters && (
        <Card sx={{ mb: 3 }}>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Filter Payments
            </Typography>
            
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6} md={3}>
                <FormControl fullWidth size="small">
                  <InputLabel>Status</InputLabel>
                  <Select
                    multiple
                    value={filters.status || []}
                    onChange={(e: SelectChangeEvent<PaymentStatus[]>) => 
                      handleFilterChange('status', e.target.value)
                    }
                    renderValue={(selected) => (
                      <Box display="flex" flexWrap="wrap" gap={0.5}>
                        {(selected as PaymentStatus[]).map((value) => (
                          <Chip key={value} label={value} size="small" />
                        ))}
                      </Box>
                    )}
                  >
                    {Object.values(PaymentStatus).map((status) => (
                      <MenuItem key={status} value={status}>
                        {status}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>

              <Grid item xs={12} sm={6} md={3}>
                <FormControl fullWidth size="small">
                  <InputLabel>Payment Method</InputLabel>
                  <Select
                    multiple
                    value={filters.method || []}
                    onChange={(e: SelectChangeEvent<PaymentMethod[]>) => 
                      handleFilterChange('method', e.target.value)
                    }
                    renderValue={(selected) => (
                      <Box display="flex" flexWrap="wrap" gap={0.5}>
                        {(selected as PaymentMethod[]).map((value) => (
                          <Chip key={value} label={value} size="small" />
                        ))}
                      </Box>
                    )}
                  >
                    {Object.values(PaymentMethod).map((method) => (
                      <MenuItem key={method} value={method}>
                        {method}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>

              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  fullWidth
                  size="small"
                  type="date"
                  label="Date From"
                  value={filters.date_from || ''}
                  onChange={(e) => handleFilterChange('date_from', e.target.value)}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>

              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  fullWidth
                  size="small"
                  type="date"
                  label="Date To"
                  value={filters.date_to || ''}
                  onChange={(e) => handleFilterChange('date_to', e.target.value)}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>

              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  fullWidth
                  size="small"
                  type="number"
                  label="Min Amount"
                  value={filters.amount_min || ''}
                  onChange={(e) => handleFilterChange('amount_min', parseFloat(e.target.value) || undefined)}
                />
              </Grid>

              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  fullWidth
                  size="small"
                  type="number"
                  label="Max Amount"
                  value={filters.amount_max || ''}
                  onChange={(e) => handleFilterChange('amount_max', parseFloat(e.target.value) || undefined)}
                />
              </Grid>

              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  fullWidth
                  size="small"
                  label="Search"
                  placeholder="Reference, tenant, property..."
                  value={filters.search || ''}
                  onChange={(e) => handleFilterChange('search', e.target.value)}
                />
              </Grid>

              <Grid item xs={12} sm={6} md={3}>
                <Box display="flex" gap={1}>
                  <Button onClick={handleClearFilters} size="small">
                    Clear
                  </Button>
                </Box>
              </Grid>
            </Grid>
          </CardContent>
        </Card>
      )}

      {/* Bulk Actions */}
      {selectedPayments.length > 0 && (
        <Alert 
          severity="info" 
          sx={{ mb: 2 }}
          action={
            <Box>
              <Button
                size="small"
                onClick={(e) => setBulkActionAnchor(e.currentTarget)}
                endIcon={<MoreVertIcon />}
              >
                Actions ({selectedPayments.length})
              </Button>
              <Menu
                anchorEl={bulkActionAnchor}
                open={Boolean(bulkActionAnchor)}
                onClose={() => setBulkActionAnchor(null)}
              >
                <MenuItem onClick={() => handleBulkAction('export')}>
                  <ListItemIcon><DownloadIcon /></ListItemIcon>
                  <ListItemText>Export Selected</ListItemText>
                </MenuItem>
                <MenuItem onClick={() => handleBulkAction('send_reminders')}>
                  <ListItemIcon><EmailIcon /></ListItemIcon>
                  <ListItemText>Send Reminders</ListItemText>
                </MenuItem>
                <MenuItem onClick={() => handleBulkAction('mark_paid')}>
                  <ListItemIcon><PaymentIcon /></ListItemIcon>
                  <ListItemText>Mark as Paid</ListItemText>
                </MenuItem>
              </Menu>
            </Box>
          }
        >
          {selectedPayments.length} payment(s) selected
        </Alert>
      )}

      {/* Payments Table */}
      <Card>
        <CardContent sx={{ p: 0 }}>
          {isLoading && <LinearProgress />}
          
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell padding="checkbox">
                    <Checkbox
                      checked={selectedPayments.length === payments.length && payments.length > 0}
                      indeterminate={selectedPayments.length > 0 && selectedPayments.length < payments.length}
                      onChange={(e) => handleSelectAllPayments(e.target.checked)}
                    />
                  </TableCell>
                  <TableCell>Date</TableCell>
                  <TableCell>Amount</TableCell>
                  <TableCell>Tenant</TableCell>
                  <TableCell>Property</TableCell>
                  <TableCell>Method</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Reference</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {payments.map((payment) => (
                  <TableRow 
                    key={payment.id} 
                    hover
                    selected={selectedPayments.includes(payment.id)}
                  >
                    <TableCell padding="checkbox">
                      <Checkbox
                        checked={selectedPayments.includes(payment.id)}
                        onChange={(e) => handleSelectPayment(payment.id, e.target.checked)}
                      />
                    </TableCell>
                    <TableCell>
                      <Box>
                        <Typography variant="body2" fontWeight="medium">
                          {formatDate(payment.payment_date || payment.due_date)}
                        </Typography>
                        {payment.due_date && payment.payment_date !== payment.due_date && (
                          <Typography variant="caption" color="text.secondary">
                            Due: {formatDate(payment.due_date)}
                          </Typography>
                        )}
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" fontWeight="bold">
                        {formatCurrency(payment.amount)}
                      </Typography>
                      {payment.late_fee && payment.late_fee > 0 && (
                        <Typography variant="caption" color="error">
                          +{formatCurrency(payment.late_fee)} late fee
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">
                        {payment.tenant_name || payment.tenant_id}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">
                        {payment.property_name || payment.property_id || '-'}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip 
                        label={payment.method} 
                        size="small" 
                        variant="outlined" 
                      />
                    </TableCell>
                    <TableCell>
                      <PaymentStatusBadge status={payment.status} />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">
                        {payment.reference_number || '-'}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Box display="flex" gap={1}>
                        {payment.status === PaymentStatus.PENDING && (
                          <Tooltip title="Process Payment">
                            <IconButton
                              size="small"
                              onClick={() => handleProcessPayment(payment)}
                              disabled={processingPayments.includes(payment.id)}
                            >
                              <PaymentIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                        
                        <Tooltip title="View Receipt">
                          <IconButton size="small">
                            <ReceiptIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        
                        <Tooltip title="Edit">
                          <IconButton 
                            size="small"
                            onClick={() => handleEditPayment(payment)}
                          >
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          <TablePagination
            component="div"
            count={totalPayments}
            page={page}
            onPageChange={(_, newPage) => setPage(newPage)}
            rowsPerPage={pageSize}
            onRowsPerPageChange={(e) => setPageSize(parseInt(e.target.value, 10))}
            rowsPerPageOptions={[10, 25, 50, 100]}
          />
        </CardContent>
      </Card>

      {/* Payment Dialog */}
      <Dialog open={paymentDialogOpen} onClose={handleClosePaymentDialog} maxWidth="sm" fullWidth>
        <DialogTitle>
          {editingPayment ? 'Edit Payment' : 'Record New Payment'}
        </DialogTitle>
        
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogContent>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <Controller
                  name="amount"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      type="number"
                      label="Amount"
                      error={!!errors.amount}
                      helperText={errors.amount?.message}
                      inputProps={{ step: 0.01, min: 0 }}
                    />
                  )}
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <Controller
                  name="method"
                  control={control}
                  render={({ field }) => (
                    <FormControl fullWidth error={!!errors.method}>
                      <InputLabel>Payment Method</InputLabel>
                      <Select {...field} label="Payment Method">
                        {Object.values(PaymentMethod).map((method) => (
                          <MenuItem key={method} value={method}>
                            {method}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  )}
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <Controller
                  name="tenant_id"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      label="Tenant ID"
                      error={!!errors.tenant_id}
                      helperText={errors.tenant_id?.message}
                    />
                  )}
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <Controller
                  name="payment_date"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      type="date"
                      label="Payment Date"
                      error={!!errors.payment_date}
                      helperText={errors.payment_date?.message}
                      InputLabelProps={{ shrink: true }}
                    />
                  )}
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <Controller
                  name="property_id"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      label="Property ID (Optional)"
                    />
                  )}
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <Controller
                  name="invoice_id"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      label="Invoice ID (Optional)"
                    />
                  )}
                />
              </Grid>

              <Grid item xs={12}>
                <Controller
                  name="reference_number"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      label="Reference Number"
                    />
                  )}
                />
              </Grid>

              <Grid item xs={12}>
                <Controller
                  name="notes"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      multiline
                      rows={3}
                      label="Notes"
                    />
                  )}
                />
              </Grid>
            </Grid>
          </DialogContent>

          <DialogActions>
            <Button onClick={handleClosePaymentDialog}>
              Cancel
            </Button>
            <Button 
              type="submit" 
              variant="contained"
              disabled={createPaymentMutation.isPending}
            >
              {createPaymentMutation.isPending 
                ? 'Saving...' 
                : editingPayment 
                  ? 'Update Payment' 
                  : 'Record Payment'
              }
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
};

export default PaymentManagement;