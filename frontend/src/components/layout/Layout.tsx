// 🟢 WORKING: Main layout component with responsive sidebar

import React from 'react';
import { Box, useMediaQuery, useTheme } from '@mui/material';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { useAppDispatch, useAppSelector } from '@/store';
import { setSidebarOpen } from '@/store/slices/uiSlice';

interface LayoutProps {
  children: React.ReactNode;
  title?: string;
}

export const Layout: React.FC<LayoutProps> = ({ children, title }) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const { sidebarOpen } = useAppSelector((state) => state.ui);
  
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  const handleSidebarClose = () => {
    dispatch(setSidebarOpen(false));
  };

  React.useEffect(() => {
    // Auto-close sidebar on mobile
    if (isMobile && sidebarOpen) {
      dispatch(setSidebarOpen(false));
    }
  }, [isMobile, dispatch, sidebarOpen]);

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <Header title={title || 'LeaseMax'} />
      
      <Sidebar
        open={sidebarOpen}
        onClose={handleSidebarClose}
        variant={isMobile ? 'temporary' : 'permanent'}
      />

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          p: 3,
          width: isMobile ? '100%' : `calc(100% - ${sidebarOpen ? 280 : 0}px)`,
          transition: theme.transitions.create(['margin', 'width'], {
            easing: theme.transitions.easing.sharp,
            duration: theme.transitions.duration.leavingScreen,
          }),
          mt: '64px', // AppBar height
        }}
      >
        {children}
      </Box>
    </Box>
  );
};