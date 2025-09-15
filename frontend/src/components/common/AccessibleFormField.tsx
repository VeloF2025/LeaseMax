/**
 * Accessible Form Field Component
 * Enhanced form fields with comprehensive accessibility features
 */

import React from 'react';
import {
  TextField,
  FormControl,
  FormLabel,
  FormHelperText,
  InputLabel,
  Select,
  Autocomplete,
  Box,
  Typography,
  Chip,
  MenuItem,
  type TextFieldProps,
  type FormControlProps,
  type SelectProps,
  type AutocompleteProps,
} from '@mui/material';
import { VisuallyHidden } from './VisuallyHidden';

// Base field props for accessibility
interface BaseFieldProps {
  label: string;
  helpText?: string;
  errorText?: string;
  required?: boolean;
  fieldId?: string;
  ariaDescribedBy?: string;
  showRequiredIndicator?: boolean;
}

// Enhanced TextField with accessibility features
export interface AccessibleTextFieldProps extends Omit<TextFieldProps, 'id'>, BaseFieldProps {
  characterCount?: boolean;
  maxLength?: number;
}

export const AccessibleTextField: React.FC<AccessibleTextFieldProps> = ({
  label,
  helpText,
  errorText,
  required = false,
  fieldId = `field-${Math.random().toString(36).substr(2, 9)}`,
  ariaDescribedBy,
  showRequiredIndicator = true,
  characterCount = false,
  maxLength,
  value,
  ...props
}) => {
  const helpTextId = `${fieldId}-help`;
  const errorTextId = `${fieldId}-error`;
  const charCountId = `${fieldId}-char-count`;
  
  const describedBy = [
    helpText ? helpTextId : null,
    errorText ? errorTextId : null,
    characterCount && maxLength ? charCountId : null,
    ariaDescribedBy,
  ].filter(Boolean).join(' ');

  const currentLength = typeof value === 'string' ? value.length : 0;
  
  return (
    <Box>
      <TextField
        {...props}
        id={fieldId}
        label={
          <Box component="span">
            {label}
            {required && showRequiredIndicator && (
              <Box
                component="span"
                sx={{ color: 'error.main', ml: 0.5 }}
                aria-hidden="true"
              >
                *
              </Box>
            )}
          </Box>
        }
        value={value}
        required={required}
        error={!!errorText}
        aria-describedby={describedBy || undefined}
        aria-invalid={!!errorText}
        inputProps={{
          ...props.inputProps,
          maxLength,
          'aria-required': required,
          'aria-invalid': !!errorText,
        }}
      />
      
      {/* Help text */}
      {helpText && (
        <FormHelperText id={helpTextId} sx={{ mt: 0.5 }}>
          {helpText}
        </FormHelperText>
      )}
      
      {/* Error text */}
      {errorText && (
        <FormHelperText id={errorTextId} error sx={{ mt: 0.5 }}>
          <Box component="span" role="alert" aria-live="polite">
            {errorText}
          </Box>
        </FormHelperText>
      )}
      
      {/* Character count */}
      {characterCount && maxLength && (
        <FormHelperText 
          id={charCountId} 
          sx={{ 
            mt: 0.5, 
            textAlign: 'right',
            color: currentLength > maxLength * 0.9 ? 'warning.main' : 'text.secondary'
          }}
        >
          {currentLength}/{maxLength}
          <VisuallyHidden>
            {maxLength - currentLength} characters remaining
          </VisuallyHidden>
        </FormHelperText>
      )}
    </Box>
  );
};

// Enhanced Select with accessibility features
export interface AccessibleSelectProps extends Omit<SelectProps, 'id'>, BaseFieldProps {
  options: Array<{ value: string | number; label: string; disabled?: boolean }>;
}

export const AccessibleSelect: React.FC<AccessibleSelectProps> = ({
  label,
  helpText,
  errorText,
  required = false,
  fieldId = `select-${Math.random().toString(36).substr(2, 9)}`,
  ariaDescribedBy,
  showRequiredIndicator = true,
  options,
  ...props
}) => {
  const helpTextId = `${fieldId}-help`;
  const errorTextId = `${fieldId}-error`;
  
  const describedBy = [
    helpText ? helpTextId : null,
    errorText ? errorTextId : null,
    ariaDescribedBy,
  ].filter(Boolean).join(' ');

  return (
    <Box>
      <FormControl fullWidth error={!!errorText}>
        <InputLabel id={`${fieldId}-label`} required={required}>
          {label}
          {required && showRequiredIndicator && (
            <Box
              component="span"
              sx={{ color: 'error.main', ml: 0.5 }}
              aria-hidden="true"
            >
              *
            </Box>
          )}
        </InputLabel>
        <Select
          {...props}
          id={fieldId}
          labelId={`${fieldId}-label`}
          label={label}
          required={required}
          aria-describedby={describedBy || undefined}
          aria-invalid={!!errorText}
          inputProps={{
            'aria-required': required,
            'aria-invalid': !!errorText,
          }}
        >
          {options.map((option) => (
            <MenuItem
              key={option.value}
              value={option.value}
              disabled={option.disabled}
              aria-label={option.label}
            >
              {option.label}
            </MenuItem>
          ))}
        </Select>
        
        {/* Help text */}
        {helpText && (
          <FormHelperText id={helpTextId}>
            {helpText}
          </FormHelperText>
        )}
        
        {/* Error text */}
        {errorText && (
          <FormHelperText id={errorTextId} error>
            <Box component="span" role="alert" aria-live="polite">
              {errorText}
            </Box>
          </FormHelperText>
        )}
      </FormControl>
    </Box>
  );
};

