// 🟢 WORKING: Toast notification hook with enhanced features

import React, { useCallback } from 'react';
import { useSnackbar, SnackbarKey, VariantType } from 'notistack';
import { IconButton } from '@mui/material';
import { Close as CloseIcon } from '@mui/icons-material';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';

/**
 * Toast options interface
 */
export interface ToastOptions {
  variant?: VariantType;
  persist?: boolean;
  autoHideDuration?: number;
  preventDuplicate?: boolean;
  anchorOrigin?: {
    vertical: 'top' | 'bottom';
    horizontal: 'left' | 'center' | 'right';
  };
  action?: React.ReactNode;
}

/**
 * Enhanced toast hook
 */
export const useToast = () => {
  const { enqueueSnackbar, closeSnackbar } = useSnackbar();

  /**
   * Show a toast notification
   */
  const showToast = useCallback(
    (message: string, options: ToastOptions = {}): SnackbarKey => {
      const {
        variant = 'default',
        persist = false,
        autoHideDuration = 5000,
        preventDuplicate = true,
        anchorOrigin,
        action: customAction,
      } = options;

      // Default action with close button
      const action = customAction || ((key: SnackbarKey) => 
        React.createElement(IconButton, {
          size: 'small',
          'aria-label': 'close',
          color: 'inherit',
          onClick: () => closeSnackbar(key),
        }, React.createElement(CloseIcon, { fontSize: 'small' }))
      );

      return enqueueSnackbar(message, {
        variant,
        autoHideDuration: persist ? null : autoHideDuration,
        preventDuplicate,
        anchorOrigin,
        action,
      });
    },
    [enqueueSnackbar, closeSnackbar]
  );

  /**
   * Show success toast
   */
  const success = useCallback(
    (message: string, options: Omit<ToastOptions, 'variant'> = {}) => {
      return showToast(message, { ...options, variant: 'success' });
    },
    [showToast]
  );

  /**
   * Show error toast
   */
  const error = useCallback(
    (message: string, options: Omit<ToastOptions, 'variant'> = {}) => {
      return showToast(message, { 
        ...options, 
        variant: 'error',
        autoHideDuration: options.autoHideDuration || 7000,
      });
    },
    [showToast]
  );

  /**
   * Show warning toast
   */
  const warning = useCallback(
    (message: string, options: Omit<ToastOptions, 'variant'> = {}) => {
      return showToast(message, { 
        ...options, 
        variant: 'warning',
        autoHideDuration: options.autoHideDuration || 6000,
      });
    },
    [showToast]
  );

  /**
   * Show info toast
   */
  const info = useCallback(
    (message: string, options: Omit<ToastOptions, 'variant'> = {}) => {
      return showToast(message, { ...options, variant: 'info' });
    },
    [showToast]
  );

  /**
   * Show loading toast (persistent by default)
   */
  const loading = useCallback(
    (message: string = 'Loading...', options: Omit<ToastOptions, 'variant'> = {}) => {
      return showToast(message, { 
        ...options, 
        variant: 'info',
        persist: options.persist ?? true,
      });
    },
    [showToast]
  );

  /**
   * Close a specific toast
   */
  const close = useCallback(
    (key: SnackbarKey) => {
      closeSnackbar(key);
    },
    [closeSnackbar]
  );

  /**
   * Close all toasts
   */
  const closeAll = useCallback(() => {
    closeSnackbar();
  }, [closeSnackbar]);

  /**
   * Show promise-based toast (loading -> success/error)
   */
  const promise = useCallback(
    async <T>(
      promise: Promise<T>,
      options: {
        loading?: string;
        success?: string | ((data: T) => string);
        error?: string | ((error: any) => string);
        loadingOptions?: Omit<ToastOptions, 'variant'>;
        successOptions?: Omit<ToastOptions, 'variant'>;
        errorOptions?: Omit<ToastOptions, 'variant'>;
      } = {}
    ): Promise<T> => {
      const {
        loading: loadingMessage = 'Loading...',
        success: successMessage = 'Success!',
        error: errorMessage = 'An error occurred',
        loadingOptions = {},
        successOptions = {},
        errorOptions = {},
      } = options;

      // Show loading toast
      const loadingKey = loading(loadingMessage, loadingOptions);

      try {
        const result = await promise;
        
        // Close loading toast
        close(loadingKey);
        
        // Show success toast
        const message = typeof successMessage === 'function' 
          ? successMessage(result) 
          : successMessage;
        success(message, successOptions);
        
        return result;
      } catch (err) {
        // Close loading toast
        close(loadingKey);
        
        // Show error toast
        const message = typeof errorMessage === 'function' 
          ? errorMessage(err) 
          : errorMessage;
        error(message, errorOptions);
        
        throw err;
      }
    },
    [loading, success, error, close]
  );

  return {
    // Basic methods
    showToast,
    success,
    error,
    warning,
    info,
    loading,
    close,
    closeAll,

    // Advanced methods
    promise,

    // Aliases for convenience
    show: showToast,
    dismiss: close,
    dismissAll: closeAll,
  };
};

/**
 * Toast utility object for use outside of React components
 */
let toastUtils: ReturnType<typeof useToast> | null = null;

export const setToastUtils = (utils: ReturnType<typeof useToast>) => {
  toastUtils = utils;
};

export const toast = {
  success: (message: string, options?: Omit<ToastOptions, 'variant'>) => {
    if (toastUtils) {
      return toastUtils.success(message, options);
    }
    console.warn('Toast utils not initialized');
    return '';
  },
  error: (message: string, options?: Omit<ToastOptions, 'variant'>) => {
    if (toastUtils) {
      return toastUtils.error(message, options);
    }
    console.warn('Toast utils not initialized');
    return '';
  },
  warning: (message: string, options?: Omit<ToastOptions, 'variant'>) => {
    if (toastUtils) {
      return toastUtils.warning(message, options);
    }
    console.warn('Toast utils not initialized');
    return '';
  },
  info: (message: string, options?: Omit<ToastOptions, 'variant'>) => {
    if (toastUtils) {
      return toastUtils.info(message, options);
    }
    console.warn('Toast utils not initialized');
    return '';
  },
  loading: (message?: string, options?: Omit<ToastOptions, 'variant'>) => {
    if (toastUtils) {
      return toastUtils.loading(message, options);
    }
    console.warn('Toast utils not initialized');
    return '';
  },
};