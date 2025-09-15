/**
 * PropertyGallery Component
 * Image gallery with lightbox functionality for property images
 */

import React, { useState, useCallback } from 'react';
import {
  Box,
  ImageList,
  ImageListItem,
  Dialog,
  DialogContent,
  DialogActions,
  IconButton,
  Typography,
  Chip,
  Stack,
  Zoom,
  Paper,
  Skeleton,
} from '@mui/material';
import {
  Close as CloseIcon,
  NavigateNext as NextIcon,
  NavigateBefore as PrevIcon,
  Download as DownloadIcon,
  Share as ShareIcon,
  Fullscreen as FullscreenIcon,
  PhotoLibrary as GalleryIcon,
  Star as StarIcon,
  StarBorder as StarBorderIcon,
} from '@mui/icons-material';
import { PropertyImage } from '../../types/models';
import { useTheme } from '@mui/material/styles';
import { alpha } from '@mui/material/styles';

// 🟢 WORKING: Property gallery component props
interface PropertyGalleryProps {
  images: PropertyImage[];
  loading?: boolean;
  columns?: number;
  maxHeight?: number;
  showCaptions?: boolean;
  showPrimaryBadge?: boolean;
  onImageClick?: (image: PropertyImage, index: number) => void;
  onDownload?: (image: PropertyImage) => void;
  onShare?: (image: PropertyImage) => void;
  onSetPrimary?: (image: PropertyImage) => void;
  className?: string;
}

// 🟢 WORKING: Lightbox component props
interface LightboxProps {
  open: boolean;
  images: PropertyImage[];
  currentIndex: number;
  onClose: () => void;
  onNext: () => void;
  onPrev: () => void;
  onDownload?: (image: PropertyImage) => void;
  onShare?: (image: PropertyImage) => void;
}

// 🟢 WORKING: Lightbox component for full-screen image viewing
const Lightbox: React.FC<LightboxProps> = ({
  open,
  images,
  currentIndex,
  onClose,
  onNext,
  onPrev,
  onDownload,
  onShare,
}) => {
  const theme = useTheme();
  const currentImage = images[currentIndex];
  
  const handleKeyPress = useCallback((event: KeyboardEvent) => {
    if (!open) return;
    
    switch (event.key) {
      case 'ArrowLeft':
        onPrev();
        break;
      case 'ArrowRight':
        onNext();
        break;
      case 'Escape':
        onClose();
        break;
    }
  }, [open, onPrev, onNext, onClose]);
  
  React.useEffect(() => {
    document.addEventListener('keydown', handleKeyPress);
    return () => document.removeEventListener('keydown', handleKeyPress);
  }, [handleKeyPress]);
  
  if (!currentImage) return null;
  
  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth={false}
      fullWidth
      sx={{
        '& .MuiDialog-paper': {
          backgroundColor: alpha(theme.palette.background.paper, 0.95),
          backdropFilter: 'blur(10px)',
          maxHeight: '95vh',
          maxWidth: '95vw',
        },
      }}
      TransitionComponent={Zoom}
    >
      <DialogActions
        sx={{
          position: 'absolute',
          top: 0,
          right: 0,
          zIndex: 1,
          background: alpha(theme.palette.background.paper, 0.8),
          borderRadius: '0 0 0 12px',
        }}
      >
        <Stack direction="row" spacing={1}>
          {onDownload && (
            <IconButton
              onClick={() => onDownload(currentImage)}
              color="inherit"
              size="small"
            >
              <DownloadIcon />
            </IconButton>
          )}
          {onShare && (
            <IconButton
              onClick={() => onShare(currentImage)}
              color="inherit"
              size="small"
            >
              <ShareIcon />
            </IconButton>
          )}
          <IconButton onClick={onClose} color="inherit" size="small">
            <CloseIcon />
          </IconButton>
        </Stack>
      </DialogActions>
      
      <DialogContent
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          p: 0,
          position: 'relative',
        }}
      >
        {/* Navigation Buttons */}
        {images.length > 1 && (
          <>
            <IconButton
              onClick={onPrev}
              sx={{
                position: 'absolute',
                left: 16,
                top: '50%',
                transform: 'translateY(-50%)',
                zIndex: 1,
                backgroundColor: alpha(theme.palette.background.paper, 0.8),
                '&:hover': {
                  backgroundColor: alpha(theme.palette.background.paper, 0.9),
                },
              }}
              disabled={currentIndex === 0}
            >
              <PrevIcon />
            </IconButton>
            <IconButton
              onClick={onNext}
              sx={{
                position: 'absolute',
                right: 16,
                top: '50%',
                transform: 'translateY(-50%)',
                zIndex: 1,
                backgroundColor: alpha(theme.palette.background.paper, 0.8),
                '&:hover': {
                  backgroundColor: alpha(theme.palette.background.paper, 0.9),
                },
              }}
              disabled={currentIndex === images.length - 1}
            >
              <NextIcon />
            </IconButton>
          </>
        )}
        
        {/* Main Image */}
        <Box
          component="img"
          src={currentImage.url}
          alt={currentImage.caption || 'Property image'}
          sx={{
            maxWidth: '100%',
            maxHeight: '80vh',
            objectFit: 'contain',
          }}
        />
        
        {/* Image Info */}
        <Box sx={{ p: 2, textAlign: 'center' }}>
          <Stack direction="row" spacing={1} alignItems="center" justifyContent="center">
            <Typography variant="body2" color="text.secondary">
              {currentIndex + 1} of {images.length}
            </Typography>
            {currentImage.isPrimary && (
              <Chip
                icon={<StarIcon />}
                label="Primary"
                size="small"
                color="primary"
                variant="outlined"
              />
            )}
          </Stack>
          {currentImage.caption && (
            <Typography variant="body1" sx={{ mt: 1 }}>
              {currentImage.caption}
            </Typography>
          )}
        </Box>
      </DialogContent>
    </Dialog>
  );
};

