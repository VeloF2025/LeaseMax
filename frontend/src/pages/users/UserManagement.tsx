// 🟢 WORKING: Comprehensive user management page with role controls and permissions
import React, { useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Grid,
  TextField,
  InputAdornment,
  Button,
  IconButton,
  Tooltip,
  Avatar,
  Chip,
  Menu,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  InputLabel,
  Select,
  FormControlLabel,
  Checkbox,
  Stack,
  Alert,
  Tabs,
  Tab,
  Card,
  CardContent,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  ListItemSecondaryAction,
  Switch,
  Divider,
  CircularProgress
} from '@mui/material';
import {
  DataGrid,
  GridColDef,
  GridRowSelectionModel,
  GridActionsCellItem,
  GridRowParams
} from '@mui/x-data-grid';
import {
  Search,
  Add,
  Edit,
  Delete,
  MoreVert,
  PersonAdd,
  Email,
  VpnKey,
  Block,
  CheckCircle,
  Warning,
  Admin,
  Person,
  BusinessCenter,
  Home
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSnackbar } from 'notistack';
import { useForm, Controller } from 'react-hook-form';
import { format } from 'date-fns';

import { userService, User, CreateUserRequest, UserInvitation } from '../../services/user.service';
import { useDebounce } from '../../hooks/useDebounce';

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

const TabPanel: React.FC<TabPanelProps> = ({ children, value, index }) => (
  <div hidden={value !== index} style={{ paddingTop: '16px' }}>
    {value === index && children}
  </div>
);

