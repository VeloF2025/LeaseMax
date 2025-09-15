// 🟢 WORKING: Comprehensive validation schemas for lease management

import * as yup from 'yup';
import { isValid, parse, isBefore, isAfter, addMonths } from 'date-fns';

// Base validation helpers
const phoneRegex = /^[\+]?[1-9][\d]{0,15}$/;
const ssnRegex = /^(?!666|000|9\d{2})\d{3}-?(?!00)\d{2}-?(?!0{4})\d{4}$/;
const emailRegex = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;

// Custom validation methods
yup.addMethod(yup.string, 'phone', function(message = 'Invalid phone number') {
  return this.matches(phoneRegex, message);
});

yup.addMethod(yup.string, 'ssn', function(message = 'Invalid Social Security Number') {
  return this.matches(ssnRegex, message);
});

// Lease Application Validation Schemas
export const applicantInfoSchema = yup.object({
  firstName: yup
    .string()
    .required('First name is required')
    .min(2, 'First name must be at least 2 characters')
    .max(50, 'First name cannot exceed 50 characters'),
    
  lastName: yup
    .string()
    .required('Last name is required')
    .min(2, 'Last name must be at least 2 characters')
    .max(50, 'Last name cannot exceed 50 characters'),
    
  email: yup
    .string()
    .required('Email is required')
    .matches(emailRegex, 'Invalid email address')
    .max(100, 'Email cannot exceed 100 characters'),
    
  phone: yup
    .string()
    .required('Phone number is required')
    .phone(),
    
  dateOfBirth: yup
    .date()
    .required('Date of birth is required')
    .max(new Date(), 'Date of birth cannot be in the future')
    .test('age', 'Applicant must be at least 18 years old', function(value) {
      if (!value) return false;
      const today = new Date();
      const age = today.getFullYear() - value.getFullYear();
      return age >= 18;
    }),
    
  socialSecurityNumber: yup
    .string()
    .required('Social Security Number is required')
    .ssn(),
    
  employmentStatus: yup
    .string()
    .required('Employment status is required')
    .oneOf(['employed', 'self-employed', 'unemployed', 'student', 'retired'], 'Invalid employment status'),
    
  employer: yup
    .string()
    .when('employmentStatus', {
      is: 'employed',
      then: (schema) => schema.required('Employer is required for employed applicants'),
      otherwise: (schema) => schema.optional()
    })
    .max(100, 'Employer name cannot exceed 100 characters'),
    
  monthlyIncome: yup
    .number()
    .required('Monthly income is required')
    .positive('Monthly income must be positive')
    .min(1, 'Monthly income must be at least $1'),
    
  emergencyContactName: yup
    .string()
    .required('Emergency contact name is required')
    .min(2, 'Emergency contact name must be at least 2 characters')
    .max(100, 'Emergency contact name cannot exceed 100 characters'),
    
  emergencyContactPhone: yup
    .string()
    .required('Emergency contact phone is required')
    .phone(),
    
  previousAddress: yup
    .string()
    .required('Previous address is required')
    .min(10, 'Previous address must be at least 10 characters')
    .max(200, 'Previous address cannot exceed 200 characters')
});

