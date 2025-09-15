// 🟢 WORKING: Advanced property filter sidebar component

import React, { useState, useCallback, useEffect } from 'react';
import {
  Drawer,
  Box,
  Typography,
  TextField,
  Button,
  Stack,
  Divider,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  Slider,
  FormControlLabel,
  Checkbox,
  Autocomplete,
  IconButton,
  Collapse,
  Badge,
} from '@mui/material';
import {
  Close as CloseIcon,
  FilterList as FilterIcon,
  Clear as ClearIcon,
  Save as SaveIcon,
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
  Search as SearchIcon,
} from '@mui/icons-material';
import { useForm, Controller } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';

import { useSaveSearch, useSavedSearches } from '@/hooks/api/useProperties';
import type { 
  PropertyFilters, 
  PropertyType, 
  PropertyStatus,
  SavedSearch,
} from '@/types';

const filterSchema = yup.object({
  search: yup.string(),
  propertyType: yup.array().of(yup.string()),
  status: yup.array().of(yup.string()),
  minPrice: yup.number().min(0),
  maxPrice: yup.number().min(0),
  minUnits: yup.number().min(0),
  maxUnits: yup.number().min(0),
  minArea: yup.number().min(0),
  maxArea: yup.number().min(0),
  yearBuiltMin: yup.number().min(1800).max(new Date().getFullYear()),
  yearBuiltMax: yup.number().min(1800).max(new Date().getFullYear()),
  city: yup.array().of(yup.string()),
  state: yup.array().of(yup.string()),
  occupancyRateMin: yup.number().min(0).max(100),
  occupancyRateMax: yup.number().min(0).max(100),
  roiMin: yup.number(),
  roiMax: yup.number(),
});

interface PropertyFilterSidebarProps {
  open: boolean;
  onClose: () => void;
  filters: PropertyFilters;
  onFiltersChange: (filters: PropertyFilters) => void;
  onSaveSearch?: (name: string, filters: PropertyFilters) => void;
}

const PROPERTY_TYPES: { value: PropertyType; label: string }[] = [
  { value: 'apartment', label: 'Apartment' },
  { value: 'house', label: 'House' },
  { value: 'condo', label: 'Condo' },
  { value: 'townhouse', label: 'Townhouse' },
  { value: 'duplex', label: 'Duplex' },
  { value: 'commercial', label: 'Commercial' },
  { value: 'office', label: 'Office' },
  { value: 'retail', label: 'Retail' },
  { value: 'warehouse', label: 'Warehouse' },
  { value: 'industrial', label: 'Industrial' },
  { value: 'mixed_use', label: 'Mixed Use' },
  { value: 'land', label: 'Land' },
  { value: 'other', label: 'Other' },
];

const PROPERTY_STATUSES: { value: PropertyStatus; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'maintenance', label: 'Under Maintenance' },
  { value: 'pending_sale', label: 'Pending Sale' },
  { value: 'sold', label: 'Sold' },
  { value: 'under_construction', label: 'Under Construction' },
];

// Sample cities and states - in production, these would come from API
const SAMPLE_CITIES = [
  'New York', 'Los Angeles', 'Chicago', 'Houston', 'Phoenix',
  'Philadelphia', 'San Antonio', 'San Diego', 'Dallas', 'San Jose'
];

const SAMPLE_STATES = [
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA',
  'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
  'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
  'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
  'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY'
];

