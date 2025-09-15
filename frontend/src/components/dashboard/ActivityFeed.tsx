// 🟢 WORKING: ActivityFeed component with TypeScript integration
import React, { memo, useMemo, useState } from 'react';
import {
  Card,
  CardContent,
  CardHeader,
  Box,
  Typography,
  Avatar,
  IconButton,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  ListItemSecondaryAction,
  Chip,
  Button,
  Menu,
  MenuItem,
  Divider,
  Badge,
  alpha,
  useTheme,
  Skeleton,
  Tooltip,
  Link
} from '@mui/material';
import {
  MoreVert,
  FilterList,
  Refresh,
  OpenInNew,
  AccountBalanceWallet,
  Build,
  Home,
  People,
  Description,
  Notifications,
  CheckCircle,
  Error,
  Warning,
  Info
} from '@mui/icons-material';
import { formatDistanceToNow } from 'date-fns';

export interface ActivityItem {
  id: string;
  type: 'lease' | 'maintenance' | 'payment' | 'communication' | 'document' | 'system';
  title: string;
  description: string;
  timestamp: Date | string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled' | 'failed';
  user: {
    id: string;
    name: string;
    avatar?: string;
    role?: string;
  };
  metadata?: {
    propertyId?: string;
    propertyName?: string;
    amount?: number;
    ticketId?: string;
    documentId?: string;
    [key: string]: any;
  };
  actionUrl?: string;
  tags?: string[];
  isRead?: boolean;
  isImportant?: boolean;
}

export interface ActivityFeedProps {
  activities: ActivityItem[];
  title?: string;
  maxItems?: number;
  showFilters?: boolean;
  showRefresh?: boolean;
  showViewAll?: boolean;
  loading?: boolean;
  error?: string | null;
  height?: number;
  onRefresh?: () => void;
  onViewAll?: () => void;
  onItemClick?: (item: ActivityItem) => void;
  onFilter?: (filters: string[]) => void;
  onMarkAsRead?: (itemId: string) => void;
  groupByDate?: boolean;
  showUserAvatars?: boolean;
  showPriority?: boolean;
  showStatus?: boolean;
  realTimeUpdates?: boolean;
}

