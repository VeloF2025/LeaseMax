// 🟢 WORKING: Notification panel component for alerts and notifications

import React, { useState } from 'react';
import {
  Box,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  ListItemSecondaryAction,
  Avatar,
  Typography,
  IconButton,
  Chip,
  Button,
  Menu,
  MenuItem,
  Skeleton,
  Divider,
  Badge,
  Tooltip,
  Alert,
} from '@mui/material';
import {
  Notifications as NotificationsIcon,
  Info as InfoIcon,
  Warning as WarningIcon,
  Error as ErrorIcon,
  CheckCircle as SuccessIcon,
  Campaign as MarketingIcon,
  MoreVert as MoreVertIcon,
  MarkAsUnread as MarkUnreadIcon,
  Delete as DeleteIcon,
  Launch as LaunchIcon,
  Close as CloseIcon,
} from '@mui/icons-material';
import { formatDistanceToNow } from 'date-fns';
import { useSnackbar } from 'notistack';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { notificationApi } from '@/services/api/communicationsApi';
import type { Notification } from '@/types/communications';

interface NotificationPanelProps {
  notifications: Notification[];
  loading: boolean;
}

interface NotificationItemProps {
  notification: Notification;
  onMarkRead: () => void;
  onDelete: () => void;
  onAction?: () => void;
}

const NotificationItem: React.FC<NotificationItemProps> = ({
  notification,
  onMarkRead,
  onDelete,
  onAction,
}) => {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const menuOpen = Boolean(anchorEl);

  const getNotificationIcon = () => {
    switch (notification.type) {
      case 'success':
        return <SuccessIcon color="success" />;
      case 'warning':
        return <WarningIcon color="warning" />;
      case 'error':
        return <ErrorIcon color="error" />;
      case 'marketing':
        return <MarketingIcon color="info" />;
      default:
        return <InfoIcon color="info" />;
    }
  };

  const getPriorityColor = () => {
    switch (notification.priority) {
      case 'urgent':
        return 'error';
      case 'high':
        return 'warning';
      case 'medium':
        return 'info';
      default:
        return 'default';
    }
  };

  const getCategoryLabel = () => {
    switch (notification.category) {
      case 'message':
        return 'Message';
      case 'maintenance':
        return 'Maintenance';
      case 'payment':
        return 'Payment';
      case 'lease':
        return 'Lease';
      case 'system':
        return 'System';
      case 'marketing':
        return 'Marketing';
      default:
        return 'General';
    }
  };

  const handleMenuClick = (event: React.MouseEvent<HTMLElement>) => {
    event.stopPropagation();
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleAction = () => {
    if (notification.metadata?.actionUrl) {
      window.open(notification.metadata.actionUrl, '_blank');
    }
    if (onAction) {
      onAction();
    }
  };

  return (
    <>
      <ListItem
        button={!!notification.metadata?.actionUrl || !!onAction}
        onClick={notification.metadata?.actionUrl || onAction ? handleAction : undefined}
        sx={{
          py: 2,
          px: 2,
          bgcolor: notification.isRead ? 'transparent' : 'action.hover',
          borderLeft: notification.isRead ? 0 : 3,
          borderColor: `${getPriorityColor()}.main`,
          '&:hover': {
            bgcolor: 'action.hover',
          },
        }}
      >
        <ListItemAvatar>
          <Badge
            color={getPriorityColor() as any}
            variant="dot"
            invisible={notification.isRead || notification.priority === 'low'}
          >
            <Avatar
              sx={{
                bgcolor: notification.isRead ? 'grey.300' : `${getPriorityColor()}.main`,
                color: notification.isRead ? 'text.secondary' : 'white',
              }}
            >
              {getNotificationIcon()}
            </Avatar>
          </Badge>
        </ListItemAvatar>

        <ListItemText
          primary={
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Typography
                variant="subtitle2"
                sx={{
                  fontWeight: notification.isRead ? 'normal' : 'bold',
                  flex: 1,
                }}
              >
                {notification.title}
              </Typography>
              
              <Chip
                label={getCategoryLabel()}
                size="small"
                variant="outlined"
                sx={{ fontSize: '0.7rem', height: 18 }}
              />
            </Box>
          }
          secondary={
            <Box>
              <Typography
                variant="body2"
                sx={{
                  color: notification.isRead ? 'text.secondary' : 'text.primary',
                  mb: 0.5,
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                }}
              >
                {notification.message}
              </Typography>
              
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="caption" color="text.secondary">
                  {formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })}
                </Typography>
                
                {notification.metadata?.actionText && (
                  <Typography variant="caption" color="primary">
                    {notification.metadata.actionText}
                  </Typography>
                )}
              </Box>
            </Box>
          }
        />

        <ListItemSecondaryAction>
          <IconButton
            edge="end"
            size="small"
            onClick={handleMenuClick}
            sx={{ opacity: 0.7 }}
          >
            <MoreVertIcon fontSize="small" />
          </IconButton>
        </ListItemSecondaryAction>
      </ListItem>

      {/* Context Menu */}
      <Menu
        anchorEl={anchorEl}
        open={menuOpen}
        onClose={handleMenuClose}
        onClick={handleMenuClose}
      >
        {!notification.isRead ? (
          <MenuItem onClick={onMarkRead}>
            <CheckCircle sx={{ mr: 1 }} />
            Mark as read
          </MenuItem>
        ) : (
          <MenuItem onClick={onMarkRead}>
            <MarkUnreadIcon sx={{ mr: 1 }} />
            Mark as unread
          </MenuItem>
        )}
        
        {notification.metadata?.actionUrl && (
          <MenuItem onClick={handleAction}>
            <LaunchIcon sx={{ mr: 1 }} />
            {notification.metadata.actionText || 'Open'}
          </MenuItem>
        )}
        
        <Divider />
        
        <MenuItem onClick={onDelete} sx={{ color: 'error.main' }}>
          <DeleteIcon sx={{ mr: 1 }} />
          Delete
        </MenuItem>
      </Menu>
    </>
  );
};

