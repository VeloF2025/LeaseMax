// 🟢 WORKING: Work Order Management System for Phase 5 Sprint 5
// Comprehensive work order workflow with assignment, tracking, and completion

import React, { useState, useEffect } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Button,
  IconButton,
  TextField,
  MenuItem,
  Grid,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Chip,
  Avatar,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  ListItemSecondaryAction,
  Paper,
  Tabs,
  Tab,
  Badge,
  Tooltip,
  FormControl,
  InputLabel,
  Select,
  OutlinedInput,
  Checkbox,
  ListItemIcon,
  Divider,
  Stack,
  Alert,
  AlertTitle,
  LinearProgress,
  Stepper,
  Step,
  StepLabel,
  StepContent,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  useTheme,
  alpha,
} from '@mui/material';
import {
  Add as AddIcon,
  Build as BuildIcon,
  Assignment as AssignmentIcon,
  Person as PersonIcon,
  Schedule as ScheduleIcon,
  AttachMoney as MoneyIcon,
  PhotoCamera as PhotoIcon,
  AttachFile as AttachFileIcon,
  CheckCircle as CheckCircleIcon,
  Cancel as CancelIcon,
  Edit as EditIcon,
  MoreVert as MoreVertIcon,
  FilterList as FilterIcon,
  Search as SearchIcon,
  Refresh as RefreshIcon,
  ExpandMore as ExpandMoreIcon,
  Timeline as TimelineIcon,
  ThumbUp as ThumbUpIcon,
  Warning as WarningIcon,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSnackbar } from 'notistack';
import { DataGrid, GridColDef, GridRowParams } from '@mui/x-data-grid';

import { maintenanceApi } from '../../services/api/maintenanceApi';
import {
  WorkOrder,
  WorkOrderCreateRequest,
  WorkOrderUpdateRequest,
  WorkOrderStatus,
  WorkOrderType,
  MaintenanceCategory,
  MaintenancePriority,
  Technician,
  VendorDetailed,
  Property,
  Unit,
  MaintenanceFilters,
  TimeEntry,
  MaterialUsage,
  QualityCheckRequest,
  CustomerSatisfactionRequest,
} from '../../types';

interface WorkOrderFormData {
  requestId?: number;
  propertyId: number;
  unitId?: number;
  title: string;
  description: string;
  category: MaintenanceCategory;
  priority: MaintenancePriority;
  type: WorkOrderType;
  assignedToId?: number;
  vendorId?: number;
  technicianId?: number;
  scheduledDate?: string;
  dueDate?: string;
  estimatedDuration?: number;
  estimatedCost?: number;
  isEmergency: boolean;
}

const workOrderStatuses: { value: WorkOrderStatus; label: string; color: string }[] = [
  { value: 'created', label: 'Created', color: 'default' },
  { value: 'scheduled', label: 'Scheduled', color: 'info' },
  { value: 'assigned', label: 'Assigned', color: 'warning' },
  { value: 'in_progress', label: 'In Progress', color: 'primary' },
  { value: 'on_hold', label: 'On Hold', color: 'secondary' },
  { value: 'completed', label: 'Completed', color: 'success' },
  { value: 'cancelled', label: 'Cancelled', color: 'error' },
  { value: 'closed', label: 'Closed', color: 'default' },
];

const priorities: { value: MaintenancePriority; label: string; color: string }[] = [
  { value: 'low', label: 'Low', color: 'success' },
  { value: 'medium', label: 'Medium', color: 'info' },
  { value: 'high', label: 'High', color: 'warning' },
  { value: 'urgent', label: 'Urgent', color: 'error' },
  { value: 'emergency', label: 'Emergency', color: 'error' },
];

const workOrderTypes: { value: WorkOrderType; label: string }[] = [
  { value: 'reactive', label: 'Reactive' },
  { value: 'preventive', label: 'Preventive' },
  { value: 'emergency', label: 'Emergency' },
  { value: 'improvement', label: 'Improvement' },
  { value: 'inspection', label: 'Inspection' },
  { value: 'warranty', label: 'Warranty' },
];

