// 🟢 WORKING: Message input component with file upload and rich text features

import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  Box,
  TextField,
  IconButton,
  Paper,
  Typography,
  Chip,
  Button,
  Menu,
  MenuItem,
  LinearProgress,
  Alert,
  Tooltip,
  Divider,
} from '@mui/material';
import {
  Send as SendIcon,
  AttachFile as AttachFileIcon,
  EmojiEmotions as EmojiIcon,
  Close as CloseIcon,
  Image as ImageIcon,
  Description as FileIcon,
  Mic as MicIcon,
  VideocamOutlined as VideoIcon,
  Description as TemplateIcon,
} from '@mui/icons-material';
import { useDropzone } from 'react-dropzone';
import { useSnackbar } from 'notistack';
import { useQuery } from '@tanstack/react-query';

import { fileUploadApi, messageApi } from '@/services/api/communicationsApi';
import type { Message, MessageTemplate, FileUploadProgress } from '@/types/communications';

interface MessageInputProps {
  onSend: (content: string, attachments?: string[]) => void;
  replyTo?: Message | null;
  onCancelReply?: () => void;
  editMessage?: Message | null;
  onCancelEdit?: () => void;
  onEdit?: (messageId: string, content: string) => void;
  disabled?: boolean;
  websocket?: WebSocket | null;
  conversationId: string;
  placeholder?: string;
}

interface UploadedFile {
  id: string;
  file: File;
  url?: string;
  progress: number;
  status: 'uploading' | 'completed' | 'error';
  error?: string;
}

