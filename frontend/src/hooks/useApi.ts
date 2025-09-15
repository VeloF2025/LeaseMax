// 🟢 WORKING: Generic API hook for common API operations

import { useCallback, useState } from 'react';
import { useQuery, useMutation, useQueryClient, type UseQueryOptions, type UseMutationOptions } from '@tanstack/react-query';
import { useSnackbar } from 'notistack';
import { getErrorMessage, getUserFriendlyMessage, isApiError, isNetworkError, withRetry } from '@/utils/errors';

/**
 * Generic API state interface
 */
export interface ApiState<T = any> {
  data: T | null;
  isLoading: boolean;
  error: string | null;
  isSuccess: boolean;
  isError: boolean;
}

/**
 * API hook options
 */
export interface UseApiOptions {
  showSuccessMessage?: boolean;
  showErrorMessage?: boolean;
  retryOnError?: boolean;
  retryAttempts?: number;
}

/**
 * Custom hook for API operations
 */
export const useApi = <TData = any, TError = any>(
  queryKey: string[],
  queryFn: () => Promise<TData>,
  options: UseQueryOptions<TData, TError> & UseApiOptions = {}
) => {
  const {
    showSuccessMessage = false,
    showErrorMessage = true,
    retryOnError = true,
    retryAttempts = 3,
    ...queryOptions
  } = options;

  const { enqueueSnackbar } = useSnackbar();

  const query = useQuery({
    queryKey,
    queryFn: retryOnError 
      ? () => withRetry(queryFn, { maxAttempts: retryAttempts })
      : queryFn,
    ...queryOptions,
    onSuccess: (data) => {
      if (showSuccessMessage) {
        enqueueSnackbar('Data loaded successfully', { variant: 'success' });
      }
      queryOptions.onSuccess?.(data);
    },
    onError: (error) => {
      if (showErrorMessage) {
        const message = getUserFriendlyMessage(error);
        enqueueSnackbar(message, { variant: 'error' });
      }
      queryOptions.onError?.(error);
    },
  } as UseQueryOptions<TData, TError>);

  return {
    ...query,
    state: {
      data: query.data || null,
      isLoading: query.isLoading,
      error: query.error ? getErrorMessage(query.error) : null,
      isSuccess: query.isSuccess,
      isError: query.isError,
    } as ApiState<TData>,
  };
};

/**
 * Custom hook for API mutations
 */
export const useApiMutation = <TData = any, TVariables = any, TError = any>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  options: UseMutationOptions<TData, TError, TVariables> & UseApiOptions = {}
) => {
  const {
    showSuccessMessage = true,
    showErrorMessage = true,
    retryOnError = false,
    retryAttempts = 2,
    ...mutationOptions
  } = options;

  const { enqueueSnackbar } = useSnackbar();
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: retryOnError 
      ? (variables: TVariables) => withRetry(() => mutationFn(variables), { maxAttempts: retryAttempts })
      : mutationFn,
    ...mutationOptions,
    onSuccess: (data, variables, context) => {
      if (showSuccessMessage) {
        enqueueSnackbar('Operation completed successfully', { variant: 'success' });
      }
      mutationOptions.onSuccess?.(data, variables, context);
    },
    onError: (error, variables, context) => {
      if (showErrorMessage) {
        const message = getUserFriendlyMessage(error);
        enqueueSnackbar(message, { variant: 'error' });
      }
      mutationOptions.onError?.(error, variables, context);
    },
  });

  const mutateWithInvalidation = useCallback(
    async (variables: TVariables, invalidateQueries?: string[][]) => {
      try {
        const result = await mutation.mutateAsync(variables);
        
        // Invalidate specified queries
        if (invalidateQueries) {
          await Promise.all(
            invalidateQueries.map(queryKey => 
              queryClient.invalidateQueries({ queryKey })
            )
          );
        }
        
        return result;
      } catch (error) {
        throw error;
      }
    },
    [mutation.mutateAsync, queryClient]
  );

  return {
    ...mutation,
    mutateWithInvalidation,
    state: {
      data: mutation.data || null,
      isLoading: mutation.isPending,
      error: mutation.error ? getErrorMessage(mutation.error) : null,
      isSuccess: mutation.isSuccess,
      isError: mutation.isError,
    } as ApiState<TData>,
  };
};

/**
 * Custom hook for paginated API calls
 */
export interface PaginatedApiOptions<TData> extends UseApiOptions {
  pageSize?: number;
  initialPage?: number;
  keepPreviousData?: boolean;
}

export interface PaginatedResponse<T> {
  results: T[];
  count: number;
  next: string | null;
  previous: string | null;
  pageSize: number;
  currentPage: number;
  totalPages: number;
}

