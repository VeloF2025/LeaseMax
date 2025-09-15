// 🟢 WORKING: Permissions and role-based access control hook

import React, { useMemo } from 'react';
import { useAuth } from './auth/useAuth';
import type { UserRole } from '@/types';

/**
 * Permission definitions
 */
export enum Permission {
  // Property Management
  VIEW_PROPERTIES = 'view_properties',
  CREATE_PROPERTY = 'create_property',
  UPDATE_PROPERTY = 'update_property',
  DELETE_PROPERTY = 'delete_property',
  
  // Unit Management
  VIEW_UNITS = 'view_units',
  CREATE_UNIT = 'create_unit',
  UPDATE_UNIT = 'update_unit',
  DELETE_UNIT = 'delete_unit',
  
  // Tenant Management
  VIEW_TENANTS = 'view_tenants',
  CREATE_TENANT = 'create_tenant',
  UPDATE_TENANT = 'update_tenant',
  DELETE_TENANT = 'delete_tenant',
  
  // Lease Management
  VIEW_LEASES = 'view_leases',
  CREATE_LEASE = 'create_lease',
  UPDATE_LEASE = 'update_lease',
  DELETE_LEASE = 'delete_lease',
  APPROVE_LEASE = 'approve_lease',
  
  // Maintenance Management
  VIEW_MAINTENANCE = 'view_maintenance',
  CREATE_MAINTENANCE = 'create_maintenance',
  UPDATE_MAINTENANCE = 'update_maintenance',
  DELETE_MAINTENANCE = 'delete_maintenance',
  ASSIGN_MAINTENANCE = 'assign_maintenance',
  
  // Financial Management
  VIEW_FINANCIALS = 'view_financials',
  CREATE_PAYMENT = 'create_payment',
  UPDATE_PAYMENT = 'update_payment',
  DELETE_PAYMENT = 'delete_payment',
  VIEW_REPORTS = 'view_reports',
  
  // User Management
  VIEW_USERS = 'view_users',
  CREATE_USER = 'create_user',
  UPDATE_USER = 'update_user',
  DELETE_USER = 'delete_user',
  MANAGE_ROLES = 'manage_roles',
  
  // System Administration
  VIEW_SETTINGS = 'view_settings',
  UPDATE_SETTINGS = 'update_settings',
  VIEW_AUDIT_LOG = 'view_audit_log',
  BACKUP_DATA = 'backup_data',
  
  // Communications
  VIEW_COMMUNICATIONS = 'view_communications',
  SEND_MESSAGE = 'send_message',
  SEND_NOTIFICATION = 'send_notification',
  MANAGE_TEMPLATES = 'manage_templates',
  
  // Analytics
  VIEW_ANALYTICS = 'view_analytics',
  CREATE_REPORT = 'create_report',
  EXPORT_DATA = 'export_data',
  
  // Documents
  VIEW_DOCUMENTS = 'view_documents',
  UPLOAD_DOCUMENT = 'upload_document',
  DELETE_DOCUMENT = 'delete_document',
  MANAGE_DOCUMENT_TEMPLATES = 'manage_document_templates',
}

/**
 * Role-based permissions mapping
 */
