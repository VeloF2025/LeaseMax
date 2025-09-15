// Optimized image component with lazy loading, responsive images, and modern formats
import React, { useState, useCallback, memo, CSSProperties } from 'react';
import { Box, Skeleton, useTheme } from '@mui/material';
import { useIntersectionObserver } from '@/hooks/usePerformance';

export interface OptimizedImageProps {
  src: string;
  alt: string;
  
  // Responsive image options
  srcSet?: string;
  sizes?: string;
  
  // Modern format support
  webpSrc?: string;
  avifSrc?: string;
  
  // Lazy loading options
  lazy?: boolean;
  threshold?: number;
  rootMargin?: string;
  
  // Styling
  width?: number | string;
  height?: number | string;
  objectFit?: 'cover' | 'contain' | 'fill' | 'scale-down' | 'none';
  borderRadius?: number | string;
  
  // Loading states
  placeholder?: React.ReactNode;
  showSkeleton?: boolean;
  skeletonAnimation?: 'pulse' | 'wave' | false;
  
  // Events
  onLoad?: (event: React.SyntheticEvent<HTMLImageElement>) => void;
  onError?: (event: React.SyntheticEvent<HTMLImageElement>) => void;
  
  // Additional props
  className?: string;
  style?: CSSProperties;
  loading?: 'eager' | 'lazy';
  decoding?: 'async' | 'auto' | 'sync';
  
  // Performance options
  priority?: boolean; // For critical images (above the fold)
  blur?: boolean; // Show blur effect while loading
}

const OptimizedImage = memo<OptimizedImageProps>(({
  src,
  alt,
  srcSet,
  sizes,
  webpSrc,
  avifSrc,
  lazy = true,
  threshold = 0.1,
  rootMargin = '50px',
  width,
  height,
  objectFit = 'cover',
  borderRadius,
  placeholder,
  showSkeleton = true,
  skeletonAnimation = 'pulse',
  onLoad,
  onError,
  className,
  style,
  loading = 'lazy',
  decoding = 'async',
  priority = false,
  blur = true,
}) => {
  const theme = useTheme();
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [shouldLoad, setShouldLoad] = useState(!lazy || priority);

  const { elementRef, isVisible, hasBeenVisible } = useIntersectionObserver({
    threshold,
    rootMargin,
  });

  // Determine if image should start loading
  React.useEffect(() => {
    if (lazy && (isVisible || hasBeenVisible) && !shouldLoad) {
      setShouldLoad(true);
    }
  }, [lazy, isVisible, hasBeenVisible, shouldLoad]);

  const handleLoad = useCallback((event: React.SyntheticEvent<HTMLImageElement>) => {
    setImageLoaded(true);
    setImageError(false);
    onLoad?.(event);
  }, [onLoad]);

  const handleError = useCallback((event: React.SyntheticEvent<HTMLImageElement>) => {
    setImageError(true);
    setImageLoaded(false);
    onError?.(event);
  }, [onError]);

  const commonStyles: CSSProperties = {
    width,
    height,
    objectFit,
    borderRadius,
    transition: blur ? 'filter 0.3s ease-out, opacity 0.3s ease-out' : 'opacity 0.3s ease-out',
    ...style,
  };

  const imageStyles: CSSProperties = {
    ...commonStyles,
    opacity: imageLoaded ? 1 : 0,
    filter: imageLoaded || !blur ? 'none' : 'blur(8px) brightness(0.9)',
  };

  // Create picture element for modern format support
  const renderPicture = () => (
    <picture style={{ display: 'contents' }}>
      {avifSrc && (
        <source srcSet={avifSrc} type="image/avif" />
      )}
      {webpSrc && (
        <source srcSet={webpSrc} type="image/webp" />
      )}
      <img
        src={src}
        srcSet={srcSet}
        sizes={sizes}
        alt={alt}
        loading={priority ? 'eager' : loading}
        decoding={decoding}
        onLoad={handleLoad}
        onError={handleError}
        style={imageStyles}
        className={className}
      />
    </picture>
  );

  // Render simple img tag if no modern formats
  const renderImg = () => (
    <img
      src={src}
      srcSet={srcSet}
      sizes={sizes}
      alt={alt}
      loading={priority ? 'eager' : loading}
      decoding={decoding}
      onLoad={handleLoad}
      onError={handleError}
      style={imageStyles}
      className={className}
    />
  );

  return (
    <Box
      ref={elementRef}
      sx={{
        position: 'relative',
        display: 'inline-block',
        width,
        height,
        borderRadius,
        overflow: 'hidden',
        backgroundColor: theme.palette.grey[100],
      }}
    >
      {/* Placeholder/Skeleton */}
      {(!imageLoaded && !imageError) && (
        <Box
          sx={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: theme.palette.grey[100],
          }}
        >
          {placeholder || (
            showSkeleton && (
              <Skeleton
                variant="rectangular"
                width="100%"
                height="100%"
                animation={skeletonAnimation}
                sx={{ borderRadius }}
              />
            )
          )}
        </Box>
      )}

      {/* Error state */}
      {imageError && (
        <Box
          sx={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: theme.palette.grey[200],
            color: theme.palette.text.secondary,
            fontSize: '0.875rem',
          }}
        >
          Failed to load
        </Box>
      )}

      {/* Image */}
      {shouldLoad && !imageError && (
        (webpSrc || avifSrc) ? renderPicture() : renderImg()
      )}

      {/* Loading overlay for blur effect */}
      {shouldLoad && !imageLoaded && !imageError && blur && (
        <Box
          sx={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.1)',
            backdropFilter: 'blur(2px)',
          }}
        />
      )}
    </Box>
  );
});

OptimizedImage.displayName = 'OptimizedImage';

// Utility function to generate responsive image sources
export const generateResponsiveSources = (
  baseUrl: string,
  sizes: number[] = [320, 640, 768, 1024, 1280, 1920],
  formats: string[] = ['avif', 'webp', 'jpg']
) => {
  const sources = formats.map(format => {
    const srcSet = sizes
      .map(size => `${baseUrl}?w=${size}&f=${format} ${size}w`)
      .join(', ');
    
    return {
      srcSet,
      type: `image/${format === 'jpg' ? 'jpeg' : format}`,
    };
  });

  return {
    sources,
    fallbackSrc: `${baseUrl}?w=${sizes[sizes.length - 1]}&f=jpg`,
    sizes: `(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw`,
  };
};

// Hook for progressive image loading
export const useProgressiveImage = (lowQualitySrc: string, highQualitySrc: string) => {
  const [src, setSrc] = useState(lowQualitySrc);
  const [loading, setLoading] = useState(true);

  React.useEffect(() => {
    const img = new Image();
    
    img.onload = () => {
      setSrc(highQualitySrc);
      setLoading(false);
    };
    
    img.onerror = () => {
      setLoading(false);
    };
    
    img.src = highQualitySrc;
    
    return () => {
      img.onload = null;
      img.onerror = null;
    };
  }, [highQualitySrc]);

  return { src, loading };
};

export default OptimizedImage;