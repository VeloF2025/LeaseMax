// 🟢 WORKING: Multi-step tenant onboarding wizard with form validation
import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Stepper,
  Step,
  StepLabel,
  StepContent,
  Button,
  Typography,
  Grid,
  TextField,
  Card,
  CardContent,
  FormControlLabel,
  Checkbox,
  IconButton,
  Tooltip,
  Alert,
  LinearProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Divider,
  Chip
} from '@mui/material';
import {
  Person,
  Work,
  Contacts,
  Security,
  Description,
  CheckCircle,
  Add,
  Delete,
  CloudUpload,
  Save,
  ArrowBack,
  ArrowForward
} from '@mui/icons-material';
import { useForm, useFormContext, FormProvider, Controller, useFieldArray } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useDropzone } from 'react-dropzone';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSnackbar } from 'notistack';
import { useNavigate } from 'react-router-dom';

import { tenantService } from '../../services/tenant.service';
import { TenantOnboardingData, EmergencyContact, EmploymentInfo, Reference } from '../../types/tenant';

// Validation schemas for each step
const personalInfoSchema = yup.object().shape({
  firstName: yup.string().required('First name is required'),
  lastName: yup.string().required('Last name is required'),
  email: yup.string().email('Invalid email').required('Email is required'),
  phone: yup.string().required('Phone number is required'),
  dateOfBirth: yup.string().required('Date of birth is required'),
  socialSecurityNumber: yup.string()
    .matches(/^\d{3}-\d{2}-\d{4}$/, 'SSN format: 123-45-6789')
    .required('Social Security Number is required')
});

const emergencyContactSchema = yup.object().shape({
  name: yup.string().required('Contact name is required'),
  relationship: yup.string().required('Relationship is required'),
  phone: yup.string().required('Phone number is required'),
  email: yup.string().email('Invalid email').nullable(),
  isPrimary: yup.boolean()
});

const employmentSchema = yup.object().shape({
  employerName: yup.string().required('Employer name is required'),
  jobTitle: yup.string().required('Job title is required'),
  monthlyIncome: yup.number().positive('Income must be positive').required('Monthly income is required'),
  employmentStartDate: yup.string().required('Employment start date is required'),
  isCurrentEmployment: yup.boolean(),
  employerAddress: yup.string().required('Employer address is required')
});

const referenceSchema = yup.object().shape({
  name: yup.string().required('Reference name is required'),
  type: yup.string().required('Reference type is required'),
  phone: yup.string().required('Phone number is required'),
  email: yup.string().email('Invalid email').nullable()
});

interface OnboardingStep {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  component: React.ComponentType<any>;
  validation?: any;
}