export const leaseApplicationSchema = yup.object({
  // Property Selection
  propertyId: yup
    .number()
    .required('Property selection is required')
    .positive('Invalid property selection'),
    
  unitId: yup
    .number()
    .required('Unit selection is required')
    .positive('Invalid unit selection'),
    
  // Applicant Info
  applicantInfo: applicantInfoSchema,
  
  // Lease Terms
  requestedStartDate: yup
    .date()
    .required('Requested start date is required')
    .min(new Date(), 'Start date cannot be in the past'),
    
  termLength: yup
    .number()
    .required('Lease term length is required')
    .oneOf([6, 12, 18, 24, 36], 'Term length must be 6, 12, 18, 24, or 36 months'),
    
  securityDeposit: yup
    .number()
    .required('Security deposit is required')
    .min(0, 'Security deposit cannot be negative'),
    
  petDeposit: yup
    .number()
    .min(0, 'Pet deposit cannot be negative')
    .when('hasPets', {
      is: true,
      then: (schema) => schema.required('Pet deposit is required when pets are indicated'),
      otherwise: (schema) => schema.default(0)
    }),
    
  hasPets: yup.boolean().default(false),
  
  petInfo: yup
    .object({
      type: yup.string(),
      breed: yup.string(),
      age: yup.number().positive(),
      weight: yup.number().positive(),
      description: yup.string().max(500, 'Pet description cannot exceed 500 characters')
    })
    .when('hasPets', {
      is: true,
      then: (schema) => schema.required('Pet information is required when pets are indicated'),
      otherwise: (schema) => schema.optional()
    }),
    
  specialRequests: yup
    .string()
    .max(1000, 'Special requests cannot exceed 1000 characters')
});

// Lease Creation/Update Schemas
export const leaseTermsSchema = yup.object({
  duration: yup
    .number()
    .required('Lease duration is required')
    .positive('Duration must be positive')
    .integer('Duration must be a whole number of months')
    .min(1, 'Minimum lease duration is 1 month')
    .max(60, 'Maximum lease duration is 60 months'),
    
  renewalOption: yup.boolean().default(false),
  
  petPolicy: yup.object({
    allowed: yup.boolean().default(false),
    deposit: yup
      .number()
      .min(0, 'Pet deposit cannot be negative')
      .when('allowed', {
        is: true,
        then: (schema) => schema.required('Pet deposit is required when pets are allowed'),
        otherwise: (schema) => schema.default(0)
      }),
    monthlyFee: yup
      .number()
      .min(0, 'Pet fee cannot be negative')
      .default(0),
    restrictions: yup
      .string()
      .max(500, 'Pet restrictions cannot exceed 500 characters')
  }),
  
  lateFeePortion: yup
    .number()
    .required('Late fee portion is required')
    .min(0, 'Late fee portion cannot be negative')
    .max(100, 'Late fee portion cannot exceed 100%'),
    
  lateFeeAmount: yup
    .number()
    .required('Late fee amount is required')
    .min(0, 'Late fee amount cannot be negative'),
    
  earlyTerminationFee: yup
    .number()
    .min(0, 'Early termination fee cannot be negative')
    .optional(),
    
  specialTerms: yup
    .string()
    .max(2000, 'Special terms cannot exceed 2000 characters')
    .optional()
});

export const leaseCreateSchema = yup.object({
  unitId: yup
    .number()
    .required('Unit is required')
    .positive('Invalid unit selection'),
    
  tenantId: yup
    .number()
    .required('Tenant is required')
    .positive('Invalid tenant selection'),
    
  startDate: yup
    .date()
    .required('Start date is required')
    .test('not-past', 'Start date cannot be in the past', function(value) {
      if (!value) return false;
      return !isBefore(value, new Date());
    }),
    
  endDate: yup
    .date()
    .required('End date is required')
    .test('after-start', 'End date must be after start date', function(value) {
      const { startDate } = this.parent;
      if (!startDate || !value) return false;
      return isAfter(value, startDate);
    }),
    
  rent: yup
    .number()
    .required('Monthly rent is required')
    .positive('Rent must be positive')
    .min(1, 'Minimum rent is $1'),
    
  deposit: yup
    .number()
    .required('Security deposit is required')
    .min(0, 'Deposit cannot be negative')
    .test('reasonable-deposit', 'Security deposit seems unusually high', function(value) {
      const { rent } = this.parent;
      if (!rent || !value) return true;
      return value <= rent * 3; // Warning if deposit > 3x rent
    }),
    
  terms: leaseTermsSchema,
  
  status: yup
    .string()
    .oneOf(['draft', 'pending', 'active', 'expired', 'terminated', 'renewed'], 'Invalid lease status')
    .default('draft')
});

