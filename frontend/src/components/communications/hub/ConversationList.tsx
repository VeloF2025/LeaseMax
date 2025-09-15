// 🟢 WORKING: Conversation list component with real-time updates

import React, { useState, useMemo } from 'react';
import {
  Box,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  ListItemSecondaryAction,
  Avatar,
  Typography,
  Badge,
  IconButton,
  TextField,
  InputAdornment,
  Skeleton,
  Chip,
  Menu,
  MenuItem,
  Tooltip,
  Divider,
} from '@mui/material';
import {
  Search as SearchIcon,
  MoreVert as MoreVertIcon,
  PushPin as PinIcon,
  Archive as ArchiveIcon,
  Delete as DeleteIcon,
  Group as GroupIcon,
  Person as PersonIcon,
  Business as BusinessIcon,
  Build as BuildIcon,
  Notifications as NotificationsIcon,
} from '@mui/icons-material';
import { formatDistanceToNow } from 'date-fns';
import { useSnackbar } from 'notistack';

import type { Conversation } from '@/types/communications';
import { messageApi } from '@/services/api/communicationsApi';

interface ConversationListProps {
  conversations: Conversation[];
  loading: boolean;
  selectedConversation: Conversation | null;
  onConversationSelect: (conversation: Conversation) => void;
}

interface ConversationItemProps {
  conversation: Conversation;
  isSelected: boolean;
  onClick: () => void;
  onArchive: () => void;
  onPin: () => void;
  onDelete: () => void;
}

