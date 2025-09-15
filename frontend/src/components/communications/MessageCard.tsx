// 🟢 WORKING: MessageCard component for displaying individual messages
import React, { useState } from 'react';
import {
  Card,
  CardContent,
  Avatar,
  Typography,
  Box,
  IconButton,
  Menu,
  MenuItem,
  Chip,
  Link,
  Tooltip,
  Paper,
  Collapse,
} from '@mui/material';
import {
  MoreVert as MoreVertIcon,
  Reply as ReplyIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Done as DoneIcon,
  DoneAll as DoneAllIcon,
  Schedule as ScheduleIcon,
  Error as ErrorIcon,
  Attachment as AttachmentIcon,
} from '@mui/icons-material';
import { formatDistanceToNow } from 'date-fns';
import { Message, MessageAttachment } from '../../types/communications';

interface MessageCardProps {
  message: Message;
  isOwnMessage?: boolean;
  showSenderInfo?: boolean;
  onReply?: (message: Message) => void;
  onEdit?: (message: Message) => void;
  onDelete?: (messageId: string) => void;
  onMarkRead?: (messageId: string) => void;
  compact?: boolean;
}

const MessageCard: React.FC<MessageCardProps> = ({
  message,
  isOwnMessage = false,
  showSenderInfo = true,
  onReply,
  onEdit,
  onDelete,
  onMarkRead,
  compact = false,
}) => {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [showAttachments, setShowAttachments] = useState(false);

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'sent':
        return <DoneIcon fontSize="small" sx={{ color: 'grey.500' }} />;
      case 'delivered':
        return <DoneIcon fontSize="small" sx={{ color: 'primary.main' }} />;
      case 'read':
        return <DoneAllIcon fontSize="small" sx={{ color: 'primary.main' }} />;
      case 'failed':
        return <ErrorIcon fontSize="small" sx={{ color: 'error.main' }} />;
      default:
        return <ScheduleIcon fontSize="small" sx={{ color: 'grey.400' }} />;
    }
  };

  const getMessageTypeColor = (type: string) => {
    switch (type) {
      case 'system':
        return 'info';
      case 'notification':
        return 'warning';
      default:
        return 'default';
    }
  };

  const renderAttachment = (attachment: MessageAttachment) => {
    const isImage = attachment.mimeType.startsWith('image/');
    
    return (
      <Box
        key={attachment.id}
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          p: 1,
          backgroundColor: 'grey.50',
          borderRadius: 1,
          mb: 1,
        }}
      >
        <AttachmentIcon fontSize="small" />
        {isImage && attachment.thumbnailUrl ? (
          <Avatar
            src={attachment.thumbnailUrl}
            sx={{ width: 32, height: 32 }}
            variant="square"
          />
        ) : null}
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <Link
            href={attachment.url}
            target="_blank"
            rel="noopener noreferrer"
            sx={{ textDecoration: 'none' }}
          >
            <Typography variant="body2" noWrap>
              {attachment.originalName}
            </Typography>
          </Link>
          <Typography variant="caption" color="text.secondary">
            {(attachment.size / 1024).toFixed(1)} KB
          </Typography>
        </Box>
      </Box>
    );
  };

  return (
    <Card
      elevation={0}
      sx={{
        mb: 1,
        backgroundColor: isOwnMessage ? 'primary.50' : 'background.paper',
        border: '1px solid',
        borderColor: 'divider',
        ...(compact && { mb: 0.5 }),
      }}
    >
      <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
        {/* Header */}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            mb: showSenderInfo ? 1 : 0.5,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            {showSenderInfo && (
              <>
                <Avatar sx={{ width: 32, height: 32 }}>
                  {message.senderName.charAt(0)}
                </Avatar>
                <Box>
                  <Typography variant="subtitle2" fontWeight="medium">
                    {message.senderName}
                  </Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <Typography variant="caption" color="text.secondary">
                      {formatDistanceToNow(new Date(message.timestamp), { addSuffix: true })}
                    </Typography>
                    {message.isEdited && (
                      <Chip
                        label="edited"
                        size="small"
                        variant="outlined"
                        sx={{ height: 16, fontSize: '0.6875rem' }}
                      />
                    )}
                  </Box>
                </Box>
              </>
            )}
            {message.messageType !== 'text' && (
              <Chip
                label={message.messageType}
                size="small"
                color={getMessageTypeColor(message.messageType) as any}
                variant="outlined"
              />
            )}
            {message.metadata?.urgent && (
              <Chip
                label="Urgent"
                size="small"
                color="error"
                variant="filled"
              />
            )}
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Tooltip title={`Message ${message.status}`}>
              {getStatusIcon(message.status)}
            </Tooltip>
            <IconButton
              size="small"
              onClick={handleMenuOpen}
              sx={{ opacity: 0.7, '&:hover': { opacity: 1 } }}
            >
              <MoreVertIcon fontSize="small" />
            </IconButton>
          </Box>
        </Box>

        {/* Content */}
        <Typography
          variant="body2"
          sx={{
            mb: 1,
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
          }}
        >
          {message.content}
        </Typography>

        {/* Attachments */}
        {message.attachments && message.attachments.length > 0 && (
          <>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                mb: 1,
                cursor: 'pointer',
              }}
              onClick={() => setShowAttachments(!showAttachments)}
            >
              <AttachmentIcon fontSize="small" color="primary" />
              <Typography variant="caption" color="primary">
                {message.attachments.length} attachment{message.attachments.length > 1 ? 's' : ''}
              </Typography>
            </Box>
            <Collapse in={showAttachments}>
              <Box sx={{ mb: 1 }}>
                {message.attachments.map(renderAttachment)}
              </Box>
            </Collapse>
          </>
        )}

        {/* Reply Reference */}
        {message.replyToId && (
          <Paper
            variant="outlined"
            sx={{
              p: 1,
              mb: 1,
              backgroundColor: 'grey.50',
              borderLeft: 3,
              borderLeftColor: 'primary.main',
            }}
          >
            <Typography variant="caption" color="text.secondary">
              Replying to previous message
            </Typography>
          </Paper>
        )}

        {/* Metadata */}
        {message.metadata && Object.keys(message.metadata).length > 0 && (
          <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
            {message.metadata.propertyId && (
              <Chip
                label="Property"
                size="small"
                variant="outlined"
                sx={{ height: 20, fontSize: '0.625rem' }}
              />
            )}
            {message.metadata.unitId && (
              <Chip
                label="Unit"
                size="small"
                variant="outlined"
                sx={{ height: 20, fontSize: '0.625rem' }}
              />
            )}
            {message.metadata.maintenanceRequestId && (
              <Chip
                label="Maintenance"
                size="small"
                variant="outlined"
                sx={{ height: 20, fontSize: '0.625rem' }}
              />
            )}
            {message.metadata.tags?.map((tag) => (
              <Chip
                key={tag}
                label={tag}
                size="small"
                variant="outlined"
                sx={{ height: 20, fontSize: '0.625rem' }}
              />
            ))}
          </Box>
        )}

        {/* Actions Menu */}
        <Menu
          anchorEl={anchorEl}
          open={Boolean(anchorEl)}
          onClose={handleMenuClose}
          transformOrigin={{ horizontal: 'right', vertical: 'top' }}
          anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
        >
          {onReply && (
            <MenuItem
              onClick={() => {
                onReply(message);
                handleMenuClose();
              }}
            >
              <ReplyIcon fontSize="small" sx={{ mr: 1 }} />
              Reply
            </MenuItem>
          )}
          {onEdit && isOwnMessage && !message.isEdited && (
            <MenuItem
              onClick={() => {
                onEdit(message);
                handleMenuClose();
              }}
            >
              <EditIcon fontSize="small" sx={{ mr: 1 }} />
              Edit
            </MenuItem>
          )}
          {onMarkRead && message.status !== 'read' && (
            <MenuItem
              onClick={() => {
                onMarkRead(message.id);
                handleMenuClose();
              }}
            >
              <DoneAllIcon fontSize="small" sx={{ mr: 1 }} />
              Mark as Read
            </MenuItem>
          )}
          {onDelete && isOwnMessage && (
            <MenuItem
              onClick={() => {
                onDelete(message.id);
                handleMenuClose();
              }}
              sx={{ color: 'error.main' }}
            >
              <DeleteIcon fontSize="small" sx={{ mr: 1 }} />
              Delete
            </MenuItem>
          )}
        </Menu>
      </CardContent>
    </Card>
  );
};

export default MessageCard;