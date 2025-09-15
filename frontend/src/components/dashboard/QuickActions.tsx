// 🟢 WORKING: QuickActions component with TypeScript integration
import React, { memo, useState } from 'react';
import {
  Card,
  CardContent,
  CardHeader,
  Box,
  Typography,
  IconButton,
  Button,
  Grid,
  Badge,
  Tooltip,
  Menu,
  MenuItem,
  Fab,
  alpha,
  useTheme,
  Skeleton,
  Chip
} from '@mui/material';
import {
  Add,
  Home,
  People,
  Build,
  AccountBalanceWallet,
  Assignment,
  Settings,
  Notifications,
  MoreVert,
  ArrowForward,
  Speed
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';

export interface QuickAction {
  id: string;
  label: string;
  description?: string;
  icon: React.ReactNode;
  color: 'primary' | 'secondary' | 'success' | 'error' | 'warning' | 'info';
  url?: string;
  onClick?: () => void;
  badge?: number;
  disabled?: boolean;
  permission?: string;
  shortcut?: string;
  category?: string;
  priority?: 'high' | 'medium' | 'low';
  isNew?: boolean;
  metadata?: Record<string, any>;
}

export interface QuickActionsProps {
  actions: QuickAction[];
  title?: string;
  layout?: 'grid' | 'list' | 'compact';
  columns?: 2 | 3 | 4;
  showCategories?: boolean;
  showDescriptions?: boolean;
  showBadges?: boolean;
  showShortcuts?: boolean;
  maxActions?: number;
  loading?: boolean;
  error?: string | null;
  onActionClick?: (action: QuickAction) => void;
  onCustomizeClick?: () => void;
  enableCustomization?: boolean;
  pinnedActions?: string[];
  onPinAction?: (actionId: string) => void;
  onUnpinAction?: (actionId: string) => void;
}

const QuickActions: React.FC<QuickActionsProps> = memo(({
  actions,
  title = 'Quick Actions',
  layout = 'grid',
  columns = 3,
  showCategories = false,
  showDescriptions = true,
  showBadges = true,
  showShortcuts = true,
  maxActions = 12,
  loading = false,
  error = null,
  onActionClick,
  onCustomizeClick,
  enableCustomization = false,
  pinnedActions = [],
  onPinAction,
  onUnpinAction
}) => {
  const theme = useTheme();
  const navigate = useNavigate();
  const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const categories = React.useMemo(() => {
    const cats = new Set(actions.map(action => action.category).filter(Boolean));
    return ['all', ...Array.from(cats)];
  }, [actions]);

  const filteredActions = React.useMemo(() => {
    let filtered = actions;
    
    if (selectedCategory !== 'all') {
      filtered = filtered.filter(action => action.category === selectedCategory);
    }
    
    // Sort by priority and pinned status
    filtered.sort((a, b) => {
      const aPinned = pinnedActions.includes(a.id);
      const bPinned = pinnedActions.includes(b.id);
      
      if (aPinned && !bPinned) return -1;
      if (!aPinned && bPinned) return 1;
      
      const priorityOrder = { high: 3, medium: 2, low: 1 };
      return (priorityOrder[b.priority || 'medium'] || 2) - (priorityOrder[a.priority || 'medium'] || 2);
    });
    
    return filtered.slice(0, maxActions);
  }, [actions, selectedCategory, pinnedActions, maxActions]);

  const handleActionClick = (action: QuickAction) => {
    if (action.disabled) return;
    
    if (action.onClick) {
      action.onClick();
    } else if (action.url) {
      navigate(action.url);
    }
    
    onActionClick?.(action);
  };

  const handleMenuOpen = (event: React.MouseEvent<HTMLButtonElement>) => {
    setMenuAnchor(event.currentTarget);
  };

  const handleMenuClose = () => {
    setMenuAnchor(null);
  };

  const renderAction = (action: QuickAction, index: number) => {
    const isPinned = pinnedActions.includes(action.id);
    
    if (layout === 'list') {
      return (
        <Box
          key={action.id}
          sx={{
            display: 'flex',
            alignItems: 'center',
            p: 1.5,
            borderRadius: 1,
            cursor: action.disabled ? 'not-allowed' : 'pointer',
            opacity: action.disabled ? 0.5 : 1,
            '&:hover': !action.disabled ? {
              bgcolor: alpha(theme.palette.action.hover, 0.1)
            } : {},
            transition: theme.transitions.create(['background-color', 'transform'])
          }}
          onClick={() => handleActionClick(action)}
        >
          <Badge badgeContent={showBadges && action.badge || 0} color="error">
            <Box
              sx={{
                width: 40,
                height: 40,
                borderRadius: 1,
                bgcolor: alpha(theme.palette[action.color].main, 0.1),
                color: theme.palette[action.color].main,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                mr: 2
              }}
            >
              {action.icon}
            </Box>
          </Badge>
          
          <Box flex={1}>
            <Box display="flex" alignItems="center" gap={1}>
              <Typography variant="body1" sx={{ fontWeight: 500 }}>
                {action.label}
              </Typography>
              {action.isNew && (
                <Chip label="New" size="small" color="success" sx={{ height: 16, fontSize: '0.6rem' }} />
              )}
              {isPinned && (
                <Chip label="Pinned" size="small" variant="outlined" sx={{ height: 16, fontSize: '0.6rem' }} />
              )}
            </Box>
            {showDescriptions && action.description && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                {action.description}
              </Typography>
            )}
          </Box>
          
          {showShortcuts && action.shortcut && (
            <Chip
              label={action.shortcut}
              size="small"
              variant="outlined"
              sx={{ fontSize: '0.7rem', height: 20 }}
            />
          )}
          
          <ArrowForward sx={{ ml: 1, color: 'text.secondary', fontSize: 16 }} />
        </Box>
      );
    }
    
    if (layout === 'compact') {
      return (
        <Tooltip key={action.id} title={action.description || action.label}>
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              p: 1,
              borderRadius: 1,
              cursor: action.disabled ? 'not-allowed' : 'pointer',
              opacity: action.disabled ? 0.5 : 1,
              minWidth: 60,
              '&:hover': !action.disabled ? {
                bgcolor: alpha(theme.palette.action.hover, 0.1),
                transform: 'translateY(-2px)'
              } : {}
            }}
            onClick={() => handleActionClick(action)}
          >
            <Badge badgeContent={showBadges && action.badge || 0} color="error">
              <Box
                sx={{
                  width: 32,
                  height: 32,
                  borderRadius: 1,
                  bgcolor: alpha(theme.palette[action.color].main, 0.1),
                  color: theme.palette[action.color].main,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '0.9rem'
                }}
              >
                {action.icon}
              </Box>
            </Badge>
            <Typography variant="caption" sx={{ mt: 0.5, textAlign: 'center', fontSize: '0.65rem' }}>
              {action.label}
            </Typography>
          </Box>
        </Tooltip>
      );
    }
    
    // Grid layout (default)
    return (
      <Grid item xs={12} sm={6} md={12 / columns} key={action.id}>
        <Card
          sx={{
            cursor: action.disabled ? 'not-allowed' : 'pointer',
            opacity: action.disabled ? 0.5 : 1,
            transition: theme.transitions.create(['transform', 'box-shadow']),
            '&:hover': !action.disabled ? {
              transform: 'translateY(-2px)',
              boxShadow: theme.shadows[4]
            } : {},
            position: 'relative',
            height: '100%'
          }}
          onClick={() => handleActionClick(action)}
        >
          {action.isNew && (
            <Chip
              label="New"
              size="small"
              color="success"
              sx={{
                position: 'absolute',
                top: 8,
                right: 8,
                height: 16,
                fontSize: '0.6rem',
                zIndex: 1
              }}
            />
          )}
          
          {isPinned && (
            <Box
              sx={{
                position: 'absolute',
                top: 4,
                left: 4,
                width: 8,
                height: 8,
                borderRadius: '50%',
                bgcolor: theme.palette.warning.main,
                zIndex: 1
              }}
            />
          )}
          
          <CardContent sx={{ p: 2, textAlign: 'center', height: '100%', display: 'flex', flexDirection: 'column' }}>
            <Badge badgeContent={showBadges && action.badge || 0} color="error" sx={{ mb: 1 }}>
              <Box
                sx={{
                  width: 48,
                  height: 48,
                  borderRadius: 2,
                  bgcolor: alpha(theme.palette[action.color].main, 0.1),
                  color: theme.palette[action.color].main,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  mx: 'auto',
                  fontSize: '1.2rem'
                }}
              >
                {action.icon}
              </Box>
            </Badge>
            
            <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>
              {action.label}
            </Typography>
            
            {showDescriptions && action.description && (
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                  flex: 1
                }}
              >
                {action.description}
              </Typography>
            )}
            
            {showShortcuts && action.shortcut && (
              <Chip
                label={action.shortcut}
                size="small"
                variant="outlined"
                sx={{ fontSize: '0.65rem', height: 18, mt: 1 }}
              />
            )}
          </CardContent>
        </Card>
      </Grid>
    );
  };

  const renderLoadingSkeleton = () => {
    const skeletonCount = layout === 'compact' ? 8 : layout === 'list' ? 5 : 6;
    
    if (layout === 'list') {
      return (
        <Box>
          {Array.from({ length: skeletonCount }).map((_, index) => (
            <Box key={index} display="flex" alignItems="center" p={1.5} gap={2}>
              <Skeleton variant="rectangular" width={40} height={40} sx={{ borderRadius: 1 }} />
              <Box flex={1}>
                <Skeleton variant="text" width="60%" />
                <Skeleton variant="text" width="80%" />
              </Box>
            </Box>
          ))}
        </Box>
      );
    }
    
    if (layout === 'compact') {
      return (
        <Box display="flex" flexWrap="wrap" gap={1}>
          {Array.from({ length: skeletonCount }).map((_, index) => (
            <Box key={index} display="flex" flexDirection="column" alignItems="center" p={1}>
              <Skeleton variant="rectangular" width={32} height={32} sx={{ borderRadius: 1, mb: 0.5 }} />
              <Skeleton variant="text" width={40} />
            </Box>
          ))}
        </Box>
      );
    }
    
    return (
      <Grid container spacing={2}>
        {Array.from({ length: skeletonCount }).map((_, index) => (
          <Grid item xs={12} sm={6} md={12 / columns} key={index}>
            <Card>
              <CardContent sx={{ p: 2, textAlign: 'center' }}>
                <Skeleton variant="rectangular" width={48} height={48} sx={{ borderRadius: 2, mx: 'auto', mb: 1 }} />
                <Skeleton variant="text" width="70%" sx={{ mx: 'auto' }} />
                <Skeleton variant="text" width="90%" sx={{ mx: 'auto' }} />
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>
    );
  };

  if (error) {
    return (
      <Card>
        <CardContent sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}>
          <Typography color="error">Error loading quick actions: {error}</Typography>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader
        title={
          <Box display="flex" alignItems="center" gap={1}>
            <Speed sx={{ color: theme.palette.primary.main }} />
            <Typography variant="h6" component="div" sx={{ fontWeight: 600 }}>
              {title}
            </Typography>
            {filteredActions.length > 0 && (
              <Chip
                label={filteredActions.length}
                size="small"
                color="primary"
                sx={{ height: 20, fontSize: '0.7rem' }}
              />
            )}
          </Box>
        }
        action={
          <Box display="flex" alignItems="center" gap={1}>
            {enableCustomization && (
              <IconButton size="small" onClick={onCustomizeClick}>
                <Settings />
              </IconButton>
            )}
            <IconButton size="small" onClick={handleMenuOpen}>
              <MoreVert />
            </IconButton>
          </Box>
        }
        sx={{ pb: 1 }}
      />
      
      {showCategories && categories.length > 1 && (
        <Box px={2} pb={2}>
          <Box display="flex" gap={1} flexWrap="wrap">
            {categories.map(category => (
              <Chip
                key={category}
                label={category === 'all' ? 'All' : category}
                variant={selectedCategory === category ? 'filled' : 'outlined'}
                onClick={() => setSelectedCategory(category)}
                size="small"
                sx={{ textTransform: 'capitalize' }}
              />
            ))}
          </Box>
        </Box>
      )}
      
      <CardContent sx={{ pt: 1 }}>
        {loading ? renderLoadingSkeleton() : (
          <Box>
            {layout === 'grid' ? (
              <Grid container spacing={2}>
                {filteredActions.map(renderAction)}
              </Grid>
            ) : layout === 'list' ? (
              <Box>{filteredActions.map(renderAction)}</Box>
            ) : (
              <Box display="flex" flexWrap="wrap" gap={1}>
                {filteredActions.map(renderAction)}
              </Box>
            )}
            
            {filteredActions.length === 0 && (
              <Box
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  py: 4,
                  color: 'text.secondary'
                }}
              >
                <Speed sx={{ fontSize: 48, mb: 2, opacity: 0.5 }} />
                <Typography variant="body1" sx={{ mb: 1 }}>
                  No quick actions available
                </Typography>
                <Typography variant="body2">
                  Actions will appear here based on your role and permissions
                </Typography>
              </Box>
            )}
          </Box>
        )}
      </CardContent>
      
      {/* Floating Add Button */}
      {enableCustomization && (
        <Fab
          size="small"
          color="primary"
          sx={{
            position: 'absolute',
            bottom: 16,
            right: 16,
            width: 40,
            height: 40
          }}
          onClick={onCustomizeClick}
        >
          <Add />
        </Fab>
      )}

      {/* Options Menu */}
      <Menu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor)}
        onClose={handleMenuClose}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
      >
        <MenuItem onClick={() => { handleMenuClose(); setSelectedCategory('all'); }}>
          <Assignment sx={{ mr: 1, fontSize: 16 }} />
          Show All Actions
        </MenuItem>
        {enableCustomization && (
          <MenuItem onClick={() => { handleMenuClose(); onCustomizeClick?.(); }}>
            <Settings sx={{ mr: 1, fontSize: 16 }} />
            Customize Actions
          </MenuItem>
        )}
      </Menu>
    </Card>
  );
});

QuickActions.displayName = 'QuickActions';

export default QuickActions;