const rolePermissions: Record<UserRole, Permission[]> = {
  admin: [
    // Admin has all permissions
    ...Object.values(Permission),
  ],
  
  manager: [
    // Property Management
    Permission.VIEW_PROPERTIES,
    Permission.CREATE_PROPERTY,
    Permission.UPDATE_PROPERTY,
    Permission.DELETE_PROPERTY,
    
    // Unit Management
    Permission.VIEW_UNITS,
    Permission.CREATE_UNIT,
    Permission.UPDATE_UNIT,
    Permission.DELETE_UNIT,
    
    // Tenant Management
    Permission.VIEW_TENANTS,
    Permission.CREATE_TENANT,
    Permission.UPDATE_TENANT,
    Permission.DELETE_TENANT,
    
    // Lease Management
    Permission.VIEW_LEASES,
    Permission.CREATE_LEASE,
    Permission.UPDATE_LEASE,
    Permission.DELETE_LEASE,
    Permission.APPROVE_LEASE,
    
    // Maintenance Management
    Permission.VIEW_MAINTENANCE,
    Permission.CREATE_MAINTENANCE,
    Permission.UPDATE_MAINTENANCE,
    Permission.DELETE_MAINTENANCE,
    Permission.ASSIGN_MAINTENANCE,
    
    // Financial Management
    Permission.VIEW_FINANCIALS,
    Permission.CREATE_PAYMENT,
    Permission.UPDATE_PAYMENT,
    Permission.DELETE_PAYMENT,
    Permission.VIEW_REPORTS,
    
    // Communications
    Permission.VIEW_COMMUNICATIONS,
    Permission.SEND_MESSAGE,
    Permission.SEND_NOTIFICATION,
    Permission.MANAGE_TEMPLATES,
    
    // Analytics
    Permission.VIEW_ANALYTICS,
    Permission.CREATE_REPORT,
    Permission.EXPORT_DATA,
    
    // Documents
    Permission.VIEW_DOCUMENTS,
    Permission.UPLOAD_DOCUMENT,
    Permission.DELETE_DOCUMENT,
    Permission.MANAGE_DOCUMENT_TEMPLATES,
    
    // Limited user management
    Permission.VIEW_USERS,
    Permission.CREATE_USER,
    Permission.UPDATE_USER,
    
    // Settings
    Permission.VIEW_SETTINGS,
    Permission.UPDATE_SETTINGS,
  ],
  
  agent: [
    // Property Management (read-only mostly)
    Permission.VIEW_PROPERTIES,
    Permission.UPDATE_PROPERTY, // Can update property details
    
    // Unit Management
    Permission.VIEW_UNITS,
    Permission.UPDATE_UNIT,
    
    // Tenant Management
    Permission.VIEW_TENANTS,
    Permission.CREATE_TENANT,
    Permission.UPDATE_TENANT,
    
    // Lease Management
    Permission.VIEW_LEASES,
    Permission.CREATE_LEASE,
    Permission.UPDATE_LEASE,
    
    // Maintenance Management
    Permission.VIEW_MAINTENANCE,
    Permission.CREATE_MAINTENANCE,
    Permission.UPDATE_MAINTENANCE,
    
    // Basic Financial Management
    Permission.VIEW_FINANCIALS,
    Permission.CREATE_PAYMENT,
    
    // Communications
    Permission.VIEW_COMMUNICATIONS,
    Permission.SEND_MESSAGE,
    
    // Documents
    Permission.VIEW_DOCUMENTS,
    Permission.UPLOAD_DOCUMENT,
    
    // Basic Analytics
    Permission.VIEW_ANALYTICS,
  ],
  
  tenant: [
    // View own information only
    Permission.VIEW_UNITS, // Own unit only
    Permission.VIEW_LEASES, // Own leases only
    
    // Maintenance requests
    Permission.VIEW_MAINTENANCE, // Own requests only
    Permission.CREATE_MAINTENANCE,
    
    // View own payments
    Permission.VIEW_FINANCIALS, // Own payments only
    
    // Communications
    Permission.VIEW_COMMUNICATIONS, // Own messages only
    Permission.SEND_MESSAGE,
    
    // Documents
    Permission.VIEW_DOCUMENTS, // Own documents only
    Permission.UPLOAD_DOCUMENT,
  ],
};

/**
 * Resource-based permissions for fine-grained access control
 */
export interface ResourcePermission {
  resource: string;
  action: string;
  conditions?: Record<string, any>;
}

/**
 * Permission check result
 */
export interface PermissionCheckResult {
  allowed: boolean;
  reason?: string;
}

/**
 * Custom hook for permissions and role-based access control
 */
