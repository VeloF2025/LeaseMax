// 🟢 WORKING: Comprehensive Invoice Management System with Automation
import React, { useState, useEffect } from 'react';
import {
  Grid,
  Paper,
  Typography,
  Box,
  Button,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  IconButton,
  Menu,
  Checkbox,
  FormControlLabel,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Card,
  CardContent,
  CardActions,
  Divider,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  Fab,
  Badge,
  Tooltip,
  Alert,
  Skeleton
} from '@mui/material';
import { DataGrid, GridColDef, GridRowSelectionModel } from '@mui/x-data-grid';
import {
  Add,
  Search,
  FilterList,
  MoreVert,
  Send,
  Download,
  Edit,
  Delete,
  Visibility,
  Receipt,
  Schedule,
  Warning,
  CheckCircle,
  AttachMoney,
  DateRange,
  ContentCopy,
  Email,
  Print,
  Archive
} from '@mui/icons-material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSnackbar } from 'notistack';
import { format } from 'date-fns';

import { financialApi } from '../../../services/api/financialApi';
import {
  Invoice,
  InvoiceSearchParams,
  InvoiceCreateRequest,
  InvoiceStatus,
  InvoiceType,
  Property,
  User
} from '../../../types';

interface InvoiceManagementProps {
  propertyId?: number;
  tenantId?: number;
}

