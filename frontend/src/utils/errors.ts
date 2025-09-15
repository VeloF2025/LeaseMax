// 🟢 WORKING: Error handling utilities and classes

/**
 * Custom error classes for different types of errors
 */

export class ApiError extends Error {
  public status: number;
  public code: string;
  public details?: Record<string, any>;

  constructor(
    message: string,
    status: number = 500,
    code: string = 'API_ERROR',
    details?: Record<string, any>
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    
    // Maintains proper stack trace for where our error was thrown (only available on V8)
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, ApiError);
    }
  }
}

export class ValidationError extends Error {
  public field?: string;
  public errors: Record<string, string[]>;

  constructor(message: string, field?: string, errors: Record<string, string[]> = {}) {
    super(message);
    this.name = 'ValidationError';
    this.field = field;
    this.errors = errors;

    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, ValidationError);
    }
  }
}

export class NetworkError extends Error {
  public isOnline: boolean;
  public retryable: boolean;

  constructor(message: string, isOnline: boolean = navigator.onLine, retryable: boolean = true) {
    super(message);
    this.name = 'NetworkError';
    this.isOnline = isOnline;
    this.retryable = retryable;

    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, NetworkError);
    }
  }
}

export class AuthenticationError extends Error {
  public requiresReauth: boolean;

  constructor(message: string = 'Authentication required', requiresReauth: boolean = true) {
    super(message);
    this.name = 'AuthenticationError';
    this.requiresReauth = requiresReauth;

    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, AuthenticationError);
    }
  }
}

export class AuthorizationError extends Error {
  public requiredRole?: string;
  public currentRole?: string;

  constructor(
    message: string = 'Access denied',
    requiredRole?: string,
    currentRole?: string
  ) {
    super(message);
    this.name = 'AuthorizationError';
    this.requiredRole = requiredRole;
    this.currentRole = currentRole;

    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, AuthorizationError);
    }
  }
}

/**
 * Error type guards
 */
export const isApiError = (error: any): error is ApiError => {
  return error instanceof ApiError || error.name === 'ApiError';
};

export const isValidationError = (error: any): error is ValidationError => {
  return error instanceof ValidationError || error.name === 'ValidationError';
};

export const isNetworkError = (error: any): error is NetworkError => {
  return error instanceof NetworkError || error.name === 'NetworkError' || 
         error.code === 'NETWORK_ERROR' || error.message?.includes('Network Error');
};

export const isAuthenticationError = (error: any): error is AuthenticationError => {
  return error instanceof AuthenticationError || error.name === 'AuthenticationError' ||
         error.status === 401;
};

export const isAuthorizationError = (error: any): error is AuthorizationError => {
  return error instanceof AuthorizationError || error.name === 'AuthorizationError' ||
         error.status === 403;
};

/**
 * Error message extractors
 */
export const getErrorMessage = (error: unknown): string => {
  if (!error) return 'An unknown error occurred';

  if (typeof error === 'string') return error;

  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === 'object' && error !== null) {
    if ('message' in error && typeof (error as any).message === 'string') {
      return (error as any).message;
    }
    
    if ('error' in error && typeof (error as any).error === 'string') {
      return (error as any).error;
    }
    
    if ('detail' in error && typeof (error as any).detail === 'string') {
      return (error as any).detail;
    }
  }

  return 'An unknown error occurred';
};

export const getErrorDetails = (error: unknown): Record<string, any> => {
  if (!error) return {};

  if (isApiError(error)) {
    return {
      status: error.status,
      code: error.code,
      details: error.details,
    };
  }

  if (isValidationError(error)) {
    return {
      field: error.field,
      errors: error.errors,
    };
  }

  if (isNetworkError(error)) {
    return {
      isOnline: error.isOnline,
      retryable: error.retryable,
    };
  }

  if (typeof error === 'object' && error !== null) {
    const details: Record<string, any> = {};
    
    Object.keys(error).forEach(key => {
      if (key !== 'message' && key !== 'name' && key !== 'stack') {
        details[key] = (error as any)[key];
      }
    });
    
    return details;
  }

  return {};
};

/**
 * User-friendly error messages
 */
export const getUserFriendlyMessage = (error: unknown): string => {
  if (isNetworkError(error)) {
    if (!error.isOnline) {
      return 'You appear to be offline. Please check your internet connection and try again.';
    }
    return 'Unable to connect to the server. Please check your internet connection and try again.';
  }

  if (isAuthenticationError(error)) {
    return 'Your session has expired. Please log in again.';
  }

  if (isAuthorizationError(error)) {
    return 'You do not have permission to perform this action.';
  }

  if (isApiError(error)) {
    switch (error.status) {
      case 400:
        return 'Invalid request. Please check your input and try again.';
      case 404:
        return 'The requested resource could not be found.';
      case 409:
        return 'This action conflicts with existing data. Please refresh and try again.';
      case 429:
        return 'Too many requests. Please wait a moment and try again.';
      case 500:
        return 'A server error occurred. Please try again later.';
      case 503:
        return 'The service is temporarily unavailable. Please try again later.';
      default:
        return error.message || 'An error occurred. Please try again.';
    }
  }

  if (isValidationError(error)) {
    return error.message || 'Please correct the form errors and try again.';
  }

  const message = getErrorMessage(error);
  
  // Common error patterns
  if (message.toLowerCase().includes('timeout')) {
    return 'The request timed out. Please try again.';
  }
  
  if (message.toLowerCase().includes('cors')) {
    return 'There was a problem connecting to the server. Please try again.';
  }

  return message || 'An unexpected error occurred. Please try again.';
};

