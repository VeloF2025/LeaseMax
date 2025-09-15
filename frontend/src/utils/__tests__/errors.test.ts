import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  ApiError,
  ValidationError,
  NetworkError,
  AuthenticationError,
  AuthorizationError,
  isApiError,
  isValidationError,
  isNetworkError,
  isAuthenticationError,
  isAuthorizationError,
  getErrorMessage,
  getErrorDetails,
  getUserFriendlyMessage,
  createErrorLog,
  logError,
  defaultRetryCondition,
  withRetry,
  createErrorRecovery,
} from '../errors';

// Mock console methods
const mockConsole = {
  error: vi.fn(),
  warn: vi.fn(),
  info: vi.fn(),
};

vi.stubGlobal('console', mockConsole);

// Mock navigator.onLine
Object.defineProperty(navigator, 'onLine', {
  writable: true,
  value: true,
});

describe('Error Utilities', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Error Classes', () => {
    describe('ApiError', () => {
      it('should create ApiError with all properties', () => {
        const error = new ApiError('Test error', 400, 'VALIDATION_FAILED', { field: 'email' });
        
        expect(error.name).toBe('ApiError');
        expect(error.message).toBe('Test error');
        expect(error.status).toBe(400);
        expect(error.code).toBe('VALIDATION_FAILED');
        expect(error.details).toEqual({ field: 'email' });
        expect(error instanceof Error).toBe(true);
      });

      it('should use default values', () => {
        const error = new ApiError('Test error');
        
        expect(error.status).toBe(500);
        expect(error.code).toBe('API_ERROR');
        expect(error.details).toBeUndefined();
      });
    });

    describe('ValidationError', () => {
      it('should create ValidationError with field and errors', () => {
        const errors = { email: ['Invalid email'], password: ['Too short'] };
        const error = new ValidationError('Validation failed', 'form', errors);
        
        expect(error.name).toBe('ValidationError');
        expect(error.message).toBe('Validation failed');
        expect(error.field).toBe('form');
        expect(error.errors).toEqual(errors);
      });

      it('should use empty errors object by default', () => {
        const error = new ValidationError('Validation failed');
        
        expect(error.errors).toEqual({});
        expect(error.field).toBeUndefined();
      });
    });

    describe('NetworkError', () => {
      it('should create NetworkError with online status', () => {
        const error = new NetworkError('Network failed', false, false);
        
        expect(error.name).toBe('NetworkError');
        expect(error.message).toBe('Network failed');
        expect(error.isOnline).toBe(false);
        expect(error.retryable).toBe(false);
      });

      it('should use navigator.onLine and default retryable', () => {
        const error = new NetworkError('Network failed');
        
        expect(error.isOnline).toBe(true); // Based on mocked navigator.onLine
        expect(error.retryable).toBe(true);
      });
    });

    describe('AuthenticationError', () => {
      it('should create AuthenticationError', () => {
        const error = new AuthenticationError('Login required', false);
        
        expect(error.name).toBe('AuthenticationError');
        expect(error.message).toBe('Login required');
        expect(error.requiresReauth).toBe(false);
      });

      it('should use default message and requiresReauth', () => {
        const error = new AuthenticationError();
        
        expect(error.message).toBe('Authentication required');
        expect(error.requiresReauth).toBe(true);
      });
    });

    describe('AuthorizationError', () => {
      it('should create AuthorizationError with roles', () => {
        const error = new AuthorizationError('Admin required', 'admin', 'user');
        
        expect(error.name).toBe('AuthorizationError');
        expect(error.message).toBe('Admin required');
        expect(error.requiredRole).toBe('admin');
        expect(error.currentRole).toBe('user');
      });

      it('should use default message', () => {
        const error = new AuthorizationError();
        
        expect(error.message).toBe('Access denied');
      });
    });
  });

  describe('Type Guards', () => {
    it('should identify ApiError correctly', () => {
      const apiError = new ApiError('Test');
      const regularError = new Error('Test');
      const objectWithName = { name: 'ApiError', message: 'Test' };
      
      expect(isApiError(apiError)).toBe(true);
      expect(isApiError(regularError)).toBe(false);
      expect(isApiError(objectWithName)).toBe(true);
    });

    it('should identify ValidationError correctly', () => {
      const validationError = new ValidationError('Test');
      const regularError = new Error('Test');
      
      expect(isValidationError(validationError)).toBe(true);
      expect(isValidationError(regularError)).toBe(false);
    });

    it('should identify NetworkError correctly', () => {
      const networkError = new NetworkError('Test');
      const codeError = { code: 'NETWORK_ERROR' };
      const messageError = { message: 'Network Error occurred' };
      const regularError = new Error('Test');
      
      expect(isNetworkError(networkError)).toBe(true);
      expect(isNetworkError(codeError)).toBe(true);
      expect(isNetworkError(messageError)).toBe(true);
      expect(isNetworkError(regularError)).toBe(false);
    });

    it('should identify AuthenticationError correctly', () => {
      const authError = new AuthenticationError('Test');
      const statusError = { status: 401 };
      const regularError = new Error('Test');
      
      expect(isAuthenticationError(authError)).toBe(true);
      expect(isAuthenticationError(statusError)).toBe(true);
      expect(isAuthenticationError(regularError)).toBe(false);
    });

    it('should identify AuthorizationError correctly', () => {
      const authzError = new AuthorizationError('Test');
      const statusError = { status: 403 };
      const regularError = new Error('Test');
      
      expect(isAuthorizationError(authzError)).toBe(true);
      expect(isAuthorizationError(statusError)).toBe(true);
      expect(isAuthorizationError(regularError)).toBe(false);
    });
  });

  describe('Message Extractors', () => {
    describe('getErrorMessage', () => {
      it('should extract message from Error objects', () => {
        const error = new Error('Test error');
        expect(getErrorMessage(error)).toBe('Test error');
      });

      it('should return string errors as-is', () => {
        expect(getErrorMessage('String error')).toBe('String error');
      });

      it('should extract message from object with message property', () => {
        const error = { message: 'Object error' };
        expect(getErrorMessage(error)).toBe('Object error');
      });

      it('should extract from error property', () => {
        const error = { error: 'Error property' };
        expect(getErrorMessage(error)).toBe('Error property');
      });

      it('should extract from detail property', () => {
        const error = { detail: 'Detail property' };
        expect(getErrorMessage(error)).toBe('Detail property');
      });

      it('should return default message for unknown errors', () => {
        expect(getErrorMessage(null)).toBe('An unknown error occurred');
        expect(getErrorMessage(undefined)).toBe('An unknown error occurred');
        expect(getErrorMessage({})).toBe('An unknown error occurred');
      });
    });

    describe('getErrorDetails', () => {
      it('should extract details from ApiError', () => {
        const error = new ApiError('Test', 400, 'CODE', { extra: 'data' });
        const details = getErrorDetails(error);
        
        expect(details).toEqual({
          status: 400,
          code: 'CODE',
          details: { extra: 'data' },
        });
      });

      it('should extract details from ValidationError', () => {
        const errors = { email: ['invalid'] };
        const error = new ValidationError('Test', 'field', errors);
        const details = getErrorDetails(error);
        
        expect(details).toEqual({
          field: 'field',
          errors,
        });
      });

      it('should extract details from NetworkError', () => {
        const error = new NetworkError('Test', false, true);
        const details = getErrorDetails(error);
        
        expect(details).toEqual({
          isOnline: false,
          retryable: true,
        });
      });

      it('should extract custom properties from objects', () => {
        const error = { message: 'Test', customProp: 'value', stack: 'stack' };
        const details = getErrorDetails(error);
        
        expect(details).toEqual({ customProp: 'value' });
      });

      it('should return empty object for null/undefined', () => {
        expect(getErrorDetails(null)).toEqual({});
        expect(getErrorDetails(undefined)).toEqual({});
      });
    });
  });

  describe('getUserFriendlyMessage', () => {
    it('should return friendly message for NetworkError when offline', () => {
      const error = new NetworkError('Test', false);
      const message = getUserFriendlyMessage(error);
      
      expect(message).toBe('You appear to be offline. Please check your internet connection and try again.');
    });

    it('should return friendly message for NetworkError when online', () => {
      const error = new NetworkError('Test', true);
      const message = getUserFriendlyMessage(error);
      
      expect(message).toBe('Unable to connect to the server. Please check your internet connection and try again.');
    });

    it('should return friendly message for AuthenticationError', () => {
      const error = new AuthenticationError('Test');
      const message = getUserFriendlyMessage(error);
      
      expect(message).toBe('Your session has expired. Please log in again.');
    });

    it('should return friendly message for AuthorizationError', () => {
      const error = new AuthorizationError('Test');
      const message = getUserFriendlyMessage(error);
      
      expect(message).toBe('You do not have permission to perform this action.');
    });

    it('should return specific messages for API error status codes', () => {
      expect(getUserFriendlyMessage(new ApiError('Test', 400))).toBe('Invalid request. Please check your input and try again.');
      expect(getUserFriendlyMessage(new ApiError('Test', 404))).toBe('The requested resource could not be found.');
      expect(getUserFriendlyMessage(new ApiError('Test', 429))).toBe('Too many requests. Please wait a moment and try again.');
      expect(getUserFriendlyMessage(new ApiError('Test', 500))).toBe('A server error occurred. Please try again later.');
    });

    it('should handle timeout errors', () => {
      const error = new Error('Request timeout occurred');
      const message = getUserFriendlyMessage(error);
      
      expect(message).toBe('The request timed out. Please try again.');
    });

    it('should handle CORS errors', () => {
      const error = new Error('CORS policy violation');
      const message = getUserFriendlyMessage(error);
      
      expect(message).toBe('There was a problem connecting to the server. Please try again.');
    });

    it('should return original message for ValidationError', () => {
      const error = new ValidationError('Custom validation message');
      const message = getUserFriendlyMessage(error);
      
      expect(message).toBe('Custom validation message');
    });
  });

  describe('Error Logging', () => {
    describe('createErrorLog', () => {
      it('should create error log with all properties', () => {
        const error = new ApiError('Test error', 400);
        const context = { userId: '123' };
        const log = createErrorLog(error, context);
        
        expect(log.message).toBe('Test error');
        expect(log.details).toMatchObject({
          status: 400,
          code: 'API_ERROR',
          userId: '123',
        });
        expect(log.timestamp).toBeDefined();
        expect(log.userAgent).toBe(navigator.userAgent);
        expect(log.url).toBe(window.location.href);
        expect(log.stack).toBeDefined();
      });

      it('should handle non-Error objects', () => {
        const error = 'String error';
        const log = createErrorLog(error);
        
        expect(log.message).toBe('String error');
        expect(log.stack).toBeUndefined();
      });
    });

    describe('logError', () => {
      it('should log error in development', () => {
        vi.stubEnv('DEV', true);
        
        const error = new Error('Test error');
        const result = logError(error, { context: 'test' }, 'warn');
        
        expect(mockConsole.warn).toHaveBeenCalledWith('Error logged:', result);
      });

      it('should not log to console in production', () => {
        vi.stubEnv('DEV', false);
        vi.stubEnv('PROD', true);
        
        const error = new Error('Test error');
        logError(error);
        
        expect(mockConsole.error).not.toHaveBeenCalled();
      });
    });
  });

  describe('Retry Logic', () => {
    describe('defaultRetryCondition', () => {
      it('should retry on retryable NetworkError', () => {
        const error = new NetworkError('Test', true, true);
        expect(defaultRetryCondition(error)).toBe(true);
      });

      it('should not retry on non-retryable NetworkError', () => {
        const error = new NetworkError('Test', true, false);
        expect(defaultRetryCondition(error)).toBe(false);
      });

      it('should retry on server errors (5xx)', () => {
        const error = new ApiError('Server error', 500);
        expect(defaultRetryCondition(error)).toBe(true);
      });

      it('should retry on rate limiting (429)', () => {
        const error = new ApiError('Rate limited', 429);
        expect(defaultRetryCondition(error)).toBe(true);
      });

      it('should not retry on client errors (4xx except 429)', () => {
        const error = new ApiError('Bad request', 400);
        expect(defaultRetryCondition(error)).toBe(false);
      });

      it('should not retry on other error types', () => {
        const error = new Error('Regular error');
        expect(defaultRetryCondition(error)).toBe(false);
      });
    });

    describe('withRetry', () => {
      it('should succeed on first attempt', async () => {
        const operation = vi.fn().mockResolvedValue('success');
        
        const result = await withRetry(operation);
        
        expect(result).toBe('success');
        expect(operation).toHaveBeenCalledTimes(1);
      });

      it('should retry on retryable error', async () => {
        const error = new ApiError('Server error', 500);
        const operation = vi.fn()
          .mockRejectedValueOnce(error)
          .mockResolvedValueOnce('success');
        
        const result = await withRetry(operation, { maxAttempts: 2, delay: 10 });
        
        expect(result).toBe('success');
        expect(operation).toHaveBeenCalledTimes(2);
      });

      it('should fail after max attempts', async () => {
        const error = new ApiError('Server error', 500);
        const operation = vi.fn().mockRejectedValue(error);
        
        await expect(
          withRetry(operation, { maxAttempts: 2, delay: 10 })
        ).rejects.toThrow('Server error');
        
        expect(operation).toHaveBeenCalledTimes(2);
      });

      it('should not retry on non-retryable error', async () => {
        const error = new ApiError('Bad request', 400);
        const operation = vi.fn().mockRejectedValue(error);
        
        await expect(
          withRetry(operation, { maxAttempts: 3, delay: 10 })
        ).rejects.toThrow('Bad request');
        
        expect(operation).toHaveBeenCalledTimes(1);
      });

      it('should use exponential backoff', async () => {
        const error = new ApiError('Server error', 500);
        const operation = vi.fn().mockRejectedValue(error);
        const startTime = Date.now();
        
        await expect(
          withRetry(operation, { 
            maxAttempts: 3, 
            delay: 100, 
            backoff: 'exponential' 
          })
        ).rejects.toThrow();
        
        const elapsed = Date.now() - startTime;
        // Should wait ~100ms + ~200ms = ~300ms total
        expect(elapsed).toBeGreaterThan(250);
      });

      it('should use linear backoff', async () => {
        const error = new ApiError('Server error', 500);
        const operation = vi.fn().mockRejectedValue(error);
        const startTime = Date.now();
        
        await expect(
          withRetry(operation, { 
            maxAttempts: 3, 
            delay: 100, 
            backoff: 'linear' 
          })
        ).rejects.toThrow();
        
        const elapsed = Date.now() - startTime;
        // Should wait ~100ms + ~200ms = ~300ms total
        expect(elapsed).toBeGreaterThan(250);
      });
    });
  });

  describe('Error Recovery', () => {
    it('should record and retrieve error history', () => {
      const recovery = createErrorRecovery();
      const error1 = new Error('Error 1');
      const error2 = new Error('Error 2');
      
      recovery.recordError(error1, { context: 'test1' });
      recovery.recordError(error2, { context: 'test2' });
      
      const history = recovery.getErrorHistory();
      expect(history).toHaveLength(2);
      expect(history[0].message).toBe('Error 1');
      expect(history[1].message).toBe('Error 2');
    });

    it('should limit error history to 50 entries', () => {
      const recovery = createErrorRecovery();
      
      // Add 60 errors
      for (let i = 1; i <= 60; i++) {
        recovery.recordError(new Error(`Error ${i}`));
      }
      
      const history = recovery.getErrorHistory();
      expect(history).toHaveLength(50);
      expect(history[0].message).toBe('Error 11'); // First 10 should be removed
      expect(history[49].message).toBe('Error 60');
    });

    it('should clear error history', () => {
      const recovery = createErrorRecovery();
      
      recovery.recordError(new Error('Test error'));
      expect(recovery.getErrorHistory()).toHaveLength(1);
      
      recovery.clearHistory();
      expect(recovery.getErrorHistory()).toHaveLength(0);
    });

    it('should identify recurring errors', () => {
      const recovery = createErrorRecovery();
      
      recovery.recordError(new Error('Common error'));
      recovery.recordError(new Error('Unique error'));
      recovery.recordError(new Error('Common error'));
      recovery.recordError(new Error('Common error'));
      
      const recurring = recovery.getRecurringErrors();
      expect(recurring).toHaveLength(1);
      expect(recurring[0]).toEqual({
        message: 'Common error',
        count: 3,
      });
    });

    it('should filter recurring errors by time window', () => {
      const recovery = createErrorRecovery();
      
      // Mock timestamps to be outside time window
      const oldLog = recovery.recordError(new Error('Old error'));
      oldLog.timestamp = new Date(Date.now() - 10 * 60 * 1000).toISOString(); // 10 minutes ago
      
      recovery.recordError(new Error('Recent error'));
      recovery.recordError(new Error('Recent error'));
      
      const recurring = recovery.getRecurringErrors(5 * 60 * 1000); // 5 minute window
      expect(recurring).toHaveLength(1);
      expect(recurring[0].message).toBe('Recent error');
    });
  });
});