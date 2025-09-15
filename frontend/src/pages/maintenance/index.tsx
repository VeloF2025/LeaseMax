// 🟢 WORKING: Main Maintenance Module Router for Phase 5 Sprint 3
// Central routing hub for all maintenance functionality with comprehensive pages

import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Box, Container } from '@mui/material';

import MaintenanceDashboard from './MaintenanceDashboard';
import MaintenanceRequestList from './MaintenanceRequestList';
import CreateMaintenanceRequest from './CreateMaintenanceRequest';
import WorkOrderDetail from './WorkOrderDetail';
import WorkOrderManagement from './WorkOrderManagement';
import MaintenanceRequestForm from './MaintenanceRequestForm';
import VendorPortal from './VendorPortal';

export const MaintenanceModule: React.FC = () => {
  return (
    <Box sx={{ flexGrow: 1 }}>
      <Routes>
        {/* Main dashboard */}
        <Route index element={<MaintenanceDashboard />} />
        
        {/* Maintenance requests */}
        <Route path="requests" element={<MaintenanceRequestList />} />
        <Route path="requests/new" element={<CreateMaintenanceRequest mode="admin" />} />
        <Route path="requests/new/tenant" element={<CreateMaintenanceRequest mode="tenant" />} />
        <Route path="requests/:id" element={<MaintenanceRequestForm />} />
        
        {/* Work orders */}
        <Route path="work-orders" element={<WorkOrderManagement />} />
        <Route path="work-orders/:id" element={<WorkOrderDetail />} />
        
        {/* Vendor portal */}
        <Route path="vendors" element={<VendorPortal />} />
        
        {/* Redirect maintenance root to dashboard */}
        <Route path="" element={<Navigate to="" replace />} />
        
        {/* 404 for maintenance routes */}
        <Route path="*" element={
          <Container>
            <Box sx={{ textAlign: 'center', py: 8 }}>
              <h2>Maintenance Page Not Found</h2>
              <p>The maintenance page you're looking for doesn't exist.</p>
            </Box>
          </Container>
        } />
      </Routes>
    </Box>
  );
};

export default MaintenanceModule;

// Export individual components for direct use
export {
  MaintenanceDashboard,
  MaintenanceRequestList,
  CreateMaintenanceRequest,
  WorkOrderDetail,
  WorkOrderManagement,
  VendorPortal
};