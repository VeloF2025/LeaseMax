// 🟢 WORKING: AnnouncementCard component for displaying announcements
import React, { useState } from 'react';
import {
  Card,
  CardContent,
  CardActions,
  Typography,
  Box,
  Chip,
  Button,
  IconButton,
  Menu,
  MenuItem,
  Avatar,
  Collapse,
  LinearProgress,
  Tooltip,
} from '@mui/material';
import {
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
  MoreVert as MoreVertIcon,
  PushPin as PushPinIcon,
  Visibility as VisibilityIcon,
  ThumbUp as ThumbUpIcon,
  Schedule as ScheduleIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Share as ShareIcon,
} from '@mui/icons-material';
import { formatDistanceToNow, format } from 'date-fns';

export interface Announcement {
  id: string;
  title: string;
  content: string;
  type: 'maintenance' | 'policy' | 'event' | 'general' | 'emergency';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  authorId: string;
  authorName: string;
  createdAt: string;
  updatedAt: string;
  expiresAt?: string;
  isPinned: boolean;
  isActive: boolean;
  targetAudience: {
    type: 'all' | 'tenants' | 'managers' | 'properties' | 'units';
    propertyIds?: string[];
    unitIds?: string[];
    userIds?: string[];
  };
  media?: {
    type: 'image' | 'video' | 'document';
    url: string;
    thumbnailUrl?: string;
    caption?: string;
  }[];
  analytics: {
    views: number;
    acknowledgments: number;
    shares: number;
    totalTargetAudience: number;
    viewRate: number;
    acknowledgmentRate: number;
  };
  requiresAcknowledgment: boolean;
  userHasViewed?: boolean;
  userHasAcknowledged?: boolean;
}

interface AnnouncementCardProps {
  announcement: Announcement;
  onView?: (announcementId: string) => void;
  onAcknowledge?: (announcementId: string) => void;
  onEdit?: (announcement: Announcement) => void;
  onDelete?: (announcementId: string) => void;
  onPin?: (announcementId: string, pin: boolean) => void;
  onShare?: (announcement: Announcement) => void;
  showAnalytics?: boolean;
  compact?: boolean;
}

