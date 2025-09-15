import { describe, it, expect } from 'vitest';
import {
  formatDate,
  formatRelativeTime,
  formatDateTime,
  formatCurrency,
  formatNumber,
  formatPhoneNumber,
  formatFileSize,
  formatPercentage,
  formatTitle,
  formatAddress,
  formatInitials,
} from '../format';

describe('Format Utilities', () => {
  describe('formatDate', () => {
    it('should format valid date string correctly', () => {
      const result = formatDate('2024-01-15T10:30:00Z');
      expect(result).toBe('Jan 15, 2024');
    });

    it('should format Date object correctly', () => {
      const date = new Date('2024-01-15T10:30:00Z');
      const result = formatDate(date);
      expect(result).toBe('Jan 15, 2024');
    });

    it('should use custom format string', () => {
      const result = formatDate('2024-01-15T10:30:00Z', 'yyyy-MM-dd');
      expect(result).toBe('2024-01-15');
    });

    it('should return empty string for null/undefined', () => {
      expect(formatDate(null)).toBe('');
      expect(formatDate(undefined)).toBe('');
    });

    it('should return empty string for invalid date', () => {
      expect(formatDate('invalid-date')).toBe('');
    });
  });

  describe('formatRelativeTime', () => {
    it('should format relative time correctly', () => {
      const pastDate = new Date(Date.now() - 2 * 60 * 60 * 1000); // 2 hours ago
      const result = formatRelativeTime(pastDate);
      expect(result).toMatch(/2 hours ago/);
    });

    it('should return empty string for null/undefined', () => {
      expect(formatRelativeTime(null)).toBe('');
      expect(formatRelativeTime(undefined)).toBe('');
    });

    it('should return empty string for invalid date', () => {
      expect(formatRelativeTime('invalid-date')).toBe('');
    });
  });

  describe('formatDateTime', () => {
    it('should format date and time by default', () => {
      const result = formatDateTime('2024-01-15T10:30:00Z');
      expect(result).toBe('Jan 15, 2024 10:30');
    });

    it('should format date only when includeTime is false', () => {
      const result = formatDateTime('2024-01-15T10:30:00Z', { includeTime: false });
      expect(result).toBe('Jan 15, 2024');
    });

    it('should use custom format', () => {
      const result = formatDateTime('2024-01-15T10:30:00Z', { format: 'yyyy-MM-dd HH:mm' });
      expect(result).toBe('2024-01-15 10:30');
    });

    it('should return empty string for null/undefined', () => {
      expect(formatDateTime(null)).toBe('');
    });
  });

  describe('formatCurrency', () => {
    it('should format number as currency', () => {
      expect(formatCurrency(1234.56)).toBe('$1,234.56');
    });

    it('should format string number as currency', () => {
      expect(formatCurrency('1234.56')).toBe('$1,234.56');
    });

    it('should return $0.00 for null/undefined', () => {
      expect(formatCurrency(null)).toBe('$0.00');
      expect(formatCurrency(undefined)).toBe('$0.00');
      expect(formatCurrency('')).toBe('$0.00');
    });

    it('should return $0.00 for invalid numbers', () => {
      expect(formatCurrency('invalid')).toBe('$0.00');
    });

    it('should handle custom options', () => {
      const result = formatCurrency(1234, {
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      });
      expect(result).toBe('$1,234');
    });

    it('should fallback to basic formatting on error', () => {
      const result = formatCurrency(1234.56, { currency: 'INVALID' });
      expect(result).toBe('$1234.56');
    });
  });

  describe('formatNumber', () => {
    it('should format number with thousands separators', () => {
      expect(formatNumber(1234567.89)).toBe('1,234,567.89');
    });

    it('should format string numbers', () => {
      expect(formatNumber('1234567.89')).toBe('1,234,567.89');
    });

    it('should return 0 for null/undefined/empty', () => {
      expect(formatNumber(null)).toBe('0');
      expect(formatNumber(undefined)).toBe('0');
      expect(formatNumber('')).toBe('0');
    });

    it('should return 0 for invalid numbers', () => {
      expect(formatNumber('invalid')).toBe('0');
    });

    it('should handle custom fraction digits', () => {
      const result = formatNumber(1234.567, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 3,
      });
      expect(result).toBe('1,234.567');
    });
  });

  describe('formatPhoneNumber', () => {
    it('should format 10-digit US phone number', () => {
      expect(formatPhoneNumber('1234567890')).toBe('(123) 456-7890');
    });

    it('should format 11-digit phone number with country code', () => {
      expect(formatPhoneNumber('11234567890')).toBe('+1 (123) 456-7890');
    });

    it('should format phone number with existing formatting', () => {
      expect(formatPhoneNumber('(123) 456-7890')).toBe('(123) 456-7890');
    });

    it('should return original for unsupported formats', () => {
      expect(formatPhoneNumber('123')).toBe('123');
      expect(formatPhoneNumber('12345678901234')).toBe('12345678901234');
    });

    it('should return empty string for null/undefined', () => {
      expect(formatPhoneNumber(null)).toBe('');
      expect(formatPhoneNumber(undefined)).toBe('');
    });
  });

  describe('formatFileSize', () => {
    it('should format bytes correctly', () => {
      expect(formatFileSize(0)).toBe('0 Bytes');
      expect(formatFileSize(1024)).toBe('1 KB');
      expect(formatFileSize(1048576)).toBe('1 MB');
      expect(formatFileSize(1073741824)).toBe('1 GB');
    });

    it('should format decimal sizes', () => {
      expect(formatFileSize(1536)).toBe('1.5 KB');
      expect(formatFileSize(2621440)).toBe('2.5 MB');
    });

    it('should return 0 Bytes for null/undefined/0', () => {
      expect(formatFileSize(null)).toBe('0 Bytes');
      expect(formatFileSize(undefined)).toBe('0 Bytes');
      expect(formatFileSize(0)).toBe('0 Bytes');
    });
  });

  describe('formatPercentage', () => {
    it('should format percentage correctly', () => {
      expect(formatPercentage(85.5)).toBe('85.5%');
      expect(formatPercentage(100)).toBe('100%');
      expect(formatPercentage(0)).toBe('0%');
    });

    it('should handle custom fraction digits', () => {
      const result = formatPercentage(85.555, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
      expect(result).toBe('85.56%');
    });

    it('should return 0% for null/undefined/NaN', () => {
      expect(formatPercentage(null)).toBe('0%');
      expect(formatPercentage(undefined)).toBe('0%');
      expect(formatPercentage(NaN)).toBe('0%');
    });
  });

  describe('formatTitle', () => {
    it('should capitalize each word', () => {
      expect(formatTitle('hello world')).toBe('Hello World');
      expect(formatTitle('PROPERTY MANAGER')).toBe('Property Manager');
      expect(formatTitle('mixed CaSe TeXt')).toBe('Mixed Case Text');
    });

    it('should return empty string for null/undefined', () => {
      expect(formatTitle(null)).toBe('');
      expect(formatTitle(undefined)).toBe('');
    });

    it('should handle single word', () => {
      expect(formatTitle('hello')).toBe('Hello');
    });
  });

  describe('formatAddress', () => {
    it('should format complete address', () => {
      const address = {
        street: '123 Main St',
        street2: 'Apt 4B',
        city: 'New York',
        state: 'NY',
        zipCode: '10001',
        country: 'USA',
      };
      const result = formatAddress(address);
      expect(result).toBe('123 Main St\nApt 4B\nNew York, NY, 10001');
    });

    it('should format partial address', () => {
      const address = {
        street: '123 Main St',
        city: 'New York',
        state: 'NY',
      };
      const result = formatAddress(address);
      expect(result).toBe('123 Main St\nNew York, NY');
    });

    it('should include non-US country', () => {
      const address = {
        street: '123 Main St',
        city: 'Toronto',
        state: 'ON',
        country: 'Canada',
      };
      const result = formatAddress(address);
      expect(result).toBe('123 Main St\nToronto, ON\nCanada');
    });

    it('should return empty string for null/undefined', () => {
      expect(formatAddress(null)).toBe('');
      expect(formatAddress(undefined)).toBe('');
    });

    it('should handle empty address object', () => {
      expect(formatAddress({})).toBe('');
    });
  });

  describe('formatInitials', () => {
    it('should format initials from first and last name', () => {
      expect(formatInitials('John', 'Doe')).toBe('JD');
      expect(formatInitials('jane', 'smith')).toBe('JS');
    });

    it('should handle missing last name', () => {
      expect(formatInitials('John')).toBe('J');
      expect(formatInitials('John', '')).toBe('J');
    });

    it('should handle missing first name', () => {
      expect(formatInitials('', 'Doe')).toBe('D');
      expect(formatInitials(undefined, 'Doe')).toBe('D');
    });

    it('should handle both names missing', () => {
      expect(formatInitials()).toBe('');
      expect(formatInitials('', '')).toBe('');
    });
  });
});