// Lease Renewal Schemas
export const renewalOfferSchema = yup.object({
  newRent: yup
    .number()
    .required('New rent amount is required')
    .positive('New rent must be positive')
    .min(1, 'Minimum rent is $1'),
    
  rentIncrease: yup
    .number()
    .required('Rent increase is required'),
    
  rentIncreasePercentage: yup
    .number()
    .test('reasonable-increase', 'Rent increase exceeds 15% - please confirm', function(value) {
      return !value || value <= 15;
    }),
    
  newTermLength: yup
    .number()
    .required('New term length is required')
    .oneOf([6, 12, 18, 24, 36], 'Term length must be 6, 12, 18, 24, or 36 months'),
    
  responseDeadline: yup
    .date()
    .required('Response deadline is required')
    .min(new Date(), 'Deadline must be in the future')
    .test('reasonable-deadline', 'Deadline should allow at least 7 days for response', function(value) {
      if (!value) return false;
      const sevenDaysFromNow = addMonths(new Date(), 0.25);
      return isAfter(value, sevenDaysFromNow);
    }),
    
  offerNotes: yup
    .string()
    .max(1000, 'Offer notes cannot exceed 1000 characters'),
    
  terms: yup
    .object()
    .optional() // Additional terms can be empty
});

// Payment and Financial Schemas
export const paymentRecordSchema = yup.object({
  amount: yup
    .number()
    .required('Payment amount is required')
    .positive('Payment amount must be positive'),
    
  type: yup
    .string()
    .required('Payment type is required')
    .oneOf(['rent', 'deposit', 'late_fee', 'pet_fee', 'other'], 'Invalid payment type'),
    
  paidDate: yup
    .date()
    .required('Payment date is required')
    .max(new Date(), 'Payment date cannot be in the future'),
    
  method: yup
    .string()
    .oneOf(['cash', 'check', 'bank_transfer', 'credit_card', 'online_payment', 'money_order'], 'Invalid payment method'),
    
  reference: yup
    .string()
    .max(100, 'Reference cannot exceed 100 characters'),
    
  notes: yup
    .string()
    .max(500, 'Payment notes cannot exceed 500 characters')
});

// Template and Document Schemas
export const leaseTemplateSchema = yup.object({
  name: yup
    .string()
    .required('Template name is required')
    .min(3, 'Template name must be at least 3 characters')
    .max(100, 'Template name cannot exceed 100 characters'),
    
  description: yup
    .string()
    .max(500, 'Description cannot exceed 500 characters'),
    
  propertyType: yup
    .string()
    .required('Property type is required')
    .oneOf(['residential', 'commercial', 'mixed_use'], 'Invalid property type'),
    
  jurisdiction: yup
    .string()
    .required('Jurisdiction is required')
    .min(2, 'Jurisdiction must be at least 2 characters')
    .max(100, 'Jurisdiction cannot exceed 100 characters'),
    
  clauses: yup
    .array()
    .of(yup.object({
      title: yup
        .string()
        .required('Clause title is required')
        .max(200, 'Clause title cannot exceed 200 characters'),
        
      content: yup
        .string()
        .required('Clause content is required')
        .max(5000, 'Clause content cannot exceed 5000 characters'),
        
      category: yup
        .string()
        .required('Clause category is required')
        .oneOf([
          'basic_terms', 'rent_payment', 'security_deposit', 'maintenance',
          'utilities', 'pets', 'occupancy', 'termination', 'legal'
        ], 'Invalid clause category'),
        
      isRequired: yup.boolean().default(false),
      isCustomizable: yup.boolean().default(true),
      order: yup.number().min(0, 'Order must be non-negative').integer(),
      variables: yup.array().of(yup.string())
    }))
    .min(1, 'Template must have at least one clause'),
    
  variables: yup
    .array()
    .of(yup.object({
      name: yup
        .string()
        .required('Variable name is required')
        .matches(/^[a-z_][a-z0-9_]*$/, 'Variable name must contain only lowercase letters, numbers, and underscores'),
        
      type: yup
        .string()
        .required('Variable type is required')
        .oneOf(['text', 'number', 'date', 'boolean', 'select', 'multiselect'], 'Invalid variable type'),
        
      label: yup
        .string()
        .required('Variable label is required')
        .max(100, 'Variable label cannot exceed 100 characters'),
        
      description: yup
        .string()
        .max(300, 'Variable description cannot exceed 300 characters'),
        
      defaultValue: yup.string(),
      
      options: yup
        .array()
        .of(yup.string())
        .when('type', {
          is: (val: string) => val === 'select' || val === 'multiselect',
          then: (schema) => schema.min(1, 'Select variables must have at least one option'),
          otherwise: (schema) => schema.optional()
        }),
        
      isRequired: yup.boolean().default(false)
    }))
});

