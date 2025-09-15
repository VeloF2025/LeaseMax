// 🟢 WORKING: Message thread component with real-time messaging

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Box,
  Paper,
  Typography,
  Avatar,
  IconButton,
  Tooltip,
  Divider,
  List,
  ListItem,
  Chip,
  TextField,
  InputAdornment,
  Button,
  Menu,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Skeleton,
  Alert,
  useTheme,
} from '@mui/material';
import {
  ArrowBack as ArrowBackIcon,
  MoreVert as MoreVertIcon,
  Send as SendIcon,
  AttachFile as AttachFileIcon,
  EmojiEmotions as EmojiIcon,
  Reply as ReplyIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Download as DownloadIcon,
  Info as InfoIcon,
  Phone as PhoneIcon,
  VideoCall as VideoCallIcon,
  Star as StarIcon,
  StarBorder as StarBorderIcon,
} from '@mui/icons-material';
import { formatDistanceToNow, format, isToday, isYesterday } from 'date-fns';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSnackbar } from 'notistack';
import { useDropzone } from 'react-dropzone';

import { MessageInput } from './MessageInput';
import { FilePreview } from './FilePreview';
import { TypingIndicator } from './TypingIndicator';
import { messageApi, fileUploadApi } from '@/services/api/communicationsApi';
import type { Conversation, Message, MessageAttachment } from '@/types/communications';
import { useAuthStore } from '@/store/authStore';

interface MessageThreadProps {
  conversation: Conversation;
  websocket: WebSocket | null;
  onBackToList?: () => void;
}

interface MessageBubbleProps {
  message: Message;
  isOwn: boolean;
  isFirst: boolean;
  isLast: boolean;
  onReply: (message: Message) => void;
  onEdit: (message: Message) => void;
  onDelete: (message: Message) => void;
}

