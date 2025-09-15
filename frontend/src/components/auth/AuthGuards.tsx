// 🟢 WORKING: Comprehensive Authentication Guards and Higher-Order Components

import React, { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Box, CircularProgress, Typography, Alert, Card, CardContent } from '@mui/material';
import { Lock, Warning, ErrorOutline } from '@mui/icons-material';
import { useAppSelector } from '@/store/hooks';
import type { UserRole } from '@/types/auth.types';

// Props interfaces
interface AuthGuardProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
  redirectTo?: string;
}

interface RoleGuardProps extends AuthGuardProps {
  allowedRoles: UserRole[];
  requireAll?: boolean;
}

interface PermissionGuardProps extends AuthGuardProps {
  requiredPermissions: string[];
  requireAll?: boolean;
}

interface GuestOnlyProps {
  children: React.ReactNode;
  redirectTo?: string;
}

// Loading component
const AuthLoadingFallback: React.FC = () => (
  <Box
    sx={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '50vh',
      gap: 2,
    }}
  >
    <CircularProgress size={48} />
    <Typography variant="h6" color="text.secondary">
      Checking authentication...
    </Typography>
  </Box>
);

// Unauthorized component
const UnauthorizedFallback: React.FC<{ message?: string }> = ({ message }) => (
  <Box
    sx={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '50vh',
      p: 3,
    }}
  >
    <Card sx={{ maxWidth: 500, textAlign: 'center' }}>
      <CardContent>
        <Lock sx={{ fontSize: 64, color: 'error.main', mb: 2 }} />
        <Typography variant="h5" sx={{ mb: 2, fontWeight: 600 }}>
          Access Denied
        </Typography>
        <Typography variant="body1" color="text.secondary" sx={{ mb: 2 }}>
          {message || "You don't have permission to access this resource."}
        </Typography>
        <Alert severity="info">
          If you believe this is an error, please contact your administrator.
        </Alert>
      </CardContent>
    </Card>
  </Box>
);

// Error fallback component
const ErrorFallback: React.FC<{ error?: string }> = ({ error }) => (
  <Box
    sx={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '50vh',
      p: 3,
    }}
  >
    <Card sx={{ maxWidth: 500, textAlign: 'center' }}>
      <CardContent>
        <ErrorOutline sx={{ fontSize: 64, color: 'error.main', mb: 2 }} />
        <Typography variant="h5" sx={{ mb: 2, fontWeight: 600 }}>
          Authentication Error
        </Typography>
        <Typography variant="body1" color="text.secondary" sx={{ mb: 2 }}>
          {error || "An error occurred while checking your authentication status."}
        </Typography>
        <Alert severity="error">
          Please try refreshing the page or contact support if the problem persists.
        </Alert>
      </CardContent>
    </Card>
  </Box>
);

/**
 * RequireAuth - Protects routes that require authentication
 */
export const RequireAuth: React.FC<AuthGuardProps> = ({
  children,
  fallback,
  redirectTo = '/auth/login',
}) => {
  const location = useLocation();
  const { isAuthenticated, isLoading, error, user } = useAppSelector((state) => state.auth);

  // Show loading state while checking authentication
  if (isLoading) {
    return fallback || <AuthLoadingFallback />;
  }

  // Show error if authentication check failed
  if (error && !isAuthenticated) {
    return <ErrorFallback error={error} />;
  }

  // Redirect to login if not authenticated
  if (!isAuthenticated || !user) {
    return <Navigate to={redirectTo} state={{ from: location }} replace />;
  }

  // User is authenticated, render children
  return <>{children}</>;
};

/**
 * RequireRole - Protects routes based on user roles
 */
export const RequireRole: React.FC<RoleGuardProps> = ({
  children,
  allowedRoles,
  requireAll = false,
  fallback,
  redirectTo = '/auth/login',
}) => {
  const location = useLocation();
  const { isAuthenticated, isLoading, error, user } = useAppSelector((state) => state.auth);

  // Show loading state while checking authentication
  if (isLoading) {
    return fallback || <AuthLoadingFallback />;
  }

  // Show error if authentication check failed
  if (error && !isAuthenticated) {
    return <ErrorFallback error={error} />;
  }

  // Redirect to login if not authenticated
  if (!isAuthenticated || !user) {
    return <Navigate to={redirectTo} state={{ from: location }} replace />;
  }

  // Check role permissions
  const userRole = user.role;
  const hasPermission = requireAll
    ? allowedRoles.every(role => role === userRole)
    : allowedRoles.includes(userRole);

  if (!hasPermission) {
    const message = `This page requires ${allowedRoles.join(' or ')} role. Your current role: ${userRole}`;
    return fallback || <UnauthorizedFallback message={message} />;
  }

  // User has required role, render children
  return <>{children}</>;
};

/**
 * RequirePermission - Protects routes based on specific permissions
 */
export const RequirePermission: React.FC<PermissionGuardProps> = ({
  children,
  requiredPermissions,
  requireAll = false,
  fallback,
  redirectTo = '/auth/login',
}) => {
  const location = useLocation();
  const { isAuthenticated, isLoading, error, user } = useAppSelector((state) => state.auth);

  // Show loading state while checking authentication
  if (isLoading) {
    return fallback || <AuthLoadingFallback />;
  }

  // Show error if authentication check failed
  if (error && !isAuthenticated) {
    return <ErrorFallback error={error} />;
  }

  // Redirect to login if not authenticated
  if (!isAuthenticated || !user) {
    return <Navigate to={redirectTo} state={{ from: location }} replace />;
  }

  // Check permissions
  const userPermissions = user.permissions || [];
  const hasPermission = requireAll
    ? requiredPermissions.every(permission => userPermissions.includes(permission))
    : requiredPermissions.some(permission => userPermissions.includes(permission));

  if (!hasPermission) {
    const message = `This page requires ${requiredPermissions.join(requireAll ? ' and ' : ' or ')} permission(s).`;
    return fallback || <UnauthorizedFallback message={message} />;
  }

  // User has required permissions, render children
  return <>{children}</>;
};

