// 🟢 WORKING: Main lease management page with routing

import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Box, Tabs, Tab, useTheme } from '@mui/material';
import {
  Dashboard,
  Assignment,
  Description,
  Person,
  Refresh,
  Payment,
  Description as DocumentIcon,
  Report
} from '@mui/icons-material';
import { LeaseDashboard } from '@/components/leases/LeaseDashboard';
import { ApplicationWorkflow } from '@/components/leases/applications/ApplicationWorkflow';
import { LeaseAgreementBuilder } from '@/components/leases/documents/LeaseAgreementBuilder';
import { TenantPortal } from '@/components/leases/tenant/TenantPortal';

export const LeaseManagement: React.FC = () => {
  return (
    <Box>
      <Routes>
        <Route path="/" element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<LeaseDashboard />} />
        <Route path="applications/*" element={<ApplicationRoutes />} />
        <Route path="documents/*" element={<DocumentRoutes />} />
        <Route path="tenant/:leaseId" element={<TenantPortalRoute />} />
        <Route path="*" element={<Navigate to="dashboard" replace />} />
      </Routes>
    </Box>
  );
};

const ApplicationRoutes: React.FC = () => {
  return (
    <Routes>
      <Route path="/" element={<div>Application List - Coming Soon</div>} />
      <Route path="new" element={<ApplicationWorkflow />} />
      <Route path=":id" element={<div>Application Details - Coming Soon</div>} />
    </Routes>
  );
};

const DocumentRoutes: React.FC = () => {
  return (
    <Routes>
      <Route path="/" element={<div>Document List - Coming Soon</div>} />
      <Route path="builder" element={<LeaseAgreementBuilder />} />
      <Route path=":id" element={<div>Document Details - Coming Soon</div>} />
    </Routes>
  );
};

const TenantPortalRoute: React.FC = () => {
  // This would get the leaseId from the URL params
  const leaseId = 1; // Mock lease ID for now
  
  return <TenantPortal leaseId={leaseId} />;
};