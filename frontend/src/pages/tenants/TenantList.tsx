// 🟢 WORKING: Advanced tenant list page with filtering, search, and bulk actions
import React, { useState, useCallback, useEffect } from 'react';
import {
  Box,
  Paper,
  Grid,
  TextField,
  InputAdornment,
  IconButton,
  Tooltip,
  Button,
  Typography,
  Chip,
  Menu,
  MenuItem,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  Select,
  Checkbox,
  ListItemText,
  Fab,
  Backdrop,
  CircularProgress
} from '@mui/material';
import {
  DataGrid,
  GridColDef,
  GridRowSelectionModel,
  GridToolbar,
  GridActionsCellItem,
  GridRowParams
} from '@mui/x-data-grid';
import {
  Search,
  FilterList,
  Add,
  Visibility,
  Edit,
  Phone,
  Email,
  Sms,
  FileDownload,
  MoreVert,
  PersonAdd,
  Send
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSnackbar } from 'notistack';
import { format } from 'date-fns';

import { tenantService } from '../../services/tenant.service';
import { useDebounce } from '../../hooks/useDebounce';
import { TenantUser, TenantFilter, TenantBulkAction } from '../../types/tenant';
import TenantCard from '../../components/tenants/TenantCard';
import TenantFilters from '../../components/tenants/TenantFilters';
import TenantStatusBadge from '../../components/tenants/TenantStatusBadge';

// Mock properties data - in real app, fetch from API
const MOCK_PROPERTIES = [
  { id: 1, name: 'Sunset Apartments', address: '123 Main St' },
  { id: 2, name: 'Riverside Complex', address: '456 Oak Ave' },
  { id: 3, name: 'Downtown Towers', address: '789 First St' }
];

