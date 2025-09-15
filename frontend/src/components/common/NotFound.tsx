// 🟢 WORKING: 404 Not Found page component

import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  Container,
  Paper,
  Typography,
  useTheme,
} from '@mui/material';
import {
  Home as HomeIcon,
  ArrowBack as ArrowBackIcon,
  SearchOff as SearchOffIcon,
} from '@mui/icons-material';

/**
 * NotFound component props
 */
export interface NotFoundProps {
  title?: string;
  message?: string;
  showHomeButton?: boolean;
  showBackButton?: boolean;
  customActions?: React.ReactNode;
  illustration?: React.ReactNode;
}

/**
 * Default 404 illustration component
 */
const DefaultIllustration: React.FC = () => {
  const theme = useTheme();
  
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        mb: 4,
      }}
    >
      <SearchOffIcon
        sx={{
          fontSize: 120,
          color: theme.palette.mode === 'light' 
            ? 'rgba(0, 0, 0, 0.12)' 
            : 'rgba(255, 255, 255, 0.12)',
        }}
      />
    </Box>
  );
};

/**
 * 404 Not Found page component
 */
export const NotFound: React.FC<NotFoundProps> = ({
  title = 'Page Not Found',
  message = "Sorry, we couldn't find the page you're looking for. The page may have been moved, deleted, or you may have entered an incorrect URL.",
  showHomeButton = true,
  showBackButton = true,
  customActions,
  illustration,
}) => {
  const navigate = useNavigate();
  const theme = useTheme();

  const handleGoHome = () => {
    navigate('/dashboard');
  };

  const handleGoBack = () => {
    navigate(-1);
  };

  return (
    <Container maxWidth="md" sx={{ py: 8 }}>
      <Paper
        elevation={0}
        sx={{
          textAlign: 'center',
          py: 8,
          px: 4,
          backgroundColor: 'transparent',
        }}
      >
        {/* Illustration */}
        {illustration || <DefaultIllustration />}

        {/* 404 Number */}
        <Typography
          variant="h1"
          component="h1"
          sx={{
            fontSize: { xs: '4rem', sm: '6rem', md: '8rem' },
            fontWeight: 'bold',
            color: theme.palette.mode === 'light' 
              ? 'rgba(0, 0, 0, 0.12)' 
              : 'rgba(255, 255, 255, 0.12)',
            lineHeight: 1,
            mb: 2,
          }}
        >
          404
        </Typography>

        {/* Title */}
        <Typography
          variant="h4"
          component="h2"
          gutterBottom
          sx={{
            fontWeight: 600,
            color: 'text.primary',
            mb: 2,
          }}
        >
          {title}
        </Typography>

        {/* Message */}
        <Typography
          variant="body1"
          color="text.secondary"
          sx={{
            maxWidth: 500,
            mx: 'auto',
            lineHeight: 1.6,
            mb: 4,
          }}
        >
          {message}
        </Typography>

        {/* Action Buttons */}
        <Box
          sx={{
            display: 'flex',
            flexDirection: { xs: 'column', sm: 'row' },
            gap: 2,
            justifyContent: 'center',
            alignItems: 'center',
            mb: customActions ? 3 : 0,
          }}
        >
          {showHomeButton && (
            <Button
              variant="contained"
              startIcon={<HomeIcon />}
              onClick={handleGoHome}
              size="large"
              sx={{ minWidth: 150 }}
            >
              Go Home
            </Button>
          )}
          
          {showBackButton && (
            <Button
              variant="outlined"
              startIcon={<ArrowBackIcon />}
              onClick={handleGoBack}
              size="large"
              sx={{ minWidth: 150 }}
            >
              Go Back
            </Button>
          )}
        </Box>

        {/* Custom Actions */}
        {customActions && (
          <Box sx={{ mt: 3 }}>
            {customActions}
          </Box>
        )}
      </Paper>
    </Container>
  );
};

/**
 * Resource not found component for specific resources
 */
export interface ResourceNotFoundProps {
  resourceType: string;
  resourceId?: string | number;
  showHomeButton?: boolean;
  showBackButton?: boolean;
  customActions?: React.ReactNode;
}