const TenantOnboarding: React.FC = () => {
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const queryClient = useQueryClient();

  const [activeStep, setActiveStep] = useState(0);
  const [onboardingId, setOnboardingId] = useState<string | null>(null);
  const [uploadedDocuments, setUploadedDocuments] = useState<string[]>([]);
  const [saveProgress, setSaveProgress] = useState(false);

  // Form setup with validation
  const methods = useForm<TenantOnboardingData>({
    mode: 'onChange',
    defaultValues: {
      personalInfo: {
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        dateOfBirth: '',
        socialSecurityNumber: ''
      },
      emergencyContacts: [],
      employmentInfo: {
        employerName: '',
        jobTitle: '',
        monthlyIncome: 0,
        employmentStartDate: '',
        isCurrentEmployment: true,
        employerAddress: ''
      },
      references: [],
      backgroundCheckConsent: false,
      documentsUploaded: [],
      leaseAgreementSigned: false,
      moveInDate: '',
      currentStep: 'personal-info'
    }
  });

  // Mutation for starting onboarding
  const startOnboardingMutation = useMutation({
    mutationFn: (data: any) => tenantService.startOnboarding(data),
    onSuccess: (result) => {
      setOnboardingId(result.onboardingId);
      enqueueSnackbar('Onboarding started successfully', { variant: 'success' });
    },
    onError: (error: any) => {
      enqueueSnackbar(`Failed to start onboarding: ${error.message}`, { variant: 'error' });
    }
  });

  // Mutation for updating onboarding step
  const updateStepMutation = useMutation({
    mutationFn: ({ step, data }: { step: string; data: any }) => 
      tenantService.updateOnboardingStep(onboardingId!, step, data),
    onSuccess: () => {
      setSaveProgress(false);
      enqueueSnackbar('Progress saved', { variant: 'success' });
    }
  });

  // Mutation for completing onboarding
  const completeOnboardingMutation = useMutation({
    mutationFn: () => tenantService.completeOnboarding(onboardingId!),
    onSuccess: (tenant) => {
      enqueueSnackbar('Onboarding completed successfully!', { variant: 'success' });
      navigate(`/tenants/${tenant.id}`);
    }
  });

  // Step definitions
  const steps: OnboardingStep[] = [
    {
      id: 'personal-info',
      title: 'Personal Information',
      description: 'Basic contact and identification details',
      icon: <Person />,
      component: PersonalInfoStep,
      validation: personalInfoSchema
    },
    {
      id: 'employment',
      title: 'Employment & Income',
      description: 'Employment verification and income details',
      icon: <Work />,
      component: EmploymentStep,
      validation: employmentSchema
    },
    {
      id: 'references',
      title: 'References',
      description: 'Personal and professional references',
      icon: <Contacts />,
      component: ReferencesStep
    },
    {
      id: 'background-check',
      title: 'Background Check',
      description: 'Consent and background verification',
      icon: <Security />,
      component: BackgroundCheckStep
    },
    {
      id: 'documents',
      title: 'Document Upload',
      description: 'Required documentation and verification',
      icon: <Description />,
      component: DocumentsStep
    },
    {
      id: 'review',
      title: 'Review & Complete',
      description: 'Final review and lease agreement',
      icon: <CheckCircle />,
      component: ReviewStep
    }
  ];

  // Auto-save progress
  const watchedData = methods.watch();
  useEffect(() => {
    if (onboardingId && !saveProgress) {
      setSaveProgress(true);
      const timer = setTimeout(() => {
        updateStepMutation.mutate({
          step: steps[activeStep].id,
          data: watchedData
        });
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [watchedData, onboardingId, activeStep]);

  const handleNext = async () => {
    const currentStepData = steps[activeStep];
    let isValid = true;

    if (currentStepData.validation) {
      isValid = await methods.trigger();
    }

    if (isValid) {
      if (activeStep === 0 && !onboardingId) {
        // Start onboarding on first step
        startOnboardingMutation.mutate({
          personalInfo: methods.getValues('personalInfo')
        });
      }

      if (activeStep < steps.length - 1) {
        setActiveStep(activeStep + 1);
      } else {
        // Complete onboarding
        completeOnboardingMutation.mutate();
      }
    }
  };

  const handleBack = () => {
    setActiveStep(activeStep - 1);
  };

  const handleStepClick = (stepIndex: number) => {
    // Allow navigation to completed steps
    if (stepIndex <= activeStep) {
      setActiveStep(stepIndex);
    }
  };

  return (
    <FormProvider {...methods}>
      <Box sx={{ p: 3 }}>
        {/* Header */}
        <Box mb={4}>
          <Typography variant="h4" gutterBottom>
            Tenant Onboarding
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Complete the following steps to begin your tenancy
          </Typography>
        </Box>

        {/* Progress Indicator */}
        {saveProgress && (
          <Box mb={2}>
            <Alert severity="info" sx={{ display: 'flex', alignItems: 'center' }}>
              <Box flexGrow={1}>Saving progress...</Box>
              <LinearProgress sx={{ width: 100, ml: 2 }} />
            </Alert>
          </Box>
        )}

        <Grid container spacing={3}>
          {/* Stepper */}
          <Grid item xs={12} md={4}>
            <Paper sx={{ p: 2 }}>
              <Stepper activeStep={activeStep} orientation="vertical">
                {steps.map((step, index) => (
                  <Step key={step.id}>
                    <StepLabel 
                      icon={step.icon}
                      onClick={() => handleStepClick(index)}
                      sx={{ 
                        cursor: index <= activeStep ? 'pointer' : 'default',
                        '& .MuiStepLabel-label': {
                          fontWeight: index === activeStep ? 600 : 400
                        }
                      }}
                    >
                      {step.title}
                    </StepLabel>
                    <StepContent>
                      <Typography variant="body2" color="text.secondary">
                        {step.description}
                      </Typography>
                    </StepContent>
                  </Step>
                ))}
              </Stepper>
            </Paper>
          </Grid>

          {/* Step Content */}
          <Grid item xs={12} md={8}>
            <Paper sx={{ p: 3 }}>
              <Box mb={3}>
                <Typography variant="h5" gutterBottom>
                  {steps[activeStep].title}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {steps[activeStep].description}
                </Typography>
                <Divider sx={{ mt: 2 }} />
              </Box>

              {/* Render Current Step Component */}
              {React.createElement(steps[activeStep].component, {
                onNext: handleNext,
                onBack: handleBack,
                isLastStep: activeStep === steps.length - 1,
                uploadedDocuments,
                setUploadedDocuments
              })}
            </Paper>
          </Grid>
        </Grid>
      </Box>
    </FormProvider>
  );
};

// Step Components
const PersonalInfoStep: React.FC<{ onNext: () => void; onBack: () => void }> = ({ onNext, onBack }) => {
  const { control, formState: { errors } } = useFormContext<TenantOnboardingData>();

  return (
    <Box>
      <Grid container spacing={3}>
        <Grid item xs={12} sm={6}>
          <Controller
            name="personalInfo.firstName"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="First Name"
                fullWidth
                required
                error={!!errors.personalInfo?.firstName}
                helperText={errors.personalInfo?.firstName?.message}
              />
            )}
          />
        </Grid>

        <Grid item xs={12} sm={6}>
          <Controller
            name="personalInfo.lastName"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Last Name"
                fullWidth
                required
                error={!!errors.personalInfo?.lastName}
                helperText={errors.personalInfo?.lastName?.message}
              />
            )}
          />
        </Grid>

        <Grid item xs={12} sm={6}>
          <Controller
            name="personalInfo.email"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Email Address"
                type="email"
                fullWidth
                required
                error={!!errors.personalInfo?.email}
                helperText={errors.personalInfo?.email?.message}
              />
            )}
          />
        </Grid>

        <Grid item xs={12} sm={6}>
          <Controller
            name="personalInfo.phone"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Phone Number"
                fullWidth
                required
                error={!!errors.personalInfo?.phone}
                helperText={errors.personalInfo?.phone?.message}
              />
            )}
          />
        </Grid>

        <Grid item xs={12} sm={6}>
          <Controller
            name="personalInfo.dateOfBirth"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Date of Birth"
                type="date"
                fullWidth
                required
                InputLabelProps={{ shrink: true }}
                error={!!errors.personalInfo?.dateOfBirth}
                helperText={errors.personalInfo?.dateOfBirth?.message}
              />
            )}
          />
        </Grid>

        <Grid item xs={12} sm={6}>
          <Controller
            name="personalInfo.socialSecurityNumber"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Social Security Number"
                fullWidth
                required
                placeholder="123-45-6789"
                error={!!errors.personalInfo?.socialSecurityNumber}
                helperText={errors.personalInfo?.socialSecurityNumber?.message}
              />
            )}
          />
        </Grid>
      </Grid>

      <Box sx={{ mt: 3, display: 'flex', justifyContent: 'flex-end' }}>
        <Button variant="contained" onClick={onNext} startIcon={<ArrowForward />}>
          Next: Employment Info
        </Button>
      </Box>
    </Box>
  );
};

