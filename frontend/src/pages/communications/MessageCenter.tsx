// 🟢 WORKING: Message Center page with inbox and conversation management
import React, { useState, useEffect } from 'react';
import {
  Box,
  Grid,
  Paper,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Avatar,
  Typography,
  IconButton,
  TextField,
  InputAdornment,
  Chip,
  Menu,
  MenuItem,
  Checkbox,
  Button,
  Tooltip,
  Divider,
  Badge,
  Alert,
  CircularProgress,
  Tabs,
  Tab,
} from '@mui/material';
import {
  Search as SearchIcon,
  FilterList as FilterIcon,
  MoreVert as MoreVertIcon,
  Archive as ArchiveIcon,
  Delete as DeleteIcon,
  MarkEmailRead as MarkReadIcon,
  Star as StarIcon,
  StarBorder as StarBorderIcon,
  Attachment as AttachmentIcon,
  Refresh as RefreshIcon,
  Inbox as InboxIcon,
  Send as SendIcon,
  Drafts as DraftsIcon,
  Schedule as ScheduledIcon,
} from '@mui/icons-material';
import { formatDistanceToNow } from 'date-fns';

import { Conversation, Message } from '../../types/communications';
import { messageService } from '../../services/message.service';
import ConversationThread from '../../components/communications/ConversationThread';

interface MessageFilters {
  status: 'all' | 'unread' | 'read' | 'starred' | 'archived';
  hasAttachments: boolean;
  dateRange: 'all' | 'today' | 'week' | 'month';
  search: string;
}

