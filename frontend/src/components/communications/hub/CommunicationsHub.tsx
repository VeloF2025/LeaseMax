// 🟢 WORKING: Communications Hub main component with unified messaging interface

import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Container,
  Grid,
  Paper,
  Typography,
  Tabs,
  Tab,
  Badge,
  IconButton,
  Tooltip,
  Fab,
  useTheme,
  useMediaQuery,
} from '@mui/material';
import {
  Message as MessageIcon,
  Notifications as NotificationsIcon,
  Folder as FolderIcon,
  Campaign as CampaignIcon,
  Add as AddIcon,
  Search as SearchIcon,
  Settings as SettingsIcon,
  Refresh as RefreshIcon,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSnackbar } from 'notistack';

import { ConversationList } from './ConversationList';
import { MessageThread } from './MessageThread';
import { MessageComposer } from './MessageComposer';
import { NotificationPanel } from './NotificationPanel';
import { SearchModal } from './SearchModal';
import { NewConversationModal } from './NewConversationModal';
import { CommunicationSettings } from './CommunicationSettings';
import { messageApi, notificationApi, createWebSocketConnection } from '@/services/api/communicationsApi';
import type { Conversation, Message, Notification, WebSocketMessage } from '@/types/communications';
import { useAuthStore } from '@/store/authStore';

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

const TabPanel: React.FC<TabPanelProps> = ({ children, value, index, ...other }) => (
  <div
    role="tabpanel"
    hidden={value !== index}
    id={`communications-tabpanel-${index}`}
    aria-labelledby={`communications-tab-${index}`}
    {...other}
  >
    {value === index && <Box sx={{ height: '100%' }}>{children}</Box>}
  </div>
);