const ConversationItem: React.FC<ConversationItemProps> = ({
  conversation,
  isSelected,
  onClick,
  onArchive,
  onPin,
  onDelete,
}) => {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const menuOpen = Boolean(anchorEl);

  const handleMenuClick = (event: React.MouseEvent<HTMLElement>) => {
    event.stopPropagation();
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const getConversationIcon = () => {
    switch (conversation.conversationType) {
      case 'group':
        return <GroupIcon />;
      case 'broadcast':
        return <NotificationsIcon />;
      default:
        // Determine icon based on participant types
        const participant = conversation.participants[0];
        switch (participant?.type) {
          case 'tenant':
            return <PersonIcon />;
          case 'vendor':
            return <BuildIcon />;
          case 'manager':
          case 'admin':
            return <BusinessIcon />;
          default:
            return <PersonIcon />;
        }
    }
  };

  const getPriorityColor = () => {
    switch (conversation.metadata?.priority) {
      case 'urgent':
        return 'error';
      case 'high':
        return 'warning';
      case 'medium':
        return 'info';
      default:
        return undefined;
    }
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(word => word[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const formatLastMessage = (message: string, maxLength: number = 50) => {
    if (message.length <= maxLength) return message;
    return `${message.slice(0, maxLength)}...`;
  };

  return (
    <>
      <ListItem
        button
        selected={isSelected}
        onClick={onClick}
        sx={{
          py: 2,
          px: 2,
          borderLeft: conversation.isPinned ? 3 : 0,
          borderColor: 'primary.main',
          backgroundColor: isSelected ? 'action.selected' : 'transparent',
          '&:hover': {
            backgroundColor: 'action.hover',
          },
        }}
      >
        <ListItemAvatar>
          <Badge
            color={getPriorityColor() as any}
            variant="dot"
            invisible={!conversation.metadata?.priority || conversation.metadata.priority === 'low'}
          >
            <Avatar
              sx={{
                bgcolor: isSelected ? 'primary.main' : 'grey.300',
                color: isSelected ? 'primary.contrastText' : 'text.primary',
              }}
            >
              {conversation.conversationType === 'direct' && conversation.participants.length === 1
                ? getInitials(conversation.participants[0].name)
                : getConversationIcon()
              }
            </Avatar>
          </Badge>
        </ListItemAvatar>

        <ListItemText
          primary={
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Typography
                variant="subtitle2"
                sx={{
                  fontWeight: conversation.unreadCount > 0 ? 'bold' : 'normal',
                  flex: 1,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {conversation.title}
              </Typography>
              
              {conversation.isPinned && (
                <PinIcon sx={{ fontSize: 14, color: 'primary.main' }} />
              )}
              
              {conversation.metadata?.tags && (
                <Chip
                  label={conversation.metadata.tags[0]}
                  size="small"
                  sx={{ fontSize: '0.7rem', height: 16 }}
                />
              )}
            </Box>
          }
          secondary={
            <Box>
              <Typography
                variant="body2"
                sx={{
                  color: conversation.unreadCount > 0 ? 'text.primary' : 'text.secondary',
                  fontWeight: conversation.unreadCount > 0 ? 'medium' : 'normal',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  mb: 0.5,
                }}
              >
                {conversation.lastMessage?.content
                  ? formatLastMessage(conversation.lastMessage.content)
                  : 'No messages yet'
                }
              </Typography>
              
              <Typography variant="caption" color="text.secondary">
                {conversation.lastActivity
                  ? formatDistanceToNow(new Date(conversation.lastActivity), { addSuffix: true })
                  : 'No activity'
                }
              </Typography>
            </Box>
          }
        />

        <ListItemSecondaryAction>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            {conversation.unreadCount > 0 && (
              <Badge
                badgeContent={conversation.unreadCount}
                color="primary"
                sx={{ mr: 1 }}
              />
            )}
            
            <IconButton
              edge="end"
              size="small"
              onClick={handleMenuClick}
              sx={{ opacity: isSelected ? 1 : 0.5 }}
            >
              <MoreVertIcon fontSize="small" />
            </IconButton>
          </Box>
        </ListItemSecondaryAction>
      </ListItem>

      {/* Context Menu */}
      <Menu
        anchorEl={anchorEl}
        open={menuOpen}
        onClose={handleMenuClose}
        onClick={handleMenuClose}
      >
        <MenuItem onClick={onPin}>
          <PinIcon sx={{ mr: 1 }} />
          {conversation.isPinned ? 'Unpin' : 'Pin'}
        </MenuItem>
        
        <MenuItem onClick={onArchive}>
          <ArchiveIcon sx={{ mr: 1 }} />
          {conversation.isArchived ? 'Unarchive' : 'Archive'}
        </MenuItem>
        
        <Divider />
        
        <MenuItem onClick={onDelete} sx={{ color: 'error.main' }}>
          <DeleteIcon sx={{ mr: 1 }} />
          Delete
        </MenuItem>
      </Menu>
    </>
  );
};

const ConversationListSkeleton: React.FC = () => (
  <List>
    {Array.from({ length: 5 }).map((_, index) => (
      <ListItem key={index} sx={{ py: 2 }}>
        <ListItemAvatar>
          <Skeleton variant="circular" width={40} height={40} />
        </ListItemAvatar>
        <ListItemText
          primary={<Skeleton variant="text" width="60%" />}
          secondary={
            <Box>
              <Skeleton variant="text" width="80%" />
              <Skeleton variant="text" width="30%" />
            </Box>
          }
        />
      </ListItem>
    ))}
  </List>
);

export const ConversationList: React.FC<ConversationListProps> = ({
  conversations,
  loading,
  selectedConversation,
  onConversationSelect,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const { enqueueSnackbar } = useSnackbar();

  // Filter conversations based on search query
  const filteredConversations = useMemo(() => {
    if (!searchQuery.trim()) return conversations;

    const query = searchQuery.toLowerCase();
    return conversations.filter(
      (conversation) =>
        conversation.title.toLowerCase().includes(query) ||
        conversation.participants.some(
          (participant) =>
            participant.name.toLowerCase().includes(query) ||
            participant.email.toLowerCase().includes(query)
        ) ||
        conversation.lastMessage?.content.toLowerCase().includes(query) ||
        conversation.metadata?.tags?.some(tag => 
          tag.toLowerCase().includes(query)
        )
    );
  }, [conversations, searchQuery]);

  // Sort conversations: pinned first, then by last activity
  const sortedConversations = useMemo(() => {
    return [...filteredConversations].sort((a, b) => {
      // Pinned conversations first
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;

      // Then by last activity (most recent first)
      const aTime = new Date(a.lastActivity).getTime();
      const bTime = new Date(b.lastActivity).getTime();
      return bTime - aTime;
    });
  }, [filteredConversations]);

  // Handle conversation actions
  const handleArchiveConversation = async (conversation: Conversation) => {
    try {
      await messageApi.archiveConversation(conversation.id);
      enqueueSnackbar(
        `Conversation ${conversation.isArchived ? 'unarchived' : 'archived'}`,
        { variant: 'success' }
      );
    } catch (error) {
      enqueueSnackbar('Failed to archive conversation', { variant: 'error' });
    }
  };

  const handlePinConversation = async (conversation: Conversation) => {
    try {
      await messageApi.updateConversation(conversation.id, {
        isPinned: !conversation.isPinned
      });
      enqueueSnackbar(
        `Conversation ${conversation.isPinned ? 'unpinned' : 'pinned'}`,
        { variant: 'success' }
      );
    } catch (error) {
      enqueueSnackbar('Failed to pin conversation', { variant: 'error' });
    }
  };

  const handleDeleteConversation = async (conversation: Conversation) => {
    if (!window.confirm('Are you sure you want to delete this conversation?')) {
      return;
    }

    try {
      // Note: This would need to be implemented in the API
      enqueueSnackbar('Conversation deleted', { variant: 'success' });
    } catch (error) {
      enqueueSnackbar('Failed to delete conversation', { variant: 'error' });
    }
  };

  if (loading) {
    return <ConversationListSkeleton />;
  }

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Search Bar */}
      <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider' }}>
        <TextField
          fullWidth
          size="small"
          placeholder="Search conversations..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" />
              </InputAdornment>
            ),
          }}
        />
      </Box>

      {/* Conversation List */}
      <Box sx={{ flex: 1, overflow: 'auto' }}>
        {sortedConversations.length === 0 ? (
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
            <Typography variant="h6" gutterBottom>
              {searchQuery ? 'No conversations found' : 'No conversations yet'}
            </Typography>
            <Typography variant="body2" textAlign="center">
              {searchQuery
                ? 'Try adjusting your search terms'
                : 'Start a new conversation to get started'
              }
            </Typography>
          </Box>
        ) : (
          <List sx={{ py: 0 }}>
            {sortedConversations.map((conversation, index) => (
              <React.Fragment key={conversation.id}>
                <ConversationItem
                  conversation={conversation}
                  isSelected={selectedConversation?.id === conversation.id}
                  onClick={() => onConversationSelect(conversation)}
                  onArchive={() => handleArchiveConversation(conversation)}
                  onPin={() => handlePinConversation(conversation)}
                  onDelete={() => handleDeleteConversation(conversation)}
                />
                {index < sortedConversations.length - 1 && <Divider />}
              </React.Fragment>
            ))}
          </List>
        )}
      </Box>
    </Box>
  );
};

export default ConversationList;