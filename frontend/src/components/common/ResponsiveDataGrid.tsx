/**
 * Responsive Data Grid Component
 * Adaptive data display that transforms from table to cards on mobile devices
 */

import React, { useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Stack,
  Chip,
  IconButton,
  Menu,
  MenuItem,
  Paper,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  Avatar,
  Button,
  TextField,
  InputAdornment,
  useMediaQuery,
  useTheme,
  Collapse,
  Fade,
} from '@mui/material';
import {
  MoreVert as MoreVertIcon,
  Search as SearchIcon,
  FilterList as FilterIcon,
  Sort as SortIcon,
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
} from '@mui/icons-material';
import type { GridColDef } from '@mui/x-data-grid';
import { AccessibleDataGrid } from './AccessibleDataGrid';

export interface ResponsiveDataGridProps {
  rows: any[];
  columns: GridColDef[];
  loading?: boolean;
  onRowClick?: (row: any) => void;
  onRowAction?: (action: string, row: any) => void;
  searchable?: boolean;
  sortable?: boolean;
  filterable?: boolean;
  emptyStateText?: string;
  emptyStateDescription?: string;
  mobileBreakpoint?: 'xs' | 'sm' | 'md';
  rowActions?: Array<{
    label: string;
    icon?: React.ReactNode;
    action: string;
    color?: 'primary' | 'secondary' | 'error' | 'warning' | 'info' | 'success';
  }>;
}

const MobileCard: React.FC<{
  row: any;
  columns: GridColDef[];
  onRowClick?: (row: any) => void;
  onRowAction?: (action: string, row: any) => void;
  rowActions?: Array<{
    label: string;
    icon?: React.ReactNode;
    action: string;
    color?: 'primary' | 'secondary' | 'error' | 'warning' | 'info' | 'success';
  }>;
}> = ({ row, columns, onRowClick, onRowAction, rowActions }) => {
  const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);
  const [expanded, setExpanded] = useState(false);

  // Get primary fields (first 3 visible columns)
  const primaryFields = columns
    .filter(col => col.field !== 'id' && col.field !== 'actions' && !col.hide)
    .slice(0, 3);

  // Get secondary fields (remaining visible columns)
  const secondaryFields = columns
    .filter(col => col.field !== 'id' && col.field !== 'actions' && !col.hide)
    .slice(3);

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    event.stopPropagation();
    setMenuAnchor(event.currentTarget);
  };

  const handleMenuClose = () => {
    setMenuAnchor(null);
  };

  const handleAction = (action: string) => {
    onRowAction?.(action, row);
    handleMenuClose();
  };

  const renderFieldValue = (column: GridColDef, value: any) => {
    if (column.renderCell) {
      return column.renderCell({ row, value, field: column.field } as any);
    }
    return value;
  };

  return (
    <Card
      sx={{
        mb: 2,
        cursor: onRowClick ? 'pointer' : 'default',
        transition: 'all 0.2s ease-in-out',
        '&:hover': {
          elevation: 4,
          transform: onRowClick ? 'translateY(-2px)' : 'none',
        },
      }}
      onClick={() => onRowClick?.(row)}
    >
      <CardContent sx={{ pb: 1 }}>
        {/* Primary fields - always visible */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            {primaryFields.map((column, index) => (
              <Box key={column.field} sx={{ mb: index < primaryFields.length - 1 ? 0.5 : 0 }}>
                {index === 0 ? (
                  // First field as title
                  <Typography
                    variant="subtitle1"
                    fontWeight={600}
                    noWrap
                    sx={{ pr: 1 }}
                    aria-label={`${column.headerName}: ${row[column.field]}`}
                  >
                    {renderFieldValue(column, row[column.field])}
                  </Typography>
                ) : (
                  // Subsequent fields as body text
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    noWrap
                    sx={{ display: 'flex', alignItems: 'center' }}
                  >
                    <strong>{column.headerName}:</strong>
                    <Box component="span" sx={{ ml: 1 }}>
                      {renderFieldValue(column, row[column.field])}
                    </Box>
                  </Typography>
                )}
              </Box>
            ))}
          </Box>

          {/* Actions menu */}
          {(rowActions && rowActions.length > 0) && (
            <IconButton
              size="small"
              onClick={handleMenuOpen}
              aria-label="Row actions"
              sx={{ ml: 1, alignSelf: 'flex-start' }}
            >
              <MoreVertIcon />
            </IconButton>
          )}
        </Box>

        {/* Secondary fields - collapsible */}
        {secondaryFields.length > 0 && (
          <>
            <Button
              size="small"
              startIcon={expanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
              onClick={(e) => {
                e.stopPropagation();
                setExpanded(!expanded);
              }}
              sx={{ mt: 1, p: 0, minWidth: 0 }}
            >
              {expanded ? 'Show Less' : 'Show More'}
            </Button>

            <Collapse in={expanded} timeout="auto" unmountOnExit>
              <Stack spacing={0.5} sx={{ mt: 2, pt: 2, borderTop: '1px solid', borderColor: 'divider' }}>
                {secondaryFields.map((column) => (
                  <Box key={column.field} sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="caption" color="text.secondary">
                      {column.headerName}:
                    </Typography>
                    <Typography variant="caption" sx={{ textAlign: 'right', maxWidth: '60%' }}>
                      {renderFieldValue(column, row[column.field])}
                    </Typography>
                  </Box>
                ))}
              </Stack>
            </Collapse>
          </>
        )}
      </CardContent>

      {/* Actions menu */}
      <Menu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor)}
        onClose={handleMenuClose}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
      >
        {rowActions?.map((action) => (
          <MenuItem
            key={action.action}
            onClick={() => handleAction(action.action)}
            sx={{
              color: action.color ? `${action.color}.main` : 'inherit',
            }}
          >
            {action.icon && <Box sx={{ mr: 1, display: 'flex' }}>{action.icon}</Box>}
            {action.label}
          </MenuItem>
        ))}
      </Menu>
    </Card>
  );
};