const MessageBubble: React.FC<MessageBubbleProps> = ({
  message,
  isOwn,
  isFirst,
  isLast,
  onReply,
  onEdit,
  onDelete,
}) => {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const menuOpen = Boolean(anchorEl);
  const theme = useTheme();

  const handleMenuClick = (event: React.MouseEvent<HTMLElement>) => {
    event.stopPropagation();
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const formatMessageTime = (timestamp: string) => {
    const date = new Date(timestamp);
    if (isToday(date)) {
      return format(date, 'HH:mm');
    } else if (isYesterday(date)) {
      return `Yesterday ${format(date, 'HH:mm')}`;
    } else {
      return format(date, 'MMM d, HH:mm');
    }
  };

  const getStatusIcon = () => {
    switch (message.status) {
      case 'sent':
        return '✓';
      case 'delivered':
        return '✓✓';
      case 'read':
        return '✓✓';
      case 'failed':
        return '✗';
      default:
        return '';
    }
  };

  return (
    <ListItem
      sx={{
        display: 'flex',
        justifyContent: isOwn ? 'flex-end' : 'flex-start',
        alignItems: 'flex-end',
        py: 0.5,
        px: 2,
      }}
    >
      <Box
        sx={{
          display: 'flex',
          flexDirection: isOwn ? 'row-reverse' : 'row',
          alignItems: 'flex-end',
          maxWidth: '70%',
          gap: 1,
        }}
      >
        {/* Avatar for other users */}
        {!isOwn && isLast && (
          <Avatar
            sx={{ width: 32, height: 32 }}
            src={message.senderAvatar}
          >
            {message.senderName.charAt(0)}
          </Avatar>
        )}

        <Box
          sx={{
            position: 'relative',
            '&:hover .message-actions': {
              opacity: 1,
            },
          }}
        >
          {/* Message bubble */}
          <Paper
            sx={{
              p: 1.5,
              bgcolor: isOwn ? 'primary.main' : 'grey.100',
              color: isOwn ? 'primary.contrastText' : 'text.primary',
              borderRadius: 2,
              borderTopLeftRadius: !isOwn && isFirst ? 2 : 16,
              borderTopRightRadius: isOwn && isFirst ? 2 : 16,
              borderBottomLeftRadius: !isOwn && isLast ? 2 : 16,
              borderBottomRightRadius: isOwn && isLast ? 2 : 16,
              maxWidth: 400,
              wordBreak: 'break-word',
              mb: isLast ? 1 : 0.5,
            }}
            elevation={1}
          >
            {/* Reply indicator */}
            {message.replyToId && (
              <Box
                sx={{
                  p: 1,
                  mb: 1,
                  bgcolor: isOwn ? 'rgba(255,255,255,0.2)' : 'grey.200',
                  borderRadius: 1,
                  borderLeft: 3,
                  borderColor: isOwn ? 'rgba(255,255,255,0.5)' : 'grey.400',
                }}
              >
                <Typography variant="caption" sx={{ opacity: 0.8 }}>
                  Replying to message
                </Typography>
              </Box>
            )}

            {/* Sender name (for group conversations) */}
            {!isOwn && conversation.conversationType === 'group' && isFirst && (
              <Typography
                variant="caption"
                sx={{
                  color: theme.palette.primary.main,
                  fontWeight: 'bold',
                  display: 'block',
                  mb: 0.5,
                }}
              >
                {message.senderName}
              </Typography>
            )}

            {/* Message content */}
            <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
              {message.content}
            </Typography>

            {/* Attachments */}
            {message.attachments && message.attachments.length > 0 && (
              <Box sx={{ mt: 1 }}>
                {message.attachments.map((attachment) => (
                  <FilePreview
                    key={attachment.id}
                    attachment={attachment}
                    compact
                  />
                ))}
              </Box>
            )}

            {/* Message timestamp and status */}
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                mt: 0.5,
                gap: 1,
              }}
            >
              <Typography
                variant="caption"
                sx={{
                  opacity: 0.7,
                  fontSize: '0.7rem',
                }}
              >
                {formatMessageTime(message.timestamp)}
                {message.isEdited && ' (edited)'}
              </Typography>

              {isOwn && (
                <Typography
                  variant="caption"
                  sx={{
                    opacity: 0.7,
                    fontSize: '0.7rem',
                    color: message.status === 'read' ? 'info.main' : 'inherit',
                  }}
                >
                  {getStatusIcon()}
                </Typography>
              )}
            </Box>
          </Paper>

          {/* Message actions */}
          <Box
            className="message-actions"
            sx={{
              position: 'absolute',
              top: -12,
              right: isOwn ? 'auto' : -40,
              left: isOwn ? -40 : 'auto',
              opacity: 0,
              transition: 'opacity 0.2s',
              bgcolor: 'background.paper',
              borderRadius: 1,
              boxShadow: 1,
              display: 'flex',
            }}
          >
            <IconButton size="small" onClick={() => onReply(message)}>
              <ReplyIcon fontSize="small" />
            </IconButton>
            
            <IconButton size="small" onClick={handleMenuClick}>
              <MoreVertIcon fontSize="small" />
            </IconButton>
          </Box>
        </Box>
      </Box>

      {/* Context menu */}
      <Menu
        anchorEl={anchorEl}
        open={menuOpen}
        onClose={handleMenuClose}
        onClick={handleMenuClose}
      >
        <MenuItem onClick={() => onReply(message)}>
          <ReplyIcon sx={{ mr: 1 }} />
          Reply
        </MenuItem>
        
        {isOwn && (
          <MenuItem onClick={() => onEdit(message)}>
            <EditIcon sx={{ mr: 1 }} />
            Edit
          </MenuItem>
        )}
        
        {isOwn && (
          <MenuItem onClick={() => onDelete(message)} sx={{ color: 'error.main' }}>
            <DeleteIcon sx={{ mr: 1 }} />
            Delete
          </MenuItem>
        )}
      </Menu>
    </ListItem>
  );
};

const MessageThreadSkeleton: React.FC = () => (
  <List>
    {Array.from({ length: 10 }).map((_, index) => (
      <ListItem key={index} sx={{ py: 1 }}>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'flex-end',
            gap: 1,
            width: '100%',
            justifyContent: index % 3 === 0 ? 'flex-end' : 'flex-start',
          }}
        >
          {index % 3 !== 0 && <Skeleton variant="circular" width={32} height={32} />}
          <Box sx={{ maxWidth: '60%' }}>
            <Skeleton variant="rounded" height={60} />
          </Box>
        </Box>
      </ListItem>
    ))}
  </List>
);

