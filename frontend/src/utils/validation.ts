// 🟢 WORKING: Validation utilities and Yup schemas

import * as yup from 'yup';

/**
 * Common validation patterns
 */
export const ValidationPatterns = {
  email: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
  phone: /^\+?[\d\s\-\(\)]+$/,
  zipCode: /^\d{5}(-\d{4})?$/,
  strongPassword: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/,
  url: /^https?:\/\/.+/,
  alphanumeric: /^[a-zA-Z0-9]+$/,
  numeric: /^\d+$/,
} as const;

/**
 * Password strength checker
 */
export const checkPasswordStrength = (password: string): {
  score: number;
  feedback: string[];
  isStrong: boolean;
} => {
  const feedback: string[] = [];
  let score = 0;

  if (password.length >= 8) {
    score += 1;
  } else {
    feedback.push('Password should be at least 8 characters long');
  }

  if (/[a-z]/.test(password)) {
    score += 1;
  } else {
    feedback.push('Password should contain at least one lowercase letter');
  }

  if (/[A-Z]/.test(password)) {
    score += 1;
  } else {
    feedback.push('Password should contain at least one uppercase letter');
  }

  if (/\d/.test(password)) {
    score += 1;
  } else {
    feedback.push('Password should contain at least one number');
  }

  if (/[@$!%*?&]/.test(password)) {
    score += 1;
  } else {
    feedback.push('Password should contain at least one special character (@$!%*?&)');
  }

  const isStrong = score >= 4;

  return {
    score,
    feedback,
    isStrong,
  };
};

/**
 * Common Yup schemas
 */

// Email validation
export const emailSchema = yup
  .string()
  .email('Please enter a valid email address')
  .required('Email is required');

// Password validation
export const passwordSchema = yup
  .string()
  .min(8, 'Password must be at least 8 characters long')
  .matches(
    ValidationPatterns.strongPassword,
    'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'
  )
  .required('Password is required');

// Phone number validation
export const phoneSchema = yup
  .string()
  .matches(ValidationPatterns.phone, 'Please enter a valid phone number')
  .nullable();

// Required string validation
export const requiredStringSchema = yup
  .string()
  .trim()
  .required('This field is required');

// Optional string validation
export const optionalStringSchema = yup.string().trim().nullable();

// Number validation
export const requiredNumberSchema = yup
  .number()
  .typeError('Please enter a valid number')
  .required('This field is required');

// Positive number validation
export const positiveNumberSchema = yup
  .number()
  .typeError('Please enter a valid number')
  .positive('Number must be positive')
  .required('This field is required');

// Currency validation
export const currencySchema = yup
  .number()
  .typeError('Please enter a valid amount')
  .min(0, 'Amount cannot be negative')
  .required('Amount is required');

// Date validation
export const dateSchema = yup
  .date()
  .typeError('Please enter a valid date')
  .required('Date is required');

// Future date validation
export const futureDateSchema = yup
  .date()
  .typeError('Please enter a valid date')
  .min(new Date(), 'Date must be in the future')
  .required('Date is required');

// URL validation
export const urlSchema = yup
  .string()
  .matches(ValidationPatterns.url, 'Please enter a valid URL')
  .nullable();

/**
 * Authentication form schemas
 */

// Login form schema
export const loginSchema = yup.object({
  email: emailSchema,
  password: yup.string().required('Password is required'),
});

// Registration form schema
export const registerSchema = yup.object({
  firstName: requiredStringSchema.max(50, 'First name cannot exceed 50 characters'),
  lastName: requiredStringSchema.max(50, 'Last name cannot exceed 50 characters'),
  email: emailSchema,
  password: passwordSchema,
  confirmPassword: yup
    .string()
    .oneOf([yup.ref('password')], 'Passwords must match')
    .required('Please confirm your password'),
  phone: phoneSchema,
  agreeToTerms: yup
    .boolean()
    .oneOf([true], 'You must agree to the terms and conditions'),
});

// Forgot password schema
export const forgotPasswordSchema = yup.object({
  email: emailSchema,
});

// Reset password schema
export const resetPasswordSchema = yup.object({
  password: passwordSchema,
  confirmPassword: yup
    .string()
    .oneOf([yup.ref('password')], 'Passwords must match')
    .required('Please confirm your password'),
});

// Change password schema
export const changePasswordSchema = yup.object({
  currentPassword: yup.string().required('Current password is required'),
  newPassword: passwordSchema,
  confirmPassword: yup
    .string()
    .oneOf([yup.ref('newPassword')], 'Passwords must match')
    .required('Please confirm your password'),
});

/**
 * Property management schemas
 */