export const ResponsiveDataGrid: React.FC<ResponsiveDataGridProps> = ({
  rows,
  columns,
  loading = false,
  onRowClick,
  onRowAction,
  searchable = true,
  sortable = true,
  filterable = false,
  emptyStateText = 'No data available',
  emptyStateDescription = 'There are currently no items to display.',
  mobileBreakpoint = 'md',
  rowActions,
}) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down(mobileBreakpoint));
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<string>('');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  // Filter rows based on search query
  const filteredRows = React.useMemo(() => {
    if (!searchQuery) return rows;
    
    return rows.filter((row) =>
      columns.some((column) => {
        const value = row[column.field];
        if (value == null) return false;
        return String(value).toLowerCase().includes(searchQuery.toLowerCase());
      })
    );
  }, [rows, searchQuery, columns]);

  // Sort rows
  const sortedRows = React.useMemo(() => {
    if (!sortField) return filteredRows;
    
    return [...filteredRows].sort((a, b) => {
      const aValue = a[sortField];
      const bValue = b[sortField];
      
      if (aValue == null) return 1;
      if (bValue == null) return -1;
      
      const comparison = String(aValue).localeCompare(String(bValue), undefined, {
        numeric: true,
        sensitivity: 'base',
      });
      
      return sortDirection === 'asc' ? comparison : -comparison;
    });
  }, [filteredRows, sortField, sortDirection]);

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  if (loading) {
    return (
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          minHeight: 200,
          bgcolor: 'background.paper',
          borderRadius: 1,
        }}
      >
        <Typography>Loading...</Typography>
      </Box>
    );
  }

  return (
    <Box>
      {/* Controls */}
      {(searchable || sortable || filterable) && (
        <Paper sx={{ p: 2, mb: 2 }}>
          <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap" useFlexGap>
            {searchable && (
              <TextField
                size="small"
                placeholder="Search..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon />
                    </InputAdornment>
                  ),
                }}
                sx={{ minWidth: 200 }}
              />
            )}
            
            {sortable && !isMobile && (
              <Button
                startIcon={<SortIcon />}
                variant="outlined"
                size="small"
                onClick={() => {
                  // Cycle through sort options
                  const sortableColumns = columns.filter(col => col.sortable !== false);
                  const currentIndex = sortableColumns.findIndex(col => col.field === sortField);
                  const nextIndex = (currentIndex + 1) % sortableColumns.length;
                  handleSort(sortableColumns[nextIndex].field);
                }}
              >
                Sort: {sortField ? columns.find(col => col.field === sortField)?.headerName : 'None'}
              </Button>
            )}
            
            {filterable && (
              <Button
                startIcon={<FilterIcon />}
                variant="outlined"
                size="small"
              >
                Filter
              </Button>
            )}
          </Stack>
        </Paper>
      )}

      {/* Data Display */}
      {sortedRows.length === 0 ? (
        <Paper
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: 200,
            p: 4,
            textAlign: 'center',
          }}
        >
          <Typography variant="h6" color="text.secondary" gutterBottom>
            {emptyStateText}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {emptyStateDescription}
          </Typography>
        </Paper>
      ) : isMobile ? (
        // Mobile card view
        <Fade in timeout={300}>
          <Box>
            {sortedRows.map((row, index) => (
              <MobileCard
                key={row.id || index}
                row={row}
                columns={columns}
                onRowClick={onRowClick}
                onRowAction={onRowAction}
                rowActions={rowActions}
              />
            ))}
          </Box>
        </Fade>
      ) : (
        // Desktop table view
        <Fade in timeout={300}>
          <Paper sx={{ height: 'calc(100vh - 300px)', minHeight: 400 }}>
            <AccessibleDataGrid
              rows={sortedRows}
              columns={columns}
              onRowClick={onRowClick ? (params) => onRowClick(params.row) : undefined}
              disableColumnMenu
              disableRowSelectionOnClick
              pageSizeOptions={[10, 25, 50]}
              initialState={{
                pagination: { paginationModel: { pageSize: 25 } },
              }}
              sx={{
                '& .MuiDataGrid-cell:focus': {
                  outline: `2px solid ${theme.palette.primary.main}`,
                  outlineOffset: '-2px',
                },
              }}
            />
          </Paper>
        </Fade>
      )}
    </Box>
  );
};

export default ResponsiveDataGrid;