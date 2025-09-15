import React from 'react';
import { renderHook } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SnackbarProvider } from 'notistack';
import { useToast, toast, setToastUtils } from '../useToast';

// Mock notistack
const mockEnqueueSnackbar = vi.fn();
const mockCloseSnackbar = vi.fn();

vi.mock('notistack', async () => {
  const actual = await vi.importActual('notistack');
  return {
    ...actual,
    useSnackbar: () => ({
      enqueueSnackbar: mockEnqueueSnackbar,
      closeSnackbar: mockCloseSnackbar,
    }),
  };
});

// Mock MUI components
vi.mock('@mui/material', () => ({
  IconButton: ({ children, onClick, ...props }: any) => (
    <button onClick={onClick} {...props}>
      {children}
    </button>
  ),
}));

vi.mock('@mui/icons-material', () => ({
  Close: () => <span>×</span>,
}));

// Mock LoadingSpinner
vi.mock('@/components/common/LoadingSpinner', () => ({
  LoadingSpinner: () => <div>Loading...</div>,
}));

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <SnackbarProvider>{children}</SnackbarProvider>
);

describe('useToast', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockEnqueueSnackbar.mockReturnValue('mock-key');
  });

  it('should provide toast methods', () => {
    const { result } = renderHook(() => useToast(), { wrapper });

    expect(typeof result.current.showToast).toBe('function');
    expect(typeof result.current.success).toBe('function');
    expect(typeof result.current.error).toBe('function');
    expect(typeof result.current.warning).toBe('function');
    expect(typeof result.current.info).toBe('function');
    expect(typeof result.current.loading).toBe('function');
    expect(typeof result.current.close).toBe('function');
    expect(typeof result.current.closeAll).toBe('function');
    expect(typeof result.current.promise).toBe('function');
  });

  describe('showToast', () => {
    it('should show toast with default options', () => {
      const { result } = renderHook(() => useToast(), { wrapper });

      result.current.showToast('Test message');

      expect(mockEnqueueSnackbar).toHaveBeenCalledWith('Test message', {
        variant: 'default',
        autoHideDuration: 5000,
        preventDuplicate: true,
        anchorOrigin: undefined,
        action: expect.any(Function),
      });
    });

    it('should show toast with custom options', () => {
      const { result } = renderHook(() => useToast(), { wrapper });

      result.current.showToast('Test message', {
        variant: 'success',
        persist: true,
        autoHideDuration: 3000,
        preventDuplicate: false,
        anchorOrigin: { vertical: 'top', horizontal: 'right' },
      });

      expect(mockEnqueueSnackbar).toHaveBeenCalledWith('Test message', {
        variant: 'success',
        autoHideDuration: null, // persist: true makes this null
        preventDuplicate: false,
        anchorOrigin: { vertical: 'top', horizontal: 'right' },
        action: expect.any(Function),
      });
    });

    it('should return snackbar key', () => {
      const { result } = renderHook(() => useToast(), { wrapper });

      const key = result.current.showToast('Test message');

      expect(key).toBe('mock-key');
    });
  });

  describe('variant methods', () => {
    it('should show success toast', () => {
      const { result } = renderHook(() => useToast(), { wrapper });

      result.current.success('Success message');

      expect(mockEnqueueSnackbar).toHaveBeenCalledWith('Success message', {
        variant: 'success',
        autoHideDuration: 5000,
        preventDuplicate: true,
        anchorOrigin: undefined,
        action: expect.any(Function),
      });
    });

    it('should show error toast with longer duration', () => {
      const { result } = renderHook(() => useToast(), { wrapper });

      result.current.error('Error message');

      expect(mockEnqueueSnackbar).toHaveBeenCalledWith('Error message', {
        variant: 'error',
        autoHideDuration: 7000,
        preventDuplicate: true,
        anchorOrigin: undefined,
        action: expect.any(Function),
      });
    });

    it('should show warning toast with custom duration', () => {
      const { result } = renderHook(() => useToast(), { wrapper });

      result.current.warning('Warning message');

      expect(mockEnqueueSnackbar).toHaveBeenCalledWith('Warning message', {
        variant: 'warning',
        autoHideDuration: 6000,
        preventDuplicate: true,
        anchorOrigin: undefined,
        action: expect.any(Function),
      });
    });

    it('should show info toast', () => {
      const { result } = renderHook(() => useToast(), { wrapper });

      result.current.info('Info message');

      expect(mockEnqueueSnackbar).toHaveBeenCalledWith('Info message', {
        variant: 'info',
        autoHideDuration: 5000,
        preventDuplicate: true,
        anchorOrigin: undefined,
        action: expect.any(Function),
      });
    });

    it('should show loading toast as persistent', () => {
      const { result } = renderHook(() => useToast(), { wrapper });

      result.current.loading('Loading message');

      expect(mockEnqueueSnackbar).toHaveBeenCalledWith('Loading message', {
        variant: 'info',
        autoHideDuration: null, // persistent
        preventDuplicate: true,
        anchorOrigin: undefined,
        action: expect.any(Function),
      });
    });

    it('should show loading toast with default message', () => {
      const { result } = renderHook(() => useToast(), { wrapper });

      result.current.loading();

      expect(mockEnqueueSnackbar).toHaveBeenCalledWith('Loading...', expect.any(Object));
    });
  });

  describe('close methods', () => {
    it('should close specific toast', () => {
      const { result } = renderHook(() => useToast(), { wrapper });

      result.current.close('test-key');

      expect(mockCloseSnackbar).toHaveBeenCalledWith('test-key');
    });

    it('should close all toasts', () => {
      const { result } = renderHook(() => useToast(), { wrapper });

      result.current.closeAll();

      expect(mockCloseSnackbar).toHaveBeenCalledWith();
    });

    it('should provide aliases for close methods', () => {
      const { result } = renderHook(() => useToast(), { wrapper });

      result.current.dismiss('test-key');
      result.current.dismissAll();

      expect(mockCloseSnackbar).toHaveBeenCalledWith('test-key');
      expect(mockCloseSnackbar).toHaveBeenCalledWith();
    });
  });

  describe('promise method', () => {
    it('should handle successful promise', async () => {
      const { result } = renderHook(() => useToast(), { wrapper });
      const mockPromise = Promise.resolve('success');

      const resultPromise = result.current.promise(mockPromise, {
        loading: 'Loading...',
        success: 'Done!',
        error: 'Failed!',
      });

      expect(mockEnqueueSnackbar).toHaveBeenCalledWith('Loading...', expect.objectContaining({
        variant: 'info',
        autoHideDuration: null,
      }));

      const promiseResult = await resultPromise;

      expect(promiseResult).toBe('success');
      expect(mockCloseSnackbar).toHaveBeenCalledWith('mock-key');
      expect(mockEnqueueSnackbar).toHaveBeenCalledWith('Done!', expect.objectContaining({
        variant: 'success',
      }));
    });

    it('should handle failed promise', async () => {
      const { result } = renderHook(() => useToast(), { wrapper });
      const mockError = new Error('Test error');
      const mockPromise = Promise.reject(mockError);

      try {
        await result.current.promise(mockPromise, {
          loading: 'Loading...',
          success: 'Done!',
          error: 'Failed!',
        });
      } catch (error) {
        expect(error).toBe(mockError);
      }

      expect(mockCloseSnackbar).toHaveBeenCalledWith('mock-key');
      expect(mockEnqueueSnackbar).toHaveBeenCalledWith('Failed!', expect.objectContaining({
        variant: 'error',
      }));
    });

    it('should handle function-based messages', async () => {
      const { result } = renderHook(() => useToast(), { wrapper });
      const mockPromise = Promise.resolve({ name: 'Test' });

      await result.current.promise(mockPromise, {
        success: (data) => `Created ${data.name}`,
        error: (err) => `Error: ${err.message}`,
      });

      expect(mockEnqueueSnackbar).toHaveBeenCalledWith('Created Test', expect.objectContaining({
        variant: 'success',
      }));
    });

    it('should use default messages when none provided', async () => {
      const { result } = renderHook(() => useToast(), { wrapper });
      const mockPromise = Promise.resolve('success');

      await result.current.promise(mockPromise);

      expect(mockEnqueueSnackbar).toHaveBeenCalledWith('Loading...', expect.any(Object));
      expect(mockEnqueueSnackbar).toHaveBeenCalledWith('Success!', expect.any(Object));
    });
  });

  describe('aliases', () => {
    it('should provide show alias for showToast', () => {
      const { result } = renderHook(() => useToast(), { wrapper });

      result.current.show('Test message');

      expect(mockEnqueueSnackbar).toHaveBeenCalledWith('Test message', expect.any(Object));
    });
  });
});

