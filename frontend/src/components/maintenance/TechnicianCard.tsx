/**
 * 🟢 WORKING: TechnicianCard component for displaying technician information and workload
 * Shows technician details, current assignments, skills, and availability
 */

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
  LinearProgress,
  IconButton,
  Badge,
  Tooltip,
  Divider
} from '@mui/material';
import {
  Person,
  Phone,
  Email,
  Assignment,
  CheckCircle,
  Schedule,
  Star,
  Message,
  LocationOn
} from '@mui/icons-material';
import { MaintenanceUser, WorkOrder } from '../../types/maintenance.types';

interface TechnicianCardProps {
  technician: MaintenanceUser & {
    skills?: string[];
    active_assignments?: number;
    completed_assignments?: number;
    average_rating?: number;
    availability_status?: 'available' | 'busy' | 'unavailable';
    current_location?: string;
    certifications?: string[];
  };
  workOrders?: WorkOrder[];
  onAssign?: (technicianId: string) => void;
  onContact?: (technician: MaintenanceUser) => void;
  onViewSchedule?: (technicianId: string) => void;
  variant?: 'default' | 'compact' | 'detailed';
  showActions?: boolean;
}

const TechnicianCard: React.FC<TechnicianCardProps> = ({
  technician,
  workOrders = [],
  onAssign,
  onContact,
  onViewSchedule,
  variant = 'default',
  showActions = true
}) => {
  const getAvailabilityColor = (status: string) => {
    switch (status) {
      case 'available':
        return 'success';
      case 'busy':
        return 'warning';
      case 'unavailable':
        return 'error';
      default:
        return 'default';
    }
  };

  const getAvailabilityText = (status: string) => {
    switch (status) {
      case 'available':
        return 'Available';
      case 'busy':
        return 'Busy';
      case 'unavailable':
        return 'Unavailable';
      default:
        return 'Unknown';
    }
  };

  const getWorkloadPercentage = () => {
    const maxAssignments = 10; // Configurable max assignments
    return Math.min((technician.active_assignments || 0) / maxAssignments * 100, 100);
  };

  const workloadColor = () => {
    const percentage = getWorkloadPercentage();
    if (percentage >= 90) return 'error';
    if (percentage >= 70) return 'warning';
    return 'success';
  };

  const renderStars = (rating: number) => {
    return Array.from({ length: 5 }, (_, index) => (
      <Star
        key={index}
        fontSize="small"
        sx={{
          color: index < rating ? 'warning.main' : 'grey.300'
        }}
      />
    ));
  };

  return (
    <Card 
      variant={variant === 'compact' ? 'outlined' : 'elevation'}
      sx={{
        position: 'relative',
        '&:hover': {
          elevation: variant === 'compact' ? 0 : 4,
          transform: 'translateY(-2px)',
          transition: 'all 0.2s ease-in-out'
        }
      }}
    >
      <CardContent sx={{ pb: variant === 'compact' ? 1 : 2 }}>
        {/* Header */}
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2, mb: 2 }}>
          <Badge
            overlap="circular"
            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            badgeContent={
              <Box
                sx={{
                  width: 12,
                  height: 12,
                  borderRadius: '50%',
                  backgroundColor: `${getAvailabilityColor(technician.availability_status || 'available')}.main`,
                  border: '2px solid white'
                }}
              />
            }
          >
            <Avatar
              sx={{ 
                width: variant === 'compact' ? 48 : 64, 
                height: variant === 'compact' ? 48 : 64 
              }}
            >
              {technician.first_name.charAt(0)}{technician.last_name.charAt(0)}
            </Avatar>
          </Badge>

          <Box sx={{ flex: 1 }}>
            <Typography variant="h6" component="h3" sx={{ fontWeight: 600 }}>
              {technician.first_name} {technician.last_name}
            </Typography>
            
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
              <Chip
                label={technician.role}
                size="small"
                color="primary"
                variant="outlined"
              />
              <Chip
                label={getAvailabilityText(technician.availability_status || 'available')}
                size="small"
                color={getAvailabilityColor(technician.availability_status || 'available') as any}
              />
            </Box>

            {/* Rating */}
            {technician.average_rating && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box sx={{ display: 'flex' }}>
                  {renderStars(technician.average_rating)}
                </Box>
                <Typography variant="body2" color="text.secondary">
                  ({technician.average_rating.toFixed(1)})
                </Typography>
              </Box>
            )}
          </Box>

          {/* Active assignments badge */}
          {(technician.active_assignments || 0) > 0 && (
            <Badge
              badgeContent={technician.active_assignments}
              color="primary"
              sx={{ position: 'absolute', top: 16, right: 16 }}
            >
              <Assignment />
            </Badge>
          )}
        </Box>

        {/* Contact Information */}
        {variant !== 'compact' && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mb: 2 }}>
            {technician.phone && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Phone fontSize="small" color="action" />
                <Typography variant="body2" color="text.secondary">
                  {technician.phone}
                </Typography>
              </Box>
            )}

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Email fontSize="small" color="action" />
              <Typography variant="body2" color="text.secondary">
                {technician.email}
              </Typography>
            </Box>

            {technician.current_location && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <LocationOn fontSize="small" color="action" />
                <Typography variant="body2" color="text.secondary">
                  {technician.current_location}
                </Typography>
              </Box>
            )}
          </Box>
        )}

        {/* Workload */}
        <Box sx={{ mb: 2 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
            <Typography variant="body2" color="text.secondary">
              Current Workload
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {technician.active_assignments || 0} active
            </Typography>
          </Box>
          <LinearProgress
            variant="determinate"
            value={getWorkloadPercentage()}
            color={workloadColor()}
            sx={{ height: 6, borderRadius: 3 }}
          />
        </Box>

        {/* Skills */}
        {technician.skills && technician.skills.length > 0 && variant !== 'compact' && (
          <Box sx={{ mb: 2 }}>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              Skills
            </Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
              {technician.skills.slice(0, 4).map((skill, index) => (
                <Chip
                  key={index}
                  label={skill}
                  size="small"
                  variant="outlined"
                  sx={{ fontSize: '0.75rem' }}
                />
              ))}
              {technician.skills.length > 4 && (
                <Chip
                  label={`+${technician.skills.length - 4} more`}
                  size="small"
                  variant="outlined"
                  sx={{ fontSize: '0.75rem' }}
                />
              )}
            </Box>
          </Box>
        )}

        {/* Performance Stats */}
        {variant === 'detailed' && (
          <>
            <Divider sx={{ my: 2 }} />
            <Box sx={{ display: 'flex', justifyContent: 'space-around', textAlign: 'center' }}>
              <Box>
                <Typography variant="h6" color="primary">
                  {technician.active_assignments || 0}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Active
                </Typography>
              </Box>
              <Box>
                <Typography variant="h6" color="success.main">
                  {technician.completed_assignments || 0}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Completed
                </Typography>
              </Box>
              <Box>
                <Typography variant="h6" color="warning.main">
                  {technician.average_rating?.toFixed(1) || 'N/A'}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Rating
                </Typography>
              </Box>
            </Box>
          </>
        )}

        {/* Certifications */}
        {technician.certifications && technician.certifications.length > 0 && variant === 'detailed' && (
          <>
            <Divider sx={{ my: 2 }} />
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                Certifications
              </Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                {technician.certifications.map((cert, index) => (
                  <Chip
                    key={index}
                    label={cert}
                    size="small"
                    color="secondary"
                    icon={<CheckCircle />}
                  />
                ))}
              </Box>
            </Box>
          </>
        )}

        {/* Current Work Orders */}
        {workOrders.length > 0 && variant !== 'compact' && (
          <>
            <Divider sx={{ my: 2 }} />
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                Current Assignments ({workOrders.length})
              </Typography>
              {workOrders.slice(0, 3).map((workOrder) => (
                <Box
                  key={workOrder.id}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    p: 1,
                    mb: 1,
                    backgroundColor: 'grey.50',
                    borderRadius: 1
                  }}
                >
                  <Typography variant="body2" sx={{ fontWeight: 500 }}>
                    {workOrder.title}
                  </Typography>
                  <Chip
                    label={workOrder.status}
                    size="small"
                    color={workOrder.status === 'completed' ? 'success' : 'primary'}
                  />
                </Box>
              ))}
              {workOrders.length > 3 && (
                <Typography variant="caption" color="text.secondary">
                  +{workOrders.length - 3} more assignments
                </Typography>
              )}
            </Box>
          </>
        )}
      </CardContent>

      {/* Actions */}
      {showActions && (
        <CardActions sx={{ pt: 0 }}>
          <Button
            size="small"
            startIcon={<Assignment />}
            onClick={() => onAssign?.(technician.id)}
            disabled={technician.availability_status === 'unavailable'}
          >
            Assign Work
          </Button>
          
          <Button
            size="small"
            startIcon={<Message />}
            onClick={() => onContact?.(technician)}
          >
            Contact
          </Button>
          
          <Button
            size="small"
            startIcon={<Schedule />}
            onClick={() => onViewSchedule?.(technician.id)}
          >
            Schedule
          </Button>
        </CardActions>
      )}
    </Card>
  );
};

export default TechnicianCard;