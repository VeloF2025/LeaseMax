/**
 * AmenitiesSelector Component
 * Multi-select component for property and unit amenities with categories
 */

import React, { useState, useCallback, useMemo } from 'react';
import {
  Box,
  Typography,
  Chip,
  Stack,
  TextField,
  Autocomplete,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  IconButton,
  Collapse,
  Divider,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Checkbox,
  FormControlLabel,
  Grid,
  Paper,
  InputAdornment,
  Tooltip,
} from '@mui/material';
import {
  Add as AddIcon,
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
  Search as SearchIcon,
  Clear as ClearIcon,
  Category as CategoryIcon,
  Home as HomeIcon,
  Pool as PoolIcon,
  FitnessCenter as FitnessIcon,
  LocalParking as ParkingIcon,
  Pets as PetIcon,
  Security as SecurityIcon,
  Wifi as WifiIcon,
  Kitchen as KitchenIcon,
} from '@mui/icons-material';
import { Amenity } from '../../types/models';
import { AmenityCategory, PropertyAmenitySelection } from '../../types/property.types';
import { usePropertyAmenities } from '../../hooks/useProperties';

// 🟢 WORKING: Amenities selector component props
interface AmenitiesSelectorProps {
  selectedAmenityIds: string[];
  onSelectionChange: (amenityIds: string[]) => void;
  customAmenities?: string[];
  onCustomAmenitiesChange?: (customAmenities: string[]) => void;
  label?: string;
  placeholder?: string;
  error?: string;
  disabled?: boolean;
  maxSelections?: number;
  showCategories?: boolean;
  allowCustom?: boolean;
  compact?: boolean;
  className?: string;
}

// 🟢 WORKING: Category icons mapping
const categoryIcons: Record<string, React.ComponentType> = {
  'Building': HomeIcon,
  'Recreation': PoolIcon,
  'Fitness': FitnessIcon,
  'Parking': ParkingIcon,
  'Pet': PetIcon,
  'Security': SecurityIcon,
  'Technology': WifiIcon,
  'Kitchen': KitchenIcon,
};

// 🟢 WORKING: Get category icon
const getCategoryIcon = (category: string): React.ComponentType => {
  return categoryIcons[category] || CategoryIcon;
};

// 🟢 WORKING: Custom amenity dialog
const CustomAmenityDialog: React.FC<{
  open: boolean;
  onClose: () => void;
  onAdd: (amenity: string) => void;
}> = ({ open, onClose, onAdd }) => {
  const [amenityName, setAmenityName] = useState('');
  
  const handleAdd = () => {
    if (amenityName.trim()) {
      onAdd(amenityName.trim());
      setAmenityName('');
      onClose();
    }
  };
  
  const handleKeyPress = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter') {
      handleAdd();
    }
  };
  
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Add Custom Amenity</DialogTitle>
      <DialogContent>
        <TextField
          autoFocus
          fullWidth
          label="Amenity Name"
          value={amenityName}
          onChange={(e) => setAmenityName(e.target.value)}
          onKeyPress={handleKeyPress}
          placeholder="Enter custom amenity name"
          sx={{ mt: 1 }}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button onClick={handleAdd} variant="contained" disabled={!amenityName.trim()}>
          Add Amenity
        </Button>
      </DialogActions>
    </Dialog>
  );
};

