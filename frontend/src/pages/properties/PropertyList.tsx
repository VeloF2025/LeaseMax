/**
 * PropertyList Page
 * Comprehensive property listing with advanced filtering, multiple view modes, and bulk operations
 */

import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  Stack,
  IconButton,
  Menu,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Fab,
  Backdrop,
  CircularProgress,
  Alert,
  Snackbar,
  ToggleButtonGroup,
  ToggleButton,
  Card,
  CardContent,
  Grid,
  Pagination,
  FormControl,
  InputLabel,
  Select,
  Tooltip,
  Badge,
  Divider,
} from '@mui/material';
import {
  DataGrid,
  GridColDef,
  GridRowSelectionModel,
  GridSortModel,
  GridPaginationModel,
} from '@mui/x-data-grid';
import {
  Add as AddIcon,
  FilterList as FilterIcon,
  ViewList as ListViewIcon,
  ViewModule as GridViewIcon,
  Map as MapViewIcon,
  ViewComfy as CardViewIcon,
  ImportExport as ExportIcon,
  Download as DownloadIcon,
  Upload as ImportIcon,
  Compare as CompareIcon,
  MoreVert as MoreVertIcon,
  Refresh as RefreshIcon,
  Search as SearchIcon,
  Clear as ClearIcon,
  Settings as SettingsIcon,
  Sort as SortIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useDebounce } from 'use-debounce';

// Import our custom hooks and components
import {
  useProperties,
  useDeleteProperty,
  useBulkPropertyOperation,
  useExportProperties,
  useImportProperties,
  usePropertyFilters,
  usePropertyComparison,
} from '../../hooks/useProperties';
import { PropertyCard } from '../../components/properties/PropertyCard';
import { PropertyStatusBadge } from '../../components/properties/PropertyStatusBadge';
import PropertyFilterSidebar from '../../components/properties/PropertyFilterSidebar';
import { Property, PropertyStatus, PropertyType } from '../../types/models';
import { PropertyListFilters, PropertyViewMode, BulkPropertyOperation } from '../../types/property.types';
import { formatCurrency, formatDate, formatNumber, formatPercentage } from '../../utils/format';

