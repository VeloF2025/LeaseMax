import { describe, it, expect } from 'vitest';
import {
  ValidationPatterns,
  checkPasswordStrength,
  emailSchema,
  passwordSchema,
  phoneSchema,
  loginSchema,
  registerSchema,
  propertySchema,
  maintenanceRequestSchema,
  getValidationErrorMessage,
  validateField,
  validateForm,
} from '../validation';
import * as yup from 'yup';

describe('Validation Utilities', () => {
  describe('ValidationPatterns', () => {
    describe('email pattern', () => {
      it('should match valid email addresses', () => {
        const validEmails = [
          'test@example.com',
          'user+tag@domain.co.uk',
          'first.last@subdomain.example.org',
          'user123@test.io',
        ];
        
        validEmails.forEach(email => {
          expect(ValidationPatterns.email.test(email)).toBe(true);
        });
      });

      it('should reject invalid email addresses', () => {
        const invalidEmails = [
          'invalid.email',
          '@domain.com',
          'user@',
          'user..double@domain.com',
          'user@domain',
        ];
        
        invalidEmails.forEach(email => {
          expect(ValidationPatterns.email.test(email)).toBe(false);
        });
      });
    });

    describe('phone pattern', () => {
      it('should match valid phone numbers', () => {
        const validPhones = [
          '1234567890',
          '(123) 456-7890',
          '+1 123 456 7890',
          '123-456-7890',
          '+44 20 7946 0958',
        ];
        
        validPhones.forEach(phone => {
          expect(ValidationPatterns.phone.test(phone)).toBe(true);
        });
      });

      it('should reject invalid phone numbers', () => {
        const invalidPhones = [
          'abc123',
          '123',
          'phone number',
        ];
        
        invalidPhones.forEach(phone => {
          expect(ValidationPatterns.phone.test(phone)).toBe(false);
        });
      });
    });

    describe('zipCode pattern', () => {
      it('should match valid ZIP codes', () => {
        const validZips = ['12345', '12345-6789'];
        
        validZips.forEach(zip => {
          expect(ValidationPatterns.zipCode.test(zip)).toBe(true);
        });
      });

      it('should reject invalid ZIP codes', () => {
        const invalidZips = ['1234', '123456', 'abcde', '12345-123'];
        
        invalidZips.forEach(zip => {
          expect(ValidationPatterns.zipCode.test(zip)).toBe(false);
        });
      });
    });

    describe('strongPassword pattern', () => {
      it('should match strong passwords', () => {
        const strongPasswords = [
          'StrongPass123!',
          'MyP@ssw0rd',
          'Test123$',
        ];
        
        strongPasswords.forEach(password => {
          expect(ValidationPatterns.strongPassword.test(password)).toBe(true);
        });
      });

      it('should reject weak passwords', () => {
        const weakPasswords = [
          'password',
          '12345678',
          'PASSWORD',
          'Pass123',
        ];
        
        weakPasswords.forEach(password => {
          expect(ValidationPatterns.strongPassword.test(password)).toBe(false);
        });
      });
    });
  });

  describe('checkPasswordStrength', () => {
    it('should return strong password for valid password', () => {
      const result = checkPasswordStrength('StrongPass123!');
      expect(result.isStrong).toBe(true);
      expect(result.score).toBe(5);
      expect(result.feedback).toHaveLength(0);
    });

    it('should return feedback for weak password', () => {
      const result = checkPasswordStrength('weak');
      expect(result.isStrong).toBe(false);
      expect(result.score).toBeLessThan(4);
      expect(result.feedback.length).toBeGreaterThan(0);
      expect(result.feedback).toContain('Password should be at least 8 characters long');
    });

    it('should check all password requirements', () => {
      const result = checkPasswordStrength('password');
      expect(result.feedback).toContain('Password should contain at least one uppercase letter');
      expect(result.feedback).toContain('Password should contain at least one number');
      expect(result.feedback).toContain('Password should contain at least one special character (@$!%*?&)');
    });

    it('should handle minimum length requirement', () => {
      const result = checkPasswordStrength('Aa1!');
      expect(result.feedback).toContain('Password should be at least 8 characters long');
      expect(result.score).toBe(4); // All requirements except length
    });
  });

  describe('Yup Schemas', () => {
    describe('emailSchema', () => {
      it('should validate valid email', async () => {
        await expect(emailSchema.validate('test@example.com')).resolves.toBe('test@example.com');
      });

      it('should reject invalid email', async () => {
        await expect(emailSchema.validate('invalid-email')).rejects.toThrow('Please enter a valid email address');
      });

      it('should require email', async () => {
        await expect(emailSchema.validate('')).rejects.toThrow('Email is required');
      });
    });

    describe('passwordSchema', () => {
      it('should validate strong password', async () => {
        await expect(passwordSchema.validate('StrongPass123!')).resolves.toBe('StrongPass123!');
      });

      it('should reject weak password', async () => {
        await expect(passwordSchema.validate('weak')).rejects.toThrow();
      });

      it('should reject short password', async () => {
        await expect(passwordSchema.validate('Weak1!')).rejects.toThrow('Password must be at least 8 characters long');
      });
    });

    describe('phoneSchema', () => {
      it('should validate valid phone', async () => {
        await expect(phoneSchema.validate('(123) 456-7890')).resolves.toBe('(123) 456-7890');
      });

      it('should accept null', async () => {
        await expect(phoneSchema.validate(null)).resolves.toBeNull();
      });

      it('should reject invalid phone', async () => {
        await expect(phoneSchema.validate('invalid-phone')).rejects.toThrow('Please enter a valid phone number');
      });
    });
  });

  describe('Form Schemas', () => {
    describe('loginSchema', () => {
      it('should validate valid login data', async () => {
        const validData = {
          email: 'test@example.com',
          password: 'password123',
        };
        
        await expect(loginSchema.validate(validData)).resolves.toEqual(validData);
      });

      it('should reject invalid email in login', async () => {
        const invalidData = {
          email: 'invalid-email',
          password: 'password123',
        };
        
        await expect(loginSchema.validate(invalidData)).rejects.toThrow();
      });

      it('should require all fields', async () => {
        await expect(loginSchema.validate({})).rejects.toThrow();
      });
    });

    describe('registerSchema', () => {
      it('should validate complete registration data', async () => {
        const validData = {
          firstName: 'John',
          lastName: 'Doe',
          email: 'john@example.com',
          password: 'StrongPass123!',
          confirmPassword: 'StrongPass123!',
          phone: '(123) 456-7890',
          agreeToTerms: true,
        };
        
        await expect(registerSchema.validate(validData)).resolves.toEqual(validData);
      });

      it('should reject mismatched passwords', async () => {
        const invalidData = {
          firstName: 'John',
          lastName: 'Doe',
          email: 'john@example.com',
          password: 'StrongPass123!',
          confirmPassword: 'DifferentPass123!',
          agreeToTerms: true,
        };
        
        await expect(registerSchema.validate(invalidData)).rejects.toThrow('Passwords must match');
      });

      it('should require terms agreement', async () => {
        const invalidData = {
          firstName: 'John',
          lastName: 'Doe',
          email: 'john@example.com',
          password: 'StrongPass123!',
          confirmPassword: 'StrongPass123!',
          agreeToTerms: false,
        };
        
        await expect(registerSchema.validate(invalidData)).rejects.toThrow('You must agree to the terms and conditions');
      });
    });

    describe('propertySchema', () => {
      it('should validate complete property data', async () => {
        const validData = {
          name: 'Test Property',
          address: {
            street: '123 Main St',
            city: 'New York',
            state: 'NY',
            zipCode: '10001',
            country: 'USA',
          },
          propertyType: 'apartment',
          totalUnits: 50,
          totalSquareFootage: 45000,
          yearBuilt: 1990,
          parking: {
            totalSpaces: 50,
            coveredSpaces: 25,
            assignedSpaces: 30,
          },
        };
        
        await expect(propertySchema.validate(validData)).resolves.toEqual(validData);
      });

      it('should reject invalid ZIP code', async () => {
        const invalidData = {
          name: 'Test Property',
          address: {
            street: '123 Main St',
            city: 'New York',
            state: 'NY',
            zipCode: '123', // Invalid ZIP
            country: 'USA',
          },
          propertyType: 'apartment',
          totalUnits: 50,
        };
        
        await expect(propertySchema.validate(invalidData)).rejects.toThrow('Please enter a valid ZIP code');
      });

      it('should reject future year built', async () => {
        const futureYear = new Date().getFullYear() + 10;
        const invalidData = {
          name: 'Test Property',
          address: {
            street: '123 Main St',
            city: 'New York',
            state: 'NY',
            zipCode: '10001',
            country: 'USA',
          },
          propertyType: 'apartment',
          totalUnits: 50,
          yearBuilt: futureYear,
        };
        
        await expect(propertySchema.validate(invalidData)).rejects.toThrow('Year built cannot be in the future');
      });
    });

    describe('maintenanceRequestSchema', () => {
      it('should validate maintenance request', async () => {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        
        const validData = {
          title: 'Leaky faucet',
          description: 'Kitchen faucet is leaking',
          priority: 'medium',
          category: 'plumbing',
          unitId: 1,
          preferredDate: tomorrow,
        };
        
        await expect(maintenanceRequestSchema.validate(validData)).resolves.toEqual(validData);
      });

      it('should reject invalid priority', async () => {
        const invalidData = {
          title: 'Leaky faucet',
          description: 'Kitchen faucet is leaking',
          priority: 'invalid',
          category: 'plumbing',
        };
        
        await expect(maintenanceRequestSchema.validate(invalidData)).rejects.toThrow();
      });
    });
  });

  describe('Utility Functions', () => {
    describe('getValidationErrorMessage', () => {
      it('should extract message from Yup ValidationError', () => {
        const error = new yup.ValidationError('Validation failed');
        const message = getValidationErrorMessage(error);
        expect(message).toBe('Validation failed');
      });

      it('should extract message from generic Error', () => {
        const error = new Error('Generic error');
        const message = getValidationErrorMessage(error);
        expect(message).toBe('Generic error');
      });

      it('should handle string errors', () => {
        const message = getValidationErrorMessage('String error');
        expect(message).toBe('String error');
      });

      it('should handle unknown errors', () => {
        const message = getValidationErrorMessage(null);
        expect(message).toBe('Validation error occurred');
      });
    });

    describe('validateField', () => {
      it('should return valid result for valid field', async () => {
        const result = await validateField(emailSchema, 'test@example.com');
        expect(result.isValid).toBe(true);
        expect(result.error).toBeUndefined();
      });

      it('should return error for invalid field', async () => {
        const result = await validateField(emailSchema, 'invalid-email');
        expect(result.isValid).toBe(false);
        expect(result.error).toBe('Please enter a valid email address');
      });
    });

    describe('validateForm', () => {
      it('should return valid result for valid form', async () => {
        const validData = {
          email: 'test@example.com',
          password: 'password123',
        };
        
        const result = await validateForm(loginSchema, validData);
        expect(result.isValid).toBe(true);
        expect(result.errors).toBeUndefined();
      });

      it('should return errors for invalid form', async () => {
        const invalidData = {
          email: 'invalid-email',
          password: '',
        };
        
        const result = await validateForm(loginSchema, invalidData);
        expect(result.isValid).toBe(false);
        expect(result.errors).toBeDefined();
        expect(result.errors!.email).toBe('Please enter a valid email address');
        expect(result.errors!.password).toBe('Password is required');
      });

      it('should handle non-Yup errors', async () => {
        const mockSchema = {
          validate: async () => {
            throw new Error('Custom error');
          },
        } as any;
        
        const result = await validateForm(mockSchema, {});
        expect(result.isValid).toBe(false);
        expect(result.errors).toEqual({ _form: 'Custom error' });
      });
    });
  });
});