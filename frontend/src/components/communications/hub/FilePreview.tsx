// 🟢 WORKING: File preview component for message attachments

import React from 'react';
import {
  Box,
  Paper,
  Typography,
  IconButton,
  Avatar,
  Tooltip,
} from '@mui/material';
import {
  Download as DownloadIcon,
  Description as FileIcon,
  Image as ImageIcon,
  PictureAsPdf as PdfIcon,
  VideoFile as VideoIcon,
  AudioFile as AudioIcon,
  OpenInNew as OpenIcon,
} from '@mui/icons-material';

import type { MessageAttachment } from '@/types/communications';

interface FilePreviewProps {
  attachment: MessageAttachment;
  compact?: boolean;
  onDownload?: () => void;
  onOpen?: () => void;
}

export const FilePreview: React.FC<FilePreviewProps> = ({
  attachment,
  compact = false,
  onDownload,
  onOpen,
}) => {
  const getFileIcon = () => {
    const { mimeType } = attachment;
    
    if (mimeType.startsWith('image/')) {
      return <ImageIcon />;
    } else if (mimeType === 'application/pdf') {
      return <PdfIcon />;
    } else if (mimeType.startsWith('video/')) {
      return <VideoIcon />;
    } else if (mimeType.startsWith('audio/')) {
      return <AudioIcon />;
    } else {
      return <FileIcon />;
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const handleDownload = async () => {
    if (onDownload) {
      onDownload();
      return;
    }

    try {
      const response = await fetch(attachment.url);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = attachment.originalName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Download failed:', error);
    }
  };

  const handleOpen = () => {
    if (onOpen) {
      onOpen();
    } else {
      window.open(attachment.url, '_blank');
    }
  };

  if (compact) {
    return (
      <Paper
        sx={{
          display: 'flex',
          alignItems: 'center',
          p: 1,
          mt: 1,
          bgcolor: 'rgba(0, 0, 0, 0.04)',
          cursor: 'pointer',
        }}
        onClick={handleOpen}
      >
        <Avatar sx={{ width: 24, height: 24, mr: 1, bgcolor: 'grey.400' }}>
          {getFileIcon()}
        </Avatar>
        
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="caption" noWrap>
            {attachment.originalName}
          </Typography>
          <Typography variant="caption" color="text.secondary" display="block">
            {formatFileSize(attachment.size)}
          </Typography>
        </Box>
        
        <Tooltip title="Download">
          <IconButton
            size="small"
            onClick={(e) => {
              e.stopPropagation();
              handleDownload();
            }}
          >
            <DownloadIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Paper>
    );
  }

  // Full preview for images
  if (attachment.mimeType.startsWith('image/')) {
    return (
      <Box sx={{ mt: 1, maxWidth: 300 }}>
        <Paper sx={{ overflow: 'hidden', borderRadius: 2 }}>
          <Box
            component="img"
            src={attachment.thumbnailUrl || attachment.url}
            alt={attachment.originalName}
            sx={{
              width: '100%',
              height: 'auto',
              maxHeight: 200,
              objectFit: 'cover',
              cursor: 'pointer',
            }}
            onClick={handleOpen}
          />
          
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              p: 1,
              bgcolor: 'rgba(0, 0, 0, 0.04)',
            }}
          >
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="caption" noWrap>
                {attachment.originalName}
              </Typography>
              <Typography variant="caption" color="text.secondary" display="block">
                {formatFileSize(attachment.size)}
              </Typography>
            </Box>
            
            <Box>
              <Tooltip title="Open">
                <IconButton size="small" onClick={handleOpen}>
                  <OpenIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              
              <Tooltip title="Download">
                <IconButton size="small" onClick={handleDownload}>
                  <DownloadIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Box>
          </Box>
        </Paper>
      </Box>
    );
  }

  // Standard file preview
  return (
    <Paper
      sx={{
        display: 'flex',
        alignItems: 'center',
        p: 2,
        mt: 1,
        maxWidth: 300,
        cursor: 'pointer',
        '&:hover': {
          bgcolor: 'action.hover',
        },
      }}
      onClick={handleOpen}
    >
      <Avatar sx={{ width: 40, height: 40, mr: 2, bgcolor: 'grey.400' }}>
        {getFileIcon()}
      </Avatar>
      
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2" noWrap sx={{ fontWeight: 'medium' }}>
          {attachment.originalName}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {formatFileSize(attachment.size)}
        </Typography>
      </Box>
      
      <Box>
        <Tooltip title="Open">
          <IconButton
            size="small"
            onClick={(e) => {
              e.stopPropagation();
              handleOpen();
            }}
          >
            <OpenIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        
        <Tooltip title="Download">
          <IconButton
            size="small"
            onClick={(e) => {
              e.stopPropagation();
              handleDownload();
            }}
          >
            <DownloadIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>
    </Paper>
  );
};

export default FilePreview;