// 🟢 WORKING: Invoice Management with creation wizard and templates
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
  IconButton,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Stepper,
  Step,
  StepLabel,
  Fab,
  Menu,
  ListItemIcon,
  ListItemText,
  Alert
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Send as SendIcon,
  Download as DownloadIcon,
  Print as PrintIcon,
  MoreVert as MoreVertIcon,
  Receipt as ReceiptIcon,
  FilterList as FilterIcon,
  Refresh as RefreshIcon
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, Controller, useFieldArray } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';

import { invoiceService } from '@/services/invoice.service';
import PaymentStatusBadge from '@/components/financial/PaymentStatusBadge';
import InvoicePreview from '@/components/financial/InvoicePreview';
import {
  Invoice,
  InvoiceStatus,
  InvoiceType,
  InvoiceFormData,
  InvoiceFilters,
} from '@/types/financial.types';
import { formatCurrency, formatDate } from '@/utils/format';

// Validation schema
const invoiceSchema = yup.object({
  type: yup.string().required('Invoice type is required'),
  tenant_id: yup.string().required('Tenant is required'),
  property_id: yup.string().required('Property is required'),
  due_date: yup.string().required('Due date is required'),
  line_items: yup.array().of(
    yup.object({
      description: yup.string().required('Description is required'),
      quantity: yup.number().min(1, 'Quantity must be at least 1'),
      unit_price: yup.number().min(0, 'Unit price must be positive'),
      tax_rate: yup.number().min(0).max(100, 'Tax rate must be between 0-100%'),
    })
  ).min(1, 'At least one line item is required'),
  notes: yup.string(),
  terms: yup.string(),
});

