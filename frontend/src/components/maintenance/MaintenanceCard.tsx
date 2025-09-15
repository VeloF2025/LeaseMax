/**
 * 🟢 WORKING: MaintenanceCard component for displaying maintenance requests
 * Displays request details with priority indicators, status, and action buttons
 */

import React from 'react';
import {
  Card,
  CardContent,
  CardActions,
  Typography,
  Box,
  Button,
  Chip,
  Avatar,
  IconButton,
  Menu,
  MenuItem,
  Tooltip,
  Divider
} from '@mui/material';
import {
  MoreVert,
  Person,
  AccessTime,
  LocationOn,
  Assignment,
  Warning,
  CheckCircle,
  Error as ErrorIcon
} from '@mui/icons-material';
import { format, formatDistanceToNow } from 'date-fns';
import PriorityBadge from './PriorityBadge';
import { MaintenanceRequest, Priority, RequestStatus } from '../../types/maintenance.types';

interface MaintenanceCardProps {
  request: MaintenanceRequest;
  onView?: (request: MaintenanceRequest) => void;
  onEdit?: (request: MaintenanceRequest) => void;
  onAssign?: (request: MaintenanceRequest) => void;
  onUpdateStatus?: (request: MaintenanceRequest, status: RequestStatus) => void;
  variant?: 'default' | 'compact' | 'detailed';
  showActions?: boolean;
}

