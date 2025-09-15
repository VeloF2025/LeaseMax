/**
 * Sidebar Navigation Component
 * Collapsible sidebar with role-based menu items
 */

import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Box,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Collapse,
  Typography,
  Divider,
  Tooltip,
} from '@mui/material';
import {
  Dashboard as DashboardIcon,
  Home as HomeIcon,
  Assignment as LeaseIcon,
  Build as MaintenanceIcon,
  AttachMoney as FinancialIcon,
  Message as MessageIcon,
  BarChart as AnalyticsIcon,
  People as PeopleIcon,
  Business as VendorIcon,
  Settings as SettingsIcon,
  ExpandLess,
  ExpandMore,
  FolderOpen as DocumentsIcon,
} from '@mui/icons-material';
import { useAppSelector } from '@/store/hooks';
import { selectUserRole, selectHasPermission } from '@/store/slices/authSlice';
import { UserRole } from '@/types/auth.types';

interface MenuItem {
  id: string;
  title: string;
  icon: React.ReactNode;
  path?: string;
  permission?: string;
  roles?: UserRole[];
  children?: MenuItem[];
}

interface SidebarProps {
  collapsed?: boolean;
}

const menuItems: MenuItem[] = [
  {
    id: 'dashboard',
    title: 'Dashboard',
    icon: <DashboardIcon />,
    path: '/dashboard',
  },
  {
    id: 'properties',
    title: 'Properties',
    icon: <HomeIcon />,
    path: '/properties',
    permission: 'view_properties',
  },
  {
    id: 'leases',
    title: 'Leases',
    icon: <LeaseIcon />,
    permission: 'view_leases',
    children: [
      {
        id: 'active-leases',
        title: 'Active Leases',
        icon: null,
        path: '/leases/active',
      },
      {
        id: 'applications',
        title: 'Applications',
        icon: null,
        path: '/leases/applications',
      },
      {
        id: 'renewals',
        title: 'Renewals',
        icon: null,
        path: '/leases/renewals',
      },
    ],
  },
  {
    id: 'maintenance',
    title: 'Maintenance',
    icon: <MaintenanceIcon />,
    permission: 'view_maintenance',
    children: [
      {
        id: 'requests',
        title: 'Requests',
        icon: null,
        path: '/maintenance/requests',
      },
      {
        id: 'work-orders',
        title: 'Work Orders',
        icon: null,
        path: '/maintenance/work-orders',
      },
      {
        id: 'inspections',
        title: 'Inspections',
        icon: null,
        path: '/maintenance/inspections',
      },
    ],
  },
  {
    id: 'financial',
    title: 'Financial',
    icon: <FinancialIcon />,
    permission: 'view_financial',
    children: [
      {
        id: 'transactions',
        title: 'Transactions',
        icon: null,
        path: '/financial/transactions',
      },
      {
        id: 'invoices',
        title: 'Invoices',
        icon: null,
        path: '/financial/invoices',
      },
      {
        id: 'payments',
        title: 'Payments',
        icon: null,
        path: '/financial/payments',
      },
      {
        id: 'reports',
        title: 'Reports',
        icon: null,
        path: '/financial/reports',
      },
    ],
  },
  {
    id: 'tenants',
    title: 'Tenants',
    icon: <PeopleIcon />,
    path: '/tenants',
    permission: 'view_tenants',
  },
  {
    id: 'vendors',
    title: 'Vendors',
    icon: <VendorIcon />,
    path: '/vendors',
    permission: 'view_vendors',
    roles: [UserRole.PROPERTY_MANAGER, UserRole.SUPER_ADMIN],
  },
  {
    id: 'communications',
    title: 'Communications',
    icon: <MessageIcon />,
    path: '/communications',
    permission: 'view_communications',
  },
  {
    id: 'documents',
    title: 'Documents',
    icon: <DocumentsIcon />,
    path: '/documents',
    permission: 'view_documents',
  },
  {
    id: 'analytics',
    title: 'Analytics',
    icon: <AnalyticsIcon />,
    path: '/analytics',
    permission: 'view_analytics',
    roles: [UserRole.PROPERTY_MANAGER, UserRole.SUPER_ADMIN, UserRole.OWNER],
  },
  {
    id: 'settings',
    title: 'Settings',
    icon: <SettingsIcon />,
    path: '/settings',
    roles: [UserRole.PROPERTY_MANAGER, UserRole.SUPER_ADMIN],
  },
];

