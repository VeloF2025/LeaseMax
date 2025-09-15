// 🟢 WORKING: Loading spinner component with various sizes and types

import React from 'react';
import {
  Box,
  CircularProgress,
  LinearProgress,
  Skeleton,
  Typography,
  type BoxProps,
  type CircularProgressProps,
  type LinearProgressProps,
} from '@mui/material';

/**
 * Loading spinner variant types
 */
export type LoadingVariant = 'circular' | 'linear' | 'skeleton' | 'dots';

/**
 * Loading size types
 */
export type LoadingSize = 'small' | 'medium' | 'large';

/**
 * Loading spinner props
 */
export interface LoadingSpinnerProps extends Omit<BoxProps, 'size'> {
  variant?: LoadingVariant;
  size?: LoadingSize | number;
  message?: string;
  fullScreen?: boolean;
  overlay?: boolean;
  color?: 'primary' | 'secondary' | 'inherit';
  thickness?: number;
  disableShrink?: boolean;
}

/**
 * Size mappings for different variants
 */
const getSizeValue = (size: LoadingSize | number): number => {
  if (typeof size === 'number') return size;
  
  const sizeMap: Record<LoadingSize, number> = {
    small: 24,
    medium: 40,
    large: 56,
  };
  
  return sizeMap[size] || sizeMap.medium;
};

/**
 * Circular loading spinner
 */
const CircularSpinner: React.FC<{
  size: number;
  color?: CircularProgressProps['color'];
  thickness?: number;
  disableShrink?: boolean;
}> = ({ size, color = 'primary', thickness = 3.6, disableShrink = false }) => (
  <CircularProgress
    size={size}
    color={color}
    thickness={thickness}
    disableShrink={disableShrink}
  />
);

/**
 * Linear loading progress
 */
const LinearSpinner: React.FC<{
  color?: LinearProgressProps['color'];
  variant?: LinearProgressProps['variant'];
}> = ({ color = 'primary', variant = 'indeterminate' }) => (
  <Box sx={{ width: '100%' }}>
    <LinearProgress color={color} variant={variant} />
  </Box>
);

/**
 * Skeleton loading placeholder
 */
const SkeletonSpinner: React.FC<{
  size: number;
  variant?: 'text' | 'rectangular' | 'rounded' | 'circular';
}> = ({ size, variant = 'rectangular' }) => (
  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
    <Skeleton variant={variant} width={size * 2} height={size / 2} />
    <Skeleton variant="text" width={size * 1.5} />
    <Skeleton variant="text" width={size} />
  </Box>
);

/**
 * Dots loading animation
 */
const DotsSpinner: React.FC<{ size: number; color?: string }> = ({ 
  size, 
  color = 'rgba(0, 0, 0, 0.6)' 
}) => {
  const dotSize = size / 8;
  
  return (
    <Box
      sx={{
        display: 'flex',
        gap: dotSize / 2,
        '& .dot': {
          width: dotSize,
          height: dotSize,
          backgroundColor: color,
          borderRadius: '50%',
          animation: 'loading-dots 1.4s ease-in-out infinite both',
        },
        '& .dot:nth-of-type(1)': { animationDelay: '-0.32s' },
        '& .dot:nth-of-type(2)': { animationDelay: '-0.16s' },
        '@keyframes loading-dots': {
          '0%, 80%, 100%': {
            transform: 'scale(0)',
          },
          '40%': {
            transform: 'scale(1)',
          },
        },
      }}
    >
      <div className="dot" />
      <div className="dot" />
      <div className="dot" />
    </Box>
  );
};

/**
 * Main LoadingSpinner component
 */
