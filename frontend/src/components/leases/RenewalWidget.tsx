// 🟢 WORKING: Lease renewal widget for quick renewal actions and status

import React from 'react';
import {
  Card,
  CardContent,
  CardActions,
  Typography,
  Button,
  Box,
  Chip,
  LinearProgress,
  Alert,
  IconButton,
  Tooltip
} from '@mui/material';
import {
  Refresh,
  Schedule,
  TrendingUp,
  Warning,
  CheckCircle,
  Email,
  Visibility
} from '@mui/icons-material';
import { format, differenceInDays, isBefore } from 'date-fns';

import { LeaseStatusBadge } from './LeaseStatusBadge';
import type { Lease, LeaseRenewal, RenewalStatus } from '@/types';

interface RenewalWidgetProps {
  lease: Lease;
  renewal?: LeaseRenewal;
  onCreateRenewal?: (lease: Lease) => void;
  onViewRenewal?: (renewal: LeaseRenewal) => void;
  onSendReminder?: (renewal: LeaseRenewal) => void;
  compact?: boolean;
}

const renewalStatusConfig: Record<RenewalStatus, {
  color: 'success' | 'warning' | 'error' | 'info' | 'default';
  label: string;
  icon: React.ReactElement;
}> = {
  pending: { color: 'warning', label: 'Pending Response', icon: <Schedule /> },
  accepted: { color: 'success', label: 'Accepted', icon: <CheckCircle /> },
  rejected: { color: 'error', label: 'Rejected', icon: <Warning /> },
  completed: { color: 'success', label: 'Completed', icon: <CheckCircle /> },
  cancelled: { color: 'default', label: 'Cancelled', icon: <Warning /> },
  negotiating: { color: 'info', label: 'Negotiating', icon: <TrendingUp /> }
};

