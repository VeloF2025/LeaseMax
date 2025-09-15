// 🟢 WORKING: User management admin panel with search and filtering

import React, { useState, useMemo } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  TextField,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  Avatar,
  IconButton,
  Menu,
  MenuItem as MenuItemAction,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Alert,
  Pagination,
  Grid,
  Switch,
  FormControlLabel,
  Tooltip,
} from '@mui/material';
import {
  Search,
  Add,
  MoreVert,
  Edit,
  Delete,
  Block,
  CheckCircle,
  Email,
  Refresh,
  FilterList,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSnackbar } from 'notistack';
import { format } from 'date-fns';

import { authApi } from '@/services/api/authApi';
import { useAuth } from '@/hooks/auth/useAuth';
import { RoleGuard } from '@/components/auth/RoleGuard';
import { UserInvitation } from '@/components/admin/UserInvitation';
import type { User, UserRole } from '@/types';

interface UserFilters {
  search: string;
  role: string;
  isActive: string;
  page: number;
  limit: number;
}

export const UserManagement: React.FC = () => {
  const { user: currentUser } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const queryClient = useQueryClient();

  const [filters, setFilters] = useState<UserFilters>({
    search: '',
    role: 'all',
    isActive: 'all',
    page: 1,
    limit: 10,
  });

  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [actionAnchorEl, setActionAnchorEl] = useState<null | HTMLElement>(null);
  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean;
    title: string;
    message: string;
    action: () => void;
  }>({
    open: false,
    title: '',
    message: '',
    action: () => {},
  });
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);

  // Fetch users query
  const { data: usersData, isLoading, error } = useQuery({
    queryKey: ['users', filters],
    queryFn: () => authApi.getUsers({
      page: filters.page,
      limit: filters.limit,
      search: filters.search || undefined,
      role: filters.role !== 'all' ? filters.role : undefined,
      isActive: filters.isActive !== 'all' ? filters.isActive === 'true' : undefined,
    }),
    enabled: !!currentUser,
    staleTime: 30000, // 30 seconds
  });

  // Update user status mutation
  const updateUserStatusMutation = useMutation({
    mutationFn: ({ userId, isActive }: { userId: number; isActive: boolean }) =>
      authApi.updateUserStatus(userId, isActive),
    onSuccess: (updatedUser) => {
      enqueueSnackbar(
        `User ${updatedUser.isActive ? 'activated' : 'deactivated'} successfully`,
        { variant: 'success' }
      );
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to update user status', { variant: 'error' });
    },
  });

  // Update user role mutation
  const updateUserRoleMutation = useMutation({
    mutationFn: ({ userId, role }: { userId: number; role: string }) =>
      authApi.updateUserRole(userId, role),
    onSuccess: (updatedUser) => {
      enqueueSnackbar(`User role updated to ${updatedUser.role}`, { variant: 'success' });
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to update user role', { variant: 'error' });
    },
  });

  // Delete user mutation
  const deleteUserMutation = useMutation({
    mutationFn: (userId: number) => authApi.deleteUser(userId),
    onSuccess: () => {
      enqueueSnackbar('User deleted successfully', { variant: 'success' });
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to delete user', { variant: 'error' });
    },
  });

  const handleFilterChange = (key: keyof UserFilters, value: string | number) => {
    setFilters(prev => ({
      ...prev,
      [key]: value,
      page: key !== 'page' ? 1 : value, // Reset page when other filters change
    }));
  };

  const handleSearch = (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value;
    handleFilterChange('search', value);
  };

  const handleActionClick = (event: React.MouseEvent<HTMLElement>, user: User) => {
    setSelectedUser(user);
    setActionAnchorEl(event.currentTarget);
  };

  const handleActionClose = () => {
    setActionAnchorEl(null);
    setSelectedUser(null);
  };

  const handleToggleUserStatus = () => {
    if (!selectedUser) return;
    
    setConfirmDialog({
      open: true,
      title: `${selectedUser.isActive ? 'Deactivate' : 'Activate'} User`,
      message: `Are you sure you want to ${selectedUser.isActive ? 'deactivate' : 'activate'} ${selectedUser.firstName} ${selectedUser.lastName}?`,
      action: () => {
        updateUserStatusMutation.mutate({
          userId: selectedUser.id,
          isActive: !selectedUser.isActive,
        });
        handleActionClose();
      },
    });
  };

  const handleDeleteUser = () => {
    if (!selectedUser) return;
    
    setConfirmDialog({
      open: true,
      title: 'Delete User',
      message: `Are you sure you want to permanently delete ${selectedUser.firstName} ${selectedUser.lastName}? This action cannot be undone.`,
      action: () => {
        deleteUserMutation.mutate(selectedUser.id);
        handleActionClose();
      },
    });
  };

  const getRoleChipColor = (role: UserRole) => {
    switch (role) {
      case 'admin': return 'error';
      case 'manager': return 'warning';
      case 'agent': return 'info';
      case 'tenant': return 'default';
      default: return 'default';
    }
  };

  const canManageUser = (user: User) => {
    if (currentUser?.role === 'admin') return true;
    if (currentUser?.role === 'manager') {
      return ['agent', 'tenant'].includes(user.role);
    }
    return false;
  };

  if (error) {
    return (
      <Alert severity="error">
        Failed to load users. Please try again later.
      </Alert>
    );
  }

  return (
    <RoleGuard allowedRoles={['admin', 'manager']}>
      <Box>
        <Box sx={{ display: 'flex', justifyContent: 'between', alignItems: 'center', mb: 3 }}>
          <Typography variant="h4" component="h1">
            User Management
          </Typography>
          <Button
            variant="contained"
            startIcon={<Add />}
            onClick={() => setInviteDialogOpen(true)}
          >
            Invite User
          </Button>
        </Box>

        <Card sx={{ mb: 3 }}>
          <CardContent>
            <Grid container spacing={2} alignItems="center">
              <Grid item xs={12} md={4}>
                <TextField
                  fullWidth
                  placeholder="Search users..."
                  value={filters.search}
                  onChange={handleSearch}
                  InputProps={{
                    startAdornment: <Search sx={{ mr: 1, color: 'action.active' }} />,
                  }}
                />
              </Grid>

              <Grid item xs={12} sm={6} md={2}>
                <FormControl fullWidth>
                  <InputLabel>Role</InputLabel>
                  <Select
                    value={filters.role}
                    label="Role"
                    onChange={(e) => handleFilterChange('role', e.target.value)}
                  >
                    <MenuItem value="all">All Roles</MenuItem>
                    <MenuItem value="admin">Admin</MenuItem>
                    <MenuItem value="manager">Manager</MenuItem>
                    <MenuItem value="agent">Agent</MenuItem>
                    <MenuItem value="tenant">Tenant</MenuItem>
                  </Select>
                </FormControl>
              </Grid>

              <Grid item xs={12} sm={6} md={2}>
                <FormControl fullWidth>
                  <InputLabel>Status</InputLabel>
                  <Select
                    value={filters.isActive}
                    label="Status"
                    onChange={(e) => handleFilterChange('isActive', e.target.value)}
                  >
                    <MenuItem value="all">All Status</MenuItem>
                    <MenuItem value="true">Active</MenuItem>
                    <MenuItem value="false">Inactive</MenuItem>
                  </Select>
                </FormControl>
              </Grid>

              <Grid item xs={12} sm={6} md={2}>
                <FormControl fullWidth>
                  <InputLabel>Per Page</InputLabel>
                  <Select
                    value={filters.limit}
                    label="Per Page"
                    onChange={(e) => handleFilterChange('limit', Number(e.target.value))}
                  >
                    <MenuItem value={5}>5</MenuItem>
                    <MenuItem value={10}>10</MenuItem>
                    <MenuItem value={25}>25</MenuItem>
                    <MenuItem value={50}>50</MenuItem>
                  </Select>
                </FormControl>
              </Grid>

              <Grid item xs={12} sm={6} md={2}>
                <Button
                  variant="outlined"
                  fullWidth
                  startIcon={<Refresh />}
                  onClick={() => queryClient.invalidateQueries({ queryKey: ['users'] })}
                  disabled={isLoading}
                >
                  Refresh
                </Button>
              </Grid>
            </Grid>
          </CardContent>
        </Card>

        <Card>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>User</TableCell>
                  <TableCell>Role</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Last Login</TableCell>
                  <TableCell>Date Joined</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: filters.limit }).map((_, index) => (
                    <TableRow key={index}>
                      <TableCell colSpan={6}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                          <div style={{ width: 40, height: 40, borderRadius: '50%', backgroundColor: '#f0f0f0' }} />
                          <div style={{ width: 200, height: 20, backgroundColor: '#f0f0f0', borderRadius: 4 }} />
                        </Box>
                      </TableCell>
                    </TableRow>
                  ))
                ) : usersData?.results?.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} align="center" sx={{ py: 4 }}>
                      <Typography color="text.secondary">
                        No users found matching your criteria
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  usersData?.results?.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                          <Avatar src={user.avatar || undefined} sx={{ width: 40, height: 40 }}>
                            {user.firstName?.[0]}{user.lastName?.[0]}
                          </Avatar>
                          <Box>
                            <Typography variant="body2" fontWeight="medium">
                              {user.firstName} {user.lastName}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {user.email}
                            </Typography>
                          </Box>
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={user.role.toUpperCase()}
                          size="small"
                          color={getRoleChipColor(user.role)}
                          variant="outlined"
                        />
                      </TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          {user.isActive ? (
                            <CheckCircle color="success" fontSize="small" />
                          ) : (
                            <Block color="error" fontSize="small" />
                          )}
                          <Typography variant="body2">
                            {user.isActive ? 'Active' : 'Inactive'}
                          </Typography>
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">
                          {user.lastLogin 
                            ? format(new Date(user.lastLogin), 'MMM dd, yyyy')
                            : 'Never'
                          }
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">
                          {format(new Date(user.dateJoined), 'MMM dd, yyyy')}
                        </Typography>
                      </TableCell>
                      <TableCell align="right">
                        {canManageUser(user) && user.id !== currentUser?.id && (
                          <IconButton
                            onClick={(e) => handleActionClick(e, user)}
                            size="small"
                          >
                            <MoreVert />
                          </IconButton>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>

          {usersData && usersData.count > filters.limit && (
            <Box sx={{ display: 'flex', justifyContent: 'center', p: 2 }}>
              <Pagination
                count={Math.ceil(usersData.count / filters.limit)}
                page={filters.page}
                onChange={(_, page) => handleFilterChange('page', page)}
                color="primary"
              />
            </Box>
          )}
        </Card>

        {/* Action Menu */}
        <Menu
          anchorEl={actionAnchorEl}
          open={Boolean(actionAnchorEl)}
          onClose={handleActionClose}
        >
          <MenuItemAction onClick={handleToggleUserStatus}>
            {selectedUser?.isActive ? <Block sx={{ mr: 1 }} /> : <CheckCircle sx={{ mr: 1 }} />}
            {selectedUser?.isActive ? 'Deactivate' : 'Activate'}
          </MenuItemAction>
          <MenuItemAction onClick={handleDeleteUser} sx={{ color: 'error.main' }}>
            <Delete sx={{ mr: 1 }} />
            Delete User
          </MenuItemAction>
        </Menu>

        {/* Confirmation Dialog */}
        <Dialog
          open={confirmDialog.open}
          onClose={() => setConfirmDialog(prev => ({ ...prev, open: false }))}
        >
          <DialogTitle>{confirmDialog.title}</DialogTitle>
          <DialogContent>
            <Typography>{confirmDialog.message}</Typography>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setConfirmDialog(prev => ({ ...prev, open: false }))}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                confirmDialog.action();
                setConfirmDialog(prev => ({ ...prev, open: false }));
              }}
              color="primary"
              variant="contained"
            >
              Confirm
            </Button>
          </DialogActions>
        </Dialog>

        {/* User Invitation Dialog */}
        <UserInvitation
          open={inviteDialogOpen}
          onClose={() => setInviteDialogOpen(false)}
        />
      </Box>
    </RoleGuard>
  );
};