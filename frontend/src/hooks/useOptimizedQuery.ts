// Optimized data fetching hooks with caching, pagination, and performance optimizations
import { 
  useQuery, 
  useInfiniteQuery, 
  useMutation, 
  useQueryClient,
  UseQueryOptions, 
  UseInfiniteQueryOptions 
} from '@tanstack/react-query';
import React, { useMemo, useCallback, useRef, useEffect } from 'react';
import { useDebounce } from './usePerformance';

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface OptimizedQueryOptions<T> extends Omit<UseQueryOptions<T>, 'queryKey' | 'queryFn'> {
  // Enhanced caching options
  staleTime?: number;
  cacheTime?: number;
  refetchOnWindowFocus?: boolean;
  refetchOnMount?: boolean;
  
  // Performance options
  keepPreviousData?: boolean;
  suspense?: boolean;
  
  // Background update options
  refetchInterval?: number;
  refetchIntervalInBackground?: boolean;
}

export interface PaginatedQueryOptions<T> {
  pageSize?: number;
  initialPage?: number;
  searchQuery?: string;
  searchDebounceMs?: number;
  sortBy?: string;
  sortDirection?: 'asc' | 'desc';
  filters?: Record<string, any>;
  
  // Performance options
  staleTime?: number;
  cacheTime?: number;
  keepPreviousData?: boolean;
  
  // Prefetching
  prefetchNextPage?: boolean;
  prefetchPreviousPage?: boolean;
}

export interface InfiniteQueryOptions<T> {
  pageSize?: number;
  searchQuery?: string;
  searchDebounceMs?: number;
  filters?: Record<string, any>;
  
  // Performance options
  staleTime?: number;
  cacheTime?: number;
  
  // Infinite scroll options
  getNextPageParam?: (lastPage: PaginatedResponse<T>, pages: PaginatedResponse<T>[]) => number | undefined;
  getPreviousPageParam?: (firstPage: PaginatedResponse<T>, pages: PaginatedResponse<T>[]) => number | undefined;
}

// Optimized single resource query with smart caching
export const useOptimizedQuery = <T>(
  queryKey: (string | number | object)[],
  queryFn: () => Promise<T>,
  options: OptimizedQueryOptions<T> = {}
) => {
  const {
    staleTime = 5 * 60 * 1000, // 5 minutes
    cacheTime = 10 * 60 * 1000, // 10 minutes
    refetchOnWindowFocus = false,
    refetchOnMount = true,
    keepPreviousData = true,
    suspense = false,
    refetchInterval,
    refetchIntervalInBackground = false,
    ...queryOptions
  } = options;

  return useQuery({
    queryKey,
    queryFn,
    staleTime,
    cacheTime,
    refetchOnWindowFocus,
    refetchOnMount,
    keepPreviousData,
    suspense,
    refetchInterval,
    refetchIntervalInBackground,
    // Optimize network calls
    retry: (failureCount, error: any) => {
      // Don't retry on 4xx errors
      if (error?.status >= 400 && error?.status < 500) return false;
      return failureCount < 3;
    },
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
    ...queryOptions,
  });
};

// Optimized paginated query with smart prefetching
export const usePaginatedQuery = <T>(
  baseQueryKey: (string | number)[],
  queryFn: (params: {
    page: number;
    pageSize: number;
    search?: string;
    sortBy?: string;
    sortDirection?: string;
    filters?: Record<string, any>;
  }) => Promise<PaginatedResponse<T>>,
  options: PaginatedQueryOptions<T> = {}
) => {
  const {
    pageSize = 20,
    initialPage = 1,
    searchQuery = '',
    searchDebounceMs = 300,
    sortBy,
    sortDirection = 'asc',
    filters = {},
    staleTime = 2 * 60 * 1000, // 2 minutes for paginated data
    cacheTime = 5 * 60 * 1000, // 5 minutes
    keepPreviousData = true,
    prefetchNextPage = true,
    prefetchPreviousPage = false,
  } = options;

  const [currentPage, setCurrentPage] = React.useState(initialPage);
  const debouncedSearchQuery = useDebounce(searchQuery, searchDebounceMs);
  
  const queryKey = useMemo(
    () => [
      ...baseQueryKey,
      'paginated',
      {
        page: currentPage,
        pageSize,
        search: debouncedSearchQuery,
        sortBy,
        sortDirection,
        filters,
      },
    ],
    [baseQueryKey, currentPage, pageSize, debouncedSearchQuery, sortBy, sortDirection, filters]
  );

  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey,
    queryFn: () => queryFn({
      page: currentPage,
      pageSize,
      search: debouncedSearchQuery,
      sortBy,
      sortDirection,
      filters,
    }),
    staleTime,
    cacheTime,
    keepPreviousData,
    retry: 2,
  });

  // Prefetch adjacent pages
  useEffect(() => {
    if (!query.data) return;

    const { hasNextPage, hasPreviousPage } = query.data;

    if (prefetchNextPage && hasNextPage) {
      const nextPageQueryKey = [
        ...baseQueryKey,
        'paginated',
        {
          page: currentPage + 1,
          pageSize,
          search: debouncedSearchQuery,
          sortBy,
          sortDirection,
          filters,
        },
      ];

      queryClient.prefetchQuery({
        queryKey: nextPageQueryKey,
        queryFn: () => queryFn({
          page: currentPage + 1,
          pageSize,
          search: debouncedSearchQuery,
          sortBy,
          sortDirection,
          filters,
        }),
        staleTime,
      });
    }

    if (prefetchPreviousPage && hasPreviousPage && currentPage > 1) {
      const prevPageQueryKey = [
        ...baseQueryKey,
        'paginated',
        {
          page: currentPage - 1,
          pageSize,
          search: debouncedSearchQuery,
          sortBy,
          sortDirection,
          filters,
        },
      ];

      queryClient.prefetchQuery({
        queryKey: prevPageQueryKey,
        queryFn: () => queryFn({
          page: currentPage - 1,
          pageSize,
          search: debouncedSearchQuery,
          sortBy,
          sortDirection,
          filters,
        }),
        staleTime,
      });
    }
  }, [
    query.data,
    queryClient,
    baseQueryKey,
    currentPage,
    pageSize,
    debouncedSearchQuery,
    sortBy,
    sortDirection,
    filters,
    prefetchNextPage,
    prefetchPreviousPage,
    staleTime,
    queryFn,
  ]);

  const goToPage = useCallback((page: number) => {
    setCurrentPage(page);
  }, []);

  const nextPage = useCallback(() => {
    if (query.data?.hasNextPage) {
      setCurrentPage(prev => prev + 1);
    }
  }, [query.data?.hasNextPage]);

  const previousPage = useCallback(() => {
    if (query.data?.hasPreviousPage) {
      setCurrentPage(prev => prev - 1);
    }
  }, [query.data?.hasPreviousPage]);

  return {
    ...query,
    currentPage,
    goToPage,
    nextPage,
    previousPage,
    setCurrentPage,
  };
};