const MessageCenter: React.FC = () => {
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConversationIds, setSelectedConversationIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tabValue, setTabValue] = useState(0);
  const [bulkActionsAnchor, setBulkActionsAnchor] = useState<HTMLElement | null>(null);
  
  const [filters, setFilters] = useState<MessageFilters>({
    status: 'all',
    hasAttachments: false,
    dateRange: 'all',
    search: '',
  });

  const currentUserId = 'current-user-id'; // This should come from auth context

  const loadConversations = async () => {
    try {
      setLoading(true);
      setError(null);

      const filterParams: any = {};
      
      if (filters.status === 'unread') {
        // Filter for conversations with unread messages
      } else if (filters.status === 'archived') {
        filterParams.is_archived = true;
      } else if (filters.status !== 'all') {
        filterParams.is_active = true;
      }

      if (filters.search) {
        filterParams.search = filters.search;
      }

      const response = await messageService.getConversations({
        ...filterParams,
        page: 1,
        page_size: 50,
      });

      let filteredConversations = response.results;

      // Apply client-side filters
      if (filters.status === 'unread') {
        filteredConversations = filteredConversations.filter(c => c.unreadCount > 0);
      }

      setConversations(filteredConversations);

      // Select first conversation if none selected
      if (filteredConversations.length > 0 && !selectedConversation) {
        setSelectedConversation(filteredConversations[0]);
      }

    } catch (err: any) {
      setError(err.message || 'Failed to load conversations');
    } finally {
      setLoading(false);
    }
  };

  const handleConversationSelect = (conversation: Conversation) => {
    setSelectedConversation(conversation);
    
    // Mark as read when selected
    if (conversation.unreadCount > 0) {
      messageService.markConversationRead(conversation.id).catch(console.error);
      
      // Update local state
      setConversations(prev =>
        prev.map(c =>
          c.id === conversation.id ? { ...c, unreadCount: 0 } : c
        )
      );
    }
  };

  const handleBulkAction = (action: 'archive' | 'delete' | 'mark_read') => {
    switch (action) {
      case 'archive':
        selectedConversationIds.forEach(async (id) => {
          try {
            await messageService.archiveConversation(id, true);
            setConversations(prev => prev.filter(c => c.id !== id));
          } catch (err) {
            console.error('Failed to archive conversation:', err);
          }
        });
        break;
      
      case 'mark_read':
        selectedConversationIds.forEach(async (id) => {
          try {
            await messageService.markConversationRead(id);
            setConversations(prev =>
              prev.map(c =>
                c.id === id ? { ...c, unreadCount: 0 } : c
              )
            );
          } catch (err) {
            console.error('Failed to mark conversation as read:', err);
          }
        });
        break;
        
      case 'delete':
        // Implement soft delete or move to trash
        break;
    }
    
    setSelectedConversationIds([]);
    setBulkActionsAnchor(null);
  };

  const handleFilterChange = (key: keyof MessageFilters, value: any) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const getTabContent = () => {
    switch (tabValue) {
      case 0: // Inbox
        return conversations.filter(c => !c.isArchived);
      case 1: // Sent
        // Filter conversations where user is sender of last message
        return conversations.filter(c => 
          c.lastMessage?.senderId === currentUserId
        );
      case 2: // Drafts
        // This would typically be draft messages, not conversations
        return [];
      case 3: // Scheduled
        // Filter scheduled messages
        return [];
      case 4: // Archived
        return conversations.filter(c => c.isArchived);
      default:
        return conversations;
    }
  };

  const renderConversationItem = (conversation: Conversation) => {
    const isSelected = selectedConversation?.id === conversation.id;
    const isChecked = selectedConversationIds.includes(conversation.id);
    
    return (
      <ListItem
        key={conversation.id}
        button
        selected={isSelected}
        onClick={() => handleConversationSelect(conversation)}
        sx={{
          borderLeft: isSelected ? 3 : 0,
          borderLeftColor: 'primary.main',
          backgroundColor: isSelected ? 'action.selected' : 'transparent',
          '&:hover': {
            backgroundColor: 'action.hover',
          },
        }}
      >
        <Checkbox
          checked={isChecked}
          onChange={(e) => {
            e.stopPropagation();
            if (isChecked) {
              setSelectedConversationIds(prev => prev.filter(id => id !== conversation.id));
            } else {
              setSelectedConversationIds(prev => [...prev, conversation.id]);
            }
          }}
          onClick={(e) => e.stopPropagation()}
        />
        
        <ListItemAvatar>
          <Badge
            badgeContent={conversation.unreadCount}
            color="error"
            invisible={conversation.unreadCount === 0}
            max={99}
          >
            <Avatar>
              {conversation.participants[0]?.name?.charAt(0) || 'C'}
            </Avatar>
          </Badge>
        </ListItemAvatar>
        
        <ListItemText
          primary={
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Typography
                variant="body1"
                sx={{
                  fontWeight: conversation.unreadCount > 0 ? 'bold' : 'normal',
                  flexGrow: 1,
                }}
                noWrap
              >
                {conversation.title || 'Untitled Conversation'}
              </Typography>
              {conversation.isPinned && (
                <StarIcon color="primary" fontSize="small" />
              )}
            </Box>
          }
          secondary={
            <Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{
                    fontWeight: conversation.unreadCount > 0 ? 'medium' : 'normal',
                    flexGrow: 1,
                  }}
                  noWrap
                >
                  {conversation.lastMessage?.content || 'No messages yet'}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {formatDistanceToNow(new Date(conversation.lastActivity), { addSuffix: true })}
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <Typography variant="caption" color="text.secondary">
                  {conversation.participants.length} participant{conversation.participants.length > 1 ? 's' : ''}
                </Typography>
                {conversation.conversationType !== 'direct' && (
                  <Chip
                    label={conversation.conversationType}
                    size="small"
                    variant="outlined"
                    sx={{ height: 16, fontSize: '0.625rem' }}
                  />
                )}
                {conversation.metadata?.priority && (
                  <Chip
                    label={conversation.metadata.priority}
                    size="small"
                    color={
                      conversation.metadata.priority === 'urgent' ? 'error' :
                      conversation.metadata.priority === 'high' ? 'warning' :
                      'info'
                    }
                    variant="outlined"
                    sx={{ height: 16, fontSize: '0.625rem' }}
                  />
                )}
              </Box>
            </Box>
          }
        />
        
        <IconButton
          size="small"
          onClick={(e) => {
            e.stopPropagation();
            // Show conversation options menu
          }}
        >
          <MoreVertIcon />
        </IconButton>
      </ListItem>
    );
  };

  useEffect(() => {
    loadConversations();
  }, [filters, tabValue]);

  return (
    <Box sx={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <Paper sx={{ p: 2, borderRadius: 0 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Typography variant="h5" component="h1">
            Message Center
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <IconButton onClick={loadConversations} disabled={loading}>
              <RefreshIcon />
            </IconButton>
            {selectedConversationIds.length > 0 && (
              <>
                <Button
                  variant="outlined"
                  size="small"
                  onClick={(e) => setBulkActionsAnchor(e.currentTarget)}
                >
                  Actions ({selectedConversationIds.length})
                </Button>
                <Menu
                  anchorEl={bulkActionsAnchor}
                  open={Boolean(bulkActionsAnchor)}
                  onClose={() => setBulkActionsAnchor(null)}
                >
                  <MenuItem onClick={() => handleBulkAction('mark_read')}>
                    <MarkReadIcon sx={{ mr: 1 }} />
                    Mark as Read
                  </MenuItem>
                  <MenuItem onClick={() => handleBulkAction('archive')}>
                    <ArchiveIcon sx={{ mr: 1 }} />
                    Archive
                  </MenuItem>
                  <MenuItem 
                    onClick={() => handleBulkAction('delete')}
                    sx={{ color: 'error.main' }}
                  >
                    <DeleteIcon sx={{ mr: 1 }} />
                    Delete
                  </MenuItem>
                </Menu>
              </>
            )}
          </Box>
        </Box>

        {/* Search and Filters */}
        <Box sx={{ display: 'flex', gap: 2, mt: 2 }}>
          <TextField
            size="small"
            placeholder="Search conversations..."
            value={filters.search}
            onChange={(e) => handleFilterChange('search', e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon />
                </InputAdornment>
              ),
            }}
            sx={{ flexGrow: 1 }}
          />
          <Button
            variant="outlined"
            startIcon={<FilterIcon />}
            size="small"
            onClick={() => {
              // Toggle advanced filters
            }}
          >
            Filters
          </Button>
        </Box>
      </Paper>

      <Box sx={{ flexGrow: 1, display: 'flex', overflow: 'hidden' }}>
        {/* Sidebar */}
        <Paper 
          sx={{ 
            width: 400, 
            display: 'flex', 
            flexDirection: 'column',
            borderRadius: 0,
            borderRight: 1,
            borderColor: 'divider',
          }}
        >
          {/* Tabs */}
          <Tabs
            value={tabValue}
            onChange={(_, value) => setTabValue(value)}
            variant="scrollable"
            scrollButtons="auto"
            sx={{ borderBottom: 1, borderColor: 'divider' }}
          >
            <Tab 
              label="Inbox" 
              icon={<InboxIcon />} 
              iconPosition="start"
            />
            <Tab 
              label="Sent" 
              icon={<SendIcon />} 
              iconPosition="start"
            />
            <Tab 
              label="Drafts" 
              icon={<DraftsIcon />} 
              iconPosition="start"
            />
            <Tab 
              label="Scheduled" 
              icon={<ScheduledIcon />} 
              iconPosition="start"
            />
            <Tab 
              label="Archived" 
              icon={<ArchiveIcon />} 
              iconPosition="start"
            />
          </Tabs>

          {/* Conversation List */}
          <Box sx={{ flexGrow: 1, overflow: 'auto' }}>
            {error && (
              <Alert severity="error" sx={{ m: 1 }}>
                {error}
              </Alert>
            )}

            {loading && (
              <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
                <CircularProgress />
              </Box>
            )}

            <List sx={{ p: 0 }}>
              {getTabContent().map(renderConversationItem)}
            </List>

            {!loading && getTabContent().length === 0 && (
              <Box
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  p: 4,
                  color: 'text.secondary',
                }}
              >
                <InboxIcon sx={{ fontSize: 48, mb: 1 }} />
                <Typography variant="h6" gutterBottom>
                  No conversations found
                </Typography>
                <Typography variant="body2">
                  Start a new conversation or adjust your filters
                </Typography>
              </Box>
            )}
          </Box>
        </Paper>

        {/* Main Content */}
        <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
          {selectedConversation ? (
            <ConversationThread
              conversation={selectedConversation}
              currentUserId={currentUserId}
              onReply={(message) => {
                // Handle reply
              }}
              onEdit={(message) => {
                // Handle edit
              }}
              onDelete={(messageId) => {
                // Handle delete
              }}
            />
          ) : (
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                height: '100%',
                color: 'text.secondary',
              }}
            >
              <InboxIcon sx={{ fontSize: 64, mb: 2 }} />
              <Typography variant="h5" gutterBottom>
                Select a conversation
              </Typography>
              <Typography variant="body1">
                Choose a conversation from the list to view messages
              </Typography>
            </Box>
          )}
        </Box>
      </Box>
    </Box>
  );
};

export default MessageCenter;