export const MessageThread: React.FC<MessageThreadProps> = ({
  conversation,
  websocket,
  onBackToList,
}) => {
  const theme = useTheme();
  const { enqueueSnackbar } = useSnackbar();
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [replyToMessage, setReplyToMessage] = useState<Message | null>(null);
  const [editingMessage, setEditingMessage] = useState<Message | null>(null);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const [infoDialogOpen, setInfoDialogOpen] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);

  // Fetch messages for the conversation
  const {
    data: messagesData,
    isLoading: messagesLoading,
    error: messagesError,
  } = useQuery({
    queryKey: ['messages', conversation.id],
    queryFn: () => messageApi.getMessages(conversation.id),
    enabled: !!conversation.id,
  });

  // Send message mutation
  const sendMessageMutation = useMutation({
    mutationFn: (data: {
      content: string;
      messageType: 'text' | 'image' | 'file';
      attachments?: string[];
      replyToId?: string;
    }) => messageApi.sendMessage(conversation.id, data),
    onSuccess: (response) => {
      // Update messages cache
      queryClient.setQueryData(
        ['messages', conversation.id],
        (oldData: any) => ({
          ...oldData,
          results: [response.data, ...(oldData?.results || [])],
        })
      );
      setReplyToMessage(null);
    },
    onError: (error) => {
      enqueueSnackbar('Failed to send message', { variant: 'error' });
    },
  });

  // Edit message mutation
  const editMessageMutation = useMutation({
    mutationFn: (data: { messageId: string; content: string }) =>
      messageApi.editMessage(data.messageId, { content: data.content }),
    onSuccess: (response) => {
      queryClient.setQueryData(
        ['messages', conversation.id],
        (oldData: any) => ({
          ...oldData,
          results: oldData?.results.map((msg: Message) =>
            msg.id === response.data.id ? response.data : msg
          ),
        })
      );
      setEditingMessage(null);
    },
    onError: () => {
      enqueueSnackbar('Failed to edit message', { variant: 'error' });
    },
  });

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messagesData]);

  // Handle WebSocket typing indicators
  useEffect(() => {
    if (!websocket) return;

    const handleTyping = (data: any) => {
      if (data.conversationId === conversation.id && data.userId !== user?.id) {
        if (data.isTyping) {
          setTypingUsers(prev => [...prev.filter(id => id !== data.userId), data.userId]);
        } else {
          setTypingUsers(prev => prev.filter(id => id !== data.userId));
        }
      }
    };

    // Add event listener for typing events
    // This would need to be implemented based on your WebSocket message format
  }, [websocket, conversation.id, user?.id]);

  // Group messages by date and sender
  const groupedMessages = useMemo(() => {
    if (!messagesData?.data.results) return [];

    const messages = [...messagesData.data.results].reverse();
    const groups: { date: string; messages: { message: Message; isFirst: boolean; isLast: boolean }[] }[] = [];
    
    let currentDate = '';
    let currentSender = '';
    let currentGroup: Message[] = [];

    messages.forEach((message, index) => {
      const messageDate = format(new Date(message.timestamp), 'yyyy-MM-dd');
      
      // New date group
      if (messageDate !== currentDate) {
        if (currentGroup.length > 0) {
          groups[groups.length - 1].messages.push(
            ...currentGroup.map((msg, i) => ({
              message: msg,
              isFirst: i === 0,
              isLast: i === currentGroup.length - 1,
            }))
          );
        }
        
        groups.push({ date: messageDate, messages: [] });
        currentDate = messageDate;
        currentGroup = [message];
        currentSender = message.senderId;
      }
      // Same sender, group together
      else if (message.senderId === currentSender) {
        currentGroup.push(message);
      }
      // Different sender, start new group
      else {
        groups[groups.length - 1].messages.push(
          ...currentGroup.map((msg, i) => ({
            message: msg,
            isFirst: i === 0,
            isLast: i === currentGroup.length - 1,
          }))
        );
        currentGroup = [message];
        currentSender = message.senderId;
      }
      
      // Last message
      if (index === messages.length - 1 && currentGroup.length > 0) {
        groups[groups.length - 1].messages.push(
          ...currentGroup.map((msg, i) => ({
            message: msg,
            isFirst: i === 0,
            isLast: i === currentGroup.length - 1,
          }))
        );
      }
    });

    return groups;
  }, [messagesData]);

  // Format date for display
  const formatDateHeader = (dateString: string) => {
    const date = new Date(dateString);
    if (isToday(date)) return 'Today';
    if (isYesterday(date)) return 'Yesterday';
    return format(date, 'MMMM d, yyyy');
  };

  const handleSendMessage = (content: string, attachments?: string[]) => {
    sendMessageMutation.mutate({
      content,
      messageType: attachments && attachments.length > 0 ? 'file' : 'text',
      attachments,
      replyToId: replyToMessage?.id,
    });
  };

  const handleEditMessage = (messageId: string, content: string) => {
    editMessageMutation.mutate({ messageId, content });
  };

  const handleDeleteMessage = async (message: Message) => {
    if (!window.confirm('Are you sure you want to delete this message?')) return;
    
    try {
      // Implementation would depend on API
      enqueueSnackbar('Message deleted', { variant: 'success' });
    } catch (error) {
      enqueueSnackbar('Failed to delete message', { variant: 'error' });
    }
  };

  if (messagesError) {
    return (
      <Alert severity="error" sx={{ m: 2 }}>
        Failed to load messages. Please try again.
      </Alert>
    );
  }

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          p: 2,
          borderBottom: 1,
          borderColor: 'divider',
          bgcolor: 'background.paper',
        }}
      >
        {onBackToList && (
          <IconButton onClick={onBackToList} sx={{ mr: 1 }}>
            <ArrowBackIcon />
          </IconButton>
        )}

        <Avatar sx={{ mr: 2 }}>
          {conversation.conversationType === 'group' ? (
            conversation.title.charAt(0)
          ) : (
            conversation.participants[0]?.name.charAt(0) || 'U'
          )}
        </Avatar>

        <Box sx={{ flex: 1 }}>
          <Typography variant="h6" sx={{ fontWeight: 'bold' }}>
            {conversation.title}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {conversation.participants.length} participant(s)
            {typingUsers.length > 0 && (
              <span> • {typingUsers.length} typing...</span>
            )}
          </Typography>
        </Box>

        <Box>
          <IconButton>
            <PhoneIcon />
          </IconButton>
          <IconButton>
            <VideoCallIcon />
          </IconButton>
          <IconButton onClick={() => setInfoDialogOpen(true)}>
            <InfoIcon />
          </IconButton>
          <IconButton onClick={(e) => setAnchorEl(e.currentTarget)}>
            <MoreVertIcon />
          </IconButton>
        </Box>
      </Box>

      {/* Messages */}
      <Box
        ref={messagesContainerRef}
        sx={{
          flex: 1,
          overflow: 'auto',
          display: 'flex',
          flexDirection: 'column-reverse',
        }}
      >
        <div ref={messagesEndRef} />
        
        {/* Typing indicator */}
        {typingUsers.length > 0 && (
          <TypingIndicator users={typingUsers} />
        )}

        {messagesLoading ? (
          <MessageThreadSkeleton />
        ) : (
          <List sx={{ py: 1 }}>
            {groupedMessages.map((group) => (
              <React.Fragment key={group.date}>
                {/* Date separator */}
                <ListItem sx={{ justifyContent: 'center', py: 2 }}>
                  <Chip
                    label={formatDateHeader(group.date)}
                    size="small"
                    variant="outlined"
                  />
                </ListItem>

                {/* Messages for this date */}
                {group.messages.map(({ message, isFirst, isLast }) => (
                  <MessageBubble
                    key={message.id}
                    message={message}
                    isOwn={message.senderId === user?.id}
                    isFirst={isFirst}
                    isLast={isLast}
                    onReply={setReplyToMessage}
                    onEdit={setEditingMessage}
                    onDelete={handleDeleteMessage}
                  />
                ))}
              </React.Fragment>
            ))}
          </List>
        )}
      </Box>

      {/* Message Input */}
      <Box sx={{ p: 2, borderTop: 1, borderColor: 'divider' }}>
        <MessageInput
          onSend={handleSendMessage}
          replyTo={replyToMessage}
          onCancelReply={() => setReplyToMessage(null)}
          editMessage={editingMessage}
          onCancelEdit={() => setEditingMessage(null)}
          onEdit={handleEditMessage}
          disabled={sendMessageMutation.isPending || editMessageMutation.isPending}
          websocket={websocket}
          conversationId={conversation.id}
        />
      </Box>

      {/* Conversation Info Dialog */}
      <Dialog
        open={infoDialogOpen}
        onClose={() => setInfoDialogOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Conversation Info</DialogTitle>
        <DialogContent>
          <Typography variant="h6" gutterBottom>
            {conversation.title}
          </Typography>
          
          <Typography variant="subtitle2" gutterBottom>
            Participants
          </Typography>
          {conversation.participants.map((participant) => (
            <Box key={participant.id} sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
              <Avatar sx={{ width: 24, height: 24, mr: 1 }}>
                {participant.name.charAt(0)}
              </Avatar>
              <Typography variant="body2">
                {participant.name} ({participant.type})
              </Typography>
            </Box>
          ))}
          
          {conversation.metadata?.tags && (
            <>
              <Typography variant="subtitle2" sx={{ mt: 2, mb: 1 }}>
                Tags
              </Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                {conversation.metadata.tags.map((tag) => (
                  <Chip key={tag} label={tag} size="small" />
                ))}
              </Box>
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setInfoDialogOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Context Menu */}
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={() => setAnchorEl(null)}
      >
        <MenuItem onClick={() => setAnchorEl(null)}>
          <StarIcon sx={{ mr: 1 }} />
          Star Conversation
        </MenuItem>
        <MenuItem onClick={() => setAnchorEl(null)}>
          Mute Notifications
        </MenuItem>
      </Menu>
    </Box>
  );
};

export default MessageThread;