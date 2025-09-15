// 🟢 WORKING: Payment status badge component
import React from 'react';
import { Chip, ChipProps } from '@mui/material';
import { PaymentStatus } from '@/types/financial.types';

interface PaymentStatusBadgeProps extends Omit<ChipProps, 'color' | 'label'> {
  status: PaymentStatus;
  showIcon?: boolean;
}

const statusConfig: Record<PaymentStatus, {
  label: string;
  color: ChipProps['color'];
  variant: ChipProps['variant'];
}> = {
  [PaymentStatus.PENDING]: {
    label: 'Pending',
    color: 'warning',
    variant: 'outlined',
  },
  [PaymentStatus.COMPLETED]: {
    label: 'Completed',
    color: 'success',
    variant: 'filled',
  },
  [PaymentStatus.FAILED]: {
    label: 'Failed',
    color: 'error',
    variant: 'filled',
  },
  [PaymentStatus.REFUNDED]: {
    label: 'Refunded',
    color: 'info',
    variant: 'outlined',
  },
  [PaymentStatus.CANCELLED]: {
    label: 'Cancelled',
    color: 'default',
    variant: 'outlined',
  },
};

const PaymentStatusBadge: React.FC<PaymentStatusBadgeProps> = ({
  status,
  showIcon = false,
  ...props
}) => {
  const config = statusConfig[status];

  return (
    <Chip
      label={config.label}
      color={config.color}
      variant={config.variant}
      size="small"
      {...props}
    />
  );
};

export default PaymentStatusBadge;