// 🟢 WORKING: Main property gallery component
export const PropertyGallery: React.FC<PropertyGalleryProps> = ({
  images,
  loading = false,
  columns = 4,
  maxHeight = 400,
  showCaptions = true,
  showPrimaryBadge = true,
  onImageClick,
  onDownload,
  onShare,
  onSetPrimary,
  className,
}) => {
  const theme = useTheme();
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  
  const handleImageClick = useCallback((image: PropertyImage, index: number) => {
    if (onImageClick) {
      onImageClick(image, index);
    } else {
      setCurrentImageIndex(index);
      setLightboxOpen(true);
    }
  }, [onImageClick]);
  
  const handleLightboxNext = useCallback(() => {
    setCurrentImageIndex(prev => Math.min(prev + 1, images.length - 1));
  }, [images.length]);
  
  const handleLightboxPrev = useCallback(() => {
    setCurrentImageIndex(prev => Math.max(prev - 1, 0));
  }, []);
  
  const handleLightboxClose = useCallback(() => {
    setLightboxOpen(false);
  }, []);
  
  // 🟢 WORKING: Loading state
  if (loading) {
    return (
      <Box className={className}>
        <ImageList variant="masonry" cols={columns} gap={8}>
          {Array.from({ length: 8 }).map((_, index) => (
            <ImageListItem key={index}>
              <Skeleton
                variant="rectangular"
                height={Math.floor(Math.random() * 200) + 150}
                sx={{ borderRadius: 1 }}
              />
            </ImageListItem>
          ))}
        </ImageList>
      </Box>
    );
  }
  
  // 🟢 WORKING: Empty state
  if (!images || images.length === 0) {
    return (
      <Box
        className={className}
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: 200,
          border: 2,
          borderColor: 'divider',
          borderStyle: 'dashed',
          borderRadius: 2,
          color: 'text.secondary',
        }}
      >
        <GalleryIcon sx={{ fontSize: 48, mb: 2 }} />
        <Typography variant="h6">No Images Available</Typography>
        <Typography variant="body2">Upload images to display them here</Typography>
      </Box>
    );
  }
  
  // 🟢 WORKING: Sort images to show primary first
  const sortedImages = [...images].sort((a, b) => {
    if (a.isPrimary && !b.isPrimary) return -1;
    if (!a.isPrimary && b.isPrimary) return 1;
    return a.order - b.order;
  });
  
  return (
    <Box className={className}>
      <ImageList
        variant="masonry"
        cols={columns}
        gap={8}
        sx={{ maxHeight }}
      >
        {sortedImages.map((image, index) => (
          <ImageListItem
            key={image.id}
            sx={{
              cursor: 'pointer',
              position: 'relative',
              '&:hover': {
                '& .image-overlay': {
                  opacity: 1,
                },
                '& img': {
                  transform: 'scale(1.02)',
                },
              },
            }}
            onClick={() => handleImageClick(image, index)}
          >
            <img
              src={image.thumbnailUrl || image.url}
              alt={image.caption || 'Property image'}
              loading="lazy"
              style={{
                borderRadius: theme.shape.borderRadius,
                transition: 'transform 0.2s ease-in-out',
                display: 'block',
                width: '100%',
                height: 'auto',
              }}
            />
            
            {/* Image Overlay */}
            <Box
              className="image-overlay"
              sx={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                background: alpha(theme.palette.common.black, 0.3),
                opacity: 0,
                transition: 'opacity 0.2s ease-in-out',
                borderRadius: theme.shape.borderRadius,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <FullscreenIcon sx={{ color: 'white', fontSize: 32 }} />
            </Box>
            
            {/* Badges */}
            <Box
              sx={{
                position: 'absolute',
                top: 8,
                left: 8,
                display: 'flex',
                gap: 1,
                flexWrap: 'wrap',
              }}
            >
              {showPrimaryBadge && image.isPrimary && (
                <Chip
                  icon={<StarIcon />}
                  label="Primary"
                  size="small"
                  color="primary"
                  sx={{
                    backgroundColor: alpha(theme.palette.primary.main, 0.9),
                    color: 'white',
                    '& .MuiChip-icon': {
                      color: 'white',
                    },
                  }}
                />
              )}
            </Box>
            
            {/* Actions */}
            <Box
              sx={{
                position: 'absolute',
                top: 8,
                right: 8,
                display: 'flex',
                gap: 0.5,
                opacity: 0,
                transition: 'opacity 0.2s ease-in-out',
                '.image-overlay:hover &': {
                  opacity: 1,
                },
              }}
            >
              {onSetPrimary && !image.isPrimary && (
                <IconButton
                  size="small"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSetPrimary(image);
                  }}
                  sx={{
                    backgroundColor: alpha(theme.palette.background.paper, 0.9),
                    '&:hover': {
                      backgroundColor: theme.palette.background.paper,
                    },
                  }}
                >
                  <StarBorderIcon fontSize="small" />
                </IconButton>
              )}
              {onDownload && (
                <IconButton
                  size="small"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDownload(image);
                  }}
                  sx={{
                    backgroundColor: alpha(theme.palette.background.paper, 0.9),
                    '&:hover': {
                      backgroundColor: theme.palette.background.paper,
                    },
                  }}
                >
                  <DownloadIcon fontSize="small" />
                </IconButton>
              )}
              {onShare && (
                <IconButton
                  size="small"
                  onClick={(e) => {
                    e.stopPropagation();
                    onShare(image);
                  }}
                  sx={{
                    backgroundColor: alpha(theme.palette.background.paper, 0.9),
                    '&:hover': {
                      backgroundColor: theme.palette.background.paper,
                    },
                  }}
                >
                  <ShareIcon fontSize="small" />
                </IconButton>
              )}
            </Box>
            
            {/* Caption */}
            {showCaptions && image.caption && (
              <Box
                sx={{
                  position: 'absolute',
                  bottom: 0,
                  left: 0,
                  right: 0,
                  background: alpha(theme.palette.common.black, 0.7),
                  color: 'white',
                  p: 1,
                  borderRadius: `0 0 ${theme.shape.borderRadius}px ${theme.shape.borderRadius}px`,
                }}
              >
                <Typography variant="caption" noWrap>
                  {image.caption}
                </Typography>
              </Box>
            )}
          </ImageListItem>
        ))}
      </ImageList>
      
      {/* Lightbox */}
      <Lightbox
        open={lightboxOpen}
        images={sortedImages}
        currentIndex={currentImageIndex}
        onClose={handleLightboxClose}
        onNext={handleLightboxNext}
        onPrev={handleLightboxPrev}
        onDownload={onDownload}
        onShare={onShare}
      />
    </Box>
  );
};