const Sidebar: React.FC<SidebarProps> = ({ collapsed = false }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const userRole = useAppSelector(selectUserRole);
  
  const [openItems, setOpenItems] = React.useState<string[]>([]);
  
  const handleToggle = (itemId: string) => {
    setOpenItems((prev) =>
      prev.includes(itemId)
        ? prev.filter((id) => id !== itemId)
        : [...prev, itemId]
    );
  };
  
  const handleNavigate = (path: string) => {
    navigate(path);
  };
  
  const isItemVisible = (item: MenuItem): boolean => {
    // Check role-based access
    if (item.roles && userRole && !item.roles.includes(userRole)) {
      return false;
    }
    
    // Check permission-based access
    if (item.permission) {
      // This would need to be implemented based on your permission system
      // For now, we'll show all items with permissions
      return true;
    }
    
    return true;
  };
  
  const isItemActive = (item: MenuItem): boolean => {
    if (item.path) {
      return location.pathname === item.path || location.pathname.startsWith(item.path + '/');
    }
    if (item.children) {
      return item.children.some(child => isItemActive(child));
    }
    return false;
  };
  
  const renderMenuItem = (item: MenuItem, depth = 0) => {
    if (!isItemVisible(item)) {
      return null;
    }
    
    const hasChildren = item.children && item.children.length > 0;
    const isOpen = openItems.includes(item.id);
    const isActive = isItemActive(item);
    
    const listItem = (
      <ListItem key={item.id} disablePadding sx={{ display: 'block' }}>
        <ListItemButton
          onClick={() => {
            if (hasChildren) {
              handleToggle(item.id);
            } else if (item.path) {
              handleNavigate(item.path);
            }
          }}
          selected={isActive}
          sx={{
            minHeight: 48,
            justifyContent: collapsed ? 'center' : 'initial',
            px: 2.5,
            pl: depth > 0 ? 4 : 2.5,
          }}
        >
          {item.icon && (
            <ListItemIcon
              sx={{
                minWidth: 0,
                mr: collapsed ? 0 : 3,
                justifyContent: 'center',
                color: isActive ? 'primary.main' : 'inherit',
              }}
            >
              {item.icon}
            </ListItemIcon>
          )}
          {!collapsed && (
            <>
              <ListItemText
                primary={item.title}
                primaryTypographyProps={{
                  fontSize: depth > 0 ? '0.875rem' : '0.938rem',
                  fontWeight: isActive ? 600 : 400,
                }}
              />
              {hasChildren && (isOpen ? <ExpandLess /> : <ExpandMore />)}
            </>
          )}
        </ListItemButton>
      </ListItem>
    );
    
    if (collapsed && item.icon) {
      return (
        <Tooltip key={item.id} title={item.title} placement="right">
          {listItem}
        </Tooltip>
      );
    }
    
    return (
      <React.Fragment key={item.id}>
        {listItem}
        {hasChildren && !collapsed && (
          <Collapse in={isOpen} timeout="auto" unmountOnExit>
            <List component="div" disablePadding>
              {item.children!.map((child) => renderMenuItem(child, depth + 1))}
            </List>
          </Collapse>
        )}
      </React.Fragment>
    );
  };
  
  return (
    <Box sx={{ overflow: 'auto', height: '100%' }}>
      {/* Logo/Brand */}
      <Box
        sx={{
          p: 2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: collapsed ? 'center' : 'flex-start',
        }}
      >
        {collapsed ? (
          <Typography variant="h6" fontWeight={700}>
            L
          </Typography>
        ) : (
          <Typography variant="h5" fontWeight={700} color="primary">
            LeaseMax
          </Typography>
        )}
      </Box>
      
      <Divider />
      
      {/* Navigation Menu */}
      <List>
        {menuItems.map((item) => renderMenuItem(item))}
      </List>
    </Box>
  );
};

export default Sidebar;