export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({
  variant = 'circular',
  size = 'medium',
  message,
  fullScreen = false,
  overlay = false,
  color = 'primary',
  thickness = 3.6,
  disableShrink = false,
  sx,
  ...boxProps
}) => {
  const sizeValue = getSizeValue(size);
  
  const renderSpinner = () => {
    switch (variant) {
      case 'circular':
        return (
          <CircularSpinner
            size={sizeValue}
            color={color}
            thickness={thickness}
            disableShrink={disableShrink}
          />
        );
      case 'linear':
        return <LinearSpinner color={color} />;
      case 'skeleton':
        return <SkeletonSpinner size={sizeValue} />;
      case 'dots':
        return <DotsSpinner size={sizeValue} />;
      default:
        return <CircularSpinner size={sizeValue} color={color} />;
    }
  };

  const content = (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: message ? 2 : 0,
        ...sx,
      }}
      {...boxProps}
    >
      {renderSpinner()}
      {message && (
        <Typography
          variant="body2"
          color="text.secondary"
          textAlign="center"
        >
          {message}
        </Typography>
      )}
    </Box>
  );

  if (fullScreen) {
    return (
      <Box
        sx={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: overlay ? 'rgba(255, 255, 255, 0.8)' : 'transparent',
          backdropFilter: overlay ? 'blur(2px)' : 'none',
          zIndex: 9999,
        }}
      >
        {content}
      </Box>
    );
  }

  if (overlay) {
    return (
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
          backgroundColor: 'rgba(255, 255, 255, 0.8)',
          backdropFilter: 'blur(2px)',
          zIndex: 10,
        }}
      >
        {content}
      </Box>
    );
  }

  return content;
};

/**
 * Inline loading component for buttons and small spaces
 */
export interface InlineLoaderProps {
  size?: LoadingSize | number;
  color?: CircularProgressProps['color'];
  thickness?: number;
}

export const InlineLoader: React.FC<InlineLoaderProps> = ({
  size = 'small',
  color = 'inherit',
  thickness = 4,
}) => {
  const sizeValue = getSizeValue(size);
  
  return (
    <CircularProgress
      size={sizeValue}
      color={color}
      thickness={thickness}
      sx={{
        verticalAlign: 'middle',
      }}
    />
  );
};

/**
 * Page loading component with centered layout
 */
export interface PageLoaderProps {
  message?: string;
  variant?: LoadingVariant;
  size?: LoadingSize;
}

export const PageLoader: React.FC<PageLoaderProps> = ({
  message = 'Loading...',
  variant = 'circular',
  size = 'large',
}) => {
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '60vh',
        py: 4,
      }}
    >
      <LoadingSpinner
        variant={variant}
        size={size}
        message={message}
      />
    </Box>
  );
};

/**
 * Section loading component for specific areas
 */
export interface SectionLoaderProps extends LoadingSpinnerProps {
  minHeight?: number | string;
}

export const SectionLoader: React.FC<SectionLoaderProps> = ({
  minHeight = 200,
  ...props
}) => {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight,
        py: 2,
      }}
    >
      <LoadingSpinner {...props} />
    </Box>
  );
};

/**
 * Loading state for lists and tables
 */
export interface ListLoaderProps {
  rows?: number;
  height?: number;
  showAvatar?: boolean;
}

export const ListLoader: React.FC<ListLoaderProps> = ({
  rows = 5,
  height = 60,
  showAvatar = false,
}) => {
  return (
    <Box sx={{ py: 1 }}>
      {Array.from({ length: rows }).map((_, index) => (
        <Box
          key={index}
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 2,
            py: 1,
            px: 2,
            height,
          }}
        >
          {showAvatar && (
            <Skeleton variant="circular" width={40} height={40} />
          )}
          <Box sx={{ flex: 1 }}>
            <Skeleton variant="text" width="60%" />
            <Skeleton variant="text" width="40%" />
          </Box>
          <Skeleton variant="rectangular" width={80} height={24} />
        </Box>
      ))}
    </Box>
  );
};

/**
 * Loading state for cards
 */
export interface CardLoaderProps {
  count?: number;
  height?: number;
  showImage?: boolean;
}

export const CardLoader: React.FC<CardLoaderProps> = ({
  count = 3,
  height = 200,
  showImage = true,
}) => {
  return (
    <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
      {Array.from({ length: count }).map((_, index) => (
        <Box
          key={index}
          sx={{
            flex: '1 1 300px',
            minWidth: 300,
          }}
        >
          {showImage && (
            <Skeleton variant="rectangular" width="100%" height={height * 0.6} />
          )}
          <Box sx={{ p: 2 }}>
            <Skeleton variant="text" width="80%" height={24} />
            <Skeleton variant="text" width="60%" height={20} />
            <Skeleton variant="text" width="40%" height={20} />
          </Box>
        </Box>
      ))}
    </Box>
  );
};

/**
 * Suspense fallback component
 */
export const SuspenseFallback: React.FC<{ message?: string }> = ({
  message = 'Loading...',
}) => {
  return <PageLoader message={message} />;
};