export const RenewalWidget: React.FC<RenewalWidgetProps> = ({
  lease,
  renewal,
  onCreateRenewal,
  onViewRenewal,
  onSendReminder,
  compact = false
}) => {
  const today = new Date();
  const leaseEndDate = new Date(lease.endDate);
  const daysUntilExpiry = differenceInDays(leaseEndDate, today);
  const isExpiring = daysUntilExpiry <= 90 && daysUntilExpiry > 0;
  const isExpired = daysUntilExpiry <= 0;
  const isExpiringSoon = daysUntilExpiry <= 30 && daysUntilExpiry > 0;

  // Calculate renewal timeline progress
  const getRenewalProgress = () => {
    if (!renewal) return 0;
    
    switch (renewal.status) {
      case 'pending': return 25;
      case 'negotiating': return 50;
      case 'accepted': return 75;
      case 'completed': return 100;
      case 'rejected':
      case 'cancelled': return 0;
      default: return 0;
    }
  };

  const getUrgencyLevel = () => {
    if (isExpired) return 'expired';
    if (daysUntilExpiry <= 7) return 'critical';
    if (daysUntilExpiry <= 30) return 'urgent';
    if (daysUntilExpiry <= 60) return 'attention';
    return 'normal';
  };

  const urgencyColors = {
    expired: 'error.main',
    critical: 'error.main',
    urgent: 'warning.main',
    attention: 'info.main',
    normal: 'text.primary'
  };

  const urgencyLevel = getUrgencyLevel();
  const renewalProgress = getRenewalProgress();

  if (compact) {
    return (
      <Box>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={1}>
          <Typography variant="body2" fontWeight="medium">
            Lease Renewal
          </Typography>
          {renewal && (
            <Chip
              {...renewalStatusConfig[renewal.status]}
              size="small"
              icon={renewalStatusConfig[renewal.status].icon}
            />
          )}
        </Box>
        
        <Typography variant="body2" color={urgencyColors[urgencyLevel]}>
          {isExpired 
            ? 'Lease expired' 
            : `${daysUntilExpiry} days until expiry`
          }
        </Typography>
        
        {renewal && (
          <Box mt={1}>
            <LinearProgress 
              variant="determinate" 
              value={renewalProgress} 
              sx={{ height: 6, borderRadius: 3 }}
            />
            <Typography variant="caption" color="textSecondary" sx={{ mt: 0.5, display: 'block' }}>
              {renewalProgress}% complete
            </Typography>
          </Box>
        )}
      </Box>
    );
  }

  return (
    <Card 
      sx={{ 
        border: isExpiringSoon ? 2 : 1,
        borderColor: isExpiringSoon ? 'warning.main' : 'divider'
      }}
    >
      <CardContent>
        <Box display="flex" justifyContent="space-between" alignItems="flex-start" mb={2}>
          <Typography variant="h6">
            Lease Renewal Status
          </Typography>
          <LeaseStatusBadge status={lease.status} size="small" />
        </Box>

        {/* Expiry Information */}
        <Box mb={3}>
          <Typography 
            variant="h4" 
            color={urgencyColors[urgencyLevel]}
            fontWeight="bold"
            gutterBottom
          >
            {daysUntilExpiry}
          </Typography>
          <Typography variant="body2" color="textSecondary">
            {isExpired 
              ? 'Days since expiry' 
              : 'Days until lease expires'
            }
          </Typography>
          <Typography variant="body2" color="textSecondary">
            Expires: {format(leaseEndDate, 'MMM d, yyyy')}
          </Typography>
        </Box>

        {/* Renewal Status */}
        {renewal ? (
          <Box mb={3}>
            <Box display="flex" alignItems="center" gap={1} mb={2}>
              <Chip
                {...renewalStatusConfig[renewal.status]}
                icon={renewalStatusConfig[renewal.status].icon}
              />
              <Typography variant="body2">
                Offer sent {format(new Date(renewal.offerDate), 'MMM d')}
              </Typography>
            </Box>
            
            <Box mb={2}>
              <Box display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                <Typography variant="body2">Renewal Progress</Typography>
                <Typography variant="body2">{renewalProgress}%</Typography>
              </Box>
              <LinearProgress 
                variant="determinate" 
                value={renewalProgress}
                color={
                  renewalProgress === 100 ? 'success' :
                  renewalProgress >= 50 ? 'info' : 'warning'
                }
                sx={{ height: 8, borderRadius: 4 }}
              />
            </Box>

            <Box display="flex" justify="space-between" alignItems="center">
              <Box>
                <Typography variant="body2" fontWeight="medium">
                  New Rent: ${renewal.newRent.toLocaleString()}
                </Typography>
                <Typography variant="caption" color="textSecondary">
                  {renewal.rentIncreasePercentage > 0 ? '+' : ''}{renewal.rentIncreasePercentage.toFixed(1)}% increase
                </Typography>
              </Box>
              
              {renewal.responseDeadline && isBefore(new Date(), new Date(renewal.responseDeadline)) && (
                <Box textAlign="right">
                  <Typography variant="caption" color="textSecondary">
                    Response due
                  </Typography>
                  <Typography variant="body2" fontWeight="medium">
                    {format(new Date(renewal.responseDeadline), 'MMM d')}
                  </Typography>
                </Box>
              )}
            </Box>
          </Box>
        ) : (
          <Box mb={3}>
            {isExpiring || isExpired ? (
              <Alert 
                severity={isExpired ? 'error' : isExpiringSoon ? 'warning' : 'info'}
                sx={{ mb: 2 }}
              >
                {isExpired 
                  ? 'Lease has expired. Immediate action required.'
                  : isExpiringSoon
                    ? 'Lease expires soon. Consider sending renewal offer.'
                    : 'Lease expiring within 90 days. Plan renewal process.'
                }
              </Alert>
            ) : (
              <Typography variant="body2" color="textSecondary">
                No renewal offer has been sent yet.
              </Typography>
            )}
          </Box>
        )}

        {/* Quick Stats */}
        <Box display="flex" justify="space-between" textAlign="center">
          <Box>
            <Typography variant="h6" color="primary">
              ${lease.rent.toLocaleString()}
            </Typography>
            <Typography variant="caption">Current Rent</Typography>
          </Box>
          
          <Box>
            <Typography variant="h6">
              {lease.terms.duration}
            </Typography>
            <Typography variant="caption">Months</Typography>
          </Box>
          
          <Box>
            <Typography variant="h6" color={lease.terms.renewalOption ? 'success.main' : 'error.main'}>
              {lease.terms.renewalOption ? 'Yes' : 'No'}
            </Typography>
            <Typography variant="caption">Renewable</Typography>
          </Box>
        </Box>
      </CardContent>

      <CardActions sx={{ justifyContent: 'space-between', px: 2, pb: 2 }}>
        <Box display="flex" gap={1}>
          {renewal ? (
            <>
              <Tooltip title="View Renewal Details">
                <IconButton size="small" onClick={() => onViewRenewal?.(renewal)}>
                  <Visibility />
                </IconButton>
              </Tooltip>
              
              {renewal.status === 'pending' && (
                <Tooltip title="Send Reminder">
                  <IconButton size="small" onClick={() => onSendReminder?.(renewal)}>
                    <Email />
                  </IconButton>
                </Tooltip>
              )}
            </>
          ) : (
            <Button
              variant="contained"
              startIcon={<Refresh />}
              onClick={() => onCreateRenewal?.(lease)}
              disabled={!lease.terms.renewalOption}
              size="small"
            >
              Create Renewal Offer
            </Button>
          )}
        </Box>

        {(isExpiring || isExpired) && (
          <Chip
            label={urgencyLevel.toUpperCase()}
            color={urgencyLevel === 'expired' || urgencyLevel === 'critical' ? 'error' : 'warning'}
            size="small"
            variant="outlined"
          />
        )}
      </CardActions>
    </Card>
  );
};