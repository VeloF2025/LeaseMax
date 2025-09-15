// 🟢 WORKING: Pagination hook for data tables and lists

import React, { useState, useCallback, useMemo } from 'react';

/**
 * Pagination configuration options
 */
export interface PaginationOptions {
  initialPage?: number;
  initialPageSize?: number;
  pageSizeOptions?: number[];
  totalCount?: number;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
}

/**
 * Pagination state and methods
 */
export interface PaginationState {
  // Current state
  currentPage: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  
  // Calculated values
  startIndex: number;
  endIndex: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  isFirstPage: boolean;
  isLastPage: boolean;
  
  // Actions
  setPage: (page: number) => void;
  setPageSize: (size: number) => void;
  nextPage: () => void;
  previousPage: () => void;
  firstPage: () => void;
  lastPage: () => void;
  
  // Utilities
  getPageNumbers: (maxVisible?: number) => (number | '...')[];
  reset: () => void;
}

/**
 * Custom hook for pagination logic
 */
export const usePagination = (options: PaginationOptions = {}): PaginationState => {
  const {
    initialPage = 1,
    initialPageSize = 20,
    totalCount = 0,
    onPageChange,
    onPageSizeChange,
  } = options;

  const [currentPage, setCurrentPage] = useState(initialPage);
  const [pageSize, setPageSizeState] = useState(initialPageSize);

  // Calculate derived values
  const totalPages = useMemo(() => {
    return Math.max(1, Math.ceil(totalCount / pageSize));
  }, [totalCount, pageSize]);

  const startIndex = useMemo(() => {
    return (currentPage - 1) * pageSize;
  }, [currentPage, pageSize]);

  const endIndex = useMemo(() => {
    return Math.min(startIndex + pageSize - 1, totalCount - 1);
  }, [startIndex, pageSize, totalCount]);

  const hasNextPage = useMemo(() => {
    return currentPage < totalPages;
  }, [currentPage, totalPages]);

  const hasPreviousPage = useMemo(() => {
    return currentPage > 1;
  }, [currentPage]);

  const isFirstPage = useMemo(() => {
    return currentPage === 1;
  }, [currentPage]);

  const isLastPage = useMemo(() => {
    return currentPage === totalPages;
  }, [currentPage, totalPages]);

  // Actions
  const setPage = useCallback(
    (page: number) => {
      const clampedPage = Math.max(1, Math.min(page, totalPages));
      if (clampedPage !== currentPage) {
        setCurrentPage(clampedPage);
        onPageChange?.(clampedPage);
      }
    },
    [currentPage, totalPages, onPageChange]
  );

  const setPageSize = useCallback(
    (size: number) => {
      const newSize = Math.max(1, size);
      if (newSize !== pageSize) {
        setPageSizeState(newSize);
        
        // Adjust current page to maintain position
        const currentStartIndex = (currentPage - 1) * pageSize;
        const newPage = Math.max(1, Math.floor(currentStartIndex / newSize) + 1);
        
        setCurrentPage(newPage);
        onPageSizeChange?.(newSize);
        onPageChange?.(newPage);
      }
    },
    [pageSize, currentPage, onPageSizeChange, onPageChange]
  );

  const nextPage = useCallback(() => {
    if (hasNextPage) {
      setPage(currentPage + 1);
    }
  }, [hasNextPage, currentPage, setPage]);

  const previousPage = useCallback(() => {
    if (hasPreviousPage) {
      setPage(currentPage - 1);
    }
  }, [hasPreviousPage, currentPage, setPage]);

  const firstPage = useCallback(() => {
    setPage(1);
  }, [setPage]);

  const lastPage = useCallback(() => {
    setPage(totalPages);
  }, [setPage, totalPages]);

  const reset = useCallback(() => {
    setCurrentPage(initialPage);
    setPageSizeState(initialPageSize);
    onPageChange?.(initialPage);
    onPageSizeChange?.(initialPageSize);
  }, [initialPage, initialPageSize, onPageChange, onPageSizeChange]);

  // Generate page numbers for pagination UI
  const getPageNumbers = useCallback(
    (maxVisible: number = 5): (number | '...')[] => {
      if (totalPages <= maxVisible) {
        return Array.from({ length: totalPages }, (_, i) => i + 1);
      }

      const pages: (number | '...')[] = [];
      const sidePages = Math.floor(maxVisible / 2);

      // Always show first page
      pages.push(1);

      if (currentPage <= sidePages + 2) {
        // Near the beginning
        for (let i = 2; i <= Math.min(maxVisible - 1, totalPages - 1); i++) {
          pages.push(i);
        }
        if (totalPages > maxVisible - 1) {
          pages.push('...');
        }
      } else if (currentPage >= totalPages - sidePages - 1) {
        // Near the end
        if (totalPages > maxVisible - 1) {
          pages.push('...');
        }
        for (let i = Math.max(totalPages - maxVisible + 2, 2); i <= totalPages - 1; i++) {
          pages.push(i);
        }
      } else {
        // In the middle
        pages.push('...');
        for (let i = currentPage - sidePages + 1; i <= currentPage + sidePages - 1; i++) {
          pages.push(i);
        }
        pages.push('...');
      }

      // Always show last page (if more than 1 page)
      if (totalPages > 1) {
        pages.push(totalPages);
      }

      return pages;
    },
    [currentPage, totalPages]
  );

  return {
    // Current state
    currentPage,
    pageSize,
    totalCount,
    totalPages,
    
    // Calculated values
    startIndex,
    endIndex,
    hasNextPage,
    hasPreviousPage,
    isFirstPage,
    isLastPage,
    
    // Actions
    setPage,
    setPageSize,
    nextPage,
    previousPage,
    firstPage,
    lastPage,
    
    // Utilities
    getPageNumbers,
    reset,
  };
};

