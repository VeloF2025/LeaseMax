// 🟢 WORKING: Application sidebar navigation

import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Box,
  Divider,
  Collapse,
  Typography,
} from '@mui/material';
import {
  Dashboard,
  Business,
  People,
  Assignment,
  Build,
  Assessment,
  ExpandLess,
  ExpandMore,
  Home,
  Apartment,
  Person,
  Description,
  Settings,
  PersonAdd,
  AccountBox,
  Message,
  AdminPanelSettings
} from '@mui/icons-material';
// import { useAppSelector } from '@/store';
import type { NavItem } from '@/types';

const DRAWER_WIDTH = 280;

const navigationItems: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: Dashboard,
    path: '/dashboard',
  },
  {
    id: 'properties',
    label: 'Properties',
    icon: Business,
    path: '/properties',
    children: [
      { id: 'properties-list', label: 'All Properties', icon: Home, path: '/properties' },
      { id: 'properties-units', label: 'Units', icon: Apartment, path: '/properties/units' },
    ],
  },
  {
    id: 'tenants',
    label: 'Tenants',
    icon: People,
    path: '/tenants',
    children: [
      { id: 'tenants-list', label: 'All Tenants', icon: Person, path: '/tenants' },
      { id: 'tenants-onboarding', label: 'Onboarding', icon: PersonAdd, path: '/tenants/onboarding' },
      { id: 'tenants-portal', label: 'Tenant Portal', icon: AccountBox, path: '/tenants/portal' },
    ],
  },
  {
    id: 'leases',
    label: 'Leases',
    icon: Assignment,
    path: '/leases',
  },
  {
    id: 'maintenance',
    label: 'Maintenance',
    icon: Build,
    path: '/maintenance',
  },
  {
    id: 'communications',
    label: 'Communications',
    icon: Message,
    path: '/communications',
  },
  {
    id: 'reports',
    label: 'Reports',
    icon: Assessment,
    path: '/reports',
  },
];

const settingsItems: NavItem[] = [
  {
    id: 'admin',
    label: 'Administration',
    icon: AdminPanelSettings,
    path: '/admin',
    children: [
      { id: 'admin-users', label: 'User Management', icon: People, path: '/admin/users' },
      { id: 'admin-audit', label: 'Audit Trail', icon: Assessment, path: '/admin/audit' },
    ],
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: Settings,
    path: '/settings',
  },
];

interface SidebarProps {
  open: boolean;
  onClose: () => void;
  variant?: 'permanent' | 'persistent' | 'temporary';
}

export const Sidebar: React.FC<SidebarProps> = ({
  open,
  onClose,
  variant = 'permanent',
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  // const { sidebarOpen } = useAppSelector((state) => state.ui);
  
  const [expandedItems, setExpandedItems] = React.useState<string[]>(['properties', 'tenants', 'admin']);

  const handleItemClick = (item: NavItem) => {
    if (item.children) {
      handleToggleExpand(item.id);
    } else {
      navigate(item.path);
      if (variant === 'temporary') {
        onClose();
      }
    }
  };

  const handleToggleExpand = (itemId: string) => {
    setExpandedItems((prev) =>
      prev.includes(itemId)
        ? prev.filter((id) => id !== itemId)
        : [...prev, itemId]
    );
  };

  const isActive = (path: string) => {
    return location.pathname === path || location.pathname.startsWith(path + '/');
  };

  const renderNavItem = (item: NavItem, level = 0) => {
    const hasChildren = item.children && item.children.length > 0;
    const isExpanded = expandedItems.includes(item.id);
    const active = isActive(item.path);

    return (
      <React.Fragment key={item.id}>
        <ListItem disablePadding>
          <ListItemButton
            onClick={() => handleItemClick(item)}
            selected={active && !hasChildren}
            sx={{
              pl: 2 + level * 2,
              minHeight: 48,
              '&.Mui-selected': {
                bgcolor: 'primary.main',
                color: 'primary.contrastText',
                '&:hover': {
                  bgcolor: 'primary.dark',
                },
                '& .MuiListItemIcon-root': {
                  color: 'primary.contrastText',
                },
              },
            }}
          >
            <ListItemIcon
              sx={{
                minWidth: 40,
                color: active && !hasChildren ? 'inherit' : 'text.secondary',
              }}
            >
              <item.icon />
            </ListItemIcon>
            <ListItemText
              primary={item.label}
              primaryTypographyProps={{
                fontSize: '0.875rem',
                fontWeight: active && !hasChildren ? 600 : 400,
              }}
            />
            {hasChildren && (isExpanded ? <ExpandLess /> : <ExpandMore />)}
          </ListItemButton>
        </ListItem>

        {hasChildren && (
          <Collapse in={isExpanded} timeout="auto" unmountOnExit>
            <List disablePadding>
              {item.children!.map((child) => renderNavItem(child, level + 1))}
            </List>
          </Collapse>
        )}
      </React.Fragment>
    );
  };

  const drawerContent = (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <Toolbar>
        <Typography variant="h6" noWrap component="div" sx={{ fontWeight: 600 }}>
          LeaseMax
        </Typography>
      </Toolbar>

      <Divider />

      <Box sx={{ flex: 1, overflow: 'auto' }}>
        <List>
          {navigationItems.map((item) => renderNavItem(item))}
        </List>
      </Box>

      <Divider />

      <List>
        {settingsItems.map((item) => renderNavItem(item))}
      </List>
    </Box>
  );

  return (
    <Drawer
      variant={variant}
      open={open}
      onClose={onClose}
      sx={{
        width: DRAWER_WIDTH,
        flexShrink: 0,
        '& .MuiDrawer-paper': {
          width: DRAWER_WIDTH,
          boxSizing: 'border-box',
        },
      }}
    >
      {drawerContent}
    </Drawer>
  );
};