// 🟢 WORKING: Role-based access control component

import React from 'react';
import { Alert, Box } from '@mui/material';
import { useAuth } from '@/hooks/auth/useAuth';
import type { UserRole } from '@/types';

interface RoleGuardProps {
  allowedRoles: UserRole[];
  children: React.ReactNode;
  fallback?: React.ReactNode;
  showFallback?: boolean;
}

export const RoleGuard: React.FC<RoleGuardProps> = ({
  allowedRoles,
  children,
  fallback,
  showFallback = true,
}) => {
  const { user } = useAuth();

  // If no user is authenticated, don't render anything
  if (!user) {
    return null;
  }

  // Check if user's role is in the allowed roles
  const hasPermission = allowedRoles.includes(user.role);

  if (hasPermission) {
    return <>{children}</>;
  }

  // If no permission and showFallback is false, don't render anything
  if (!showFallback) {
    return null;
  }

  // Render custom fallback or default message
  if (fallback) {
    return <>{fallback}</>;
  }

  return (
    <Alert severity="warning" sx={{ mt: 2 }}>
      You don't have permission to access this content. Required role(s): {allowedRoles.join(', ')}
    </Alert>
  );
};

// Higher-order component for role-based access control
export function withRoleGuard<P extends object>(
  Component: React.ComponentType<P>,
  allowedRoles: UserRole[]
) {
  return function GuardedComponent(props: P) {
    return (
      <RoleGuard allowedRoles={allowedRoles}>
        <Component {...props} />
      </RoleGuard>
    );
  };
}

// Utility function to check if user has permission
export const hasRole = (userRole: UserRole, allowedRoles: UserRole[]): boolean => {
  return allowedRoles.includes(userRole);
};

// Utility function to check if user is admin
export const isAdmin = (userRole: UserRole): boolean => {
  return userRole === 'admin';
};

// Utility function to check if user is manager or above
export const isManagerOrAbove = (userRole: UserRole): boolean => {
  return ['admin', 'manager'].includes(userRole);
};

// Utility function to get role hierarchy level
export const getRoleLevel = (role: UserRole): number => {
  const roleLevels: Record<UserRole, number> = {
    tenant: 1,
    agent: 2,
    manager: 3,
    admin: 4,
  };
  return roleLevels[role] || 0;
};

// Utility function to check if user has minimum role level
export const hasMinimumRoleLevel = (userRole: UserRole, minimumRole: UserRole): boolean => {
  return getRoleLevel(userRole) >= getRoleLevel(minimumRole);
};