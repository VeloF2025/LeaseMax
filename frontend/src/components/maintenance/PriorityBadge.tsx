/**
 * 🟢 WORKING: PriorityBadge component for displaying maintenance request priority levels
 * Color-coded badges with icons for different priority levels
 */

import React from 'react';
import { Chip, Box } from '@mui/material';
import {
  PriorityHigh,
  Warning,
  Info,
  Error as ErrorIcon
} from '@mui/icons-material';
import { Priority } from '../../types/maintenance.types';

interface PriorityBadgeProps {
  priority: Priority;
  size?: 'small' | 'medium';
  variant?: 'filled' | 'outlined';
  showIcon?: boolean;
  showText?: boolean;
}

const PriorityBadge: React.FC<PriorityBadgeProps> = ({
  priority,
  size = 'small',
  variant = 'filled',
  showIcon = true,
  showText = true
}) => {
  const getPriorityConfig = (priority: Priority) => {
    switch (priority) {
      case 'emergency':
        return {
          color: 'error' as const,
          label: 'EMERGENCY',
          icon: <ErrorIcon fontSize="small" />,
          backgroundColor: '#d32f2f',
          textColor: '#ffffff',
          borderColor: '#d32f2f'
        };
      case 'high':
        return {
          color: 'warning' as const,
          label: 'HIGH',
          icon: <PriorityHigh fontSize="small" />,
          backgroundColor: '#ed6c02',
          textColor: '#ffffff',
          borderColor: '#ed6c02'
        };
      case 'medium':
        return {
          color: 'info' as const,
          label: 'MEDIUM',
          icon: <Warning fontSize="small" />,
          backgroundColor: '#0288d1',
          textColor: '#ffffff',
          borderColor: '#0288d1'
        };
      case 'low':
        return {
          color: 'default' as const,
          label: 'LOW',
          icon: <Info fontSize="small" />,
          backgroundColor: '#757575',
          textColor: '#ffffff',
          borderColor: '#757575'
        };
      default:
        return {
          color: 'default' as const,
          label: 'UNKNOWN',
          icon: <Info fontSize="small" />,
          backgroundColor: '#757575',
          textColor: '#ffffff',
          borderColor: '#757575'
        };
    }
  };

  const config = getPriorityConfig(priority);

  const chipStyles = variant === 'filled' 
    ? {
        backgroundColor: config.backgroundColor,
        color: config.textColor,
        '& .MuiChip-icon': {
          color: config.textColor
        }
      }
    : {
        backgroundColor: 'transparent',
        color: config.backgroundColor,
        borderColor: config.borderColor,
        '& .MuiChip-icon': {
          color: config.backgroundColor
        }
      };

  // Icon-only mode for compact display
  if (!showText && showIcon) {
    return (
      <Box
        sx={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: size === 'small' ? 24 : 32,
          height: size === 'small' ? 24 : 32,
          borderRadius: '50%',
          backgroundColor: variant === 'filled' ? config.backgroundColor : 'transparent',
          border: variant === 'outlined' ? `1px solid ${config.borderColor}` : 'none',
          color: variant === 'filled' ? config.textColor : config.backgroundColor
        }}
        title={config.label}
      >
        {React.cloneElement(config.icon, { 
          fontSize: size === 'small' ? 'small' : 'medium' 
        })}
      </Box>
    );
  }

  // Text-only mode
  if (showText && !showIcon) {
    return (
      <Chip
        label={config.label}
        size={size}
        variant={variant}
        sx={chipStyles}
      />
    );
  }

  // Full mode with icon and text
  return (
    <Chip
      icon={showIcon ? config.icon : undefined}
      label={showText ? config.label : undefined}
      size={size}
      variant={variant}
      color={variant === 'filled' ? undefined : config.color}
      sx={variant === 'filled' ? chipStyles : undefined}
    />
  );
};

export default PriorityBadge;