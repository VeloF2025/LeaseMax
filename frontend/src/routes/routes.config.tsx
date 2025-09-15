/**
 * Routing configuration with lazy loading, authentication guards,
 * and permission-based access control
 */

import React, { lazy, Suspense } from 'react';
import { RouteObject, Navigate, Outlet } from 'react-router-dom';
import { UserRole } from '@/types/models';

// Layouts
import DashboardLayout from '@/layouts/DashboardLayout';
import AuthLayout from '@/layouts/AuthLayout';
import PublicLayout from '@/layouts/PublicLayout';

// Guards
import PrivateRoute from './PrivateRoute';
import PublicRoute from './PublicRoute';
import PermissionGuard from './PermissionGuard';
import RoleGuard from './RoleGuard';

// Loading component
import PageLoader from '@/components/atoms/PageLoader';

// Error pages
import NotFound from '@/pages/NotFound';
import AccessDenied from '@/pages/AccessDenied';
import ServerError from '@/pages/ServerError';

// Lazy load pages with proper chunk names
const Dashboard = lazy(() => 
  import(/* webpackChunkName: "dashboard" */ '@/pages/Dashboard')
);

// Properties module
const PropertiesList = lazy(() => 
  import(/* webpackChunkName: "properties-list" */ '@/pages/Properties/List')
);
const PropertyDetail = lazy(() => 
  import(/* webpackChunkName: "property-detail" */ '@/pages/Properties/Detail')
);
const PropertyCreate = lazy(() => 
  import(/* webpackChunkName: "property-create" */ '@/pages/Properties/Create')
);
const PropertyEdit = lazy(() => 
  import(/* webpackChunkName: "property-edit" */ '@/pages/Properties/Edit')
);

// Leases module
const LeasesList = lazy(() => 
  import(/* webpackChunkName: "leases-list" */ '@/pages/Leases/List')
);
const LeaseDetail = lazy(() => 
  import(/* webpackChunkName: "lease-detail" */ '@/pages/Leases/Detail')
);
const LeaseCreate = lazy(() => 
  import(/* webpackChunkName: "lease-create" */ '@/pages/Leases/Create')
);
const LeaseEdit = lazy(() => 
  import(/* webpackChunkName: "lease-edit" */ '@/pages/Leases/Edit')
);

// Maintenance module
const MaintenanceList = lazy(() => 
  import(/* webpackChunkName: "maintenance-list" */ '@/pages/Maintenance/List')
);
const MaintenanceDetail = lazy(() => 
  import(/* webpackChunkName: "maintenance-detail" */ '@/pages/Maintenance/Detail')
);
const MaintenanceCreate = lazy(() => 
  import(/* webpackChunkName: "maintenance-create" */ '@/pages/Maintenance/Create')
);

// Financial module
const FinancialDashboard = lazy(() => 
  import(/* webpackChunkName: "financial-dashboard" */ '@/pages/Financial/Dashboard')
);
const TransactionsList = lazy(() => 
  import(/* webpackChunkName: "transactions" */ '@/pages/Financial/Transactions')
);
const InvoicesList = lazy(() => 
  import(/* webpackChunkName: "invoices" */ '@/pages/Financial/Invoices')
);
const PaymentsList = lazy(() => 
  import(/* webpackChunkName: "payments" */ '@/pages/Financial/Payments')
);
const ReportsView = lazy(() => 
  import(/* webpackChunkName: "reports" */ '@/pages/Financial/Reports')
);

// Analytics module
const AnalyticsDashboard = lazy(() => 
  import(/* webpackChunkName: "analytics" */ '@/pages/Analytics/Dashboard')
);
const CustomReports = lazy(() => 
  import(/* webpackChunkName: "custom-reports" */ '@/pages/Analytics/CustomReports')
);

// Communications module
const Messages = lazy(() => 
  import(/* webpackChunkName: "messages" */ '@/pages/Communications/Messages')
);
const Announcements = lazy(() => 
  import(/* webpackChunkName: "announcements" */ '@/pages/Communications/Announcements')
);

// Documents module
const DocumentsList = lazy(() => 
  import(/* webpackChunkName: "documents" */ '@/pages/Documents/List')
);
const DocumentViewer = lazy(() => 
  import(/* webpackChunkName: "document-viewer" */ '@/pages/Documents/Viewer')
);