// Enhanced Autocomplete with accessibility features
export interface AccessibleAutocompleteProps<T> extends Omit<AutocompleteProps<T, boolean, boolean, boolean>, 'id'>, BaseFieldProps {
  fieldId?: string;
  announceSelection?: boolean;
}

export const AccessibleAutocomplete = <T extends any>({
  label,
  helpText,
  errorText,
  required = false,
  fieldId = `autocomplete-${Math.random().toString(36).substr(2, 9)}`,
  ariaDescribedBy,
  showRequiredIndicator = true,
  announceSelection = true,
  renderInput,
  onChange,
  ...props
}: AccessibleAutocompleteProps<T>) => {
  const helpTextId = `${fieldId}-help`;
  const errorTextId = `${fieldId}-error`;
  
  const describedBy = [
    helpText ? helpTextId : null,
    errorText ? errorTextId : null,
    ariaDescribedBy,
  ].filter(Boolean).join(' ');

  const handleChange = React.useCallback((event: any, value: T | T[] | null, reason: string) => {
    if (announceSelection && value) {
      // Announce selection to screen readers
      const announcement = Array.isArray(value) 
        ? `${value.length} items selected`
        : `Selected: ${typeof value === 'object' && value !== null ? JSON.stringify(value) : value}`;
      
      const announcer = document.createElement('div');
      announcer.setAttribute('aria-live', 'polite');
      announcer.setAttribute('aria-atomic', 'true');
      announcer.style.position = 'absolute';
      announcer.style.left = '-10000px';
      announcer.textContent = announcement;
      document.body.appendChild(announcer);
      
      setTimeout(() => document.body.removeChild(announcer), 1000);
    }
    
    onChange?.(event, value, reason);
  }, [announceSelection, onChange]);

  return (
    <Box>
      <Autocomplete
        {...props}
        id={fieldId}
        onChange={handleChange}
        renderInput={(params) => (
          <TextField
            {...params}
            label={
              <Box component="span">
                {label}
                {required && showRequiredIndicator && (
                  <Box
                    component="span"
                    sx={{ color: 'error.main', ml: 0.5 }}
                    aria-hidden="true"
                  >
                    *
                  </Box>
                )}
              </Box>
            }
            required={required}
            error={!!errorText}
            aria-describedby={describedBy || undefined}
            aria-invalid={!!errorText}
            inputProps={{
              ...params.inputProps,
              'aria-required': required,
              'aria-invalid': !!errorText,
            }}
          />
        )}
        renderTags={(value, getTagProps) =>
          value.map((option, index) => (
            <Chip
              {...getTagProps({ index })}
              key={index}
              label={typeof option === 'object' && option !== null 
                ? (option as any).label || JSON.stringify(option)
                : String(option)
              }
              size="small"
              onDelete={() => {
                // Announce tag removal
                if (announceSelection) {
                  const announcer = document.createElement('div');
                  announcer.setAttribute('aria-live', 'polite');
                  announcer.style.position = 'absolute';
                  announcer.style.left = '-10000px';
                  announcer.textContent = `Removed: ${option}`;
                  document.body.appendChild(announcer);
                  setTimeout(() => document.body.removeChild(announcer), 1000);
                }
                getTagProps({ index }).onDelete?.();
              }}
            />
          ))
        }
      />
      
      {/* Help text */}
      {helpText && (
        <FormHelperText id={helpTextId} sx={{ mt: 0.5 }}>
          {helpText}
        </FormHelperText>
      )}
      
      {/* Error text */}
      {errorText && (
        <FormHelperText id={errorTextId} error sx={{ mt: 0.5 }}>
          <Box component="span" role="alert" aria-live="polite">
            {errorText}
          </Box>
        </FormHelperText>
      )}
    </Box>
  );
};

export default {
  TextField: AccessibleTextField,
  Select: AccessibleSelect,
  Autocomplete: AccessibleAutocomplete,
};