/**
 * Error logging utilities
 */
export interface ErrorLog {
  message: string;
  stack?: string;
  details: Record<string, any>;
  timestamp: string;
  userAgent?: string;
  url?: string;
  userId?: string;
}

export const createErrorLog = (
  error: unknown,
  context: Record<string, any> = {}
): ErrorLog => {
  const message = getErrorMessage(error);
  const details = getErrorDetails(error);
  
  return {
    message,
    stack: error instanceof Error ? error.stack : undefined,
    details: { ...details, ...context },
    timestamp: new Date().toISOString(),
    userAgent: navigator.userAgent,
    url: window.location.href,
  };
};

export const logError = (
  error: unknown,
  context: Record<string, any> = {},
  level: 'error' | 'warn' | 'info' = 'error'
) => {
  const errorLog = createErrorLog(error, context);
  
  // Log to console in development
  if (import.meta.env.DEV) {
    console[level]('Error logged:', errorLog);
  }
  
  // In production, you would send this to your logging service
  if (import.meta.env.PROD) {
    // TODO: Send to logging service (e.g., Sentry, LogRocket, etc.)
    // Example: sendToLoggingService(errorLog);
  }
  
  return errorLog;
};

/**
 * Error retry utilities
 */
export interface RetryOptions {
  maxAttempts: number;
  delay: number;
  backoff: 'linear' | 'exponential';
  retryCondition?: (error: unknown) => boolean;
}

export const defaultRetryCondition = (error: unknown): boolean => {
  if (isNetworkError(error) && error.retryable) return true;
  if (isApiError(error)) {
    // Retry on server errors and rate limiting
    return error.status >= 500 || error.status === 429;
  }
  return false;
};

export const withRetry = async <T>(
  operation: () => Promise<T>,
  options: Partial<RetryOptions> = {}
): Promise<T> => {
  const {
    maxAttempts = 3,
    delay = 1000,
    backoff = 'exponential',
    retryCondition = defaultRetryCondition,
  } = options;

  let lastError: unknown;
  
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      
      if (attempt === maxAttempts || !retryCondition(error)) {
        throw error;
      }
      
      const waitTime = backoff === 'exponential' 
        ? delay * Math.pow(2, attempt - 1)
        : delay * attempt;
      
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }
  }
  
  throw lastError;
};

/**
 * Global error handler
 */
export const setupGlobalErrorHandlers = () => {
  // Handle unhandled promise rejections
  window.addEventListener('unhandledrejection', (event) => {
    logError(event.reason, { type: 'unhandledrejection' });
    
    // Prevent the default browser behavior (logging to console)
    if (import.meta.env.PROD) {
      event.preventDefault();
    }
  });

  // Handle uncaught errors
  window.addEventListener('error', (event) => {
    logError(event.error, { 
      type: 'uncaughterror',
      filename: event.filename,
      lineno: event.lineno,
      colno: event.colno,
    });
  });

  // Handle resource loading errors
  window.addEventListener('error', (event) => {
    if (event.target && event.target !== window) {
      const target = event.target as HTMLElement;
      logError(
        new Error(`Resource failed to load: ${target.tagName}`),
        {
          type: 'resourceerror',
          src: (target as any).src || (target as any).href,
          tagName: target.tagName,
        }
      );
    }
  }, true);
};

/**
 * Error recovery utilities
 */
export const createErrorRecovery = () => {
  const errorHistory: ErrorLog[] = [];
  
  return {
    recordError: (error: unknown, context: Record<string, any> = {}) => {
      const errorLog = createErrorLog(error, context);
      errorHistory.push(errorLog);
      
      // Keep only the last 50 errors
      if (errorHistory.length > 50) {
        errorHistory.shift();
      }
      
      return errorLog;
    },
    
    getErrorHistory: () => [...errorHistory],
    
    clearHistory: () => {
      errorHistory.length = 0;
    },
    
    getRecurringErrors: (timeWindow: number = 5 * 60 * 1000) => {
      const cutoff = Date.now() - timeWindow;
      const recentErrors = errorHistory.filter(
        error => Date.parse(error.timestamp) > cutoff
      );
      
      const errorCounts = recentErrors.reduce((acc, error) => {
        acc[error.message] = (acc[error.message] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);
      
      return Object.entries(errorCounts)
        .filter(([, count]) => count > 1)
        .map(([message, count]) => ({ message, count }));
    },
  };
};