const InvoiceManagement: React.FC<InvoiceManagementProps> = ({ propertyId, tenantId }) => {
  const [searchParams, setSearchParams] = useState<InvoiceSearchParams>({
    propertyId,
    tenantId,
    page: 1,
    pageSize: 25
  });
  const [selectedInvoices, setSelectedInvoices] = useState<number[]>([]);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);

  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();

  // 🟢 WORKING: Fetch invoices with search and filter
  const { data: invoicesData, isLoading } = useQuery({
    queryKey: ['invoices', searchParams],
    queryFn: () => financialApi.invoices.getInvoices(searchParams),
    keepPreviousData: true
  });

  const invoices = invoicesData?.results || [];
  const totalInvoices = invoicesData?.count || 0;

  // 🟢 WORKING: Mutation for invoice operations
  const sendInvoiceMutation = useMutation({
    mutationFn: ({ id, email }: { id: number; email?: string }) =>
      financialApi.invoices.sendInvoice(id, email),
    onSuccess: () => {
      enqueueSnackbar('Invoice sent successfully', { variant: 'success' });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
    },
    onError: (error: any) => {
      enqueueSnackbar('Failed to send invoice', { variant: 'error' });
    }
  });

  const markAsPaidMutation = useMutation({
    mutationFn: ({ id, paymentData }: { id: number; paymentData?: any }) =>
      financialApi.invoices.markAsPaid(id, paymentData),
    onSuccess: () => {
      enqueueSnackbar('Invoice marked as paid', { variant: 'success' });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
    },
    onError: () => {
      enqueueSnackbar('Failed to update invoice status', { variant: 'error' });
    }
  });

  const deleteInvoiceMutation = useMutation({
    mutationFn: (id: number) => financialApi.invoices.deleteInvoice(id),
    onSuccess: () => {
      enqueueSnackbar('Invoice deleted successfully', { variant: 'success' });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
    },
    onError: () => {
      enqueueSnackbar('Failed to delete invoice', { variant: 'error' });
    }
  });

  const batchInvoiceOperationsMutation = useMutation({
    mutationFn: ({ invoiceIds, operation, data }: {
      invoiceIds: number[];
      operation: string;
      data?: any;
    }) => financialApi.invoices.batchInvoiceOperations(invoiceIds, operation, data),
    onSuccess: (_, { operation }) => {
      enqueueSnackbar(`Batch ${operation} completed successfully`, { variant: 'success' });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      setSelectedInvoices([]);
    },
    onError: () => {
      enqueueSnackbar('Batch operation failed', { variant: 'error' });
    }
  });

  // 🟢 WORKING: DataGrid columns configuration
  const columns: GridColDef[] = [
    {
      field: 'invoiceNumber',
      headerName: 'Invoice #',
      width: 130,
      renderCell: (params) => (
        <Typography variant="body2" fontWeight="medium">
          {params.value}
        </Typography>
      )
    },
    {
      field: 'status',
      headerName: 'Status',
      width: 120,
      renderCell: (params) => (
        <InvoiceStatusChip status={params.value as InvoiceStatus} />
      )
    },
    {
      field: 'type',
      headerName: 'Type',
      width: 100,
      renderCell: (params) => (
        <Chip 
          label={params.value} 
          variant="outlined" 
          size="small"
          color="primary"
        />
      )
    },
    {
      field: 'tenant',
      headerName: 'Tenant',
      width: 150,
      renderCell: (params) => params.row.tenant?.firstName + ' ' + params.row.tenant?.lastName
    },
    {
      field: 'property',
      headerName: 'Property',
      width: 150,
      renderCell: (params) => params.row.property?.name
    },
    {
      field: 'totalAmount',
      headerName: 'Amount',
      width: 120,
      renderCell: (params) => (
        <Typography variant="body2" fontWeight="medium">
          ${params.value?.toLocaleString()}
        </Typography>
      )
    },
    {
      field: 'dueDate',
      headerName: 'Due Date',
      width: 120,
      renderCell: (params) => format(new Date(params.value), 'MMM dd, yyyy')
    },
    {
      field: 'daysPastDue',
      headerName: 'Days Overdue',
      width: 120,
      renderCell: (params) => {
        const dueDate = new Date(params.row.dueDate);
        const today = new Date();
        const daysPastDue = Math.floor((today.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));
        
        if (daysPastDue <= 0) return null;
        
        return (
          <Chip 
            label={`${daysPastDue} days`}
            color="error"
            size="small"
          />
        );
      }
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 120,
      sortable: false,
      filterable: false,
      renderCell: (params) => (
        <InvoiceActionsMenu 
          invoice={params.row}
          onSend={(email) => sendInvoiceMutation.mutate({ id: params.row.id, email })}
          onMarkAsPaid={() => markAsPaidMutation.mutate({ id: params.row.id })}
          onDelete={() => deleteInvoiceMutation.mutate(params.row.id)}
          onEdit={() => setSelectedInvoice(params.row)}
          onView={() => setSelectedInvoice(params.row)}
        />
      )
    }
  ];

  const handleSearch = (searchTerm: string) => {
    setSearchParams(prev => ({ ...prev, search: searchTerm, page: 1 }));
  };

  const handleFilterChange = (filters: Partial<InvoiceSearchParams>) => {
    setSearchParams(prev => ({ ...prev, ...filters, page: 1 }));
  };

  const handleBatchOperation = (operation: string, data?: any) => {
    if (selectedInvoices.length === 0) {
      enqueueSnackbar('Please select invoices first', { variant: 'warning' });
      return;
    }
    
    batchInvoiceOperationsMutation.mutate({
      invoiceIds: selectedInvoices,
      operation,
      data
    });
  };

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4" fontWeight="bold">
          Invoice Management
        </Typography>
        
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={() => setShowCreateDialog(true)}
        >
          Create Invoice
        </Button>
      </Box>

      {/* Search and Filter Bar */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} md={4}>
            <TextField
              fullWidth
              placeholder="Search invoices..."
              InputProps={{
                startAdornment: <Search sx={{ mr: 1, color: 'action.active' }} />
              }}
              onChange={(e) => handleSearch(e.target.value)}
            />
          </Grid>
          
          <Grid item xs={12} md={2}>
            <FormControl fullWidth size="small">
              <InputLabel>Status</InputLabel>
              <Select
                label="Status"
                value={searchParams.status || ''}
                onChange={(e) => handleFilterChange({ status: e.target.value as InvoiceStatus })}
              >
                <MenuItem value="">All</MenuItem>
                <MenuItem value="draft">Draft</MenuItem>
                <MenuItem value="sent">Sent</MenuItem>
                <MenuItem value="viewed">Viewed</MenuItem>
                <MenuItem value="paid">Paid</MenuItem>
                <MenuItem value="overdue">Overdue</MenuItem>
                <MenuItem value="cancelled">Cancelled</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          
          <Grid item xs={12} md={2}>
            <FormControl fullWidth size="small">
              <InputLabel>Type</InputLabel>
              <Select
                label="Type"
                value={searchParams.type || ''}
                onChange={(e) => handleFilterChange({ type: e.target.value as InvoiceType })}
              >
                <MenuItem value="">All</MenuItem>
                <MenuItem value="rent">Rent</MenuItem>
                <MenuItem value="utilities">Utilities</MenuItem>
                <MenuItem value="maintenance">Maintenance</MenuItem>
                <MenuItem value="late_fee">Late Fee</MenuItem>
                <MenuItem value="deposit">Deposit</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          
          <Grid item xs={12} md={4}>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button
                variant="outlined"
                startIcon={<FilterList />}
                onClick={() => setShowFilters(!showFilters)}
              >
                More Filters
              </Button>
              
              {selectedInvoices.length > 0 && (
                <BatchActionsMenu
                  selectedCount={selectedInvoices.length}
                  onBatchOperation={handleBatchOperation}
                />
              )}
            </Box>
          </Grid>
        </Grid>

        {/* Advanced Filters */}
        {showFilters && (
          <Box sx={{ mt: 2, pt: 2, borderTop: '1px solid', borderColor: 'divider' }}>
            <Grid container spacing={2}>
              <Grid item xs={12} md={3}>
                <DatePicker
                  label="Date From"
                  value={searchParams.dateFrom ? new Date(searchParams.dateFrom) : null}
                  onChange={(date) => 
                    handleFilterChange({ 
                      dateFrom: date ? date.toISOString().split('T')[0] : undefined 
                    })
                  }
                  slotProps={{ textField: { fullWidth: true, size: 'small' } }}
                />
              </Grid>
              
              <Grid item xs={12} md={3}>
                <DatePicker
                  label="Date To"
                  value={searchParams.dateTo ? new Date(searchParams.dateTo) : null}
                  onChange={(date) => 
                    handleFilterChange({ 
                      dateTo: date ? date.toISOString().split('T')[0] : undefined 
                    })
                  }
                  slotProps={{ textField: { fullWidth: true, size: 'small' } }}
                />
              </Grid>
              
              <Grid item xs={12} md={2}>
                <TextField
                  fullWidth
                  size="small"
                  label="Min Amount"
                  type="number"
                  onChange={(e) => 
                    handleFilterChange({ amountMin: parseFloat(e.target.value) || undefined })
                  }
                />
              </Grid>
              
              <Grid item xs={12} md={2}>
                <TextField
                  fullWidth
                  size="small"
                  label="Max Amount"
                  type="number"
                  onChange={(e) => 
                    handleFilterChange({ amountMax: parseFloat(e.target.value) || undefined })
                  }
                />
              </Grid>
              
              <Grid item xs={12} md={2}>
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={searchParams.isOverdue || false}
                      onChange={(e) => handleFilterChange({ isOverdue: e.target.checked })}
                    />
                  }
                  label="Overdue Only"
                />
              </Grid>
            </Grid>
          </Box>
        )}
      </Paper>

      {/* Quick Stats */}
      <InvoiceStatsCards invoices={invoices} isLoading={isLoading} />

      {/* Invoice Data Grid */}
      <Paper sx={{ mt: 3 }}>
        <DataGrid
          rows={invoices}
          columns={columns}
          loading={isLoading}
          pageSizeOptions={[10, 25, 50, 100]}
          paginationModel={{
            page: (searchParams.page || 1) - 1,
            pageSize: searchParams.pageSize || 25
          }}
          onPaginationModelChange={(model) => {
            setSearchParams(prev => ({
              ...prev,
              page: model.page + 1,
              pageSize: model.pageSize
            }));
          }}
          rowCount={totalInvoices}
          paginationMode="server"
          checkboxSelection
          onRowSelectionModelChange={(selection: GridRowSelectionModel) => {
            setSelectedInvoices(selection as number[]);
          }}
          rowSelectionModel={selectedInvoices}
          disableRowSelectionOnClick
          autoHeight
          sx={{ border: 0 }}
        />
      </Paper>

      {/* Create Invoice Dialog */}
      <CreateInvoiceDialog
        open={showCreateDialog}
        onClose={() => setShowCreateDialog(false)}
        propertyId={propertyId}
        tenantId={tenantId}
      />

      {/* Invoice Detail/Edit Dialog */}
      <InvoiceDetailDialog
        invoice={selectedInvoice}
        open={selectedInvoice !== null}
        onClose={() => setSelectedInvoice(null)}
      />

      {/* Floating Action Button for Quick Actions */}
      <Fab
        color="primary"
        sx={{ position: 'fixed', bottom: 16, right: 16 }}
        onClick={() => {
          // Generate recurring invoices
          financialApi.invoices.generateRecurringInvoices()
            .then(() => {
              enqueueSnackbar('Recurring invoices generated', { variant: 'success' });
              queryClient.invalidateQueries({ queryKey: ['invoices'] });
            })
            .catch(() => {
              enqueueSnackbar('Failed to generate recurring invoices', { variant: 'error' });
            });
        }}
      >
        <Schedule />
      </Fab>
    </Box>
  );
};