// Settings module
const SettingsGeneral = lazy(() => 
  import(/* webpackChunkName: "settings-general" */ '@/pages/Settings/General')
);
const SettingsProfile = lazy(() => 
  import(/* webpackChunkName: "settings-profile" */ '@/pages/Settings/Profile')
);
const SettingsSecurity = lazy(() => 
  import(/* webpackChunkName: "settings-security" */ '@/pages/Settings/Security')
);
const SettingsNotifications = lazy(() => 
  import(/* webpackChunkName: "settings-notifications" */ '@/pages/Settings/Notifications')
);
const SettingsBilling = lazy(() => 
  import(/* webpackChunkName: "settings-billing" */ '@/pages/Settings/Billing')
);
const SettingsIntegrations = lazy(() => 
  import(/* webpackChunkName: "settings-integrations" */ '@/pages/Settings/Integrations')
);

// Admin module
const AdminUsers = lazy(() => 
  import(/* webpackChunkName: "admin-users" */ '@/pages/Admin/Users')
);
const AdminRoles = lazy(() => 
  import(/* webpackChunkName: "admin-roles" */ '@/pages/Admin/Roles')
);
const AdminTenants = lazy(() => 
  import(/* webpackChunkName: "admin-tenants" */ '@/pages/Admin/Tenants')
);
const AdminAuditLog = lazy(() => 
  import(/* webpackChunkName: "admin-audit" */ '@/pages/Admin/AuditLog')
);

// Auth pages
const Login = lazy(() => 
  import(/* webpackChunkName: "login" */ '@/pages/Auth/Login')
);
const Register = lazy(() => 
  import(/* webpackChunkName: "register" */ '@/pages/Auth/Register')
);
const ForgotPassword = lazy(() => 
  import(/* webpackChunkName: "forgot-password" */ '@/pages/Auth/ForgotPassword')
);
const ResetPassword = lazy(() => 
  import(/* webpackChunkName: "reset-password" */ '@/pages/Auth/ResetPassword')
);
const VerifyEmail = lazy(() => 
  import(/* webpackChunkName: "verify-email" */ '@/pages/Auth/VerifyEmail')
);
const TwoFactorAuth = lazy(() => 
  import(/* webpackChunkName: "two-factor" */ '@/pages/Auth/TwoFactorAuth')
);

// Public pages
const Landing = lazy(() => 
  import(/* webpackChunkName: "landing" */ '@/pages/Public/Landing')
);
const Pricing = lazy(() => 
  import(/* webpackChunkName: "pricing" */ '@/pages/Public/Pricing')
);
const Features = lazy(() => 
  import(/* webpackChunkName: "features" */ '@/pages/Public/Features')
);
const About = lazy(() => 
  import(/* webpackChunkName: "about" */ '@/pages/Public/About')
);
const Contact = lazy(() => 
  import(/* webpackChunkName: "contact" */ '@/pages/Public/Contact')
);
const Terms = lazy(() => 
  import(/* webpackChunkName: "terms" */ '@/pages/Public/Terms')
);
const Privacy = lazy(() => 
  import(/* webpackChunkName: "privacy" */ '@/pages/Public/Privacy')
);

// Route configuration type
export interface RouteConfig extends Omit<RouteObject, 'children'> {
  meta?: {
    title?: string;
    description?: string;
    permissions?: string[];
    roles?: UserRole[];
    requiresAuth?: boolean;
    requiresGuest?: boolean;
    layout?: 'dashboard' | 'auth' | 'public' | 'none';
  };
  children?: RouteConfig[];
}

// Lazy boundary wrapper
const LazyBoundary: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Suspense fallback={<PageLoader />}>
    {children}
  </Suspense>
);

