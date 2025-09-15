// 🟢 WORKING: Main App component with routing and providers

import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from '@mui/material/styles';
import { CssBaseline } from '@mui/material';
import { SnackbarProvider } from 'notistack';
import { QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { Provider } from 'react-redux';

import { store, useAppSelector } from './store';
import { queryClient } from './services/queryClient';
import { lightTheme, darkTheme } from './theme';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { ProtectedRoute } from './components/common/ProtectedRoute';
import { Layout } from './components/layout/Layout';
import { initializeWebVitals } from './utils/webVitals';
import PerformanceMonitor from './utils/PerformanceMonitor';

// Lazy-loaded page imports for better performance
import { lazy } from 'react';
import LazyLoader from './components/common/LazyLoader';

// Authentication pages
const Login = lazy(() => import('./pages/auth/Login').then(module => ({ default: module.Login })));
const Register = lazy(() => import('./pages/auth/Register').then(module => ({ default: module.Register })));

// Main application pages
const Dashboard = lazy(() => import('./pages/dashboard/Dashboard').then(module => ({ default: module.Dashboard })));
const UserSettings = lazy(() => import('./pages/settings/UserSettings').then(module => ({ default: module.UserSettings })));
const SimpleAuditTrail = lazy(() => import('./components/admin/SimpleAuditTrail').then(module => ({ default: module.SimpleAuditTrail })));
const LeaseManagement = lazy(() => import('./pages/leases/LeaseManagement').then(module => ({ default: module.LeaseManagement })));
const MaintenanceModule = lazy(() => import('./pages/maintenance/index').then(module => ({ default: module.MaintenanceModule })));

// Tenant Management pages
const TenantList = lazy(() => import('./pages/tenants/TenantList'));
const TenantProfile = lazy(() => import('./pages/tenants/TenantProfile'));
const TenantOnboarding = lazy(() => import('./pages/tenants/TenantOnboarding'));
const TenantPortal = lazy(() => import('./pages/tenants/TenantPortal'));
const Communications = lazy(() => import('./pages/communications/Communications'));
const UserManagementNew = lazy(() => import('./pages/users/UserManagement'));

const AppContent: React.FC = () => {
  const { theme } = useAppSelector((state) => state.ui);
  
  const currentTheme = theme.mode === 'light' ? lightTheme : darkTheme;

  return (
    <ThemeProvider theme={currentTheme}>
      <CssBaseline />
      <SnackbarProvider
        maxSnack={3}
        anchorOrigin={{
          vertical: 'top',
          horizontal: 'right',
        }}
        autoHideDuration={5000}
      >
        <Router>
          <Routes>
            {/* Public Routes */}
            <Route
              path="/login"
              element={
                <ProtectedRoute requireAuth={false}>
                  <LazyLoader fallbackType="skeleton" skeletonVariant="form">
                    <Login />
                  </LazyLoader>
                </ProtectedRoute>
              }
            />
            <Route
              path="/register"
              element={
                <ProtectedRoute requireAuth={false}>
                  <LazyLoader fallbackType="skeleton" skeletonVariant="form">
                    <Register />
                  </LazyLoader>
                </ProtectedRoute>
              }
            />

            {/* Protected Routes */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <Layout title="Dashboard">
                    <LazyLoader fallbackType="skeleton" skeletonVariant="dashboard">
                      <Dashboard />
                    </LazyLoader>
                  </Layout>
                </ProtectedRoute>
              }
            />

            {/* Placeholder routes for future implementation */}
            <Route
              path="/properties/*"
              element={
                <ProtectedRoute>
                  <Layout title="Properties">
                    <div>Properties - Coming Soon</div>
                  </Layout>
                </ProtectedRoute>
              }
            />
            
            {/* Tenant Management Routes */}
            <Route
              path="/tenants"
              element={
                <ProtectedRoute>
                  <Layout title="Tenants">
                    <LazyLoader fallbackType="skeleton" skeletonVariant="list">
                      <TenantList />
                    </LazyLoader>
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/tenants/onboarding"
              element={
                <ProtectedRoute>
                  <Layout title="Tenant Onboarding">
                    <LazyLoader fallbackType="skeleton" skeletonVariant="form">
                      <TenantOnboarding />
                    </LazyLoader>
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/tenants/portal"
              element={
                <ProtectedRoute>
                  <Layout title="Tenant Portal">
                    <LazyLoader fallbackType="skeleton" skeletonVariant="dashboard">
                      <TenantPortal />
                    </LazyLoader>
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/tenants/:id"
              element={
                <ProtectedRoute>
                  <Layout title="Tenant Profile">
                    <LazyLoader fallbackType="skeleton" skeletonVariant="form">
                      <TenantProfile />
                    </LazyLoader>
                  </Layout>
                </ProtectedRoute>
              }
            />
            
            <Route
              path="/leases/*"
              element={
                <ProtectedRoute>
                  <Layout title="Leases">
                    <LeaseManagement />
                  </Layout>
                </ProtectedRoute>
              }
            />
            
            <Route
              path="/maintenance/*"
              element={
                <ProtectedRoute>
                  <Layout title="Maintenance">
                    <MaintenanceModule />
                  </Layout>
                </ProtectedRoute>
              }
            />
            
            <Route
              path="/reports/*"
              element={
                <ProtectedRoute>
                  <Layout title="Reports">
                    <div>Reports - Coming Soon</div>
                  </Layout>
                </ProtectedRoute>
              }
            />
            
            <Route
              path="/settings/*"
              element={
                <ProtectedRoute>
                  <Layout title="Settings">
                    <UserSettings />
                  </Layout>
                </ProtectedRoute>
              }
            />
            
            {/* Communications Routes */}
            <Route
              path="/communications/*"
              element={
                <ProtectedRoute>
                  <Layout title="Communications">
                    <Communications />
                  </Layout>
                </ProtectedRoute>
              }
            />
            
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute>
                  <Layout title="User Management">
                    <UserManagementNew />
                  </Layout>
                </ProtectedRoute>
              }
            />
            
            <Route
              path="/admin/audit"
              element={
                <ProtectedRoute>
                  <Layout title="Audit Trail">
                    <SimpleAuditTrail />
                  </Layout>
                </ProtectedRoute>
              }
            />

            {/* Redirect root to dashboard */}
            <Route path="/" element={<Navigate to="/dashboard" replace />} />

            {/* Catch all route */}
            <Route
              path="*"
              element={
                <Layout title="Page Not Found">
                  <div>404 - Page Not Found</div>
                </Layout>
              }
            />
          </Routes>
        </Router>
      </SnackbarProvider>
    </ThemeProvider>
  );
};

const App: React.FC = () => {
  // Initialize Web Vitals tracking
  React.useEffect(() => {
    initializeWebVitals({
      enableConsoleReporting: import.meta.env.DEV,
      sampleRate: import.meta.env.PROD ? 0.1 : 1.0, // 10% sampling in production
    });
  }, []);

  return (
    <ErrorBoundary>
      <Provider store={store}>
        <QueryClientProvider client={queryClient}>
          <AppContent />
          {import.meta.env.DEV && <ReactQueryDevtools />}
          <PerformanceMonitor enabled={import.meta.env.DEV} position="bottom-right" />
        </QueryClientProvider>
      </Provider>
    </ErrorBoundary>
  );
};

export default App;