/**
 * GuestOnly - Only allows access for unauthenticated users
 */
export const GuestOnly: React.FC<GuestOnlyProps> = ({
  children,
  redirectTo = '/dashboard',
}) => {
  const { isAuthenticated, isLoading } = useAppSelector((state) => state.auth);

  // Show loading state while checking authentication
  if (isLoading) {
    return <AuthLoadingFallback />;
  }

  // Redirect to dashboard if already authenticated
  if (isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  // User is not authenticated, render children
  return <>{children}</>;
};

/**
 * ConditionalAuth - Conditionally shows content based on auth status
 */
interface ConditionalAuthProps {
  authenticated?: React.ReactNode;
  unauthenticated?: React.ReactNode;
  loading?: React.ReactNode;
}

export const ConditionalAuth: React.FC<ConditionalAuthProps> = ({
  authenticated,
  unauthenticated,
  loading,
}) => {
  const { isAuthenticated, isLoading } = useAppSelector((state) => state.auth);

  if (isLoading) {
    return <>{loading || <AuthLoadingFallback />}</>;
  }

  if (isAuthenticated) {
    return <>{authenticated}</>;
  }

  return <>{unauthenticated}</>;
};

// Higher-Order Components (HOCs)

/**
 * withAuth - HOC that wraps components with authentication requirement
 */
export function withAuth<P extends object>(
  Component: React.ComponentType<P>,
  options?: {
    redirectTo?: string;
    fallback?: React.ReactNode;
  }
) {
  const AuthenticatedComponent = (props: P) => {
    return (
      <RequireAuth redirectTo={options?.redirectTo} fallback={options?.fallback}>
        <Component {...props} />
      </RequireAuth>
    );
  };

  AuthenticatedComponent.displayName = `withAuth(${Component.displayName || Component.name})`;
  return AuthenticatedComponent;
}

/**
 * withRole - HOC that wraps components with role-based access control
 */
export function withRole<P extends object>(
  Component: React.ComponentType<P>,
  allowedRoles: UserRole[],
  options?: {
    requireAll?: boolean;
    redirectTo?: string;
    fallback?: React.ReactNode;
  }
) {
  const RoleProtectedComponent = (props: P) => {
    return (
      <RequireRole
        allowedRoles={allowedRoles}
        requireAll={options?.requireAll}
        redirectTo={options?.redirectTo}
        fallback={options?.fallback}
      >
        <Component {...props} />
      </RequireRole>
    );
  };

  RoleProtectedComponent.displayName = `withRole(${Component.displayName || Component.name})`;
  return RoleProtectedComponent;
}

/**
 * withPermission - HOC that wraps components with permission-based access control
 */
export function withPermission<P extends object>(
  Component: React.ComponentType<P>,
  requiredPermissions: string[],
  options?: {
    requireAll?: boolean;
    redirectTo?: string;
    fallback?: React.ReactNode;
  }
) {
  const PermissionProtectedComponent = (props: P) => {
    return (
      <RequirePermission
        requiredPermissions={requiredPermissions}
        requireAll={options?.requireAll}
        redirectTo={options?.redirectTo}
        fallback={options?.fallback}
      >
        <Component {...props} />
      </RequirePermission>
    );
  };

  PermissionProtectedComponent.displayName = `withPermission(${Component.displayName || Component.name})`;
  return PermissionProtectedComponent;
}

/**
 * withGuestOnly - HOC that only allows access for unauthenticated users
 */
export function withGuestOnly<P extends object>(
  Component: React.ComponentType<P>,
  options?: {
    redirectTo?: string;
  }
) {
  const GuestOnlyComponent = (props: P) => {
    return (
      <GuestOnly redirectTo={options?.redirectTo}>
        <Component {...props} />
      </GuestOnly>
    );
  };

  GuestOnlyComponent.displayName = `withGuestOnly(${Component.displayName || Component.name})`;
  return GuestOnlyComponent;
}

// Utility hooks for checking permissions
export const useAuthGuard = () => {
  const { isAuthenticated, isLoading, user } = useAppSelector((state) => state.auth);

  const hasRole = (roles: UserRole | UserRole[]): boolean => {
    if (!user) return false;
    const roleArray = Array.isArray(roles) ? roles : [roles];
    return roleArray.includes(user.role);
  };

  const hasPermission = (permissions: string | string[]): boolean => {
    if (!user || !user.permissions) return false;
    const permissionArray = Array.isArray(permissions) ? permissions : [permissions];
    return permissionArray.some(permission => user.permissions.includes(permission));
  };

  const hasAllPermissions = (permissions: string[]): boolean => {
    if (!user || !user.permissions) return false;
    return permissions.every(permission => user.permissions.includes(permission));
  };

  const isAdmin = (): boolean => {
    return hasRole('SUPER_ADMIN');
  };

  const isManager = (): boolean => {
    return hasRole(['SUPER_ADMIN', 'PROPERTY_MANAGER']);
  };

  return {
    isAuthenticated,
    isLoading,
    user,
    hasRole,
    hasPermission,
    hasAllPermissions,
    isAdmin,
    isManager,
  };
};