// Route configurations
export const routes: RouteConfig[] = [
  // Root redirect
  {
    path: '/',
    element: <Navigate to="/dashboard" replace />,
  },
  
  // Public routes
  {
    path: '/',
    element: <PublicLayout><Outlet /></PublicLayout>,
    children: [
      {
        path: 'landing',
        element: <LazyBoundary><Landing /></LazyBoundary>,
        meta: { title: 'Welcome to LeaseMax', requiresGuest: true },
      },
      {
        path: 'pricing',
        element: <LazyBoundary><Pricing /></LazyBoundary>,
        meta: { title: 'Pricing Plans' },
      },
      {
        path: 'features',
        element: <LazyBoundary><Features /></LazyBoundary>,
        meta: { title: 'Features' },
      },
      {
        path: 'about',
        element: <LazyBoundary><About /></LazyBoundary>,
        meta: { title: 'About Us' },
      },
      {
        path: 'contact',
        element: <LazyBoundary><Contact /></LazyBoundary>,
        meta: { title: 'Contact Us' },
      },
      {
        path: 'terms',
        element: <LazyBoundary><Terms /></LazyBoundary>,
        meta: { title: 'Terms of Service' },
      },
      {
        path: 'privacy',
        element: <LazyBoundary><Privacy /></LazyBoundary>,
        meta: { title: 'Privacy Policy' },
      },
    ],
  },
  
  // Authentication routes
  {
    path: '/auth',
    element: <PublicRoute><AuthLayout><Outlet /></AuthLayout></PublicRoute>,
    children: [
      {
        path: 'login',
        element: <LazyBoundary><Login /></LazyBoundary>,
        meta: { title: 'Login', requiresGuest: true },
      },
      {
        path: 'register',
        element: <LazyBoundary><Register /></LazyBoundary>,
        meta: { title: 'Register', requiresGuest: true },
      },
      {
        path: 'forgot-password',
        element: <LazyBoundary><ForgotPassword /></LazyBoundary>,
        meta: { title: 'Forgot Password', requiresGuest: true },
      },
      {
        path: 'reset-password/:token',
        element: <LazyBoundary><ResetPassword /></LazyBoundary>,
        meta: { title: 'Reset Password', requiresGuest: true },
      },
      {
        path: 'verify-email/:token',
        element: <LazyBoundary><VerifyEmail /></LazyBoundary>,
        meta: { title: 'Verify Email' },
      },
      {
        path: 'two-factor',
        element: <LazyBoundary><TwoFactorAuth /></LazyBoundary>,
        meta: { title: 'Two-Factor Authentication' },
      },
    ],
  },
  
  // Protected routes
  {
    path: '/',
    element: <PrivateRoute><DashboardLayout><Outlet /></DashboardLayout></PrivateRoute>,
    children: [
      // Dashboard
      {
        path: 'dashboard',
        element: <LazyBoundary><Dashboard /></LazyBoundary>,
        meta: { 
          title: 'Dashboard',
          permissions: ['view_dashboard'],
        },
      },
      
      // Properties module
      {
        path: 'properties',
        children: [
          {
            index: true,
            element: <LazyBoundary><PropertiesList /></LazyBoundary>,
            meta: { 
              title: 'Properties',
              permissions: ['view_properties'],
            },
          },
          {
            path: 'new',
            element: (
              <PermissionGuard permissions={['create_properties']}>
                <LazyBoundary><PropertyCreate /></LazyBoundary>
              </PermissionGuard>
            ),
            meta: { 
              title: 'Add Property',
              permissions: ['create_properties'],
            },
          },
          {
            path: ':id',
            element: <LazyBoundary><PropertyDetail /></LazyBoundary>,
            meta: { 
              title: 'Property Details',
              permissions: ['view_properties'],
            },
          },
          {
            path: ':id/edit',
            element: (
              <PermissionGuard permissions={['edit_properties']}>
                <LazyBoundary><PropertyEdit /></LazyBoundary>
              </PermissionGuard>
            ),
            meta: { 
              title: 'Edit Property',
              permissions: ['edit_properties'],
            },
          },
        ],
      },
      
      // Leases module
      {
        path: 'leases',
        children: [
          {
            index: true,
            element: <LazyBoundary><LeasesList /></LazyBoundary>,
            meta: { 
              title: 'Leases',
              permissions: ['view_leases'],
            },
          },
          {
            path: 'new',
            element: (
              <PermissionGuard permissions={['create_leases']}>
                <LazyBoundary><LeaseCreate /></LazyBoundary>
              </PermissionGuard>
            ),
            meta: { 
              title: 'Create Lease',
              permissions: ['create_leases'],
            },
          },
          {
            path: ':id',
            element: <LazyBoundary><LeaseDetail /></LazyBoundary>,
            meta: { 
              title: 'Lease Details',
              permissions: ['view_leases'],
            },
          },
          {
            path: ':id/edit',
            element: (
              <PermissionGuard permissions={['edit_leases']}>
                <LazyBoundary><LeaseEdit /></LazyBoundary>
              </PermissionGuard>
            ),
            meta: { 
              title: 'Edit Lease',
              permissions: ['edit_leases'],
            },
          },
        ],
      },
      
      // Maintenance module
      {
        path: 'maintenance',
        children: [
          {
            index: true,
            element: <LazyBoundary><MaintenanceList /></LazyBoundary>,
            meta: { 
              title: 'Maintenance Requests',
              permissions: ['view_maintenance'],
            },
          },
          {
            path: 'new',
            element: (
              <PermissionGuard permissions={['create_maintenance']}>
                <LazyBoundary><MaintenanceCreate /></LazyBoundary>
              </PermissionGuard>
            ),
            meta: { 
              title: 'Submit Request',
              permissions: ['create_maintenance'],
            },
          },
          {
            path: ':id',
            element: <LazyBoundary><MaintenanceDetail /></LazyBoundary>,
            meta: { 
              title: 'Request Details',
              permissions: ['view_maintenance'],
            },
          },
        ],
      },
      
      // Financial module
      {
        path: 'financial',
        children: [
          {
            index: true,
            element: <LazyBoundary><FinancialDashboard /></LazyBoundary>,
            meta: { 
              title: 'Financial Overview',
              permissions: ['view_financial'],
            },
          },
          {
            path: 'transactions',
            element: <LazyBoundary><TransactionsList /></LazyBoundary>,
            meta: { 
              title: 'Transactions',
              permissions: ['view_transactions'],
            },
          },
          {
            path: 'invoices',
            element: <LazyBoundary><InvoicesList /></LazyBoundary>,
            meta: { 
              title: 'Invoices',
              permissions: ['view_invoices'],
            },
          },
          {
            path: 'payments',
            element: <LazyBoundary><PaymentsList /></LazyBoundary>,
            meta: { 
              title: 'Payments',
              permissions: ['view_payments'],
            },
          },
          {
            path: 'reports',
            element: (
              <RoleGuard roles={[UserRole.OWNER, UserRole.ADMIN, UserRole.MANAGER]}>
                <LazyBoundary><ReportsView /></LazyBoundary>
              </RoleGuard>
            ),
            meta: { 
              title: 'Financial Reports',
              permissions: ['view_reports'],
              roles: [UserRole.OWNER, UserRole.ADMIN, UserRole.MANAGER],
            },
          },
        ],
      },
      
      // Analytics module
      {
        path: 'analytics',
        children: [
          {
            index: true,
            element: (
              <RoleGuard roles={[UserRole.OWNER, UserRole.ADMIN, UserRole.MANAGER]}>
                <LazyBoundary><AnalyticsDashboard /></LazyBoundary>
              </RoleGuard>
            ),
            meta: { 
              title: 'Analytics Dashboard',
              permissions: ['view_analytics'],
              roles: [UserRole.OWNER, UserRole.ADMIN, UserRole.MANAGER],
            },
          },
          {
            path: 'reports',
            element: (
              <RoleGuard roles={[UserRole.OWNER, UserRole.ADMIN]}>
                <LazyBoundary><CustomReports /></LazyBoundary>
              </RoleGuard>
            ),
            meta: { 
              title: 'Custom Reports',
              permissions: ['create_reports'],
              roles: [UserRole.OWNER, UserRole.ADMIN],
            },
          },
        ],
      },
      
      // Communications module
      {
        path: 'communications',
        children: [
          {
            path: 'messages',
            element: <LazyBoundary><Messages /></LazyBoundary>,
            meta: { 
              title: 'Messages',
              permissions: ['view_messages'],
            },
          },
          {
            path: 'announcements',
            element: <LazyBoundary><Announcements /></LazyBoundary>,
            meta: { 
              title: 'Announcements',
              permissions: ['view_announcements'],
            },
          },
        ],
      },
      
      // Documents module
      {
        path: 'documents',
        children: [
          {
            index: true,
            element: <LazyBoundary><DocumentsList /></LazyBoundary>,
            meta: { 
              title: 'Documents',
              permissions: ['view_documents'],
            },
          },
          {
            path: ':id',
            element: <LazyBoundary><DocumentViewer /></LazyBoundary>,
            meta: { 
              title: 'Document Viewer',
              permissions: ['view_documents'],
            },
          },
        ],
      },
      
      // Settings module
      {
        path: 'settings',
        children: [
          {
            index: true,
            element: <Navigate to="/settings/general" replace />,
          },
          {
            path: 'general',
            element: (
              <RoleGuard roles={[UserRole.OWNER, UserRole.ADMIN]}>
                <LazyBoundary><SettingsGeneral /></LazyBoundary>
              </RoleGuard>
            ),
            meta: { 
              title: 'General Settings',
              roles: [UserRole.OWNER, UserRole.ADMIN],
            },
          },
          {
            path: 'profile',
            element: <LazyBoundary><SettingsProfile /></LazyBoundary>,
            meta: { title: 'Profile Settings' },
          },
          {
            path: 'security',
            element: <LazyBoundary><SettingsSecurity /></LazyBoundary>,
            meta: { title: 'Security Settings' },
          },
          {
            path: 'notifications',
            element: <LazyBoundary><SettingsNotifications /></LazyBoundary>,
            meta: { title: 'Notification Preferences' },
          },
          {
            path: 'billing',
            element: (
              <RoleGuard roles={[UserRole.OWNER]}>
                <LazyBoundary><SettingsBilling /></LazyBoundary>
              </RoleGuard>
            ),
            meta: { 
              title: 'Billing & Subscription',
              roles: [UserRole.OWNER],
            },
          },
          {
            path: 'integrations',
            element: (
              <RoleGuard roles={[UserRole.OWNER, UserRole.ADMIN]}>
                <LazyBoundary><SettingsIntegrations /></LazyBoundary>
              </RoleGuard>
            ),
            meta: { 
              title: 'Integrations',
              roles: [UserRole.OWNER, UserRole.ADMIN],
            },
          },
        ],
      },
      
      // Admin module
      {
        path: 'admin',
        element: (
          <RoleGuard roles={[UserRole.SYSTEM_ADMIN, UserRole.OWNER, UserRole.ADMIN]}>
            <Outlet />
          </RoleGuard>
        ),
        children: [
          {
            path: 'users',
            element: <LazyBoundary><AdminUsers /></LazyBoundary>,
            meta: { 
              title: 'User Management',
              permissions: ['manage_users'],
              roles: [UserRole.OWNER, UserRole.ADMIN],
            },
          },
          {
            path: 'roles',
            element: <LazyBoundary><AdminRoles /></LazyBoundary>,
            meta: { 
              title: 'Role Management',
              permissions: ['manage_roles'],
              roles: [UserRole.OWNER, UserRole.ADMIN],
            },
          },
          {
            path: 'tenants',
            element: (
              <RoleGuard roles={[UserRole.SYSTEM_ADMIN]}>
                <LazyBoundary><AdminTenants /></LazyBoundary>
              </RoleGuard>
            ),
            meta: { 
              title: 'Tenant Management',
              roles: [UserRole.SYSTEM_ADMIN],
            },
          },
          {
            path: 'audit-log',
            element: <LazyBoundary><AdminAuditLog /></LazyBoundary>,
            meta: { 
              title: 'Audit Log',
              permissions: ['view_audit_log'],
              roles: [UserRole.SYSTEM_ADMIN, UserRole.OWNER, UserRole.ADMIN],
            },
          },
        ],
      },
    ],
  },
  
  // Error pages
  {
    path: '/403',
    element: <AccessDenied />,
    meta: { title: 'Access Denied' },
  },
  {
    path: '/500',
    element: <ServerError />,
    meta: { title: 'Server Error' },
  },
  {
    path: '*',
    element: <NotFound />,
    meta: { title: 'Page Not Found' },
  },
];