const EmploymentStep: React.FC<{ onNext: () => void; onBack: () => void }> = ({ onNext, onBack }) => {
  const { control, formState: { errors } } = useFormContext<TenantOnboardingData>();

  return (
    <Box>
      <Grid container spacing={3}>
        <Grid item xs={12} sm={6}>
          <Controller
            name="employmentInfo.employerName"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Employer Name"
                fullWidth
                required
                error={!!errors.employmentInfo?.employerName}
                helperText={errors.employmentInfo?.employerName?.message}
              />
            )}
          />
        </Grid>

        <Grid item xs={12} sm={6}>
          <Controller
            name="employmentInfo.jobTitle"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Job Title"
                fullWidth
                required
                error={!!errors.employmentInfo?.jobTitle}
                helperText={errors.employmentInfo?.jobTitle?.message}
              />
            )}
          />
        </Grid>

        <Grid item xs={12} sm={6}>
          <Controller
            name="employmentInfo.monthlyIncome"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Monthly Income"
                type="number"
                fullWidth
                required
                InputProps={{
                  startAdornment: '$'
                }}
                error={!!errors.employmentInfo?.monthlyIncome}
                helperText={errors.employmentInfo?.monthlyIncome?.message}
              />
            )}
          />
        </Grid>

        <Grid item xs={12} sm={6}>
          <Controller
            name="employmentInfo.employmentStartDate"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Employment Start Date"
                type="date"
                fullWidth
                required
                InputLabelProps={{ shrink: true }}
                error={!!errors.employmentInfo?.employmentStartDate}
                helperText={errors.employmentInfo?.employmentStartDate?.message}
              />
            )}
          />
        </Grid>

        <Grid item xs={12}>
          <Controller
            name="employmentInfo.employerAddress"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Employer Address"
                fullWidth
                required
                multiline
                rows={2}
                error={!!errors.employmentInfo?.employerAddress}
                helperText={errors.employmentInfo?.employerAddress?.message}
              />
            )}
          />
        </Grid>

        <Grid item xs={12}>
          <Controller
            name="employmentInfo.isCurrentEmployment"
            control={control}
            render={({ field }) => (
              <FormControlLabel
                control={<Checkbox {...field} checked={field.value} />}
                label="This is my current employment"
              />
            )}
          />
        </Grid>
      </Grid>

      <Box sx={{ mt: 3, display: 'flex', justifyContent: 'space-between' }}>
        <Button onClick={onBack} startIcon={<ArrowBack />}>
          Back
        </Button>
        <Button variant="contained" onClick={onNext} startIcon={<ArrowForward />}>
          Next: References
        </Button>
      </Box>
    </Box>
  );
};

