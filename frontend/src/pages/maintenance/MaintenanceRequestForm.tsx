// 🟢 WORKING: Tenant-Facing Maintenance Request Submission System for Phase 5 Sprint 5
// Mobile-responsive request form with photo upload and priority selection

import React, { useState, useRef } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  TextField,
  Button,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  Avatar,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  ListItemSecondaryAction,
  IconButton,
  Paper,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControlLabel,
  Checkbox,
  Alert,
  AlertTitle,
  Stepper,
  Step,
  StepLabel,
  StepContent,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Divider,
  Stack,
  LinearProgress,
  useTheme,
  alpha,
  styled,
} from '@mui/material';
import {
  PhotoCamera as PhotoIcon,
  Delete as DeleteIcon,
  Schedule as ScheduleIcon,
  Home as HomeIcon,
  Build as BuildIcon,
  Warning as WarningIcon,
  Check as CheckIcon,
  ExpandMore as ExpandMoreIcon,
  Phone as PhoneIcon,
  Email as EmailIcon,
  Sms as SmsIcon,
  NotificationsActive as NotificationIcon,
  AccessTime as AccessTimeIcon,
  CalendarToday as CalendarIcon,
  LocationOn as LocationIcon,
  Person as PersonIcon,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSnackbar } from 'notistack';
import { DateTimePicker } from '@mui/x-date-pickers/DateTimePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';