const TenantList: React.FC = () => {
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const queryClient = useQueryClient();

  // State management
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState<TenantFilter>({});
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('table');
  const [showFilters, setShowFilters] = useState(false);
  const [selectedTenants, setSelectedTenants] = useState<GridRowSelectionModel>([]);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [bulkActionAnchor, setBulkActionAnchor] = useState<null | HTMLElement>(null);
  const [bulkActionDialog, setBulkActionDialog] = useState<{
    open: boolean;
    action: string;
    title: string;
  }>({ open: false, action: '', title: '' });

  // Debounced search
  const debouncedSearch = useDebounce(searchTerm, 300);

  // Fetch tenants data
  const {
    data: tenantsData,
    isLoading,
    error
  } = useQuery({
    queryKey: ['tenants', { page, pageSize, search: debouncedSearch, ...filters }],
    queryFn: () => tenantService.getTenants({
      page: page + 1,
      pageSize,
      search: debouncedSearch,
      filters
    })
  });

  // Bulk action mutation
  const bulkActionMutation = useMutation({
    mutationFn: (action: TenantBulkAction) => tenantService.performBulkAction(action),
    onSuccess: (result) => {
      enqueueSnackbar(
        `Bulk action completed: ${result.success} successful, ${result.failed} failed`,
        { variant: result.failed > 0 ? 'warning' : 'success' }
      );
      queryClient.invalidateQueries({ queryKey: ['tenants'] });
      setSelectedTenants([]);
      setBulkActionDialog({ open: false, action: '', title: '' });
    },
    onError: (error: any) => {
      enqueueSnackbar(`Bulk action failed: ${error.message}`, { variant: 'error' });
    }
  });

  // Export mutation
  const exportMutation = useMutation({
    mutationFn: (options: any) => tenantService.exportTenants(options),
    onSuccess: (result) => {
      window.open(result.downloadUrl, '_blank');
      enqueueSnackbar('Export completed successfully', { variant: 'success' });
    },
    onError: (error: any) => {
      enqueueSnackbar(`Export failed: ${error.message}`, { variant: 'error' });
    }
  });

  // Data grid columns
  const columns: GridColDef[] = [
    {
      field: 'name',
      headerName: 'Name',
      width: 200,
      renderCell: (params) => (
        <Box display="flex" alignItems="center">
          <Box>
            <Typography variant="body2" fontWeight="medium">
              {params.row.firstName} {params.row.lastName}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              ID: {params.row.id}
            </Typography>
          </Box>
        </Box>
      )
    },
    {
      field: 'email',
      headerName: 'Email',
      width: 220,
      renderCell: (params) => (
        <Typography variant="body2" color="primary.main" sx={{ cursor: 'pointer' }}>
          {params.value}
        </Typography>
      )
    },
    {
      field: 'phone',
      headerName: 'Phone',
      width: 150,
      renderCell: (params) => (
        <Typography variant="body2">
          {params.value || '-'}
        </Typography>
      )
    },
    {
      field: 'currentLease',
      headerName: 'Property',
      width: 180,
      renderCell: (params) => (
        <Box>
          <Typography variant="body2" noWrap>
            {params.row.currentLease?.propertyName || '-'}
          </Typography>
          {params.row.currentLease?.unitNumber && (
            <Typography variant="caption" color="text.secondary">
              Unit {params.row.currentLease.unitNumber}
            </Typography>
          )}
        </Box>
      )
    },
    {
      field: 'leaseStatus',
      headerName: 'Lease Status',
      width: 130,
      renderCell: (params) => (
        params.row.currentLease?.leaseStatus ? (
          <TenantStatusBadge 
            type="lease" 
            status={params.row.currentLease.leaseStatus} 
          />
        ) : (
          <Chip label="No Lease" size="small" variant="outlined" />
        )
      )
    },
    {
      field: 'paymentStatus',
      headerName: 'Payment',
      width: 120,
      renderCell: (params) => (
        params.row.paymentStatus ? (
          <TenantStatusBadge 
            type="payment" 
            status={params.row.paymentStatus} 
          />
        ) : (
          <Chip label="Unknown" size="small" variant="outlined" />
        )
      )
    },
    {
      field: 'monthlyRent',
      headerName: 'Rent',
      width: 120,
      renderCell: (params) => (
        <Typography variant="body2" fontWeight="medium">
          {params.row.currentLease?.monthlyRent ? 
            new Intl.NumberFormat('en-US', {
              style: 'currency',
              currency: 'USD'
            }).format(params.row.currentLease.monthlyRent) : '-'
          }
        </Typography>
      )
    },
    {
      field: 'createdAt',
      headerName: 'Tenant Since',
      width: 120,
      renderCell: (params) => (
        <Typography variant="body2">
          {format(new Date(params.value), 'MMM yyyy')}
        </Typography>
      )
    },
    {
      field: 'actions',
      type: 'actions',
      headerName: 'Actions',
      width: 120,
      getActions: (params: GridRowParams) => [
        <GridActionsCellItem
          key="view"
          icon={<Tooltip title="View Profile"><Visibility /></Tooltip>}
          label="View"
          onClick={() => navigate(`/tenants/${params.row.id}`)}
        />,
        <GridActionsCellItem
          key="phone"
          icon={<Tooltip title="Call"><Phone /></Tooltip>}
          label="Call"
          onClick={() => handleContact(params.row, 'phone')}
          disabled={!params.row.phone}
        />,
        <GridActionsCellItem
          key="email"
          icon={<Tooltip title="Email"><Email /></Tooltip>}
          label="Email"
          onClick={() => handleContact(params.row, 'email')}
        />
      ]
    }
  ];

  // Event handlers
  const handleContact = useCallback((tenant: TenantUser, method: 'email' | 'phone' | 'sms') => {
    switch (method) {
      case 'email':
        window.open(`mailto:${tenant.email}`, '_blank');
        break;
      case 'phone':
        if (tenant.phone) {
          window.open(`tel:${tenant.phone}`, '_blank');
        }
        break;
      case 'sms':
        if (tenant.phone) {
          window.open(`sms:${tenant.phone}`, '_blank');
        }
        break;
    }
  }, []);

  const handleViewTenant = useCallback((tenant: TenantUser) => {
    navigate(`/tenants/${tenant.id}`);
  }, [navigate]);

  const handleEditTenant = useCallback((tenant: TenantUser) => {
    navigate(`/tenants/${tenant.id}/edit`);
  }, [navigate]);

  const handleBulkAction = (action: string) => {
    if (selectedTenants.length === 0) {
      enqueueSnackbar('Please select tenants first', { variant: 'warning' });
      return;
    }

    const actionTitles: Record<string, string> = {
      email: 'Send Email to Selected Tenants',
      export: 'Export Selected Tenants',
      status_update: 'Update Status for Selected Tenants'
    };

    setBulkActionDialog({
      open: true,
      action,
      title: actionTitles[action] || 'Bulk Action'
    });
    setBulkActionAnchor(null);
  };

  const executeBulkAction = () => {
    const tenantIds = selectedTenants.map(id => Number(id));
    
    switch (bulkActionDialog.action) {
      case 'export':
        exportMutation.mutate({
          format: 'excel',
          fields: ['name', 'email', 'phone', 'property', 'status'],
          filters: { 
            ...filters,
            search: debouncedSearch 
          }
        });
        break;
      case 'email':
        // Navigate to compose message with selected tenants
        navigate('/communications/compose', { 
          state: { recipientIds: tenantIds } 
        });
        break;
      case 'status_update':
        bulkActionMutation.mutate({
          action: 'status_update',
          tenantIds,
          params: { status: 'active' } // This would come from form
        });
        break;
    }
  };

  const handleFiltersChange = useCallback((newFilters: TenantFilter) => {
    setFilters(newFilters);
    setPage(0);
  }, []);

  const clearFilters = useCallback(() => {
    setFilters({});
    setSearchTerm('');
    setPage(0);
  }, []);

  const tenants = tenantsData?.results || [];
  const totalCount = tenantsData?.count || 0;

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Box>
          <Typography variant="h4" gutterBottom>
            Tenants
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Manage your tenant relationships and information
          </Typography>
        </Box>
        
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={() => navigate('/tenants/onboarding')}
          size="large"
        >
          Add Tenant
        </Button>
      </Box>

      {/* Search and Filters */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} md={6}>
            <TextField
              fullWidth
              placeholder="Search tenants by name, email, phone, or unit..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Search />
                  </InputAdornment>
                )
              }}
            />
          </Grid>
          
          <Grid item xs={12} md={6}>
            <Box display="flex" gap={1} justifyContent="flex-end">
              <Button
                variant={showFilters ? 'contained' : 'outlined'}
                startIcon={<FilterList />}
                onClick={() => setShowFilters(!showFilters)}
              >
                Filters
                {Object.keys(filters).some(key => 
                  filters[key as keyof TenantFilter]?.length
                ) && (
                  <Chip size="small" label="•" sx={{ ml: 1, minWidth: 'auto', width: 8 }} />
                )}
              </Button>
              
              {selectedTenants.length > 0 && (
                <Button
                  variant="outlined"
                  startIcon={<MoreVert />}
                  onClick={(e) => setBulkActionAnchor(e.currentTarget)}
                >
                  Bulk Actions ({selectedTenants.length})
                </Button>
              )}
            </Box>
          </Grid>
        </Grid>
      </Paper>

      {/* Filters Panel */}
      {showFilters && (
        <Box mb={3}>
          <TenantFilters
            filters={filters}
            onFiltersChange={handleFiltersChange}
            onClearFilters={clearFilters}
            properties={MOCK_PROPERTIES}
            loading={isLoading}
          />
        </Box>
      )}

      {/* Data Grid */}
      <Paper sx={{ height: 600, width: '100%' }}>
        <DataGrid
          rows={tenants}
          columns={columns}
          pageSize={pageSize}
          onPageSizeChange={setPageSize}
          rowsPerPageOptions={[10, 25, 50, 100]}
          page={page}
          onPageChange={setPage}
          rowCount={totalCount}
          paginationMode="server"
          loading={isLoading}
          checkboxSelection
          disableRowSelectionOnClick
          onRowSelectionModelChange={setSelectedTenants}
          rowSelectionModel={selectedTenants}
          slots={{ toolbar: GridToolbar }}
          slotProps={{
            toolbar: {
              showQuickFilter: true,
              quickFilterProps: { debounceMs: 500 }
            }
          }}
          sx={{
            '& .MuiDataGrid-row:hover': {
              backgroundColor: 'action.hover'
            }
          }}
        />
      </Paper>

      {/* Bulk Actions Menu */}
      <Menu
        anchorEl={bulkActionAnchor}
        open={Boolean(bulkActionAnchor)}
        onClose={() => setBulkActionAnchor(null)}
      >
        <MenuItem onClick={() => handleBulkAction('email')}>
          <Send sx={{ mr: 1 }} />
          Send Email
        </MenuItem>
        <MenuItem onClick={() => handleBulkAction('export')}>
          <FileDownload sx={{ mr: 1 }} />
          Export Data
        </MenuItem>
        <MenuItem onClick={() => handleBulkAction('status_update')}>
          <Edit sx={{ mr: 1 }} />
          Update Status
        </MenuItem>
      </Menu>

      {/* Bulk Action Confirmation Dialog */}
      <Dialog
        open={bulkActionDialog.open}
        onClose={() => setBulkActionDialog({ open: false, action: '', title: '' })}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>{bulkActionDialog.title}</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to perform this action on {selectedTenants.length} selected tenant{selectedTenants.length > 1 ? 's' : ''}?
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button 
            onClick={() => setBulkActionDialog({ open: false, action: '', title: '' })}
          >
            Cancel
          </Button>
          <Button 
            onClick={executeBulkAction}
            variant="contained"
            disabled={bulkActionMutation.isPending || exportMutation.isPending}
          >
            {bulkActionMutation.isPending || exportMutation.isPending ? (
              <CircularProgress size={20} />
            ) : (
              'Confirm'
            )}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Loading Backdrop */}
      <Backdrop 
        open={bulkActionMutation.isPending || exportMutation.isPending}
        sx={{ zIndex: (theme) => theme.zIndex.drawer + 1 }}
      >
        <CircularProgress color="inherit" />
      </Backdrop>

      {/* Floating Action Button for Mobile */}
      <Fab
        color="primary"
        aria-label="add tenant"
        onClick={() => navigate('/tenants/onboarding')}
        sx={{
          position: 'fixed',
          bottom: 24,
          right: 24,
          display: { xs: 'flex', md: 'none' }
        }}
      >
        <PersonAdd />
      </Fab>
    </Box>
  );
};

export default TenantList;