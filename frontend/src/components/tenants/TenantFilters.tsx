// 🟢 WORKING: Advanced tenant filters component with multiple filter options
import React from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  TextField,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Button,
  Stack,
  Autocomplete
} from '@mui/material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { ExpandMore, Clear, FilterList } from '@mui/icons-material';
import { TenantFilter } from '../../types/tenant';

interface Property {
  id: number;
  name: string;
  address: string;
}

export interface TenantFiltersProps {
  filters: TenantFilter;
  onFiltersChange: (filters: TenantFilter) => void;
  onClearFilters: () => void;
  properties: Property[];
  loading?: boolean;
}

const TenantFilters: React.FC<TenantFiltersProps> = ({
  filters,
  onFiltersChange,
  onClearFilters,
  properties,
  loading = false
}) => {
  const hasActiveFilters = () => {
    return !!(
      filters.leaseStatus?.length ||
      filters.paymentStatus?.length ||
      filters.propertyIds?.length ||
      filters.moveInDateFrom ||
      filters.moveInDateTo ||
      filters.riskLevel?.length
    );
  };

  const getActiveFiltersCount = () => {
    let count = 0;
    if (filters.leaseStatus?.length) count++;
    if (filters.paymentStatus?.length) count++;
    if (filters.propertyIds?.length) count++;
    if (filters.moveInDateFrom || filters.moveInDateTo) count++;
    if (filters.riskLevel?.length) count++;
    return count;
  };

  const handleLeaseStatusChange = (statuses: string[]) => {
    onFiltersChange({
      ...filters,
      leaseStatus: statuses as ('active' | 'expired' | 'pending')[]
    });
  };

  const handlePaymentStatusChange = (statuses: string[]) => {
    onFiltersChange({
      ...filters,
      paymentStatus: statuses as ('current' | 'overdue')[]
    });
  };

  const handlePropertyChange = (properties: Property[]) => {
    onFiltersChange({
      ...filters,
      propertyIds: properties.map(p => p.id)
    });
  };

  const handleRiskLevelChange = (levels: string[]) => {
    onFiltersChange({
      ...filters,
      riskLevel: levels as ('low' | 'medium' | 'high')[]
    });
  };

  const handleMoveInDateFromChange = (date: Date | null) => {
    onFiltersChange({
      ...filters,
      moveInDateFrom: date?.toISOString().split('T')[0]
    });
  };

  const handleMoveInDateToChange = (date: Date | null) => {
    onFiltersChange({
      ...filters,
      moveInDateTo: date?.toISOString().split('T')[0]
    });
  };

  const selectedProperties = properties.filter(p => 
    filters.propertyIds?.includes(p.id)
  );

  return (
    <Card>
      <CardContent sx={{ pb: 1 }}>
        <Box display="flex" alignItems="center" justifyContent="space-between" mb={2}>
          <Box display="flex" alignItems="center">
            <FilterList sx={{ mr: 1, color: 'text.secondary' }} />
            <Typography variant="h6">
              Filters
            </Typography>
            {hasActiveFilters() && (
              <Chip
                label={getActiveFiltersCount()}
                size="small"
                color="primary"
                sx={{ ml: 1 }}
              />
            )}
          </Box>
          {hasActiveFilters() && (
            <Button
              startIcon={<Clear />}
              size="small"
              onClick={onClearFilters}
              variant="outlined"
            >
              Clear All
            </Button>
          )}
        </Box>

        <Stack spacing={2}>
          {/* Lease Status Filter */}
          <Accordion defaultExpanded>
            <AccordionSummary expandIcon={<ExpandMore />}>
              <Typography variant="subtitle2">Lease Status</Typography>
              {filters.leaseStatus?.length && (
                <Chip 
                  label={filters.leaseStatus.length} 
                  size="small" 
                  color="primary" 
                  sx={{ ml: 1 }}
                />
              )}
            </AccordionSummary>
            <AccordionDetails>
              <FormControl fullWidth size="small">
                <Autocomplete
                  multiple
                  options={['active', 'expired', 'pending']}
                  value={filters.leaseStatus || []}
                  onChange={(_, value) => handleLeaseStatusChange(value)}
                  renderTags={(value, getTagProps) =>
                    value.map((option, index) => (
                      <Chip
                        key={option}
                        label={option.charAt(0).toUpperCase() + option.slice(1)}
                        size="small"
                        {...getTagProps({ index })}
                      />
                    ))
                  }
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      placeholder="Select lease status..."
                      variant="outlined"
                    />
                  )}
                  getOptionLabel={(option) => 
                    option.charAt(0).toUpperCase() + option.slice(1)
                  }
                  disabled={loading}
                />
              </FormControl>
            </AccordionDetails>
          </Accordion>

          {/* Payment Status Filter */}
          <Accordion>
            <AccordionSummary expandIcon={<ExpandMore />}>
              <Typography variant="subtitle2">Payment Status</Typography>
              {filters.paymentStatus?.length && (
                <Chip 
                  label={filters.paymentStatus.length} 
                  size="small" 
                  color="primary" 
                  sx={{ ml: 1 }}
                />
              )}
            </AccordionSummary>
            <AccordionDetails>
              <FormControl fullWidth size="small">
                <Autocomplete
                  multiple
                  options={['current', 'overdue']}
                  value={filters.paymentStatus || []}
                  onChange={(_, value) => handlePaymentStatusChange(value)}
                  renderTags={(value, getTagProps) =>
                    value.map((option, index) => (
                      <Chip
                        key={option}
                        label={option.charAt(0).toUpperCase() + option.slice(1)}
                        size="small"
                        {...getTagProps({ index })}
                      />
                    ))
                  }
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      placeholder="Select payment status..."
                      variant="outlined"
                    />
                  )}
                  getOptionLabel={(option) => 
                    option.charAt(0).toUpperCase() + option.slice(1)
                  }
                  disabled={loading}
                />
              </FormControl>
            </AccordionDetails>
          </Accordion>

          {/* Property Filter */}
          <Accordion>
            <AccordionSummary expandIcon={<ExpandMore />}>
              <Typography variant="subtitle2">Properties</Typography>
              {filters.propertyIds?.length && (
                <Chip 
                  label={filters.propertyIds.length} 
                  size="small" 
                  color="primary" 
                  sx={{ ml: 1 }}
                />
              )}
            </AccordionSummary>
            <AccordionDetails>
              <FormControl fullWidth size="small">
                <Autocomplete
                  multiple
                  options={properties}
                  value={selectedProperties}
                  onChange={(_, value) => handlePropertyChange(value)}
                  getOptionLabel={(option) => option.name}
                  renderTags={(value, getTagProps) =>
                    value.map((option, index) => (
                      <Chip
                        key={option.id}
                        label={option.name}
                        size="small"
                        {...getTagProps({ index })}
                      />
                    ))
                  }
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      placeholder="Select properties..."
                      variant="outlined"
                    />
                  )}
                  renderOption={(props, option) => (
                    <Box component="li" {...props}>
                      <Box>
                        <Typography variant="body2">{option.name}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          {option.address}
                        </Typography>
                      </Box>
                    </Box>
                  )}
                  disabled={loading}
                />
              </FormControl>
            </AccordionDetails>
          </Accordion>

          {/* Move-in Date Range */}
          <Accordion>
            <AccordionSummary expandIcon={<ExpandMore />}>
              <Typography variant="subtitle2">Move-in Date</Typography>
              {(filters.moveInDateFrom || filters.moveInDateTo) && (
                <Chip 
                  label="Set" 
                  size="small" 
                  color="primary" 
                  sx={{ ml: 1 }}
                />
              )}
            </AccordionSummary>
            <AccordionDetails>
              <Stack spacing={2}>
                <DatePicker
                  label="From"
                  value={filters.moveInDateFrom ? new Date(filters.moveInDateFrom) : null}
                  onChange={handleMoveInDateFromChange}
                  slotProps={{
                    textField: {
                      size: 'small',
                      fullWidth: true
                    }
                  }}
                  disabled={loading}
                />
                <DatePicker
                  label="To"
                  value={filters.moveInDateTo ? new Date(filters.moveInDateTo) : null}
                  onChange={handleMoveInDateToChange}
                  slotProps={{
                    textField: {
                      size: 'small',
                      fullWidth: true
                    }
                  }}
                  disabled={loading}
                />
              </Stack>
            </AccordionDetails>
          </Accordion>

          {/* Risk Level Filter */}
          <Accordion>
            <AccordionSummary expandIcon={<ExpandMore />}>
              <Typography variant="subtitle2">Risk Level</Typography>
              {filters.riskLevel?.length && (
                <Chip 
                  label={filters.riskLevel.length} 
                  size="small" 
                  color="primary" 
                  sx={{ ml: 1 }}
                />
              )}
            </AccordionSummary>
            <AccordionDetails>
              <FormControl fullWidth size="small">
                <Autocomplete
                  multiple
                  options={['low', 'medium', 'high']}
                  value={filters.riskLevel || []}
                  onChange={(_, value) => handleRiskLevelChange(value)}
                  renderTags={(value, getTagProps) =>
                    value.map((option, index) => (
                      <Chip
                        key={option}
                        label={option.charAt(0).toUpperCase() + option.slice(1)}
                        size="small"
                        color={
                          option === 'low' ? 'success' : 
                          option === 'medium' ? 'warning' : 'error'
                        }
                        {...getTagProps({ index })}
                      />
                    ))
                  }
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      placeholder="Select risk levels..."
                      variant="outlined"
                    />
                  )}
                  getOptionLabel={(option) => 
                    option.charAt(0).toUpperCase() + option.slice(1)
                  }
                  disabled={loading}
                />
              </FormControl>
            </AccordionDetails>
          </Accordion>
        </Stack>
      </CardContent>
    </Card>
  );
};

export default TenantFilters;