// Move-in/Move-out Inspection Schema
export const inspectionSchema = yup.object({
  inspectionType: yup
    .string()
    .required('Inspection type is required')
    .oneOf(['move_in', 'move_out'], 'Invalid inspection type'),
    
  inspectionDate: yup
    .date()
    .required('Inspection date is required')
    .max(new Date(), 'Inspection date cannot be in the future'),
    
  inspectorName: yup
    .string()
    .required('Inspector name is required')
    .min(2, 'Inspector name must be at least 2 characters')
    .max(100, 'Inspector name cannot exceed 100 characters'),
    
  tenantPresent: yup.boolean().default(false),
  
  tenantName: yup
    .string()
    .when('tenantPresent', {
      is: true,
      then: (schema) => schema.required('Tenant name is required when tenant is present'),
      otherwise: (schema) => schema.optional()
    })
    .max(100, 'Tenant name cannot exceed 100 characters'),
    
  roomConditions: yup
    .array()
    .of(yup.object({
      room: yup.string().required('Room name is required'),
      items: yup
        .array()
        .of(yup.object({
          item: yup.string().required('Item name is required'),
          condition: yup
            .string()
            .required('Condition is required')
            .oneOf(['excellent', 'good', 'fair', 'poor', 'damaged'], 'Invalid condition'),
          notes: yup.string().max(500, 'Notes cannot exceed 500 characters'),
          requiresAttention: yup.boolean().default(false)
        }))
        .min(1, 'Room must have at least one item')
    }))
    .min(1, 'Inspection must include at least one room'),
    
  damages: yup
    .array()
    .of(yup.object({
      location: yup
        .string()
        .required('Damage location is required')
        .max(100, 'Location cannot exceed 100 characters'),
        
      description: yup
        .string()
        .required('Damage description is required')
        .max(1000, 'Description cannot exceed 1000 characters'),
        
      severity: yup
        .string()
        .required('Severity is required')
        .oneOf(['minor', 'moderate', 'major'], 'Invalid severity level'),
        
      estimatedCost: yup
        .number()
        .min(0, 'Estimated cost cannot be negative')
        .max(50000, 'Estimated cost seems unreasonably high'),
        
      tenantResponsible: yup.boolean().default(false)
    })),
    
  generalNotes: yup
    .string()
    .max(2000, 'General notes cannot exceed 2000 characters'),
    
  recommendations: yup
    .string()
    .max(1000, 'Recommendations cannot exceed 1000 characters')
});

// Export validation helpers
export const validateLeaseApplication = (data: any) => leaseApplicationSchema.validate(data);
export const validateLeaseCreation = (data: any) => leaseCreateSchema.validate(data);
export const validateRenewalOffer = (data: any) => renewalOfferSchema.validate(data);
export const validatePaymentRecord = (data: any) => paymentRecordSchema.validate(data);
export const validateTemplate = (data: any) => leaseTemplateSchema.validate(data);
export const validateInspection = (data: any) => inspectionSchema.validate(data);