export const CommunicationsHub: React.FC = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const { enqueueSnackbar } = useSnackbar();
  const queryClient = useQueryClient();
  const { user } = useAuthStore();

  // State management
  const [tabValue, setTabValue] = useState(0);
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [newConversationModalOpen, setNewConversationModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [websocket, setWebsocket] = useState<WebSocket | null>(null);
  const [isComposerOpen, setIsComposerOpen] = useState(false);

  // WebSocket connection
  useEffect(() => {
    if (!user?.id) return;

    const ws = createWebSocketConnection(user.id, handleWebSocketMessage);
    setWebsocket(ws);

    return () => {
      ws.close();
    };
  }, [user?.id]);

  // Handle WebSocket messages
  const handleWebSocketMessage = useCallback((message: WebSocketMessage) => {
    switch (message.type) {
      case 'message':
        // Update conversation in cache
        queryClient.setQueryData(
          ['conversations'],
          (oldData: any) => {
            if (!oldData) return oldData;
            return {
              ...oldData,
              results: oldData.results.map((conv: Conversation) =>
                conv.id === message.data.conversationId
                  ? { ...conv, lastMessage: message.data, unreadCount: conv.unreadCount + 1 }
                  : conv
              ),
            };
          }
        );
        
        // Add message to conversation messages if it's currently selected
        if (selectedConversation?.id === message.data.conversationId) {
          queryClient.setQueryData(
            ['messages', message.data.conversationId],
            (oldData: any) => {
              if (!oldData) return oldData;
              return {
                ...oldData,
                results: [message.data, ...oldData.results],
              };
            }
          );
        }
        
        // Show notification for new messages
        if (message.data.senderId !== user?.id) {
          enqueueSnackbar(`New message from ${message.data.senderName}`, {
            variant: 'info',
            action: (key) => (
              <IconButton
                size="small"
                onClick={() => {
                  // Find and select the conversation
                  setTabValue(0);
                  setSelectedConversation(message.data.conversation);
                }}
              >
                <MessageIcon />
              </IconButton>
            ),
          });
        }
        break;
        
      case 'notification':
        // Update notifications cache
        queryClient.invalidateQueries({ queryKey: ['notifications'] });
        
        // Show snackbar for important notifications
        if (message.data.priority === 'high' || message.data.priority === 'urgent') {
          enqueueSnackbar(message.data.title, {
            variant: message.data.type === 'error' ? 'error' : 'info',
            persist: message.data.priority === 'urgent',
          });
        }
        break;
        
      case 'typing':
        // Handle typing indicators
        break;
        
      case 'read_receipt':
        // Update message read status
        queryClient.setQueryData(
          ['messages', message.data.conversationId],
          (oldData: any) => {
            if (!oldData) return oldData;
            return {
              ...oldData,
              results: oldData.results.map((msg: Message) =>
                msg.id === message.data.messageId
                  ? { ...msg, readAt: message.data.readAt, status: 'read' }
                  : msg
              ),
            };
          }
        );
        break;
    }
  }, [selectedConversation, user?.id, queryClient, enqueueSnackbar]);

  // Fetch conversations
  const { 
    data: conversationsData, 
    isLoading: conversationsLoading,
    refetch: refetchConversations 
  } = useQuery({
    queryKey: ['conversations'],
    queryFn: () => messageApi.getConversations(),
  });

  // Fetch notifications with unread count
  const { 
    data: notificationsData,
    isLoading: notificationsLoading,
    refetch: refetchNotifications
  } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationApi.getNotifications({ limit: 50 }),
  });

  // Handle tab change
  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
    if (newValue !== 0) {
      setSelectedConversation(null);
      setIsComposerOpen(false);
    }
  };

  // Handle conversation selection
  const handleConversationSelect = (conversation: Conversation) => {
    setSelectedConversation(conversation);
    setIsComposerOpen(false);
    
    // Mark conversation as read
    if (conversation.unreadCount > 0) {
      messageApi.markConversationAsRead(conversation.id);
    }
  };

  // Handle new conversation creation
  const handleNewConversation = () => {
    setNewConversationModalOpen(true);
  };

  // Handle compose new message
  const handleComposeMessage = () => {
    setSelectedConversation(null);
    setIsComposerOpen(true);
  };

  // Handle refresh
  const handleRefresh = () => {
    switch (tabValue) {
      case 0:
        refetchConversations();
        break;
      case 1:
        refetchNotifications();
        break;
      default:
        break;
    }
  };

  // Calculate unread counts
  const unreadMessagesCount = conversationsData?.data.results?.reduce(
    (total, conv) => total + conv.unreadCount,
    0
  ) || 0;

  const unreadNotificationsCount = notificationsData?.data.unreadCount || 0;

  return (
    <Container maxWidth="xl" sx={{ height: '100vh', py: 2 }}>
      <Grid container spacing={2} sx={{ height: '100%' }}>
        {/* Left Sidebar */}
        <Grid item xs={12} md={4} lg={3}>
          <Paper sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            {/* Header with Tabs */}
            <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
              <Tabs value={tabValue} onChange={handleTabChange} variant="fullWidth">
                <Tab
                  icon={
                    <Badge badgeContent={unreadMessagesCount} color="primary">
                      <MessageIcon />
                    </Badge>
                  }
                  label="Messages"
                />
                <Tab
                  icon={
                    <Badge badgeContent={unreadNotificationsCount} color="error">
                      <NotificationsIcon />
                    </Badge>
                  }
                  label="Alerts"
                />
              </Tabs>
              
              {/* Action Bar */}
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  px: 2,
                  py: 1,
                  borderBottom: 1,
                  borderColor: 'divider',
                }}
              >
                <Typography variant="h6" component="h1">
                  {tabValue === 0 ? 'Conversations' : 'Notifications'}
                </Typography>
                
                <Box>
                  <Tooltip title="Search">
                    <IconButton
                      size="small"
                      onClick={() => setSearchModalOpen(true)}
                    >
                      <SearchIcon />
                    </IconButton>
                  </Tooltip>
                  
                  <Tooltip title="Refresh">
                    <IconButton size="small" onClick={handleRefresh}>
                      <RefreshIcon />
                    </IconButton>
                  </Tooltip>
                  
                  <Tooltip title="Settings">
                    <IconButton
                      size="small"
                      onClick={() => setSettingsModalOpen(true)}
                    >
                      <SettingsIcon />
                    </IconButton>
                  </Tooltip>
                </Box>
              </Box>
            </Box>

            {/* Content */}
            <Box sx={{ flex: 1, overflow: 'hidden' }}>
              <TabPanel value={tabValue} index={0}>
                <ConversationList
                  conversations={conversationsData?.data.results || []}
                  loading={conversationsLoading}
                  selectedConversation={selectedConversation}
                  onConversationSelect={handleConversationSelect}
                />
              </TabPanel>
              
              <TabPanel value={tabValue} index={1}>
                <NotificationPanel
                  notifications={notificationsData?.data.results || []}
                  loading={notificationsLoading}
                />
              </TabPanel>
            </Box>
          </Paper>
        </Grid>

        {/* Main Content Area */}
        <Grid item xs={12} md={8} lg={9}>
          <Paper sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            {tabValue === 0 && (
              <>
                {selectedConversation ? (
                  <MessageThread
                    conversation={selectedConversation}
                    websocket={websocket}
                    onBackToList={isMobile ? () => setSelectedConversation(null) : undefined}
                  />
                ) : isComposerOpen ? (
                  <MessageComposer
                    onSent={(conversation) => {
                      setSelectedConversation(conversation);
                      setIsComposerOpen(false);
                      refetchConversations();
                    }}
                    onCancel={() => setIsComposerOpen(false)}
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
                    <MessageIcon sx={{ fontSize: 64, mb: 2, opacity: 0.5 }} />
                    <Typography variant="h6" gutterBottom>
                      Select a conversation to start messaging
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Choose a conversation from the list or start a new one
                    </Typography>
                  </Box>
                )}
              </>
            )}

            {tabValue === 1 && (
              <Box sx={{ p: 2 }}>
                <Typography variant="h5" gutterBottom>
                  Notification Center
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Manage your notifications and alert preferences
                </Typography>
              </Box>
            )}
          </Paper>
        </Grid>
      </Grid>

      {/* Floating Action Button */}
      {tabValue === 0 && (
        <Fab
          color="primary"
          sx={{
            position: 'fixed',
            bottom: 16,
            right: 16,
          }}
          onClick={selectedConversation ? handleComposeMessage : handleNewConversation}
        >
          <AddIcon />
        </Fab>
      )}

      {/* Modals */}
      <SearchModal
        open={searchModalOpen}
        onClose={() => setSearchModalOpen(false)}
        onResultSelect={(result) => {
          if (result.type === 'conversation') {
            setTabValue(0);
            handleConversationSelect(result.data);
          }
          setSearchModalOpen(false);
        }}
      />

      <NewConversationModal
        open={newConversationModalOpen}
        onClose={() => setNewConversationModalOpen(false)}
        onCreated={(conversation) => {
          setSelectedConversation(conversation);
          setNewConversationModalOpen(false);
          refetchConversations();
        }}
      />

      <CommunicationSettings
        open={settingsModalOpen}
        onClose={() => setSettingsModalOpen(false)}
      />
    </Container>
  );
};

export default CommunicationsHub;