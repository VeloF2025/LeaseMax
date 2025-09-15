// 🟢 WORKING: Reusable lease card component for displaying lease summary

import React from 'react';
import {
  Card,
  CardContent,
  CardActions,
  Typography,
  Box,
  Button,
  Avatar,
  Chip,
  IconButton,
  Tooltip
} from '@mui/material';
import {
  Visibility,
  Edit,
  Email,
  Phone,
  Home,
  Person,
  CalendarToday,
  AttachMoney
} from '@mui/icons-material';
import { format, differenceInDays } from 'date-fns';

import { LeaseStatusBadge } from './LeaseStatusBadge';
import type { Lease } from '@/types';

interface LeaseCardProps {
  lease: Lease;
  onView?: (lease: Lease) => void;
  onEdit?: (lease: Lease) => void;
  onContact?: (lease: Lease) => void;
  showActions?: boolean;
  compact?: boolean;
}

export const LeaseCard: React.FC<LeaseCardProps> = ({
  lease,
  onView,
  onEdit,
  onContact,
  showActions = true,
  compact = false
}) => {
  const daysUntilExpiry = differenceInDays(new Date(lease.endDate), new Date());
  const isExpiringSoon = daysUntilExpiry <= 30 && daysUntilExpiry >= 0;
  const isExpired = daysUntilExpiry < 0;

  return (
    <Card 
      sx={{ 
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        border: isExpiringSoon ? '2px solid' : undefined,
        borderColor: isExpiringSoon ? 'warning.main' : undefined
      }}
    >
      <CardContent sx={{ flex: 1 }}>
        {/* Header */}
        <Box display="flex" justifyContent="space-between" alignItems="flex-start" mb={2}>
          <Box>
            <Typography variant="h6" component="div" gutterBottom>
              Lease #{lease.id}
            </Typography>
            <LeaseStatusBadge status={lease.status} size="small" />
          </Box>
          
          {(isExpiringSoon || isExpired) && (
            <Chip
              label={isExpired ? 'Expired' : `${daysUntilExpiry} days left`}
              color={isExpired ? 'error' : 'warning'}
              size="small"
              variant="outlined"
            />
          )}
        </Box>

        {/* Tenant Info */}
        <Box display="flex" alignItems="center" gap={2} mb={2}>
          <Avatar>
            {lease.tenant.firstName.charAt(0)}{lease.tenant.lastName.charAt(0)}
          </Avatar>
          <Box>
            <Typography variant="subtitle1" fontWeight="medium">
              {lease.tenant.firstName} {lease.tenant.lastName}
            </Typography>
            <Typography variant="body2" color="textSecondary">
              {lease.tenant.email}
            </Typography>
          </Box>
        </Box>

        {/* Property Info */}
        <Box display="flex" alignItems="center" gap={1} mb={2}>
          <Home fontSize="small" color="action" />
          <Box>
            <Typography variant="body2" fontWeight="medium">
              {lease.unit?.property?.name}
            </Typography>
            <Typography variant="caption" color="textSecondary">
              Unit {lease.unit?.unitNumber} • {lease.unit?.bedrooms}br/{lease.unit?.bathrooms}ba
            </Typography>
          </Box>
        </Box>

        {!compact && (
          <>
            {/* Financial Info */}
            <Box display="flex" justifyContent="space-between" mb={2}>
              <Box textAlign="center">
                <Typography variant="h6" color="primary">
                  ${lease.rent.toLocaleString()}
                </Typography>
                <Typography variant="caption" color="textSecondary">
                  Monthly Rent
                </Typography>
              </Box>
              <Box textAlign="center">
                <Typography variant="h6">
                  ${lease.deposit.toLocaleString()}
                </Typography>
                <Typography variant="caption" color="textSecondary">
                  Deposit
                </Typography>
              </Box>
            </Box>

            {/* Lease Dates */}
            <Box display="flex" alignItems="center" gap={1} mb={1}>
              <CalendarToday fontSize="small" color="action" />
              <Typography variant="body2">
                {format(new Date(lease.startDate), 'MMM d, yyyy')} - {format(new Date(lease.endDate), 'MMM d, yyyy')}
              </Typography>
            </Box>

            {/* Lease Duration */}
            <Typography variant="body2" color="textSecondary">
              {lease.terms.duration} month term
            </Typography>
          </>
        )}
      </CardContent>

      {showActions && (
        <CardActions sx={{ justifyContent: 'space-between', px: 2, pb: 2 }}>
          <Box display="flex" gap={1}>
            <Tooltip title="View Details">
              <IconButton size="small" onClick={() => onView?.(lease)}>
                <Visibility />
              </IconButton>
            </Tooltip>
            
            <Tooltip title="Edit Lease">
              <IconButton size="small" onClick={() => onEdit?.(lease)} color="primary">
                <Edit />
              </IconButton>
            </Tooltip>
            
            <Tooltip title="Contact Tenant">
              <IconButton size="small" onClick={() => onContact?.(lease)} color="secondary">
                <Email />
              </IconButton>
            </Tooltip>
          </Box>

          <Button 
            size="small" 
            variant="outlined"
            onClick={() => onView?.(lease)}
          >
            View Details
          </Button>
        </CardActions>
      )}
    </Card>
  );
};