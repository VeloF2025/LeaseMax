// 🟢 WORKING: ConversationThread component for displaying conversation with messages
import React, { useState, useEffect, useRef } from 'react';
import {
  Box,
  Paper,
  Typography,
  Divider,
  CircularProgress,
  Alert,
  Fade,
  Badge,
} from '@mui/material';
import { Message, Conversation } from '../../types/communications';
import MessageCard from './MessageCard';
import { messageService } from '../../services/message.service';

interface ConversationThreadProps {
  conversation: Conversation;
  currentUserId: string;
  onReply?: (message: Message) => void;
  onEdit?: (message: Message) => void;
  onDelete?: (messageId: string) => void;
  autoMarkRead?: boolean;
  showTypingIndicator?: boolean;
  typingUsers?: string[];
}

const ConversationThread: React.FC<ConversationThreadProps> = ({
  conversation,
  currentUserId,
  onReply,
  onEdit,
  onDelete,
  autoMarkRead = true,
  showTypingIndicator = true,
  typingUsers = [],
}) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(1);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const threadContainerRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const loadMessages = async (pageNum: number = 1, append: boolean = false) => {
    try {
      setLoading(true);
      setError(null);

      const response = await messageService.getMessages({
        conversation_id: conversation.id,
        page: pageNum,
        page_size: 50,
      });

      const newMessages = response.results;
      
      if (append) {
        setMessages(prev => [...newMessages, ...prev]);
      } else {
        setMessages(newMessages);
        setTimeout(scrollToBottom, 100);
      }

      setHasMore(response.next !== null);

    } catch (err: any) {
      setError(err.message || 'Failed to load messages');
    } finally {
      setLoading(false);
    }
  };

  const handleScroll = () => {
    const container = threadContainerRef.current;
    if (!container || loading || !hasMore) return;

    if (container.scrollTop === 0) {
      const currentScrollHeight = container.scrollHeight;
      setPage(prev => {
        const nextPage = prev + 1;
        loadMessages(nextPage, true).then(() => {
          // Maintain scroll position after loading more messages
          setTimeout(() => {
            if (container) {
              const newScrollHeight = container.scrollHeight;
              container.scrollTop = newScrollHeight - currentScrollHeight;
            }
          }, 100);
        });
        return nextPage;
      });
    }
  };

  const handleMarkMessageRead = async (messageId: string) => {
    try {
      await messageService.markMessageRead(messageId);
      
      setMessages(prev =>
        prev.map(msg =>
          msg.id === messageId ? { ...msg, status: 'read' } : msg
        )
      );

      if (autoMarkRead) {
        await messageService.markConversationRead(conversation.id);
      }
    } catch (err: any) {
      console.error('Failed to mark message as read:', err);
    }
  };

  const handleDeleteMessage = async (messageId: string) => {
    if (!onDelete) return;

    try {
      await messageService.deleteMessage(messageId);
      setMessages(prev => prev.filter(msg => msg.id !== messageId));
      onDelete(messageId);
    } catch (err: any) {
      setError(err.message || 'Failed to delete message');
    }
  };

  const addNewMessage = (newMessage: Message) => {
    setMessages(prev => [...prev, newMessage]);
    setTimeout(scrollToBottom, 100);
  };

  const updateMessage = (messageId: string, updates: Partial<Message>) => {
    setMessages(prev =>
      prev.map(msg =>
        msg.id === messageId ? { ...msg, ...updates } : msg
      )
    );
  };

  useEffect(() => {
    if (conversation.id) {
      setMessages([]);
      setPage(1);
      loadMessages();
    }
  }, [conversation.id]);

  useEffect(() => {
    const container = threadContainerRef.current;
    if (container) {
      container.addEventListener('scroll', handleScroll);
      return () => container.removeEventListener('scroll', handleScroll);
    }
  }, [loading, hasMore]);

  const renderTypingIndicator = () => {
    if (!showTypingIndicator || typingUsers.length === 0) return null;

    const typingText = typingUsers.length === 1
      ? `${typingUsers[0]} is typing...`
      : `${typingUsers.length} people are typing...`;

    return (
      <Fade in>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            p: 2,
            color: 'text.secondary',
          }}
        >
          <CircularProgress size={12} />
          <Typography variant="caption">{typingText}</Typography>
        </Box>
      </Fade>
    );
  };

  const renderMessage = (message: Message, index: number) => {
    const isOwnMessage = message.senderId === currentUserId;
    const showSenderInfo = index === 0 || 
      messages[index - 1]?.senderId !== message.senderId ||
      (new Date(message.timestamp).getTime() - new Date(messages[index - 1]?.timestamp || 0).getTime()) > 300000; // 5 minutes

    return (
      <Box
        key={message.id}
        sx={{
          mb: showSenderInfo ? 2 : 0.5,
          ml: isOwnMessage ? 4 : 0,
          mr: isOwnMessage ? 0 : 4,
        }}
      >
        <MessageCard
          message={message}
          isOwnMessage={isOwnMessage}
          showSenderInfo={showSenderInfo}
          onReply={onReply}
          onEdit={onEdit}
          onDelete={handleDeleteMessage}
          onMarkRead={handleMarkMessageRead}
          compact={!showSenderInfo}
        />
      </Box>
    );
  };

  return (
    <Paper
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      {/* Conversation Header */}
      <Box
        sx={{
          p: 2,
          borderBottom: 1,
          borderColor: 'divider',
          backgroundColor: 'background.default',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box>
            <Typography variant="h6" fontWeight="medium">
              {conversation.title || 'Conversation'}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {conversation.participants.length} participant{conversation.participants.length > 1 ? 's' : ''}
              {conversation.unreadCount > 0 && (
                <Badge
                  badgeContent={conversation.unreadCount}
                  color="error"
                  sx={{ ml: 2 }}
                >
                  <span>unread</span>
                </Badge>
              )}
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', gap: 1 }}>
            {conversation.isPinned && (
              <Typography variant="caption" color="primary">
                📌 Pinned
              </Typography>
            )}
            {conversation.metadata?.priority && (
              <Typography
                variant="caption"
                color={
                  conversation.metadata.priority === 'urgent' ? 'error' :
                  conversation.metadata.priority === 'high' ? 'warning' :
                  'info'
                }
              >
                {conversation.metadata.priority.toUpperCase()}
              </Typography>
            )}
          </Box>
        </Box>
      </Box>

      {/* Messages Container */}
      <Box
        ref={threadContainerRef}
        sx={{
          flexGrow: 1,
          overflow: 'auto',
          p: 2,
          backgroundColor: 'background.paper',
        }}
      >
        {error && (
          <Alert
            severity="error"
            sx={{ mb: 2 }}
            onClose={() => setError(null)}
          >
            {error}
          </Alert>
        )}

        {loading && messages.length === 0 && (
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              py: 4,
            }}
          >
            <CircularProgress />
          </Box>
        )}

        {hasMore && messages.length > 0 && (
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'center',
              py: 2,
            }}
          >
            {loading ? (
              <CircularProgress size={20} />
            ) : (
              <Typography
                variant="caption"
                color="primary"
                sx={{ cursor: 'pointer' }}
                onClick={() => loadMessages(page + 1, true)}
              >
                Load more messages
              </Typography>
            )}
          </Box>
        )}

        {messages.length === 0 && !loading && (
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              py: 8,
              color: 'text.secondary',
            }}
          >
            <Typography variant="h6" gutterBottom>
              No messages yet
            </Typography>
            <Typography variant="body2">
              Start a conversation by sending the first message.
            </Typography>
          </Box>
        )}

        {messages.map(renderMessage)}

        {renderTypingIndicator()}

        <div ref={messagesEndRef} />
      </Box>
    </Paper>
  );
};

export default ConversationThread;