// 🟢 WORKING: Main amenities selector component
export const AmenitiesSelector: React.FC<AmenitiesSelectorProps> = ({
  selectedAmenityIds,
  onSelectionChange,
  customAmenities = [],
  onCustomAmenitiesChange,
  label = "Amenities",
  placeholder = "Search and select amenities...",
  error,
  disabled = false,
  maxSelections,
  showCategories = true,
  allowCustom = true,
  compact = false,
  className,
}) => {
  const { data: amenities = [], isLoading } = usePropertyAmenities();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({});
  const [customDialogOpen, setCustomDialogOpen] = useState(false);
  
  // 🟢 WORKING: Group amenities by category
  const amenitiesByCategory = useMemo(() => {
    const grouped: Record<string, Amenity[]> = {};
    amenities.forEach(amenity => {
      if (!grouped[amenity.category]) {
        grouped[amenity.category] = [];
      }
      grouped[amenity.category].push(amenity);
    });
    return grouped;
  }, [amenities]);
  
  // 🟢 WORKING: Get available categories
  const categories = useMemo(() => {
    return Object.keys(amenitiesByCategory).sort();
  }, [amenitiesByCategory]);
  
  // 🟢 WORKING: Filter amenities based on search and category
  const filteredAmenities = useMemo(() => {
    let filtered = amenities;
    
    if (searchTerm) {
      filtered = filtered.filter(amenity =>
        amenity.name.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }
    
    if (selectedCategory) {
      filtered = filtered.filter(amenity => amenity.category === selectedCategory);
    }
    
    return filtered;
  }, [amenities, searchTerm, selectedCategory]);
  
  // 🟢 WORKING: Get selected amenities
  const selectedAmenities = useMemo(() => {
    return amenities.filter(amenity => selectedAmenityIds.includes(amenity.id));
  }, [amenities, selectedAmenityIds]);
  
  // 🟢 WORKING: Handle amenity selection
  const handleAmenityToggle = useCallback((amenityId: string) => {
    if (disabled) return;
    
    const isSelected = selectedAmenityIds.includes(amenityId);
    let newSelection: string[];
    
    if (isSelected) {
      newSelection = selectedAmenityIds.filter(id => id !== amenityId);
    } else {
      if (maxSelections && selectedAmenityIds.length >= maxSelections) {
        return; // Don't allow more selections
      }
      newSelection = [...selectedAmenityIds, amenityId];
    }
    
    onSelectionChange(newSelection);
  }, [selectedAmenityIds, onSelectionChange, disabled, maxSelections]);
  
  // 🟢 WORKING: Handle custom amenity addition
  const handleCustomAmenityAdd = useCallback((amenityName: string) => {
    if (!onCustomAmenitiesChange || customAmenities.includes(amenityName)) return;
    
    onCustomAmenitiesChange([...customAmenities, amenityName]);
  }, [customAmenities, onCustomAmenitiesChange]);
  
  // 🟢 WORKING: Handle custom amenity removal
  const handleCustomAmenityRemove = useCallback((amenityName: string) => {
    if (!onCustomAmenitiesChange) return;
    
    onCustomAmenitiesChange(customAmenities.filter(name => name !== amenityName));
  }, [customAmenities, onCustomAmenitiesChange]);
  
  // 🟢 WORKING: Toggle category expansion
  const toggleCategory = useCallback((category: string) => {
    setExpandedCategories(prev => ({
      ...prev,
      [category]: !prev[category],
    }));
  }, []);
  
  // 🟢 WORKING: Clear all selections
  const handleClearAll = useCallback(() => {
    onSelectionChange([]);
    if (onCustomAmenitiesChange) {
      onCustomAmenitiesChange([]);
    }
  }, [onSelectionChange, onCustomAmenitiesChange]);
  
  const totalSelections = selectedAmenityIds.length + customAmenities.length;
  const isMaxReached = maxSelections ? totalSelections >= maxSelections : false;
  
  if (compact) {
    return (
      <Box className={className}>
        <Autocomplete
          multiple
          options={filteredAmenities}
          getOptionLabel={(option) => option.name}
          value={selectedAmenities}
          onChange={(_, value) => onSelectionChange(value.map(v => v.id))}
          loading={isLoading}
          disabled={disabled}
          renderInput={(params) => (
            <TextField
              {...params}
              label={label}
              placeholder={placeholder}
              error={!!error}
              helperText={error}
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
      </Box>
    );
  }
  
  return (
    <Box className={className}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
          {label}
          {maxSelections && (
            <Typography component="span" variant="body2" color="text.secondary" sx={{ ml: 1 }}>
              ({totalSelections}/{maxSelections})
            </Typography>
          )}
        </Typography>
        {totalSelections > 0 && (
          <Button size="small" onClick={handleClearAll} startIcon={<ClearIcon />}>
            Clear All
          </Button>
        )}
      </Box>
      
      {/* Search and Filter Controls */}
      <Box sx={{ mb: 2 }}>
        <Stack direction="row" spacing={2}>
          <TextField
            fullWidth
            size="small"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search amenities..."
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon />
                </InputAdornment>
              ),
              endAdornment: searchTerm && (
                <InputAdornment position="end">
                  <IconButton size="small" onClick={() => setSearchTerm('')}>
                    <ClearIcon />
                  </IconButton>
                </InputAdornment>
              ),
            }}
            disabled={disabled}
          />
          {showCategories && (
            <FormControl size="small" sx={{ minWidth: 150 }}>
              <InputLabel>Category</InputLabel>
              <Select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                label="Category"
                disabled={disabled}
              >
                <MenuItem value="">All Categories</MenuItem>
                {categories.map((category) => (
                  <MenuItem key={category} value={category}>
                    {category}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          )}
        </Stack>
      </Box>
      
      {/* Selected Amenities */}
      {(selectedAmenities.length > 0 || customAmenities.length > 0) && (
        <Box sx={{ mb: 2 }}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            Selected Amenities
          </Typography>
          <Stack direction="row" spacing={1} flexWrap="wrap" gap={1}>
            {selectedAmenities.map((amenity) => (
              <Chip
                key={amenity.id}
                label={amenity.name}
                onDelete={disabled ? undefined : () => handleAmenityToggle(amenity.id)}
                color="primary"
                variant="filled"
              />
            ))}
            {customAmenities.map((amenity) => (
              <Chip
                key={amenity}
                label={amenity}
                onDelete={disabled ? undefined : () => handleCustomAmenityRemove(amenity)}
                color="secondary"
                variant="filled"
              />
            ))}
          </Stack>
        </Box>
      )}
      
      {/* Amenities by Category */}
      {showCategories ? (
        <Box sx={{ maxHeight: 400, overflow: 'auto' }}>
          {categories.map((category) => {
            const categoryAmenities = amenitiesByCategory[category].filter(amenity =>
              !searchTerm || amenity.name.toLowerCase().includes(searchTerm.toLowerCase())
            );
            
            if (categoryAmenities.length === 0) return null;
            
            const CategoryIcon = getCategoryIcon(category);
            const isExpanded = expandedCategories[category] ?? true;
            
            return (
              <Box key={category} sx={{ mb: 2 }}>
                <Paper
                  sx={{
                    p: 1,
                    cursor: 'pointer',
                    '&:hover': { bgcolor: 'action.hover' },
                  }}
                  onClick={() => toggleCategory(category)}
                >
                  <Stack direction="row" alignItems="center" spacing={1}>
                    <CategoryIcon />
                    <Typography variant="subtitle2" sx={{ flex: 1 }}>
                      {category}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {categoryAmenities.filter(a => selectedAmenityIds.includes(a.id)).length}/
                      {categoryAmenities.length}
                    </Typography>
                    {isExpanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                  </Stack>
                </Paper>
                
                <Collapse in={isExpanded}>
                  <Grid container spacing={1} sx={{ mt: 0.5, pl: 2 }}>
                    {categoryAmenities.map((amenity) => (
                      <Grid item xs={12} sm={6} md={4} key={amenity.id}>
                        <FormControlLabel
                          control={
                            <Checkbox
                              checked={selectedAmenityIds.includes(amenity.id)}
                              onChange={() => handleAmenityToggle(amenity.id)}
                              disabled={disabled || (isMaxReached && !selectedAmenityIds.includes(amenity.id))}
                            />
                          }
                          label={amenity.name}
                          sx={{
                            width: '100%',
                            ml: 0,
                            '& .MuiFormControlLabel-label': {
                              fontSize: '0.875rem',
                            },
                          }}
                        />
                      </Grid>
                    ))}
                  </Grid>
                </Collapse>
              </Box>
            );
          })}
        </Box>
      ) : (
        /* Simple Grid Layout */
        <Grid container spacing={1} sx={{ maxHeight: 400, overflow: 'auto' }}>
          {filteredAmenities.map((amenity) => (
            <Grid item xs={12} sm={6} md={4} key={amenity.id}>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={selectedAmenityIds.includes(amenity.id)}
                    onChange={() => handleAmenityToggle(amenity.id)}
                    disabled={disabled || (isMaxReached && !selectedAmenityIds.includes(amenity.id))}
                  />
                }
                label={amenity.name}
                sx={{
                  width: '100%',
                  ml: 0,
                  '& .MuiFormControlLabel-label': {
                    fontSize: '0.875rem',
                  },
                }}
              />
            </Grid>
          ))}
        </Grid>
      )}
      
      {/* Add Custom Amenity */}
      {allowCustom && onCustomAmenitiesChange && (
        <Box sx={{ mt: 2 }}>
          <Divider sx={{ mb: 2 }} />
          <Button
            startIcon={<AddIcon />}
            onClick={() => setCustomDialogOpen(true)}
            variant="outlined"
            fullWidth
            disabled={disabled || isMaxReached}
          >
            Add Custom Amenity
          </Button>
        </Box>
      )}
      
      {/* Max selections warning */}
      {isMaxReached && (
        <Typography variant="caption" color="warning.main" sx={{ mt: 1, display: 'block' }}>
          Maximum {maxSelections} amenities can be selected
        </Typography>
      )}
      
      {/* Error message */}
      {error && (
        <Typography variant="caption" color="error" sx={{ mt: 1, display: 'block' }}>
          {error}
        </Typography>
      )}
      
      {/* Custom Amenity Dialog */}
      <CustomAmenityDialog
        open={customDialogOpen}
        onClose={() => setCustomDialogOpen(false)}
        onAdd={handleCustomAmenityAdd}
      />
    </Box>
  );
};