const PropertyFilterSidebar: React.FC<PropertyFilterSidebarProps> = ({
  open,
  onClose,
  filters,
  onFiltersChange,
  onSaveSearch,
}) => {
  // Component state
  const [expandedSections, setExpandedSections] = useState({
    basic: true,
    location: false,
    financial: false,
    specifications: false,
    performance: false,
  });
  const [saveSearchDialogOpen, setSaveSearchDialogOpen] = useState(false);
  const [searchName, setSearchName] = useState('');

  // API hooks
  const { data: savedSearches } = useSavedSearches();
  const saveSearchMutation = useSaveSearch();

  // Form setup
  const { control, handleSubmit, reset, watch, setValue } = useForm<PropertyFilters>({
    resolver: yupResolver(filterSchema),
    defaultValues: filters,
  });

  const watchedFilters = watch();

  // Update form when filters prop changes
  useEffect(() => {
    reset(filters);
  }, [filters, reset]);

  // Toggle section expansion
  const toggleSection = useCallback((section: keyof typeof expandedSections) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section],
    }));
  }, []);

  // Apply filters
  const onSubmit = useCallback((data: PropertyFilters) => {
    // Remove empty values
    const cleanedFilters = Object.entries(data).reduce((acc, [key, value]) => {
      if (value !== undefined && value !== null && value !== '' && 
          (!Array.isArray(value) || value.length > 0)) {
        acc[key as keyof PropertyFilters] = value;
      }
      return acc;
    }, {} as PropertyFilters);
    
    onFiltersChange(cleanedFilters);
  }, [onFiltersChange]);

  // Clear all filters
  const handleClearFilters = useCallback(() => {
    reset({});
    onFiltersChange({});
  }, [reset, onFiltersChange]);

  // Save search
  const handleSaveSearch = useCallback(async () => {
    if (!searchName.trim()) return;
    
    try {
      await saveSearchMutation.mutateAsync({
        name: searchName,
        filters: watchedFilters,
      });
      setSaveSearchDialogOpen(false);
      setSearchName('');
    } catch (error) {
      // Error handled by mutation
    }
  }, [searchName, watchedFilters, saveSearchMutation]);

  // Apply saved search
  const handleApplySavedSearch = useCallback((savedSearch: SavedSearch) => {
    reset(savedSearch.filters);
    onFiltersChange(savedSearch.filters);
  }, [reset, onFiltersChange]);

  // Count active filters
  const activeFiltersCount = useMemo(() => {
    return Object.values(watchedFilters).filter(value => 
      value !== undefined && value !== null && value !== '' && 
      (!Array.isArray(value) || value.length > 0)
    ).length;
  }, [watchedFilters]);

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      sx={{
        '& .MuiDrawer-paper': {
          width: 400,
          p: 0,
        },
      }}
    >
      <Box sx={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
        {/* Header */}
        <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider' }}>
          <Stack direction="row" alignItems="center" justifyContent="space-between">
            <Stack direction="row" alignItems="center" spacing={1}>
              <FilterIcon />
              <Typography variant="h6">
                Filters
              </Typography>
              {activeFiltersCount > 0 && (
                <Badge badgeContent={activeFiltersCount} color="primary">
                  <Box />
                </Badge>
              )}
            </Stack>
            <IconButton onClick={onClose} size="small">
              <CloseIcon />
            </IconButton>
          </Stack>
        </Box>

        {/* Saved Searches */}
        {savedSearches && savedSearches.length > 0 && (
          <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider' }}>
            <Typography variant="subtitle2" gutterBottom>
              Saved Searches
            </Typography>
            <Stack direction="row" spacing={1} flexWrap="wrap" gap={1}>
              {savedSearches.map((savedSearch) => (
                <Chip
                  key={savedSearch.id}
                  label={savedSearch.name}
                  size="small"
                  onClick={() => handleApplySavedSearch(savedSearch)}
                  color="primary"
                  variant="outlined"
                />
              ))}
            </Stack>
          </Box>
        )}

        {/* Filter Form */}
        <Box sx={{ flex: 1, overflow: 'auto', p: 2 }}>
          <form onSubmit={handleSubmit(onSubmit)}>
            <Stack spacing={3}>
              {/* Basic Search */}
              <Box>
                <Stack 
                  direction="row" 
                  alignItems="center" 
                  onClick={() => toggleSection('basic')}
                  sx={{ cursor: 'pointer', mb: 2 }}
                >
                  <Typography variant="subtitle1" sx={{ flex: 1 }}>
                    Basic Search
                  </Typography>
                  {expandedSections.basic ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                </Stack>
                
                <Collapse in={expandedSections.basic}>
                  <Stack spacing={2}>
                    <Controller
                      name="search"
                      control={control}
                      render={({ field }) => (
                        <TextField
                          {...field}
                          label="Search properties"
                          placeholder="Name, address, description..."
                          fullWidth
                          InputProps={{
                            startAdornment: <SearchIcon sx={{ mr: 1, color: 'text.secondary' }} />,
                          }}
                        />
                      )}
                    />

                    <Controller
                      name="propertyType"
                      control={control}
                      render={({ field }) => (
                        <Autocomplete
                          {...field}
                          multiple
                          options={PROPERTY_TYPES}
                          getOptionLabel={(option) => option.label}
                          value={PROPERTY_TYPES.filter(type => 
                            field.value?.includes(type.value)
                          )}
                          onChange={(_, value) => field.onChange(value.map(v => v.value))}
                          renderInput={(params) => (
                            <TextField {...params} label="Property Types" />
                          )}
                          renderTags={(value, getTagProps) =>
                            value.map((option, index) => (
                              <Chip
                                {...getTagProps({ index })}
                                key={option.value}
                                label={option.label}
                                size="small"
                              />
                            ))
                          }
                        />
                      )}
                    />

                    <Controller
                      name="status"
                      control={control}
                      render={({ field }) => (
                        <Autocomplete
                          {...field}
                          multiple
                          options={PROPERTY_STATUSES}
                          getOptionLabel={(option) => option.label}
                          value={PROPERTY_STATUSES.filter(status => 
                            field.value?.includes(status.value)
                          )}
                          onChange={(_, value) => field.onChange(value.map(v => v.value))}
                          renderInput={(params) => (
                            <TextField {...params} label="Status" />
                          )}
                          renderTags={(value, getTagProps) =>
                            value.map((option, index) => (
                              <Chip
                                {...getTagProps({ index })}
                                key={option.value}
                                label={option.label}
                                size="small"
                              />
                            ))
                          }
                        />
                      )}
                    />
                  </Stack>
                </Collapse>
              </Box>

              <Divider />

              {/* Location */}
              <Box>
                <Stack 
                  direction="row" 
                  alignItems="center" 
                  onClick={() => toggleSection('location')}
                  sx={{ cursor: 'pointer', mb: 2 }}
                >
                  <Typography variant="subtitle1" sx={{ flex: 1 }}>
                    Location
                  </Typography>
                  {expandedSections.location ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                </Stack>
                
                <Collapse in={expandedSections.location}>
                  <Stack spacing={2}>
                    <Controller
                      name="city"
                      control={control}
                      render={({ field }) => (
                        <Autocomplete
                          {...field}
                          multiple
                          freeSolo
                          options={SAMPLE_CITIES}
                          value={field.value || []}
                          onChange={(_, value) => field.onChange(value)}
                          renderInput={(params) => (
                            <TextField {...params} label="Cities" />
                          )}
                          renderTags={(value, getTagProps) =>
                            value.map((option, index) => (
                              <Chip
                                {...getTagProps({ index })}
                                key={option}
                                label={option}
                                size="small"
                              />
                            ))
                          }
                        />
                      )}
                    />

                    <Controller
                      name="state"
                      control={control}
                      render={({ field }) => (
                        <Autocomplete
                          {...field}
                          multiple
                          options={SAMPLE_STATES}
                          value={field.value || []}
                          onChange={(_, value) => field.onChange(value)}
                          renderInput={(params) => (
                            <TextField {...params} label="States" />
                          )}
                          renderTags={(value, getTagProps) =>
                            value.map((option, index) => (
                              <Chip
                                {...getTagProps({ index })}
                                key={option}
                                label={option}
                                size="small"
                              />
                            ))
                          }
                        />
                      )}
                    />
                  </Stack>
                </Collapse>
              </Box>

              <Divider />

              {/* Financial */}
              <Box>
                <Stack 
                  direction="row" 
                  alignItems="center" 
                  onClick={() => toggleSection('financial')}
                  sx={{ cursor: 'pointer', mb: 2 }}
                >
                  <Typography variant="subtitle1" sx={{ flex: 1 }}>
                    Financial
                  </Typography>
                  {expandedSections.financial ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                </Stack>
                
                <Collapse in={expandedSections.financial}>
                  <Stack spacing={2}>
                    <Typography variant="body2" color="text.secondary">
                      Monthly Revenue Range
                    </Typography>
                    <Stack direction="row" spacing={2}>
                      <Controller
                        name="minPrice"
                        control={control}
                        render={({ field }) => (
                          <TextField
                            {...field}
                            label="Min"
                            type="number"
                            InputProps={{ startAdornment: '$' }}
                            size="small"
                          />
                        )}
                      />
                      <Controller
                        name="maxPrice"
                        control={control}
                        render={({ field }) => (
                          <TextField
                            {...field}
                            label="Max"
                            type="number"
                            InputProps={{ startAdornment: '$' }}
                            size="small"
                          />
                        )}
                      />
                    </Stack>
                  </Stack>
                </Collapse>
              </Box>

              <Divider />

              {/* Specifications */}
              <Box>
                <Stack 
                  direction="row" 
                  alignItems="center" 
                  onClick={() => toggleSection('specifications')}
                  sx={{ cursor: 'pointer', mb: 2 }}
                >
                  <Typography variant="subtitle1" sx={{ flex: 1 }}>
                    Specifications
                  </Typography>
                  {expandedSections.specifications ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                </Stack>
                
                <Collapse in={expandedSections.specifications}>
                  <Stack spacing={3}>
                    {/* Units Range */}
                    <Box>
                      <Typography variant="body2" color="text.secondary" gutterBottom>
                        Number of Units
                      </Typography>
                      <Stack direction="row" spacing={2}>
                        <Controller
                          name="minUnits"
                          control={control}
                          render={({ field }) => (
                            <TextField
                              {...field}
                              label="Min Units"
                              type="number"
                              size="small"
                              sx={{ flex: 1 }}
                            />
                          )}
                        />
                        <Controller
                          name="maxUnits"
                          control={control}
                          render={({ field }) => (
                            <TextField
                              {...field}
                              label="Max Units"
                              type="number"
                              size="small"
                              sx={{ flex: 1 }}
                            />
                          )}
                        />
                      </Stack>
                    </Box>

                    {/* Area Range */}
                    <Box>
                      <Typography variant="body2" color="text.secondary" gutterBottom>
                        Total Area (sq ft)
                      </Typography>
                      <Stack direction="row" spacing={2}>
                        <Controller
                          name="minArea"
                          control={control}
                          render={({ field }) => (
                            <TextField
                              {...field}
                              label="Min Area"
                              type="number"
                              size="small"
                              sx={{ flex: 1 }}
                            />
                          )}
                        />
                        <Controller
                          name="maxArea"
                          control={control}
                          render={({ field }) => (
                            <TextField
                              {...field}
                              label="Max Area"
                              type="number"
                              size="small"
                              sx={{ flex: 1 }}
                            />
                          )}
                        />
                      </Stack>
                    </Box>

                    {/* Year Built Range */}
                    <Box>
                      <Typography variant="body2" color="text.secondary" gutterBottom>
                        Year Built
                      </Typography>
                      <Stack direction="row" spacing={2}>
                        <Controller
                          name="yearBuiltMin"
                          control={control}
                          render={({ field }) => (
                            <TextField
                              {...field}
                              label="From Year"
                              type="number"
                              size="small"
                              sx={{ flex: 1 }}
                            />
                          )}
                        />
                        <Controller
                          name="yearBuiltMax"
                          control={control}
                          render={({ field }) => (
                            <TextField
                              {...field}
                              label="To Year"
                              type="number"
                              size="small"
                              sx={{ flex: 1 }}
                            />
                          )}
                        />
                      </Stack>
                    </Box>
                  </Stack>
                </Collapse>
              </Box>

              <Divider />

              {/* Performance */}
              <Box>
                <Stack 
                  direction="row" 
                  alignItems="center" 
                  onClick={() => toggleSection('performance')}
                  sx={{ cursor: 'pointer', mb: 2 }}
                >
                  <Typography variant="subtitle1" sx={{ flex: 1 }}>
                    Performance
                  </Typography>
                  {expandedSections.performance ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                </Stack>
                
                <Collapse in={expandedSections.performance}>
                  <Stack spacing={3}>
                    {/* Occupancy Rate */}
                    <Box>
                      <Typography variant="body2" color="text.secondary" gutterBottom>
                        Occupancy Rate (%)
                      </Typography>
                      <Controller
                        name="occupancyRateMin"
                        control={control}
                        render={({ field: minField }) => (
                          <Controller
                            name="occupancyRateMax"
                            control={control}
                            render={({ field: maxField }) => (
                              <Slider
                                value={[minField.value || 0, maxField.value || 100]}
                                onChange={(_, value) => {
                                  const [min, max] = value as number[];
                                  minField.onChange(min);
                                  maxField.onChange(max);
                                }}
                                valueLabelDisplay="auto"
                                min={0}
                                max={100}
                                step={5}
                                marks={[
                                  { value: 0, label: '0%' },
                                  { value: 50, label: '50%' },
                                  { value: 100, label: '100%' },
                                ]}
                              />
                            )}
                          />
                        )}
                      />
                    </Box>

                    {/* ROI Range */}
                    <Box>
                      <Typography variant="body2" color="text.secondary" gutterBottom>
                        ROI (%)
                      </Typography>
                      <Stack direction="row" spacing={2}>
                        <Controller
                          name="roiMin"
                          control={control}
                          render={({ field }) => (
                            <TextField
                              {...field}
                              label="Min ROI"
                              type="number"
                              size="small"
                              sx={{ flex: 1 }}
                              InputProps={{ endAdornment: '%' }}
                            />
                          )}
                        />
                        <Controller
                          name="roiMax"
                          control={control}
                          render={({ field }) => (
                            <TextField
                              {...field}
                              label="Max ROI"
                              type="number"
                              size="small"
                              sx={{ flex: 1 }}
                              InputProps={{ endAdornment: '%' }}
                            />
                          )}
                        />
                      </Stack>
                    </Box>
                  </Stack>
                </Collapse>
              </Box>
            </Stack>
          </form>
        </Box>

        {/* Footer Actions */}
        <Box sx={{ p: 2, borderTop: 1, borderColor: 'divider' }}>
          <Stack spacing={2}>
            <Stack direction="row" spacing={2}>
              <Button
                variant="contained"
                fullWidth
                onClick={handleSubmit(onSubmit)}
                startIcon={<FilterIcon />}
              >
                Apply Filters
              </Button>
              <Button
                variant="outlined"
                onClick={handleClearFilters}
                startIcon={<ClearIcon />}
              >
                Clear
              </Button>
            </Stack>
            
            {onSaveSearch && (
              <Button
                variant="text"
                fullWidth
                onClick={() => setSaveSearchDialogOpen(true)}
                startIcon={<SaveIcon />}
                disabled={activeFiltersCount === 0}
              >
                Save Search
              </Button>
            )}
          </Stack>
        </Box>
      </Box>
    </Drawer>
  );
};

export default PropertyFilterSidebar;