// 🟢 WORKING: Property list page component
const PropertyList: React.FC = () => {
  const navigate = useNavigate();
  
  // 🟢 WORKING: State management
  const [viewMode, setViewMode] = useState<PropertyViewMode>('grid');
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch] = useDebounce(searchTerm, 500);
  const [sortBy, setSortBy] = useState('updatedAt');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [paginationModel, setPaginationModel] = useState<GridPaginationModel>({
    page: 0,
    pageSize: 25,
  });
  
  // 🟢 WORKING: Filter and selection state
  const { filters, setFilters, updateFilter, clearFilters, hasActiveFilters } = usePropertyFilters();
  const {
    selectedProperties,
    addToComparison,
    removeFromComparison,
    clearComparison,
    isInComparison,
    canAddMore,
  } = usePropertyComparison();
  
  // 🟢 WORKING: UI state
  const [filterSidebarOpen, setFilterSidebarOpen] = useState(false);
  const [selectedRows, setSelectedRows] = useState<string[]>([]);
  const [actionMenuAnchor, setActionMenuAnchor] = useState<null | HTMLElement>(null);
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [snackbar, setSnackbar] = useState<{
    open: boolean;
    message: string;
    severity: 'success' | 'error' | 'warning' | 'info';
  }>({ open: false, message: '', severity: 'success' });
  
  // 🟢 WORKING: Build query parameters
  const queryParams = useMemo(() => {
    const finalFilters: PropertyListFilters = {
      ...filters,
      search: debouncedSearch || undefined,
    };
    
    return {
      page: paginationModel.page + 1, // API uses 1-based pagination
      pageSize: paginationModel.pageSize,
      filters: finalFilters,
      sortBy,
      sortDirection,
    };
  }, [filters, debouncedSearch, paginationModel, sortBy, sortDirection]);
  
  // 🟢 WORKING: API hooks
  const {
    data: propertiesResponse,
    isLoading,
    error,
    refetch,
  } = useProperties(queryParams);
  
  const deletePropertyMutation = useDeleteProperty();
  const bulkOperationMutation = useBulkPropertyOperation();
  const exportMutation = useExportProperties();
  const importMutation = useImportProperties();
  
  // 🟢 WORKING: Data grid columns
  const columns: GridColDef[] = useMemo(() => [
    {
      field: 'name',
      headerName: 'Property Name',
      flex: 1,
      minWidth: 200,
      renderCell: (params) => (
        <Box>
          <Typography variant="body2" fontWeight="medium" noWrap>
            {params.value}
          </Typography>
          <Typography variant="caption" color="text.secondary" noWrap>
            {params.row.address?.city}, {params.row.address?.state}
          </Typography>
        </Box>
      ),
    },
    {
      field: 'type',
      headerName: 'Type',
      width: 120,
      renderCell: (params) => (
        <Typography variant="body2">
          {params.value?.replace('_', ' ')}
        </Typography>
      ),
    },
    {
      field: 'status',
      headerName: 'Status',
      width: 120,
      renderCell: (params) => (
        <PropertyStatusBadge status={params.value} />
      ),
    },
    {
      field: 'units',
      headerName: 'Units',
      width: 80,
      align: 'center',
      headerAlign: 'center',
      valueGetter: (params) => params.row.units?.length || 0,
    },
    {
      field: 'occupancyRate',
      headerName: 'Occupancy',
      width: 100,
      align: 'center',
      headerAlign: 'center',
      valueGetter: (params) => {
        const units = params.row.units || [];
        if (units.length === 0) return 0;
        const occupied = units.filter((u: any) => u.status === 'OCCUPIED').length;
        return (occupied / units.length) * 100;
      },
      renderCell: (params) => (
        <Typography 
          variant="body2" 
          color={
            params.value >= 90 ? 'success.main' : 
            params.value >= 75 ? 'warning.main' : 
            'error.main'
          }
          fontWeight="medium"
        >
          {formatPercentage(params.value)}
        </Typography>
      ),
    },
    {
      field: 'averageRent',
      headerName: 'Avg. Rent',
      width: 120,
      align: 'right',
      headerAlign: 'right',
      valueGetter: (params) => {
        const units = params.row.units || [];
        if (units.length === 0) return 0;
        const totalRent = units.reduce((sum: number, unit: any) => sum + (unit.rent?.amount || 0), 0);
        return totalRent / units.length;
      },
      renderCell: (params) => (
        <Typography variant="body2" fontWeight="medium">
          {formatCurrency(params.value, 'USD')}
        </Typography>
      ),
    },
    {
      field: 'yearBuilt',
      headerName: 'Year Built',
      width: 100,
      type: 'number',
    },
    {
      field: 'updatedAt',
      headerName: 'Last Updated',
      width: 120,
      renderCell: (params) => (
        <Typography variant="caption" color="text.secondary">
          {formatDate(params.value, 'MMM dd, yyyy')}
        </Typography>
      ),
    },
    {
      field: 'actions',
      type: 'actions',
      headerName: 'Actions',
      width: 80,
      renderCell: (params) => (
        <IconButton
          size="small"
          onClick={(e) => {
            e.stopPropagation();
            setSelectedProperty(params.row);
            setActionMenuAnchor(e.currentTarget);
          }}
        >
          <MoreVertIcon />
        </IconButton>
      ),
    },
  ], []);
  
  // 🟢 WORKING: Event handlers
  const handleViewModeChange = (event: React.MouseEvent<HTMLElement>, newViewMode: PropertyViewMode | null) => {
    if (newViewMode !== null) {
      setViewMode(newViewMode);
    }
  };
  
  const handlePropertySelect = (property: Property) => {
    navigate(`/properties/${property.id}`);
  };
  
  const handlePropertyEdit = (property: Property) => {
    navigate(`/properties/${property.id}/edit`);
  };
  
  const handlePropertyDelete = async () => {
    if (!selectedProperty) return;
    
    try {
      await deletePropertyMutation.mutateAsync(selectedProperty.id);
      setSnackbar({
        open: true,
        message: 'Property deleted successfully',
        severity: 'success',
      });
      setDeleteDialogOpen(false);
    } catch (error) {
      setSnackbar({
        open: true,
        message: 'Failed to delete property',
        severity: 'error',
      });
    } finally {
      setSelectedProperty(null);
      setActionMenuAnchor(null);
    }
  };
  
  const handleBulkOperation = async (operation: 'delete' | 'statusChange', data?: any) => {
    if (selectedRows.length === 0) return;
    
    const bulkOp: BulkPropertyOperation = {
      operation,
      propertyIds: selectedRows,
      data,
    };
    
    try {
      await bulkOperationMutation.mutateAsync(bulkOp);
      setSnackbar({
        open: true,
        message: `Bulk ${operation} completed successfully`,
        severity: 'success',
      });
      setSelectedRows([]);
    } catch (error) {
      setSnackbar({
        open: true,
        message: `Bulk ${operation} failed`,
        severity: 'error',
      });
    }
  };
  
  const handleExport = async () => {
    try {
      await exportMutation.mutateAsync({
        format: 'csv',
        fields: ['name', 'type', 'status', 'address', 'units'],
        includeUnits: true,
        includeFinancials: false,
        includeImages: false,
      });
      setExportDialogOpen(false);
      setSnackbar({
        open: true,
        message: 'Export completed successfully',
        severity: 'success',
      });
    } catch (error) {
      setSnackbar({
        open: true,
        message: 'Export failed',
        severity: 'error',
      });
    }
  };
  
  const handleSort = (field: string) => {
    if (sortBy === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortDirection('asc');
    }
  };
  
  const handleRowSelectionModelChange = (selectionModel: GridRowSelectionModel) => {
    setSelectedRows(selectionModel.map(id => String(id)));
  };
  
  // 🟢 WORKING: Get properties array
  const properties = propertiesResponse?.results || [];
  const totalCount = propertiesResponse?.count || 0;
  
  // 🟢 WORKING: Loading state
  const isAnyLoading = isLoading || 
    deletePropertyMutation.isPending || 
    bulkOperationMutation.isPending || 
    exportMutation.isPending || 
    importMutation.isPending;
  
  // 🟢 WORKING: Render property cards
  const renderPropertyCards = () => (
    <Grid container spacing={3}>
      {properties.map((property) => (
        <Grid item xs={12} sm={6} md={4} lg={3} key={property.id}>
          <PropertyCard
            property={property}
            onView={handlePropertySelect}
            onEdit={handlePropertyEdit}
            onDelete={(prop) => {
              setSelectedProperty(prop);
              setDeleteDialogOpen(true);
            }}
            onCompare={isInComparison(property.id) ? removeFromComparison : addToComparison}
            isInComparison={isInComparison(property.id)}
          />
        </Grid>
      ))}
    </Grid>
  );
  
  // 🟢 WORKING: Error state
  if (error) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error" action={
          <Button onClick={() => refetch()} startIcon={<RefreshIcon />}>
            Retry
          </Button>
        }>
          Failed to load properties: {(error as Error).message}
        </Alert>
      </Box>
    );
  }
  
  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4" component="h1">
          Properties
          {totalCount > 0 && (
            <Typography component="span" variant="h6" color="text.secondary" sx={{ ml: 1 }}>
              ({formatNumber(totalCount)})
            </Typography>
          )}
        </Typography>
        
        <Stack direction="row" spacing={2}>
          <Button
            variant="outlined"
            startIcon={<ImportIcon />}
            onClick={() => setImportDialogOpen(true)}
          >
            Import
          </Button>
          <Button
            variant="outlined"
            startIcon={<ExportIcon />}
            onClick={() => setExportDialogOpen(true)}
            disabled={properties.length === 0}
          >
            Export
          </Button>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => navigate('/properties/new')}
          >
            Add Property
          </Button>
        </Stack>
      </Box>
      
      {/* Search and Filter Bar */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Stack direction="row" spacing={2} alignItems="center">
          <TextField
            placeholder="Search properties..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            size="small"
            sx={{ flex: 1 }}
            InputProps={{
              startAdornment: <SearchIcon sx={{ mr: 1, color: 'text.secondary' }} />,
              endAdornment: searchTerm && (
                <IconButton size="small" onClick={() => setSearchTerm('')}>
                  <ClearIcon />
                </IconButton>
              ),
            }}
          />
          
          <FormControl size="small" sx={{ minWidth: 120 }}>
            <InputLabel>Sort by</InputLabel>
            <Select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              label="Sort by"
            >
              <MenuItem value="name">Name</MenuItem>
              <MenuItem value="type">Type</MenuItem>
              <MenuItem value="status">Status</MenuItem>
              <MenuItem value="updatedAt">Last Updated</MenuItem>
              <MenuItem value="yearBuilt">Year Built</MenuItem>
            </Select>
          </FormControl>
          
          <IconButton
            onClick={() => setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc')}
            size="small"
          >
            <SortIcon sx={{ 
              transform: sortDirection === 'desc' ? 'rotate(180deg)' : 'none' 
            }} />
          </IconButton>
          
          <Badge
            badgeContent={hasActiveFilters ? 1 : 0}
            color="primary"
            variant="dot"
          >
            <Button
              variant={hasActiveFilters ? 'contained' : 'outlined'}
              startIcon={<FilterIcon />}
              onClick={() => setFilterSidebarOpen(true)}
            >
              Filters
            </Button>
          </Badge>
          
          <ToggleButtonGroup
            value={viewMode}
            exclusive
            onChange={handleViewModeChange}
            size="small"
          >
            <ToggleButton value="grid">
              <GridViewIcon />
            </ToggleButton>
            <ToggleButton value="list">
              <ListViewIcon />
            </ToggleButton>
            <ToggleButton value="cards">
              <CardViewIcon />
            </ToggleButton>
            <ToggleButton value="map">
              <MapViewIcon />
            </ToggleButton>
          </ToggleButtonGroup>
        </Stack>
      </Paper>
      
      {/* Comparison Bar */}
      {selectedProperties.length > 0 && (
        <Paper sx={{ p: 2, mb: 3, bgcolor: 'primary.light', color: 'primary.contrastText' }}>
          <Stack direction="row" alignItems="center" justifyContent="space-between">
            <Typography variant="body2">
              {selectedProperties.length} properties selected for comparison
            </Typography>
            <Stack direction="row" spacing={1}>
              <Button
                size="small"
                variant="contained"
                color="secondary"
                startIcon={<CompareIcon />}
                onClick={() => navigate('/properties/compare', { 
                  state: { propertyIds: selectedProperties } 
                })}
              >
                Compare
              </Button>
              <Button
                size="small"
                onClick={clearComparison}
                sx={{ color: 'inherit' }}
              >
                Clear
              </Button>
            </Stack>
          </Stack>
        </Paper>
      )}
      
      {/* Bulk Actions Bar */}
      {selectedRows.length > 0 && viewMode === 'list' && (
        <Paper sx={{ p: 2, mb: 3, bgcolor: 'action.selected' }}>
          <Stack direction="row" alignItems="center" spacing={2}>
            <Typography variant="body2">
              {selectedRows.length} properties selected
            </Typography>
            <Button
              size="small"
              onClick={() => handleBulkOperation('statusChange', { status: PropertyStatus.ACTIVE })}
            >
              Activate
            </Button>
            <Button
              size="small"
              onClick={() => handleBulkOperation('statusChange', { status: PropertyStatus.INACTIVE })}
            >
              Deactivate
            </Button>
            <Button
              size="small"
              color="error"
              onClick={() => handleBulkOperation('delete')}
            >
              Delete
            </Button>
          </Stack>
        </Paper>
      )}
      
      {/* Content */}
      <Box sx={{ position: 'relative', minHeight: 400 }}>
        {viewMode === 'list' && (
          <Paper>
            <DataGrid
              rows={properties}
              columns={columns}
              paginationModel={paginationModel}
              onPaginationModelChange={setPaginationModel}
              rowCount={totalCount}
              loading={isLoading}
              paginationMode="server"
              sortingMode="client"
              checkboxSelection
              disableRowSelectionOnClick
              rowSelectionModel={selectedRows}
              onRowSelectionModelChange={handleRowSelectionModelChange}
              onRowClick={(params) => handlePropertySelect(params.row)}
              pageSizeOptions={[10, 25, 50, 100]}
              autoHeight
              sx={{
                '& .MuiDataGrid-row:hover': {
                  cursor: 'pointer',
                },
              }}
            />
          </Paper>
        )}
        
        {(viewMode === 'grid' || viewMode === 'cards') && (
          <Box>
            {renderPropertyCards()}
            {totalCount > paginationModel.pageSize && (
              <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
                <Pagination
                  count={Math.ceil(totalCount / paginationModel.pageSize)}
                  page={paginationModel.page + 1}
                  onChange={(_, page) => setPaginationModel(prev => ({ ...prev, page: page - 1 }))}
                  color="primary"
                />
              </Box>
            )}
          </Box>
        )}
        
        {viewMode === 'map' && (
          <Paper sx={{ p: 3, textAlign: 'center', minHeight: 400 }}>
            <Typography variant="h6" gutterBottom>
              Map View
            </Typography>
            <Typography color="text.secondary">
              Map view will be implemented in the next phase
            </Typography>
          </Paper>
        )}
      </Box>
      
      {/* Filter Sidebar */}
      <PropertyFilterSidebar
        open={filterSidebarOpen}
        onClose={() => setFilterSidebarOpen(false)}
        filters={filters}
        onFiltersChange={setFilters}
      />
      
      {/* Action Menu */}
      <Menu
        anchorEl={actionMenuAnchor}
        open={Boolean(actionMenuAnchor)}
        onClose={() => {
          setActionMenuAnchor(null);
          setSelectedProperty(null);
        }}
      >
        <MenuItem onClick={() => selectedProperty && handlePropertySelect(selectedProperty)}>
          View Details
        </MenuItem>
        <MenuItem onClick={() => selectedProperty && handlePropertyEdit(selectedProperty)}>
          Edit Property
        </MenuItem>
        <MenuItem onClick={() => setDeleteDialogOpen(true)}>
          Delete Property
        </MenuItem>
      </Menu>
      
      {/* Delete Dialog */}
      <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)}>
        <DialogTitle>Delete Property</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to delete "{selectedProperty?.name}"? This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
          <Button 
            onClick={handlePropertyDelete} 
            color="error" 
            variant="contained"
            disabled={deletePropertyMutation.isPending}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
      
      {/* Export Dialog */}
      <Dialog open={exportDialogOpen} onClose={() => setExportDialogOpen(false)}>
        <DialogTitle>Export Properties</DialogTitle>
        <DialogContent>
          <Typography>Export all properties to CSV format?</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setExportDialogOpen(false)}>Cancel</Button>
          <Button onClick={handleExport} variant="contained">Export</Button>
        </DialogActions>
      </Dialog>
      
      {/* Loading Backdrop */}
      <Backdrop open={isAnyLoading} sx={{ zIndex: (theme) => theme.zIndex.modal - 1 }}>
        <CircularProgress />
      </Backdrop>
      
      {/* Snackbar */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert 
          severity={snackbar.severity}
          onClose={() => setSnackbar({ ...snackbar, open: false })}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
      
      {/* Floating Add Button (Mobile) */}
      <Fab
        color="primary"
        sx={{
          position: 'fixed',
          bottom: 24,
          right: 24,
          display: { xs: 'flex', md: 'none' },
        }}
        onClick={() => navigate('/properties/new')}
      >
        <AddIcon />
      </Fab>
    </Box>
  );
};

export default PropertyList;