export const ResourceNotFound: React.FC<ResourceNotFoundProps> = ({
  resourceType,
  resourceId,
  showHomeButton = true,
  showBackButton = true,
  customActions,
}) => {
  const title = `${resourceType} Not Found`;
  const message = resourceId
    ? `The ${resourceType.toLowerCase()} with ID "${resourceId}" could not be found. It may have been deleted or moved.`
    : `The requested ${resourceType.toLowerCase()} could not be found.`;

  return (
    <NotFound
      title={title}
      message={message}
      showHomeButton={showHomeButton}
      showBackButton={showBackButton}
      customActions={customActions}
    />
  );
};

/**
 * Access denied component
 */
export interface AccessDeniedProps {
  title?: string;
  message?: string;
  showHomeButton?: boolean;
  showBackButton?: boolean;
  customActions?: React.ReactNode;
}

export const AccessDenied: React.FC<AccessDeniedProps> = ({
  title = 'Access Denied',
  message = "You don't have permission to access this page. Please contact your administrator if you believe this is an error.",
  showHomeButton = true,
  showBackButton = true,
  customActions,
}) => {
  const theme = useTheme();

  const illustration = (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        mb: 4,
      }}
    >
      <Box
        sx={{
          fontSize: 120,
          color: theme.palette.error.main,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        🔒
      </Box>
    </Box>
  );

  return (
    <NotFound
      title={title}
      message={message}
      showHomeButton={showHomeButton}
      showBackButton={showBackButton}
      customActions={customActions}
      illustration={illustration}
    />
  );
};

/**
 * Coming soon component
 */
export interface ComingSoonProps {
  title?: string;
  message?: string;
  showHomeButton?: boolean;
  showBackButton?: boolean;
  customActions?: React.ReactNode;
}

export const ComingSoon: React.FC<ComingSoonProps> = ({
  title = 'Coming Soon',
  message = 'This feature is currently under development. Check back soon for updates!',
  showHomeButton = true,
  showBackButton = true,
  customActions,
}) => {
  const theme = useTheme();

  const illustration = (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        mb: 4,
      }}
    >
      <Box
        sx={{
          fontSize: 120,
          color: theme.palette.primary.main,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        🚀
      </Box>
    </Box>
  );

  return (
    <NotFound
      title={title}
      message={message}
      showHomeButton={showHomeButton}
      showBackButton={showBackButton}
      customActions={customActions}
      illustration={illustration}
    />
  );
};

/**
 * Server error component
 */
export interface ServerErrorProps {
  title?: string;
  message?: string;
  showHomeButton?: boolean;
  showBackButton?: boolean;
  showRetryButton?: boolean;
  onRetry?: () => void;
  customActions?: React.ReactNode;
}

export const ServerError: React.FC<ServerErrorProps> = ({
  title = 'Server Error',
  message = 'Something went wrong on our end. Please try again later or contact support if the problem persists.',
  showHomeButton = true,
  showBackButton = true,
  showRetryButton = true,
  onRetry,
  customActions,
}) => {
  const theme = useTheme();
  const navigate = useNavigate();

  const illustration = (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        mb: 4,
      }}
    >
      <Box
        sx={{
          fontSize: 120,
          color: theme.palette.error.main,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        ⚠️
      </Box>
    </Box>
  );

  const handleRetry = () => {
    if (onRetry) {
      onRetry();
    } else {
      window.location.reload();
    }
  };

  const actions = (
    <>
      {showRetryButton && (
        <Button
          variant="contained"
          onClick={handleRetry}
          size="large"
          sx={{ minWidth: 150, mr: 2 }}
        >
          Try Again
        </Button>
      )}
      {customActions}
    </>
  );

  return (
    <NotFound
      title={title}
      message={message}
      showHomeButton={showHomeButton}
      showBackButton={showBackButton}
      customActions={actions}
      illustration={illustration}
    />
  );
};

/**
 * Maintenance mode component
 */
export interface MaintenanceModeProps {
  title?: string;
  message?: string;
  estimatedTime?: string;
}

export const MaintenanceMode: React.FC<MaintenanceModeProps> = ({
  title = 'Maintenance Mode',
  message = 'We are currently performing scheduled maintenance. Please check back soon.',
  estimatedTime,
}) => {
  const theme = useTheme();

  const illustration = (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        mb: 4,
      }}
    >
      <Box
        sx={{
          fontSize: 120,
          color: theme.palette.warning.main,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        🔧
      </Box>
    </Box>
  );

  const fullMessage = estimatedTime
    ? `${message} Estimated completion time: ${estimatedTime}.`
    : message;

  return (
    <NotFound
      title={title}
      message={fullMessage}
      showHomeButton={false}
      showBackButton={false}
      illustration={illustration}
    />
  );
};