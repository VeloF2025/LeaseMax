/**
 * Enhanced Accessible Data Grid Component
 * Wrapper around MUI DataGrid with improved accessibility features
 */

import React from 'react';
import {
  DataGrid,
  type DataGridProps,
  type GridColDef,
  type GridRowParams,
} from '@mui/x-data-grid';
import {
  Box,
  Typography,
  useTheme,
} from '@mui/material';
import { VisuallyHidden } from './VisuallyHidden';

export interface AccessibleDataGridProps extends Omit<DataGridProps, 'columns'> {
  columns: GridColDef[];
  ariaLabel?: string;
  ariaDescription?: string;
  emptyStateText?: string;
  emptyStateDescription?: string;
  rowCountText?: (count: number) => string;
}

/**
 * Accessible DataGrid with enhanced ARIA support and keyboard navigation
 */
export const AccessibleDataGrid: React.FC<AccessibleDataGridProps> = ({
  columns,
  rows = [],
  ariaLabel = 'Data table',
  ariaDescription,
  emptyStateText = 'No data available',
  emptyStateDescription = 'There are currently no items to display in this table.',
  rowCountText = (count) => `Showing ${count} rows`,
  onRowClick,
  ...props
}) => {
  const theme = useTheme();
  
  // Enhanced columns with better accessibility
  const enhancedColumns = React.useMemo(() => 
    columns.map((column) => ({
      ...column,
      renderHeader: (params: any) => (
        <Box
          role="columnheader"
          aria-sort={
            params.sortDirection 
              ? params.sortDirection === 'asc' ? 'ascending' : 'descending'
              : 'none'
          }
        >
          {column.renderHeader ? column.renderHeader(params) : (
            <Typography
              variant="subtitle2"
              fontWeight={600}
              sx={{ userSelect: 'none' }}
            >
              {column.headerName || column.field}
            </Typography>
          )}
        </Box>
      ),
      renderCell: (params: any) => {
        const cellContent = column.renderCell ? column.renderCell(params) : params.value;
        
        return (
          <Box
            role="gridcell"
            aria-describedby={`cell-${params.row.id}-${column.field}`}
            sx={{
              width: '100%',
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              px: 1,
            }}
          >
            {cellContent}
            <VisuallyHidden id={`cell-${params.row.id}-${column.field}`}>
              {column.headerName || column.field}: {params.formattedValue || params.value}
            </VisuallyHidden>
          </Box>
        );
      },
    })), 
    [columns]
  );

  const handleRowClick = React.useCallback((params: GridRowParams, event: React.MouseEvent) => {
    // Announce row selection to screen readers
    const announcement = `Row selected: ${columns
      .filter(col => col.field !== 'id' && col.field !== 'actions')
      .map(col => `${col.headerName}: ${params.row[col.field]}`)
      .slice(0, 3)
      .join(', ')}`;
    
    // Create temporary announcement element
    const announcer = document.createElement('div');
    announcer.setAttribute('aria-live', 'polite');
    announcer.setAttribute('aria-atomic', 'true');
    announcer.style.position = 'absolute';
    announcer.style.left = '-10000px';
    announcer.textContent = announcement;
    document.body.appendChild(announcer);
    
    setTimeout(() => document.body.removeChild(announcer), 1000);
    
    onRowClick?.(params, event);
  }, [columns, onRowClick]);

  const isEmpty = rows.length === 0;

  if (isEmpty) {
    return (
      <Box
        role="region"
        aria-label={ariaLabel}
        aria-description={ariaDescription}
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: 200,
          p: 4,
          textAlign: 'center',
          bgcolor: 'background.paper',
          border: '1px solid',
          borderColor: 'divider',
          borderRadius: 1,
        }}
      >
        <Typography variant="h6" color="text.secondary" gutterBottom>
          {emptyStateText}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {emptyStateDescription}
        </Typography>
      </Box>
    );
  }

  return (
    <Box
      role="region"
      aria-label={ariaLabel}
      aria-description={ariaDescription}
      sx={{ width: '100%', height: '100%' }}
    >
      {/* Screen reader summary */}
      <VisuallyHidden>
        <div role="status" aria-live="polite">
          {rowCountText(rows.length)}. Use arrow keys to navigate, Enter to select rows, and Space to interact with actionable elements.
        </div>
      </VisuallyHidden>

      <DataGrid
        columns={enhancedColumns}
        rows={rows}
        onRowClick={handleRowClick}
        aria-label={ariaLabel}
        sx={{
          // Enhanced focus styles
          '& .MuiDataGrid-cell': {
            '&:focus-within': {
              outline: `2px solid ${theme.palette.primary.main}`,
              outlineOffset: '-2px',
              bgcolor: 'action.focus',
            },
          },
          '& .MuiDataGrid-columnHeader': {
            '&:focus': {
              outline: `2px solid ${theme.palette.primary.main}`,
              outlineOffset: '-2px',
              bgcolor: 'action.focus',
            },
          },
          '& .MuiDataGrid-row': {
            '&:hover': {
              bgcolor: 'action.hover',
              cursor: onRowClick ? 'pointer' : 'default',
            },
            '&.Mui-selected': {
              bgcolor: 'action.selected',
              '&:hover': {
                bgcolor: 'action.selected',
              },
            },
          },
        }}
        {...props}
      />
    </Box>
  );
};

export default AccessibleDataGrid;