/**
 * Hook for client-side pagination of data arrays
 */
export interface ClientPaginationOptions<T> {
  data: T[];
  initialPage?: number;
  initialPageSize?: number;
  pageSizeOptions?: number[];
}

export const useClientPagination = <T>(options: ClientPaginationOptions<T>) => {
  const { data, ...paginationOptions } = options;
  
  const pagination = usePagination({
    ...paginationOptions,
    totalCount: data.length,
  });

  const paginatedData = useMemo(() => {
    const start = pagination.startIndex;
    const end = start + pagination.pageSize;
    return data.slice(start, end);
  }, [data, pagination.startIndex, pagination.pageSize]);

  return {
    ...pagination,
    data: paginatedData,
    allData: data,
  };
};

/**
 * Hook for table pagination with sorting and filtering
 */
export interface TablePaginationOptions<T> {
  data: T[];
  initialPage?: number;
  initialPageSize?: number;
  pageSizeOptions?: number[];
  searchQuery?: string;
  searchFields?: (keyof T)[];
  sortBy?: keyof T;
  sortDirection?: 'asc' | 'desc';
  filters?: Record<string, any>;
}

export const useTablePagination = <T extends Record<string, any>>(
  options: TablePaginationOptions<T>
) => {
  const {
    data,
    searchQuery = '',
    searchFields = [],
    sortBy,
    sortDirection = 'asc',
    filters = {},
    ...paginationOptions
  } = options;

  // Filter and search data
  const filteredData = useMemo(() => {
    let result = data;

    // Apply filters
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') {
        result = result.filter(item => {
          const itemValue = item[key];
          if (Array.isArray(value)) {
            return value.includes(itemValue);
          }
          return itemValue === value;
        });
      }
    });

    // Apply search
    if (searchQuery && searchFields.length > 0) {
      const query = searchQuery.toLowerCase();
      result = result.filter(item =>
        searchFields.some(field => {
          const value = item[field];
          return value && value.toString().toLowerCase().includes(query);
        })
      );
    }

    return result;
  }, [data, filters, searchQuery, searchFields]);

  // Sort data
  const sortedData = useMemo(() => {
    if (!sortBy) return filteredData;

    return [...filteredData].sort((a, b) => {
      const aValue = a[sortBy];
      const bValue = b[sortBy];

      if (aValue < bValue) {
        return sortDirection === 'asc' ? -1 : 1;
      }
      if (aValue > bValue) {
        return sortDirection === 'asc' ? 1 : -1;
      }
      return 0;
    });
  }, [filteredData, sortBy, sortDirection]);

  const pagination = usePagination({
    ...paginationOptions,
    totalCount: sortedData.length,
  });

  const paginatedData = useMemo(() => {
    const start = pagination.startIndex;
    const end = start + pagination.pageSize;
    return sortedData.slice(start, end);
  }, [sortedData, pagination.startIndex, pagination.pageSize]);

  return {
    ...pagination,
    data: paginatedData,
    filteredData: sortedData,
    allData: data,
    filteredCount: sortedData.length,
  };
};

/**
 * Pagination utility functions
 */
export const paginationUtils = {
  /**
   * Calculate pagination info for display
   */
  getPaginationInfo: (currentPage: number, pageSize: number, totalCount: number) => {
    const start = Math.max(1, (currentPage - 1) * pageSize + 1);
    const end = Math.min(currentPage * pageSize, totalCount);
    
    return {
      start,
      end,
      total: totalCount,
      showing: end - start + 1,
      text: `Showing ${start}-${end} of ${totalCount}`,
    };
  },

  /**
   * Get page size options with smart defaults
   */
  getPageSizeOptions: (totalCount: number, baseOptions: number[] = [10, 20, 50, 100]) => {
    return baseOptions.filter(option => option <= Math.max(totalCount, 10));
  },

  /**
   * Validate page number
   */
  validatePage: (page: number, totalPages: number) => {
    return Math.max(1, Math.min(page, totalPages));
  },

  /**
   * Calculate total pages
   */
  getTotalPages: (totalCount: number, pageSize: number) => {
    return Math.max(1, Math.ceil(totalCount / pageSize));
  },

  /**
   * Get page range for current page
   */
  getPageRange: (currentPage: number, pageSize: number, totalCount: number) => {
    const start = (currentPage - 1) * pageSize;
    const end = Math.min(start + pageSize - 1, totalCount - 1);
    return { start, end };
  },
};