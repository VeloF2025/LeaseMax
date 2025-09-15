// 🟢 WORKING: Tenant status badge component for displaying lease and payment status
import React from 'react';
import { Chip, ChipProps } from '@mui/material';
import { 
  CheckCircle, 
  Warning, 
  Error, 
  Schedule, 
  AccountCircle,
  MoneyOff,
  AttachMoney
} from '@mui/icons-material';

export interface TenantStatusBadgeProps extends Omit<ChipProps, 'label' | 'color'> {
  type: 'lease' | 'payment' | 'screening' | 'general';
  status: string;
  size?: 'small' | 'medium';
}

const TenantStatusBadge: React.FC<TenantStatusBadgeProps> = ({
  type,
  status,
  size = 'small',
  ...chipProps
}) => {
  const getLeaseStatusProps = (status: string) => {
    switch (status.toLowerCase()) {
      case 'active':
        return {
          label: 'Active',
          color: 'success' as const,
          icon: <CheckCircle />
        };
      case 'expired':
        return {
          label: 'Expired',
          color: 'error' as const,
          icon: <Error />
        };
      case 'pending':
        return {
          label: 'Pending',
          color: 'warning' as const,
          icon: <Schedule />
        };
      case 'terminated':
        return {
          label: 'Terminated',
          color: 'default' as const,
          icon: <Error />
        };
      default:
        return {
          label: status,
          color: 'default' as const,
          icon: <AccountCircle />
        };
    }
  };

  const getPaymentStatusProps = (status: string) => {
    switch (status.toLowerCase()) {
      case 'current':
      case 'paid':
        return {
          label: 'Current',
          color: 'success' as const,
          icon: <AttachMoney />
        };
      case 'overdue':
        return {
          label: 'Overdue',
          color: 'error' as const,
          icon: <MoneyOff />
        };
      case 'partial':
        return {
          label: 'Partial',
          color: 'warning' as const,
          icon: <Warning />
        };
      case 'pending':
        return {
          label: 'Pending',
          color: 'info' as const,
          icon: <Schedule />
        };
      default:
        return {
          label: status,
          color: 'default' as const,
          icon: <AttachMoney />
        };
    }
  };

  const getScreeningStatusProps = (status: string) => {
    switch (status.toLowerCase()) {
      case 'approved':
        return {
          label: 'Approved',
          color: 'success' as const,
          icon: <CheckCircle />
        };
      case 'rejected':
        return {
          label: 'Rejected',
          color: 'error' as const,
          icon: <Error />
        };
      case 'pending':
        return {
          label: 'Pending',
          color: 'warning' as const,
          icon: <Schedule />
        };
      case 'review':
        return {
          label: 'Under Review',
          color: 'info' as const,
          icon: <Warning />
        };
      default:
        return {
          label: status,
          color: 'default' as const,
          icon: <AccountCircle />
        };
    }
  };

  const getGeneralStatusProps = (status: string) => {
    switch (status.toLowerCase()) {
      case 'active':
        return {
          label: 'Active',
          color: 'success' as const,
          icon: <CheckCircle />
        };
      case 'inactive':
        return {
          label: 'Inactive',
          color: 'default' as const,
          icon: <Error />
        };
      case 'pending':
        return {
          label: 'Pending',
          color: 'warning' as const,
          icon: <Schedule />
        };
      default:
        return {
          label: status,
          color: 'info' as const,
          icon: <AccountCircle />
        };
    }
  };

  const getStatusProps = () => {
    switch (type) {
      case 'lease':
        return getLeaseStatusProps(status);
      case 'payment':
        return getPaymentStatusProps(status);
      case 'screening':
        return getScreeningStatusProps(status);
      case 'general':
      default:
        return getGeneralStatusProps(status);
    }
  };

  const statusProps = getStatusProps();

  return (
    <Chip
      label={statusProps.label}
      color={statusProps.color}
      icon={statusProps.icon}
      size={size}
      variant="filled"
      {...chipProps}
    />
  );
};

export default TenantStatusBadge;