export const usePermissions = () => {
  const { user, isAuthenticated } = useAuth();

  const userRole = user?.role;
  const userPermissions = useMemo(() => {
    if (!userRole) return [];
    return rolePermissions[userRole] || [];
  }, [userRole]);

  /**
   * Check if user has a specific permission
   */
  const hasPermission = (permission: Permission): boolean => {
    if (!isAuthenticated || !user) return false;
    return userPermissions.includes(permission);
  };

  /**
   * Check if user has any of the specified permissions
   */
  const hasAnyPermission = (permissions: Permission[]): boolean => {
    if (!isAuthenticated || !user) return false;
    return permissions.some(permission => userPermissions.includes(permission));
  };

  /**
   * Check if user has all specified permissions
   */
  const hasAllPermissions = (permissions: Permission[]): boolean => {
    if (!isAuthenticated || !user) return false;
    return permissions.every(permission => userPermissions.includes(permission));
  };

  /**
   * Check if user has a specific role
   */
  const hasRole = (role: UserRole): boolean => {
    if (!isAuthenticated || !user) return false;
    return user.role === role;
  };

  /**
   * Check if user has any of the specified roles
   */
  const hasAnyRole = (roles: UserRole[]): boolean => {
    if (!isAuthenticated || !user) return false;
    return roles.includes(user.role);
  };

  /**
   * Check if user is admin
   */
  const isAdmin = (): boolean => {
    return hasRole('admin');
  };

  /**
   * Check if user is manager or admin
   */
  const isManagerOrAdmin = (): boolean => {
    return hasAnyRole(['admin', 'manager']);
  };

  /**
   * Check if user is staff (admin, manager, or agent)
   */
  const isStaff = (): boolean => {
    return hasAnyRole(['admin', 'manager', 'agent']);
  };

  /**
   * Check if user is tenant
   */
  const isTenant = (): boolean => {
    return hasRole('tenant');
  };

  /**
   * Get role hierarchy level (higher number = more permissions)
   */
  const getRoleLevel = (role?: UserRole): number => {
    const levels: Record<UserRole, number> = {
      admin: 4,
      manager: 3,
      agent: 2,
      tenant: 1,
    };
    return levels[role || 'tenant'] || 0;
  };

  /**
   * Check if user has higher role than specified role
   */
  const hasHigherRole = (role: UserRole): boolean => {
    if (!userRole) return false;
    return getRoleLevel(userRole) > getRoleLevel(role);
  };

  /**
   * Resource-based permission check
   */
  const canAccessResource = (
    resource: string,
    action: string,
    resourceData?: Record<string, any>
  ): PermissionCheckResult => {
    if (!isAuthenticated || !user) {
      return { allowed: false, reason: 'Not authenticated' };
    }

    // Check role-based permissions first
    const rolePermission = `${action}_${resource}` as Permission;
    if (!hasPermission(rolePermission)) {
      return { allowed: false, reason: 'Insufficient role permissions' };
    }

    // Special tenant restrictions
    if (isTenant() && resourceData) {
      // Tenants can only access their own resources
      if (resourceData.tenantId && resourceData.tenantId !== user.id) {
        return { allowed: false, reason: 'Access denied to other tenant resources' };
      }
      
      if (resourceData.userId && resourceData.userId !== user.id) {
        return { allowed: false, reason: 'Access denied to other user resources' };
      }
    }

    return { allowed: true };
  };

  /**
   * Check if user can perform CRUD operations on a resource
   */
  const canCreate = (resource: string): boolean => {
    const permission = `create_${resource}` as Permission;
    return hasPermission(permission);
  };

  const canRead = (resource: string, resourceData?: Record<string, any>): boolean => {
    const permission = `view_${resource}` as Permission;
    const result = canAccessResource(resource, 'view', resourceData);
    return hasPermission(permission) && result.allowed;
  };

  const canUpdate = (resource: string, resourceData?: Record<string, any>): boolean => {
    const permission = `update_${resource}` as Permission;
    const result = canAccessResource(resource, 'update', resourceData);
    return hasPermission(permission) && result.allowed;
  };

  const canDelete = (resource: string, resourceData?: Record<string, any>): boolean => {
    const permission = `delete_${resource}` as Permission;
    const result = canAccessResource(resource, 'delete', resourceData);
    return hasPermission(permission) && result.allowed;
  };

  /**
   * Get filtered list based on permissions
   */
  const filterByPermission = <T extends Record<string, any>>(
    items: T[],
    resource: string,
    action: string = 'view'
  ): T[] => {
    if (isAdmin()) return items; // Admins see everything
    
    return items.filter(item => {
      const result = canAccessResource(resource, action, item);
      return result.allowed;
    });
  };

  /**
   * Get available actions for a resource
   */
  const getAvailableActions = (resource: string, resourceData?: Record<string, any>): string[] => {
    const actions = ['view', 'create', 'update', 'delete'];
    
    return actions.filter(action => {
      const result = canAccessResource(resource, action, resourceData);
      return result.allowed;
    });
  };

  return {
    // User info
    user,
    userRole,
    userPermissions,
    isAuthenticated,

    // Permission checks
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,

    // Role checks
    hasRole,
    hasAnyRole,
    hasHigherRole,
    isAdmin,
    isManagerOrAdmin,
    isStaff,
    isTenant,

    // CRUD checks
    canCreate,
    canRead,
    canUpdate,
    canDelete,

    // Resource-based checks
    canAccessResource,
    filterByPermission,
    getAvailableActions,

    // Utilities
    getRoleLevel,
  };
};

/**
 * HOC for permission-based component rendering
 */
export const withPermissions = <P extends object>(
  Component: React.ComponentType<P>,
  requiredPermissions: Permission[],
  options?: {
    fallback?: React.ComponentType<any>;
    requireAll?: boolean;
  }
) => {
  const { fallback: Fallback, requireAll = false } = options || {};

  return (props: P) => {
    const { hasPermission, hasAnyPermission, hasAllPermissions } = usePermissions();

    const hasAccess = requireAll 
      ? hasAllPermissions(requiredPermissions)
      : hasAnyPermission(requiredPermissions);

    if (!hasAccess) {
      if (Fallback) {
        return React.createElement(Fallback, props);
      }
      return null;
    }

    return React.createElement(Component, props);
  };
};

/**
 * Permission guard component
 */
export interface PermissionGuardProps {
  permissions: Permission[];
  roles?: UserRole[];
  requireAll?: boolean;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

export const PermissionGuard: React.FC<PermissionGuardProps> = ({
  permissions,
  roles,
  requireAll = false,
  fallback = null,
  children,
}) => {
  const { hasAnyPermission, hasAllPermissions, hasAnyRole } = usePermissions();

  // Check role-based access first
  if (roles && roles.length > 0) {
    if (!hasAnyRole(roles)) {
      return fallback as React.ReactElement;
    }
  }

  // Check permission-based access
  const hasAccess = requireAll 
    ? hasAllPermissions(permissions)
    : hasAnyPermission(permissions);

  if (!hasAccess) {
    return fallback as React.ReactElement;
  }

  return children as React.ReactElement;
};