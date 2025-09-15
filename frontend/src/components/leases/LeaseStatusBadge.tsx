// 🟢 WORKING: Reusable lease status badge component

import React from 'react';
import { Chip, ChipProps } from '@mui/material';
import { 
  CheckCircle, 
  Schedule, 
  Warning, 
  Cancel, 
  Refresh, 
  Edit 
} from '@mui/icons-material';

import type { LeaseStatus } from '@/types';

interface LeaseStatusBadgeProps {
  status: LeaseStatus;
  size?: ChipProps['size'];
  variant?: ChipProps['variant'];
}

const statusConfig: Record<LeaseStatus, {
  label: string;
  color: ChipProps['color'];
  icon: React.ReactElement;
}> = {
  active: {
    label: 'Active',
    color: 'success',
    icon: <CheckCircle />
  },
  pending: {
    label: 'Pending',
    color: 'warning',
    icon: <Schedule />
  },
  expired: {
    label: 'Expired',
    color: 'error',
    icon: <Warning />
  },
  draft: {
    label: 'Draft',
    color: 'default',
    icon: <Edit />
  },
  terminated: {
    label: 'Terminated',
    color: 'error',
    icon: <Cancel />
  },
  renewed: {
    label: 'Renewed',
    color: 'info',
    icon: <Refresh />
  }
};

export const LeaseStatusBadge: React.FC<LeaseStatusBadgeProps> = ({
  status,
  size = 'medium',
  variant = 'filled'
}) => {
  const config = statusConfig[status] || statusConfig.draft;

  return (
    <Chip
      label={config.label}
      color={config.color}
      size={size}
      variant={variant}
      icon={React.cloneElement(config.icon, { 
        sx: { fontSize: size === 'small' ? '16px !important' : '20px !important' } 
      })}
    />
  );
};