// 🟢 WORKING: Password change component with validation

import React, { useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  TextField,
  Button,
  Alert,
  LinearProgress,
  Tooltip,
  IconButton,
  InputAdornment,
} from '@mui/material';
import {
  Visibility,
  VisibilityOff,
  Security,
  Check,
  Clear,
} from '@mui/icons-material';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useMutation } from '@tanstack/react-query';
import { useSnackbar } from 'notistack';

import { authApi } from '@/services/api/authApi';
import type { PasswordChangeData } from '@/types';

const passwordSchema = yup.object({
  currentPassword: yup.string().required('Current password is required'),
  newPassword: yup
    .string()
    .min(8, 'Password must be at least 8 characters')
    .matches(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/,
      'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'
    )
    .required('New password is required'),
  confirmPassword: yup
    .string()
    .oneOf([yup.ref('newPassword')], 'Passwords must match')
    .required('Confirm password is required'),
});

interface PasswordStrengthProps {
  password: string;
}

const PasswordStrength: React.FC<PasswordStrengthProps> = ({ password }) => {
  const getStrength = (pwd: string) => {
    let strength = 0;
    const checks = [
      pwd.length >= 8,
      /[a-z]/.test(pwd),
      /[A-Z]/.test(pwd),
      /\d/.test(pwd),
      /[@$!%*?&]/.test(pwd),
    ];
    
    strength = checks.filter(Boolean).length;
    return { strength, checks };
  };

  const { strength, checks } = getStrength(password);
  
  const getStrengthText = () => {
    switch (strength) {
      case 0:
      case 1:
        return 'Very Weak';
      case 2:
        return 'Weak';
      case 3:
        return 'Fair';
      case 4:
        return 'Good';
      case 5:
        return 'Strong';
      default:
        return '';
    }
  };

  const getStrengthColor = () => {
    switch (strength) {
      case 0:
      case 1:
        return 'error';
      case 2:
        return 'warning';
      case 3:
        return 'info';
      case 4:
      case 5:
        return 'success';
      default:
        return 'primary';
    }
  };

  if (!password) return null;

  return (
    <Box sx={{ mt: 1 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
        <Typography variant="caption" color="text.secondary">
          Password strength:
        </Typography>
        <Typography variant="caption" color={`${getStrengthColor()}.main`} fontWeight="bold">
          {getStrengthText()}
        </Typography>
      </Box>
      
      <LinearProgress
        variant="determinate"
        value={(strength / 5) * 100}
        color={getStrengthColor()}
        sx={{ height: 4, borderRadius: 2 }}
      />
      
      <Box sx={{ mt: 1, display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
        {[
          { label: '8+ characters', met: checks[0] },
          { label: 'Lowercase', met: checks[1] },
          { label: 'Uppercase', met: checks[2] },
          { label: 'Number', met: checks[3] },
          { label: 'Special char', met: checks[4] },
        ].map((check, index) => (
          <Box
            key={index}
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 0.5,
              color: check.met ? 'success.main' : 'text.disabled',
            }}
          >
            {check.met ? <Check sx={{ fontSize: 14 }} /> : <Clear sx={{ fontSize: 14 }} />}
            <Typography variant="caption" sx={{ fontSize: '0.7rem' }}>
              {check.label}
            </Typography>
          </Box>
        ))}
      </Box>
    </Box>
  );
};

export const PasswordChange: React.FC = () => {
  const { enqueueSnackbar } = useSnackbar();
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false,
  });

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
    reset,
  } = useForm<PasswordChangeData>({
    resolver: yupResolver(passwordSchema),
  });

  const newPassword = watch('newPassword', '');

  const changePasswordMutation = useMutation({
    mutationFn: (data: PasswordChangeData) => authApi.changePassword(data),
    onSuccess: () => {
      enqueueSnackbar('Password changed successfully', { variant: 'success' });
      reset();
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to change password', { variant: 'error' });
    },
  });

  const onSubmit = (data: PasswordChangeData) => {
    changePasswordMutation.mutate(data);
  };

  const togglePasswordVisibility = (field: keyof typeof showPasswords) => {
    setShowPasswords(prev => ({
      ...prev,
      [field]: !prev[field],
    }));
  };

  return (
    <Card>
      <CardContent>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 3 }}>
          <Security color="primary" />
          <Typography variant="h6" component="h2">
            Change Password
          </Typography>
        </Box>

        {changePasswordMutation.error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {changePasswordMutation.error?.message || 'Failed to change password'}
          </Alert>
        )}

        <form onSubmit={handleSubmit(onSubmit)}>
          <TextField
            {...register('currentPassword')}
            label="Current Password"
            type={showPasswords.current ? 'text' : 'password'}
            fullWidth
            margin="normal"
            error={!!errors.currentPassword}
            helperText={errors.currentPassword?.message}
            InputProps={{
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton
                    onClick={() => togglePasswordVisibility('current')}
                    edge="end"
                  >
                    {showPasswords.current ? <VisibilityOff /> : <Visibility />}
                  </IconButton>
                </InputAdornment>
              ),
            }}
          />

          <TextField
            {...register('newPassword')}
            label="New Password"
            type={showPasswords.new ? 'text' : 'password'}
            fullWidth
            margin="normal"
            error={!!errors.newPassword}
            helperText={errors.newPassword?.message}
            InputProps={{
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton
                    onClick={() => togglePasswordVisibility('new')}
                    edge="end"
                  >
                    {showPasswords.new ? <VisibilityOff /> : <Visibility />}
                  </IconButton>
                </InputAdornment>
              ),
            }}
          />

          <PasswordStrength password={newPassword} />

          <TextField
            {...register('confirmPassword')}
            label="Confirm New Password"
            type={showPasswords.confirm ? 'text' : 'password'}
            fullWidth
            margin="normal"
            error={!!errors.confirmPassword}
            helperText={errors.confirmPassword?.message}
            InputProps={{
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton
                    onClick={() => togglePasswordVisibility('confirm')}
                    edge="end"
                  >
                    {showPasswords.confirm ? <VisibilityOff /> : <Visibility />}
                  </IconButton>
                </InputAdornment>
              ),
            }}
          />

          <Box sx={{ mt: 3, display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
            <Button
              type="button"
              variant="outlined"
              onClick={() => reset()}
              disabled={changePasswordMutation.isPending}
            >
              Reset
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={changePasswordMutation.isPending}
            >
              {changePasswordMutation.isPending ? 'Changing...' : 'Change Password'}
            </Button>
          </Box>
        </form>

        <Box sx={{ mt: 3 }}>
          <Alert severity="info" sx={{ fontSize: '0.875rem' }}>
            <Typography variant="body2" component="div">
              <strong>Password Requirements:</strong>
              <ul style={{ margin: '8px 0', paddingLeft: '20px' }}>
                <li>At least 8 characters long</li>
                <li>Contains uppercase and lowercase letters</li>
                <li>Contains at least one number</li>
                <li>Contains at least one special character (@$!%*?&)</li>
              </ul>
            </Typography>
          </Alert>
        </Box>
      </CardContent>
    </Card>
  );
};