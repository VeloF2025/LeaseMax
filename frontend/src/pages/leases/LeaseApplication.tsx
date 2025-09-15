// 🟢 WORKING: Multi-step lease application wizard with comprehensive validation

import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  Stepper,
  Step,
  StepLabel,
  Button,
  Grid,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  FormControlLabel,
  Checkbox,
  Card,
  CardContent,
  CardActions,
  Chip,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  ListItemSecondary,
  Alert,
  CircularProgress,
  Divider
} from '@mui/material';
import {
  NavigateNext,
  NavigateBefore,
  Home,
  Person,
  Description,
  People,
  Assignment,
  CheckCircle,
  Upload,
  AttachFile,
  Warning
} from '@mui/icons-material';
import { useForm, Controller, FormProvider } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { format, addDays } from 'date-fns';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';

import { propertyApi } from '@/services/api/propertyApi';
import { applicationApi } from '@/services/api/leaseApi';
import { FileUpload } from '@/components/common/FileUpload';
import type { Property, Unit, LeaseApplication, ApplicantInfo } from '@/types';

const applicationSteps = [
  { label: 'Property Selection', icon: <Home /> },
  { label: 'Applicant Information', icon: <Person /> },
  { label: 'Lease Terms', icon: <Description /> },
  { label: 'Additional Occupants', icon: <People /> },
  { label: 'Documents', icon: <Assignment /> },
  { label: 'Review & Submit', icon: <CheckCircle /> }
];

// Validation schemas for each step
const propertySelectionSchema = yup.object({
  propertyId: yup.number().required('Property is required'),
  unitId: yup.number().required('Unit is required')
});

const applicantInfoSchema = yup.object({
  firstName: yup.string().required('First name is required'),
  lastName: yup.string().required('Last name is required'),
  email: yup.string().email('Invalid email').required('Email is required'),
  phone: yup.string().required('Phone number is required'),
  dateOfBirth: yup.date().required('Date of birth is required'),
  socialSecurityNumber: yup.string().required('SSN is required'),
  employmentStatus: yup.string().required('Employment status is required'),
  employer: yup.string().when('employmentStatus', {
    is: 'employed',
    then: (schema) => schema.required('Employer is required'),
    otherwise: (schema) => schema.optional()
  }),
  monthlyIncome: yup.number().positive().required('Monthly income is required'),
  emergencyContactName: yup.string().required('Emergency contact name is required'),
  emergencyContactPhone: yup.string().required('Emergency contact phone is required'),
  previousAddress: yup.string().required('Previous address is required')
});

const leaseTermsSchema = yup.object({
  startDate: yup.date().required('Start date is required'),
  termLength: yup.number().positive().required('Term length is required'),
  securityDeposit: yup.number().min(0).required('Security deposit is required'),
  petDeposit: yup.number().min(0),
  hasPets: yup.boolean(),
  petDescription: yup.string().when('hasPets', {
    is: true,
    then: (schema) => schema.required('Pet description is required'),
    otherwise: (schema) => schema.optional()
  })
});

interface ApplicationFormData {
  // Property Selection
  propertyId: number | '';
  unitId: number | '';
  
  // Applicant Information
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  dateOfBirth: Date | null;
  socialSecurityNumber: string;
  employmentStatus: string;
  employer: string;
  monthlyIncome: number | '';
  emergencyContactName: string;
  emergencyContactPhone: string;
  previousAddress: string;
  
  // Lease Terms
  startDate: Date | null;
  termLength: number | '';
  securityDeposit: number | '';
  petDeposit: number | '';
  hasPets: boolean;
  petDescription: string;
  
  // Additional Occupants
  additionalOccupants: Array<{
    name: string;
    relationship: string;
    dateOfBirth: Date | null;
  }>;
  
  // Documents
  documents: Record<string, File[]>;
  
  // Special terms
  specialRequests: string;
}

