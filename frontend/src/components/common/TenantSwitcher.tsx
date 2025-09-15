// 🟢 WORKING: Tenant switching component for multi-tenant support

import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Menu,
  MenuItem,
  ListItemText,
  ListItemIcon,
  Divider,
  Typography,
  Chip,
  CircularProgress,
} from '@mui/material';
import {
  Business,
  KeyboardArrowDown,
  Check,
} from '@mui/icons-material';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useSnackbar } from 'notistack';

import { useAuth } from '@/hooks/auth/useAuth';
import { useAppDispatch } from '@/store';
import { switchTenant, getUserTenants, setCurrentTenant } from '@/store/slices/authSlice';
import type { Tenant } from '@/types';

export const TenantSwitcher: React.FC = () => {
  const dispatch = useAppDispatch();
  const { currentTenant, availableTenants, user } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [isOpen, setIsOpen] = useState(false);

  // Fetch user tenants on mount
  const { data: tenants, isLoading } = useQuery({
    queryKey: ['user', 'tenants'],
    queryFn: async () => {
      const result = await dispatch(getUserTenants()).unwrap();
      return result;
    },
    enabled: !!user,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Switch tenant mutation
  const switchTenantMutation = useMutation({
    mutationFn: async (tenantId: number) => {
      const result = await dispatch(switchTenant(tenantId)).unwrap();
      return result;
    },
    onSuccess: (tenant: Tenant) => {
      enqueueSnackbar(`Switched to ${tenant.name}`, { variant: 'success' });
      setIsOpen(false);
      setAnchorEl(null);
      
      // Refresh any cached data that might be tenant-specific
      // This would typically trigger a reload of dashboard data, etc.
      window.location.reload();
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to switch tenant', { variant: 'error' });
    },
  });

  const handleClick = (event: React.MouseEvent<HTMLElement>) => {
    if (availableTenants.length > 1) {
      setAnchorEl(event.currentTarget);
      setIsOpen(true);
    }
  };

  const handleClose = () => {
    setAnchorEl(null);
    setIsOpen(false);
  };

  const handleTenantSelect = (tenant: Tenant) => {
    if (tenant.id !== currentTenant?.id) {
      switchTenantMutation.mutate(tenant.id);
    } else {
      handleClose();
    }
  };

  // Don't render if user has no tenants or only one tenant
  if (!user || isLoading || availableTenants.length <= 1) {
    return null;
  }

  return (
    <Box>
      <Button
        variant="outlined"
        startIcon={<Business />}
        endIcon={<KeyboardArrowDown />}
        onClick={handleClick}
        disabled={switchTenantMutation.isPending}
        sx={{
          color: 'inherit',
          borderColor: 'rgba(255, 255, 255, 0.3)',
          '&:hover': {
            borderColor: 'rgba(255, 255, 255, 0.5)',
            backgroundColor: 'rgba(255, 255, 255, 0.1)',
          },
        }}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
          <Typography variant="body2" sx={{ lineHeight: 1.2 }}>
            {currentTenant?.name || 'Select Tenant'}
          </Typography>
          {currentTenant && (
            <Typography variant="caption" sx={{ opacity: 0.7, lineHeight: 1 }}>
              {currentTenant.slug}
            </Typography>
          )}
        </Box>
        {switchTenantMutation.isPending && (
          <CircularProgress size={16} sx={{ ml: 1 }} />
        )}
      </Button>

      <Menu
        anchorEl={anchorEl}
        open={isOpen}
        onClose={handleClose}
        transformOrigin={{ horizontal: 'left', vertical: 'top' }}
        anchorOrigin={{ horizontal: 'left', vertical: 'bottom' }}
        PaperProps={{
          sx: { minWidth: 280, maxWidth: 400 }
        }}
      >
        <Box sx={{ p: 1 }}>
          <Typography variant="subtitle2" color="text.secondary" sx={{ px: 1 }}>
            Switch Organization
          </Typography>
        </Box>
        <Divider />
        
        {availableTenants.map((tenant) => (
          <MenuItem
            key={tenant.id}
            onClick={() => handleTenantSelect(tenant)}
            disabled={switchTenantMutation.isPending}
            sx={{
              py: 1.5,
              px: 2,
              '&:hover': {
                backgroundColor: 'action.hover',
              },
            }}
          >
            <ListItemIcon sx={{ minWidth: 32 }}>
              {tenant.id === currentTenant?.id ? (
                <Check color="primary" />
              ) : (
                <Business />
              )}
            </ListItemIcon>
            
            <ListItemText
              primary={
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Typography variant="body2" fontWeight={tenant.id === currentTenant?.id ? 600 : 400}>
                    {tenant.name}
                  </Typography>
                  {tenant.id === currentTenant?.id && (
                    <Chip
                      label="Current"
                      size="small"
                      color="primary"
                      variant="filled"
                      sx={{ height: 20, fontSize: '0.7rem' }}
                    />
                  )}
                </Box>
              }
              secondary={
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    {tenant.slug}
                  </Typography>
                  {!tenant.isActive && (
                    <Typography variant="caption" color="warning.main" sx={{ ml: 1 }}>
                      (Inactive)
                    </Typography>
                  )}
                </Box>
              }
            />
          </MenuItem>
        ))}
        
        {availableTenants.length === 0 && (
          <MenuItem disabled>
            <ListItemText
              primary={
                <Typography variant="body2" color="text.secondary">
                  No organizations available
                </Typography>
              }
            />
          </MenuItem>
        )}
      </Menu>
    </Box>
  );
};