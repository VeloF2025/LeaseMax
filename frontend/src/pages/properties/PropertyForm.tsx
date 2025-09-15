// 🟢 WORKING: Multi-step property form with comprehensive validation

import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Box,
  Paper,
  Typography,
  Stepper,
  Step,
  StepLabel,
  Button,
  Stack,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Grid,
  Chip,
  FormControlLabel,
  Switch,
  Autocomplete,
  Card,
  CardContent,
  CardActions,
  IconButton,
  ImageList,
  ImageListItem,
  ImageListItemBar,
  Alert,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Divider,
} from '@mui/material';
import {
  CloudUpload as UploadIcon,
  Delete as DeleteIcon,
  Star as StarIcon,
  StarBorder as StarBorderIcon,
  PhotoCamera as PhotoIcon,
  LocationOn as LocationIcon,
  Home as HomeIcon,
  AttachMoney as MoneyIcon,
  Description as DescriptionIcon,
} from '@mui/icons-material';
import { useForm, Controller, useFieldArray } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';

import { 
  useProperty, 
  useCreateProperty, 
  useUpdateProperty 
} from '@/hooks/api/useProperties';
import type { 
  PropertyCreateRequest, 
  PropertyUpdateRequest, 
  PropertyType, 
  PropertyStatus,
  PropertyAddress,
} from '@/types';

// Validation schema
const propertySchema = yup.object({
  name: yup.string().required('Property name is required').min(2, 'Name must be at least 2 characters'),
  description: yup.string().max(1000, 'Description cannot exceed 1000 characters'),
  address: yup.object({
    street: yup.string().required('Street address is required'),
    city: yup.string().required('City is required'),
    state: yup.string().required('State is required'),
    zipCode: yup.string().required('ZIP code is required').matches(/^\d{5}(-\d{4})?$/, 'Invalid ZIP code format'),
    country: yup.string().required('Country is required'),
  }),
  propertyType: yup.string().required('Property type is required'),
  totalUnits: yup.number()
    .required('Number of units is required')
    .min(1, 'Property must have at least 1 unit')
    .max(10000, 'Maximum 10,000 units allowed'),
  totalArea: yup.number()
    .required('Total area is required')
    .min(1, 'Area must be greater than 0'),
  lotSize: yup.number().nullable().min(0, 'Lot size cannot be negative'),
  yearBuilt: yup.number()
    .required('Year built is required')
    .min(1800, 'Year must be after 1800')
    .max(new Date().getFullYear() + 2, 'Year cannot be in the future'),
  amenities: yup.array().of(yup.number()),
  ownerId: yup.number().nullable(),
  managerId: yup.number().nullable(),
});

const PROPERTY_TYPES: { value: PropertyType; label: string }[] = [
  { value: 'apartment', label: 'Apartment Building' },
  { value: 'house', label: 'Single Family House' },
  { value: 'condo', label: 'Condominium' },
  { value: 'townhouse', label: 'Townhouse' },
  { value: 'duplex', label: 'Duplex' },
  { value: 'commercial', label: 'Commercial Property' },
  { value: 'office', label: 'Office Building' },
  { value: 'retail', label: 'Retail Space' },
  { value: 'warehouse', label: 'Warehouse' },
  { value: 'industrial', label: 'Industrial Property' },
  { value: 'mixed_use', label: 'Mixed Use' },
  { value: 'land', label: 'Land/Lot' },
  { value: 'other', label: 'Other' },
];

const PROPERTY_STATUSES: { value: PropertyStatus; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'maintenance', label: 'Under Maintenance' },
  { value: 'under_construction', label: 'Under Construction' },
];

const US_STATES = [
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA',
  'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
  'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
  'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
  'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY'
];

// Sample amenities - in production, these would come from API
const SAMPLE_AMENITIES = [
  { id: 1, name: 'Swimming Pool', category: 'recreation' },
  { id: 2, name: 'Fitness Center', category: 'recreation' },
  { id: 3, name: 'Parking', category: 'parking' },
  { id: 4, name: 'Laundry', category: 'utilities' },
  { id: 5, name: 'Balcony/Patio', category: 'other' },
  { id: 6, name: 'Air Conditioning', category: 'utilities' },
  { id: 7, name: 'Security System', category: 'security' },
  { id: 8, name: 'Pet Friendly', category: 'pet_friendly' },
  { id: 9, name: 'Elevator', category: 'accessibility' },
  { id: 10, name: 'Storage', category: 'other' },
];

