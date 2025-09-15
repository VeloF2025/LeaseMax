import React from 'react';
import { renderHook, waitFor, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SnackbarProvider } from 'notistack';
import {
  useApi,
  useApiMutation,
  usePaginatedApi,
  useInfiniteApi,
  useSearchApi,
  useBatchApi,
} from '../useApi';

// Mock error utilities
vi.mock('@/utils/errors', () => ({
  getErrorMessage: vi.fn((error) => error?.message || 'Unknown error'),
  getUserFriendlyMessage: vi.fn((error) => error?.message || 'Something went wrong'),
  isApiError: vi.fn(() => false),
  isNetworkError: vi.fn(() => false),
  withRetry: vi.fn((fn) => fn()),
}));

// Mock notistack
const mockEnqueueSnackbar = vi.fn();

vi.mock('notistack', async () => {
  const actual = await vi.importActual('notistack');
  return {
    ...actual,
    useSnackbar: () => ({
      enqueueSnackbar: mockEnqueueSnackbar,
    }),
  };
});

// Test wrapper with providers
const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
      mutations: {
        retry: false,
      },
    },
  });

  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <SnackbarProvider>
        {children}
      </SnackbarProvider>
    </QueryClientProvider>
  );
};

describe('API Hooks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('useApi', () => {
    it('should fetch data successfully', async () => {
      const mockData = { id: 1, name: 'Test' };
      const queryFn = vi.fn().mockResolvedValue(mockData);

      const { result } = renderHook(
        () => useApi(['test'], queryFn),
        { wrapper: createWrapper() }
      );

      expect(result.current.isLoading).toBe(true);

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toEqual(mockData);
      expect(result.current.state.data).toEqual(mockData);
      expect(result.current.state.isLoading).toBe(false);
      expect(result.current.state.error).toBeNull();
    });

    it('should handle errors', async () => {
      const mockError = new Error('API Error');
      const queryFn = vi.fn().mockRejectedValue(mockError);

      const { result } = renderHook(
        () => useApi(['test'], queryFn),
        { wrapper: createWrapper() }
      );

      await waitFor(() => {
        expect(result.current.isError).toBe(true);
      });

      expect(result.current.state.error).toBe('API Error');
      expect(mockEnqueueSnackbar).toHaveBeenCalledWith('API Error', { variant: 'error' });
    });

    it('should show success message when enabled', async () => {
      const mockData = { id: 1, name: 'Test' };
      const queryFn = vi.fn().mockResolvedValue(mockData);

      renderHook(
        () => useApi(['test'], queryFn, { showSuccessMessage: true }),
        { wrapper: createWrapper() }
      );

      await waitFor(() => {
        expect(mockEnqueueSnackbar).toHaveBeenCalledWith(
          'Data loaded successfully',
          { variant: 'success' }
        );
      });
    });

    it('should not show error message when disabled', async () => {
      const mockError = new Error('API Error');
      const queryFn = vi.fn().mockRejectedValue(mockError);

      renderHook(
        () => useApi(['test'], queryFn, { showErrorMessage: false }),
        { wrapper: createWrapper() }
      );

      await waitFor(() => {
        expect(mockEnqueueSnackbar).not.toHaveBeenCalled();
      });
    });
  });

  describe('useApiMutation', () => {
    it('should execute mutation successfully', async () => {
      const mockData = { id: 1, name: 'Created' };
      const mutationFn = vi.fn().mockResolvedValue(mockData);

      const { result } = renderHook(
        () => useApiMutation(mutationFn),
        { wrapper: createWrapper() }
      );

      act(() => {
        result.current.mutate('test-input');
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toEqual(mockData);
      expect(mutationFn).toHaveBeenCalledWith('test-input');
      expect(mockEnqueueSnackbar).toHaveBeenCalledWith(
        'Operation completed successfully',
        { variant: 'success' }
      );
    });

    it('should handle mutation errors', async () => {
      const mockError = new Error('Mutation Error');
      const mutationFn = vi.fn().mockRejectedValue(mockError);

      const { result } = renderHook(
        () => useApiMutation(mutationFn),
        { wrapper: createWrapper() }
      );

      act(() => {
        result.current.mutate('test-input');
      });

      await waitFor(() => {
        expect(result.current.isError).toBe(true);
      });

      expect(result.current.state.error).toBe('Mutation Error');
      expect(mockEnqueueSnackbar).toHaveBeenCalledWith('Mutation Error', { variant: 'error' });
    });

    it('should execute mutation with invalidation', async () => {
      const mockData = { id: 1, name: 'Updated' };
      const mutationFn = vi.fn().mockResolvedValue(mockData);

      const { result } = renderHook(
        () => useApiMutation(mutationFn),
        { wrapper: createWrapper() }
      );

      await act(async () => {
        await result.current.mutateWithInvalidation('test-input', [['users'], ['posts']]);
      });

      expect(mutationFn).toHaveBeenCalledWith('test-input');
      expect(result.current.data).toEqual(mockData);
    });
  });

  describe('usePaginatedApi', () => {
    const mockPaginatedResponse = {
      results: [{ id: 1 }, { id: 2 }],
      count: 10,
      next: 'next-url',
      previous: null,
      pageSize: 2,
      currentPage: 1,
      totalPages: 5,
    };

    it('should handle paginated data', async () => {
      const queryFn = vi.fn().mockResolvedValue(mockPaginatedResponse);

      const { result } = renderHook(
        () => usePaginatedApi(['paginated'], queryFn),
        { wrapper: createWrapper() }
      );

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.pagination.currentPage).toBe(1);
      expect(result.current.pagination.totalPages).toBe(5);
      expect(result.current.pagination.hasNext).toBe(true);
      expect(result.current.pagination.hasPrevious).toBe(false);
      expect(queryFn).toHaveBeenCalledWith(1, 20);
    });

    it('should navigate pages', async () => {
      const queryFn = vi.fn().mockResolvedValue(mockPaginatedResponse);

      const { result } = renderHook(
        () => usePaginatedApi(['paginated'], queryFn),
        { wrapper: createWrapper() }
      );

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      act(() => {
        result.current.pagination.goToPage(3);
      });

      expect(queryFn).toHaveBeenCalledWith(3, 20);

      act(() => {
        result.current.pagination.nextPage();
      });

      expect(queryFn).toHaveBeenCalledWith(4, 20);

      act(() => {
        result.current.pagination.previousPage();
      });

      expect(queryFn).toHaveBeenCalledWith(3, 20);

      act(() => {
        result.current.pagination.goToFirstPage();
      });

      expect(queryFn).toHaveBeenCalledWith(1, 20);

      act(() => {
        result.current.pagination.goToLastPage();
      });

      expect(queryFn).toHaveBeenCalledWith(5, 20);
    });
  });

  describe('useInfiniteApi', () => {
    const mockPage1 = {
      results: [{ id: 1 }, { id: 2 }],
      count: 4,
      next: 'page2',
      previous: null,
      pageSize: 2,
      currentPage: 1,
      totalPages: 2,
    };

    const mockPage2 = {
      results: [{ id: 3 }, { id: 4 }],
      count: 4,
      next: null,
      previous: 'page1',
      pageSize: 2,
      currentPage: 2,
      totalPages: 2,
    };

    it('should load infinite data', async () => {
      const queryFn = vi.fn()
        .mockResolvedValueOnce(mockPage1)
        .mockResolvedValueOnce(mockPage2);

      const { result } = renderHook(
        () => useInfiniteApi(['infinite'], queryFn),
        { wrapper: createWrapper() }
      );

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toEqual([{ id: 1 }, { id: 2 }]);
      expect(result.current.infinite.hasMore).toBe(true);
      expect(result.current.infinite.totalLoaded).toBe(2);

      // Load more
      act(() => {
        result.current.infinite.loadMore();
      });

      await waitFor(() => {
        expect(result.current.data).toEqual([
          { id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }
        ]);
      });

      expect(result.current.infinite.hasMore).toBe(false);
      expect(result.current.infinite.totalLoaded).toBe(4);
    });

    it('should refresh infinite data', async () => {
      const queryFn = vi.fn().mockResolvedValue(mockPage1);

      const { result } = renderHook(
        () => useInfiniteApi(['infinite'], queryFn),
        { wrapper: createWrapper() }
      );

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toEqual([{ id: 1 }, { id: 2 }]);

      // Refresh
      act(() => {
        result.current.infinite.refresh();
      });

      expect(result.current.data).toEqual([]);
    });
  });

  describe('useSearchApi', () => {
    it('should debounce search queries', async () => {
      vi.useFakeTimers();
      const searchFn = vi.fn().mockResolvedValue([{ id: 1, name: 'Result' }]);

      const { result } = renderHook(
        () => useSearchApi(['search'], searchFn, 300),
        { wrapper: createWrapper() }
      );

      // Initial state
      expect(result.current.search.query).toBe('');
      expect(result.current.search.debouncedQuery).toBe('');

      // Start searching
      act(() => {
        result.current.search.search('test');
      });

      expect(result.current.search.query).toBe('test');
      expect(result.current.search.debouncedQuery).toBe(''); // Not debounced yet

      // Fast forward debounce time
      act(() => {
        vi.advanceTimersByTime(300);
      });

      await waitFor(() => {
        expect(result.current.search.debouncedQuery).toBe('test');
      });

      await waitFor(() => {
        expect(searchFn).toHaveBeenCalledWith('test');
      });

      vi.useRealTimers();
    });

    it('should clear search', async () => {
      const searchFn = vi.fn().mockResolvedValue([]);

      const { result } = renderHook(
        () => useSearchApi(['search'], searchFn),
        { wrapper: createWrapper() }
      );

      act(() => {
        result.current.search.search('test');
      });

      expect(result.current.search.query).toBe('test');

      act(() => {
        result.current.search.clearSearch();
      });

      expect(result.current.search.query).toBe('');
      expect(result.current.search.debouncedQuery).toBe('');
    });
  });

  describe('useBatchApi', () => {
    it('should manage batch operations', async () => {
      const batchFn = vi.fn().mockResolvedValue({ success: true });

      const { result } = renderHook(
        () => useBatchApi(batchFn),
        { wrapper: createWrapper() }
      );

      // Initial state
      expect(result.current.batch.items).toEqual([]);
      expect(result.current.batch.count).toBe(0);
      expect(result.current.batch.isEmpty).toBe(true);

      // Add items to batch
      act(() => {
        result.current.batch.addToBatch({ id: 1 });
        result.current.batch.addToBatch({ id: 2 });
      });

      expect(result.current.batch.items).toEqual([{ id: 1 }, { id: 2 }]);
      expect(result.current.batch.count).toBe(2);
      expect(result.current.batch.isEmpty).toBe(false);

      // Remove item from batch
      act(() => {
        result.current.batch.removeFromBatch(0);
      });

      expect(result.current.batch.items).toEqual([{ id: 2 }]);
      expect(result.current.batch.count).toBe(1);

      // Execute batch
      await act(async () => {
        await result.current.batch.executeBatch();
      });

      expect(batchFn).toHaveBeenCalledWith([{ id: 2 }]);
      expect(result.current.batch.items).toEqual([]); // Cleared after execution

      // Clear batch
      act(() => {
        result.current.batch.addToBatch({ id: 3 });
      });

      expect(result.current.batch.count).toBe(1);

      act(() => {
        result.current.batch.clearBatch();
      });

      expect(result.current.batch.items).toEqual([]);
      expect(result.current.batch.isEmpty).toBe(true);
    });

    it('should not execute empty batch', async () => {
      const batchFn = vi.fn().mockResolvedValue({ success: true });

      const { result } = renderHook(
        () => useBatchApi(batchFn),
        { wrapper: createWrapper() }
      );

      await act(async () => {
        const result_promise = result.current.batch.executeBatch();
        expect(result_promise).toBeUndefined();
      });

      expect(batchFn).not.toHaveBeenCalled();
    });
  });
});