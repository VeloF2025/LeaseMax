// 🟢 WORKING: NotificationBadge component for displaying notification indicators
import React, { useState, useEffect } from 'react';
import {
  Badge,
  IconButton,
  Popover,
  Box,
  Typography,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Avatar,
  Button,
  Divider,
  Chip,
  CircularProgress,
  Alert,
} from '@mui/material';
import {
  Notifications as NotificationsIcon,
  NotificationsNone as NotificationsNoneIcon,
  Circle as CircleIcon,
  CheckCircle as CheckCircleIcon,
  Info as InfoIcon,
  Warning as WarningIcon,
  Error as ErrorIcon,
} from '@mui/icons-material';
import { formatDistanceToNow } from 'date-fns';
import { Notification } from '../../types/communications';
import { notificationService } from '../../services/notification.service';

interface NotificationBadgeProps {
  maxDisplayCount?: number;
  refreshInterval?: number;
  showZeroBadge?: boolean;
  onNotificationClick?: (notification: Notification) => void;
  onViewAll?: () => void;
}

const NotificationBadge: React.FC<NotificationBadgeProps> = ({
  maxDisplayCount = 5,
  refreshInterval = 30000, // 30 seconds
  showZeroBadge = false,
  onNotificationClick,
  onViewAll,
}) => {
  const [anchorEl, setAnchorEl] = useState<HTMLButtonElement | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchUnreadNotifications = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await notificationService.getUnreadNotifications();
      setUnreadCount(response.data.unread_count);
      setNotifications(response.data.recent_notifications.slice(0, maxDisplayCount));

    } catch (err: any) {
      setError(err.message || 'Failed to fetch notifications');
    } finally {
      setLoading(false);
    }
  };

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const handleNotificationClick = async (notification: Notification) => {
    try {
      // Mark as read if not already read
      if (!notification.isRead) {
        await notificationService.markRead(notification.id);
        
        // Update local state
        setNotifications(prev =>
          prev.map(n =>
            n.id === notification.id ? { ...n, isRead: true } : n
          )
        );
        setUnreadCount(prev => Math.max(0, prev - 1));
      }

      // Call external handler
      if (onNotificationClick) {
        onNotificationClick(notification);
      }

      // Navigate to action URL if available
      if (notification.metadata?.actionUrl) {
        window.open(notification.metadata.actionUrl, '_blank');
      }

    } catch (err: any) {
      console.error('Failed to handle notification click:', err);
    }

    handleClose();
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllRead();
      
      setNotifications(prev =>
        prev.map(n => ({ ...n, isRead: true }))
      );
      setUnreadCount(0);
      
    } catch (err: any) {
      setError(err.message || 'Failed to mark all as read');
    }
  };

  const getNotificationIcon = (type: string, category: string) => {
    switch (category) {
      case 'system':
        return <InfoIcon fontSize="small" color="info" />;
      case 'maintenance':
        return <WarningIcon fontSize="small" color="warning" />;
      case 'payment':
        return <ErrorIcon fontSize="small" color="error" />;
      default:
        return <CircleIcon fontSize="small" color="primary" />;
    }
  };

  const getNotificationColor = (priority: string) => {
    switch (priority) {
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

  const formatNotificationTime = (timestamp: string) => {
    return formatDistanceToNow(new Date(timestamp), { addSuffix: true });
  };

  useEffect(() => {
    fetchUnreadNotifications();
    
    const interval = setInterval(fetchUnreadNotifications, refreshInterval);
    return () => clearInterval(interval);
  }, [refreshInterval, maxDisplayCount]);

  const open = Boolean(anchorEl);

  return (
    <>
      <IconButton
        color="inherit"
        onClick={handleClick}
        aria-describedby={open ? 'notification-popover' : undefined}
      >
        <Badge
          badgeContent={unreadCount}
          color="error"
          invisible={unreadCount === 0 && !showZeroBadge}
          max={99}
        >
          {unreadCount > 0 ? (
            <NotificationsIcon />
          ) : (
            <NotificationsNoneIcon />
          )}
        </Badge>
      </IconButton>

      <Popover
        id={open ? 'notification-popover' : undefined}
        open={open}
        anchorEl={anchorEl}
        onClose={handleClose}
        anchorOrigin={{
          vertical: 'bottom',
          horizontal: 'right',
        }}
        transformOrigin={{
          vertical: 'top',
          horizontal: 'right',
        }}
        PaperProps={{
          sx: { width: 400, maxHeight: 600 },
        }}
      >
        <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider' }}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <Typography variant="h6">
              Notifications
              {unreadCount > 0 && (
                <Chip
                  label={unreadCount}
                  size="small"
                  color="error"
                  sx={{ ml: 1 }}
                />
              )}
            </Typography>
            {unreadCount > 0 && (
              <Button
                size="small"
                onClick={handleMarkAllRead}
                startIcon={<CheckCircleIcon />}
              >
                Mark all read
              </Button>
            )}
          </Box>
        </Box>

        {error && (
          <Alert
            severity="error"
            sx={{ m: 1 }}
            onClose={() => setError(null)}
          >
            {error}
          </Alert>
        )}

        {loading && (
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              py: 4,
            }}
          >
            <CircularProgress size={24} />
          </Box>
        )}

        {!loading && notifications.length === 0 && (
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              py: 4,
              color: 'text.secondary',
            }}
          >
            <NotificationsNoneIcon fontSize="large" sx={{ mb: 1 }} />
            <Typography variant="body2">
              No new notifications
            </Typography>
          </Box>
        )}

        {!loading && notifications.length > 0 && (
          <List sx={{ p: 0 }}>
            {notifications.map((notification, index) => (
              <React.Fragment key={notification.id}>
                <ListItem
                  button
                  onClick={() => handleNotificationClick(notification)}
                  sx={{
                    backgroundColor: notification.isRead
                      ? 'transparent'
                      : 'action.hover',
                    '&:hover': {
                      backgroundColor: 'action.selected',
                    },
                  }}
                >
                  <ListItemAvatar>
                    <Avatar
                      sx={{
                        width: 40,
                        height: 40,
                        bgcolor: notification.isRead
                          ? 'grey.300'
                          : `${getNotificationColor(notification.priority)}.main`,
                      }}
                    >
                      {getNotificationIcon(notification.type, notification.category)}
                    </Avatar>
                  </ListItemAvatar>
                  <ListItemText
                    primary={
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Typography
                          variant="body2"
                          sx={{
                            fontWeight: notification.isRead ? 'normal' : 'medium',
                            flexGrow: 1,
                          }}
                          noWrap
                        >
                          {notification.title}
                        </Typography>
                        {!notification.isRead && (
                          <CircleIcon
                            sx={{ fontSize: 8, color: 'primary.main' }}
                          />
                        )}
                      </Box>
                    }
                    secondary={
                      <Box>
                        <Typography
                          variant="body2"
                          color="text.secondary"
                          sx={{
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                            mb: 0.5,
                          }}
                        >
                          {notification.message}
                        </Typography>
                        <Box
                          sx={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                          }}
                        >
                          <Typography variant="caption" color="text.secondary">
                            {formatNotificationTime(notification.createdAt)}
                          </Typography>
                          {notification.priority !== 'low' && (
                            <Chip
                              label={notification.priority}
                              size="small"
                              color={getNotificationColor(notification.priority) as any}
                              variant="outlined"
                              sx={{ height: 16, fontSize: '0.625rem' }}
                            />
                          )}
                        </Box>
                      </Box>
                    }
                  />
                </ListItem>
                {index < notifications.length - 1 && (
                  <Divider variant="inset" component="li" />
                )}
              </React.Fragment>
            ))}
          </List>
        )}

        {notifications.length > 0 && (
          <>
            <Divider />
            <Box sx={{ p: 1 }}>
              <Button
                fullWidth
                variant="text"
                onClick={() => {
                  if (onViewAll) {
                    onViewAll();
                  }
                  handleClose();
                }}
              >
                View All Notifications
              </Button>
            </Box>
          </>
        )}
      </Popover>
    </>
  );
};

export default NotificationBadge;