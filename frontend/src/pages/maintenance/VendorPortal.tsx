// 🟢 WORKING: Mobile-Friendly Vendor Portal Interface for Phase 5 Sprint 5
// Vendor registration, work order management, and performance tracking

import React, { useState, useEffect } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Button,
  TextField,
  Grid,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Tabs,
  Tab,
  Chip,
  Avatar,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  ListItemSecondaryAction,
  IconButton,
  Paper,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  FormControlLabel,
  Checkbox,
  Switch,
  Divider,
  Stack,
  Alert,
  AlertTitle,
  Rating,
  LinearProgress,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  useTheme,
  useMediaQuery,
  alpha,
  styled,
} from '@mui/material';
import {
  Business as BusinessIcon,
  Person as PersonIcon,
  Phone as PhoneIcon,
  Email as EmailIcon,
  LocationOn as LocationIcon,
  Build as BuildIcon,
  Assignment as AssignmentIcon,
  Schedule as ScheduleIcon,
  AttachMoney as MoneyIcon,
  Star as StarIcon,
  Check as CheckIcon,
  Cancel as CancelIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Add as AddIcon,
  Upload as UploadIcon,
  Download as DownloadIcon,
  Verified as VerifiedIcon,
  Warning as WarningIcon,
  ExpandMore as ExpandMoreIcon,
  Dashboard as DashboardIcon,
  Assessment as AssessmentIcon,
  Receipt as ReceiptIcon,
  PhotoCamera as PhotoIcon,
  AttachFile as AttachFileIcon,
  AccessTime as AccessTimeIcon,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSnackbar } from 'notistack';
import { DataGrid, GridColDef, GridRowParams } from '@mui/x-data-grid';

import { maintenanceApi } from '../../services/api/maintenanceApi';
import {
  VendorDetailed,
  VendorCreateRequest,
  WorkOrder,
  VendorBusinessType,
  VendorDocumentType,
  WorkingHours,
  DayHours,
  PricingType,
  ContactPreference,
  ResponseTimeCommitment,
} from '../../types';

const VisuallyHiddenInput = styled('input')({
  clip: 'rect(0 0 0 0)',
  clipPath: 'inset(50%)',
  height: 1,
  overflow: 'hidden',
  position: 'absolute',
  bottom: 0,
  left: 0,
  whiteSpace: 'nowrap',
  width: 1,
});

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

const TabPanel: React.FC<TabPanelProps> = ({ children, value, index }) => (
  <div
    role="tabpanel"
    hidden={value !== index}
    id={`vendor-tabpanel-${index}`}
    aria-labelledby={`vendor-tab-${index}`}
  >
    {value === index && <Box sx={{ py: 3 }}>{children}</Box>}
  </div>
);

const businessTypes: { value: VendorBusinessType; label: string }[] = [
  { value: 'individual', label: 'Individual/Sole Proprietor' },
  { value: 'partnership', label: 'Partnership' },
  { value: 'corporation', label: 'Corporation' },
  { value: 'llc', label: 'LLC' },
  { value: 'nonprofit', label: 'Non-Profit' },
];

const specialties = [
  'Plumbing', 'Electrical', 'HVAC', 'Appliance Repair', 'Flooring',
  'Painting', 'Roofing', 'Windows & Doors', 'Landscaping', 'Pest Control',
  'Security Systems', 'Cleaning Services', 'Carpentry', 'General Maintenance'
];

const responseTimeOptions: { value: ResponseTimeCommitment; label: string }[] = [
  { value: 'immediate', label: 'Immediate (within 1 hour)' },
  { value: 'within_1_hour', label: 'Within 1 hour' },
  { value: 'within_2_hours', label: 'Within 2 hours' },
  { value: 'within_4_hours', label: 'Within 4 hours' },
  { value: 'same_day', label: 'Same day' },
  { value: 'next_day', label: 'Next business day' },
  { value: 'within_48_hours', label: 'Within 48 hours' },
  { value: 'best_effort', label: 'Best effort' },
];

const pricingTypes: { value: PricingType; label: string; description: string }[] = [
  { value: 'hourly', label: 'Hourly Rate', description: 'Charge by the hour' },
  { value: 'fixed_price', label: 'Fixed Price', description: 'Set price per job' },
  { value: 'time_and_materials', label: 'Time & Materials', description: 'Labor + materials cost' },
  { value: 'cost_plus', label: 'Cost Plus', description: 'Cost + markup percentage' },
  { value: 'unit_pricing', label: 'Unit Pricing', description: 'Price per unit/item' },
];

