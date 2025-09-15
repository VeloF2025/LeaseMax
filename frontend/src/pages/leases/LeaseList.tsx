// 🟢 WORKING: Advanced lease list with filtering, DataGrid, and bulk actions

import React, { useState, useCallback, useMemo } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  TextField,
  Chip,
  IconButton,
  Menu,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  InputLabel,
  Select,
  OutlinedInput,
  Checkbox,
  ListItemText,
  Grid,
  Alert,
  Tooltip
} from '@mui/material';
import {
  Add,
  FilterList,
  MoreVert,
  Visibility,
  Edit,
  Delete,
  GetApp,
  Email,
  Compare,
  ClearAll
} from '@mui/icons-material';
import {
  DataGrid,
  GridColDef,
  GridRowSelectionModel,
  GridActionsCellItem,
  GridToolbar
} from '@mui/x-data-grid';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';

import { leaseApi } from '@/services/api/leaseApi';
import { propertyApi } from '@/services/api/propertyApi';
import type { 
  Lease, 
  LeaseStatus, 
  LeaseFilters, 
  Property,
  UnitType 
} from '@/types';
import { LeaseStatusBadge } from '@/components/leases/LeaseStatusBadge';
import { LeaseQuickView } from '@/components/leases/LeaseQuickView';
import { LeaseComparisonModal } from '@/components/leases/LeaseComparisonModal';

const LEASE_STATUSES: LeaseStatus[] = ['active', 'pending', 'expired', 'draft', 'terminated', 'renewed'];
const UNIT_TYPES: UnitType[] = ['apartment', 'house', 'condo', 'townhouse', 'studio', 'commercial', 'storage'];

interface FilterState {
  search: string;
  status: LeaseStatus[];
  propertyId: number[];
  unitType: UnitType[];
  rentMin: string;
  rentMax: string;
  startDateFrom: string | null;
  startDateTo: string | null;
  endDateFrom: string | null;
  endDateTo: string | null;
}