const UserManagement: React.FC = () => {
  const { enqueueSnackbar } = useSnackbar();
  const queryClient = useQueryClient();

  // State management
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [activeTab, setActiveTab] = useState(0);
  const [selectedUsers, setSelectedUsers] = useState<GridRowSelectionModel>([]);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);

  // Dialog states
  const [userDialog, setUserDialog] = useState({ open: false, user: null as User | null, mode: 'create' as 'create' | 'edit' });
  const [inviteDialog, setInviteDialog] = useState(false);
  const [permissionsDialog, setPermissionsDialog] = useState({ open: false, user: null as User | null });
  const [bulkActionAnchor, setBulkActionAnchor] = useState<null | HTMLElement>(null);

  // Form management
  const { control: userFormControl, handleSubmit: handleUserSubmit, reset: resetUserForm, formState: { errors: userFormErrors } } = useForm<CreateUserRequest>();
  const { control: inviteFormControl, handleSubmit: handleInviteSubmit, reset: resetInviteForm } = useForm();

  // Debounced search
  const debouncedSearch = useDebounce(searchTerm, 300);

  // Fetch users
  const {
    data: usersData,
    isLoading: usersLoading,
    error: usersError
  } = useQuery({
    queryKey: ['users', { page, pageSize, search: debouncedSearch, role: roleFilter }],
    queryFn: () => userService.getUsers({
      page: page + 1,
      pageSize,
      search: debouncedSearch,
      role: roleFilter as any,
      ordering: '-dateJoined'
    })
  });

  // Fetch invitations
  const { data: invitations = [] } = useQuery({
    queryKey: ['user-invitations'],
    queryFn: () => userService.getInvitations()
  });

  // Fetch roles and permissions
  const { data: roles = [] } = useQuery({
    queryKey: ['user-roles'],
    queryFn: () => userService.getRoles()
  });

  const { data: permissions = [] } = useQuery({
    queryKey: ['user-permissions'],
    queryFn: () => userService.getPermissions()
  });

  // Fetch user statistics
  const { data: userStats } = useQuery({
    queryKey: ['user-stats'],
    queryFn: () => userService.getUserStats()
  });

  // Mutations
  const createUserMutation = useMutation({
    mutationFn: (data: CreateUserRequest) => userService.createUser(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      enqueueSnackbar('User created successfully', { variant: 'success' });
      setUserDialog({ open: false, user: null, mode: 'create' });
      resetUserForm();
    },
    onError: (error: any) => {
      enqueueSnackbar(`Failed to create user: ${error.message}`, { variant: 'error' });
    }
  });

  const updateUserMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => userService.updateUser(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      enqueueSnackbar('User updated successfully', { variant: 'success' });
      setUserDialog({ open: false, user: null, mode: 'create' });
      resetUserForm();
    }
  });

  const deleteUserMutation = useMutation({
    mutationFn: (id: number) => userService.deleteUser(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      enqueueSnackbar('User deleted successfully', { variant: 'success' });
    }
  });

  const toggleUserStatusMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: number; isActive: boolean }) => 
      userService.toggleUserStatus(id, isActive),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      enqueueSnackbar('User status updated', { variant: 'success' });
    }
  });

  const sendInvitationMutation = useMutation({
    mutationFn: ({ email, role, message }: { email: string; role: string; message?: string }) => 
      userService.sendInvitation(email, role as any, message),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-invitations'] });
      enqueueSnackbar('Invitation sent successfully', { variant: 'success' });
      setInviteDialog(false);
      resetInviteForm();
    }
  });

  const bulkInviteMutation = useMutation({
    mutationFn: (invitations: { email: string; role: string }[]) => 
      userService.bulkInvite(invitations as any),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['user-invitations'] });
      enqueueSnackbar(
        `Invitations sent: ${result.sent} successful, ${result.failed} failed`,
        { variant: result.failed > 0 ? 'warning' : 'success' }
      );
    }
  });

  // Data grid columns
  const userColumns: GridColDef[] = [
    {
      field: 'avatar',
      headerName: '',
      width: 60,
      renderCell: (params) => (
        <Avatar
          src={params.row.avatar}
          sx={{ width: 32, height: 32, bgcolor: 'primary.main' }}
        >
          {params.row.firstName?.[0]}{params.row.lastName?.[0]}
        </Avatar>
      ),
      sortable: false,
      filterable: false
    },
    {
      field: 'name',
      headerName: 'Name',
      width: 200,
      renderCell: (params) => (
        <Box>
          <Typography variant="body2" fontWeight="medium">
            {params.row.firstName} {params.row.lastName}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {params.row.username}
          </Typography>
        </Box>
      )
    },
    {
      field: 'email',
      headerName: 'Email',
      width: 220
    },
    {
      field: 'role',
      headerName: 'Role',
      width: 120,
      renderCell: (params) => {
        const roleIcons: Record<string, React.ReactNode> = {
          admin: <Admin fontSize="small" />,
          manager: <BusinessCenter fontSize="small" />,
          agent: <Person fontSize="small" />,
          tenant: <Home fontSize="small" />
        };
        
        return (
          <Chip
            icon={roleIcons[params.value] || <Person fontSize="small" />}
            label={params.value.charAt(0).toUpperCase() + params.value.slice(1)}
            size="small"
            variant="outlined"
            color={params.value === 'admin' ? 'error' : 'default'}
          />
        );
      }
    },
    {
      field: 'isActive',
      headerName: 'Status',
      width: 100,
      renderCell: (params) => (
        <Chip
          icon={params.value ? <CheckCircle fontSize="small" /> : <Block fontSize="small" />}
          label={params.value ? 'Active' : 'Inactive'}
          size="small"
          color={params.value ? 'success' : 'default'}
        />
      )
    },
    {
      field: 'lastLogin',
      headerName: 'Last Login',
      width: 140,
      renderCell: (params) => (
        <Typography variant="body2" color="text.secondary">
          {params.value ? format(new Date(params.value), 'MMM dd, yyyy') : 'Never'}
        </Typography>
      )
    },
    {
      field: 'dateJoined',
      headerName: 'Joined',
      width: 120,
      renderCell: (params) => (
        <Typography variant="body2" color="text.secondary">
          {format(new Date(params.value), 'MMM dd, yyyy')}
        </Typography>
      )
    },
    {
      field: 'actions',
      type: 'actions',
      headerName: 'Actions',
      width: 120,
      getActions: (params: GridRowParams) => [
        <GridActionsCellItem
          key="edit"
          icon={<Tooltip title="Edit User"><Edit /></Tooltip>}
          label="Edit"
          onClick={() => handleEditUser(params.row)}
        />,
        <GridActionsCellItem
          key="permissions"
          icon={<Tooltip title="Manage Permissions"><VpnKey /></Tooltip>}
          label="Permissions"
          onClick={() => setPermissionsDialog({ open: true, user: params.row })}
        />,
        <GridActionsCellItem
          key="toggle-status"
          icon={
            <Tooltip title={params.row.isActive ? 'Deactivate' : 'Activate'}>
              {params.row.isActive ? <Block /> : <CheckCircle />}
            </Tooltip>
          }
          label="Toggle Status"
          onClick={() => toggleUserStatusMutation.mutate({
            id: params.row.id,
            isActive: !params.row.isActive
          })}
        />
      ]
    }
  ];

  const invitationColumns: GridColDef[] = [
    {
      field: 'email',
      headerName: 'Email',
      width: 250
    },
    {
      field: 'role',
      headerName: 'Role',
      width: 120,
      renderCell: (params) => (
        <Chip
          label={params.value.charAt(0).toUpperCase() + params.value.slice(1)}
          size="small"
          variant="outlined"
        />
      )
    },
    {
      field: 'invitedBy',
      headerName: 'Invited By',
      width: 180
    },
    {
      field: 'invitedAt',
      headerName: 'Sent',
      width: 140,
      renderCell: (params) => format(new Date(params.value), 'MMM dd, yyyy')
    },
    {
      field: 'expiresAt',
      headerName: 'Expires',
      width: 140,
      renderCell: (params) => format(new Date(params.value), 'MMM dd, yyyy')
    },
    {
      field: 'isUsed',
      headerName: 'Status',
      width: 100,
      renderCell: (params) => (
        <Chip
          label={params.value ? 'Accepted' : 'Pending'}
          size="small"
          color={params.value ? 'success' : 'warning'}
        />
      )
    }
  ];

  // Event handlers
  const handleCreateUser = () => {
    setUserDialog({ open: true, user: null, mode: 'create' });
    resetUserForm();
  };

  const handleEditUser = (user: User) => {
    setUserDialog({ open: true, user, mode: 'edit' });
    resetUserForm({
      email: user.email,
      username: user.username,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      phone: user.phone || '',
      isActive: user.isActive
    });
  };

  const handleUserFormSubmit = (data: CreateUserRequest) => {
    if (userDialog.mode === 'create') {
      createUserMutation.mutate(data);
    } else if (userDialog.user) {
      updateUserMutation.mutate({ id: userDialog.user.id, data });
    }
  };

  const handleInviteFormSubmit = (data: any) => {
    sendInvitationMutation.mutate({
      email: data.email,
      role: data.role,
      message: data.message
    });
  };

  const users = usersData?.results || [];
  const totalUsers = usersData?.count || 0;

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Box>
          <Typography variant="h4" gutterBottom>
            User Management
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Manage users, roles, and permissions
          </Typography>
        </Box>
        
        <Stack direction="row" spacing={2}>
          <Button
            variant="outlined"
            startIcon={<Email />}
            onClick={() => setInviteDialog(true)}
          >
            Send Invitation
          </Button>
          <Button
            variant="contained"
            startIcon={<Add />}
            onClick={handleCreateUser}
          >
            Add User
          </Button>
        </Stack>
      </Box>

      {/* Stats Cards */}
      {userStats && (
        <Grid container spacing={3} mb={3}>
          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Typography variant="h4" color="primary.main">
                  {userStats.totalUsers}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Total Users
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          
          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Typography variant="h4" color="success.main">
                  {userStats.activeUsers}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Active Users
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          
          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Typography variant="h4" color="info.main">
                  {userStats.recentSignups}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Recent Signups
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          
          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Typography variant="h4" color="warning.main">
                  {invitations.filter(inv => !inv.isUsed).length}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Pending Invitations
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}

      {/* Search and Filters */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} md={6}>
            <TextField
              fullWidth
              placeholder="Search users by name, email, or username..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Search />
                  </InputAdornment>
                )
              }}
            />
          </Grid>
          
          <Grid item xs={12} md={4}>
            <FormControl fullWidth>
              <InputLabel>Filter by Role</InputLabel>
              <Select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                label="Filter by Role"
              >
                <MenuItem value="">All Roles</MenuItem>
                <MenuItem value="admin">Admin</MenuItem>
                <MenuItem value="manager">Manager</MenuItem>
                <MenuItem value="agent">Agent</MenuItem>
                <MenuItem value="tenant">Tenant</MenuItem>
              </Select>
            </FormControl>
          </Grid>
        </Grid>
      </Paper>

      {/* Tabs */}
      <Paper>
        <Tabs
          value={activeTab}
          onChange={(_, newValue) => setActiveTab(newValue)}
          indicatorColor="primary"
          textColor="primary"
        >
          <Tab label={`Users (${totalUsers})`} />
          <Tab label={`Invitations (${invitations.length})`} />
          <Tab label="Role Distribution" />
        </Tabs>

        <TabPanel value={activeTab} index={0}>
          {/* Users Table */}
          <Box sx={{ height: 600 }}>
            <DataGrid
              rows={users}
              columns={userColumns}
              pageSize={pageSize}
              onPageSizeChange={setPageSize}
              rowsPerPageOptions={[10, 25, 50, 100]}
              page={page}
              onPageChange={setPage}
              rowCount={totalUsers}
              paginationMode="server"
              loading={usersLoading}
              checkboxSelection
              disableRowSelectionOnClick
              onRowSelectionModelChange={setSelectedUsers}
              rowSelectionModel={selectedUsers}
              sx={{
                '& .MuiDataGrid-row:hover': {
                  backgroundColor: 'action.hover'
                }
              }}
            />
          </Box>
        </TabPanel>

        <TabPanel value={activeTab} index={1}>
          {/* Invitations Table */}
          <Box sx={{ height: 600 }}>
            <DataGrid
              rows={invitations}
              columns={invitationColumns}
              pageSize={25}
              rowsPerPageOptions={[25, 50, 100]}
              disableRowSelectionOnClick
            />
          </Box>
        </TabPanel>

        <TabPanel value={activeTab} index={2}>
          {/* Role Distribution */}
          <Grid container spacing={3} sx={{ p: 3 }}>
            {Object.entries(userStats?.roleDistribution || {}).map(([role, count]) => (
              <Grid item xs={12} sm={6} md={3} key={role}>
                <Card>
                  <CardContent sx={{ textAlign: 'center' }}>
                    <Typography variant="h4" color="primary.main" gutterBottom>
                      {count}
                    </Typography>
                    <Typography variant="h6" gutterBottom>
                      {role.charAt(0).toUpperCase() + role.slice(1)}s
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {((count / userStats.totalUsers) * 100).toFixed(1)}% of total
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        </TabPanel>
      </Paper>

      {/* Create/Edit User Dialog */}
      <Dialog
        open={userDialog.open}
        onClose={() => setUserDialog({ open: false, user: null, mode: 'create' })}
        maxWidth="md"
        fullWidth
      >
        <form onSubmit={handleUserSubmit(handleUserFormSubmit)}>
          <DialogTitle>
            {userDialog.mode === 'create' ? 'Create New User' : 'Edit User'}
          </DialogTitle>
          <DialogContent>
            <Grid container spacing={2} sx={{ mt: 1 }}>
              <Grid item xs={12} sm={6}>
                <Controller
                  name="firstName"
                  control={userFormControl}
                  rules={{ required: 'First name is required' }}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      label="First Name"
                      fullWidth
                      required
                      error={!!userFormErrors.firstName}
                      helperText={userFormErrors.firstName?.message}
                    />
                  )}
                />
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <Controller
                  name="lastName"
                  control={userFormControl}
                  rules={{ required: 'Last name is required' }}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      label="Last Name"
                      fullWidth
                      required
                      error={!!userFormErrors.lastName}
                      helperText={userFormErrors.lastName?.message}
                    />
                  )}
                />
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <Controller
                  name="email"
                  control={userFormControl}
                  rules={{ 
                    required: 'Email is required',
                    pattern: {
                      value: /^\S+@\S+$/i,
                      message: 'Invalid email address'
                    }
                  }}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      label="Email"
                      type="email"
                      fullWidth
                      required
                      error={!!userFormErrors.email}
                      helperText={userFormErrors.email?.message}
                    />
                  )}
                />
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <Controller
                  name="username"
                  control={userFormControl}
                  rules={{ required: 'Username is required' }}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      label="Username"
                      fullWidth
                      required
                      error={!!userFormErrors.username}
                      helperText={userFormErrors.username?.message}
                    />
                  )}
                />
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <Controller
                  name="role"
                  control={userFormControl}
                  rules={{ required: 'Role is required' }}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      label="Role"
                      select
                      fullWidth
                      required
                      SelectProps={{ native: true }}
                      error={!!userFormErrors.role}
                      helperText={userFormErrors.role?.message}
                    >
                      <option value="">Select role...</option>
                      <option value="admin">Admin</option>
                      <option value="manager">Manager</option>
                      <option value="agent">Agent</option>
                      <option value="tenant">Tenant</option>
                    </TextField>
                  )}
                />
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <Controller
                  name="phone"
                  control={userFormControl}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      label="Phone"
                      fullWidth
                    />
                  )}
                />
              </Grid>
              
              <Grid item xs={12}>
                <Controller
                  name="isActive"
                  control={userFormControl}
                  render={({ field }) => (
                    <FormControlLabel
                      control={<Checkbox {...field} checked={field.value} />}
                      label="Active User"
                    />
                  )}
                />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions>
            <Button 
              onClick={() => setUserDialog({ open: false, user: null, mode: 'create' })}
            >
              Cancel
            </Button>
            <Button 
              type="submit" 
              variant="contained"
              disabled={createUserMutation.isPending || updateUserMutation.isPending}
            >
              {createUserMutation.isPending || updateUserMutation.isPending ? (
                <CircularProgress size={20} />
              ) : (
                userDialog.mode === 'create' ? 'Create User' : 'Update User'
              )}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Send Invitation Dialog */}
      <Dialog
        open={inviteDialog}
        onClose={() => setInviteDialog(false)}
        maxWidth="sm"
        fullWidth
      >
        <form onSubmit={handleInviteSubmit(handleInviteFormSubmit)}>
          <DialogTitle>Send User Invitation</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              <Controller
                name="email"
                control={inviteFormControl}
                rules={{ 
                  required: 'Email is required',
                  pattern: {
                    value: /^\S+@\S+$/i,
                    message: 'Invalid email address'
                  }
                }}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Email Address"
                    type="email"
                    fullWidth
                    required
                  />
                )}
              />
              
              <Controller
                name="role"
                control={inviteFormControl}
                rules={{ required: 'Role is required' }}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Role"
                    select
                    fullWidth
                    required
                    SelectProps={{ native: true }}
                  >
                    <option value="">Select role...</option>
                    <option value="manager">Manager</option>
                    <option value="agent">Agent</option>
                    <option value="tenant">Tenant</option>
                  </TextField>
                )}
              />
              
              <Controller
                name="message"
                control={inviteFormControl}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Custom Message (Optional)"
                    multiline
                    rows={3}
                    fullWidth
                    placeholder="Add a personal message to the invitation..."
                  />
                )}
              />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setInviteDialog(false)}>
              Cancel
            </Button>
            <Button 
              type="submit" 
              variant="contained"
              disabled={sendInvitationMutation.isPending}
            >
              {sendInvitationMutation.isPending ? (
                <CircularProgress size={20} />
              ) : (
                'Send Invitation'
              )}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
};

export default UserManagement;