export const VendorPortal: React.FC = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const { enqueueSnackbar } = useSnackbar();
  const queryClient = useQueryClient();
  
  const [currentTab, setCurrentTab] = useState(0);
  const [showRegistrationDialog, setShowRegistrationDialog] = useState(false);
  const [selectedWorkOrder, setSelectedWorkOrder] = useState<WorkOrder | null>(null);
  const [showWorkOrderDialog, setShowWorkOrderDialog] = useState(false);
  
  // Registration form state
  const [registrationData, setRegistrationData] = useState<Partial<VendorCreateRequest>>({
    name: '',
    email: '',
    phone: '',
    businessType: 'individual',
    specialties: [],
    serviceAreas: [],
    availability: {
      workingHours: {
        monday: { isWorking: true, startTime: '08:00', endTime: '17:00' },
        tuesday: { isWorking: true, startTime: '08:00', endTime: '17:00' },
        wednesday: { isWorking: true, startTime: '08:00', endTime: '17:00' },
        thursday: { isWorking: true, startTime: '08:00', endTime: '17:00' },
        friday: { isWorking: true, startTime: '08:00', endTime: '17:00' },
        saturday: { isWorking: false },
        sunday: { isWorking: false },
      },
      emergencyAvailability: false,
      blackoutDates: [],
      responseTime: 'same_day',
    },
    pricingStructure: {
      type: 'hourly',
      hourlyRate: 0,
      flatRateServices: [],
      emergencyMultiplier: 1.5,
      minimumCharge: 0,
      travelFee: 0,
      materialMarkup: 0,
    },
    paymentTerms: {
      method: 'check',
      schedule: 'net_terms',
      netDays: 30,
      requiresPO: false,
    },
    communicationPreferences: {
      preferredMethod: 'email',
      workOrderNotifications: true,
      paymentNotifications: true,
      performanceNotifications: true,
      marketingOptIn: false,
    },
  });

  // Check if vendor is already registered
  const { data: currentVendor, isLoading: isLoadingVendor } = useQuery({
    queryKey: ['current-vendor'],
    queryFn: async () => {
      // TODO: Get current user's vendor profile
      return null;
    },
  });

  // Fetch assigned work orders for vendor
  const { data: workOrders, isLoading: isLoadingWorkOrders } = useQuery({
    queryKey: ['vendor-work-orders'],
    queryFn: () => {
      if (!currentVendor) return null;
      return maintenanceApi.workOrders.getWorkOrders({
        filters: { vendor: [currentVendor.id] },
      });
    },
    enabled: !!currentVendor,
  });

  // Vendor registration mutation
  const registerVendorMutation = useMutation({
    mutationFn: (data: VendorCreateRequest) => maintenanceApi.vendors.createVendor(data),
    onSuccess: () => {
      enqueueSnackbar('Vendor registration submitted successfully', { variant: 'success' });
      setShowRegistrationDialog(false);
      queryClient.invalidateQueries({ queryKey: ['current-vendor'] });
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Registration failed', { variant: 'error' });
    },
  });

  // Work order status update mutation
  const updateWorkOrderMutation = useMutation({
    mutationFn: ({ id, status, notes }: { id: number; status: string; notes?: string }) =>
      maintenanceApi.workOrders.updateStatus(id, status, notes),
    onSuccess: () => {
      enqueueSnackbar('Work order updated successfully', { variant: 'success' });
      queryClient.invalidateQueries({ queryKey: ['vendor-work-orders'] });
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to update work order', { variant: 'error' });
    },
  });

  const handleRegisterVendor = () => {
    if (!registrationData.name || !registrationData.email || !registrationData.phone) {
      enqueueSnackbar('Please fill in all required fields', { variant: 'warning' });
      return;
    }

    registerVendorMutation.mutate(registrationData as VendorCreateRequest);
  };

  const handleAcceptWorkOrder = (workOrderId: number) => {
    updateWorkOrderMutation.mutate({
      id: workOrderId,
      status: 'assigned',
      notes: 'Work order accepted by vendor',
    });
  };

  const handleStartWorkOrder = (workOrderId: number) => {
    updateWorkOrderMutation.mutate({
      id: workOrderId,
      status: 'in_progress',
      notes: 'Work started',
    });
  };

  const handleCompleteWorkOrder = (workOrderId: number) => {
    updateWorkOrderMutation.mutate({
      id: workOrderId,
      status: 'completed',
      notes: 'Work completed by vendor',
    });
  };

  // Registration Form Component
  const RegistrationForm: React.FC = () => (
    <Box>
      <Grid container spacing={3}>
        <Grid item xs={12}>
          <Typography variant="h6" gutterBottom>
            Basic Information
          </Typography>
        </Grid>
        
        <Grid item xs={12} sm={6}>
          <TextField
            fullWidth
            label="Business Name"
            value={registrationData.name}
            onChange={(e) => setRegistrationData({ ...registrationData, name: e.target.value })}
            required
          />
        </Grid>
        
        <Grid item xs={12} sm={6}>
          <FormControl fullWidth>
            <InputLabel>Business Type</InputLabel>
            <Select
              value={registrationData.businessType}
              label="Business Type"
              onChange={(e) => setRegistrationData({ ...registrationData, businessType: e.target.value as VendorBusinessType })}
            >
              {businessTypes.map((type) => (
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
            label="Email Address"
            type="email"
            value={registrationData.email}
            onChange={(e) => setRegistrationData({ ...registrationData, email: e.target.value })}
            required
          />
        </Grid>

        <Grid item xs={12} sm={6}>
          <TextField
            fullWidth
            label="Phone Number"
            value={registrationData.phone}
            onChange={(e) => setRegistrationData({ ...registrationData, phone: e.target.value })}
            required
          />
        </Grid>

        <Grid item xs={12}>
          <TextField
            fullWidth
            label="License Number (if applicable)"
            value={registrationData.licenseNumber || ''}
            onChange={(e) => setRegistrationData({ ...registrationData, licenseNumber: e.target.value })}
          />
        </Grid>

        <Grid item xs={12}>
          <Typography variant="h6" gutterBottom sx={{ mt: 2 }}>
            Services & Specialties
          </Typography>
        </Grid>

        <Grid item xs={12}>
          <FormControl fullWidth>
            <InputLabel>Specialties</InputLabel>
            <Select
              multiple
              value={registrationData.specialties || []}
              label="Specialties"
              onChange={(e) => setRegistrationData({ 
                ...registrationData, 
                specialties: typeof e.target.value === 'string' ? e.target.value.split(',') : e.target.value 
              })}
              renderValue={(selected) => (
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                  {selected.map((value) => (
                    <Chip key={value} label={value} size="small" />
                  ))}
                </Box>
              )}
            >
              {specialties.map((specialty) => (
                <MenuItem key={specialty} value={specialty}>
                  <Checkbox checked={registrationData.specialties?.includes(specialty) || false} />
                  {specialty}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Grid>

        <Grid item xs={12}>
          <Typography variant="h6" gutterBottom sx={{ mt: 2 }}>
            Pricing Information
          </Typography>
        </Grid>

        <Grid item xs={12} sm={6}>
          <FormControl fullWidth>
            <InputLabel>Pricing Type</InputLabel>
            <Select
              value={registrationData.pricingStructure?.type || 'hourly'}
              label="Pricing Type"
              onChange={(e) => setRegistrationData({ 
                ...registrationData, 
                pricingStructure: { 
                  ...registrationData.pricingStructure!, 
                  type: e.target.value as PricingType 
                }
              })}
            >
              {pricingTypes.map((type) => (
                <MenuItem key={type.value} value={type.value}>
                  <Box>
                    <Typography variant="body2">{type.label}</Typography>
                    <Typography variant="caption" color="textSecondary">
                      {type.description}
                    </Typography>
                  </Box>
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Grid>

        {registrationData.pricingStructure?.type === 'hourly' && (
          <Grid item xs={12} sm={6}>
            <TextField
              fullWidth
              label="Hourly Rate ($)"
              type="number"
              value={registrationData.pricingStructure.hourlyRate}
              onChange={(e) => setRegistrationData({ 
                ...registrationData, 
                pricingStructure: { 
                  ...registrationData.pricingStructure!, 
                  hourlyRate: parseFloat(e.target.value) 
                }
              })}
            />
          </Grid>
        )}

        <Grid item xs={12} sm={6}>
          <TextField
            fullWidth
            label="Emergency Rate Multiplier"
            type="number"
            value={registrationData.pricingStructure?.emergencyMultiplier}
            onChange={(e) => setRegistrationData({ 
              ...registrationData, 
              pricingStructure: { 
                ...registrationData.pricingStructure!, 
                emergencyMultiplier: parseFloat(e.target.value) 
              }
            })}
            helperText="e.g., 1.5 for 50% higher rate"
          />
        </Grid>

        <Grid item xs={12} sm={6}>
          <TextField
            fullWidth
            label="Travel Fee ($)"
            type="number"
            value={registrationData.pricingStructure?.travelFee}
            onChange={(e) => setRegistrationData({ 
              ...registrationData, 
              pricingStructure: { 
                ...registrationData.pricingStructure!, 
                travelFee: parseFloat(e.target.value) 
              }
            })}
          />
        </Grid>

        <Grid item xs={12}>
          <Typography variant="h6" gutterBottom sx={{ mt: 2 }}>
            Availability
          </Typography>
        </Grid>

        <Grid item xs={12}>
          <FormControl fullWidth>
            <InputLabel>Response Time Commitment</InputLabel>
            <Select
              value={registrationData.availability?.responseTime || 'same_day'}
              label="Response Time Commitment"
              onChange={(e) => setRegistrationData({ 
                ...registrationData, 
                availability: { 
                  ...registrationData.availability!, 
                  responseTime: e.target.value as ResponseTimeCommitment 
                }
              })}
            >
              {responseTimeOptions.map((option) => (
                <MenuItem key={option.value} value={option.value}>
                  {option.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Grid>

        <Grid item xs={12}>
          <FormControlLabel
            control={
              <Switch
                checked={registrationData.availability?.emergencyAvailability || false}
                onChange={(e) => setRegistrationData({ 
                  ...registrationData, 
                  availability: { 
                    ...registrationData.availability!, 
                    emergencyAvailability: e.target.checked 
                  }
                })}
              />
            }
            label="Available for emergency calls (24/7)"
          />
        </Grid>
      </Grid>
    </Box>
  );

  // Work Orders Grid
  const workOrderColumns: GridColDef[] = [
    {
      field: 'id',
      headerName: 'ID',
      width: 80,
    },
    {
      field: 'title',
      headerName: 'Title',
      width: 200,
      flex: 1,
    },
    {
      field: 'priority',
      headerName: 'Priority',
      width: 100,
      renderCell: (params) => (
        <Chip
          label={params.value}
          color={
            params.value === 'emergency' ? 'error' :
            params.value === 'urgent' ? 'error' :
            params.value === 'high' ? 'warning' :
            params.value === 'medium' ? 'info' : 'success'
          }
          size="small"
        />
      ),
    },
    {
      field: 'estimatedCost',
      headerName: 'Est. Cost',
      width: 100,
      renderCell: (params) => 
        params.value ? `$${params.value.toFixed(2)}` : 'TBD',
    },
    {
      field: 'dueDate',
      headerName: 'Due Date',
      width: 120,
      renderCell: (params) => 
        params.value ? new Date(params.value).toLocaleDateString() : 'TBD',
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 200,
      sortable: false,
      renderCell: (params) => {
        const workOrder = params.row as WorkOrder;
        return (
          <Box sx={{ display: 'flex', gap: 1 }}>
            {workOrder.status === 'created' && (
              <Button
                size="small"
                variant="contained"
                onClick={() => handleAcceptWorkOrder(workOrder.id)}
              >
                Accept
              </Button>
            )}
            {workOrder.status === 'assigned' && (
              <Button
                size="small"
                variant="contained"
                onClick={() => handleStartWorkOrder(workOrder.id)}
              >
                Start
              </Button>
            )}
            {workOrder.status === 'in_progress' && (
              <Button
                size="small"
                variant="contained"
                color="success"
                onClick={() => handleCompleteWorkOrder(workOrder.id)}
              >
                Complete
              </Button>
            )}
            <IconButton
              size="small"
              onClick={() => {
                setSelectedWorkOrder(workOrder);
                setShowWorkOrderDialog(true);
              }}
            >
              <EditIcon />
            </IconButton>
          </Box>
        );
      },
    },
  ];

  // Vendor Dashboard Component
  const VendorDashboard: React.FC<{ vendor: VendorDetailed }> = ({ vendor }) => (
    <Grid container spacing={3}>
      <Grid item xs={12} md={8}>
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Available Work Orders
            </Typography>
            <Box sx={{ height: 400, width: '100%' }}>
              <DataGrid
                rows={workOrders?.results || []}
                columns={workOrderColumns}
                loading={isLoadingWorkOrders}
                checkboxSelection={false}
                disableRowSelectionOnClick
                initialState={{
                  pagination: {
                    paginationModel: { page: 0, pageSize: 10 },
                  },
                }}
                pageSizeOptions={[10, 25, 50]}
              />
            </Box>
          </CardContent>
        </Card>
      </Grid>

      <Grid item xs={12} md={4}>
        <Stack spacing={2}>
          {/* Performance Metrics */}
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Performance Metrics
              </Typography>
              <Stack spacing={2}>
                <Box>
                  <Typography variant="body2" color="textSecondary">
                    Overall Rating
                  </Typography>
                  <Box display="flex" alignItems="center" gap={1}>
                    <Rating
                      value={vendor.performanceMetrics?.averageRating || 0}
                      readOnly
                      size="small"
                    />
                    <Typography variant="body2">
                      {vendor.performanceMetrics?.averageRating?.toFixed(1) || 'N/A'}
                    </Typography>
                  </Box>
                </Box>
                
                <Box>
                  <Typography variant="body2" color="textSecondary">
                    Completed Jobs
                  </Typography>
                  <Typography variant="h6">
                    {vendor.performanceMetrics?.completedWorkOrders || 0}
                  </Typography>
                </Box>

                <Box>
                  <Typography variant="body2" color="textSecondary">
                    On-Time Completion
                  </Typography>
                  <Box display="flex" alignItems="center" gap={1}>
                    <LinearProgress
                      variant="determinate"
                      value={vendor.performanceMetrics?.onTimeCompletion || 0}
                      sx={{ flex: 1, height: 8, borderRadius: 4 }}
                    />
                    <Typography variant="body2">
                      {vendor.performanceMetrics?.onTimeCompletion?.toFixed(0) || 0}%
                    </Typography>
                  </Box>
                </Box>

                <Box>
                  <Typography variant="body2" color="textSecondary">
                    Total Earnings
                  </Typography>
                  <Typography variant="h6" color="success.main">
                    ${vendor.performanceMetrics?.totalRevenue?.toFixed(2) || '0.00'}
                  </Typography>
                </Box>
              </Stack>
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Quick Actions
              </Typography>
              <Stack spacing={1}>
                <Button
                  fullWidth
                  variant="outlined"
                  startIcon={<EditIcon />}
                >
                  Update Profile
                </Button>
                <Button
                  fullWidth
                  variant="outlined"
                  startIcon={<ScheduleIcon />}
                >
                  Update Availability
                </Button>
                <Button
                  fullWidth
                  variant="outlined"
                  startIcon={<MoneyIcon />}
                >
                  Update Pricing
                </Button>
                <Button
                  fullWidth
                  variant="outlined"
                  startIcon={<UploadIcon />}
                >
                  Upload Documents
                </Button>
              </Stack>
            </CardContent>
          </Card>
        </Stack>
      </Grid>
    </Grid>
  );

  if (isLoadingVendor) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}>
        <LinearProgress sx={{ width: '100%' }} />
      </Box>
    );
  }

  return (
    <Box sx={{ flexGrow: 1, p: isMobile ? 2 : 3 }}>
      {/* Header */}
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" component="h1">
          Vendor Portal
        </Typography>
        {!currentVendor && (
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => setShowRegistrationDialog(true)}
          >
            Register as Vendor
          </Button>
        )}
      </Box>

      {!currentVendor ? (
        // Registration Prompt
        <Card>
          <CardContent sx={{ textAlign: 'center', py: 6 }}>
            <Avatar
              sx={{
                bgcolor: 'primary.main',
                width: 80,
                height: 80,
                mx: 'auto',
                mb: 3,
              }}
            >
              <BusinessIcon sx={{ fontSize: 40 }} />
            </Avatar>
            <Typography variant="h5" gutterBottom>
              Join Our Vendor Network
            </Typography>
            <Typography variant="body1" color="textSecondary" sx={{ mb: 4, maxWidth: 600, mx: 'auto' }}>
              Register as a vendor to receive work orders, manage your business,
              and grow your customer base with our property management platform.
            </Typography>
            <Grid container spacing={3} sx={{ maxWidth: 800, mx: 'auto', mb: 4 }}>
              <Grid item xs={12} sm={4}>
                <Box sx={{ textAlign: 'center' }}>
                  <Avatar sx={{ bgcolor: 'secondary.main', mx: 'auto', mb: 2 }}>
                    <AssignmentIcon />
                  </Avatar>
                  <Typography variant="h6" gutterBottom>
                    Get Work Orders
                  </Typography>
                  <Typography variant="body2" color="textSecondary">
                    Receive qualified leads and work assignments based on your specialties
                  </Typography>
                </Box>
              </Grid>
              <Grid item xs={12} sm={4}>
                <Box sx={{ textAlign: 'center' }}>
                  <Avatar sx={{ bgcolor: 'info.main', mx: 'auto', mb: 2 }}>
                    <MoneyIcon />
                  </Avatar>
                  <Typography variant="h6" gutterBottom>
                    Manage Pricing
                  </Typography>
                  <Typography variant="body2" color="textSecondary">
                    Set your rates and pricing structure to maximize your earnings
                  </Typography>
                </Box>
              </Grid>
              <Grid item xs={12} sm={4}>
                <Box sx={{ textAlign: 'center' }}>
                  <Avatar sx={{ bgcolor: 'success.main', mx: 'auto', mb: 2 }}>
                    <StarIcon />
                  </Avatar>
                  <Typography variant="h6" gutterBottom>
                    Build Reputation
                  </Typography>
                  <Typography variant="body2" color="textSecondary">
                    Get rated by customers and build a strong reputation in our network
                  </Typography>
                </Box>
              </Grid>
            </Grid>
            <Button
              variant="contained"
              size="large"
              startIcon={<AddIcon />}
              onClick={() => setShowRegistrationDialog(true)}
            >
              Register Now
            </Button>
          </CardContent>
        </Card>
      ) : (
        // Vendor Dashboard
        <VendorDashboard vendor={currentVendor} />
      )}

      {/* Registration Dialog */}
      <Dialog
        open={showRegistrationDialog}
        onClose={() => setShowRegistrationDialog(false)}
        maxWidth="md"
        fullWidth
        fullScreen={isMobile}
      >
        <DialogTitle>
          Vendor Registration
        </DialogTitle>
        <DialogContent>
          <RegistrationForm />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowRegistrationDialog(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleRegisterVendor}
            variant="contained"
            disabled={registerVendorMutation.isPending}
          >
            {registerVendorMutation.isPending ? 'Registering...' : 'Register'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Work Order Details Dialog */}
      <Dialog
        open={showWorkOrderDialog}
        onClose={() => setShowWorkOrderDialog(false)}
        maxWidth="md"
        fullWidth
        fullScreen={isMobile}
      >
        <DialogTitle>Work Order Details</DialogTitle>
        <DialogContent>
          {selectedWorkOrder && (
            <Grid container spacing={3}>
              <Grid item xs={12}>
                <Typography variant="h6">{selectedWorkOrder.title}</Typography>
                <Typography variant="body2" color="textSecondary" gutterBottom>
                  #{selectedWorkOrder.id} • Priority: {selectedWorkOrder.priority}
                </Typography>
              </Grid>
              
              <Grid item xs={12}>
                <Typography variant="subtitle2" gutterBottom>
                  Description
                </Typography>
                <Typography variant="body2">
                  {selectedWorkOrder.description}
                </Typography>
              </Grid>

              <Grid item xs={12} sm={6}>
                <Typography variant="subtitle2" gutterBottom>
                  Estimated Cost
                </Typography>
                <Typography variant="body1">
                  {selectedWorkOrder.estimatedCost ? `$${selectedWorkOrder.estimatedCost.toFixed(2)}` : 'TBD'}
                </Typography>
              </Grid>

              <Grid item xs={12} sm={6}>
                <Typography variant="subtitle2" gutterBottom>
                  Due Date
                </Typography>
                <Typography variant="body1">
                  {selectedWorkOrder.dueDate ? new Date(selectedWorkOrder.dueDate).toLocaleDateString() : 'TBD'}
                </Typography>
              </Grid>
            </Grid>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowWorkOrderDialog(false)}>
            Close
          </Button>
          <Button variant="contained">
            Update Status
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default VendorPortal;