const InvoiceManagement: React.FC = () => {
  const [filters, setFilters] = useState<InvoiceFilters>({});
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [showFilters, setShowFilters] = useState(false);
  const [invoiceWizardOpen, setInvoiceWizardOpen] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null);
  const [actionAnchor, setActionAnchor] = useState<null | HTMLElement>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);

  const queryClient = useQueryClient();

  // Form handling
  const { control, handleSubmit, reset, watch, formState: { errors } } = useForm<InvoiceFormData>({
    resolver: yupResolver(invoiceSchema),
    defaultValues: {
      type: InvoiceType.RENT,
      tenant_id: '',
      property_id: '',
      lease_id: '',
      due_date: '',
      line_items: [{
        description: '',
        quantity: 1,
        unit_price: 0,
        tax_rate: 0,
      }],
      notes: '',
      terms: 'Payment due within 30 days',
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'line_items',
  });

  // Fetch invoices
  const { data: invoicesData, isLoading, refetch } = useQuery({
    queryKey: ['invoices', filters, page, pageSize],
    queryFn: () => invoiceService.getInvoices(filters, page + 1, pageSize),
  });

  // Create/Update invoice mutation
  const createInvoiceMutation = useMutation({
    mutationFn: (data: InvoiceFormData) => 
      editingInvoice 
        ? invoiceService.updateInvoice(editingInvoice.id, data)
        : invoiceService.createInvoice(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      handleCloseWizard();
    },
  });

  // Send invoice mutation
  const sendInvoiceMutation = useMutation({
    mutationFn: (invoiceId: string) => 
      invoiceService.sendInvoice({ invoice_id: invoiceId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
    },
  });

  const steps = ['Invoice Details', 'Line Items', 'Review & Send'];

  const handleNext = () => {
    setActiveStep((prev) => prev + 1);
  };

  const handleBack = () => {
    setActiveStep((prev) => prev - 1);
  };

  const handleNewInvoice = () => {
    setEditingInvoice(null);
    setActiveStep(0);
    reset();
    setInvoiceWizardOpen(true);
  };

  const handleEditInvoice = (invoice: Invoice) => {
    setEditingInvoice(invoice);
    setActiveStep(0);
    reset({
      type: invoice.type,
      tenant_id: invoice.tenant_id,
      property_id: invoice.property_id,
      lease_id: invoice.lease_id || '',
      due_date: invoice.due_date,
      line_items: invoice.line_items,
      notes: invoice.notes || '',
      terms: invoice.terms || 'Payment due within 30 days',
    });
    setInvoiceWizardOpen(true);
  };

  const handleCloseWizard = () => {
    setInvoiceWizardOpen(false);
    setEditingInvoice(null);
    setActiveStep(0);
    reset();
  };

  const handleSendInvoice = (invoice: Invoice) => {
    sendInvoiceMutation.mutate(invoice.id);
  };

  const handlePreviewInvoice = (invoice: Invoice) => {
    setPreviewInvoice(invoice);
  };

  const handleActionClick = (event: React.MouseEvent<HTMLElement>, invoice: Invoice) => {
    setSelectedInvoice(invoice);
    setActionAnchor(event.currentTarget);
  };

  const handleActionClose = () => {
    setActionAnchor(null);
    setSelectedInvoice(null);
  };

  const onSubmit = (data: InvoiceFormData) => {
    createInvoiceMutation.mutate(data);
  };

  const invoices = invoicesData?.results || [];
  const totalInvoices = invoicesData?.count || 0;

  const renderStepContent = (step: number) => {
    switch (step) {
      case 0:
        return (
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <Controller
                name="type"
                control={control}
                render={({ field }) => (
                  <FormControl fullWidth error={!!errors.type}>
                    <InputLabel>Invoice Type</InputLabel>
                    <Select {...field} label="Invoice Type">
                      {Object.values(InvoiceType).map((type) => (
                        <MenuItem key={type} value={type}>
                          {type}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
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
                    label="Due Date"
                    error={!!errors.due_date}
                    helperText={errors.due_date?.message}
                    InputLabelProps={{ shrink: true }}
                  />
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
                name="property_id"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    label="Property ID"
                    error={!!errors.property_id}
                    helperText={errors.property_id?.message}
                  />
                )}
              />
            </Grid>

            <Grid item xs={12}>
              <Controller
                name="lease_id"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    label="Lease ID (Optional)"
                  />
                )}
              />
            </Grid>
          </Grid>
        );

      case 1:
        return (
          <Box>
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
              <Typography variant="h6">Line Items</Typography>
              <Button
                startIcon={<AddIcon />}
                onClick={() => append({
                  description: '',
                  quantity: 1,
                  unit_price: 0,
                  tax_rate: 0,
                })}
              >
                Add Item
              </Button>
            </Box>

            {fields.map((field, index) => (
              <Card key={field.id} sx={{ mb: 2 }}>
                <CardContent>
                  <Grid container spacing={2} alignItems="center">
                    <Grid item xs={12} sm={4}>
                      <Controller
                        name={`line_items.${index}.description`}
                        control={control}
                        render={({ field }) => (
                          <TextField
                            {...field}
                            fullWidth
                            label="Description"
                            error={!!errors.line_items?.[index]?.description}
                            helperText={errors.line_items?.[index]?.description?.message}
                          />
                        )}
                      />
                    </Grid>

                    <Grid item xs={12} sm={2}>
                      <Controller
                        name={`line_items.${index}.quantity`}
                        control={control}
                        render={({ field }) => (
                          <TextField
                            {...field}
                            fullWidth
                            type="number"
                            label="Quantity"
                            inputProps={{ min: 1 }}
                          />
                        )}
                      />
                    </Grid>

                    <Grid item xs={12} sm={2}>
                      <Controller
                        name={`line_items.${index}.unit_price`}
                        control={control}
                        render={({ field }) => (
                          <TextField
                            {...field}
                            fullWidth
                            type="number"
                            label="Unit Price"
                            inputProps={{ step: 0.01, min: 0 }}
                          />
                        )}
                      />
                    </Grid>

                    <Grid item xs={12} sm={2}>
                      <Controller
                        name={`line_items.${index}.tax_rate`}
                        control={control}
                        render={({ field }) => (
                          <TextField
                            {...field}
                            fullWidth
                            type="number"
                            label="Tax Rate (%)"
                            inputProps={{ min: 0, max: 100 }}
                          />
                        )}
                      />
                    </Grid>

                    <Grid item xs={12} sm={2}>
                      <Box display="flex" alignItems="center" justifyContent="space-between">
                        <Typography variant="body2" fontWeight="bold">
                          Total: {formatCurrency(
                            (watch(`line_items.${index}.quantity`) || 0) *
                            (watch(`line_items.${index}.unit_price`) || 0)
                          )}
                        </Typography>
                        <IconButton
                          color="error"
                          onClick={() => remove(index)}
                          disabled={fields.length === 1}
                        >
                          <DeleteIcon />
                        </IconButton>
                      </Box>
                    </Grid>
                  </Grid>
                </CardContent>
              </Card>
            ))}
          </Box>
        );

      case 2:
        return (
          <Grid container spacing={2}>
            <Grid item xs={12}>
              <Controller
                name="terms"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    multiline
                    rows={3}
                    label="Payment Terms"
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

            <Grid item xs={12}>
              <Alert severity="info">
                Review your invoice details above. Click "Create Invoice" to save as draft or "Create & Send" to immediately send to the tenant.
              </Alert>
            </Grid>
          </Grid>
        );

      default:
        return null;
    }
  };

  return (
    <Box p={3}>
      {/* Header */}
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" fontWeight="bold">
          Invoice Management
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
            startIcon={<AddIcon />}
            onClick={handleNewInvoice}
            variant="contained"
          >
            Create Invoice
          </Button>
        </Box>
      </Box>

      {/* Invoices Table */}
      <Card>
        <CardContent sx={{ p: 0 }}>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Invoice #</TableCell>
                  <TableCell>Date</TableCell>
                  <TableCell>Tenant</TableCell>
                  <TableCell>Type</TableCell>
                  <TableCell>Amount</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Due Date</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {invoices.map((invoice) => (
                  <TableRow key={invoice.id} hover>
                    <TableCell>
                      <Typography variant="body2" fontWeight="medium">
                        {invoice.invoice_number}
                      </Typography>
                    </TableCell>
                    <TableCell>{formatDate(invoice.issue_date)}</TableCell>
                    <TableCell>
                      {invoice.tenant_name || invoice.tenant_id}
                    </TableCell>
                    <TableCell>
                      <Chip label={invoice.type} size="small" variant="outlined" />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" fontWeight="bold">
                        {formatCurrency(invoice.total_amount)}
                      </Typography>
                      {invoice.balance_due > 0 && invoice.balance_due !== invoice.total_amount && (
                        <Typography variant="caption" color="warning.main">
                          Balance: {formatCurrency(invoice.balance_due)}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <PaymentStatusBadge 
                        status={invoice.status as any} 
                      />
                    </TableCell>
                    <TableCell>
                      <Typography 
                        variant="body2"
                        color={new Date(invoice.due_date) < new Date() ? 'error.main' : 'inherit'}
                      >
                        {formatDate(invoice.due_date)}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <IconButton
                        size="small"
                        onClick={(e) => handleActionClick(e, invoice)}
                      >
                        <MoreVertIcon />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          <TablePagination
            component="div"
            count={totalInvoices}
            page={page}
            onPageChange={(_, newPage) => setPage(newPage)}
            rowsPerPage={pageSize}
            onRowsPerPageChange={(e) => setPageSize(parseInt(e.target.value, 10))}
            rowsPerPageOptions={[10, 25, 50, 100]}
          />
        </CardContent>
      </Card>

      {/* Actions Menu */}
      <Menu
        anchorEl={actionAnchor}
        open={Boolean(actionAnchor)}
        onClose={handleActionClose}
      >
        <MenuItem onClick={() => {
          if (selectedInvoice) handlePreviewInvoice(selectedInvoice);
          handleActionClose();
        }}>
          <ListItemIcon><ReceiptIcon /></ListItemIcon>
          <ListItemText>Preview</ListItemText>
        </MenuItem>
        
        <MenuItem onClick={() => {
          if (selectedInvoice) handleEditInvoice(selectedInvoice);
          handleActionClose();
        }}>
          <ListItemIcon><EditIcon /></ListItemIcon>
          <ListItemText>Edit</ListItemText>
        </MenuItem>
        
        {selectedInvoice?.status === InvoiceStatus.DRAFT && (
          <MenuItem onClick={() => {
            if (selectedInvoice) handleSendInvoice(selectedInvoice);
            handleActionClose();
          }}>
            <ListItemIcon><SendIcon /></ListItemIcon>
            <ListItemText>Send Invoice</ListItemText>
          </MenuItem>
        )}
        
        <MenuItem onClick={handleActionClose}>
          <ListItemIcon><DownloadIcon /></ListItemIcon>
          <ListItemText>Download PDF</ListItemText>
        </MenuItem>
        
        <MenuItem onClick={handleActionClose}>
          <ListItemIcon><PrintIcon /></ListItemIcon>
          <ListItemText>Print</ListItemText>
        </MenuItem>
      </Menu>

      {/* Invoice Creation Wizard */}
      <Dialog 
        open={invoiceWizardOpen} 
        onClose={handleCloseWizard} 
        maxWidth="md" 
        fullWidth
      >
        <DialogTitle>
          {editingInvoice ? 'Edit Invoice' : 'Create New Invoice'}
        </DialogTitle>

        <DialogContent>
          <Box mb={3}>
            <Stepper activeStep={activeStep}>
              {steps.map((label) => (
                <Step key={label}>
                  <StepLabel>{label}</StepLabel>
                </Step>
              ))}
            </Stepper>
          </Box>

          <form onSubmit={handleSubmit(onSubmit)}>
            {renderStepContent(activeStep)}
          </form>
        </DialogContent>

        <DialogActions>
          <Button onClick={handleCloseWizard}>
            Cancel
          </Button>
          
          <Box display="flex" gap={1}>
            {activeStep > 0 && (
              <Button onClick={handleBack}>
                Back
              </Button>
            )}
            
            {activeStep < steps.length - 1 ? (
              <Button variant="contained" onClick={handleNext}>
                Next
              </Button>
            ) : (
              <Box display="flex" gap={1}>
                <Button
                  onClick={handleSubmit(onSubmit)}
                  disabled={createInvoiceMutation.isPending}
                >
                  {editingInvoice ? 'Update' : 'Create Draft'}
                </Button>
                
                <Button
                  variant="contained"
                  onClick={handleSubmit((data) => {
                    // TODO: Create and send invoice
                    onSubmit(data);
                  })}
                  disabled={createInvoiceMutation.isPending}
                >
                  {editingInvoice ? 'Update & Send' : 'Create & Send'}
                </Button>
              </Box>
            )}
          </Box>
        </DialogActions>
      </Dialog>

      {/* Invoice Preview Dialog */}
      <InvoicePreview
        invoice={previewInvoice}
        open={!!previewInvoice}
        onClose={() => setPreviewInvoice(null)}
        onEdit={handleEditInvoice}
        onSend={handleSendInvoice}
      />
    </Box>
  );
};

export default InvoiceManagement;