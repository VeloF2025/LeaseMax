// Performance-optimized lazy loading component with fallback
import React, { Suspense } from 'react';
import { Box, CircularProgress, Skeleton, Typography } from '@mui/material';

interface LazyLoaderProps {
  children: React.ReactNode;
  fallbackType?: 'spinner' | 'skeleton' | 'custom';
  skeletonVariant?: 'dashboard' | 'form' | 'list' | 'table';
  fallbackComponent?: React.ReactNode;
  minHeight?: number;
}

// Skeleton variants for different page types
const SkeletonVariants = {
  dashboard: () => (
    <Box p={3}>
      <Skeleton variant="rectangular" width="100%" height={200} sx={{ mb: 2 }} />
      <Box display="flex" gap={2} mb={2}>
        <Skeleton variant="rectangular" width="33%" height={120} />
        <Skeleton variant="rectangular" width="33%" height={120} />
        <Skeleton variant="rectangular" width="33%" height={120} />
      </Box>
      <Skeleton variant="rectangular" width="100%" height={300} />
    </Box>
  ),
  form: () => (
    <Box p={3}>
      <Skeleton variant="text" width="30%" height={40} sx={{ mb: 3 }} />
      <Skeleton variant="rectangular" width="100%" height={56} sx={{ mb: 2 }} />
      <Skeleton variant="rectangular" width="100%" height={56} sx={{ mb: 2 }} />
      <Skeleton variant="rectangular" width="60%" height={56} sx={{ mb: 2 }} />
      <Skeleton variant="rectangular" width="40%" height={100} sx={{ mb: 3 }} />
      <Skeleton variant="rectangular" width={150} height={36} />
    </Box>
  ),
  list: () => (
    <Box p={3}>
      <Skeleton variant="text" width="25%" height={40} sx={{ mb: 2 }} />
      {[...Array(8)].map((_, index) => (
        <Box key={index} display="flex" alignItems="center" mb={2}>
          <Skeleton variant="circular" width={40} height={40} sx={{ mr: 2 }} />
          <Box flex={1}>
            <Skeleton variant="text" width="40%" height={24} />
            <Skeleton variant="text" width="60%" height={20} />
          </Box>
          <Skeleton variant="rectangular" width={80} height={32} />
        </Box>
      ))}
    </Box>
  ),
  table: () => (
    <Box p={3}>
      <Skeleton variant="text" width="25%" height={40} sx={{ mb: 2 }} />
      <Skeleton variant="rectangular" width="100%" height={52} sx={{ mb: 1 }} />
      {[...Array(10)].map((_, index) => (
        <Skeleton key={index} variant="rectangular" width="100%" height={48} sx={{ mb: 0.5 }} />
      ))}
    </Box>
  ),
};

const DefaultSpinner = ({ minHeight }: { minHeight: number }) => (
  <Box
    display="flex"
    flexDirection="column"
    alignItems="center"
    justifyContent="center"
    minHeight={minHeight}
    p={3}
  >
    <CircularProgress size={40} sx={{ mb: 2 }} />
    <Typography variant="body2" color="text.secondary">
      Loading...
    </Typography>
  </Box>
);

export const LazyLoader: React.FC<LazyLoaderProps> = ({
  children,
  fallbackType = 'spinner',
  skeletonVariant = 'dashboard',
  fallbackComponent,
  minHeight = 400,
}) => {
  const getFallbackComponent = () => {
    if (fallbackComponent) {
      return fallbackComponent;
    }

    switch (fallbackType) {
      case 'skeleton':
        return SkeletonVariants[skeletonVariant]();
      case 'custom':
        return fallbackComponent;
      default:
        return <DefaultSpinner minHeight={minHeight} />;
    }
  };

  return (
    <Suspense fallback={getFallbackComponent()}>
      {children}
    </Suspense>
  );
};

export default LazyLoader;