const AnnouncementCard: React.FC<AnnouncementCardProps> = ({
  announcement,
  onView,
  onAcknowledge,
  onEdit,
  onDelete,
  onPin,
  onShare,
  showAnalytics = false,
  compact = false,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    event.stopPropagation();
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleCardClick = () => {
    if (!expanded && onView) {
      onView(announcement.id);
    }
    setExpanded(!expanded);
  };

  const handleAcknowledge = async (event: React.MouseEvent) => {
    event.stopPropagation();
    if (onAcknowledge && !announcement.userHasAcknowledged) {
      onAcknowledge(announcement.id);
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'emergency':
        return 'error';
      case 'maintenance':
        return 'warning';
      case 'policy':
        return 'info';
      case 'event':
        return 'success';
      default:
        return 'default';
    }
  };

  const getPriorityColor = (priority: string) => {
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

  const isExpired = announcement.expiresAt && new Date(announcement.expiresAt) < new Date();

  return (
    <Card
      sx={{
        mb: 2,
        cursor: 'pointer',
        transition: 'all 0.2s ease-in-out',
        '&:hover': {
          boxShadow: 2,
          transform: 'translateY(-1px)',
        },
        opacity: isExpired ? 0.7 : 1,
        border: announcement.isPinned ? 2 : 1,
        borderColor: announcement.isPinned ? 'primary.main' : 'divider',
        ...(announcement.priority === 'urgent' && {
          borderColor: 'error.main',
          backgroundColor: 'error.50',
        }),
      }}
      onClick={handleCardClick}
    >
      <CardContent sx={{ pb: compact ? 1 : 2 }}>
        {/* Header */}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            mb: 1,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexGrow: 1 }}>
            {announcement.isPinned && (
              <Tooltip title="Pinned">
                <PushPinIcon fontSize="small" color="primary" />
              </Tooltip>
            )}
            <Chip
              label={announcement.type}
              size="small"
              color={getTypeColor(announcement.type) as any}
              variant="filled"
            />
            {announcement.priority !== 'low' && (
              <Chip
                label={announcement.priority}
                size="small"
                color={getPriorityColor(announcement.priority) as any}
                variant="outlined"
              />
            )}
            {isExpired && (
              <Chip
                label="Expired"
                size="small"
                color="error"
                variant="outlined"
              />
            )}
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <IconButton
              size="small"
              onClick={handleMenuOpen}
              sx={{ opacity: 0.7, '&:hover': { opacity: 1 } }}
            >
              <MoreVertIcon fontSize="small" />
            </IconButton>
          </Box>
        </Box>

        {/* Title */}
        <Typography
          variant={compact ? "subtitle2" : "h6"}
          fontWeight="medium"
          sx={{ mb: 1 }}
        >
          {announcement.title}
        </Typography>

        {/* Author and Date */}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            mb: 2,
            color: 'text.secondary',
          }}
        >
          <Avatar sx={{ width: 24, height: 24 }}>
            {announcement.authorName.charAt(0)}
          </Avatar>
          <Typography variant="caption">
            {announcement.authorName}
          </Typography>
          <Typography variant="caption">•</Typography>
          <Typography variant="caption">
            {formatDistanceToNow(new Date(announcement.createdAt), { addSuffix: true })}
          </Typography>
          {announcement.expiresAt && !isExpired && (
            <>
              <Typography variant="caption">•</Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <ScheduleIcon fontSize="inherit" />
                <Typography variant="caption">
                  Expires {format(new Date(announcement.expiresAt), 'MMM dd, yyyy')}
                </Typography>
              </Box>
            </>
          )}
        </Box>

        {/* Content Preview */}
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{
            display: '-webkit-box',
            WebkitLineClamp: expanded ? 'none' : (compact ? 2 : 3),
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
            mb: 2,
          }}
        >
          {announcement.content}
        </Typography>

        {/* Media */}
        <Collapse in={expanded}>
          {announcement.media && announcement.media.length > 0 && (
            <Box sx={{ mb: 2 }}>
              {announcement.media.map((media, index) => (
                <Box
                  key={index}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1,
                    mb: 1,
                    p: 1,
                    backgroundColor: 'grey.50',
                    borderRadius: 1,
                  }}
                >
                  {media.type === 'image' && (
                    <img
                      src={media.thumbnailUrl || media.url}
                      alt={media.caption}
                      style={{ width: 60, height: 60, objectFit: 'cover', borderRadius: 4 }}
                    />
                  )}
                  <Box sx={{ flexGrow: 1 }}>
                    <Typography variant="body2" fontWeight="medium">
                      {media.type.toUpperCase()} Attachment
                    </Typography>
                    {media.caption && (
                      <Typography variant="caption" color="text.secondary">
                        {media.caption}
                      </Typography>
                    )}
                  </Box>
                  <Button
                    size="small"
                    href={media.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    View
                  </Button>
                </Box>
              ))}
            </Box>
          )}
        </Collapse>

        {/* Analytics */}
        {showAnalytics && expanded && (
          <Box sx={{ mb: 2 }}>
            <Typography variant="subtitle2" gutterBottom>
              Engagement
            </Typography>
            <Box sx={{ display: 'flex', gap: 2, mb: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <VisibilityIcon fontSize="small" color="primary" />
                <Typography variant="caption">
                  {announcement.analytics.views} views
                </Typography>
              </Box>
              {announcement.requiresAcknowledgment && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <ThumbUpIcon fontSize="small" color="success" />
                  <Typography variant="caption">
                    {announcement.analytics.acknowledgments} acknowledged
                  </Typography>
                </Box>
              )}
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <ShareIcon fontSize="small" color="info" />
                <Typography variant="caption">
                  {announcement.analytics.shares} shares
                </Typography>
              </Box>
            </Box>
            
            <Box sx={{ mb: 1 }}>
              <Typography variant="caption" color="text.secondary">
                View Rate: {(announcement.analytics.viewRate * 100).toFixed(1)}%
              </Typography>
              <LinearProgress
                variant="determinate"
                value={announcement.analytics.viewRate * 100}
                sx={{ height: 6, borderRadius: 3 }}
              />
            </Box>
            
            {announcement.requiresAcknowledgment && (
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Acknowledgment Rate: {(announcement.analytics.acknowledgmentRate * 100).toFixed(1)}%
                </Typography>
                <LinearProgress
                  variant="determinate"
                  value={announcement.analytics.acknowledgmentRate * 100}
                  color="success"
                  sx={{ height: 6, borderRadius: 3 }}
                />
              </Box>
            )}
          </Box>
        )}

        {/* Target Audience */}
        {expanded && (
          <Box sx={{ mb: 1 }}>
            <Typography variant="caption" color="text.secondary">
              Target: {announcement.targetAudience.type === 'all' ? 'All users' : 
                      announcement.targetAudience.type}
              {announcement.analytics.totalTargetAudience > 0 && 
                ` (${announcement.analytics.totalTargetAudience} recipients)`}
            </Typography>
          </Box>
        )}
      </CardContent>

      {/* Actions */}
      <CardActions sx={{ pt: 0, justifyContent: 'space-between' }}>
        <Box sx={{ display: 'flex', gap: 1 }}>
          {announcement.requiresAcknowledgment && !announcement.userHasAcknowledged && (
            <Button
              size="small"
              variant="contained"
              startIcon={<ThumbUpIcon />}
              onClick={handleAcknowledge}
              color="success"
            >
              Acknowledge
            </Button>
          )}
          {announcement.userHasAcknowledged && (
            <Chip
              label="Acknowledged"
              size="small"
              color="success"
              variant="outlined"
              icon={<ThumbUpIcon />}
            />
          )}
        </Box>

        <IconButton
          size="small"
          onClick={(e) => {
            e.stopPropagation();
            setExpanded(!expanded);
          }}
        >
          {expanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
        </IconButton>
      </CardActions>

      {/* Menu */}
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleMenuClose}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
      >
        {onShare && (
          <MenuItem
            onClick={() => {
              onShare(announcement);
              handleMenuClose();
            }}
          >
            <ShareIcon fontSize="small" sx={{ mr: 1 }} />
            Share
          </MenuItem>
        )}
        {onPin && (
          <MenuItem
            onClick={() => {
              onPin(announcement.id, !announcement.isPinned);
              handleMenuClose();
            }}
          >
            <PushPinIcon fontSize="small" sx={{ mr: 1 }} />
            {announcement.isPinned ? 'Unpin' : 'Pin'}
          </MenuItem>
        )}
        {onEdit && (
          <MenuItem
            onClick={() => {
              onEdit(announcement);
              handleMenuClose();
            }}
          >
            <EditIcon fontSize="small" sx={{ mr: 1 }} />
            Edit
          </MenuItem>
        )}
        {onDelete && (
          <MenuItem
            onClick={() => {
              onDelete(announcement.id);
              handleMenuClose();
            }}
            sx={{ color: 'error.main' }}
          >
            <DeleteIcon fontSize="small" sx={{ mr: 1 }} />
            Delete
          </MenuItem>
        )}
      </Menu>
    </Card>
  );
};

export default AnnouncementCard;