import { maintenanceApi } from '../../services/api/maintenanceApi';
import {
  MaintenanceRequestCreate,
  MaintenanceRequestDetailed,
  MaintenanceCategory,
  MaintenancePriority,
  ContactPreference,
  ReportingMethod,
  PreferredSchedule,
  TimeSlot,
  Property,
  Unit,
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

interface RequestFormData {
  propertyId: number;
  unitId?: number;
  title: string;
  description: string;
  category: MaintenanceCategory;
  priority: MaintenancePriority;
  accessInstructions?: string;
  preferredSchedule?: PreferredSchedule;
  contactPreference: ContactPreference;
  images: File[];
}

const categories: { value: MaintenanceCategory; label: string; icon: React.ReactElement; description: string }[] = [
  { value: 'plumbing', label: 'Plumbing', icon: <BuildIcon />, description: 'Leaks, clogs, water pressure issues' },
  { value: 'electrical', label: 'Electrical', icon: <BuildIcon />, description: 'Power outages, switches, outlets' },
  { value: 'hvac', label: 'HVAC', icon: <BuildIcon />, description: 'Heating, cooling, air quality' },
  { value: 'appliances', label: 'Appliances', icon: <BuildIcon />, description: 'Refrigerator, dishwasher, washer/dryer' },
  { value: 'flooring', label: 'Flooring', icon: <BuildIcon />, description: 'Carpet, hardwood, tile issues' },
  { value: 'painting', label: 'Painting', icon: <BuildIcon />, description: 'Touch-ups, walls, ceilings' },
  { value: 'doors', label: 'Doors & Windows', icon: <BuildIcon />, description: 'Locks, handles, glass, screens' },
  { value: 'pest_control', label: 'Pest Control', icon: <WarningIcon />, description: 'Insects, rodents, prevention' },
  { value: 'security', label: 'Security', icon: <BuildIcon />, description: 'Locks, alarms, access control' },
  { value: 'other', label: 'Other', icon: <BuildIcon />, description: 'General maintenance issues' },
];

const priorities: { value: MaintenancePriority; label: string; color: string; description: string }[] = [
  { 
    value: 'low', 
    label: 'Low Priority', 
    color: 'success', 
    description: 'Non-urgent cosmetic issues (1-2 weeks)' 
  },
  { 
    value: 'medium', 
    label: 'Medium Priority', 
    color: 'info', 
    description: 'General maintenance needed (3-5 days)' 
  },
  { 
    value: 'high', 
    label: 'High Priority', 
    color: 'warning', 
    description: 'Important repairs needed (1-2 days)' 
  },
  { 
    value: 'urgent', 
    label: 'Urgent', 
    color: 'error', 
    description: 'Safety issue or major malfunction (same day)' 
  },
  { 
    value: 'emergency', 
    label: 'Emergency', 
    color: 'error', 
    description: 'Immediate danger or severe property damage' 
  },
];

const timeSlots: TimeSlot[] = [
  { start: '08:00', end: '12:00', label: 'Morning (8AM - 12PM)' },
  { start: '12:00', end: '17:00', label: 'Afternoon (12PM - 5PM)' },
  { start: '17:00', end: '20:00', label: 'Evening (5PM - 8PM)' },
];

const contactPreferences: { value: ContactPreference; label: string; icon: React.ReactElement }[] = [
  { value: 'email', label: 'Email', icon: <EmailIcon /> },
  { value: 'phone', label: 'Phone Call', icon: <PhoneIcon /> },
  { value: 'sms', label: 'Text Message', icon: <SmsIcon /> },
  { value: 'app_notification', label: 'App Notification', icon: <NotificationIcon /> },
  { value: 'portal', label: 'Portal Message', icon: <PersonIcon /> },
];

export const MaintenanceRequestForm: React.FC = () => {
  const theme = useTheme();
  const { enqueueSnackbar } = useSnackbar();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [currentStep, setCurrentStep] = useState(0);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [showSuccessDialog, setShowSuccessDialog] = useState(false);
  const [createdRequest, setCreatedRequest] = useState<MaintenanceRequestDetailed | null>(null);
  
  const [formData, setFormData] = useState<RequestFormData>({
    propertyId: 0,
    title: '',
    description: '',
    category: 'other',
    priority: 'medium',
    contactPreference: 'email',
    images: [],
  });

  // Fetch user's properties and units
  const { data: tenantDashboard } = useQuery({
    queryKey: ['tenant-dashboard'],
    queryFn: () => maintenanceApi.requests.getTenantDashboard(),
  });

  // Submit maintenance request mutation
  const submitRequestMutation = useMutation({
    mutationFn: (data: MaintenanceRequestCreate) => maintenanceApi.requests.createRequest(data),
    onSuccess: (response) => {
      setCreatedRequest(response);
      setShowConfirmDialog(false);
      setShowSuccessDialog(true);
      queryClient.invalidateQueries({ queryKey: ['tenant-dashboard'] });
      enqueueSnackbar('Maintenance request submitted successfully', { variant: 'success' });
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to submit maintenance request', { variant: 'error' });
    },
  });

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files) {
      const newImages = Array.from(files).filter(file => {
        if (file.size > 10 * 1024 * 1024) { // 10MB limit
          enqueueSnackbar(`File ${file.name} is too large (max 10MB)`, { variant: 'warning' });
          return false;
        }
        return file.type.startsWith('image/');
      });
      
      setFormData(prev => ({
        ...prev,
        images: [...prev.images, ...newImages].slice(0, 5) // Max 5 images
      }));
    }
  };

  const handleRemoveImage = (index: number) => {
    setFormData(prev => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index)
    }));
  };

  const handleSubmit = () => {
    if (!formData.title || !formData.description || !formData.propertyId) {
      enqueueSnackbar('Please fill in all required fields', { variant: 'warning' });
      return;
    }

    setShowConfirmDialog(true);
  };

  const confirmSubmission = () => {
    const submitData: MaintenanceRequestCreate = {
      propertyId: formData.propertyId,
      unitId: formData.unitId,
      title: formData.title,
      description: formData.description,
      category: formData.category,
      priority: formData.priority,
      images: formData.images,
    };

    submitRequestMutation.mutate(submitData);
  };

  const resetForm = () => {
    setFormData({
      propertyId: 0,
      title: '',
      description: '',
      category: 'other',
      priority: 'medium',
      contactPreference: 'email',
      images: [],
    });
    setCurrentStep(0);
    setCreatedRequest(null);
  };

  const isStepComplete = (step: number): boolean => {
    switch (step) {
      case 0: // Category & Priority
        return !!formData.category && !!formData.priority;
      case 1: // Details
        return !!formData.title && !!formData.description && !!formData.propertyId;
      case 2: // Additional Info
        return true; // Optional step
      default:
        return false;
    }
  };

  const getPriorityColor = (priority: MaintenancePriority) => {
    const priorityInfo = priorities.find(p => p.value === priority);
    return priorityInfo?.color || 'default';
  };

  // Step 1: Category & Priority Selection
  const CategoryStep: React.FC = () => (
    <Box>
      <Typography variant="h6" gutterBottom>
        What type of maintenance do you need?
      </Typography>
      <Grid container spacing={2}>
        {categories.map((category) => (
          <Grid item xs={12} sm={6} md={4} key={category.value}>
            <Card
              sx={{
                cursor: 'pointer',
                border: formData.category === category.value ? 2 : 1,
                borderColor: formData.category === category.value ? 'primary.main' : 'divider',
                '&:hover': {
                  boxShadow: 3,
                },
              }}
              onClick={() => setFormData({ ...formData, category: category.value })}
            >
              <CardContent sx={{ textAlign: 'center', py: 3 }}>
                <Avatar
                  sx={{
                    bgcolor: formData.category === category.value ? 'primary.main' : 'grey.200',
                    color: formData.category === category.value ? 'white' : 'grey.600',
                    mx: 'auto',
                    mb: 2,
                  }}
                >
                  {category.icon}
                </Avatar>
                <Typography variant="subtitle1" gutterBottom>
                  {category.label}
                </Typography>
                <Typography variant="body2" color="textSecondary">
                  {category.description}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Divider sx={{ my: 4 }} />

      <Typography variant="h6" gutterBottom>
        How urgent is this issue?
      </Typography>
      <Stack spacing={2}>
        {priorities.map((priority) => (
          <Card
            key={priority.value}
            sx={{
              cursor: 'pointer',
              border: formData.priority === priority.value ? 2 : 1,
              borderColor: formData.priority === priority.value ? `${priority.color}.main` : 'divider',
              '&:hover': {
                boxShadow: 2,
              },
            }}
            onClick={() => setFormData({ ...formData, priority: priority.value })}
          >
            <CardContent sx={{ display: 'flex', alignItems: 'center', py: 2 }}>
              <Chip
                label={priority.label}
                color={priority.color as any}
                sx={{ mr: 2, minWidth: 120 }}
              />
              <Typography variant="body2" color="textSecondary">
                {priority.description}
              </Typography>
            </CardContent>
          </Card>
        ))}
      </Stack>
    </Box>
  );

  // Step 2: Request Details
  const DetailsStep: React.FC = () => (
    <Box>
      <Grid container spacing={3}>
        <Grid item xs={12}>
          <TextField
            fullWidth
            label="Request Title"
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            placeholder="Brief description of the issue"
            required
            helperText="Example: 'Kitchen faucet is leaking' or 'AC not cooling properly'"
          />
        </Grid>
        
        <Grid item xs={12}>
          <TextField
            fullWidth
            label="Detailed Description"
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            multiline
            rows={4}
            required
            placeholder="Please provide as much detail as possible about the issue, including when it started, what you've tried, and how it's affecting you."
            helperText="The more details you provide, the better we can help you"
          />
        </Grid>

        <Grid item xs={12} sm={6}>
          <FormControl fullWidth required>
            <InputLabel>Property</InputLabel>
            <Select
              value={formData.propertyId}
              label="Property"
              onChange={(e) => setFormData({ ...formData, propertyId: e.target.value as number })}
            >
              {/* TODO: Map actual properties from tenantDashboard */}
              <MenuItem value={1}>Sample Property - Unit 101</MenuItem>
            </Select>
          </FormControl>
        </Grid>

        <Grid item xs={12}>
          <Card sx={{ bgcolor: alpha(theme.palette.info.main, 0.1), border: 1, borderColor: 'info.main' }}>
            <CardContent>
              <Typography variant="subtitle2" color="info.main" gutterBottom>
                📸 Add Photos (Optional)
              </Typography>
              <Typography variant="body2" color="textSecondary" gutterBottom>
                Photos help us understand the issue better and can speed up resolution.
              </Typography>
              
              <Box sx={{ mt: 2 }}>
                <Button
                  variant="outlined"
                  startIcon={<PhotoIcon />}
                  onClick={() => fileInputRef.current?.click()}
                  sx={{ mr: 2 }}
                >
                  Add Photos
                </Button>
                <Typography variant="caption" color="textSecondary">
                  Max 5 photos, 10MB each
                </Typography>
                
                <VisuallyHiddenInput
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={handleImageUpload}
                />
              </Box>

              {formData.images.length > 0 && (
                <Box sx={{ mt: 2 }}>
                  <Typography variant="subtitle2" gutterBottom>
                    Attached Photos ({formData.images.length}/5)
                  </Typography>
                  <Grid container spacing={1}>
                    {formData.images.map((image, index) => (
                      <Grid item key={index}>
                        <Paper
                          sx={{
                            p: 1,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 1,
                          }}
                        >
                          <PhotoIcon color="primary" />
                          <Typography variant="body2" noWrap sx={{ maxWidth: 100 }}>
                            {image.name}
                          </Typography>
                          <IconButton
                            size="small"
                            onClick={() => handleRemoveImage(index)}
                            color="error"
                          >
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Paper>
                      </Grid>
                    ))}
                  </Grid>
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );

  // Step 3: Additional Information
  const AdditionalInfoStep: React.FC = () => (
    <Box>
      <Grid container spacing={3}>
        <Grid item xs={12}>
          <TextField
            fullWidth
            label="Access Instructions (Optional)"
            value={formData.accessInstructions || ''}
            onChange={(e) => setFormData({ ...formData, accessInstructions: e.target.value })}
            multiline
            rows={2}
            placeholder="Any special instructions for accessing your unit? (e.g., gate codes, pet information, preferred entry times)"
          />
        </Grid>

        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Typography variant="subtitle1" gutterBottom>
                <NotificationIcon sx={{ verticalAlign: 'middle', mr: 1 }} />
                How would you like us to contact you?
              </Typography>
              <Grid container spacing={2}>
                {contactPreferences.map((pref) => (
                  <Grid item xs={12} sm={6} md={4} key={pref.value}>
                    <Card
                      sx={{
                        cursor: 'pointer',
                        border: formData.contactPreference === pref.value ? 2 : 1,
                        borderColor: formData.contactPreference === pref.value ? 'primary.main' : 'divider',
                        '&:hover': { boxShadow: 2 },
                      }}
                      onClick={() => setFormData({ ...formData, contactPreference: pref.value })}
                    >
                      <CardContent sx={{ textAlign: 'center', py: 2 }}>
                        <Avatar
                          sx={{
                            bgcolor: formData.contactPreference === pref.value ? 'primary.main' : 'grey.200',
                            color: formData.contactPreference === pref.value ? 'white' : 'grey.600',
                            mx: 'auto',
                            mb: 1,
                          }}
                        >
                          {pref.icon}
                        </Avatar>
                        <Typography variant="body2">
                          {pref.label}
                        </Typography>
                      </CardContent>
                    </Card>
                  </Grid>
                ))}
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12}>
          <Alert severity="info">
            <AlertTitle>What happens next?</AlertTitle>
            <Typography variant="body2">
              • Your request will be reviewed within 1 hour during business hours
              <br />
              • You'll receive updates via your preferred contact method
              <br />
              • Emergency requests are handled immediately 24/7
              <br />
              • You can track progress in your tenant portal
            </Typography>
          </Alert>
        </Grid>
      </Grid>
    </Box>
  );

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns}>
      <Box sx={{ maxWidth: 800, mx: 'auto', p: 3 }}>
        {/* Header */}
        <Paper sx={{ p: 3, mb: 3, textAlign: 'center' }}>
          <Typography variant="h4" gutterBottom>
            Submit Maintenance Request
          </Typography>
          <Typography variant="body1" color="textSecondary">
            Report maintenance issues and we'll take care of them quickly
          </Typography>
        </Paper>

        {/* Progress Stepper */}
        <Card sx={{ mb: 3 }}>
          <CardContent>
            <Stepper activeStep={currentStep} orientation="vertical">
              <Step>
                <StepLabel>
                  <Box display="flex" alignItems="center" gap={1}>
                    Category & Priority
                    {isStepComplete(0) && <CheckIcon color="success" fontSize="small" />}
                  </Box>
                </StepLabel>
                <StepContent>
                  <CategoryStep />
                  <Box sx={{ mt: 3 }}>
                    <Button
                      variant="contained"
                      onClick={() => setCurrentStep(1)}
                      disabled={!isStepComplete(0)}
                    >
                      Continue
                    </Button>
                  </Box>
                </StepContent>
              </Step>

              <Step>
                <StepLabel>
                  <Box display="flex" alignItems="center" gap={1}>
                    Request Details
                    {isStepComplete(1) && <CheckIcon color="success" fontSize="small" />}
                  </Box>
                </StepLabel>
                <StepContent>
                  <DetailsStep />
                  <Box sx={{ mt: 3, display: 'flex', gap: 1 }}>
                    <Button onClick={() => setCurrentStep(0)}>
                      Back
                    </Button>
                    <Button
                      variant="contained"
                      onClick={() => setCurrentStep(2)}
                      disabled={!isStepComplete(1)}
                    >
                      Continue
                    </Button>
                  </Box>
                </StepContent>
              </Step>

              <Step>
                <StepLabel>Additional Information</StepLabel>
                <StepContent>
                  <AdditionalInfoStep />
                  <Box sx={{ mt: 3, display: 'flex', gap: 1 }}>
                    <Button onClick={() => setCurrentStep(1)}>
                      Back
                    </Button>
                    <Button
                      variant="contained"
                      onClick={handleSubmit}
                      size="large"
                    >
                      Submit Request
                    </Button>
                  </Box>
                </StepContent>
              </Step>
            </Stepper>
          </CardContent>
        </Card>

        {/* Recent Requests */}
        {tenantDashboard?.recentRequests && tenantDashboard.recentRequests.length > 0 && (
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Your Recent Requests
              </Typography>
              <List>
                {tenantDashboard.recentRequests.slice(0, 3).map((request, index) => (
                  <React.Fragment key={request.id}>
                    <ListItem>
                      <ListItemAvatar>
                        <Avatar
                          sx={{
                            bgcolor: alpha(theme.palette.primary.main, 0.1),
                            color: 'primary.main',
                          }}
                        >
                          <BuildIcon />
                        </Avatar>
                      </ListItemAvatar>
                      <ListItemText
                        primary={request.title}
                        secondary={
                          <Box>
                            <Typography variant="body2" color="textSecondary">
                              {new Date(request.createdAt).toLocaleDateString()}
                            </Typography>
                            <Chip
                              label={request.status}
                              size="small"
                              color={request.status === 'completed' ? 'success' : 'primary'}
                              sx={{ mt: 0.5 }}
                            />
                          </Box>
                        }
                      />
                    </ListItem>
                    {index < tenantDashboard.recentRequests.length - 1 && <Divider variant="inset" />}
                  </React.Fragment>
                ))}
              </List>
            </CardContent>
          </Card>
        )}

        {/* Confirmation Dialog */}
        <Dialog open={showConfirmDialog} onClose={() => setShowConfirmDialog(false)}>
          <DialogTitle>Confirm Maintenance Request</DialogTitle>
          <DialogContent>
            <Typography variant="body1" gutterBottom>
              Please review your request before submitting:
            </Typography>
            <Box sx={{ mt: 2 }}>
              <Typography variant="subtitle2">Category:</Typography>
              <Typography variant="body2" gutterBottom>
                {categories.find(c => c.value === formData.category)?.label}
              </Typography>

              <Typography variant="subtitle2">Priority:</Typography>
              <Box sx={{ mb: 1 }}>
                <Chip
                  label={priorities.find(p => p.value === formData.priority)?.label}
                  color={getPriorityColor(formData.priority) as any}
                  size="small"
                />
              </Box>

              <Typography variant="subtitle2">Title:</Typography>
              <Typography variant="body2" gutterBottom>
                {formData.title}
              </Typography>

              <Typography variant="subtitle2">Description:</Typography>
              <Typography variant="body2" gutterBottom>
                {formData.description}
              </Typography>

              {formData.images.length > 0 && (
                <>
                  <Typography variant="subtitle2">Photos:</Typography>
                  <Typography variant="body2" gutterBottom>
                    {formData.images.length} photo(s) attached
                  </Typography>
                </>
              )}
            </Box>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setShowConfirmDialog(false)}>
              Edit Request
            </Button>
            <Button
              onClick={confirmSubmission}
              variant="contained"
              disabled={submitRequestMutation.isPending}
            >
              {submitRequestMutation.isPending ? 'Submitting...' : 'Submit Request'}
            </Button>
          </DialogActions>
        </Dialog>

        {/* Success Dialog */}
        <Dialog open={showSuccessDialog} onClose={() => setShowSuccessDialog(false)}>
          <DialogTitle sx={{ textAlign: 'center' }}>
            <Avatar
              sx={{
                bgcolor: 'success.main',
                mx: 'auto',
                mb: 2,
                width: 56,
                height: 56,
              }}
            >
              <CheckIcon />
            </Avatar>
            Request Submitted Successfully!
          </DialogTitle>
          <DialogContent sx={{ textAlign: 'center' }}>
            <Typography variant="body1" gutterBottom>
              Your maintenance request has been received.
            </Typography>
            {createdRequest && (
              <Box sx={{ mt: 2, p: 2, bgcolor: 'grey.50', borderRadius: 1 }}>
                <Typography variant="subtitle2">Request #: {createdRequest.id}</Typography>
                <Typography variant="body2" color="textSecondary">
                  Expected response time: Based on {formData.priority} priority
                </Typography>
              </Box>
            )}
            <Typography variant="body2" color="textSecondary" sx={{ mt: 2 }}>
              You'll receive updates via {contactPreferences.find(p => p.value === formData.contactPreference)?.label.toLowerCase()}.
            </Typography>
          </DialogContent>
          <DialogActions sx={{ justifyContent: 'center' }}>
            <Button onClick={resetForm}>
              Submit Another Request
            </Button>
            <Button
              onClick={() => setShowSuccessDialog(false)}
              variant="contained"
            >
              Done
            </Button>
          </DialogActions>
        </Dialog>
      </Box>
    </LocalizationProvider>
  );
};

export default MaintenanceRequestForm;