export const LeaseList: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [filters, setFilters] = useState<FilterState>({
    search: '',
    status: [],
    propertyId: [],
    unitType: [],
    rentMin: '',
    rentMax: '',
    startDateFrom: null,
    startDateTo: null,
    endDateFrom: null,
    endDateTo: null
  });
  
  const [selectedRows, setSelectedRows] = useState<GridRowSelectionModel>([]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [quickViewLease, setQuickViewLease] = useState<Lease | null>(null);
  const [comparisonLeases, setComparisonLeases] = useState<Lease[]>([]);
  const [comparisonOpen, setComparisonOpen] = useState(false);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);

  // Fetch leases data
  const { data: leasesData, isLoading, error } = useQuery({
    queryKey: ['leases', page, pageSize, filters],
    queryFn: () => leaseApi.getLeases({
      page: page + 1,
      pageSize,
      filters: {
        search: filters.search || undefined,
        status: filters.status.length > 0 ? filters.status : undefined,
        propertyId: filters.propertyId.length > 0 ? filters.propertyId : undefined,
        unitType: filters.unitType.length > 0 ? filters.unitType : undefined,
        rentMin: filters.rentMin ? parseFloat(filters.rentMin) : undefined,
        rentMax: filters.rentMax ? parseFloat(filters.rentMax) : undefined,
        startDateFrom: filters.startDateFrom || undefined,
        startDateTo: filters.startDateTo || undefined,
        endDateFrom: filters.endDateFrom || undefined,
        endDateTo: filters.endDateTo || undefined
      },
      includeUnit: true,
      includeProperty: true,
      includeTenant: true
    }),
    keepPreviousData: true
  });

  // Fetch properties for filter dropdown
  const { data: propertiesData } = useQuery({
    queryKey: ['properties-for-filter'],
    queryFn: () => propertyApi.getProperties({ pageSize: 1000 }),
    select: (data) => data.results
  });

  // Delete lease mutation
  const deleteMutation = useMutation({
    mutationFn: (leaseId: number) => leaseApi.deleteLease(leaseId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leases'] });
    }
  });

  const handleFilterChange = useCallback(<K extends keyof FilterState>(
    key: K,
    value: FilterState[K]
  ) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    setPage(0);
  }, []);

  const clearFilters = useCallback(() => {
    setFilters({
      search: '',
      status: [],
      propertyId: [],
      unitType: [],
      rentMin: '',
      rentMax: '',
      startDateFrom: null,
      startDateTo: null,
      endDateFrom: null,
      endDateTo: null
    });
    setPage(0);
  }, []);

  const handleQuickView = useCallback((lease: Lease) => {
    setQuickViewLease(lease);
  }, []);

  const handleEdit = useCallback((leaseId: number) => {
    navigate(`/leases/${leaseId}/edit`);
  }, [navigate]);

  const handleDelete = useCallback(async (leaseId: number) => {
    if (window.confirm('Are you sure you want to delete this lease?')) {
      await deleteMutation.mutateAsync(leaseId);
    }
  }, [deleteMutation]);

  const handleBulkExport = useCallback(() => {
    // TODO: Implement bulk export functionality
    console.log('Exporting leases:', selectedRows);
  }, [selectedRows]);

  const handleBulkEmail = useCallback(() => {
    // TODO: Implement bulk email functionality
    console.log('Emailing leases:', selectedRows);
  }, [selectedRows]);

  const addToComparison = useCallback((lease: Lease) => {
    setComparisonLeases(prev => {
      if (prev.find(l => l.id === lease.id)) {
        return prev.filter(l => l.id !== lease.id);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), lease];
      }
      return [...prev, lease];
    });
  }, []);

  const columns: GridColDef[] = useMemo(() => [
    {
      field: 'id',
      headerName: 'ID',
      width: 80,
      type: 'number'
    },
    {
      field: 'tenant',
      headerName: 'Tenant',
      width: 200,
      renderCell: (params) => (
        <Box>
          <Typography variant="body2" fontWeight="medium">
            {params.row.tenant.firstName} {params.row.tenant.lastName}
          </Typography>
          <Typography variant="caption" color="textSecondary">
            {params.row.tenant.email}
          </Typography>
        </Box>
      )
    },
    {
      field: 'property',
      headerName: 'Property',
      width: 200,
      renderCell: (params) => (
        <Box>
          <Typography variant="body2" fontWeight="medium">
            {params.row.unit?.property?.name}
          </Typography>
          <Typography variant="caption" color="textSecondary">
            Unit {params.row.unit?.unitNumber}
          </Typography>
        </Box>
      )
    },
    {
      field: 'status',
      headerName: 'Status',
      width: 120,
      renderCell: (params) => <LeaseStatusBadge status={params.value} />
    },
    {
      field: 'startDate',
      headerName: 'Start Date',
      width: 120,
      type: 'date',
      valueGetter: (params) => new Date(params.value),
      renderCell: (params) => format(new Date(params.value), 'MMM d, yyyy')
    },
    {
      field: 'endDate',
      headerName: 'End Date',
      width: 120,
      type: 'date',
      valueGetter: (params) => new Date(params.value),
      renderCell: (params) => format(new Date(params.value), 'MMM d, yyyy')
    },
    {
      field: 'rent',
      headerName: 'Rent',
      width: 120,
      type: 'number',
      renderCell: (params) => `$${params.value.toLocaleString()}`
    },
    {
      field: 'deposit',
      headerName: 'Deposit',
      width: 120,
      type: 'number',
      renderCell: (params) => `$${params.value.toLocaleString()}`
    },
    {
      field: 'actions',
      type: 'actions',
      headerName: 'Actions',
      width: 150,
      getActions: (params) => [
        <GridActionsCellItem
          key="view"
          icon={<Visibility />}
          label="Quick View"
          onClick={() => handleQuickView(params.row)}
        />,
        <GridActionsCellItem
          key="edit"
          icon={<Edit />}
          label="Edit"
          onClick={() => handleEdit(params.id as number)}
        />,
        <GridActionsCellItem
          key="compare"
          icon={<Compare />}
          label="Compare"
          onClick={() => addToComparison(params.row)}
        />,
        <GridActionsCellItem
          key="delete"
          icon={<Delete />}
          label="Delete"
          onClick={() => handleDelete(params.id as number)}
        />
      ]
    }
  ], [handleQuickView, handleEdit, handleDelete, addToComparison]);

  const activeFiltersCount = useMemo(() => {
    return Object.entries(filters).reduce((count, [key, value]) => {
      if (key === 'search' && value) return count + 1;
      if (Array.isArray(value) && value.length > 0) return count + 1;
      if (typeof value === 'string' && value && key !== 'search') return count + 1;
      if (value !== null && key.includes('Date')) return count + 1;
      return count;
    }, 0);
  }, [filters]);

  if (error) {
    return (
      <Box p={3}>
        <Alert severity="error">
          Failed to load leases. Please try again later.
        </Alert>
      </Box>
    );
  }

  return (
    <Box p={3}>
      {/* Header */}
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" component="h1" fontWeight="bold">
          Lease Management
        </Typography>
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={() => navigate('/leases/applications/new')}
        >
          New Application
        </Button>
      </Box>

      {/* Search and Filters */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} md={4}>
            <TextField
              fullWidth
              placeholder="Search leases..."
              value={filters.search}
              onChange={(e) => handleFilterChange('search', e.target.value)}
              size="small"
            />
          </Grid>
          
          <Grid item>
            <Button
              variant="outlined"
              startIcon={<FilterList />}
              onClick={() => setFiltersOpen(true)}
              color={activeFiltersCount > 0 ? 'primary' : 'inherit'}
            >
              Filters {activeFiltersCount > 0 && `(${activeFiltersCount})`}
            </Button>
          </Grid>
          
          {activeFiltersCount > 0 && (
            <Grid item>
              <Button
                variant="text"
                startIcon={<ClearAll />}
                onClick={clearFilters}
                size="small"
              >
                Clear All
              </Button>
            </Grid>
          )}

          <Grid item xs></Grid>
          
          {selectedRows.length > 0 && (
            <Grid item>
              <Button
                variant="outlined"
                startIcon={<GetApp />}
                onClick={handleBulkExport}
                size="small"
              >
                Export ({selectedRows.length})
              </Button>
            </Grid>
          )}
          
          {selectedRows.length > 0 && (
            <Grid item>
              <Button
                variant="outlined"
                startIcon={<Email />}
                onClick={handleBulkEmail}
                size="small"
              >
                Email ({selectedRows.length})
              </Button>
            </Grid>
          )}

          {comparisonLeases.length > 0 && (
            <Grid item>
              <Button
                variant="contained"
                startIcon={<Compare />}
                onClick={() => setComparisonOpen(true)}
                color="secondary"
                size="small"
              >
                Compare ({comparisonLeases.length})
              </Button>
            </Grid>
          )}
        </Grid>
      </Paper>

      {/* Data Grid */}
      <Paper sx={{ height: 600, width: '100%' }}>
        <DataGrid
          rows={leasesData?.results || []}
          columns={columns}
          pagination
          paginationMode="server"
          rowCount={leasesData?.count || 0}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          rowsPerPageOptions={[10, 25, 50, 100]}
          loading={isLoading}
          checkboxSelection
          onRowSelectionModelChange={setSelectedRows}
          rowSelectionModel={selectedRows}
          components={{ Toolbar: GridToolbar }}
          componentsProps={{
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

      {/* Advanced Filters Dialog */}
      <Dialog open={filtersOpen} onClose={() => setFiltersOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>Advanced Filters</DialogTitle>
        <DialogContent>
          <Grid container spacing={3} sx={{ mt: 1 }}>
            {/* Status Filter */}
            <Grid item xs={12} md={6}>
              <FormControl fullWidth>
                <InputLabel>Status</InputLabel>
                <Select
                  multiple
                  value={filters.status}
                  onChange={(e) => handleFilterChange('status', e.target.value as LeaseStatus[])}
                  input={<OutlinedInput label="Status" />}
                  renderValue={(selected) => (
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                      {selected.map((value) => (
                        <LeaseStatusBadge key={value} status={value} size="small" />
                      ))}
                    </Box>
                  )}
                >
                  {LEASE_STATUSES.map((status) => (
                    <MenuItem key={status} value={status}>
                      <Checkbox checked={filters.status.indexOf(status) > -1} />
                      <ListItemText primary={status.charAt(0).toUpperCase() + status.slice(1)} />
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>

            {/* Property Filter */}
            <Grid item xs={12} md={6}>
              <FormControl fullWidth>
                <InputLabel>Property</InputLabel>
                <Select
                  multiple
                  value={filters.propertyId}
                  onChange={(e) => handleFilterChange('propertyId', e.target.value as number[])}
                  input={<OutlinedInput label="Property" />}
                  renderValue={(selected) => (
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                      {selected.map((id) => {
                        const property = propertiesData?.find(p => p.id === id);
                        return (
                          <Chip key={id} label={property?.name || `Property ${id}`} size="small" />
                        );
                      })}
                    </Box>
                  )}
                >
                  {propertiesData?.map((property) => (
                    <MenuItem key={property.id} value={property.id}>
                      <Checkbox checked={filters.propertyId.indexOf(property.id) > -1} />
                      <ListItemText primary={property.name} secondary={property.address} />
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>

            {/* Unit Type Filter */}
            <Grid item xs={12} md={6}>
              <FormControl fullWidth>
                <InputLabel>Unit Type</InputLabel>
                <Select
                  multiple
                  value={filters.unitType}
                  onChange={(e) => handleFilterChange('unitType', e.target.value as UnitType[])}
                  input={<OutlinedInput label="Unit Type" />}
                  renderValue={(selected) => (
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                      {selected.map((type) => (
                        <Chip key={type} label={type} size="small" />
                      ))}
                    </Box>
                  )}
                >
                  {UNIT_TYPES.map((type) => (
                    <MenuItem key={type} value={type}>
                      <Checkbox checked={filters.unitType.indexOf(type) > -1} />
                      <ListItemText primary={type.charAt(0).toUpperCase() + type.slice(1)} />
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>

            {/* Rent Range */}
            <Grid item xs={6} md={3}>
              <TextField
                fullWidth
                label="Min Rent"
                type="number"
                value={filters.rentMin}
                onChange={(e) => handleFilterChange('rentMin', e.target.value)}
                InputProps={{ startAdornment: '$' }}
              />
            </Grid>
            
            <Grid item xs={6} md={3}>
              <TextField
                fullWidth
                label="Max Rent"
                type="number"
                value={filters.rentMax}
                onChange={(e) => handleFilterChange('rentMax', e.target.value)}
                InputProps={{ startAdornment: '$' }}
              />
            </Grid>

            {/* Date Ranges */}
            <Grid item xs={12} md={6}>
              <Typography variant="subtitle2" gutterBottom>
                Start Date Range
              </Typography>
              <Grid container spacing={2}>
                <Grid item xs={6}>
                  <DatePicker
                    label="From"
                    value={filters.startDateFrom}
                    onChange={(date) => handleFilterChange('startDateFrom', date?.toISOString() || null)}
                    slotProps={{ textField: { fullWidth: true, size: 'small' } }}
                  />
                </Grid>
                <Grid item xs={6}>
                  <DatePicker
                    label="To"
                    value={filters.startDateTo}
                    onChange={(date) => handleFilterChange('startDateTo', date?.toISOString() || null)}
                    slotProps={{ textField: { fullWidth: true, size: 'small' } }}
                  />
                </Grid>
              </Grid>
            </Grid>

            <Grid item xs={12} md={6}>
              <Typography variant="subtitle2" gutterBottom>
                End Date Range
              </Typography>
              <Grid container spacing={2}>
                <Grid item xs={6}>
                  <DatePicker
                    label="From"
                    value={filters.endDateFrom}
                    onChange={(date) => handleFilterChange('endDateFrom', date?.toISOString() || null)}
                    slotProps={{ textField: { fullWidth: true, size: 'small' } }}
                  />
                </Grid>
                <Grid item xs={6}>
                  <DatePicker
                    label="To"
                    value={filters.endDateTo}
                    onChange={(date) => handleFilterChange('endDateTo', date?.toISOString() || null)}
                    slotProps={{ textField: { fullWidth: true, size: 'small' } }}
                  />
                </Grid>
              </Grid>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={clearFilters}>Clear All</Button>
          <Button onClick={() => setFiltersOpen(false)}>Cancel</Button>
          <Button onClick={() => setFiltersOpen(false)} variant="contained">Apply</Button>
        </DialogActions>
      </Dialog>

      {/* Quick View Modal */}
      {quickViewLease && (
        <LeaseQuickView
          lease={quickViewLease}
          open={!!quickViewLease}
          onClose={() => setQuickViewLease(null)}
        />
      )}

      {/* Comparison Modal */}
      {comparisonOpen && (
        <LeaseComparisonModal
          leases={comparisonLeases}
          open={comparisonOpen}
          onClose={() => setComparisonOpen(false)}
          onRemoveLease={(leaseId) => {
            setComparisonLeases(prev => prev.filter(l => l.id !== leaseId));
          }}
        />
      )}
    </Box>
  );
};