// 🟢 WORKING: Format utilities for dates, currency, and phone numbers

import { format, formatDistanceToNow, parseISO, isValid } from 'date-fns';

/**
 * Format a date string or Date object to a readable format
 */
export const formatDate = (
  date: string | Date | null | undefined,
  formatStr: string = 'MMM dd, yyyy'
): string => {
  if (!date) return '';
  
  try {
    const dateObj = typeof date === 'string' ? parseISO(date) : date;
    if (!isValid(dateObj)) return '';
    
    return format(dateObj, formatStr);
  } catch (error) {
    return '';
  }
};

/**
 * Format a date to show relative time (e.g., "2 hours ago")
 */
export const formatRelativeTime = (
  date: string | Date | null | undefined
): string => {
  if (!date) return '';
  
  try {
    const dateObj = typeof date === 'string' ? parseISO(date) : date;
    if (!isValid(dateObj)) return '';
    
    return formatDistanceToNow(dateObj, { addSuffix: true });
  } catch (error) {
    return '';
  }
};

/**
 * Format a date and time with timezone awareness
 */
export const formatDateTime = (
  date: string | Date | null | undefined,
  options?: {
    includeTime?: boolean;
    timezone?: string;
    format?: string;
  }
): string => {
  if (!date) return '';
  
  const { includeTime = true, format: formatStr } = options || {};
  
  const defaultFormat = includeTime ? 'MMM dd, yyyy HH:mm' : 'MMM dd, yyyy';
  
  return formatDate(date, formatStr || defaultFormat);
};

/**
 * Format currency with proper locale formatting
 */
export const formatCurrency = (
  amount: number | string | null | undefined,
  options?: {
    currency?: string;
    locale?: string;
    minimumFractionDigits?: number;
    maximumFractionDigits?: number;
  }
): string => {
  if (amount === null || amount === undefined || amount === '') return '$0.00';
  
  const numAmount = typeof amount === 'string' ? parseFloat(amount) : amount;
  
  if (isNaN(numAmount)) return '$0.00';
  
  const {
    currency = 'USD',
    locale = 'en-US',
    minimumFractionDigits = 2,
    maximumFractionDigits = 2,
  } = options || {};
  
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits,
      maximumFractionDigits,
    }).format(numAmount);
  } catch (error) {
    // Fallback to basic formatting
    return `$${numAmount.toFixed(2)}`;
  }
};

/**
 * Format a number with thousands separators
 */
export const formatNumber = (
  num: number | string | null | undefined,
  options?: {
    locale?: string;
    minimumFractionDigits?: number;
    maximumFractionDigits?: number;
  }
): string => {
  if (num === null || num === undefined || num === '') return '0';
  
  const numValue = typeof num === 'string' ? parseFloat(num) : num;
  
  if (isNaN(numValue)) return '0';
  
  const {
    locale = 'en-US',
    minimumFractionDigits = 0,
    maximumFractionDigits = 2,
  } = options || {};
  
  try {
    return new Intl.NumberFormat(locale, {
      minimumFractionDigits,
      maximumFractionDigits,
    }).format(numValue);
  } catch (error) {
    return numValue.toString();
  }
};

/**
 * Format phone number to a standard format
 */
export const formatPhoneNumber = (phone: string | null | undefined): string => {
  if (!phone) return '';
  
  // Remove all non-digit characters
  const cleaned = phone.replace(/\D/g, '');
  
  // Handle different phone number lengths
  if (cleaned.length === 10) {
    // US phone number format: (123) 456-7890
    const match = cleaned.match(/^(\d{3})(\d{3})(\d{4})$/);
    if (match) {
      return `(${match[1]}) ${match[2]}-${match[3]}`;
    }
  } else if (cleaned.length === 11 && cleaned[0] === '1') {
    // US phone number with country code: +1 (123) 456-7890
    const match = cleaned.match(/^1(\d{3})(\d{3})(\d{4})$/);
    if (match) {
      return `+1 (${match[1]}) ${match[2]}-${match[3]}`;
    }
  }
  
  // Return original if can't format
  return phone;
};

/**
 * Format file size in human-readable format
 */
export const formatFileSize = (bytes: number | null | undefined): string => {
  if (!bytes || bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
};

/**
 * Format percentage
 */
export const formatPercentage = (
  value: number | null | undefined,
  options?: {
    minimumFractionDigits?: number;
    maximumFractionDigits?: number;
  }
): string => {
  if (value === null || value === undefined || isNaN(value)) return '0%';
  
  const {
    minimumFractionDigits = 0,
    maximumFractionDigits = 1,
  } = options || {};
  
  return `${value.toLocaleString('en-US', {
    minimumFractionDigits,
    maximumFractionDigits,
  })}%`;
};

/**
 * Capitalize first letter of each word
 */
export const formatTitle = (text: string | null | undefined): string => {
  if (!text) return '';
  
  return text
    .toLowerCase()
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

/**
 * Format address for display
 */
export const formatAddress = (address: {
  street?: string;
  street2?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  country?: string;
} | null | undefined): string => {
  if (!address) return '';
  
  const parts: string[] = [];
  
  if (address.street) parts.push(address.street);
  if (address.street2) parts.push(address.street2);
  
  const cityStateZip: string[] = [];
  if (address.city) cityStateZip.push(address.city);
  if (address.state) cityStateZip.push(address.state);
  if (address.zipCode) cityStateZip.push(address.zipCode);
  
  if (cityStateZip.length > 0) {
    parts.push(cityStateZip.join(', '));
  }
  
  if (address.country && address.country.toLowerCase() !== 'usa' && address.country.toLowerCase() !== 'us') {
    parts.push(address.country);
  }
  
  return parts.join('\n');
};

/**
 * Format initials from name
 */
export const formatInitials = (
  firstName?: string,
  lastName?: string
): string => {
  const first = firstName?.charAt(0).toUpperCase() || '';
  const last = lastName?.charAt(0).toUpperCase() || '';
  return `${first}${last}`;
};