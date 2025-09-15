// High-performance virtualized table for large datasets
import React, { memo, useMemo, useCallback, forwardRef } from 'react';
import {
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
  TableContainer,
  Paper,
  Box,
  Typography,
  Skeleton,
  useTheme
} from '@mui/material';
import { useVirtualScrolling, useIntersectionObserver } from '@/hooks/usePerformance';

export interface Column<T = any> {
  id: string;
  label: string;
  minWidth?: number;
  maxWidth?: number;
  width?: number;
  align?: 'left' | 'right' | 'center';
  format?: (value: any, row: T) => React.ReactNode;
  sortable?: boolean;
}

export interface VirtualizedTableProps<T = any> {
  data: T[];
  columns: Column<T>[];
  rowHeight?: number;
  containerHeight?: number;
  onRowClick?: (row: T, index: number) => void;
  loading?: boolean;
  loadingRows?: number;
  stickyHeader?: boolean;
  emptyMessage?: string;
  getRowId?: (row: T, index: number) => string | number;
  onSort?: (columnId: string, direction: 'asc' | 'desc') => void;
  sortBy?: string;
  sortDirection?: 'asc' | 'desc';
  className?: string;
}

const TableRowSkeleton = memo(({ columns, height }: { columns: Column[]; height: number }) => (
  <TableRow style={{ height }}>
    {columns.map((column) => (
      <TableCell key={column.id} align={column.align}>
        <Skeleton variant="text" width="80%" />
      </TableCell>
    ))}
  </TableRow>
));

const VirtualizedTableRow = memo(<T,>({
  row,
  index,
  columns,
  height,
  onClick,
  getRowId,
  style
}: {
  row: T;
  index: number;
  columns: Column<T>[];
  height: number;
  onClick?: (row: T, index: number) => void;
  getRowId?: (row: T, index: number) => string | number;
  style: React.CSSProperties;
}) => {
  const theme = useTheme();
  
  const handleClick = useCallback(() => {
    onClick?.(row, index);
  }, [onClick, row, index]);

  const rowKey = useMemo(() => 
    getRowId ? getRowId(row, index) : index,
    [getRowId, row, index]
  );

  return (
    <TableRow
      key={rowKey}
      style={{
        ...style,
        cursor: onClick ? 'pointer' : 'default',
        '&:hover': onClick ? {
          backgroundColor: theme.palette.action.hover,
        } : undefined,
      }}
      onClick={handleClick}
      sx={{
        position: 'absolute',
        width: '100%',
        '&:hover': onClick ? {
          backgroundColor: 'action.hover',
        } : undefined,
      }}
    >
      {columns.map((column) => {
        const value = (row as any)[column.id];
        const formattedValue = column.format ? column.format(value, row) : value;
        
        return (
          <TableCell
            key={column.id}
            align={column.align}
            style={{
              minWidth: column.minWidth,
              maxWidth: column.maxWidth,
              width: column.width,
            }}
          >
            {formattedValue}
          </TableCell>
        );
      })}
    </TableRow>
  );
});

export const VirtualizedTable = memo(<T,>({
  data,
  columns,
  rowHeight = 52,
  containerHeight = 400,
  onRowClick,
  loading = false,
  loadingRows = 10,
  stickyHeader = true,
  emptyMessage = 'No data available',
  getRowId,
  onSort,
  sortBy,
  sortDirection,
  className
}: VirtualizedTableProps<T>) => {
  const theme = useTheme();
  
  const {
    visibleRange,
    handleScroll,
    totalHeight,
    getItemStyle
  } = useVirtualScrolling(rowHeight, containerHeight, data.length);

  const visibleRows = useMemo(() => {
    if (loading) {
      return Array(loadingRows).fill(null).map((_, index) => ({ index, isLoading: true }));
    }
    
    return data
      .slice(visibleRange.start, visibleRange.end + 1)
      .map((row, index) => ({
        row,
        index: visibleRange.start + index,
        isLoading: false,
      }));
  }, [data, visibleRange.start, visibleRange.end, loading, loadingRows]);

  const handleHeaderClick = useCallback((columnId: string) => {
    if (!onSort) return;
    
    const newDirection = sortBy === columnId && sortDirection === 'asc' ? 'desc' : 'asc';
    onSort(columnId, newDirection);
  }, [onSort, sortBy, sortDirection]);

  const renderTableHeader = useMemo(() => (
    <TableHead
      sx={{
        ...(stickyHeader && {
          position: 'sticky',
          top: 0,
          zIndex: 1,
          backgroundColor: theme.palette.background.paper,
        }),
      }}
    >
      <TableRow>
        {columns.map((column) => (
          <TableCell
            key={column.id}
            align={column.align}
            style={{
              minWidth: column.minWidth,
              maxWidth: column.maxWidth,
              width: column.width,
              fontWeight: theme.typography.fontWeightMedium,
            }}
            sx={{
              ...(column.sortable && {
                cursor: 'pointer',
                userSelect: 'none',
                '&:hover': {
                  backgroundColor: theme.palette.action.hover,
                },
              }),
            }}
            onClick={column.sortable ? () => handleHeaderClick(column.id) : undefined}
          >
            <Box display="flex" alignItems="center">
              {column.label}
              {column.sortable && sortBy === column.id && (
                <Box
                  component="span"
                  sx={{
                    ml: 1,
                    fontSize: '0.75rem',
                    color: theme.palette.primary.main,
                  }}
                >
                  {sortDirection === 'asc' ? '↑' : '↓'}
                </Box>
              )}
            </Box>
          </TableCell>
        ))}
      </TableRow>
    </TableHead>
  ), [columns, handleHeaderClick, sortBy, sortDirection, stickyHeader, theme]);

  if (!loading && data.length === 0) {
    return (
      <TableContainer component={Paper} className={className}>
        <Box
          display="flex"
          justifyContent="center"
          alignItems="center"
          minHeight={200}
          p={3}
        >
          <Typography variant="body1" color="text.secondary">
            {emptyMessage}
          </Typography>
        </Box>
      </TableContainer>
    );
  }

  return (
    <TableContainer component={Paper} className={className}>
      <Table stickyHeader={stickyHeader}>
        {renderTableHeader}
      </Table>
      
      <Box
        sx={{
          height: containerHeight,
          overflow: 'auto',
          position: 'relative',
        }}
        onScroll={handleScroll}
      >
        {/* Virtual scrolling spacer */}
        <Box sx={{ height: totalHeight, position: 'relative' }}>
          <Table sx={{ position: 'absolute', top: 0, width: '100%' }}>
            <TableBody>
              {visibleRows.map(({ row, index, isLoading }) => 
                isLoading ? (
                  <TableRowSkeleton
                    key={`skeleton-${index}`}
                    columns={columns}
                    height={rowHeight}
                  />
                ) : (
                  <VirtualizedTableRow
                    key={getRowId ? getRowId(row, index) : index}
                    row={row}
                    index={index}
                    columns={columns}
                    height={rowHeight}
                    onClick={onRowClick}
                    getRowId={getRowId}
                    style={getItemStyle(index)}
                  />
                )
              )}
            </TableBody>
          </Table>
        </Box>
      </Box>
    </TableContainer>
  );
});

VirtualizedTable.displayName = 'VirtualizedTable';

export default VirtualizedTable;