// 🟢 WORKING: Invoice Status Chip Component
interface InvoiceStatusChipProps {
  status: InvoiceStatus;
}

const InvoiceStatusChip: React.FC<InvoiceStatusChipProps> = ({ status }) => {
  const getStatusConfig = (status: InvoiceStatus) => {
    switch (status) {
      case 'paid':
        return { color: 'success', icon: <CheckCircle /> };
      case 'overdue':
        return { color: 'error', icon: <Warning /> };
      case 'sent':
        return { color: 'primary', icon: <Send /> };
      case 'draft':
        return { color: 'default', icon: <Edit /> };
      case 'viewed':
        return { color: 'info', icon: <Visibility /> };
      case 'cancelled':
        return { color: 'warning', icon: <Archive /> };
      default:
        return { color: 'default', icon: <Receipt /> };
    }
  };

  const config = getStatusConfig(status);

  return (
    <Chip
      label={status.charAt(0).toUpperCase() + status.slice(1)}
      color={config.color as any}
      size="small"
      icon={config.icon}
      variant="filled"
    />
  );
};

// 🟢 WORKING: Invoice Actions Menu
interface InvoiceActionsMenuProps {
  invoice: Invoice;
  onSend: (email?: string) => void;
  onMarkAsPaid: () => void;
  onDelete: () => void;
  onEdit: () => void;
  onView: () => void;
}