describe('toast utility object', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Reset toast utils
    setToastUtils(null as any);
  });

  it('should warn when not initialized', () => {
    const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    toast.success('Test message');

    expect(consoleSpy).toHaveBeenCalledWith('Toast utils not initialized');
    consoleSpy.mockRestore();
  });

  it('should work when initialized', () => {
    const mockToastUtils = {
      success: vi.fn().mockReturnValue('key'),
      error: vi.fn().mockReturnValue('key'),
      warning: vi.fn().mockReturnValue('key'),
      info: vi.fn().mockReturnValue('key'),
      loading: vi.fn().mockReturnValue('key'),
    };

    setToastUtils(mockToastUtils as any);

    toast.success('Success message');
    toast.error('Error message');
    toast.warning('Warning message');
    toast.info('Info message');
    toast.loading('Loading message');

    expect(mockToastUtils.success).toHaveBeenCalledWith('Success message', undefined);
    expect(mockToastUtils.error).toHaveBeenCalledWith('Error message', undefined);
    expect(mockToastUtils.warning).toHaveBeenCalledWith('Warning message', undefined);
    expect(mockToastUtils.info).toHaveBeenCalledWith('Info message', undefined);
    expect(mockToastUtils.loading).toHaveBeenCalledWith('Loading message', undefined);
  });

  it('should pass options to initialized utils', () => {
    const mockToastUtils = {
      success: vi.fn().mockReturnValue('key'),
    };

    setToastUtils(mockToastUtils as any);

    const options = { persist: true };
    toast.success('Success message', options);

    expect(mockToastUtils.success).toHaveBeenCalledWith('Success message', options);
  });
});