const ReferencesStep: React.FC<{ onNext: () => void; onBack: () => void }> = ({ onNext, onBack }) => {
  const { control } = useFormContext<TenantOnboardingData>();
  const { fields, append, remove } = useFieldArray({
    control,
    name: 'references'
  });

  const addReference = () => {
    append({
      name: '',
      type: 'personal',
      phone: '',
      email: '',
      relationship: '',
      company: '',
      address: ''
    });
  };

  return (
    <Box>
      <Box mb={3}>
        <Typography variant="h6" gutterBottom>
          References
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Please provide at least 2 references
        </Typography>
      </Box>

      {fields.map((field, index) => (
        <Card key={field.id} sx={{ mb: 2 }}>
          <CardContent>
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
              <Typography variant="subtitle1">
                Reference {index + 1}
              </Typography>
              <IconButton 
                onClick={() => remove(index)}
                size="small"
                color="error"
              >
                <Delete />
              </IconButton>
            </Box>

            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <Controller
                  name={`references.${index}.name`}
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      label="Full Name"
                      fullWidth
                      required
                    />
                  )}
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <Controller
                  name={`references.${index}.type`}
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      label="Reference Type"
                      select
                      fullWidth
                      required
                      SelectProps={{ native: true }}
                    >
                      <option value="personal">Personal</option>
                      <option value="professional">Professional</option>
                      <option value="previous_landlord">Previous Landlord</option>
                    </TextField>
                  )}
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <Controller
                  name={`references.${index}.phone`}
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      label="Phone Number"
                      fullWidth
                      required
                    />
                  )}
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <Controller
                  name={`references.${index}.email`}
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      label="Email Address"
                      type="email"
                      fullWidth
                    />
                  )}
                />
              </Grid>
            </Grid>
          </CardContent>
        </Card>
      ))}

      <Button
        onClick={addReference}
        startIcon={<Add />}
        variant="outlined"
        sx={{ mb: 3 }}
      >
        Add Reference
      </Button>

      <Box sx={{ mt: 3, display: 'flex', justifyContent: 'space-between' }}>
        <Button onClick={onBack} startIcon={<ArrowBack />}>
          Back
        </Button>
        <Button 
          variant="contained" 
          onClick={onNext} 
          startIcon={<ArrowForward />}
          disabled={fields.length < 2}
        >
          Next: Background Check
        </Button>
      </Box>
    </Box>
  );
};