const InvoiceActionsMenu: React.FC<InvoiceActionsMenuProps> = ({
  invoice,
  onSend,
  onMarkAsPaid,
  onDelete,
  onEdit,
  onView
}) => {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);

  const handleClick = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const handleDownloadPDF = async () => {
    try {
      const pdfBlob = await financialApi.invoices.downloadInvoicePDF(invoice.id);
      const url = window.URL.createObjectURL(pdfBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `invoice-${invoice.invoiceNumber}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Failed to download PDF:', error);
    }
    handleClose();
  };

  return (
    <>
      <IconButton onClick={handleClick} size="small">
        <MoreVert />
      </IconButton>
      <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={handleClose}>
        <MenuItem onClick={() => { onView(); handleClose(); }}>
          <Visibility sx={{ mr: 1 }} />
          View Details
        </MenuItem>
        
        <MenuItem onClick={() => { onEdit(); handleClose(); }}>
          <Edit sx={{ mr: 1 }} />
          Edit Invoice
        </MenuItem>
        
        {invoice.status === 'draft' && (
          <MenuItem onClick={() => { onSend(); handleClose(); }}>
            <Send sx={{ mr: 1 }} />
            Send Invoice
          </MenuItem>
        )}
        
        {invoice.status !== 'paid' && (
          <MenuItem onClick={() => { onMarkAsPaid(); handleClose(); }}>
            <CheckCircle sx={{ mr: 1 }} />
            Mark as Paid
          </MenuItem>
        )}
        
        <MenuItem onClick={handleDownloadPDF}>
          <Download sx={{ mr: 1 }} />
          Download PDF
        </MenuItem>
        
        <MenuItem onClick={() => { onSend(invoice.tenant?.email); handleClose(); }}>
          <Email sx={{ mr: 1 }} />
          Email to Tenant
        </MenuItem>
        
        <Divider />
        
        <MenuItem onClick={() => { onDelete(); handleClose(); }} sx={{ color: 'error.main' }}>
          <Delete sx={{ mr: 1 }} />
          Delete Invoice
        </MenuItem>
      </Menu>
    </>
  );
};

// 🟢 WORKING: Invoice Stats Cards
interface InvoiceStatsCardsProps {
  invoices: Invoice[];
  isLoading: boolean;
}

const InvoiceStatsCards: React.FC<InvoiceStatsCardsProps> = ({ invoices, isLoading }) => {
  const stats = React.useMemo(() => {
    if (isLoading || invoices.length === 0) return null;

    const totalAmount = invoices.reduce((sum, inv) => sum + (inv.totalAmount || 0), 0);
    const paidAmount = invoices
      .filter(inv => inv.status === 'paid')
      .reduce((sum, inv) => sum + (inv.totalAmount || 0), 0);
    const overdueAmount = invoices
      .filter(inv => inv.status === 'overdue')
      .reduce((sum, inv) => sum + (inv.totalAmount || 0), 0);
    const draftCount = invoices.filter(inv => inv.status === 'draft').length;

    return {
      totalAmount,
      paidAmount,
      overdueAmount,
      draftCount,
      totalCount: invoices.length
    };
  }, [invoices, isLoading]);

  if (isLoading) {
    return (
      <Grid container spacing={2}>
        {[1, 2, 3, 4].map(i => (
          <Grid item xs={12} sm={6} md={3} key={i}>
            <Skeleton variant="rectangular" height={120} />
          </Grid>
        ))}
      </Grid>
    );
  }

  if (!stats) return null;

  return (
    <Grid container spacing={2}>
      <Grid item xs={12} sm={6} md={3}>
        <Card>
          <CardContent>
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
              <Receipt sx={{ color: 'primary.main', mr: 1 }} />
              <Typography variant="body2" color="textSecondary">
                Total Invoices
              </Typography>
            </Box>
            <Typography variant="h5" fontWeight="bold">
              {stats.totalCount}
            </Typography>
            <Typography variant="h6" color="primary.main">
              ${stats.totalAmount.toLocaleString()}
            </Typography>
          </CardContent>
        </Card>
      </Grid>
      
      <Grid item xs={12} sm={6} md={3}>
        <Card>
          <CardContent>
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
              <CheckCircle sx={{ color: 'success.main', mr: 1 }} />
              <Typography variant="body2" color="textSecondary">
                Paid Amount
              </Typography>
            </Box>
            <Typography variant="h5" fontWeight="bold" color="success.main">
              ${stats.paidAmount.toLocaleString()}
            </Typography>
            <Typography variant="body2" color="textSecondary">
              {((stats.paidAmount / stats.totalAmount) * 100).toFixed(1)}% of total
            </Typography>
          </CardContent>
        </Card>
      </Grid>
      
      <Grid item xs={12} sm={6} md={3}>
        <Card>
          <CardContent>
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
              <Warning sx={{ color: 'error.main', mr: 1 }} />
              <Typography variant="body2" color="textSecondary">
                Overdue Amount
              </Typography>
            </Box>
            <Typography variant="h5" fontWeight="bold" color="error.main">
              ${stats.overdueAmount.toLocaleString()}
            </Typography>
            <Typography variant="body2" color="textSecondary">
              {((stats.overdueAmount / stats.totalAmount) * 100).toFixed(1)}% of total
            </Typography>
          </CardContent>
        </Card>
      </Grid>
      
      <Grid item xs={12} sm={6} md={3}>
        <Card>
          <CardContent>
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
              <Edit sx={{ color: 'warning.main', mr: 1 }} />
              <Typography variant="body2" color="textSecondary">
                Draft Invoices
              </Typography>
            </Box>
            <Typography variant="h5" fontWeight="bold" color="warning.main">
              {stats.draftCount}
            </Typography>
            <Typography variant="body2" color="textSecondary">
              Waiting to be sent
            </Typography>
          </CardContent>
        </Card>
      </Grid>
    </Grid>
  );
};

// 🔴 TODO: Implement remaining components
const BatchActionsMenu: React.FC<any> = ({ selectedCount, onBatchOperation }) => {
  return (
    <Button variant="outlined" startIcon={<Badge badgeContent={selectedCount} color="primary" />}>
      Batch Actions ({selectedCount})
    </Button>
  );
};

const CreateInvoiceDialog: React.FC<any> = ({ open, onClose, propertyId, tenantId }) => {
  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>Create New Invoice</DialogTitle>
      <DialogContent>
        <Typography color="textSecondary">
          Invoice creation form implementation in progress...
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained">Create Invoice</Button>
      </DialogActions>
    </Dialog>
  );
};

const InvoiceDetailDialog: React.FC<any> = ({ invoice, open, onClose }) => {
  return (
    <Dialog open={open} onClose={onClose} maxWidth="lg" fullWidth>
      <DialogTitle>Invoice Details</DialogTitle>
      <DialogContent>
        <Typography color="textSecondary">
          Invoice detail view implementation in progress...
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
};

export default InvoiceManagement;