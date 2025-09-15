// 🟢 WORKING: Forgot Password page with beautiful design and validation

import React, { useState, useEffect } from 'react';
import { useNavigate, Link as RouterLink } from 'react-router-dom';
import { useForm, Controller } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import {
  Box,
  Paper,
  TextField,
  Button,
  Typography,
  Link,
  Alert,
  Container,
  InputAdornment,
  Card,
  CardContent,
  Divider,
  useTheme,
  alpha,
  Fade,
  CircularProgress,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
} from '@mui/material';
import {
  Email,
  LockReset,
  CheckCircle,
  Security,
  HelpOutline,
  AccessTime,
  ArrowBack,
} from '@mui/icons-material';
import { authService } from '@/api/services/auth.service';
import { useSnackbar } from 'notistack';
import type { ForgotPasswordFormData } from '@/types/auth.types';

const schema = yup.object({
  email: yup
    .string()
    .email('Please enter a valid email address')
    .required('Email is required'),
});

export const ForgotPassword: React.FC = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  
  const [isLoading, setIsLoading] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const [lastSentEmail, setLastSentEmail] = useState('');

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
    watch,
  } = useForm<ForgotPasswordFormData>({
    resolver: yupResolver(schema),
    defaultValues: {
      email: '',
    },
  });

  const emailValue = watch('email');

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (resendTimer > 0) {
      interval = setInterval(() => {
        setResendTimer(prev => prev - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [resendTimer]);

  const onSubmit = async (data: ForgotPasswordFormData) => {
    setIsLoading(true);
    
    try {
      await authService.forgotPassword(data);
      
      setEmailSent(true);
      setLastSentEmail(data.email);
      setResendTimer(60); // 60 seconds cooldown
      
      enqueueSnackbar('Password reset instructions sent to your email', { variant: 'success' });
    } catch (error: any) {
      if (error.response?.status === 404) {
        setError('email', { message: 'No account found with this email address' });
      } else if (error.response?.status === 429) {
        enqueueSnackbar('Too many requests. Please wait before trying again.', { variant: 'warning' });
        setResendTimer(300); // 5 minutes cooldown for rate limiting
      } else {
        enqueueSnackbar('Failed to send reset email. Please try again.', { variant: 'error' });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendEmail = async () => {
    if (resendTimer > 0 || !lastSentEmail) return;
    
    setIsLoading(true);
    
    try {
      await authService.forgotPassword({ email: lastSentEmail });
      setResendTimer(60);
      enqueueSnackbar('Reset email sent again', { variant: 'success' });
    } catch (error) {
      enqueueSnackbar('Failed to resend email. Please try again.', { variant: 'error' });
    } finally {
      setIsLoading(false);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (emailSent) {
    return (
      <Box
        sx={{
          minHeight: '100vh',
          background: `linear-gradient(135deg, ${alpha(theme.palette.primary.main, 0.1)} 0%, ${alpha(theme.palette.secondary.main, 0.05)} 100%)`,
          display: 'flex',
          alignItems: 'center',
          py: 3,
        }}
      >
        <Container component="main" maxWidth="sm">
          <Fade in timeout={800}>
            <Paper
              elevation={8}
              sx={{
                p: 4,
                borderRadius: 3,
                background: alpha(theme.palette.background.paper, 0.95),
                backdropFilter: 'blur(10px)',
                textAlign: 'center',
              }}
            >
              <CheckCircle 
                sx={{ 
                  fontSize: 64, 
                  color: 'success.main', 
                  mb: 2 
                }} 
              />
              
              <Typography variant="h4" sx={{ fontWeight: 600, mb: 2 }}>
                Check Your Email
              </Typography>
              
              <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
                We've sent password reset instructions to:
              </Typography>
              
              <Typography variant="h6" sx={{ fontWeight: 600, mb: 4, color: 'primary.main' }}>
                {lastSentEmail}
              </Typography>

              <Card sx={{ mb: 4, bgcolor: alpha(theme.palette.info.main, 0.05) }}>
                <CardContent>
                  <List dense>
                    <ListItem>
                      <ListItemIcon>
                        <Email color="info" />
                      </ListItemIcon>
                      <ListItemText
                        primary="Check your inbox and spam folder"
                        secondary="The email should arrive within a few minutes"
                      />
                    </ListItem>
                    <ListItem>
                      <ListItemIcon>
                        <AccessTime color="info" />
                      </ListItemIcon>
                      <ListItemText
                        primary="Reset link expires in 24 hours"
                        secondary="You'll need to request a new one after that"
                      />
                    </ListItem>
                    <ListItem>
                      <ListItemIcon>
                        <Security color="info" />
                      </ListItemIcon>
                      <ListItemText
                        primary="Link is single-use only"
                        secondary="It becomes invalid after you reset your password"
                      />
                    </ListItem>
                  </List>
                </CardContent>
              </Card>

              <Box sx={{ mb: 3 }}>
                <Button
                  onClick={handleResendEmail}
                  disabled={resendTimer > 0 || isLoading}
                  variant="outlined"
                  sx={{ mr: 2 }}
                >
                  {isLoading ? (
                    <CircularProgress size={20} />
                  ) : resendTimer > 0 ? (
                    `Resend in ${formatTime(resendTimer)}`
                  ) : (
                    'Resend Email'
                  )}
                </Button>
                
                <Button
                  component={RouterLink}
                  to="/auth/login"
                  variant="contained"
                  startIcon={<ArrowBack />}
                >
                  Back to Login
                </Button>
              </Box>

              <Typography variant="body2" color="text.secondary">
                Still having trouble?{' '}
                <Link href="mailto:support@leasemax.com" sx={{ fontWeight: 600 }}>
                  Contact Support
                </Link>
              </Typography>
            </Paper>
          </Fade>
        </Container>
      </Box>
    );
  }

  return (
    <Box
      sx={{
        minHeight: '100vh',
        background: `linear-gradient(135deg, ${alpha(theme.palette.primary.main, 0.1)} 0%, ${alpha(theme.palette.secondary.main, 0.05)} 100%)`,
        display: 'flex',
        alignItems: 'center',
        py: 3,
      }}
    >
      <Container component="main" maxWidth="sm">
        <Fade in timeout={800}>
          <Paper
            elevation={8}
            sx={{
              p: 4,
              borderRadius: 3,
              background: alpha(theme.palette.background.paper, 0.95),
              backdropFilter: 'blur(10px)',
            }}
          >
            {/* Header */}
            <Box sx={{ textAlign: 'center', mb: 4 }}>
              <LockReset sx={{ fontSize: 48, color: 'primary.main', mb: 2 }} />
              <Typography variant="h4" sx={{ fontWeight: 700, color: 'primary.main', mb: 1 }}>
                Forgot Password?
              </Typography>
              <Typography variant="body1" color="text.secondary">
                No worries! Enter your email and we'll send you reset instructions.
              </Typography>
            </Box>

            {/* Information Card */}
            <Card sx={{ mb: 4, bgcolor: alpha(theme.palette.primary.main, 0.02) }}>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                  <HelpOutline color="primary" sx={{ mr: 1 }} />
                  <Typography variant="h6">How it works</Typography>
                </Box>
                <Typography variant="body2" color="text.secondary">
                  We'll send a secure reset link to your email address. Click the link 
                  to create a new password for your account. The link expires in 24 hours 
                  for security purposes.
                </Typography>
              </CardContent>
            </Card>

            {/* Form */}
            <Box component="form" onSubmit={handleSubmit(onSubmit)}>
              <Controller
                name="email"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    required
                    fullWidth
                    label="Email Address"
                    type="email"
                    autoComplete="email"
                    autoFocus
                    error={!!errors.email}
                    helperText={errors.email?.message || 'Enter the email associated with your account'}
                    sx={{ mb: 3 }}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <Email color={errors.email ? 'error' : emailValue ? 'primary' : 'action'} />
                        </InputAdornment>
                      ),
                    }}
                  />
                )}
              />

              <Button
                type="submit"
                fullWidth
                variant="contained"
                size="large"
                disabled={isSubmitting || isLoading}
                sx={{
                  py: 1.5,
                  mb: 3,
                  textTransform: 'none',
                  fontSize: 16,
                  fontWeight: 600,
                  borderRadius: 2,
                  background: `linear-gradient(135deg, ${theme.palette.primary.main} 0%, ${theme.palette.primary.dark} 100%)`,
                  '&:hover': {
                    background: `linear-gradient(135deg, ${theme.palette.primary.dark} 0%, ${theme.palette.primary.main} 100%)`,
                  },
                }}
              >
                {isSubmitting || isLoading ? (
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <CircularProgress size={20} color="inherit" />
                    Sending Reset Link...
                  </Box>
                ) : (
                  'Send Reset Link'
                )}
              </Button>

              <Divider sx={{ mb: 3 }} />

              <Box sx={{ textAlign: 'center' }}>
                <Typography variant="body2" sx={{ mb: 2 }}>
                  Remember your password?{' '}
                  <Link 
                    component={RouterLink} 
                    to="/auth/login" 
                    variant="body2"
                    sx={{ 
                      fontWeight: 600,
                      textDecoration: 'none',
                      '&:hover': { textDecoration: 'underline' }
                    }}
                  >
                    Sign in here
                  </Link>
                </Typography>
                
                <Typography variant="body2">
                  Don't have an account?{' '}
                  <Link 
                    component={RouterLink} 
                    to="/auth/register" 
                    variant="body2"
                    sx={{ 
                      fontWeight: 600,
                      textDecoration: 'none',
                      '&:hover': { textDecoration: 'underline' }
                    }}
                  >
                    Sign up here
                  </Link>
                </Typography>
              </Box>
            </Box>

            {/* Security Note */}
            <Card sx={{ mt: 4, bgcolor: alpha(theme.palette.warning.main, 0.05) }}>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                  <Security color="warning" sx={{ mr: 1 }} />
                  <Typography variant="subtitle2">Security Notice</Typography>
                </Box>
                <Typography variant="body2" color="text.secondary">
                  For your security, we'll only send reset instructions to verified email addresses. 
                  If you don't receive an email, please check your spam folder or contact support.
                </Typography>
              </CardContent>
            </Card>
          </Paper>
        </Fade>
      </Container>
    </Box>
  );
};