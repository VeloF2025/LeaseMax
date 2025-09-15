// 🟢 WORKING: Lease timeline component for visualizing tenant lease history
import React from 'react';
import {
  Card,
  CardContent,
  CardHeader,
  Box,
  Typography,
  Chip,
  useTheme,
  Tooltip,
  Button,
  Collapse
} from '@mui/material';
import {
  Timeline,
  TimelineItem,
  TimelineSeparator,
  TimelineConnector,
  TimelineContent,
  TimelineDot,
} from '@mui/lab';
import {
  Home,
  CheckCircle,
  Cancel,
  Schedule,
  Refresh,
  ExpandMore,
  ExpandLess
} from '@mui/icons-material';
import { format, parseISO, differenceInDays } from 'date-fns';
import { LeaseHistory } from '../../types/tenant';
import TenantStatusBadge from './TenantStatusBadge';

export interface LeaseTimelineProps {
  leases: LeaseHistory[];
  showDetails?: boolean;
  maxItems?: number;
  onViewLease?: (lease: LeaseHistory) => void;
}

const LeaseTimeline: React.FC<LeaseTimelineProps> = ({
  leases,
  showDetails = true,
  maxItems = 5,
  onViewLease
}) => {
  const theme = useTheme();
  const [expanded, setExpanded] = React.useState(false);

  const sortedLeases = [...leases].sort((a, b) => 
    new Date(b.startDate).getTime() - new Date(a.startDate).getTime()
  );

  const displayLeases = expanded ? sortedLeases : sortedLeases.slice(0, maxItems);
  const hasMoreLeases = sortedLeases.length > maxItems;

  const formatDate = (dateString: string) => {
    return format(parseISO(dateString), 'MMM dd, yyyy');
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  };

  const calculateLeaseDuration = (startDate: string, endDate?: string) => {
    const start = parseISO(startDate);
    const end = endDate ? parseISO(endDate) : new Date();
    const days = differenceInDays(end, start);
    
    if (days < 30) {
      return `${days} days`;
    } else if (days < 365) {
      const months = Math.round(days / 30);
      return `${months} month${months > 1 ? 's' : ''}`;
    } else {
      const years = Math.round(days / 365);
      const remainingMonths = Math.round((days % 365) / 30);
      return `${years} year${years > 1 ? 's' : ''}${remainingMonths > 0 ? `, ${remainingMonths} month${remainingMonths > 1 ? 's' : ''}` : ''}`;
    }
  };

  const getTimelineDotIcon = (lease: LeaseHistory) => {
    switch (lease.status) {
      case 'active':
        return <CheckCircle sx={{ color: 'white' }} />;
      case 'expired':
        return <Schedule sx={{ color: 'white' }} />;
      case 'terminated':
        return <Cancel sx={{ color: 'white' }} />;
      case 'pending':
        return <Home sx={{ color: 'white' }} />;
      default:
        return <Home sx={{ color: 'white' }} />;
    }
  };

  const getTimelineDotColor = (lease: LeaseHistory) => {
    switch (lease.status) {
      case 'active':
        return 'success';
      case 'expired':
        return 'warning';
      case 'terminated':
        return 'error';
      case 'pending':
        return 'info';
      default:
        return 'grey';
    }
  };

  const isCurrentLease = (lease: LeaseHistory) => {
    return lease.status === 'active';
  };

  return (
    <Card>
      <CardHeader 
        title="Lease History"
        titleTypographyProps={{ variant: 'h6' }}
        action={
          <Chip 
            label={`${leases.length} lease${leases.length !== 1 ? 's' : ''}`} 
            size="small" 
            variant="outlined"
          />
        }
      />
      <CardContent sx={{ pt: 0 }}>
        {leases.length === 0 ? (
          <Box 
            display="flex" 
            flexDirection="column" 
            alignItems="center" 
            py={4}
            sx={{ color: 'text.secondary' }}
          >
            <Home sx={{ fontSize: 48, mb: 2, opacity: 0.5 }} />
            <Typography variant="body1">
              No lease history available
            </Typography>
          </Box>
        ) : (
          <>
            <Timeline>
              {displayLeases.map((lease, index) => (
                <TimelineItem key={lease.id}>
                  <TimelineSeparator>
                    <TimelineDot 
                      color={getTimelineDotColor(lease) as any}
                      sx={{
                        boxShadow: isCurrentLease(lease) ? 
                          `0 0 0 4px ${theme.palette.success.light}20` : 'none'
                      }}
                    >
                      {getTimelineDotIcon(lease)}
                    </TimelineDot>
                    {index < displayLeases.length - 1 && <TimelineConnector />}
                  </TimelineSeparator>
                  
                  <TimelineContent sx={{ pb: 3 }}>
                    <Box>
                      {/* Header with property name and status */}
                      <Box display="flex" alignItems="center" justifyContent="space-between" mb={1}>
                        <Typography variant="subtitle1" component="div">
                          {lease.propertyName}
                          {lease.unitNumber && (
                            <Typography component="span" color="text.secondary">
                              {' - Unit '}{lease.unitNumber}
                            </Typography>
                          )}
                        </Typography>
                        <TenantStatusBadge type="lease" status={lease.status} />
                      </Box>

                      {/* Date range */}
                      <Typography variant="body2" color="text.secondary" gutterBottom>
                        {formatDate(lease.startDate)} - {' '}
                        {lease.endDate ? formatDate(lease.endDate) : 'Present'}
                        <Typography component="span" sx={{ ml: 1, fontStyle: 'italic' }}>
                          ({calculateLeaseDuration(lease.startDate, lease.endDate)})
                        </Typography>
                      </Typography>

                      {showDetails && (
                        <Box sx={{ mt: 2 }}>
                          {/* Rent and deposit info */}
                          <Box display="flex" gap={2} mb={1}>
                            <Tooltip title="Monthly Rent">
                              <Chip
                                label={formatCurrency(lease.monthlyRent)}
                                size="small"
                                variant="outlined"
                                color="primary"
                              />
                            </Tooltip>
                            {lease.securityDeposit > 0 && (
                              <Tooltip title="Security Deposit">
                                <Chip
                                  label={`Deposit: ${formatCurrency(lease.securityDeposit)}`}
                                  size="small"
                                  variant="outlined"
                                />
                              </Tooltip>
                            )}
                          </Box>

                          {/* Renewal count */}
                          {lease.renewalCount > 0 && (
                            <Box display="flex" alignItems="center" mt={1}>
                              <Refresh sx={{ fontSize: 16, mr: 0.5, color: 'text.secondary' }} />
                              <Typography variant="caption" color="text.secondary">
                                Renewed {lease.renewalCount} time{lease.renewalCount > 1 ? 's' : ''}
                              </Typography>
                            </Box>
                          )}

                          {/* Early termination info */}
                          {lease.earlyTerminationDate && (
                            <Box mt={1}>
                              <Typography variant="caption" color="error.main">
                                Early termination: {formatDate(lease.earlyTerminationDate)}
                                {lease.terminationReason && (
                                  <Typography component="span" color="text.secondary">
                                    {' - '}{lease.terminationReason}
                                  </Typography>
                                )}
                              </Typography>
                            </Box>
                          )}

                          {/* View lease button */}
                          {onViewLease && (
                            <Box mt={2}>
                              <Button 
                                size="small" 
                                variant="outlined" 
                                onClick={() => onViewLease(lease)}
                              >
                                View Lease Details
                              </Button>
                            </Box>
                          )}
                        </Box>
                      )}
                    </Box>
                  </TimelineContent>
                </TimelineItem>
              ))}
            </Timeline>

            {/* Show more/less button */}
            {hasMoreLeases && (
              <Box display="flex" justifyContent="center" mt={2}>
                <Button
                  onClick={() => setExpanded(!expanded)}
                  startIcon={expanded ? <ExpandLess /> : <ExpandMore />}
                  size="small"
                  variant="text"
                >
                  {expanded ? 'Show Less' : `Show ${sortedLeases.length - maxItems} More`}
                </Button>
              </Box>
            )}

            {/* Summary stats */}
            {leases.length > 1 && (
              <Box 
                sx={{ 
                  mt: 3, 
                  pt: 2, 
                  borderTop: `1px solid ${theme.palette.divider}`,
                  display: 'flex',
                  justifyContent: 'space-around',
                  textAlign: 'center'
                }}
              >
                <Box>
                  <Typography variant="h6" color="primary.main">
                    {leases.length}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Total Leases
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="h6" color="success.main">
                    {leases.reduce((sum, lease) => sum + lease.renewalCount, 0)}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Total Renewals
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="h6">
                    {formatCurrency(
                      leases.reduce((sum, lease) => sum + lease.monthlyRent, 0) / leases.length
                    )}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Avg Monthly Rent
                  </Typography>
                </Box>
              </Box>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
};

export default LeaseTimeline;