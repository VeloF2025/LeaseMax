import { renderHook, act } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import {
  usePagination,
  useClientPagination,
  useTablePagination,
  paginationUtils,
} from '../usePagination';

describe('Pagination Hooks', () => {
  describe('usePagination', () => {
    it('should initialize with default values', () => {
      const { result } = renderHook(() => usePagination());
      
      expect(result.current.currentPage).toBe(1);
      expect(result.current.pageSize).toBe(20);
      expect(result.current.totalCount).toBe(0);
      expect(result.current.totalPages).toBe(1);
      expect(result.current.isFirstPage).toBe(true);
      expect(result.current.isLastPage).toBe(true);
      expect(result.current.hasNextPage).toBe(false);
      expect(result.current.hasPreviousPage).toBe(false);
    });

    it('should initialize with custom options', () => {
      const { result } = renderHook(() =>
        usePagination({
          initialPage: 3,
          initialPageSize: 10,
          totalCount: 100,
        })
      );
      
      expect(result.current.currentPage).toBe(3);
      expect(result.current.pageSize).toBe(10);
      expect(result.current.totalCount).toBe(100);
      expect(result.current.totalPages).toBe(10);
      expect(result.current.startIndex).toBe(20);
      expect(result.current.endIndex).toBe(29);
    });

    it('should calculate pagination state correctly', () => {
      const { result } = renderHook(() =>
        usePagination({
          initialPage: 2,
          initialPageSize: 25,
          totalCount: 100,
        })
      );
      
      expect(result.current.currentPage).toBe(2);
      expect(result.current.totalPages).toBe(4);
      expect(result.current.startIndex).toBe(25);
      expect(result.current.endIndex).toBe(49);
      expect(result.current.hasNextPage).toBe(true);
      expect(result.current.hasPreviousPage).toBe(true);
      expect(result.current.isFirstPage).toBe(false);
      expect(result.current.isLastPage).toBe(false);
    });

    it('should handle page navigation', () => {
      const onPageChange = vi.fn();
      const { result } = renderHook(() =>
        usePagination({
          totalCount: 100,
          pageSize: 10,
          onPageChange,
        })
      );

      act(() => {
        result.current.setPage(5);
      });

      expect(result.current.currentPage).toBe(5);
      expect(onPageChange).toHaveBeenCalledWith(5);

      act(() => {
        result.current.nextPage();
      });

      expect(result.current.currentPage).toBe(6);
      expect(onPageChange).toHaveBeenCalledWith(6);

      act(() => {
        result.current.previousPage();
      });

      expect(result.current.currentPage).toBe(5);

      act(() => {
        result.current.firstPage();
      });

      expect(result.current.currentPage).toBe(1);

      act(() => {
        result.current.lastPage();
      });

      expect(result.current.currentPage).toBe(10);
    });

    it('should clamp page numbers to valid range', () => {
      const { result } = renderHook(() =>
        usePagination({
          totalCount: 50,
          pageSize: 10,
        })
      );

      // Try to set page beyond max
      act(() => {
        result.current.setPage(10);
      });

      expect(result.current.currentPage).toBe(5); // Max page

      // Try to set page below min
      act(() => {
        result.current.setPage(-1);
      });

      expect(result.current.currentPage).toBe(1); // Min page
    });

    it('should handle page size changes', () => {
      const onPageSizeChange = vi.fn();
      const onPageChange = vi.fn();
      const { result } = renderHook(() =>
        usePagination({
          initialPage: 3,
          initialPageSize: 10,
          totalCount: 100,
          onPageSizeChange,
          onPageChange,
        })
      );

      act(() => {
        result.current.setPageSize(25);
      });

      expect(result.current.pageSize).toBe(25);
      expect(result.current.currentPage).toBe(1); // Should adjust page
      expect(onPageSizeChange).toHaveBeenCalledWith(25);
      expect(onPageChange).toHaveBeenCalledWith(1);
    });

    it('should prevent navigation beyond boundaries', () => {
      const { result } = renderHook(() =>
        usePagination({
          initialPage: 1,
          totalCount: 10,
          pageSize: 10,
        })
      );

      // Can't go to previous page from first page
      act(() => {
        result.current.previousPage();
      });

      expect(result.current.currentPage).toBe(1);

      // Can't go to next page from last page
      act(() => {
        result.current.nextPage();
      });

      expect(result.current.currentPage).toBe(1);
    });

    it('should generate page numbers correctly', () => {
      const { result } = renderHook(() =>
        usePagination({
          initialPage: 5,
          totalCount: 200,
          pageSize: 10,
        })
      );

      const pageNumbers = result.current.getPageNumbers(5);
      expect(pageNumbers).toEqual([1, '...', 4, 5, 6, '...', 20]);
    });

    it('should reset to initial state', () => {
      const { result } = renderHook(() =>
        usePagination({
          initialPage: 2,
          initialPageSize: 15,
          totalCount: 100,
        })
      );

      // Change current state
      act(() => {
        result.current.setPage(5);
        result.current.setPageSize(30);
      });

      // Reset
      act(() => {
        result.current.reset();
      });

      expect(result.current.currentPage).toBe(2);
      expect(result.current.pageSize).toBe(15);
    });
  });

  describe('useClientPagination', () => {
    const testData = Array.from({ length: 50 }, (_, i) => ({
      id: i + 1,
      name: `Item ${i + 1}`,
    }));

    it('should paginate data correctly', () => {
      const { result } = renderHook(() =>
        useClientPagination({
          data: testData,
          initialPageSize: 10,
        })
      );

      expect(result.current.data).toHaveLength(10);
      expect(result.current.data[0].id).toBe(1);
      expect(result.current.data[9].id).toBe(10);
      expect(result.current.totalCount).toBe(50);
      expect(result.current.allData).toBe(testData);
    });

    it('should update paginated data when page changes', () => {
      const { result } = renderHook(() =>
        useClientPagination({
          data: testData,
          initialPageSize: 10,
        })
      );

      act(() => {
        result.current.setPage(3);
      });

      expect(result.current.data).toHaveLength(10);
      expect(result.current.data[0].id).toBe(21);
      expect(result.current.data[9].id).toBe(30);
    });

    it('should handle partial last page', () => {
      const { result } = renderHook(() =>
        useClientPagination({
          data: testData,
          initialPageSize: 15,
        })
      );

      // Go to last page
      act(() => {
        result.current.setPage(4); // Page 4 should have 5 items (50 % 15 = 5)
      });

      expect(result.current.data).toHaveLength(5);
      expect(result.current.data[0].id).toBe(46);
      expect(result.current.data[4].id).toBe(50);
    });
  });

  describe('useTablePagination', () => {
    const testData = [
      { id: 1, name: 'Alice', category: 'A', status: 'active' },
      { id: 2, name: 'Bob', category: 'B', status: 'inactive' },
      { id: 3, name: 'Charlie', category: 'A', status: 'active' },
      { id: 4, name: 'David', category: 'C', status: 'pending' },
      { id: 5, name: 'Eve', category: 'B', status: 'active' },
    ];

    it('should filter data correctly', () => {
      const { result } = renderHook(() =>
        useTablePagination({
          data: testData,
          filters: { status: 'active' },
          initialPageSize: 10,
        })
      );

      expect(result.current.data).toHaveLength(3);
      expect(result.current.filteredCount).toBe(3);
      expect(result.current.data.every(item => item.status === 'active')).toBe(true);
    });

    it('should search data correctly', () => {
      const { result } = renderHook(() =>
        useTablePagination({
          data: testData,
          searchQuery: 'al',
          searchFields: ['name'],
          initialPageSize: 10,
        })
      );

      expect(result.current.data).toHaveLength(2); // Alice and Charlie
      expect(result.current.data.map(item => item.name)).toEqual(['Alice', 'Charlie']);
    });

    it('should sort data correctly', () => {
      const { result } = renderHook(() =>
        useTablePagination({
          data: testData,
          sortBy: 'name',
          sortDirection: 'asc',
          initialPageSize: 10,
        })
      );

      const names = result.current.data.map(item => item.name);
      expect(names).toEqual(['Alice', 'Bob', 'Charlie', 'David', 'Eve']);
    });

    it('should sort in descending order', () => {
      const { result } = renderHook(() =>
        useTablePagination({
          data: testData,
          sortBy: 'name',
          sortDirection: 'desc',
          initialPageSize: 10,
        })
      );

      const names = result.current.data.map(item => item.name);
      expect(names).toEqual(['Eve', 'David', 'Charlie', 'Bob', 'Alice']);
    });

    it('should combine filtering, searching, and sorting', () => {
      const { result } = renderHook(() =>
        useTablePagination({
          data: testData,
          filters: { category: 'A' },
          searchQuery: 'a',
          searchFields: ['name'],
          sortBy: 'name',
          sortDirection: 'desc',
          initialPageSize: 10,
        })
      );

      // Should find Alice and Charlie (category A), filter by 'a' in name, sort desc
      expect(result.current.data).toHaveLength(2);
      expect(result.current.data.map(item => item.name)).toEqual(['Charlie', 'Alice']);
    });

    it('should handle array filters', () => {
      const { result } = renderHook(() =>
        useTablePagination({
          data: testData,
          filters: { status: ['active', 'pending'] },
          initialPageSize: 10,
        })
      );

      expect(result.current.data).toHaveLength(4); // All except inactive
      expect(result.current.data.every(item => ['active', 'pending'].includes(item.status))).toBe(true);
    });
  });

  describe('paginationUtils', () => {
    describe('getPaginationInfo', () => {
      it('should calculate pagination info correctly', () => {
        const info = paginationUtils.getPaginationInfo(3, 10, 50);
        
        expect(info).toEqual({
          start: 21,
          end: 30,
          total: 50,
          showing: 10,
          text: 'Showing 21-30 of 50',
        });
      });

      it('should handle last page with partial results', () => {
        const info = paginationUtils.getPaginationInfo(3, 10, 25);
        
        expect(info).toEqual({
          start: 21,
          end: 25,
          total: 25,
          showing: 5,
          text: 'Showing 21-25 of 25',
        });
      });

      it('should handle first page', () => {
        const info = paginationUtils.getPaginationInfo(1, 10, 50);
        
        expect(info).toEqual({
          start: 1,
          end: 10,
          total: 50,
          showing: 10,
          text: 'Showing 1-10 of 50',
        });
      });
    });

    describe('getPageSizeOptions', () => {
      it('should filter options based on total count', () => {
        const options = paginationUtils.getPageSizeOptions(25, [10, 20, 50, 100]);
        expect(options).toEqual([10, 20, 50]);
      });

      it('should use default options', () => {
        const options = paginationUtils.getPageSizeOptions(25);
        expect(options).toEqual([10, 20, 50, 100]);
      });

      it('should handle small total counts', () => {
        const options = paginationUtils.getPageSizeOptions(5, [10, 20, 50]);
        expect(options).toEqual([10]);
      });
    });

    describe('validatePage', () => {
      it('should clamp page to valid range', () => {
        expect(paginationUtils.validatePage(0, 10)).toBe(1);
        expect(paginationUtils.validatePage(15, 10)).toBe(10);
        expect(paginationUtils.validatePage(5, 10)).toBe(5);
      });
    });

    describe('getTotalPages', () => {
      it('should calculate total pages correctly', () => {
        expect(paginationUtils.getTotalPages(50, 10)).toBe(5);
        expect(paginationUtils.getTotalPages(55, 10)).toBe(6);
        expect(paginationUtils.getTotalPages(0, 10)).toBe(1);
      });
    });

    describe('getPageRange', () => {
      it('should calculate page range correctly', () => {
        const range = paginationUtils.getPageRange(3, 10, 50);
        expect(range).toEqual({ start: 20, end: 29 });
      });

      it('should handle last page', () => {
        const range = paginationUtils.getPageRange(3, 10, 25);
        expect(range).toEqual({ start: 20, end: 24 });
      });
    });
  });
});