// Route utilities
export const findRouteByPath = (path: string, routeList: RouteConfig[] = routes): RouteConfig | null => {
  for (const route of routeList) {
    if (route.path === path) {
      return route;
    }
    
    if (route.children) {
      const found = findRouteByPath(path, route.children);
      if (found) return found;
    }
  }
  
  return null;
};

export const getRouteMeta = (path: string): RouteConfig['meta'] | null => {
  const route = findRouteByPath(path);
  return route?.meta || null;
};

export const hasRoutePermission = (path: string, userPermissions: string[]): boolean => {
  const meta = getRouteMeta(path);
  
  if (!meta?.permissions) return true;
  
  return meta.permissions.some(permission => userPermissions.includes(permission));
};

export const hasRouteRole = (path: string, userRole: UserRole): boolean => {
  const meta = getRouteMeta(path);
  
  if (!meta?.roles) return true;
  
  return meta.roles.includes(userRole);
};

// Breadcrumb generation
export interface Breadcrumb {
  label: string;
  path: string;
  isActive: boolean;
}

export const generateBreadcrumbs = (pathname: string): Breadcrumb[] => {
  const paths = pathname.split('/').filter(Boolean);
  const breadcrumbs: Breadcrumb[] = [];
  
  let currentPath = '';
  
  paths.forEach((path, index) => {
    currentPath += `/${path}`;
    const route = findRouteByPath(currentPath);
    
    if (route?.meta?.title) {
      breadcrumbs.push({
        label: route.meta.title,
        path: currentPath,
        isActive: index === paths.length - 1,
      });
    }
  });
  
  return breadcrumbs;
};

export default routes;