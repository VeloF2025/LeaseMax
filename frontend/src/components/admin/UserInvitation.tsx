// 🟢 WORKING: User invitation system component

import React, { useState } from 'react';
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
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Grid,
  Chip,
} from '@mui/material';
import {
  PersonAdd,
  Email,
  Send,
  Cancel,
} from '@mui/icons-material';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSnackbar } from 'notistack';

import { authApi } from '@/services/api/authApi';
import { useAuth } from '@/hooks/auth/useAuth';
import type { InviteUserData, UserRole } from '@/types';

const inviteSchema = yup.object({
  email: yup.string().email('Invalid email').required('Email is required'),
  role: yup.string().oneOf(['admin', 'manager', 'agent', 'tenant']).required('Role is required'),
  firstName: yup.string().optional(),
  lastName: yup.string().optional(),
  message: yup.string().max(500, 'Message must be less than 500 characters').optional(),
});

interface UserInvitationProps {
  open: boolean;
  onClose: () => void;
}

export const UserInvitation: React.FC<UserInvitationProps> = ({
  open,
  onClose,
}) => {
  const { user } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const queryClient = useQueryClient();

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    watch,
  } = useForm<InviteUserData>({
    resolver: yupResolver(inviteSchema),
  });

  const selectedRole = watch('role');

  const inviteUserMutation = useMutation({
    mutationFn: (data: InviteUserData) => authApi.inviteUser(data),
    onSuccess: () => {
      enqueueSnackbar('Invitation sent successfully', { variant: 'success' });
      queryClient.invalidateQueries({ queryKey: ['invitations'] });
      reset();
      onClose();
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to send invitation', { variant: 'error' });
    },
  });

  const onSubmit = (data: InviteUserData) => {
    inviteUserMutation.mutate(data);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const roles: { value: UserRole; label: string; description: string }[] = [
    {
      value: 'tenant',
      label: 'Tenant',
      description: 'Can view their own properties and submit maintenance requests',
    },
    {
      value: 'agent',
      label: 'Agent',
      description: 'Can manage properties and interact with tenants',
    },
    {
      value: 'manager',
      label: 'Manager',
      description: 'Can manage agents, properties, and tenant relationships',
    },
    {
      value: 'admin',
      label: 'Administrator',
      description: 'Full access to all system features and user management',
    },
  ];

  // Filter roles based on current user's role
  const availableRoles = roles.filter(role => {
    if (user?.role === 'admin') return true;
    if (user?.role === 'manager') return ['tenant', 'agent'].includes(role.value);
    return false;
  });

  const selectedRoleInfo = roles.find(role => role.value === selectedRole);

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="md"
      fullWidth
      PaperProps={{
        sx: { minHeight: 400 }
      }}
    >
      <DialogTitle>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <PersonAdd color="primary" />
          <Typography variant="h6">
            Invite New User
          </Typography>
        </Box>
      </DialogTitle>

      <DialogContent>
        <Alert severity="info" sx={{ mb: 3 }}>
          Send an invitation to a new user to join your organization. They will receive an email with instructions to create their account.
        </Alert>

        <form onSubmit={handleSubmit(onSubmit)} id="invite-form">
          <Grid container spacing={3}>
            <Grid item xs={12} sm={6}>
              <TextField
                {...register('firstName')}
                label="First Name"
                fullWidth
                error={!!errors.firstName}
                helperText={errors.firstName?.message}
              />
            </Grid>

            <Grid item xs={12} sm={6}>
              <TextField
                {...register('lastName')}
                label="Last Name"
                fullWidth
                error={!!errors.lastName}
                helperText={errors.lastName?.message}
              />
            </Grid>

            <Grid item xs={12}>
              <TextField
                {...register('email')}
                label="Email Address"
                type="email"
                fullWidth
                required
                error={!!errors.email}
                helperText={errors.email?.message || 'The invitation will be sent to this email address'}
                InputProps={{
                  startAdornment: <Email sx={{ mr: 1, color: 'action.active' }} />,
                }}
              />
            </Grid>

            <Grid item xs={12}>
              <FormControl fullWidth required>
                <InputLabel>Role</InputLabel>
                <Select
                  {...register('role')}
                  label="Role"
                  error={!!errors.role}
                >
                  {availableRoles.map((role) => (
                    <MenuItem key={role.value} value={role.value}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Typography variant="body2">
                          {role.label}
                        </Typography>
                        <Chip
                          label={role.value}
                          size="small"
                          variant="outlined"
                          sx={{ height: 20, fontSize: '0.7rem' }}
                        />
                      </Box>
                    </MenuItem>
                  ))}
                </Select>
                {errors.role && (
                  <Typography variant="caption" color="error" sx={{ mt: 0.5, ml: 1.5 }}>
                    {errors.role.message}
                  </Typography>
                )}
              </FormControl>

              {selectedRoleInfo && (
                <Alert severity="info" sx={{ mt: 1 }}>
                  <Typography variant="body2">
                    <strong>{selectedRoleInfo.label}:</strong> {selectedRoleInfo.description}
                  </Typography>
                </Alert>
              )}
            </Grid>

            <Grid item xs={12}>
              <TextField
                {...register('message')}
                label="Personal Message (Optional)"
                multiline
                rows={3}
                fullWidth
                placeholder="Add a personal message to include with the invitation..."
                error={!!errors.message}
                helperText={errors.message?.message || 'This message will be included in the invitation email'}
              />
            </Grid>
          </Grid>
        </form>

        {inviteUserMutation.error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {inviteUserMutation.error?.message || 'Failed to send invitation'}
          </Alert>
        )}
      </DialogContent>

      <DialogActions sx={{ p: 3, gap: 1 }}>
        <Button
          variant="outlined"
          onClick={handleClose}
          disabled={inviteUserMutation.isPending}
          startIcon={<Cancel />}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          form="invite-form"
          variant="contained"
          disabled={inviteUserMutation.isPending}
          startIcon={<Send />}
        >
          {inviteUserMutation.isPending ? 'Sending...' : 'Send Invitation'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};