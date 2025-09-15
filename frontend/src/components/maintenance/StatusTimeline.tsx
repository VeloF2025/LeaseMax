/**
 * 🟢 WORKING: StatusTimeline component for displaying maintenance request status progression
 * Visual timeline showing request status changes with timestamps and user information
 */

import React from 'react';
import {
  Timeline,
  TimelineItem,
  TimelineSeparator,
  TimelineConnector,
  TimelineContent,
  TimelineDot,
  TimelineOppositeContent
} from '@mui/lab';
import {
  Box,
  Typography,
  Avatar,
  Paper,
  Chip
} from '@mui/material';
import {
  Assignment,
  PlayArrow,
  CheckCircle,
  Cancel,
  Person,
  AccessTime,
  Error as ErrorIcon,
  Info
} from '@mui/icons-material';
import { format } from 'date-fns';
import { MaintenanceRequest, RequestActivity, RequestStatus } from '../../types/maintenance.types';

interface StatusTimelineProps {
  request: MaintenanceRequest;
  activities?: RequestActivity[];
  compact?: boolean;
  showFuture?: boolean;
}

const StatusTimeline: React.FC<StatusTimelineProps> = ({
  request,
  activities = [],
  compact = false,
  showFuture = true
}) => {
  // Define status progression
  const statusProgression: RequestStatus[] = [
    'submitted',
    'assigned',
    'in_progress',
    'completed',
    'closed'
  ];

  const getStatusIcon = (status: RequestStatus) => {
    switch (status) {
      case 'submitted':
        return <Assignment />;
      case 'assigned':
        return <Person />;
      case 'in_progress':
        return <PlayArrow />;
      case 'completed':
        return <CheckCircle />;
      case 'closed':
        return <CheckCircle />;
      case 'cancelled':
        return <Cancel />;
      default:
        return <Info />;
    }
  };

  const getStatusColor = (status: RequestStatus, isActive: boolean, isCompleted: boolean) => {
    if (status === 'cancelled') return 'error';
    if (isCompleted) return 'success';
    if (isActive) return 'primary';
    return 'grey';
  };

  const getStatusTitle = (status: RequestStatus) => {
    switch (status) {
      case 'submitted':
        return 'Request Submitted';
      case 'assigned':
        return 'Technician Assigned';
      case 'in_progress':
        return 'Work In Progress';
      case 'completed':
        return 'Work Completed';
      case 'closed':
        return 'Request Closed';
      case 'cancelled':
        return 'Request Cancelled';
      default:
        return status.replace('_', ' ').toUpperCase();
    }
  };

  const getStatusTimestamp = (status: RequestStatus) => {
    switch (status) {
      case 'submitted':
        return request.submitted_at;
      case 'assigned':
        return request.assigned_at;
      case 'in_progress':
        return request.started_at;
      case 'completed':
        return request.completed_at;
      case 'closed':
        return request.closed_at;
      default:
        return null;
    }
  };

  const getCurrentStatusIndex = () => {
    if (request.status === 'cancelled') return -1;
    return statusProgression.indexOf(request.status);
  };

  const currentStatusIndex = getCurrentStatusIndex();
  const isCancelled = request.status === 'cancelled';

  // Build timeline items
  const timelineItems = [];

  // Add status progression items
  statusProgression.forEach((status, index) => {
    const timestamp = getStatusTimestamp(status);
    const isCompleted = index < currentStatusIndex || (index === currentStatusIndex && timestamp);
    const isActive = index === currentStatusIndex && !isCancelled;
    const isFuture = index > currentStatusIndex && showFuture && !isCancelled;
    
    // Skip future items if not showing them or if cancelled
    if (!showFuture && index > currentStatusIndex) return;
    if (isCancelled && index > statusProgression.indexOf('submitted')) return;

    timelineItems.push({
      id: `status-${status}`,
      status,
      timestamp,
      isCompleted,
      isActive,
      isFuture,
      user: status === 'assigned' ? request.assigned_to : request.requested_by,
      type: 'status'
    });
  });

  // Add cancellation if applicable
  if (isCancelled) {
    timelineItems.push({
      id: 'cancelled',
      status: 'cancelled' as RequestStatus,
      timestamp: request.updated_at, // Use updated_at as cancelled timestamp
      isCompleted: true,
      isActive: false,
      isFuture: false,
      user: request.requested_by,
      type: 'status'
    });
  }

  // Add activity items if provided
  activities.forEach((activity) => {
    timelineItems.push({
      id: activity.id,
      activity,
      timestamp: activity.timestamp,
      isCompleted: true,
      isActive: false,
      isFuture: false,
      user: activity.user,
      type: 'activity'
    });
  });

  // Sort by timestamp
  timelineItems.sort((a, b) => {
    const timeA = a.timestamp ? new Date(a.timestamp).getTime() : 0;
    const timeB = b.timestamp ? new Date(b.timestamp).getTime() : 0;
    return timeA - timeB;
  });

  return (
    <Timeline position={compact ? 'right' : 'alternate'}>
      {timelineItems.map((item, index) => (
        <TimelineItem key={item.id}>
          {!compact && (
            <TimelineOppositeContent sx={{ m: 'auto 0' }}>
              {item.timestamp ? (
                <Typography variant="body2" color="text.secondary">
                  {format(new Date(item.timestamp), 'MMM dd, yyyy HH:mm')}
                </Typography>
              ) : (
                <Typography variant="body2" color="text.disabled">
                  Pending
                </Typography>
              )}
            </TimelineOppositeContent>
          )}

          <TimelineSeparator>
            <TimelineDot
              color={
                item.type === 'status'
                  ? getStatusColor(item.status!, item.isActive, item.isCompleted) as any
                  : 'primary'
              }
              variant={item.isFuture ? 'outlined' : 'filled'}
              sx={{
                opacity: item.isFuture ? 0.5 : 1
              }}
            >
              {item.type === 'status' ? (
                getStatusIcon(item.status!)
              ) : (
                <Info />
              )}
            </TimelineDot>
            
            {index < timelineItems.length - 1 && (
              <TimelineConnector
                sx={{
                  opacity: item.isFuture ? 0.3 : 1
                }}
              />
            )}
          </TimelineSeparator>

          <TimelineContent sx={{ py: '12px', px: 2 }}>
            <Paper
              elevation={item.isActive ? 2 : 0}
              sx={{
                p: 2,
                backgroundColor: item.isFuture ? 'grey.50' : 'background.paper',
                border: item.isActive ? '2px solid' : '1px solid',
                borderColor: item.isActive ? 'primary.main' : 'divider',
                opacity: item.isFuture ? 0.7 : 1
              }}
            >
              <Typography variant="h6" component="h3" sx={{ mb: 1 }}>
                {item.type === 'status' ? getStatusTitle(item.status!) : item.activity?.description}
              </Typography>

              {compact && item.timestamp && (
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                  {format(new Date(item.timestamp), 'MMM dd, yyyy HH:mm')}
                </Typography>
              )}

              {item.user && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                  <Avatar sx={{ width: 24, height: 24 }}>
                    {item.user.first_name.charAt(0)}
                  </Avatar>
                  <Typography variant="body2" color="text.secondary">
                    {item.user.first_name} {item.user.last_name}
                  </Typography>
                  <Chip
                    label={item.user.role}
                    size="small"
                    variant="outlined"
                    sx={{ ml: 'auto' }}
                  />
                </Box>
              )}

              {item.activity?.metadata && (
                <Box sx={{ mt: 1 }}>
                  {Object.entries(item.activity.metadata).map(([key, value]) => (
                    <Typography key={key} variant="body2" color="text.secondary">
                      {key}: {String(value)}
                    </Typography>
                  ))}
                </Box>
              )}

              {item.isActive && (
                <Chip
                  label="Current Status"
                  color="primary"
                  size="small"
                  sx={{ mt: 1 }}
                />
              )}

              {item.isFuture && (
                <Chip
                  label="Upcoming"
                  variant="outlined"
                  size="small"
                  sx={{ mt: 1 }}
                />
              )}
            </Paper>
          </TimelineContent>
        </TimelineItem>
      ))}

      {/* SLA Deadline Warning */}
      {request.sla_deadline && request.is_overdue && (
        <TimelineItem>
          <TimelineOppositeContent sx={{ m: 'auto 0' }}>
            <Typography variant="body2" color="error.main">
              {format(new Date(request.sla_deadline), 'MMM dd, yyyy HH:mm')}
            </Typography>
          </TimelineOppositeContent>

          <TimelineSeparator>
            <TimelineDot color="error">
              <ErrorIcon />
            </TimelineDot>
          </TimelineSeparator>

          <TimelineContent sx={{ py: '12px', px: 2 }}>
            <Paper
              elevation={0}
              sx={{
                p: 2,
                backgroundColor: 'error.50',
                border: '2px solid',
                borderColor: 'error.main'
              }}
            >
              <Typography variant="h6" component="h3" color="error.main">
                SLA Deadline Exceeded
              </Typography>
              <Typography variant="body2" color="error.dark">
                This request has exceeded its SLA deadline and requires immediate attention.
              </Typography>
            </Paper>
          </TimelineContent>
        </TimelineItem>
      )}
    </Timeline>
  );
};

export default StatusTimeline;