// Property form schema
export const propertySchema = yup.object({
  name: requiredStringSchema.max(200, 'Property name cannot exceed 200 characters'),
  address: yup.object({
    street: requiredStringSchema.max(200, 'Street address cannot exceed 200 characters'),
    street2: optionalStringSchema.max(200, 'Address line 2 cannot exceed 200 characters'),
    city: requiredStringSchema.max(100, 'City cannot exceed 100 characters'),
    state: requiredStringSchema.max(50, 'State cannot exceed 50 characters'),
    zipCode: yup
      .string()
      .matches(ValidationPatterns.zipCode, 'Please enter a valid ZIP code')
      .required('ZIP code is required'),
    country: requiredStringSchema.max(50, 'Country cannot exceed 50 characters'),
  }),
  propertyType: requiredStringSchema,
  description: optionalStringSchema.max(1000, 'Description cannot exceed 1000 characters'),
  totalUnits: positiveNumberSchema.integer('Total units must be a whole number'),
  totalSquareFootage: positiveNumberSchema.nullable(),
  yearBuilt: yup
    .number()
    .typeError('Please enter a valid year')
    .min(1800, 'Year built cannot be before 1800')
    .max(new Date().getFullYear(), 'Year built cannot be in the future')
    .nullable(),
  parking: yup.object({
    totalSpaces: yup.number().min(0, 'Parking spaces cannot be negative').nullable(),
    coveredSpaces: yup.number().min(0, 'Covered spaces cannot be negative').nullable(),
    assignedSpaces: yup.number().min(0, 'Assigned spaces cannot be negative').nullable(),
  }),
});

// Unit form schema
export const unitSchema = yup.object({
  unitNumber: requiredStringSchema.max(20, 'Unit number cannot exceed 20 characters'),
  bedrooms: yup
    .number()
    .typeError('Please enter a valid number')
    .min(0, 'Bedrooms cannot be negative')
    .required('Bedrooms is required'),
  bathrooms: yup
    .number()
    .typeError('Please enter a valid number')
    .min(0, 'Bathrooms cannot be negative')
    .required('Bathrooms is required'),
  squareFootage: positiveNumberSchema.nullable(),
  rent: currencySchema,
  deposit: currencySchema,
  description: optionalStringSchema.max(500, 'Description cannot exceed 500 characters'),
});

// Tenant form schema
export const tenantSchema = yup.object({
  firstName: requiredStringSchema.max(50, 'First name cannot exceed 50 characters'),
  lastName: requiredStringSchema.max(50, 'Last name cannot exceed 50 characters'),
  email: emailSchema,
  phone: phoneSchema,
  dateOfBirth: yup
    .date()
    .typeError('Please enter a valid date')
    .max(new Date(), 'Date of birth cannot be in the future')
    .nullable(),
  emergencyContact: yup.object({
    name: optionalStringSchema.max(100, 'Emergency contact name cannot exceed 100 characters'),
    relationship: optionalStringSchema.max(50, 'Relationship cannot exceed 50 characters'),
    phone: phoneSchema,
  }),
});

// Lease form schema
export const leaseSchema = yup.object({
  tenantId: requiredNumberSchema,
  unitId: requiredNumberSchema,
  startDate: dateSchema,
  endDate: yup
    .date()
    .typeError('Please enter a valid date')
    .min(yup.ref('startDate'), 'End date must be after start date')
    .required('End date is required'),
  rentAmount: currencySchema,
  depositAmount: currencySchema,
  leaseTerms: optionalStringSchema.max(2000, 'Lease terms cannot exceed 2000 characters'),
});

/**
 * Maintenance form schema
 */
export const maintenanceRequestSchema = yup.object({
  title: requiredStringSchema.max(200, 'Title cannot exceed 200 characters'),
  description: requiredStringSchema.max(1000, 'Description cannot exceed 1000 characters'),
  priority: yup.string().oneOf(['low', 'medium', 'high', 'urgent']).required('Priority is required'),
  category: requiredStringSchema,
  unitId: requiredNumberSchema.nullable(),
  preferredDate: futureDateSchema.nullable(),
});

/**
 * User profile schema
 */
export const userProfileSchema = yup.object({
  firstName: requiredStringSchema.max(50, 'First name cannot exceed 50 characters'),
  lastName: requiredStringSchema.max(50, 'Last name cannot exceed 50 characters'),
  email: emailSchema,
  phone: phoneSchema,
  avatar: urlSchema,
});

/**
 * Utility functions for form validation
 */

export const getValidationErrorMessage = (error: unknown): string => {
  if (error instanceof yup.ValidationError) {
    return error.message;
  }
  
  if (error instanceof Error) {
    return error.message;
  }
  
  if (typeof error === 'string') {
    return error;
  }
  
  return 'Validation error occurred';
};

export const validateField = async (
  schema: yup.Schema<any>,
  value: any
): Promise<{ isValid: boolean; error?: string }> => {
  try {
    await schema.validate(value);
    return { isValid: true };
  } catch (error) {
    return {
      isValid: false,
      error: getValidationErrorMessage(error),
    };
  }
};

export const validateForm = async <T>(
  schema: yup.Schema<T>,
  data: T
): Promise<{ isValid: boolean; errors?: Record<string, string> }> => {
  try {
    await schema.validate(data, { abortEarly: false });
    return { isValid: true };
  } catch (error) {
    if (error instanceof yup.ValidationError) {
      const errors: Record<string, string> = {};
      
      error.inner.forEach((err) => {
        if (err.path) {
          errors[err.path] = err.message;
        }
      });
      
      return { isValid: false, errors };
    }
    
    return { isValid: false, errors: { _form: getValidationErrorMessage(error) } };
  }
};