export const usePaginatedApi = <TData = any>(
  queryKey: string[],
  queryFn: (page: number, pageSize: number) => Promise<PaginatedResponse<TData>>,
  options: PaginatedApiOptions<TData> = {}
) => {
  const {
    pageSize = 20,
    initialPage = 1,
    keepPreviousData = true,
    ...apiOptions
  } = options;

  const [currentPage, setCurrentPage] = useState(initialPage);

  const query = useApi(
    [...queryKey, 'paginated', currentPage, pageSize],
    () => queryFn(currentPage, pageSize),
    {
      ...apiOptions,
      keepPreviousData,
    }
  );

  const goToPage = useCallback((page: number) => {
    setCurrentPage(page);
  }, []);

  const nextPage = useCallback(() => {
    if (query.data && query.data.next) {
      setCurrentPage(prev => prev + 1);
    }
  }, [query.data]);

  const previousPage = useCallback(() => {
    if (query.data && query.data.previous && currentPage > 1) {
      setCurrentPage(prev => prev - 1);
    }
  }, [query.data, currentPage]);

  const goToFirstPage = useCallback(() => {
    setCurrentPage(1);
  }, []);

  const goToLastPage = useCallback(() => {
    if (query.data && query.data.totalPages) {
      setCurrentPage(query.data.totalPages);
    }
  }, [query.data]);

  return {
    ...query,
    pagination: {
      currentPage,
      pageSize,
      totalPages: query.data?.totalPages || 0,
      totalCount: query.data?.count || 0,
      hasNext: !!query.data?.next,
      hasPrevious: !!query.data?.previous,
      goToPage,
      nextPage,
      previousPage,
      goToFirstPage,
      goToLastPage,
    },
  };
};

/**
 * Custom hook for infinite scroll API calls
 */
export const useInfiniteApi = <TData = any>(
  queryKey: string[],
  queryFn: (page: number, pageSize: number) => Promise<PaginatedResponse<TData>>,
  options: PaginatedApiOptions<TData> = {}
) => {
  const { pageSize = 20, ...apiOptions } = options;
  
  const [allData, setAllData] = useState<TData[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);

  const query = useApi(
    [...queryKey, 'infinite', currentPage, pageSize],
    () => queryFn(currentPage, pageSize),
    {
      ...apiOptions,
      enabled: hasMore,
      onSuccess: (data) => {
        if (currentPage === 1) {
          setAllData(data.results);
        } else {
          setAllData(prev => [...prev, ...data.results]);
        }
        
        setHasMore(!!data.next);
        apiOptions.onSuccess?.(data);
      },
    }
  );

  const loadMore = useCallback(() => {
    if (hasMore && !query.isLoading) {
      setCurrentPage(prev => prev + 1);
    }
  }, [hasMore, query.isLoading]);

  const refresh = useCallback(() => {
    setAllData([]);
    setCurrentPage(1);
    setHasMore(true);
    query.refetch();
  }, [query.refetch]);

  return {
    ...query,
    data: allData,
    infinite: {
      hasMore,
      loadMore,
      refresh,
      totalLoaded: allData.length,
      isLoadingMore: query.isLoading && currentPage > 1,
    },
  };
};

/**
 * Custom hook for search API calls with debouncing
 */
export const useSearchApi = <TData = any>(
  queryKey: string[],
  searchFn: (query: string) => Promise<TData[]>,
  debounceMs: number = 300,
  options: UseApiOptions = {}
) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  // Debounce search query
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, debounceMs);

    return () => clearTimeout(timer);
  }, [searchQuery, debounceMs]);

  const query = useApi(
    [...queryKey, 'search', debouncedQuery],
    () => searchFn(debouncedQuery),
    {
      ...options,
      enabled: debouncedQuery.trim().length >= 2,
    }
  );

  const search = useCallback((query: string) => {
    setSearchQuery(query);
  }, []);

  const clearSearch = useCallback(() => {
    setSearchQuery('');
    setDebouncedQuery('');
  }, []);

  return {
    ...query,
    search: {
      query: searchQuery,
      debouncedQuery,
      search,
      clearSearch,
      isSearching: query.isLoading,
      hasResults: (query.data?.length ?? 0) > 0,
    },
  };
};

/**
 * Custom hook for batch operations
 */
export const useBatchApi = <TData = any, TItem = any>(
  batchFn: (items: TItem[]) => Promise<TData>,
  options: UseApiOptions = {}
) => {
  const [batchItems, setBatchItems] = useState<TItem[]>([]);

  const mutation = useApiMutation(batchFn, options);

  const addToBatch = useCallback((item: TItem) => {
    setBatchItems(prev => [...prev, item]);
  }, []);

  const removeFromBatch = useCallback((index: number) => {
    setBatchItems(prev => prev.filter((_, i) => i !== index));
  }, []);

  const clearBatch = useCallback(() => {
    setBatchItems([]);
  }, []);

  const executeBatch = useCallback(async () => {
    if (batchItems.length > 0) {
      try {
        const result = await mutation.mutateAsync(batchItems);
        clearBatch();
        return result;
      } catch (error) {
        throw error;
      }
    }
  }, [batchItems, mutation.mutateAsync, clearBatch]);

  return {
    ...mutation,
    batch: {
      items: batchItems,
      count: batchItems.length,
      addToBatch,
      removeFromBatch,
      clearBatch,
      executeBatch,
      isEmpty: batchItems.length === 0,
    },
  };
};