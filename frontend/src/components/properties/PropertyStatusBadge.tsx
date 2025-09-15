/**
 * PropertyStatusBadge Component
 * Displays property status with appropriate styling and colors
 */

import React from 'react';
import { Chip, ChipProps } from '@mui/material';
import {
  CheckCircle as ActiveIcon,
  Pause as InactiveIcon,
  Build as MaintenanceIcon,
  Sell as SoldIcon,
} from '@mui/icons-material';
import { PropertyStatus } from '../../types/models';
import { useTheme, alpha } from '@mui/material/styles';

// 🟢 WORKING: Property status badge props
interface PropertyStatusBadgeProps {
  status: PropertyStatus;
  size?: ChipProps['size'];
  variant?: ChipProps['variant'];
  showIcon?: boolean;
  className?: string;
}

// 🟢 WORKING: Status configuration mapping
const statusConfig = {
  [PropertyStatus.ACTIVE]: {
    label: 'Active',
    color: '#4caf50', // green
    backgroundColor: '#e8f5e8',
    icon: ActiveIcon,
  },
  [PropertyStatus.INACTIVE]: {
    label: 'Inactive',
    color: '#ff9800', // orange
    backgroundColor: '#fff3e0',
    icon: InactiveIcon,
  },
  [PropertyStatus.MAINTENANCE]: {
    label: 'Maintenance',
    color: '#2196f3', // blue
    backgroundColor: '#e3f2fd',
    icon: MaintenanceIcon,
  },
  [PropertyStatus.SOLD]: {
    label: 'Sold',
    color: '#9e9e9e', // gray
    backgroundColor: '#f5f5f5',
    icon: SoldIcon,
  },
} as const;

// 🟢 WORKING: Property status badge component
export const PropertyStatusBadge: React.FC<PropertyStatusBadgeProps> = ({
  status,
  size = 'small',
  variant = 'filled',
  showIcon = true,
  className,
}) => {
  const theme = useTheme();
  const config = statusConfig[status];
  
  if (!config) {
    console.warn(`Unknown property status: ${status}`);
    return null;
  }
  
  const IconComponent = config.icon;
  
  return (
    <Chip
      className={className}
      label={config.label}
      size={size}
      variant={variant}
      icon={showIcon ? <IconComponent /> : undefined}
      sx={{
        color: config.color,
        backgroundColor: variant === 'filled' ? config.backgroundColor : 'transparent',
        borderColor: variant === 'outlined' ? config.color : 'transparent',
        fontWeight: 600,
        '& .MuiChip-icon': {
          color: config.color,
        },
        // Custom hover effects
        '&:hover': {
          backgroundColor: variant === 'filled' 
            ? alpha(config.color, 0.15)
            : alpha(config.color, 0.08),
        },
        // Make sure text is readable in both light and dark themes
        ...(theme.palette.mode === 'dark' && {
          color: theme.palette.getContrastText(config.backgroundColor),
          backgroundColor: alpha(config.color, 0.2),
          '& .MuiChip-icon': {
            color: theme.palette.getContrastText(config.backgroundColor),
          },
        }),
      }}
    />
  );
};

// 🟢 WORKING: Helper function to get status color for other components
export const getPropertyStatusColor = (status: PropertyStatus): string => {
  return statusConfig[status]?.color || '#9e9e9e';
};

// 🟢 WORKING: Helper function to get status label
export const getPropertyStatusLabel = (status: PropertyStatus): string => {
  return statusConfig[status]?.label || status;
};

// 🟢 WORKING: Helper function to check if status is active
export const isPropertyStatusActive = (status: PropertyStatus): boolean => {
  return status === PropertyStatus.ACTIVE;
};

// 🟢 WORKING: Helper function to get all available statuses
export const getAvailablePropertyStatuses = (): Array<{
  value: PropertyStatus;
  label: string;
  color: string;
}> => {
  return Object.entries(statusConfig).map(([value, config]) => ({
    value: value as PropertyStatus,
    label: config.label,
    color: config.color,
  }));
};