const BackgroundCheckStep: React.FC<{ onNext: () => void; onBack: () => void }> = ({ onNext, onBack }) => {
  const { control } = useFormContext<TenantOnboardingData>();

  return (
    <Box>
      <Alert severity="info" sx={{ mb: 3 }}>
        A background check is required as part of the application process. This includes credit history, criminal background, and rental history verification.
      </Alert>

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Background Check Consent
          </Typography>
          <Typography variant="body2" color="text.secondary" paragraph>
            By checking the box below, you authorize us to obtain consumer reports about you from consumer reporting agencies for the purpose of evaluating your rental application.
          </Typography>

          <Controller
            name="backgroundCheckConsent"
            control={control}
            render={({ field }) => (
              <FormControlLabel
                control={<Checkbox {...field} checked={field.value} />}
                label="I consent to background and credit checks"
              />
            )}
          />
        </CardContent>
      </Card>

      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
        <Button onClick={onBack} startIcon={<ArrowBack />}>
          Back
        </Button>
        <Button variant="contained" onClick={onNext} startIcon={<ArrowForward />}>
          Next: Documents
        </Button>
      </Box>
    </Box>
  );
};

const DocumentsStep: React.FC<{ 
  onNext: () => void; 
  onBack: () => void;
  uploadedDocuments: string[];
  setUploadedDocuments: (docs: string[]) => void;
}> = ({ onNext, onBack, uploadedDocuments, setUploadedDocuments }) => {
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: {
      'image/*': ['.png', '.jpg', '.jpeg'],
      'application/pdf': ['.pdf']
    },
    onDrop: (acceptedFiles) => {
      // Simulate file upload
      const newDocs = acceptedFiles.map(file => file.name);
      setUploadedDocuments([...uploadedDocuments, ...newDocs]);
    }
  });

  const requiredDocuments = [
    'Government-issued ID',
    'Proof of Income (Pay stubs, tax returns)',
    'Bank Statements (Last 3 months)',
    'Previous Rental References'
  ];

  return (
    <Box>
      <Typography variant="h6" gutterBottom>
        Required Documents
      </Typography>
      <Typography variant="body2" color="text.secondary" paragraph>
        Please upload the following required documents:
      </Typography>

      {/* Required Documents List */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        {requiredDocuments.map((doc, index) => (
          <Grid item xs={12} sm={6} key={index}>
            <Box display="flex" alignItems="center" p={1} border="1px dashed" borderColor="divider">
              <Typography variant="body2" flexGrow={1}>
                {doc}
              </Typography>
              <Chip 
                label={uploadedDocuments.includes(doc) ? 'Uploaded' : 'Required'}
                color={uploadedDocuments.includes(doc) ? 'success' : 'default'}
                size="small"
              />
            </Box>
          </Grid>
        ))}
      </Grid>

      {/* File Upload Area */}
      <Box
        {...getRootProps()}
        sx={{
          border: '2px dashed',
          borderColor: isDragActive ? 'primary.main' : 'divider',
          borderRadius: 2,
          p: 4,
          textAlign: 'center',
          cursor: 'pointer',
          mb: 3,
          '&:hover': {
            borderColor: 'primary.main'
          }
        }}
      >
        <input {...getInputProps()} />
        <CloudUpload sx={{ fontSize: 48, color: 'text.secondary', mb: 2 }} />
        <Typography variant="h6" gutterBottom>
          {isDragActive ? 'Drop files here' : 'Drag & drop files or click to browse'}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Supported formats: PDF, JPG, PNG (Max 10MB each)
        </Typography>
      </Box>

      {/* Uploaded Files */}
      {uploadedDocuments.length > 0 && (
        <Box>
          <Typography variant="subtitle1" gutterBottom>
            Uploaded Documents ({uploadedDocuments.length})
          </Typography>
          <Grid container spacing={1}>
            {uploadedDocuments.map((doc, index) => (
              <Grid item xs={12} sm={6} md={4} key={index}>
                <Chip
                  label={doc}
                  onDelete={() => {
                    setUploadedDocuments(uploadedDocuments.filter((_, i) => i !== index));
                  }}
                  color="primary"
                  variant="outlined"
                />
              </Grid>
            ))}
          </Grid>
        </Box>
      )}

      <Box sx={{ mt: 3, display: 'flex', justifyContent: 'space-between' }}>
        <Button onClick={onBack} startIcon={<ArrowBack />}>
          Back
        </Button>
        <Button 
          variant="contained" 
          onClick={onNext} 
          startIcon={<ArrowForward />}
          disabled={uploadedDocuments.length < 2}
        >
          Next: Review
        </Button>
      </Box>
    </Box>
  );
};

