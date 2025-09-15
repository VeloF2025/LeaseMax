// 🟢 WORKING: Tenant card component for displaying tenant summary information
import React from 'react';
import {
  Card,
  CardContent,
  CardActions,
  Typography,
  Avatar,
  Box,
  Chip,
  IconButton,
  Tooltip,
  Grid,
  Divider
} from '@mui/material';
import {
  Phone,
  Email,
  Sms,
  Visibility,
  Edit,
  Home,
  CalendarToday,
  AttachMoney
} from '@mui/icons-material';
import { format } from 'date-fns';
import { TenantUser } from '../../types/tenant';
import TenantStatusBadge from './TenantStatusBadge';

export interface TenantCardProps {
  tenant: TenantUser & {
    currentLease?: {
      propertyName: string;
      unitNumber: string;
      monthlyRent: number;
      leaseStatus: 'active' | 'expired' | 'pending';
    };
    paymentStatus?: 'current' | 'overdue' | 'partial';
    lastPayment?: {
      date: string;
      amount: number;
    };
  };
  onView?: (tenant: TenantUser) => void;
  onEdit?: (tenant: TenantUser) => void;
  onContact?: (tenant: TenantUser, method: 'email' | 'phone' | 'sms') => void;
  showActions?: boolean;
}

const TenantCard: React.FC<TenantCardProps> = ({
  tenant,
  onView,
  onEdit,
  onContact,
  showActions = true
}) => {
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  };

  const formatDate = (dateString: string) => {
    return format(new Date(dateString), 'MMM dd, yyyy');
  };

  const getInitials = (firstName: string, lastName: string) => {
    return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
  };

  return (
    <Card 
      sx={{ 
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        transition: 'all 0.2s ease-in-out',
        '&:hover': {
          transform: 'translateY(-2px)',
          boxShadow: (theme) => theme.shadows[4]
        }
      }}
    >
      <CardContent sx={{ flexGrow: 1, pb: 1 }}>
        {/* Tenant Header */}
        <Box display="flex" alignItems="center" mb={2}>
          <Avatar
            src={tenant.avatar}
            alt={`${tenant.firstName} ${tenant.lastName}`}
            sx={{ 
              width: 56, 
              height: 56, 
              mr: 2,
              bgcolor: 'primary.main',
              fontSize: '1.25rem'
            }}
          >
            {!tenant.avatar && getInitials(tenant.firstName, tenant.lastName)}
          </Avatar>
          <Box flexGrow={1}>
            <Typography variant="h6" component="div" noWrap>
              {tenant.firstName} {tenant.lastName}
            </Typography>
            <Typography variant="body2" color="text.secondary" noWrap>
              {tenant.email}
            </Typography>
            {tenant.phone && (
              <Typography variant="body2" color="text.secondary" noWrap>
                {tenant.phone}
              </Typography>
            )}
          </Box>
          {!tenant.isActive && (
            <Chip 
              label="Inactive" 
              color="default" 
              size="small" 
              variant="outlined"
            />
          )}
        </Box>

        {/* Property & Lease Info */}
        {tenant.currentLease && (
          <Box mb={2}>
            <Box display="flex" alignItems="center" mb={1}>
              <Home fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} />
              <Typography variant="body2" color="text.secondary">
                {tenant.currentLease.propertyName}
              </Typography>
            </Box>
            <Box display="flex" alignItems="center" justifyContent="space-between" mb={1}>
              <Typography variant="body2">
                Unit {tenant.currentLease.unitNumber}
              </Typography>
              <Typography variant="body2" fontWeight="medium">
                {formatCurrency(tenant.currentLease.monthlyRent)}/mo
              </Typography>
            </Box>
            <Box display="flex" justifyContent="space-between" alignItems="center">
              <TenantStatusBadge type="lease" status={tenant.currentLease.leaseStatus} />
              {tenant.paymentStatus && (
                <TenantStatusBadge type="payment" status={tenant.paymentStatus} />
              )}
            </Box>
          </Box>
        )}

        {/* Payment Info */}
        {tenant.lastPayment && (
          <>
            <Divider sx={{ my: 1.5 }} />
            <Box display="flex" alignItems="center" justifyContent="space-between">
              <Typography variant="body2" color="text.secondary">
                Last Payment
              </Typography>
              <Box textAlign="right">
                <Typography variant="body2" fontWeight="medium">
                  {formatCurrency(tenant.lastPayment.amount)}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {formatDate(tenant.lastPayment.date)}
                </Typography>
              </Box>
            </Box>
          </>
        )}

        {/* Tenant Since */}
        <Divider sx={{ my: 1.5 }} />
        <Box display="flex" alignItems="center">
          <CalendarToday fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} />
          <Typography variant="body2" color="text.secondary">
            Tenant since {formatDate(tenant.createdAt)}
          </Typography>
        </Box>
      </CardContent>

      {/* Actions */}
      {showActions && (
        <CardActions sx={{ justifyContent: 'space-between', px: 2, py: 1 }}>
          <Box>
            {tenant.phone && (
              <Tooltip title="Call">
                <IconButton 
                  size="small"
                  onClick={() => onContact?.(tenant, 'phone')}
                  color="primary"
                >
                  <Phone fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
            <Tooltip title="Email">
              <IconButton 
                size="small"
                onClick={() => onContact?.(tenant, 'email')}
                color="primary"
              >
                <Email fontSize="small" />
              </IconButton>
            </Tooltip>
            {tenant.phone && (
              <Tooltip title="SMS">
                <IconButton 
                  size="small"
                  onClick={() => onContact?.(tenant, 'sms')}
                  color="primary"
                >
                  <Sms fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
          </Box>
          
          <Box>
            {onEdit && (
              <Tooltip title="Edit">
                <IconButton 
                  size="small"
                  onClick={() => onEdit(tenant)}
                >
                  <Edit fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
            {onView && (
              <Tooltip title="View Profile">
                <IconButton 
                  size="small"
                  onClick={() => onView(tenant)}
                  color="primary"
                >
                  <Visibility fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
          </Box>
        </CardActions>
      )}
    </Card>
  );
};

export default TenantCard;