const categories: { value: MaintenanceCategory; label: string }[] = [
  { value: 'plumbing', label: 'Plumbing' },
  { value: 'electrical', label: 'Electrical' },
  { value: 'hvac', label: 'HVAC' },
  { value: 'appliances', label: 'Appliances' },
  { value: 'flooring', label: 'Flooring' },
  { value: 'painting', label: 'Painting' },
  { value: 'roofing', label: 'Roofing' },
  { value: 'windows', label: 'Windows' },
  { value: 'doors', label: 'Doors' },
  { value: 'exterior', label: 'Exterior' },
  { value: 'landscaping', label: 'Landscaping' },
  { value: 'pest_control', label: 'Pest Control' },
  { value: 'security', label: 'Security' },
  { value: 'other', label: 'Other' },
];

export const WorkOrderManagement: React.FC = () => {
  const theme = useTheme();
  const { enqueueSnackbar } = useSnackbar();
  const queryClient = useQueryClient();
  
  const [currentTab, setCurrentTab] = useState(0);
  const [selectedWorkOrder, setSelectedWorkOrder] = useState<WorkOrder | null>(null);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showDetailsDialog, setShowDetailsDialog] = useState(false);
  const [filters, setFilters] = useState<MaintenanceFilters>({});
  const [searchTerm, setSearchTerm] = useState('');
  
  // Form states
  const [formData, setFormData] = useState<WorkOrderFormData>({
    propertyId: 0,
    title: '',
    description: '',
    category: 'other',
    priority: 'medium',
    type: 'reactive',
    isEmergency: false,
  });

  // Fetch work orders
  const { data: workOrdersResponse, isLoading, refetch } = useQuery({
    queryKey: ['work-orders', { filters, searchTerm, tab: currentTab }],
    queryFn: () => maintenanceApi.workOrders.getWorkOrders({
      filters: {
        ...filters,
        search: searchTerm,
        status: currentTab === 0 ? undefined : [getStatusByTab(currentTab)],
      },
      includeProperty: true,
      includeUnit: true,
    }),
  });

  // Fetch properties for form
  const { data: properties } = useQuery({
    queryKey: ['properties'],
    queryFn: () => null, // TODO: Implement property API call
  });

  // Fetch technicians
  const { data: technicians } = useQuery({
    queryKey: ['technicians'],
    queryFn: () => maintenanceApi.technicians.getTechnicians({ isActive: true }),
  });

  // Fetch vendors
  const { data: vendors } = useQuery({
    queryKey: ['vendors'],
    queryFn: () => maintenanceApi.vendors.getVendors({ isActive: true }),
  });

  // Create work order mutation
  const createWorkOrderMutation = useMutation({
    mutationFn: (data: WorkOrderCreateRequest) => maintenanceApi.workOrders.createWorkOrder(data),
    onSuccess: () => {
      enqueueSnackbar('Work order created successfully', { variant: 'success' });
      setShowCreateDialog(false);
      resetForm();
      refetch();
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to create work order', { variant: 'error' });
    },
  });

  // Update work order mutation
  const updateWorkOrderMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: WorkOrderUpdateRequest }) =>
      maintenanceApi.workOrders.updateWorkOrder(id, data),
    onSuccess: () => {
      enqueueSnackbar('Work order updated successfully', { variant: 'success' });
      refetch();
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to update work order', { variant: 'error' });
    },
  });

  // Assignment mutation
  const assignWorkOrderMutation = useMutation({
    mutationFn: ({ id, assigneeId, assigneeType }: { id: number; assigneeId: number; assigneeType: 'technician' | 'vendor' }) =>
      maintenanceApi.workOrders.assignWorkOrder(id, assigneeId, assigneeType),
    onSuccess: () => {
      enqueueSnackbar('Work order assigned successfully', { variant: 'success' });
      refetch();
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to assign work order', { variant: 'error' });
    },
  });

  // Status update mutation
  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status, notes }: { id: number; status: string; notes?: string }) =>
      maintenanceApi.workOrders.updateStatus(id, status, notes),
    onSuccess: () => {
      enqueueSnackbar('Status updated successfully', { variant: 'success' });
      refetch();
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to update status', { variant: 'error' });
    },
  });

  const getStatusByTab = (tab: number): WorkOrderStatus => {
    const statusMap: Record<number, WorkOrderStatus> = {
      1: 'created',
      2: 'assigned',
      3: 'in_progress',
      4: 'completed',
    };
    return statusMap[tab];
  };

  const resetForm = () => {
    setFormData({
      propertyId: 0,
      title: '',
      description: '',
      category: 'other',
      priority: 'medium',
      type: 'reactive',
      isEmergency: false,
    });
  };

  const handleCreateWorkOrder = () => {
    if (!formData.title || !formData.description || !formData.propertyId) {
      enqueueSnackbar('Please fill in all required fields', { variant: 'warning' });
      return;
    }

    createWorkOrderMutation.mutate(formData as WorkOrderCreateRequest);
  };

  const handleAssignWorkOrder = (workOrderId: number, assigneeId: number, assigneeType: 'technician' | 'vendor') => {
    assignWorkOrderMutation.mutate({ id: workOrderId, assigneeId, assigneeType });
  };

  const handleStatusChange = (workOrderId: number, status: WorkOrderStatus, notes?: string) => {
    updateStatusMutation.mutate({ id: workOrderId, status, notes });
  };

  const getStatusChip = (status: WorkOrderStatus) => {
    const statusInfo = workOrderStatuses.find(s => s.value === status);
    return (
      <Chip
        label={statusInfo?.label || status}
        color={statusInfo?.color as any || 'default'}
        size="small"
      />
    );
  };

  const getPriorityChip = (priority: MaintenancePriority) => {
    const priorityInfo = priorities.find(p => p.value === priority);
    return (
      <Chip
        label={priorityInfo?.label || priority}
        color={priorityInfo?.color as any || 'default'}
        size="small"
      />
    );
  };

  // DataGrid columns
  const columns: GridColDef[] = [
    {
      field: 'id',
      headerName: 'ID',
      width: 70,
    },
    {
      field: 'title',
      headerName: 'Title',
      width: 200,
      renderCell: (params) => (
        <Tooltip title={params.row.description}>
          <Typography variant="body2" noWrap>
            {params.value}
          </Typography>
        </Tooltip>
      ),
    },
    {
      field: 'priority',
      headerName: 'Priority',
      width: 100,
      renderCell: (params) => getPriorityChip(params.value),
    },
    {
      field: 'status',
      headerName: 'Status',
      width: 120,
      renderCell: (params) => getStatusChip(params.value),
    },
    {
      field: 'category',
      headerName: 'Category',
      width: 120,
    },
    {
      field: 'assignedTo',
      headerName: 'Assigned To',
      width: 150,
      renderCell: (params) => (
        params.value ? (
          <Box display="flex" alignItems="center" gap={1}>
            <Avatar sx={{ width: 24, height: 24 }}>
              {params.value.firstName?.[0]}{params.value.lastName?.[0]}
            </Avatar>
            <Typography variant="body2" noWrap>
              {params.value.firstName} {params.value.lastName}
            </Typography>
          </Box>
        ) : (
          <Typography variant="body2" color="textSecondary">
            Unassigned
          </Typography>
        )
      ),
    },
    {
      field: 'estimatedCost',
      headerName: 'Est. Cost',
      width: 100,
      renderCell: (params) => (
        params.value ? `$${params.value.toFixed(2)}` : '-'
      ),
    },
    {
      field: 'dueDate',
      headerName: 'Due Date',
      width: 120,
      renderCell: (params) => (
        params.value ? new Date(params.value).toLocaleDateString() : '-'
      ),
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 100,
      sortable: false,
      renderCell: (params) => (
        <IconButton
          size="small"
          onClick={() => {
            setSelectedWorkOrder(params.row);
            setShowDetailsDialog(true);
          }}
        >
          <EditIcon />
        </IconButton>
      ),
    },
  ];

  // Work Order Details Component
  const WorkOrderDetails: React.FC<{ workOrder: WorkOrder }> = ({ workOrder }) => (
    <Box>
      <Grid container spacing={3}>
        <Grid item xs={12} md={8}>
          <Card sx={{ mb: 2 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Work Order Details
              </Typography>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                  <Typography variant="body2" color="textSecondary">
                    Title
                  </Typography>
                  <Typography variant="body1" gutterBottom>
                    {workOrder.title}
                  </Typography>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Typography variant="body2" color="textSecondary">
                    Priority
                  </Typography>
                  <Box sx={{ mt: 0.5 }}>
                    {getPriorityChip(workOrder.priority)}
                  </Box>
                </Grid>
                <Grid item xs={12}>
                  <Typography variant="body2" color="textSecondary">
                    Description
                  </Typography>
                  <Typography variant="body1" gutterBottom>
                    {workOrder.description}
                  </Typography>
                </Grid>
              </Grid>
            </CardContent>
          </Card>

          {/* Timeline */}
          <Card sx={{ mb: 2 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Timeline
              </Typography>
              <Stepper orientation="vertical">
                <Step completed>
                  <StepLabel>Work Order Created</StepLabel>
                  <StepContent>
                    <Typography variant="body2" color="textSecondary">
                      {new Date(workOrder.createdAt).toLocaleString()}
                    </Typography>
                  </StepContent>
                </Step>
                {workOrder.assignedTo && (
                  <Step completed={workOrder.status !== 'created'}>
                    <StepLabel>Assigned</StepLabel>
                    <StepContent>
                      <Typography variant="body2" color="textSecondary">
                        Assigned to {workOrder.assignedTo.firstName} {workOrder.assignedTo.lastName}
                      </Typography>
                    </StepContent>
                  </Step>
                )}
                {workOrder.startedDate && (
                  <Step completed={workOrder.status === 'completed'}>
                    <StepLabel>Work Started</StepLabel>
                    <StepContent>
                      <Typography variant="body2" color="textSecondary">
                        {new Date(workOrder.startedDate).toLocaleString()}
                      </Typography>
                    </StepContent>
                  </Step>
                )}
                {workOrder.completedDate && (
                  <Step completed>
                    <StepLabel>Work Completed</StepLabel>
                    <StepContent>
                      <Typography variant="body2" color="textSecondary">
                        {new Date(workOrder.completedDate).toLocaleString()}
                      </Typography>
                    </StepContent>
                  </Step>
                )}
              </Stepper>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={4}>
          {/* Status and Actions */}
          <Card sx={{ mb: 2 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Status & Actions
              </Typography>
              <Box display="flex" flexDirection="column" gap={2}>
                <Box display="flex" alignItems="center" gap={1}>
                  <Typography variant="body2" color="textSecondary">
                    Current Status:
                  </Typography>
                  {getStatusChip(workOrder.status)}
                </Box>
                
                {workOrder.status !== 'completed' && workOrder.status !== 'cancelled' && (
                  <FormControl fullWidth size="small">
                    <InputLabel>Update Status</InputLabel>
                    <Select
                      value=""
                      label="Update Status"
                      onChange={(e) => handleStatusChange(workOrder.id, e.target.value as WorkOrderStatus)}
                    >
                      {workOrderStatuses
                        .filter(status => status.value !== workOrder.status)
                        .map((status) => (
                          <MenuItem key={status.value} value={status.value}>
                            {status.label}
                          </MenuItem>
                        ))}
                    </Select>
                  </FormControl>
                )}

                {workOrder.status === 'created' && (
                  <>
                    <Button
                      variant="outlined"
                      size="small"
                      startIcon={<PersonIcon />}
                      fullWidth
                    >
                      Assign Technician
                    </Button>
                    <Button
                      variant="outlined"
                      size="small"
                      startIcon={<BuildIcon />}
                      fullWidth
                    >
                      Assign Vendor
                    </Button>
                  </>
                )}

                <Button
                  variant="outlined"
                  size="small"
                  startIcon={<PhotoIcon />}
                  fullWidth
                >
                  Add Photos
                </Button>

                <Button
                  variant="outlined"
                  size="small"
                  startIcon={<AttachFileIcon />}
                  fullWidth
                >
                  Add Documents
                </Button>
              </Box>
            </CardContent>
          </Card>

          {/* Cost Information */}
          <Card sx={{ mb: 2 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Cost Information
              </Typography>
              <Grid container spacing={1}>
                <Grid item xs={6}>
                  <Typography variant="body2" color="textSecondary">
                    Estimated:
                  </Typography>
                  <Typography variant="body1">
                    {workOrder.estimatedCost ? `$${workOrder.estimatedCost.toFixed(2)}` : 'TBD'}
                  </Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="body2" color="textSecondary">
                    Actual:
                  </Typography>
                  <Typography variant="body1">
                    {workOrder.actualCost ? `$${workOrder.actualCost.toFixed(2)}` : 'TBD'}
                  </Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="body2" color="textSecondary">
                    Labor:
                  </Typography>
                  <Typography variant="body1">
                    {workOrder.laborCost ? `$${workOrder.laborCost.toFixed(2)}` : 'TBD'}
                  </Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="body2" color="textSecondary">
                    Materials:
                  </Typography>
                  <Typography variant="body1">
                    {workOrder.materialsCost ? `$${workOrder.materialsCost.toFixed(2)}` : 'TBD'}
                  </Typography>
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );

  return (
    <Box sx={{ flexGrow: 1, p: 3 }}>
      {/* Header */}
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" component="h1">
          Work Order Management
        </Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => setShowCreateDialog(true)}
        >
          Create Work Order
        </Button>
      </Box>

      {/* Search and Filters */}
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} sm={6} md={4}>
              <TextField
                fullWidth
                size="small"
                placeholder="Search work orders..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                InputProps={{
                  startAdornment: <SearchIcon sx={{ color: 'text.secondary', mr: 1 }} />,
                }}
              />
            </Grid>
            <Grid item xs={12} sm={6} md={2}>
              <FormControl fullWidth size="small">
                <InputLabel>Priority</InputLabel>
                <Select
                  value={filters.priority?.[0] || ''}
                  label="Priority"
                  onChange={(e) => setFilters({ ...filters, priority: e.target.value ? [e.target.value as MaintenancePriority] : undefined })}
                >
                  <MenuItem value="">All</MenuItem>
                  {priorities.map((priority) => (
                    <MenuItem key={priority.value} value={priority.value}>
                      {priority.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6} md={2}>
              <FormControl fullWidth size="small">
                <InputLabel>Category</InputLabel>
                <Select
                  value={filters.category?.[0] || ''}
                  label="Category"
                  onChange={(e) => setFilters({ ...filters, category: e.target.value ? [e.target.value as MaintenanceCategory] : undefined })}
                >
                  <MenuItem value="">All</MenuItem>
                  {categories.map((category) => (
                    <MenuItem key={category.value} value={category.value}>
                      {category.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6} md={2}>
              <Button
                variant="outlined"
                size="small"
                startIcon={<FilterIcon />}
                fullWidth
              >
                More Filters
              </Button>
            </Grid>
            <Grid item xs={12} sm={6} md={2}>
              <Button
                variant="outlined"
                size="small"
                startIcon={<RefreshIcon />}
                onClick={() => refetch()}
                fullWidth
              >
                Refresh
              </Button>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs
        value={currentTab}
        onChange={(e, newValue) => setCurrentTab(newValue)}
        sx={{ mb: 3 }}
      >
        <Tab
          label={
            <Badge badgeContent={workOrdersResponse?.count || 0} color="primary">
              All
            </Badge>
          }
        />
        <Tab
          label={
            <Badge badgeContent={workOrdersResponse?.results?.filter(wo => wo.status === 'created').length || 0} color="warning">
              New
            </Badge>
          }
        />
        <Tab
          label={
            <Badge badgeContent={workOrdersResponse?.results?.filter(wo => wo.status === 'assigned').length || 0} color="info">
              Assigned
            </Badge>
          }
        />
        <Tab
          label={
            <Badge badgeContent={workOrdersResponse?.results?.filter(wo => wo.status === 'in_progress').length || 0} color="primary">
              In Progress
            </Badge>
          }
        />
        <Tab
          label={
            <Badge badgeContent={workOrdersResponse?.results?.filter(wo => wo.status === 'completed').length || 0} color="success">
              Completed
            </Badge>
          }
        />
      </Tabs>

      {/* Data Grid */}
      <Card>
        <Box sx={{ height: 600, width: '100%' }}>
          <DataGrid
            rows={workOrdersResponse?.results || []}
            columns={columns}
            loading={isLoading}
            checkboxSelection
            disableRowSelectionOnClick
            onRowDoubleClick={(params: GridRowParams) => {
              setSelectedWorkOrder(params.row);
              setShowDetailsDialog(true);
            }}
            initialState={{
              pagination: {
                paginationModel: { page: 0, pageSize: 25 },
              },
            }}
            pageSizeOptions={[25, 50, 100]}
          />
        </Box>
      </Card>

      {/* Create Work Order Dialog */}
      <Dialog
        open={showCreateDialog}
        onClose={() => setShowCreateDialog(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>Create New Work Order</DialogTitle>
        <DialogContent>
          <Grid container spacing={3} sx={{ mt: 1 }}>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Title"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                required
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                multiline
                rows={3}
                required
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Property *</InputLabel>
                <Select
                  value={formData.propertyId}
                  label="Property *"
                  onChange={(e) => setFormData({ ...formData, propertyId: e.target.value as number })}
                >
                  {/* TODO: Map properties */}
                  <MenuItem value={1}>Sample Property</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Category</InputLabel>
                <Select
                  value={formData.category}
                  label="Category"
                  onChange={(e) => setFormData({ ...formData, category: e.target.value as MaintenanceCategory })}
                >
                  {categories.map((category) => (
                    <MenuItem key={category.value} value={category.value}>
                      {category.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Priority</InputLabel>
                <Select
                  value={formData.priority}
                  label="Priority"
                  onChange={(e) => setFormData({ ...formData, priority: e.target.value as MaintenancePriority })}
                >
                  {priorities.map((priority) => (
                    <MenuItem key={priority.value} value={priority.value}>
                      {priority.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Type</InputLabel>
                <Select
                  value={formData.type}
                  label="Type"
                  onChange={(e) => setFormData({ ...formData, type: e.target.value as WorkOrderType })}
                >
                  {workOrderTypes.map((type) => (
                    <MenuItem key={type.value} value={type.value}>
                      {type.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Due Date"
                type="datetime-local"
                value={formData.dueDate || ''}
                onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Estimated Cost"
                type="number"
                value={formData.estimatedCost || ''}
                onChange={(e) => setFormData({ ...formData, estimatedCost: parseFloat(e.target.value) })}
                InputProps={{ startAdornment: '$' }}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowCreateDialog(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleCreateWorkOrder}
            variant="contained"
            disabled={createWorkOrderMutation.isPending}
          >
            {createWorkOrderMutation.isPending ? 'Creating...' : 'Create Work Order'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Work Order Details Dialog */}
      <Dialog
        open={showDetailsDialog}
        onClose={() => setShowDetailsDialog(false)}
        maxWidth="lg"
        fullWidth
      >
        <DialogTitle>
          Work Order Details
          {selectedWorkOrder?.isEmergency && (
            <Chip
              label="EMERGENCY"
              color="error"
              size="small"
              sx={{ ml: 2 }}
            />
          )}
        </DialogTitle>
        <DialogContent>
          {selectedWorkOrder && (
            <WorkOrderDetails workOrder={selectedWorkOrder} />
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowDetailsDialog(false)}>
            Close
          </Button>
          <Button variant="contained">
            Save Changes
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default WorkOrderManagement;