const NotificationSkeleton: React.FC = () => (
  <List>
    {Array.from({ length: 8 }).map((_, index) => (
      <ListItem key={index} sx={{ py: 2 }}>
        <ListItemAvatar>
          <Skeleton variant="circular" width={40} height={40} />
        </ListItemAvatar>
        <ListItemText
          primary={<Skeleton variant="text" width="70%" />}
          secondary={
            <Box>
              <Skeleton variant="text" width="100%" />
              <Skeleton variant="text" width="60%" />
              <Skeleton variant="text" width="30%" />
            </Box>
          }
        />
      </ListItem>
    ))}
  </List>
);

export const NotificationPanel: React.FC<NotificationPanelProps> = ({
  notifications,
  loading,
}) => {
  const { enqueueSnackbar } = useSnackbar();
  const queryClient = useQueryClient();

  // Mark notification as read/unread mutation
  const markReadMutation = useMutation({
    mutationFn: (notificationId: string) =>
      notificationApi.markNotificationAsRead(notificationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: () => {
      enqueueSnackbar('Failed to update notification', { variant: 'error' });
    },
  });

  // Delete notification mutation
  const deleteMutation = useMutation({
    mutationFn: (notificationId: string) =>
      notificationApi.deleteNotification(notificationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      enqueueSnackbar('Notification deleted', { variant: 'success' });
    },
    onError: () => {
      enqueueSnackbar('Failed to delete notification', { variant: 'error' });
    },
  });

  // Mark all as read mutation
  const markAllReadMutation = useMutation({
    mutationFn: () => notificationApi.markAllAsRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      enqueueSnackbar('All notifications marked as read', { variant: 'success' });
    },
    onError: () => {
      enqueueSnackbar('Failed to mark all as read', { variant: 'error' });
    },
  });

  const handleMarkRead = (notificationId: string) => {
    markReadMutation.mutate(notificationId);
  };

  const handleDelete = (notificationId: string) => {
    deleteMutation.mutate(notificationId);
  };

  const handleMarkAllRead = () => {
    markAllReadMutation.mutate();
  };

  const unreadCount = notifications.filter(n => !n.isRead).length;

  if (loading) {
    return <NotificationSkeleton />;
  }

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      {notifications.length > 0 && (
        <Box
          sx={{
            p: 2,
            borderBottom: 1,
            borderColor: 'divider',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <Typography variant="body2" color="text.secondary">
            {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up!'}
          </Typography>
          
          {unreadCount > 0 && (
            <Button
              size="small"
              onClick={handleMarkAllRead}
              disabled={markAllReadMutation.isPending}
            >
              Mark all read
            </Button>
          )}
        </Box>
      )}

      {/* Notifications List */}
      <Box sx={{ flex: 1, overflow: 'auto' }}>
        {notifications.length === 0 ? (
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              height: '100%',
              p: 3,
              color: 'text.secondary',
            }}
          >
            <NotificationsIcon sx={{ fontSize: 64, mb: 2, opacity: 0.5 }} />
            <Typography variant="h6" gutterBottom>
              No notifications yet
            </Typography>
            <Typography variant="body2" textAlign="center">
              When you receive notifications, they'll appear here
            </Typography>
          </Box>
        ) : (
          <List sx={{ py: 0 }}>
            {notifications.map((notification, index) => (
              <React.Fragment key={notification.id}>
                <NotificationItem
                  notification={notification}
                  onMarkRead={() => handleMarkRead(notification.id)}
                  onDelete={() => handleDelete(notification.id)}
                />
                {index < notifications.length - 1 && <Divider />}
              </React.Fragment>
            ))}
          </List>
        )}
      </Box>

      {/* Summary */}
      {notifications.length > 0 && (
        <Box
          sx={{
            p: 2,
            borderTop: 1,
            borderColor: 'divider',
            bgcolor: 'grey.50',
          }}
        >
          <Typography variant="caption" color="text.secondary" textAlign="center" display="block">
            {notifications.length} total notification{notifications.length !== 1 ? 's' : ''}
          </Typography>
        </Box>
      )}
    </Box>
  );
};

export default NotificationPanel;