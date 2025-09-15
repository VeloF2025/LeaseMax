// 🟢 WORKING: DateRangeSelector component with TypeScript integration
import React, { memo, useState, useMemo } from 'react';
import {
  Box,
  Typography,
  IconButton,
  Button,
  Menu,
  MenuItem,
  Divider,
  Chip,
  alpha,
  useTheme,
  Paper,
  ToggleButton,
  ToggleButtonGroup
} from '@mui/material';
import {
  DateRange,
  CalendarMonth,
  ArrowDropDown,
  Today,
  Schedule,
  Refresh
} from '@mui/icons-material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { format, subDays, subWeeks, subMonths, subQuarters, subYears, startOfDay, endOfDay } from 'date-fns';

export interface DateRangeValue {
  start: Date;
  end: Date;
  label: string;
  preset?: string;
}

export interface DateRangeSelectorProps {
  value: DateRangeValue;
  onChange: (dateRange: DateRangeValue) => void;
  presets?: Array<{
    key: string;
    label: string;
    getRange: () => { start: Date; end: Date };
  }>;
  showQuickActions?: boolean;
  showCustomRange?: boolean;
  showRefresh?: boolean;
  disabled?: boolean;
  format?: string;
  size?: 'small' | 'medium' | 'large';
  variant?: 'button' | 'chip' | 'inline';
  maxDate?: Date;
  minDate?: Date;
  onRefresh?: () => void;
}

const defaultPresets = [
  {
    key: 'today',
    label: 'Today',
    getRange: () => ({
      start: startOfDay(new Date()),
      end: endOfDay(new Date())
    })
  },
  {
    key: 'yesterday',
    label: 'Yesterday',
    getRange: () => {
      const yesterday = subDays(new Date(), 1);
      return {
        start: startOfDay(yesterday),
        end: endOfDay(yesterday)
      };
    }
  },
  {
    key: 'last7days',
    label: 'Last 7 Days',
    getRange: () => ({
      start: startOfDay(subDays(new Date(), 6)),
      end: endOfDay(new Date())
    })
  },
  {
    key: 'last30days',
    label: 'Last 30 Days',
    getRange: () => ({
      start: startOfDay(subDays(new Date(), 29)),
      end: endOfDay(new Date())
    })
  },
  {
    key: 'thisweek',
    label: 'This Week',
    getRange: () => {
      const today = new Date();
      const startOfWeek = new Date(today.setDate(today.getDate() - today.getDay()));
      return {
        start: startOfDay(startOfWeek),
        end: endOfDay(new Date())
      };
    }
  },
  {
    key: 'lastweek',
    label: 'Last Week',
    getRange: () => {
      const today = new Date();
      const lastWeekStart = subWeeks(startOfDay(new Date(today.setDate(today.getDate() - today.getDay()))), 1);
      const lastWeekEnd = subDays(lastWeekStart, -6);
      return {
        start: lastWeekStart,
        end: endOfDay(lastWeekEnd)
      };
    }
  },
  {
    key: 'thismonth',
    label: 'This Month',
    getRange: () => {
      const today = new Date();
      const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
      return {
        start: startOfDay(startOfMonth),
        end: endOfDay(new Date())
      };
    }
  },
  {
    key: 'lastmonth',
    label: 'Last Month',
    getRange: () => {
      const today = new Date();
      const lastMonthStart = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const lastMonthEnd = new Date(today.getFullYear(), today.getMonth(), 0);
      return {
        start: startOfDay(lastMonthStart),
        end: endOfDay(lastMonthEnd)
      };
    }
  },
  {
    key: 'thisquarter',
    label: 'This Quarter',
    getRange: () => {
      const today = new Date();
      const quarterStart = new Date(today.getFullYear(), Math.floor(today.getMonth() / 3) * 3, 1);
      return {
        start: startOfDay(quarterStart),
        end: endOfDay(new Date())
      };
    }
  },
  {
    key: 'thisyear',
    label: 'This Year',
    getRange: () => {
      const today = new Date();
      const yearStart = new Date(today.getFullYear(), 0, 1);
      return {
        start: startOfDay(yearStart),
        end: endOfDay(new Date())
      };
    }
  }
];

