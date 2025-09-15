// 🟢 WORKING: Expense Tracking with categories and approval workflow
import React, { useState } from 'react';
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
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  Chip,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Alert,
  LinearProgress
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Upload as UploadIcon,
  Download as DownloadIcon,
  CheckCircle as ApproveIcon,
  Cancel as RejectIcon,
  Receipt as ReceiptIcon,
  FilterList as FilterIcon,
  Refresh as RefreshIcon
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, Controller } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';

import { expenseService } from '@/services/expense.service';
import {
  Expense,
  ExpenseStatus,
  ExpenseCategory,
  ExpenseFormData,
  ExpenseFilters,
} from '@/types/financial.types';
import { formatCurrency, formatDate } from '@/utils/format';

const expenseSchema = yup.object({
  amount: yup.number().required('Amount is required').min(0.01, 'Amount must be greater than 0'),
  category: yup.string().required('Category is required'),
  description: yup.string().required('Description is required'),
  vendor_id: yup.string(),
  property_id: yup.string(),
  expense_date: yup.string().required('Expense date is required'),
  due_date: yup.string(),
  invoice_number: yup.string(),
  notes: yup.string(),
});

const ExpenseTracking: React.FC = () => {
  const [filters, setFilters] = useState<ExpenseFilters>({});
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [showFilters, setShowFilters] = useState(false);
  const [expenseDialogOpen, setExpenseDialogOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);

  const queryClient = useQueryClient();

  const { control, handleSubmit, reset, formState: { errors } } = useForm<ExpenseFormData>({
    resolver: yupResolver(expenseSchema),
    defaultValues: {
      amount: 0,
      category: ExpenseCategory.OTHER,
      description: '',
      vendor_id: '',
      property_id: '',
      expense_date: new Date().toISOString().split('T')[0],
      due_date: '',
      invoice_number: '',
      notes: '',
    },
  });

  // Fetch expenses
  const { data: expensesData, isLoading, refetch } = useQuery({
    queryKey: ['expenses', filters, page, pageSize],
    queryFn: () => expenseService.getExpenses(filters, page + 1, pageSize),
  });

  // Create/Update expense mutation
  const createExpenseMutation = useMutation({
    mutationFn: (data: ExpenseFormData) => 
      editingExpense 
        ? expenseService.updateExpense(editingExpense.id, data)
        : expenseService.createExpense(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      handleCloseDialog();
    },
  });

  // Approve/Reject expense mutation
  const approveExpenseMutation = useMutation({
    mutationFn: ({ expenseId, action, notes }: { expenseId: string; action: 'approve' | 'reject'; notes?: string }) =>
      expenseService.processApproval({ expense_id: expenseId, action, notes }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
    },
  });

  const handleNewExpense = () => {
    setEditingExpense(null);
    reset();
    setReceiptFile(null);
    setExpenseDialogOpen(true);
  };

  const handleEditExpense = (expense: Expense) => {
    setEditingExpense(expense);
    reset({
      amount: expense.amount,
      category: expense.category,
      description: expense.description,
      vendor_id: expense.vendor_id || '',
      property_id: expense.property_id || '',
      expense_date: expense.expense_date,
      due_date: expense.due_date || '',
      invoice_number: expense.invoice_number || '',
      notes: expense.notes || '',
    });
    setExpenseDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setExpenseDialogOpen(false);
    setEditingExpense(null);
    setReceiptFile(null);
    reset();
  };

  const handleApprove = (expense: Expense) => {
    approveExpenseMutation.mutate({
      expenseId: expense.id,
      action: 'approve',
    });
  };

  const handleReject = (expense: Expense) => {
    approveExpenseMutation.mutate({
      expenseId: expense.id,
      action: 'reject',
      notes: 'Rejected from expense tracking interface',
    });
  };

  const onSubmit = async (data: ExpenseFormData) => {
    try {
      if (receiptFile) {
        // First create the expense, then upload the receipt
        const expense = await createExpenseMutation.mutateAsync(data);
        await expenseService.uploadReceipt({
          expense_id: expense.id,
          file: receiptFile,
        });
      } else {
        await createExpenseMutation.mutateAsync(data);
      }
    } catch (error) {
      console.error('Error creating expense:', error);
    }
  };

  const getStatusColor = (status: ExpenseStatus): "default" | "primary" | "secondary" | "error" | "info" | "success" | "warning" => {
    switch (status) {
      case ExpenseStatus.DRAFT: return 'default';
      case ExpenseStatus.PENDING_APPROVAL: return 'warning';
      case ExpenseStatus.APPROVED: return 'success';
      case ExpenseStatus.REJECTED: return 'error';
      case ExpenseStatus.PAID: return 'info';
      default: return 'default';
    }
  };

  const expenses = expensesData?.results || [];
  const totalExpenses = expensesData?.count || 0;

  return (
    <Box p={3}>
      {/* Header */}
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" fontWeight="bold">
          Expense Tracking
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
            variant="outlined"
          >
            Export
          </Button>

          <Button
            startIcon={<AddIcon />}
            onClick={handleNewExpense}
            variant="contained"
          >
            Add Expense
          </Button>
        </Box>
      </Box>

      {/* Filters */}
      {showFilters && (
        <Card sx={{ mb: 3 }}>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Filter Expenses
            </Typography>
            
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6} md={3}>
                <FormControl fullWidth size="small">
                  <InputLabel>Status</InputLabel>
                  <Select
                    multiple
                    value={filters.status || []}
                    onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value as ExpenseStatus[] }))}
                  >
                    {Object.values(ExpenseStatus).map((status) => (
                      <MenuItem key={status} value={status}>
                        {status.replace('_', ' ')}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>

              <Grid item xs={12} sm={6} md={3}>
                <FormControl fullWidth size="small">
                  <InputLabel>Category</InputLabel>
                  <Select
                    multiple
                    value={filters.category || []}
                    onChange={(e) => setFilters(prev => ({ ...prev, category: e.target.value as ExpenseCategory[] }))}
                  >
                    {Object.values(ExpenseCategory).map((category) => (
                      <MenuItem key={category} value={category}>
                        {category.replace('_', ' ')}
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
                  onChange={(e) => setFilters(prev => ({ ...prev, date_from: e.target.value }))}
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
                  onChange={(e) => setFilters(prev => ({ ...prev, date_to: e.target.value }))}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>
            </Grid>
          </CardContent>
        </Card>
      )}

      {/* Expenses Table */}
      <Card>
        <CardContent sx={{ p: 0 }}>
          {isLoading && <LinearProgress />}
          
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Date</TableCell>
                  <TableCell>Description</TableCell>
                  <TableCell>Category</TableCell>
                  <TableCell>Vendor</TableCell>
                  <TableCell>Amount</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Receipt</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {expenses.map((expense) => (
                  <TableRow key={expense.id} hover>
                    <TableCell>
                      {formatDate(expense.expense_date)}
                    </TableCell>
                    <TableCell>
                      <Box>
                        <Typography variant="body2" fontWeight="medium">
                          {expense.description}
                        </Typography>
                        {expense.invoice_number && (
                          <Typography variant="caption" color="text.secondary">
                            Invoice: {expense.invoice_number}
                          </Typography>
                        )}
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Chip 
                        label={expense.category.replace('_', ' ')} 
                        size="small" 
                        variant="outlined"
                      />
                    </TableCell>
                    <TableCell>
                      {expense.vendor_name || expense.vendor_id || '-'}
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" fontWeight="bold">
                        {formatCurrency(expense.amount)}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={expense.status.replace('_', ' ')}
                        color={getStatusColor(expense.status)}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      {expense.receipt_url ? (
                        <IconButton size="small" color="primary">
                          <ReceiptIcon fontSize="small" />
                        </IconButton>
                      ) : (
                        '-'
                      )}
                    </TableCell>
                    <TableCell align="right">
                      <Box display="flex" gap={1}>
                        <IconButton
                          size="small"
                          onClick={() => handleEditExpense(expense)}
                        >
                          <EditIcon fontSize="small" />
                        </IconButton>
                        
                        {expense.status === ExpenseStatus.PENDING_APPROVAL && (
                          <>
                            <IconButton
                              size="small"
                              color="success"
                              onClick={() => handleApprove(expense)}
                            >
                              <ApproveIcon fontSize="small" />
                            </IconButton>
                            <IconButton
                              size="small"
                              color="error"
                              onClick={() => handleReject(expense)}
                            >
                              <RejectIcon fontSize="small" />
                            </IconButton>
                          </>
                        )}
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          <TablePagination
            component="div"
            count={totalExpenses}
            page={page}
            onPageChange={(_, newPage) => setPage(newPage)}
            rowsPerPage={pageSize}
            onRowsPerPageChange={(e) => setPageSize(parseInt(e.target.value, 10))}
            rowsPerPageOptions={[10, 25, 50, 100]}
          />
        </CardContent>
      </Card>

      {/* Expense Dialog */}
      <Dialog open={expenseDialogOpen} onClose={handleCloseDialog} maxWidth="md" fullWidth>
        <DialogTitle>
          {editingExpense ? 'Edit Expense' : 'Add New Expense'}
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
                  name="category"
                  control={control}
                  render={({ field }) => (
                    <FormControl fullWidth error={!!errors.category}>
                      <InputLabel>Category</InputLabel>
                      <Select {...field} label="Category">
                        {Object.values(ExpenseCategory).map((category) => (
                          <MenuItem key={category} value={category}>
                            {category.replace('_', ' ')}
                          </MenuItem>
                        ))}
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
                      fullWidth
                      label="Description"
                      error={!!errors.description}
                      helperText={errors.description?.message}
                    />
                  )}
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <Controller
                  name="expense_date"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      type="date"
                      label="Expense Date"
                      error={!!errors.expense_date}
                      helperText={errors.expense_date?.message}
                      InputLabelProps={{ shrink: true }}
                    />
                  )}
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <Controller
                  name="due_date"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      type="date"
                      label="Due Date (Optional)"
                      InputLabelProps={{ shrink: true }}
                    />
                  )}
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <Controller
                  name="vendor_id"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      label="Vendor (Optional)"
                    />
                  )}
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <Controller
                  name="invoice_number"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      label="Invoice Number (Optional)"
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

              {/* Receipt Upload */}
              <Grid item xs={12}>
                <Box>
                  <Typography variant="subtitle2" gutterBottom>
                    Receipt Upload
                  </Typography>
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
                    style={{ marginBottom: '8px' }}
                  />
                  {receiptFile && (
                    <Alert severity="info" sx={{ mt: 1 }}>
                      Selected file: {receiptFile.name}
                    </Alert>
                  )}
                </Box>
              </Grid>
            </Grid>
          </DialogContent>

          <DialogActions>
            <Button onClick={handleCloseDialog}>
              Cancel
            </Button>
            <Button 
              type="submit" 
              variant="contained"
              disabled={createExpenseMutation.isPending}
            >
              {createExpenseMutation.isPending 
                ? 'Saving...' 
                : editingExpense 
                  ? 'Update Expense' 
                  : 'Add Expense'
              }
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
};

export default ExpenseTracking;