const MaintenanceCard: React.FC<MaintenanceCardProps> = ({
  request,
  onView,
  onEdit,
  onAssign,
  onUpdateStatus,
  variant = 'default',
  showActions = true
}) => {
  const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);
  const open = Boolean(anchorEl);

  const handleMenuClick = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const getStatusIcon = (status: RequestStatus) => {
    switch (status) {
      case 'completed':
        return <CheckCircle color="success" />;
      case 'in_progress':
        return <Assignment color="primary" />;
      case 'cancelled':
        return <ErrorIcon color="error" />;
      default:
        return <AccessTime color="warning" />;
    }
  };

  const getStatusColor = (status: RequestStatus) => {
    switch (status) {
      case 'submitted':
        return 'default';
      case 'assigned':
        return 'primary';
      case 'in_progress':
        return 'warning';
      case 'completed':
        return 'success';
      case 'closed':
        return 'secondary';
      case 'cancelled':
        return 'error';
      default:
        return 'default';
    }
  };

  const isOverdue = request.is_overdue;
  const cardVariant = variant === 'compact' ? 'outlined' : 'elevation';

  return (
    <Card 
      variant={cardVariant}
      sx={{
        mb: 2,
        border: isOverdue ? '2px solid' : undefined,
        borderColor: isOverdue ? 'error.main' : undefined,
        position: 'relative',
        '&:hover': {
          elevation: variant === 'compact' ? 0 : 4,
          transform: 'translateY(-2px)',
          transition: 'all 0.2s ease-in-out'
        }
      }}
    >
      {/* Overdue indicator */}
      {isOverdue && (
        <Box
          sx={{
            position: 'absolute',
            top: 0,
            right: 0,
            background: 'error.main',
            color: 'white',
            px: 1,
            py: 0.5,
            borderBottomLeftRadius: 8
          }}
        >
          <Typography variant="caption" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Warning fontSize="small" />
            OVERDUE
          </Typography>
        </Box>
      )}

      <CardContent sx={{ pb: variant === 'compact' ? 1 : 2 }}>
        {/* Header */}
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2, mb: 2 }}>
          <Box sx={{ flex: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
              <Typography variant="h6" component="h3" sx={{ fontWeight: 600 }}>
                {request.title}
              </Typography>
              <Chip
                label={request.request_id}
                size="small"
                variant="outlined"
                sx={{ fontSize: '0.75rem' }}
              />
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 1 }}>
              <PriorityBadge priority={request.priority} />
              <Chip
                icon={getStatusIcon(request.status)}
                label={request.status.replace('_', ' ').toUpperCase()}
                color={getStatusColor(request.status) as any}
                size="small"
              />
            </Box>
          </Box>

          {showActions && (
            <IconButton size="small" onClick={handleMenuClick}>
              <MoreVert />
            </IconButton>
          )}
        </Box>

        {/* Content */}
        {variant !== 'compact' && (
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {request.description.length > 150
              ? `${request.description.substring(0, 150)}...`
              : request.description
            }
          </Typography>
        )}

        {/* Details */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <LocationOn fontSize="small" color="action" />
            <Typography variant="body2" color="text.secondary">
              {request.unit.property_name} - Unit {request.unit.unit_number}
            </Typography>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <AccessTime fontSize="small" color="action" />
            <Typography variant="body2" color="text.secondary">
              Submitted {formatDistanceToNow(new Date(request.submitted_at), { addSuffix: true })}
            </Typography>
          </Box>

          {request.assigned_to && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Avatar sx={{ width: 20, height: 20 }}>
                <Person fontSize="small" />
              </Avatar>
              <Typography variant="body2" color="text.secondary">
                Assigned to {request.assigned_to.first_name} {request.assigned_to.last_name}
              </Typography>
            </Box>
          )}

          {request.scheduled_date && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Assignment fontSize="small" color="action" />
              <Typography variant="body2" color="text.secondary">
                Scheduled for {format(new Date(request.scheduled_date), 'MMM dd, yyyy HH:mm')}
              </Typography>
            </Box>
          )}
        </Box>

        {/* SLA Information */}
        {variant === 'detailed' && request.sla_deadline && (
          <>
            <Divider sx={{ my: 2 }} />
            <Box>
              <Typography variant="subtitle2" sx={{ mb: 1 }}>
                SLA Information
              </Typography>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="body2" color="text.secondary">
                  Deadline: {format(new Date(request.sla_deadline), 'MMM dd, yyyy HH:mm')}
                </Typography>
                {request.response_time && (
                  <Typography variant="body2" color="text.secondary">
                    Response Time: {request.response_time.toFixed(1)}h
                  </Typography>
                )}
              </Box>
            </Box>
          </>
        )}

        {/* Category and Tenant */}
        {variant === 'detailed' && (
          <>
            <Divider sx={{ my: 2 }} />
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Chip
                label={request.category.name}
                size="small"
                color="default"
                variant="outlined"
              />
              {request.unit.tenant_name && (
                <Typography variant="body2" color="text.secondary">
                  Tenant: {request.unit.tenant_name}
                </Typography>
              )}
            </Box>
          </>
        )}
      </CardContent>

      {/* Actions */}
      {showActions && variant !== 'compact' && (
        <CardActions sx={{ pt: 0 }}>
          <Button size="small" onClick={() => onView?.(request)}>
            View Details
          </Button>
          {request.status === 'submitted' && (
            <Button size="small" color="primary" onClick={() => onAssign?.(request)}>
              Assign
            </Button>
          )}
          {(request.status === 'submitted' || request.status === 'assigned') && (
            <Button size="small" onClick={() => onEdit?.(request)}>
              Edit
            </Button>
          )}
        </CardActions>
      )}

      {/* Context Menu */}
      <Menu
        anchorEl={anchorEl}
        open={open}
        onClose={handleMenuClose}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
      >
        <MenuItem onClick={() => { handleMenuClose(); onView?.(request); }}>
          View Details
        </MenuItem>
        <MenuItem onClick={() => { handleMenuClose(); onEdit?.(request); }}>
          Edit Request
        </MenuItem>
        {request.status === 'submitted' && (
          <MenuItem onClick={() => { handleMenuClose(); onAssign?.(request); }}>
            Assign Technician
          </MenuItem>
        )}
        {request.status !== 'completed' && request.status !== 'cancelled' && (
          <>
            <Divider />
            <MenuItem onClick={() => { handleMenuClose(); onUpdateStatus?.(request, 'in_progress'); }}>
              Mark In Progress
            </MenuItem>
            <MenuItem onClick={() => { handleMenuClose(); onUpdateStatus?.(request, 'completed'); }}>
              Mark Completed
            </MenuItem>
            <MenuItem onClick={() => { handleMenuClose(); onUpdateStatus?.(request, 'cancelled'); }}>
              Cancel Request
            </MenuItem>
          </>
        )}
      </Menu>
    </Card>
  );
};

export default MaintenanceCard;