const STEP_LABELS = [
  'Basic Information',
  'Location & Details',
  'Images & Amenities',
  'Review & Submit'
];

const PropertyForm: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const isEdit = Boolean(id && id !== 'new');
  const propertyId = id && id !== 'new' ? Number(id) : undefined;

  // Component state
  const [activeStep, setActiveStep] = useState(0);
  const [selectedImages, setSelectedImages] = useState<File[]>([]);
  const [imagePreviewUrls, setImagePreviewUrls] = useState<string[]>([]);
  const [primaryImageIndex, setPrimaryImageIndex] = useState(0);

  // API hooks
  const { data: existingProperty, isLoading: propertyLoading } = useProperty(
    propertyId || 0,
    { includeImages: true, includeFinancials: false }
  );
  
  const createPropertyMutation = useCreateProperty();
  const updatePropertyMutation = useUpdateProperty();

  // Form setup
  const { 
    control, 
    handleSubmit, 
    formState: { errors, isValid },
    watch,
    setValue,
    reset,
    trigger,
  } = useForm<PropertyCreateRequest>({
    resolver: yupResolver(propertySchema),
    defaultValues: {
      name: '',
      description: '',
      address: {
        street: '',
        city: '',
        state: '',
        zipCode: '',
        country: 'USA',
      },
      propertyType: 'apartment',
      totalUnits: 1,
      totalArea: 0,
      lotSize: undefined,
      yearBuilt: new Date().getFullYear(),
      amenities: [],
      ownerId: undefined,
      managerId: undefined,
    },
    mode: 'onChange',
  });

  const watchedValues = watch();

  // Load existing property data for editing
  useEffect(() => {
    if (isEdit && existingProperty) {
      reset({
        name: existingProperty.name,
        description: existingProperty.description || '',
        address: existingProperty.address,
        propertyType: existingProperty.propertyType,
        totalUnits: existingProperty.totalUnits,
        totalArea: existingProperty.totalArea,
        lotSize: existingProperty.lotSize || undefined,
        yearBuilt: existingProperty.yearBuilt,
        amenities: existingProperty.amenities?.map(a => a.id) || [],
        ownerId: existingProperty.owner?.id,
        managerId: existingProperty.manager?.id,
      });
    }
  }, [isEdit, existingProperty, reset]);

  // Handle image selection
  const handleImageSelection = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;

    // Validate file types and sizes
    const validFiles = files.filter(file => {
      const isValidType = file.type.startsWith('image/');
      const isValidSize = file.size <= 10 * 1024 * 1024; // 10MB limit
      return isValidType && isValidSize;
    });

    if (validFiles.length !== files.length) {
      alert('Some files were skipped. Only image files under 10MB are allowed.');
    }

    setSelectedImages(prev => [...prev, ...validFiles]);

    // Generate preview URLs
    validFiles.forEach(file => {
      const reader = new FileReader();
      reader.onload = (e) => {
        setImagePreviewUrls(prev => [...prev, e.target?.result as string]);
      };
      reader.readAsDataURL(file);
    });
  };

  // Remove image
  const removeImage = (index: number) => {
    setSelectedImages(prev => prev.filter((_, i) => i !== index));
    setImagePreviewUrls(prev => prev.filter((_, i) => i !== index));
    
    // Adjust primary image index if needed
    if (primaryImageIndex >= index && primaryImageIndex > 0) {
      setPrimaryImageIndex(primaryImageIndex - 1);
    }
  };

  // Set primary image
  const setPrimaryImage = (index: number) => {
    setPrimaryImageIndex(index);
  };

  // Navigation between steps
  const handleNext = async () => {
    const isStepValid = await trigger();
    if (isStepValid) {
      setActiveStep(prev => prev + 1);
    }
  };

  const handleBack = () => {
    setActiveStep(prev => prev - 1);
  };

  // Form submission
  const onSubmit = async (data: PropertyCreateRequest) => {
    try {
      const formData = {
        ...data,
        images: selectedImages.length > 0 ? selectedImages : undefined,
      };

      if (isEdit && propertyId) {
        await updatePropertyMutation.mutateAsync({
          id: propertyId,
          data: formData as PropertyUpdateRequest,
        });
      } else {
        await createPropertyMutation.mutateAsync(formData);
      }

      navigate('/properties');
    } catch (error) {
      // Error handled by mutations
    }
  };

  const isSubmitting = createPropertyMutation.isPending || updatePropertyMutation.isPending;

  if (isEdit && propertyLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  const renderStepContent = () => {
    switch (activeStep) {
      case 0:
        return (
          <Grid container spacing={3}>
            <Grid item xs={12}>
              <Stack direction="row" alignItems="center" spacing={1} mb={2}>
                <HomeIcon color="primary" />
                <Typography variant="h6">Basic Property Information</Typography>
              </Stack>
            </Grid>

            <Grid item xs={12} md={8}>
              <Controller
                name="name"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Property Name"
                    fullWidth
                    required
                    error={!!errors.name}
                    helperText={errors.name?.message}
                    placeholder="e.g. Sunset Apartment Complex"
                  />
                )}
              />
            </Grid>

            <Grid item xs={12} md={4}>
              <Controller
                name="propertyType"
                control={control}
                render={({ field }) => (
                  <FormControl fullWidth required>
                    <InputLabel>Property Type</InputLabel>
                    <Select {...field} label="Property Type">
                      {PROPERTY_TYPES.map(type => (
                        <MenuItem key={type.value} value={type.value}>
                          {type.label}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                )}
              />
            </Grid>

            <Grid item xs={12}>
              <Controller
                name="description"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Description"
                    multiline
                    rows={4}
                    fullWidth
                    error={!!errors.description}
                    helperText={errors.description?.message || 'Optional property description'}
                    placeholder="Describe the property, its features, and unique selling points..."
                  />
                )}
              />
            </Grid>

            <Grid item xs={12} sm={4}>
              <Controller
                name="totalUnits"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Total Units"
                    type="number"
                    fullWidth
                    required
                    error={!!errors.totalUnits}
                    helperText={errors.totalUnits?.message}
                    onChange={(e) => field.onChange(Number(e.target.value))}
                  />
                )}
              />
            </Grid>

            <Grid item xs={12} sm={4}>
              <Controller
                name="totalArea"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Total Area (sq ft)"
                    type="number"
                    fullWidth
                    required
                    error={!!errors.totalArea}
                    helperText={errors.totalArea?.message}
                    onChange={(e) => field.onChange(Number(e.target.value))}
                  />
                )}
              />
            </Grid>

            <Grid item xs={12} sm={4}>
              <Controller
                name="yearBuilt"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Year Built"
                    type="number"
                    fullWidth
                    required
                    error={!!errors.yearBuilt}
                    helperText={errors.yearBuilt?.message}
                    onChange={(e) => field.onChange(Number(e.target.value))}
                  />
                )}
              />
            </Grid>

            <Grid item xs={12} sm={6}>
              <Controller
                name="lotSize"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Lot Size (sq ft)"
                    type="number"
                    fullWidth
                    error={!!errors.lotSize}
                    helperText={errors.lotSize?.message || 'Optional'}
                    onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : undefined)}
                  />
                )}
              />
            </Grid>
          </Grid>
        );

      case 1:
        return (
          <Grid container spacing={3}>
            <Grid item xs={12}>
              <Stack direction="row" alignItems="center" spacing={1} mb={2}>
                <LocationIcon color="primary" />
                <Typography variant="h6">Location & Address</Typography>
              </Stack>
            </Grid>

            <Grid item xs={12}>
              <Controller
                name="address.street"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Street Address"
                    fullWidth
                    required
                    error={!!errors.address?.street}
                    helperText={errors.address?.street?.message}
                    placeholder="123 Main Street"
                  />
                )}
              />
            </Grid>

            <Grid item xs={12} sm={6}>
              <Controller
                name="address.city"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="City"
                    fullWidth
                    required
                    error={!!errors.address?.city}
                    helperText={errors.address?.city?.message}
                  />
                )}
              />
            </Grid>

            <Grid item xs={12} sm={3}>
              <Controller
                name="address.state"
                control={control}
                render={({ field }) => (
                  <Autocomplete
                    {...field}
                    options={US_STATES}
                    value={field.value || ''}
                    onChange={(_, value) => field.onChange(value || '')}
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        label="State"
                        required
                        error={!!errors.address?.state}
                        helperText={errors.address?.state?.message}
                      />
                    )}
                  />
                )}
              />
            </Grid>

            <Grid item xs={12} sm={3}>
              <Controller
                name="address.zipCode"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="ZIP Code"
                    fullWidth
                    required
                    error={!!errors.address?.zipCode}
                    helperText={errors.address?.zipCode?.message}
                    placeholder="12345"
                  />
                )}
              />
            </Grid>

            <Grid item xs={12} sm={6}>
              <Controller
                name="address.country"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Country"
                    fullWidth
                    required
                    error={!!errors.address?.country}
                    helperText={errors.address?.country?.message}
                    defaultValue="USA"
                  />
                )}
              />
            </Grid>
          </Grid>
        );

      case 2:
        return (
          <Grid container spacing={3}>
            <Grid item xs={12}>
              <Stack direction="row" alignItems="center" spacing={1} mb={2}>
                <PhotoIcon color="primary" />
                <Typography variant="h6">Images & Amenities</Typography>
              </Stack>
            </Grid>

            {/* Image Upload */}
            <Grid item xs={12}>
              <Card variant="outlined">
                <CardContent>
                  <Typography variant="subtitle1" gutterBottom>
                    Property Images
                  </Typography>
                  
                  <input
                    accept="image/*"
                    style={{ display: 'none' }}
                    id="image-upload"
                    multiple
                    type="file"
                    onChange={handleImageSelection}
                  />
                  <label htmlFor="image-upload">
                    <Button
                      variant="outlined"
                      component="span"
                      startIcon={<UploadIcon />}
                      sx={{ mb: 2 }}
                    >
                      Upload Images
                    </Button>
                  </label>

                  {imagePreviewUrls.length > 0 && (
                    <ImageList cols={4} rowHeight={200} gap={8}>
                      {imagePreviewUrls.map((url, index) => (
                        <ImageListItem key={index}>
                          <img
                            src={url}
                            alt={`Property image ${index + 1}`}
                            style={{ objectFit: 'cover' }}
                          />
                          <ImageListItemBar
                            actionIcon={
                              <Stack direction="row" spacing={1}>
                                <IconButton
                                  size="small"
                                  onClick={() => setPrimaryImage(index)}
                                  sx={{ color: 'white' }}
                                >
                                  {primaryImageIndex === index ? <StarIcon /> : <StarBorderIcon />}
                                </IconButton>
                                <IconButton
                                  size="small"
                                  onClick={() => removeImage(index)}
                                  sx={{ color: 'white' }}
                                >
                                  <DeleteIcon />
                                </IconButton>
                              </Stack>
                            }
                          />
                          {primaryImageIndex === index && (
                            <Chip
                              label="Primary"
                              size="small"
                              color="primary"
                              sx={{ position: 'absolute', top: 8, left: 8 }}
                            />
                          )}
                        </ImageListItem>
                      ))}
                    </ImageList>
                  )}
                </CardContent>
              </Card>
            </Grid>

            {/* Amenities */}
            <Grid item xs={12}>
              <Card variant="outlined">
                <CardContent>
                  <Typography variant="subtitle1" gutterBottom>
                    Property Amenities
                  </Typography>
                  
                  <Controller
                    name="amenities"
                    control={control}
                    render={({ field }) => (
                      <Autocomplete
                        {...field}
                        multiple
                        options={SAMPLE_AMENITIES}
                        getOptionLabel={(option) => option.name}
                        value={SAMPLE_AMENITIES.filter(amenity => 
                          field.value?.includes(amenity.id)
                        )}
                        onChange={(_, value) => field.onChange(value.map(v => v.id))}
                        renderInput={(params) => (
                          <TextField
                            {...params}
                            label="Select Amenities"
                            placeholder="Choose property amenities..."
                          />
                        )}
                        renderTags={(value, getTagProps) =>
                          value.map((option, index) => (
                            <Chip
                              {...getTagProps({ index })}
                              key={option.id}
                              label={option.name}
                              size="small"
                            />
                          ))
                        }
                      />
                    )}
                  />
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        );

      case 3:
        return (
          <Grid container spacing={3}>
            <Grid item xs={12}>
              <Stack direction="row" alignItems="center" spacing={1} mb={2}>
                <DescriptionIcon color="primary" />
                <Typography variant="h6">Review Property Information</Typography>
              </Stack>
            </Grid>

            <Grid item xs={12} md={6}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Basic Information
                  </Typography>
                  <Stack spacing={1}>
                    <Typography><strong>Name:</strong> {watchedValues.name}</Typography>
                    <Typography><strong>Type:</strong> {PROPERTY_TYPES.find(t => t.value === watchedValues.propertyType)?.label}</Typography>
                    <Typography><strong>Units:</strong> {watchedValues.totalUnits}</Typography>
                    <Typography><strong>Area:</strong> {watchedValues.totalArea?.toLocaleString()} sq ft</Typography>
                    <Typography><strong>Year Built:</strong> {watchedValues.yearBuilt}</Typography>
                    {watchedValues.lotSize && (
                      <Typography><strong>Lot Size:</strong> {watchedValues.lotSize.toLocaleString()} sq ft</Typography>
                    )}
                  </Stack>
                </CardContent>
              </Card>
            </Grid>

            <Grid item xs={12} md={6}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Location
                  </Typography>
                  <Stack spacing={1}>
                    <Typography><strong>Address:</strong></Typography>
                    <Typography variant="body2">
                      {watchedValues.address?.street}<br />
                      {watchedValues.address?.city}, {watchedValues.address?.state} {watchedValues.address?.zipCode}<br />
                      {watchedValues.address?.country}
                    </Typography>
                  </Stack>
                </CardContent>
              </Card>
            </Grid>

            {watchedValues.description && (
              <Grid item xs={12}>
                <Card>
                  <CardContent>
                    <Typography variant="h6" gutterBottom>
                      Description
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {watchedValues.description}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
            )}

            <Grid item xs={12}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Images & Amenities
                  </Typography>
                  <Stack spacing={2}>
                    <Typography variant="body2">
                      <strong>Images:</strong> {selectedImages.length} image(s) selected
                    </Typography>
                    <Typography variant="body2">
                      <strong>Amenities:</strong> {watchedValues.amenities?.length || 0} amenities selected
                    </Typography>
                  </Stack>
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        );

      default:
        return null;
    }
  };

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Typography variant="h4" component="h1" gutterBottom>
        {isEdit ? `Edit ${existingProperty?.name || 'Property'}` : 'Add New Property'}
      </Typography>

      {/* Stepper */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <Stepper activeStep={activeStep} alternativeLabel>
          {STEP_LABELS.map((label) => (
            <Step key={label}>
              <StepLabel>{label}</StepLabel>
            </Step>
          ))}
        </Stepper>
      </Paper>

      {/* Form Content */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <form onSubmit={handleSubmit(onSubmit)}>
          {renderStepContent()}
        </form>
      </Paper>

      {/* Navigation */}
      <Paper sx={{ p: 2 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Button
            variant="outlined"
            onClick={() => navigate('/properties')}
          >
            Cancel
          </Button>

          <Stack direction="row" spacing={2}>
            <Button
              disabled={activeStep === 0}
              onClick={handleBack}
            >
              Back
            </Button>

            {activeStep < STEP_LABELS.length - 1 ? (
              <Button
                variant="contained"
                onClick={handleNext}
              >
                Next
              </Button>
            ) : (
              <Button
                type="submit"
                variant="contained"
                onClick={handleSubmit(onSubmit)}
                disabled={isSubmitting || !isValid}
              >
                {isSubmitting ? (
                  <>
                    <CircularProgress size={20} sx={{ mr: 1 }} />
                    {isEdit ? 'Updating...' : 'Creating...'}
                  </>
                ) : (
                  isEdit ? 'Update Property' : 'Create Property'
                )}
              </Button>
            )}
          </Stack>
        </Stack>
      </Paper>
    </Box>
  );
};

export default PropertyForm;