export const MessageInput: React.FC<MessageInputProps> = ({
  onSend,
  replyTo,
  onCancelReply,
  editMessage,
  onCancelEdit,
  onEdit,
  disabled = false,
  websocket,
  conversationId,
  placeholder = "Type a message...",
}) => {
  const { enqueueSnackbar } = useSnackbar();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textFieldRef = useRef<HTMLInputElement>(null);

  // State
  const [content, setContent] = useState('');
  const [attachments, setAttachments] = useState<UploadedFile[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [typingTimeout, setTypingTimeout] = useState<NodeJS.Timeout | null>(null);
  const [emojiMenuAnchor, setEmojiMenuAnchor] = useState<null | HTMLElement>(null);
  const [templateMenuAnchor, setTemplateMenuAnchor] = useState<null | HTMLElement>(null);
  const [isRecording, setIsRecording] = useState(false);

  // Load message templates
  const { data: templatesData } = useQuery({
    queryKey: ['messageTemplates', 'general'],
    queryFn: () => messageApi.getMessageTemplates({ category: 'general', isActive: true }),
  });

  // Initialize content for editing
  useEffect(() => {
    if (editMessage) {
      setContent(editMessage.content);
      textFieldRef.current?.focus();
    } else {
      setContent('');
    }
  }, [editMessage]);

  // File upload with drag and drop
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: useCallback((acceptedFiles: File[]) => {
      acceptedFiles.forEach(uploadFile);
    }, []),
    multiple: true,
    maxSize: 50 * 1024 * 1024, // 50MB
    accept: {
      'image/*': ['.png', '.gif', '.jpeg', '.jpg', '.webp'],
      'application/pdf': ['.pdf'],
      'application/msword': ['.doc'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
      'text/*': ['.txt', '.csv'],
    },
  });

  // Upload file function
  const uploadFile = async (file: File) => {
    const uploadId = Date.now().toString();
    const uploadedFile: UploadedFile = {
      id: uploadId,
      file,
      progress: 0,
      status: 'uploading',
    };

    setAttachments(prev => [...prev, uploadedFile]);

    try {
      const response = await fileUploadApi.uploadMessageFile(file, (progress) => {
        setAttachments(prev =>
          prev.map(f =>
            f.id === uploadId ? { ...f, progress } : f
          )
        );
      });

      setAttachments(prev =>
        prev.map(f =>
          f.id === uploadId
            ? { ...f, status: 'completed', url: response.data.url, progress: 100 }
            : f
        )
      );
    } catch (error) {
      setAttachments(prev =>
        prev.map(f =>
          f.id === uploadId
            ? { ...f, status: 'error', error: 'Upload failed' }
            : f
        )
      );
      enqueueSnackbar('Failed to upload file', { variant: 'error' });
    }
  };

  // Handle typing indicators
  const handleTyping = useCallback(() => {
    if (!websocket || disabled) return;

    if (!isTyping) {
      setIsTyping(true);
      // Send typing start event
      websocket.send(JSON.stringify({
        type: 'typing',
        data: {
          conversationId,
          isTyping: true,
        },
      }));
    }

    // Clear existing timeout
    if (typingTimeout) {
      clearTimeout(typingTimeout);
    }

    // Set new timeout to stop typing
    const timeout = setTimeout(() => {
      setIsTyping(false);
      websocket.send(JSON.stringify({
        type: 'typing',
        data: {
          conversationId,
          isTyping: false,
        },
      }));
    }, 2000);

    setTypingTimeout(timeout);
  }, [websocket, conversationId, isTyping, typingTimeout, disabled]);

  // Handle content change
  const handleContentChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setContent(event.target.value);
    handleTyping();
  };

  // Handle send message
  const handleSend = () => {
    const trimmedContent = content.trim();
    const completedAttachments = attachments
      .filter(a => a.status === 'completed')
      .map(a => a.url!)
      .filter(Boolean);

    if (!trimmedContent && completedAttachments.length === 0) {
      return;
    }

    if (editMessage && onEdit) {
      onEdit(editMessage.id, trimmedContent);
    } else {
      onSend(trimmedContent, completedAttachments.length > 0 ? completedAttachments : undefined);
    }

    // Reset form
    setContent('');
    setAttachments([]);
    
    // Stop typing indicator
    if (isTyping && websocket) {
      websocket.send(JSON.stringify({
        type: 'typing',
        data: {
          conversationId,
          isTyping: false,
        },
      }));
      setIsTyping(false);
    }
  };

  // Handle key press
  const handleKeyPress = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter') {
      if (event.shiftKey) {
        // Allow new line with Shift+Enter
        return;
      }
      event.preventDefault();
      handleSend();
    }
  };

  // Remove attachment
  const removeAttachment = (id: string) => {
    setAttachments(prev => prev.filter(a => a.id !== id));
  };

  // Insert emoji
  const insertEmoji = (emoji: string) => {
    const input = textFieldRef.current;
    if (input) {
      const start = input.selectionStart || 0;
      const end = input.selectionEnd || 0;
      const newContent = content.slice(0, start) + emoji + content.slice(end);
      setContent(newContent);
      
      // Set cursor position after emoji
      setTimeout(() => {
        input.setSelectionRange(start + emoji.length, start + emoji.length);
        input.focus();
      }, 0);
    }
    setEmojiMenuAnchor(null);
  };

  // Insert template
  const insertTemplate = (template: MessageTemplate) => {
    setContent(prev => prev + (prev ? '\n\n' : '') + template.content);
    setTemplateMenuAnchor(null);
    textFieldRef.current?.focus();
  };

  // Common emojis
  const commonEmojis = ['😀', '😊', '😂', '❤️', '👍', '👎', '🎉', '🔥', '💯', '🚀'];

  const canSend = (content.trim() || attachments.some(a => a.status === 'completed')) && !disabled;

  return (
    <Box>
      {/* Reply/Edit Header */}
      {(replyTo || editMessage) && (
        <Paper
          sx={{
            p: 2,
            mb: 1,
            bgcolor: 'grey.50',
            borderLeft: 3,
            borderColor: editMessage ? 'warning.main' : 'primary.main',
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box>
              <Typography variant="caption" color="text.secondary">
                {editMessage ? 'Editing message' : `Replying to ${replyTo?.senderName}`}
              </Typography>
              <Typography variant="body2" sx={{ mt: 0.5 }}>
                {editMessage?.content || replyTo?.content}
              </Typography>
            </Box>
            <IconButton
              size="small"
              onClick={editMessage ? onCancelEdit : onCancelReply}
            >
              <CloseIcon />
            </IconButton>
          </Box>
        </Paper>
      )}

      {/* Attachments Preview */}
      {attachments.length > 0 && (
        <Paper sx={{ p: 1, mb: 1, bgcolor: 'grey.50' }}>
          <Typography variant="caption" color="text.secondary" sx={{ mb: 1, display: 'block' }}>
            Attachments
          </Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            {attachments.map((attachment) => (
              <Chip
                key={attachment.id}
                icon={
                  attachment.file.type.startsWith('image/') ? <ImageIcon /> : <FileIcon />
                }
                label={attachment.file.name}
                onDelete={() => removeAttachment(attachment.id)}
                color={
                  attachment.status === 'completed' ? 'success' :
                  attachment.status === 'error' ? 'error' : 'default'
                }
                sx={{ maxWidth: 200 }}
              />
            ))}
          </Box>
          
          {/* Upload Progress */}
          {attachments.some(a => a.status === 'uploading') && (
            <Box sx={{ mt: 1 }}>
              {attachments
                .filter(a => a.status === 'uploading')
                .map(attachment => (
                  <Box key={attachment.id} sx={{ mb: 1 }}>
                    <Typography variant="caption" color="text.secondary">
                      Uploading {attachment.file.name}...
                    </Typography>
                    <LinearProgress
                      variant="determinate"
                      value={attachment.progress}
                      sx={{ mt: 0.5 }}
                    />
                  </Box>
                ))}
            </Box>
          )}

          {/* Upload Errors */}
          {attachments.some(a => a.status === 'error') && (
            <Alert severity="error" sx={{ mt: 1 }}>
              Some files failed to upload. Please try again.
            </Alert>
          )}
        </Paper>
      )}

      {/* Main Input Area */}
      <Box
        {...getRootProps()}
        sx={{
          position: 'relative',
          border: isDragActive ? 2 : 1,
          borderColor: isDragActive ? 'primary.main' : 'divider',
          borderRadius: 2,
          bgcolor: isDragActive ? 'primary.50' : 'background.paper',
          transition: 'all 0.2s',
        }}
      >
        <input {...getInputProps()} />
        
        {isDragActive && (
          <Box
            sx={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              bgcolor: 'rgba(25, 118, 210, 0.1)',
              border: '2px dashed',
              borderColor: 'primary.main',
              borderRadius: 2,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 1,
            }}
          >
            <Typography variant="h6" color="primary">
              Drop files here to attach
            </Typography>
          </Box>
        )}

        <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 1, p: 1 }}>
          {/* Action Buttons - Left */}
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <Tooltip title="Attach file">
              <IconButton
                size="small"
                onClick={() => fileInputRef.current?.click()}
                disabled={disabled}
              >
                <AttachFileIcon />
              </IconButton>
            </Tooltip>

            <Tooltip title="Insert emoji">
              <IconButton
                size="small"
                onClick={(e) => setEmojiMenuAnchor(e.currentTarget)}
                disabled={disabled}
              >
                <EmojiIcon />
              </IconButton>
            </Tooltip>

            <Tooltip title="Use template">
              <IconButton
                size="small"
                onClick={(e) => setTemplateMenuAnchor(e.currentTarget)}
                disabled={disabled}
              >
                <TemplateIcon />
              </IconButton>
            </Tooltip>

            <Divider orientation="vertical" sx={{ height: 24, mx: 0.5 }} />
          </Box>

          {/* Text Input */}
          <TextField
            ref={textFieldRef}
            fullWidth
            multiline
            maxRows={4}
            variant="outlined"
            placeholder={placeholder}
            value={content}
            onChange={handleContentChange}
            onKeyDown={handleKeyPress}
            disabled={disabled}
            sx={{
              '& .MuiOutlinedInput-root': {
                '& fieldset': {
                  border: 'none',
                },
              },
            }}
          />

          {/* Send Button */}
          <Tooltip title={editMessage ? "Save changes" : "Send message"}>
            <span>
              <IconButton
                color="primary"
                onClick={handleSend}
                disabled={!canSend}
                sx={{
                  bgcolor: canSend ? 'primary.main' : 'grey.300',
                  color: canSend ? 'white' : 'grey.500',
                  '&:hover': {
                    bgcolor: canSend ? 'primary.dark' : 'grey.300',
                  },
                }}
              >
                <SendIcon />
              </IconButton>
            </span>
          </Tooltip>
        </Box>

        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*,.pdf,.doc,.docx,.txt,.csv"
          style={{ display: 'none' }}
          onChange={(e) => {
            const files = Array.from(e.target.files || []);
            files.forEach(uploadFile);
            e.target.value = '';
          }}
        />
      </Box>

      {/* Emoji Menu */}
      <Menu
        anchorEl={emojiMenuAnchor}
        open={Boolean(emojiMenuAnchor)}
        onClose={() => setEmojiMenuAnchor(null)}
      >
        <Box sx={{ p: 1, display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 0.5 }}>
          {commonEmojis.map((emoji) => (
            <Button
              key={emoji}
              size="small"
              sx={{ minWidth: 'auto', p: 0.5 }}
              onClick={() => insertEmoji(emoji)}
            >
              {emoji}
            </Button>
          ))}
        </Box>
      </Menu>

      {/* Template Menu */}
      <Menu
        anchorEl={templateMenuAnchor}
        open={Boolean(templateMenuAnchor)}
        onClose={() => setTemplateMenuAnchor(null)}
        sx={{ maxHeight: 300 }}
      >
        {templatesData?.data?.length ? (
          templatesData.data.map((template) => (
            <MenuItem
              key={template.id}
              onClick={() => insertTemplate(template)}
              sx={{ maxWidth: 300 }}
            >
              <Box>
                <Typography variant="subtitle2" noWrap>
                  {template.name}
                </Typography>
                <Typography variant="caption" color="text.secondary" noWrap>
                  {template.content.slice(0, 50)}...
                </Typography>
              </Box>
            </MenuItem>
          ))
        ) : (
          <MenuItem disabled>
            <Typography variant="body2" color="text.secondary">
              No templates available
            </Typography>
          </MenuItem>
        )}
      </Menu>
    </Box>
  );
};

export default MessageInput;