// Optimized infinite query for long lists
export const useInfiniteOptimizedQuery = <T>(
  baseQueryKey: (string | number)[],
  queryFn: (params: {
    pageParam: number;
    pageSize: number;
    search?: string;
    filters?: Record<string, any>;
  }) => Promise<PaginatedResponse<T>>,
  options: InfiniteQueryOptions<T> = {}
) => {
  const {
    pageSize = 20,
    searchQuery = '',
    searchDebounceMs = 300,
    filters = {},
    staleTime = 2 * 60 * 1000,
    cacheTime = 5 * 60 * 1000,
    getNextPageParam,
    getPreviousPageParam,
  } = options;

  const debouncedSearchQuery = useDebounce(searchQuery, searchDebounceMs);

  const queryKey = useMemo(
    () => [
      ...baseQueryKey,
      'infinite',
      {
        pageSize,
        search: debouncedSearchQuery,
        filters,
      },
    ],
    [baseQueryKey, pageSize, debouncedSearchQuery, filters]
  );

  return useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam = 1 }) => queryFn({
      pageParam,
      pageSize,
      search: debouncedSearchQuery,
      filters,
    }),
    staleTime,
    cacheTime,
    getNextPageParam: getNextPageParam || ((lastPage) => {
      return lastPage.hasNextPage ? lastPage.page + 1 : undefined;
    }),
    getPreviousPageParam: getPreviousPageParam || ((firstPage) => {
      return firstPage.hasPreviousPage ? firstPage.page - 1 : undefined;
    }),
    retry: 2,
  });
};

// Hook for optimized search queries
export const useSearchQuery = <T>(
  baseQueryKey: (string | number)[],
  searchFn: (query: string, filters?: Record<string, any>) => Promise<T[]>,
  searchQuery: string,
  options: {
    debounceMs?: number;
    minQueryLength?: number;
    maxResults?: number;
    filters?: Record<string, any>;
    staleTime?: number;
  } = {}
) => {
  const {
    debounceMs = 300,
    minQueryLength = 2,
    maxResults = 100,
    filters = {},
    staleTime = 1 * 60 * 1000, // 1 minute for search results
  } = options;

  const debouncedSearchQuery = useDebounce(searchQuery, debounceMs);
  const shouldSearch = debouncedSearchQuery.length >= minQueryLength;

  const queryKey = useMemo(
    () => shouldSearch ? [
      ...baseQueryKey,
      'search',
      {
        query: debouncedSearchQuery,
        filters,
        maxResults,
      },
    ] : [],
    [baseQueryKey, debouncedSearchQuery, filters, maxResults, shouldSearch]
  );

  return useQuery({
    queryKey,
    queryFn: shouldSearch ? () => searchFn(debouncedSearchQuery, filters) : undefined,
    enabled: shouldSearch,
    staleTime,
    retry: 1, // Less aggressive retry for search
  });
};

// Hook for optimized mutations with optimistic updates
export const useOptimizedMutation = <TData, TVariables>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  options: {
    onSuccess?: (data: TData, variables: TVariables) => void;
    onError?: (error: any, variables: TVariables) => void;
    invalidateQueries?: (string | number)[][];
    optimisticUpdate?: (variables: TVariables) => void;
    rollback?: (error: any, variables: TVariables) => void;
  } = {}
) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    onMutate: async (variables) => {
      // Optimistic update
      options.optimisticUpdate?.(variables);
      
      // Cancel outgoing refetches
      if (options.invalidateQueries) {
        await Promise.all(
          options.invalidateQueries.map(queryKey =>
            queryClient.cancelQueries({ queryKey })
          )
        );
      }
    },
    onSuccess: (data, variables) => {
      // Invalidate and refetch
      if (options.invalidateQueries) {
        options.invalidateQueries.forEach(queryKey => {
          queryClient.invalidateQueries({ queryKey });
        });
      }
      
      options.onSuccess?.(data, variables);
    },
    onError: (error, variables, context) => {
      // Rollback optimistic update
      options.rollback?.(error, variables);
      
      options.onError?.(error, variables);
    },
    retry: 1,
  });
};