const ActivityFeed: React.FC<ActivityFeedProps> = memo(({
  activities,
  title = 'Recent Activities',
  maxItems = 10,
  showFilters = true,
  showRefresh = true,
  showViewAll = true,
  loading = false,
  error = null,
  height = 400,
  onRefresh,
  onViewAll,
  onItemClick,
  onFilter,
  onMarkAsRead,
  groupByDate = false,
  showUserAvatars = true,
  showPriority = true,
  showStatus = true,
  realTimeUpdates = false
}) => {
  const theme = useTheme();
  const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);
  const [filterAnchor, setFilterAnchor] = useState<null | HTMLElement>(null);
  const [selectedFilters, setSelectedFilters] = useState<string[]>([]);

  const activityIcons = {
    lease: <Home fontSize="small" />,
    maintenance: <Build fontSize="small" />,
    payment: <AccountBalanceWallet fontSize="small" />,
    communication: <Notifications fontSize="small" />,
    document: <Description fontSize="small" />,
    system: <Info fontSize="small" />
  };

  const priorityColors = {
    low: theme.palette.info.main,
    medium: theme.palette.warning.main,
    high: theme.palette.error.main,
    urgent: theme.palette.error.dark
  };

  const statusColors = {
    pending: theme.palette.warning.main,
    in_progress: theme.palette.info.main,
    completed: theme.palette.success.main,
    cancelled: theme.palette.text.disabled,
    failed: theme.palette.error.main
  };

  const statusIcons = {
    pending: <Warning fontSize="small" />,
    in_progress: <Info fontSize="small" />,
    completed: <CheckCircle fontSize="small" />,
    cancelled: <Error fontSize="small" />,
    failed: <Error fontSize="small" />
  };

  const filteredActivities = useMemo(() => {
    let filtered = activities;
    
    if (selectedFilters.length > 0) {
      filtered = activities.filter(activity => 
        selectedFilters.includes(activity.type) ||
        selectedFilters.includes(activity.priority) ||
        selectedFilters.includes(activity.status)
      );
    }
    
    return filtered.slice(0, maxItems);
  }, [activities, selectedFilters, maxItems]);

  const groupedActivities = useMemo(() => {
    if (!groupByDate) return { 'All': filteredActivities };
    
    return filteredActivities.reduce((groups, activity) => {
      const date = new Date(activity.timestamp);
      const today = new Date();
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);
      
      let groupKey;
      if (date.toDateString() === today.toDateString()) {
        groupKey = 'Today';
      } else if (date.toDateString() === yesterday.toDateString()) {
        groupKey = 'Yesterday';
      } else {
        groupKey = date.toLocaleDateString();
      }
      
      if (!groups[groupKey]) {
        groups[groupKey] = [];
      }
      groups[groupKey].push(activity);
      
      return groups;
    }, {} as Record<string, ActivityItem[]>);
  }, [filteredActivities, groupByDate]);

  const availableFilters = useMemo(() => {
    const types = [...new Set(activities.map(a => a.type))];
    const priorities = [...new Set(activities.map(a => a.priority))];
    const statuses = [...new Set(activities.map(a => a.status))];
    
    return [
      { label: 'Types', options: types },
      { label: 'Priority', options: priorities },
      { label: 'Status', options: statuses }
    ];
  }, [activities]);

  const handleMenuOpen = (event: React.MouseEvent<HTMLButtonElement>) => {
    setMenuAnchor(event.currentTarget);
  };

  const handleMenuClose = () => {
    setMenuAnchor(null);
  };

  const handleFilterOpen = (event: React.MouseEvent<HTMLButtonElement>) => {
    setFilterAnchor(event.currentTarget);
  };

  const handleFilterClose = () => {
    setFilterAnchor(null);
  };

  const handleFilterChange = (filter: string) => {
    const newFilters = selectedFilters.includes(filter)
      ? selectedFilters.filter(f => f !== filter)
      : [...selectedFilters, filter];
    
    setSelectedFilters(newFilters);
    onFilter?.(newFilters);
  };

  const handleItemClick = (item: ActivityItem) => {
    if (!item.isRead) {
      onMarkAsRead?.(item.id);
    }
    onItemClick?.(item);
  };

  const renderActivityItem = (activity: ActivityItem, index: number) => {
    const relativeTime = formatDistanceToNow(new Date(activity.timestamp), { addSuffix: true });
    
    return (
      <ListItem
        key={activity.id}
        alignItems="flex-start"
        sx={{
          px: 2,
          py: 1.5,
          cursor: 'pointer',
          borderRadius: 1,
          mb: 0.5,
          bgcolor: !activity.isRead ? alpha(theme.palette.primary.main, 0.05) : 'transparent',
          '&:hover': {
            bgcolor: alpha(theme.palette.action.hover, 0.1)
          },
          position: 'relative'
        }}
        onClick={() => handleItemClick(activity)}
      >
        {showUserAvatars && (
          <ListItemAvatar>
            <Badge
              badgeContent={
                activity.isImportant ? (
                  <Box
                    sx={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      bgcolor: theme.palette.error.main
                    }}
                  />
                ) : undefined
              }
              overlap="circular"
              anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
              <Avatar
                src={activity.user.avatar}
                sx={{
                  bgcolor: alpha(priorityColors[activity.priority], 0.2),
                  color: priorityColors[activity.priority],
                  width: 40,
                  height: 40
                }}
              >
                {activityIcons[activity.type] || activity.user.name.charAt(0)}
              </Avatar>
            </Badge>
          </ListItemAvatar>
        )}
        
        <ListItemText
          primary={
            <Box display="flex" alignItems="center" gap={1} mb={0.5}>
              <Typography
                variant="body2"
                sx={{
                  fontWeight: activity.isRead ? 400 : 600,
                  color: theme.palette.text.primary
                }}
              >
                {activity.title}
              </Typography>
              {showPriority && (
                <Chip
                  label={activity.priority}
                  size="small"
                  sx={{
                    height: 16,
                    fontSize: '0.6rem',
                    bgcolor: alpha(priorityColors[activity.priority], 0.1),
                    color: priorityColors[activity.priority],
                    fontWeight: 600
                  }}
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
                  mb: 0.5
                }}
              >
                {activity.description}
              </Typography>
              
              <Box display="flex" alignItems="center" justifyContent="space-between" gap={1}>
                <Box display="flex" alignItems="center" gap={1}>
                  <Typography variant="caption" color="text.secondary">
                    {activity.user.name} • {relativeTime}
                  </Typography>
                  {activity.metadata?.propertyName && (
                    <Chip
                      label={activity.metadata.propertyName}
                      size="small"
                      variant="outlined"
                      sx={{ height: 16, fontSize: '0.6rem' }}
                    />
                  )}
                </Box>
                
                {showStatus && (
                  <Chip
                    icon={statusIcons[activity.status]}
                    label={activity.status.replace('_', ' ')}
                    size="small"
                    sx={{
                      height: 18,
                      fontSize: '0.65rem',
                      bgcolor: alpha(statusColors[activity.status], 0.1),
                      color: statusColors[activity.status],
                      '& .MuiChip-icon': {
                        fontSize: '0.7rem'
                      }
                    }}
                  />
                )}
              </Box>
              
              {activity.tags && activity.tags.length > 0 && (
                <Box display="flex" gap={0.5} mt={0.5} flexWrap="wrap">
                  {activity.tags.map(tag => (
                    <Chip
                      key={tag}
                      label={tag}
                      size="small"
                      variant="outlined"
                      sx={{ height: 16, fontSize: '0.6rem' }}
                    />
                  ))}
                </Box>
              )}
            </Box>
          }
        />
        
        {activity.actionUrl && (
          <ListItemSecondaryAction>
            <Tooltip title="Open details">
              <IconButton
                size="small"
                onClick={(e) => {
                  e.stopPropagation();
                  window.open(activity.actionUrl, '_blank');
                }}
              >
                <OpenInNew fontSize="small" />
              </IconButton>
            </Tooltip>
          </ListItemSecondaryAction>
        )}
        
        {!activity.isRead && (
          <Box
            sx={{
              position: 'absolute',
              left: 8,
              top: '50%',
              transform: 'translateY(-50%)',
              width: 4,
              height: 4,
              borderRadius: '50%',
              bgcolor: theme.palette.primary.main
            }}
          />
        )}
      </ListItem>
    );
  };

  const renderLoadingSkeleton = () => (
    <Box px={2}>
      {Array.from({ length: 5 }).map((_, index) => (
        <Box key={index} display="flex" alignItems="flex-start" gap={2} mb={2}>
          <Skeleton variant="circular" width={40} height={40} />
          <Box flex={1}>
            <Skeleton variant="text" width="80%" />
            <Skeleton variant="text" width="60%" />
            <Skeleton variant="text" width="40%" />
          </Box>
        </Box>
      ))}
    </Box>
  );

  if (error) {
    return (
      <Card sx={{ height }}>
        <CardContent sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
          <Typography color="error">Error loading activities: {error}</Typography>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card sx={{ height }}>
      <CardHeader
        title={
          <Box display="flex" alignItems="center" gap={1}>
            <Typography variant="h6" component="div" sx={{ fontWeight: 600 }}>
              {title}
            </Typography>
            {realTimeUpdates && (
              <Chip
                label="Live"
                size="small"
                color="success"
                variant="outlined"
                sx={{ height: 20, fontSize: '0.7rem' }}
              />
            )}
            {selectedFilters.length > 0 && (
              <Chip
                label={`${selectedFilters.length} filter${selectedFilters.length === 1 ? '' : 's'}`}
                size="small"
                onDelete={() => {
                  setSelectedFilters([]);
                  onFilter?.([]);
                }}
                sx={{ height: 20, fontSize: '0.7rem' }}
              />
            )}
          </Box>
        }
        action={
          <Box display="flex" alignItems="center" gap={1}>
            {showFilters && (
              <IconButton size="small" onClick={handleFilterOpen}>
                <FilterList />
              </IconButton>
            )}
            {showRefresh && (
              <IconButton size="small" onClick={onRefresh}>
                <Refresh />
              </IconButton>
            )}
            <IconButton size="small" onClick={handleMenuOpen}>
              <MoreVert />
            </IconButton>
          </Box>
        }
        sx={{ pb: 1 }}
      />
      
      <Divider />
      
      <CardContent sx={{ p: 0, height: height - 100, overflow: 'hidden' }}>
        {loading ? renderLoadingSkeleton() : (
          <List sx={{ height: '100%', overflow: 'auto', py: 0 }}>
            {Object.entries(groupedActivities).map(([groupKey, items]) => (
              <Box key={groupKey}>
                {groupByDate && groupKey !== 'All' && (
                  <Box px={2} py={1}>
                    <Typography variant="subtitle2" color="text.secondary" sx={{ fontWeight: 600 }}>
                      {groupKey}
                    </Typography>
                  </Box>
                )}
                {items.map((activity, index) => renderActivityItem(activity, index))}
                {Object.keys(groupedActivities).length > 1 && groupKey !== Object.keys(groupedActivities).slice(-1)[0] && (
                  <Divider sx={{ my: 1 }} />
                )}
              </Box>
            ))}
            
            {activities.length > maxItems && showViewAll && (
              <Box px={2} py={2}>
                <Button
                  variant="outlined"
                  fullWidth
                  onClick={onViewAll}
                  sx={{ textTransform: 'none' }}
                >
                  View All Activities ({activities.length})
                </Button>
              </Box>
            )}
          </List>
        )}
      </CardContent>

      {/* Filter Menu */}
      <Menu
        anchorEl={filterAnchor}
        open={Boolean(filterAnchor)}
        onClose={handleFilterClose}
        transformOrigin={{ horizontal: 'left', vertical: 'top' }}
        anchorOrigin={{ horizontal: 'left', vertical: 'bottom' }}
      >
        {availableFilters.map(({ label, options }) => [
          <MenuItem key={label} disabled>
            <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
              {label}
            </Typography>
          </MenuItem>,
          ...options.map(option => (
            <MenuItem
              key={option}
              onClick={() => handleFilterChange(option)}
              sx={{ pl: 4 }}
            >
              <Box display="flex" alignItems="center" gap={1}>
                <Box
                  sx={{
                    width: 16,
                    height: 16,
                    border: `2px solid ${theme.palette.primary.main}`,
                    borderRadius: 0.5,
                    bgcolor: selectedFilters.includes(option) ? theme.palette.primary.main : 'transparent',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  {selectedFilters.includes(option) && (
                    <CheckCircle sx={{ fontSize: 12, color: 'white' }} />
                  )}
                </Box>
                <Typography variant="body2" sx={{ textTransform: 'capitalize' }}>
                  {option.replace('_', ' ')}
                </Typography>
              </Box>
            </MenuItem>
          )),
          <Divider key={`${label}-divider`} />
        ])}
      </Menu>

      {/* Options Menu */}
      <Menu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor)}
        onClose={handleMenuClose}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
      >
        {showViewAll && (
          <MenuItem onClick={() => { handleMenuClose(); onViewAll?.(); }}>
            <OpenInNew fontSize="small" sx={{ mr: 1 }} />
            View All Activities
          </MenuItem>
        )}
        {showRefresh && (
          <MenuItem onClick={() => { handleMenuClose(); onRefresh?.(); }}>
            <Refresh fontSize="small" sx={{ mr: 1 }} />
            Refresh
          </MenuItem>
        )}
      </Menu>
    </Card>
  );
});

ActivityFeed.displayName = 'ActivityFeed';

export default ActivityFeed;