const DateRangeSelector: React.FC<DateRangeSelectorProps> = memo(({
  value,
  onChange,
  presets = defaultPresets,
  showQuickActions = true,
  showCustomRange = true,
  showRefresh = false,
  disabled = false,
  format: dateFormat = 'MMM dd, yyyy',
  size = 'medium',
  variant = 'button',
  maxDate,
  minDate,
  onRefresh
}) => {
  const theme = useTheme();
  const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);
  const [customRangeOpen, setCustomRangeOpen] = useState(false);
  const [tempStartDate, setTempStartDate] = useState<Date | null>(value.start);
  const [tempEndDate, setTempEndDate] = useState<Date | null>(value.end);
  const [quickActionType, setQuickActionType] = useState<'preset' | 'custom'>('preset');

  const formattedLabel = useMemo(() => {
    if (value.preset && presets.find(p => p.key === value.preset)) {
      return value.label;
    }
    
    if (value.start && value.end) {
      const startFormatted = format(value.start, dateFormat);
      const endFormatted = format(value.end, dateFormat);
      
      if (startFormatted === endFormatted) {
        return startFormatted;
      }
      
      return `${startFormatted} - ${endFormatted}`;
    }
    
    return value.label || 'Select Date Range';
  }, [value, presets, dateFormat]);

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setMenuAnchor(event.currentTarget);
    setTempStartDate(value.start);
    setTempEndDate(value.end);
  };

  const handleMenuClose = () => {
    setMenuAnchor(null);
    setCustomRangeOpen(false);
    setQuickActionType('preset');
  };

  const handlePresetSelect = (preset: typeof defaultPresets[0]) => {
    const range = preset.getRange();
    onChange({
      ...range,
      label: preset.label,
      preset: preset.key
    });
    handleMenuClose();
  };

  const handleCustomRangeApply = () => {
    if (tempStartDate && tempEndDate) {
      const start = tempStartDate < tempEndDate ? tempStartDate : tempEndDate;
      const end = tempStartDate < tempEndDate ? tempEndDate : tempStartDate;
      
      onChange({
        start: startOfDay(start),
        end: endOfDay(end),
        label: 'Custom Range'
      });
    }
    handleMenuClose();
  };

  const handleQuickActionTypeChange = (
    event: React.MouseEvent<HTMLElement>,
    newType: 'preset' | 'custom'
  ) => {
    if (newType !== null) {
      setQuickActionType(newType);
      if (newType === 'custom') {
        setCustomRangeOpen(true);
      } else {
        setCustomRangeOpen(false);
      }
    }
  };

  const renderButton = () => (
    <Button
      onClick={handleMenuOpen}
      disabled={disabled}
      startIcon={<DateRange />}
      endIcon={<ArrowDropDown />}
      size={size}
      sx={{
        color: theme.palette.text.primary,
        borderColor: theme.palette.divider,
        backgroundColor: alpha(theme.palette.background.paper, 0.8),
        '&:hover': {
          backgroundColor: alpha(theme.palette.action.hover, 0.1),
          borderColor: theme.palette.primary.main
        }
      }}
      variant="outlined"
    >
      {formattedLabel}
    </Button>
  );

  const renderChip = () => (
    <Chip
      label={formattedLabel}
      icon={<DateRange />}
      onClick={handleMenuOpen}
      disabled={disabled}
      deleteIcon={showRefresh ? <Refresh /> : undefined}
      onDelete={showRefresh ? onRefresh : undefined}
      size={size}
      variant="outlined"
      sx={{
        cursor: 'pointer',
        '&:hover': {
          backgroundColor: alpha(theme.palette.primary.main, 0.1)
        }
      }}
    />
  );

  const renderInline = () => (
    <Box
      display="flex"
      alignItems="center"
      gap={1}
      sx={{
        cursor: 'pointer',
        p: 1,
        borderRadius: 1,
        '&:hover': {
          backgroundColor: alpha(theme.palette.action.hover, 0.1)
        }
      }}
      onClick={handleMenuOpen}
    >
      <CalendarMonth color="primary" />
      <Typography variant="body2" color="text.secondary">
        {formattedLabel}
      </Typography>
      <ArrowDropDown color="action" />
    </Box>
  );

  const renderComponent = () => {
    switch (variant) {
      case 'chip':
        return renderChip();
      case 'inline':
        return renderInline();
      default:
        return renderButton();
    }
  };

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns}>
      <Box display="flex" alignItems="center" gap={1}>
        {renderComponent()}
        
        {showRefresh && variant !== 'chip' && (
          <IconButton size="small" onClick={onRefresh} disabled={disabled}>
            <Refresh />
          </IconButton>
        )}
      </Box>

      <Menu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor)}
        onClose={handleMenuClose}
        transformOrigin={{ horizontal: 'left', vertical: 'top' }}
        anchorOrigin={{ horizontal: 'left', vertical: 'bottom' }}
        PaperProps={{
          sx: {
            minWidth: 280,
            maxWidth: 400
          }
        }}
      >
        {showQuickActions && (
          <>
            <Box px={2} py={1}>
              <ToggleButtonGroup
                value={quickActionType}
                exclusive
                onChange={handleQuickActionTypeChange}
                size="small"
                fullWidth
              >
                <ToggleButton value="preset">
                  <Today sx={{ mr: 1 }} />
                  Presets
                </ToggleButton>
                <ToggleButton value="custom">
                  <Schedule sx={{ mr: 1 }} />
                  Custom
                </ToggleButton>
              </ToggleButtonGroup>
            </Box>
            <Divider />
          </>
        )}

        {(!showQuickActions || quickActionType === 'preset') && (
          <>
            {presets.map((preset, index) => (
              <MenuItem
                key={preset.key}
                onClick={() => handlePresetSelect(preset)}
                selected={value.preset === preset.key}
              >
                <Typography variant="body2">
                  {preset.label}
                </Typography>
              </MenuItem>
            ))}
            {showCustomRange && (
              <>
                <Divider />
                <MenuItem onClick={() => {
                  setQuickActionType('custom');
                  setCustomRangeOpen(true);
                }}>
                  <Typography variant="body2">
                    Custom Range...
                  </Typography>
                </MenuItem>
              </>
            )}
          </>
        )}

        {(customRangeOpen || (!showQuickActions && showCustomRange) || quickActionType === 'custom') && (
          <Paper elevation={0} sx={{ p: 2, mt: 1 }}>
            <Typography variant="subtitle2" sx={{ mb: 2 }}>
              Select Custom Range
            </Typography>
            
            <Box display="flex" flexDirection="column" gap={2}>
              <DatePicker
                label="Start Date"
                value={tempStartDate}
                onChange={(date) => setTempStartDate(date)}
                maxDate={maxDate}
                minDate={minDate}
                slotProps={{
                  textField: {
                    size: 'small',
                    fullWidth: true
                  }
                }}
              />
              
              <DatePicker
                label="End Date"
                value={tempEndDate}
                onChange={(date) => setTempEndDate(date)}
                maxDate={maxDate}
                minDate={tempStartDate || minDate}
                slotProps={{
                  textField: {
                    size: 'small',
                    fullWidth: true
                  }
                }}
              />
              
              <Box display="flex" gap={1} justifyContent="flex-end">
                <Button size="small" onClick={handleMenuClose}>
                  Cancel
                </Button>
                <Button
                  size="small"
                  variant="contained"
                  onClick={handleCustomRangeApply}
                  disabled={!tempStartDate || !tempEndDate}
                >
                  Apply
                </Button>
              </Box>
            </Box>
          </Paper>
        )}
      </Menu>
    </LocalizationProvider>
  );
});

DateRangeSelector.displayName = 'DateRangeSelector';

export default DateRangeSelector;