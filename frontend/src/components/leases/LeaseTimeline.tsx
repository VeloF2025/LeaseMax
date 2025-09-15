// 🟢 WORKING: Lease timeline component for displaying lease history and milestones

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
  Typography,
  Box,
  Chip,
  Card,
  CardContent
} from '@mui/material';
import {
  Assignment,
  CheckCircle,
  Payment,
  Build,
  Refresh,
  Warning,
  Email,
  Description,
  Home
} from '@mui/icons-material';
import { format } from 'date-fns';

interface TimelineEvent {
  id: string;
  type: 'application' | 'lease_signed' | 'move_in' | 'payment' | 'maintenance' | 'renewal' | 'violation' | 'communication' | 'document' | 'move_out';
  title: string;
  description: string;
  date: string;
  status?: 'completed' | 'pending' | 'cancelled';
  amount?: number;
  metadata?: Record<string, any>;
}

interface LeaseTimelineProps {
  events: TimelineEvent[];
  compact?: boolean;
  maxEvents?: number;
}

const eventConfig: Record<TimelineEvent['type'], {
  icon: React.ReactElement;
  color: 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'info';
}> = {
  application: { icon: <Assignment />, color: 'info' },
  lease_signed: { icon: <CheckCircle />, color: 'success' },
  move_in: { icon: <Home />, color: 'primary' },
  payment: { icon: <Payment />, color: 'success' },
  maintenance: { icon: <Build />, color: 'warning' },
  renewal: { icon: <Refresh />, color: 'primary' },
  violation: { icon: <Warning />, color: 'error' },
  communication: { icon: <Email />, color: 'info' },
  document: { icon: <Description />, color: 'secondary' },
  move_out: { icon: <Home />, color: 'error' }
};

export const LeaseTimeline: React.FC<LeaseTimelineProps> = ({
  events,
  compact = false,
  maxEvents
}) => {
  const displayEvents = maxEvents ? events.slice(0, maxEvents) : events;
  const sortedEvents = displayEvents.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  if (events.length === 0) {
    return (
      <Card>
        <CardContent>
          <Typography variant="body2" color="textSecondary" textAlign="center">
            No timeline events to display
          </Typography>
        </CardContent>
      </Card>
    );
  }

  return (
    <Timeline position={compact ? 'right' : 'alternate'}>
      {sortedEvents.map((event, index) => {
        const config = eventConfig[event.type];
        const isLast = index === sortedEvents.length - 1;

        return (
          <TimelineItem key={event.id}>
            {!compact && (
              <TimelineOppositeContent
                sx={{ m: 'auto 0' }}
                align={index % 2 === 0 ? 'right' : 'left'}
                variant="body2"
                color="textSecondary"
              >
                {format(new Date(event.date), 'MMM d, yyyy')}
                <br />
                {format(new Date(event.date), 'h:mm a')}
              </TimelineOppositeContent>
            )}
            
            <TimelineSeparator>
              <TimelineDot color={config.color} variant="filled">
                {config.icon}
              </TimelineDot>
              {!isLast && <TimelineConnector />}
            </TimelineSeparator>
            
            <TimelineContent sx={{ py: '12px', px: 2 }}>
              <Box>
                <Box display="flex" alignItems="center" gap={1} mb={1}>
                  <Typography variant="h6" component="h3">
                    {event.title}
                  </Typography>
                  
                  {event.status && (
                    <Chip
                      label={event.status.charAt(0).toUpperCase() + event.status.slice(1)}
                      size="small"
                      color={
                        event.status === 'completed' ? 'success' :
                        event.status === 'pending' ? 'warning' :
                        'error'
                      }
                    />
                  )}

                  {event.amount && (
                    <Chip
                      label={`$${event.amount.toLocaleString()}`}
                      size="small"
                      variant="outlined"
                      color="primary"
                    />
                  )}
                </Box>

                <Typography variant="body2" color="textSecondary" paragraph>
                  {event.description}
                </Typography>

                {compact && (
                  <Typography variant="caption" color="textSecondary">
                    {format(new Date(event.date), 'MMM d, yyyy h:mm a')}
                  </Typography>
                )}

                {/* Display metadata if available */}
                {event.metadata && Object.keys(event.metadata).length > 0 && (
                  <Box mt={1}>
                    {Object.entries(event.metadata).map(([key, value]) => (
                      <Chip
                        key={key}
                        label={`${key}: ${value}`}
                        size="small"
                        variant="outlined"
                        sx={{ mr: 0.5, mb: 0.5 }}
                      />
                    ))}
                  </Box>
                )}
              </Box>
            </TimelineContent>
          </TimelineItem>
        );
      })}

      {maxEvents && events.length > maxEvents && (
        <TimelineItem>
          <TimelineSeparator>
            <TimelineDot color="grey" variant="outlined">
              ...
            </TimelineDot>
          </TimelineSeparator>
          <TimelineContent>
            <Typography variant="body2" color="textSecondary">
              {events.length - maxEvents} more events
            </Typography>
          </TimelineContent>
        </TimelineItem>
      )}
    </Timeline>
  );
};