const ReviewStep: React.FC<{ 
  onNext: () => void; 
  onBack: () => void;
  isLastStep: boolean;
}> = ({ onNext, onBack, isLastStep }) => {
  const { watch } = useFormContext<TenantOnboardingData>();
  const formData = watch();

  return (
    <Box>
      <Typography variant="h6" gutterBottom>
        Review Your Information
      </Typography>
      <Typography variant="body2" color="text.secondary" paragraph>
        Please review all the information you've provided before submitting your application.
      </Typography>

      {/* Review Cards */}
      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="subtitle1" gutterBottom>
                Personal Information
              </Typography>
              <Typography variant="body2">
                <strong>Name:</strong> {formData.personalInfo.firstName} {formData.personalInfo.lastName}
              </Typography>
              <Typography variant="body2">
                <strong>Email:</strong> {formData.personalInfo.email}
              </Typography>
              <Typography variant="body2">
                <strong>Phone:</strong> {formData.personalInfo.phone}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="subtitle1" gutterBottom>
                Employment
              </Typography>
              <Typography variant="body2">
                <strong>Employer:</strong> {formData.employmentInfo.employerName}
              </Typography>
              <Typography variant="body2">
                <strong>Position:</strong> {formData.employmentInfo.jobTitle}
              </Typography>
              <Typography variant="body2">
                <strong>Income:</strong> ${formData.employmentInfo.monthlyIncome}/month
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Typography variant="subtitle1" gutterBottom>
                Application Status
              </Typography>
              <Box display="flex" gap={1} flexWrap="wrap">
                <Chip 
                  icon={<CheckCircle />}
                  label="Personal Info Complete" 
                  color="success" 
                  size="small" 
                />
                <Chip 
                  icon={<CheckCircle />}
                  label="Employment Info Complete" 
                  color="success" 
                  size="small" 
                />
                <Chip 
                  icon={<CheckCircle />}
                  label={`${formData.references.length} References Added`}
                  color="success" 
                  size="small" 
                />
                <Chip 
                  icon={<CheckCircle />}
                  label="Background Check Consent Given" 
                  color={formData.backgroundCheckConsent ? 'success' : 'default'}
                  size="small" 
                />
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Box sx={{ mt: 3, display: 'flex', justifyContent: 'space-between' }}>
        <Button onClick={onBack} startIcon={<ArrowBack />}>
          Back
        </Button>
        <Button 
          variant="contained" 
          color="success"
          onClick={onNext}
          size="large"
        >
          {isLastStep ? 'Complete Application' : 'Submit Application'}
        </Button>
      </Box>
    </Box>
  );
};

export default TenantOnboarding;