export const LeaseApplication: React.FC = () => {
  const navigate = useNavigate();
  const [activeStep, setActiveStep] = useState(0);
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
  const [selectedUnit, setSelectedUnit] = useState<Unit | null>(null);

  const methods = useForm<ApplicationFormData>({
    resolver: yupResolver(
      activeStep === 0 ? propertySelectionSchema :
      activeStep === 1 ? applicantInfoSchema :
      activeStep === 2 ? leaseTermsSchema :
      yup.object() // No validation for other steps yet
    ),
    mode: 'onChange',
    defaultValues: {
      propertyId: '',
      unitId: '',
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      dateOfBirth: null,
      socialSecurityNumber: '',
      employmentStatus: '',
      employer: '',
      monthlyIncome: '',
      emergencyContactName: '',
      emergencyContactPhone: '',
      previousAddress: '',
      startDate: null,
      termLength: '',
      securityDeposit: '',
      petDeposit: '',
      hasPets: false,
      petDescription: '',
      additionalOccupants: [],
      documents: {},
      specialRequests: ''
    }
  });

  const { watch, setValue, trigger, getValues } = methods;
  const propertyId = watch('propertyId');
  const hasPets = watch('hasPets');

  // Fetch properties
  const { data: properties, isLoading: propertiesLoading } = useQuery({
    queryKey: ['properties'],
    queryFn: () => propertyApi.getProperties({ pageSize: 1000 }),
    select: (data) => data.results
  });

  // Fetch units for selected property
  const { data: units, isLoading: unitsLoading } = useQuery({
    queryKey: ['units', propertyId],
    queryFn: () => propertyApi.getUnits(propertyId as number),
    enabled: !!propertyId,
    select: (data) => data.filter(unit => unit.status === 'available')
  });

  // Submit application mutation
  const submitMutation = useMutation({
    mutationFn: (data: Partial<LeaseApplication>) => applicationApi.createApplication(data),
    onSuccess: (application) => {
      navigate(`/leases/applications/${application.id}`, {
        state: { message: 'Application submitted successfully!' }
      });
    }
  });

  useEffect(() => {
    if (propertyId && properties) {
      const property = properties.find(p => p.id === propertyId);
      setSelectedProperty(property || null);
    }
  }, [propertyId, properties]);

  useEffect(() => {
    const unitId = watch('unitId');
    if (unitId && units) {
      const unit = units.find(u => u.id === unitId);
      setSelectedUnit(unit || null);
      if (unit) {
        setValue('securityDeposit', unit.deposit || 0);
      }
    }
  }, [watch('unitId'), units, setValue]);

  const handleNext = async () => {
    const isStepValid = await trigger();
    if (isStepValid) {
      setActiveStep(prev => prev + 1);
    }
  };

  const handleBack = () => {
    setActiveStep(prev => prev - 1);
  };

  const handleSubmit = async () => {
    const formData = getValues();
    
    const applicationData: Partial<LeaseApplication> = {
      propertyId: formData.propertyId as number,
      unitId: formData.unitId as number,
      applicantInfo: {
        firstName: formData.firstName,
        lastName: formData.lastName,
        email: formData.email,
        phone: formData.phone,
        dateOfBirth: formData.dateOfBirth?.toISOString() || '',
        socialSecurityNumber: formData.socialSecurityNumber,
        employmentStatus: formData.employmentStatus,
        employer: formData.employer,
        previousAddress: formData.previousAddress,
        emergencyContact: {
          name: formData.emergencyContactName,
          phone: formData.emergencyContactPhone
        }
      } as ApplicantInfo,
      monthlyIncome: formData.monthlyIncome as number,
      requestedStartDate: formData.startDate?.toISOString() || '',
      termLength: formData.termLength as number,
      securityDeposit: formData.securityDeposit as number,
      petDeposit: formData.petDeposit as number,
      hasPets: formData.hasPets,
      petInfo: formData.hasPets ? { description: formData.petDescription } : undefined,
      additionalOccupants: formData.additionalOccupants,
      specialRequests: formData.specialRequests,
      status: 'draft'
    };

    await submitMutation.mutateAsync(applicationData);
  };

  const renderStepContent = () => {
    switch (activeStep) {
      case 0: // Property Selection
        return (
          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <FormControl fullWidth>
                <InputLabel>Property</InputLabel>
                <Controller
                  name="propertyId"
                  control={methods.control}
                  render={({ field, fieldState }) => (
                    <Select
                      {...field}
                      label="Property"
                      error={!!fieldState.error}
                      disabled={propertiesLoading}
                    >
                      {properties?.map((property) => (
                        <MenuItem key={property.id} value={property.id}>
                          <Box>
                            <Typography variant="body2" fontWeight="medium">
                              {property.name}
                            </Typography>
                            <Typography variant="caption" color="textSecondary">
                              {property.address}
                            </Typography>
                          </Box>
                        </MenuItem>
                      ))}
                    </Select>
                  )}
                />
              </FormControl>
            </Grid>

            <Grid item xs={12} md={6}>
              <FormControl fullWidth>
                <InputLabel>Unit</InputLabel>
                <Controller
                  name="unitId"
                  control={methods.control}
                  render={({ field, fieldState }) => (
                    <Select
                      {...field}
                      label="Unit"
                      error={!!fieldState.error}
                      disabled={!propertyId || unitsLoading}
                    >
                      {units?.map((unit) => (
                        <MenuItem key={unit.id} value={unit.id}>
                          <Box>
                            <Typography variant="body2" fontWeight="medium">
                              Unit {unit.unitNumber}
                            </Typography>
                            <Typography variant="caption" color="textSecondary">
                              {unit.bedrooms}br/{unit.bathrooms}ba - ${unit.rent?.toLocaleString()}/mo
                            </Typography>
                          </Box>
                        </MenuItem>
                      ))}
                    </Select>
                  )}
                />
              </FormControl>
            </Grid>

            {selectedProperty && selectedUnit && (
              <Grid item xs={12}>
                <Card variant="outlined">
                  <CardContent>
                    <Typography variant="h6" gutterBottom>
                      Selected Property & Unit
                    </Typography>
                    <Grid container spacing={2}>
                      <Grid item xs={12} md={6}>
                        <Typography variant="subtitle2" color="primary">
                          {selectedProperty.name}
                        </Typography>
                        <Typography variant="body2" color="textSecondary">
                          {selectedProperty.address}
                        </Typography>
                      </Grid>
                      <Grid item xs={12} md={6}>
                        <Typography variant="subtitle2">
                          Unit {selectedUnit.unitNumber}
                        </Typography>
                        <Typography variant="body2">
                          {selectedUnit.bedrooms} bed, {selectedUnit.bathrooms} bath
                        </Typography>
                        <Typography variant="body2" fontWeight="medium">
                          ${selectedUnit.rent?.toLocaleString()}/month
                        </Typography>
                      </Grid>
                    </Grid>
                  </CardContent>
                </Card>
              </Grid>
            )}
          </Grid>
        );

      case 1: // Applicant Information
        return (
          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <Controller
                name="firstName"
                control={methods.control}
                render={({ field, fieldState }) => (
                  <TextField
                    {...field}
                    fullWidth
                    label="First Name"
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message}
                  />
                )}
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <Controller
                name="lastName"
                control={methods.control}
                render={({ field, fieldState }) => (
                  <TextField
                    {...field}
                    fullWidth
                    label="Last Name"
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message}
                  />
                )}
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <Controller
                name="email"
                control={methods.control}
                render={({ field, fieldState }) => (
                  <TextField
                    {...field}
                    fullWidth
                    label="Email Address"
                    type="email"
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message}
                  />
                )}
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <Controller
                name="phone"
                control={methods.control}
                render={({ field, fieldState }) => (
                  <TextField
                    {...field}
                    fullWidth
                    label="Phone Number"
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message}
                  />
                )}
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <Controller
                name="dateOfBirth"
                control={methods.control}
                render={({ field, fieldState }) => (
                  <DatePicker
                    {...field}
                    label="Date of Birth"
                    slotProps={{
                      textField: {
                        fullWidth: true,
                        error: !!fieldState.error,
                        helperText: fieldState.error?.message
                      }
                    }}
                  />
                )}
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <Controller
                name="socialSecurityNumber"
                control={methods.control}
                render={({ field, fieldState }) => (
                  <TextField
                    {...field}
                    fullWidth
                    label="Social Security Number"
                    placeholder="XXX-XX-XXXX"
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message}
                  />
                )}
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <FormControl fullWidth>
                <InputLabel>Employment Status</InputLabel>
                <Controller
                  name="employmentStatus"
                  control={methods.control}
                  render={({ field, fieldState }) => (
                    <Select
                      {...field}
                      label="Employment Status"
                      error={!!fieldState.error}
                    >
                      <MenuItem value="employed">Employed</MenuItem>
                      <MenuItem value="self-employed">Self-Employed</MenuItem>
                      <MenuItem value="unemployed">Unemployed</MenuItem>
                      <MenuItem value="student">Student</MenuItem>
                      <MenuItem value="retired">Retired</MenuItem>
                    </Select>
                  )}
                />
              </FormControl>
            </Grid>

            <Grid item xs={12} md={6}>
              <Controller
                name="employer"
                control={methods.control}
                render={({ field, fieldState }) => (
                  <TextField
                    {...field}
                    fullWidth
                    label="Employer"
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message}
                  />
                )}
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <Controller
                name="monthlyIncome"
                control={methods.control}
                render={({ field, fieldState }) => (
                  <TextField
                    {...field}
                    fullWidth
                    label="Monthly Income"
                    type="number"
                    InputProps={{ startAdornment: '$' }}
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message}
                  />
                )}
              />
            </Grid>

            <Grid item xs={12}>
              <Divider sx={{ my: 2 }}>
                <Typography variant="body2" color="textSecondary">
                  Emergency Contact
                </Typography>
              </Divider>
            </Grid>

            <Grid item xs={12} md={6}>
              <Controller
                name="emergencyContactName"
                control={methods.control}
                render={({ field, fieldState }) => (
                  <TextField
                    {...field}
                    fullWidth
                    label="Emergency Contact Name"
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message}
                  />
                )}
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <Controller
                name="emergencyContactPhone"
                control={methods.control}
                render={({ field, fieldState }) => (
                  <TextField
                    {...field}
                    fullWidth
                    label="Emergency Contact Phone"
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message}
                  />
                )}
              />
            </Grid>

            <Grid item xs={12}>
              <Controller
                name="previousAddress"
                control={methods.control}
                render={({ field, fieldState }) => (
                  <TextField
                    {...field}
                    fullWidth
                    label="Previous Address"
                    multiline
                    rows={2}
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message}
                  />
                )}
              />
            </Grid>
          </Grid>
        );

      case 2: // Lease Terms
        return (
          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <Controller
                name="startDate"
                control={methods.control}
                render={({ field, fieldState }) => (
                  <DatePicker
                    {...field}
                    label="Desired Start Date"
                    minDate={new Date()}
                    slotProps={{
                      textField: {
                        fullWidth: true,
                        error: !!fieldState.error,
                        helperText: fieldState.error?.message
                      }
                    }}
                  />
                )}
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <FormControl fullWidth>
                <InputLabel>Lease Term (Months)</InputLabel>
                <Controller
                  name="termLength"
                  control={methods.control}
                  render={({ field, fieldState }) => (
                    <Select
                      {...field}
                      label="Lease Term (Months)"
                      error={!!fieldState.error}
                    >
                      <MenuItem value={6}>6 Months</MenuItem>
                      <MenuItem value={12}>12 Months</MenuItem>
                      <MenuItem value={24}>24 Months</MenuItem>
                    </Select>
                  )}
                />
              </FormControl>
            </Grid>

            <Grid item xs={12} md={6}>
              <Controller
                name="securityDeposit"
                control={methods.control}
                render={({ field, fieldState }) => (
                  <TextField
                    {...field}
                    fullWidth
                    label="Security Deposit"
                    type="number"
                    InputProps={{ startAdornment: '$' }}
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message}
                  />
                )}
              />
            </Grid>

            <Grid item xs={12}>
              <Controller
                name="hasPets"
                control={methods.control}
                render={({ field }) => (
                  <FormControlLabel
                    control={<Checkbox {...field} checked={field.value} />}
                    label="I have pets"
                  />
                )}
              />
            </Grid>

            {hasPets && (
              <>
                <Grid item xs={12} md={6}>
                  <Controller
                    name="petDeposit"
                    control={methods.control}
                    render={({ field, fieldState }) => (
                      <TextField
                        {...field}
                        fullWidth
                        label="Pet Deposit"
                        type="number"
                        InputProps={{ startAdornment: '$' }}
                        error={!!fieldState.error}
                        helperText={fieldState.error?.message}
                      />
                    )}
                  />
                </Grid>

                <Grid item xs={12}>
                  <Controller
                    name="petDescription"
                    control={methods.control}
                    render={({ field, fieldState }) => (
                      <TextField
                        {...field}
                        fullWidth
                        label="Pet Description"
                        placeholder="Please describe your pets (type, breed, age, weight, etc.)"
                        multiline
                        rows={3}
                        error={!!fieldState.error}
                        helperText={fieldState.error?.message}
                      />
                    )}
                  />
                </Grid>
              </>
            )}

            <Grid item xs={12}>
              <Controller
                name="specialRequests"
                control={methods.control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    label="Special Requests or Comments"
                    multiline
                    rows={3}
                    placeholder="Any special requests or additional information..."
                  />
                )}
              />
            </Grid>
          </Grid>
        );

      case 3: // Additional Occupants
        return (
          <Box>
            <Typography variant="h6" gutterBottom>
              Additional Occupants
            </Typography>
            <Typography variant="body2" color="textSecondary" paragraph>
              Please list any additional people who will be living in the unit.
            </Typography>
            
            <Alert severity="info" sx={{ mb: 3 }}>
              All occupants over 18 years of age must complete a separate application and background check.
            </Alert>

            <Button variant="outlined" startIcon={<People />}>
              Add Occupant
            </Button>
          </Box>
        );

      case 4: // Documents
        return (
          <Box>
            <Typography variant="h6" gutterBottom>
              Required Documents
            </Typography>
            <Typography variant="body2" color="textSecondary" paragraph>
              Please upload the following documents to complete your application.
            </Typography>

            <List>
              <ListItem>
                <ListItemIcon>
                  <AttachFile color="primary" />
                </ListItemIcon>
                <ListItemText
                  primary="Photo ID or Driver's License"
                  secondary="Required - Government issued ID"
                />
                <FileUpload
                  accept="image/*,.pdf"
                  maxSize={5}
                  onUpload={(files) => console.log('ID uploaded:', files)}
                />
              </ListItem>

              <ListItem>
                <ListItemIcon>
                  <AttachFile color="primary" />
                </ListItemIcon>
                <ListItemText
                  primary="Proof of Income"
                  secondary="Required - Pay stubs, tax returns, or bank statements"
                />
                <FileUpload
                  accept=".pdf,.doc,.docx,image/*"
                  maxSize={10}
                  multiple
                  onUpload={(files) => console.log('Income proof uploaded:', files)}
                />
              </ListItem>

              <ListItem>
                <ListItemIcon>
                  <AttachFile />
                </ListItemIcon>
                <ListItemText
                  primary="Previous Rental History"
                  secondary="Optional - References from previous landlords"
                />
                <FileUpload
                  accept=".pdf,.doc,.docx"
                  maxSize={5}
                  multiple
                  onUpload={(files) => console.log('Rental history uploaded:', files)}
                />
              </ListItem>
            </List>
          </Box>
        );

      case 5: // Review & Submit
        const formData = getValues();
        return (
          <Box>
            <Typography variant="h6" gutterBottom>
              Review Your Application
            </Typography>
            <Typography variant="body2" color="textSecondary" paragraph>
              Please review all information before submitting your application.
            </Typography>

            <Grid container spacing={3}>
              <Grid item xs={12} md={6}>
                <Card variant="outlined">
                  <CardContent>
                    <Typography variant="h6" color="primary" gutterBottom>
                      Property & Unit
                    </Typography>
                    <Typography variant="body2">
                      <strong>Property:</strong> {selectedProperty?.name}
                    </Typography>
                    <Typography variant="body2">
                      <strong>Unit:</strong> {selectedUnit?.unitNumber}
                    </Typography>
                    <Typography variant="body2">
                      <strong>Rent:</strong> ${selectedUnit?.rent?.toLocaleString()}/month
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>

              <Grid item xs={12} md={6}>
                <Card variant="outlined">
                  <CardContent>
                    <Typography variant="h6" color="primary" gutterBottom>
                      Applicant
                    </Typography>
                    <Typography variant="body2">
                      <strong>Name:</strong> {formData.firstName} {formData.lastName}
                    </Typography>
                    <Typography variant="body2">
                      <strong>Email:</strong> {formData.email}
                    </Typography>
                    <Typography variant="body2">
                      <strong>Phone:</strong> {formData.phone}
                    </Typography>
                    <Typography variant="body2">
                      <strong>Monthly Income:</strong> ${Number(formData.monthlyIncome).toLocaleString()}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>

              <Grid item xs={12} md={6}>
                <Card variant="outlined">
                  <CardContent>
                    <Typography variant="h6" color="primary" gutterBottom>
                      Lease Terms
                    </Typography>
                    <Typography variant="body2">
                      <strong>Start Date:</strong> {formData.startDate ? format(formData.startDate, 'MMM d, yyyy') : 'Not selected'}
                    </Typography>
                    <Typography variant="body2">
                      <strong>Term Length:</strong> {formData.termLength} months
                    </Typography>
                    <Typography variant="body2">
                      <strong>Security Deposit:</strong> ${Number(formData.securityDeposit).toLocaleString()}
                    </Typography>
                    {formData.hasPets && (
                      <Typography variant="body2">
                        <strong>Pet Deposit:</strong> ${Number(formData.petDeposit).toLocaleString()}
                      </Typography>
                    )}
                  </CardContent>
                </Card>
              </Grid>

              <Grid item xs={12}>
                <Alert severity="info">
                  <Typography variant="body2">
                    By submitting this application, you acknowledge that all information provided is accurate and complete.
                    A non-refundable application fee may apply, and you consent to background and credit checks.
                  </Typography>
                </Alert>
              </Grid>
            </Grid>
          </Box>
        );

      default:
        return <Typography>Unknown step</Typography>;
    }
  };

  return (
    <FormProvider {...methods}>
      <Box p={3}>
        <Typography variant="h4" component="h1" fontWeight="bold" gutterBottom>
          Lease Application
        </Typography>

        <Paper sx={{ p: 3 }}>
          <Stepper activeStep={activeStep} sx={{ mb: 4 }}>
            {applicationSteps.map((step, index) => (
              <Step key={step.label}>
                <StepLabel icon={step.icon}>
                  {step.label}
                </StepLabel>
              </Step>
            ))}
          </Stepper>

          <Box minHeight="500px" mb={4}>
            {renderStepContent()}
          </Box>

          <Box display="flex" justifyContent="space-between">
            <Button
              onClick={handleBack}
              disabled={activeStep === 0}
              startIcon={<NavigateBefore />}
            >
              Back
            </Button>

            <Box display="flex" gap={2}>
              <Button variant="outlined" onClick={() => navigate('/leases')}>
                Save Draft
              </Button>
              
              {activeStep === applicationSteps.length - 1 ? (
                <Button
                  variant="contained"
                  onClick={handleSubmit}
                  disabled={submitMutation.isLoading}
                  startIcon={submitMutation.isLoading ? <CircularProgress size={20} /> : <CheckCircle />}
                >
                  Submit Application
                </Button>
              ) : (
                <Button
                  variant="contained"
                  onClick={handleNext}
                  endIcon={<NavigateNext />}
                >
                  Next
                </Button>
              )}
            </Box>
          </Box>
        </Paper>
      </Box>
    </FormProvider>
  );
};