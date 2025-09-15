// 🟢 WORKING: Comprehensive Login page with beautiful MUI design and validation

import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link as RouterLink } from 'react-router-dom';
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
  IconButton,
  Checkbox,
  FormControlLabel,
  Divider,
  CircularProgress,
  Grid,
  Card,
  CardContent,
  Fade,
  useTheme,
  alpha,
} from '@mui/material';
import {
  Visibility,
  VisibilityOff,
  Email,
  Lock,
  Google,
  Microsoft,
  Security,
  Business,
} from '@mui/icons-material';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { loginUser, clearError } from '@/store/slices/authSlice';
import { useSnackbar } from 'notistack';
import type { LoginFormData } from '@/types/auth.types';

const schema = yup.object({
  email: yup
    .string()
    .email('Please enter a valid email address')
    .required('Email is required'),
  password: yup
    .string()
    .min(6, 'Password must be at least 6 characters')
    .required('Password is required'),
  remember_me: yup.boolean(),
});

export const Login: React.FC = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useAppDispatch();
  const { enqueueSnackbar } = useSnackbar();
  
  const { isLoading, error, isAuthenticated } = useAppSelector((state) => state.auth);
  const [showPassword, setShowPassword] = useState(false);
  const [socialLoading, setSocialLoading] = useState<string | null>(null);

  const from = (location.state as any)?.from?.pathname || '/dashboard';

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
    watch,
  } = useForm<LoginFormData>({
    resolver: yupResolver(schema),
    defaultValues: {
      email: '',
      password: '',
      remember_me: false,
    },
  });

  useEffect(() => {
    // Clear any existing auth errors when component mounts
    dispatch(clearError());
  }, [dispatch]);

  useEffect(() => {
    // Redirect if already authenticated
    if (isAuthenticated) {
      navigate(from, { replace: true });
    }
  }, [isAuthenticated, navigate, from]);

  const onSubmit = async (data: LoginFormData) => {
    dispatch(clearError());
    
    try {
      const result = await dispatch(loginUser({
        email: data.email,
        password: data.password,
        remember_me: data.remember_me,
      }));
      
      if (loginUser.fulfilled.match(result)) {
        enqueueSnackbar('Welcome back! Login successful.', { variant: 'success' });
        navigate(from, { replace: true });
      } else if (loginUser.rejected.match(result)) {
        const errorMessage = result.payload as string;
        
        // Handle specific field errors
        if (errorMessage.toLowerCase().includes('email')) {
          setError('email', { message: errorMessage });
        } else if (errorMessage.toLowerCase().includes('password')) {
          setError('password', { message: errorMessage });
        } else {
          enqueueSnackbar(errorMessage || 'Login failed. Please try again.', { variant: 'error' });
        }
      }
    } catch (error) {
      enqueueSnackbar('An unexpected error occurred. Please try again.', { variant: 'error' });
    }
  };

  const handleSocialLogin = async (provider: 'google' | 'microsoft') => {
    setSocialLoading(provider);
    
    try {
      // TODO: Implement social login logic
      await new Promise(resolve => setTimeout(resolve, 1000)); // Simulate API call
      enqueueSnackbar(`${provider} login will be available soon`, { variant: 'info' });
    } catch (error) {
      enqueueSnackbar(`${provider} login failed`, { variant: 'error' });
    } finally {
      setSocialLoading(null);
    }
  };

  const handleTogglePasswordVisibility = () => {
    setShowPassword(!showPassword);
  };

  const emailValue = watch('email');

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
      <Container component="main" maxWidth="md">
        <Grid container spacing={4} alignItems="center">
          {/* Left Side - Branding */}
          <Grid item xs={12} md={6}>
            <Fade in timeout={800}>
              <Box sx={{ textAlign: { xs: 'center', md: 'left' }, mb: { xs: 4, md: 0 } }}>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 3, justifyContent: { xs: 'center', md: 'flex-start' } }}>
                  <Business sx={{ fontSize: 48, color: 'primary.main', mr: 2 }} />
                  <Typography variant="h3" component="h1" sx={{ fontWeight: 700, color: 'primary.main' }}>
                    LeaseMax
                  </Typography>
                </Box>
                
                <Typography variant="h4" sx={{ mb: 2, fontWeight: 600, color: 'text.primary' }}>
                  Welcome Back
                </Typography>
                
                <Typography variant="h6" sx={{ mb: 4, color: 'text.secondary', fontWeight: 400 }}>
                  Sign in to manage your properties with confidence
                </Typography>

                <Grid container spacing={2}>
                  <Grid item xs={12} sm={6}>
                    <Card sx={{ p: 2, textAlign: 'center' }}>
                      <CardContent sx={{ pb: '16px !important' }}>
                        <Security sx={{ fontSize: 32, color: 'primary.main', mb: 1 }} />
                        <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                          Secure & Reliable
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          Enterprise-grade security for your data
                        </Typography>
                      </CardContent>
                    </Card>
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <Card sx={{ p: 2, textAlign: 'center' }}>
                      <CardContent sx={{ pb: '16px !important' }}>
                        <Business sx={{ fontSize: 32, color: 'secondary.main', mb: 1 }} />
                        <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                          Property Management
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          Complete solution for modern landlords
                        </Typography>
                      </CardContent>
                    </Card>
                  </Grid>
                </Grid>
              </Box>
            </Fade>
          </Grid>

          {/* Right Side - Login Form */}
          <Grid item xs={12} md={6}>
            <Fade in timeout={1000}>
              <Paper
                elevation={8}
                sx={{
                  p: 4,
                  borderRadius: 3,
                  background: alpha(theme.palette.background.paper, 0.95),
                  backdropFilter: 'blur(10px)',
                }}
              >
                <Typography component="h2" variant="h5" sx={{ mb: 1, fontWeight: 600, textAlign: 'center' }}>
                  Sign In
                </Typography>
                
                <Typography variant="body2" color="text.secondary" sx={{ mb: 3, textAlign: 'center' }}>
                  Enter your credentials to access your account
                </Typography>

                {error && (
                  <Alert severity="error" sx={{ mb: 3, borderRadius: 2 }}>
                    {error}
                  </Alert>
                )}

                {/* Social Login Buttons */}
                <Grid container spacing={2} sx={{ mb: 3 }}>
                  <Grid item xs={6}>
                    <Button
                      fullWidth
                      variant="outlined"
                      startIcon={
                        socialLoading === 'google' ? 
                        <CircularProgress size={16} /> : 
                        <Google sx={{ color: '#4285f4' }} />
                      }
                      disabled={socialLoading !== null}
                      onClick={() => handleSocialLogin('google')}
                      sx={{
                        py: 1.5,
                        textTransform: 'none',
                        borderColor: alpha('#4285f4', 0.3),
                        '&:hover': {
                          borderColor: '#4285f4',
                          backgroundColor: alpha('#4285f4', 0.05),
                        },
                      }}
                    >
                      Google
                    </Button>
                  </Grid>
                  <Grid item xs={6}>
                    <Button
                      fullWidth
                      variant="outlined"
                      startIcon={
                        socialLoading === 'microsoft' ? 
                        <CircularProgress size={16} /> : 
                        <Microsoft sx={{ color: '#00a1f1' }} />
                      }
                      disabled={socialLoading !== null}
                      onClick={() => handleSocialLogin('microsoft')}
                      sx={{
                        py: 1.5,
                        textTransform: 'none',
                        borderColor: alpha('#00a1f1', 0.3),
                        '&:hover': {
                          borderColor: '#00a1f1',
                          backgroundColor: alpha('#00a1f1', 0.05),
                        },
                      }}
                    >
                      Microsoft
                    </Button>
                  </Grid>
                </Grid>

                <Divider sx={{ mb: 3 }}>
                  <Typography variant="body2" color="text.secondary">
                    or continue with email
                  </Typography>
                </Divider>

                <Box component="form" onSubmit={handleSubmit(onSubmit)}>
                  <Controller
                    name="email"
                    control={control}
                    render={({ field }) => (
                      <TextField
                        {...field}
                        margin="normal"
                        required
                        fullWidth
                        id="email"
                        label="Email Address"
                        type="email"
                        autoComplete="email"
                        autoFocus
                        error={!!errors.email}
                        helperText={errors.email?.message}
                        sx={{ mb: 2 }}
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

                  <Controller
                    name="password"
                    control={control}
                    render={({ field }) => (
                      <TextField
                        {...field}
                        margin="normal"
                        required
                        fullWidth
                        id="password"
                        label="Password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        error={!!errors.password}
                        helperText={errors.password?.message}
                        sx={{ mb: 2 }}
                        InputProps={{
                          startAdornment: (
                            <InputAdornment position="start">
                              <Lock color={errors.password ? 'error' : field.value ? 'primary' : 'action'} />
                            </InputAdornment>
                          ),
                          endAdornment: (
                            <InputAdornment position="end">
                              <IconButton
                                aria-label="toggle password visibility"
                                onClick={handleTogglePasswordVisibility}
                                edge="end"
                              >
                                {showPassword ? <VisibilityOff /> : <Visibility />}
                              </IconButton>
                            </InputAdornment>
                          ),
                        }}
                      />
                    )}
                  />

                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                    <Controller
                      name="remember_me"
                      control={control}
                      render={({ field }) => (
                        <FormControlLabel
                          control={
                            <Checkbox
                              {...field}
                              checked={field.value}
                              color="primary"
                            />
                          }
                          label="Remember me"
                        />
                      )}
                    />

                    <Link
                      component={RouterLink}
                      to="/auth/forgot-password"
                      variant="body2"
                      sx={{ 
                        textDecoration: 'none',
                        '&:hover': { textDecoration: 'underline' }
                      }}
                    >
                      Forgot password?
                    </Link>
                  </Box>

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
                        Signing in...
                      </Box>
                    ) : (
                      'Sign In'
                    )}
                  </Button>

                  <Box sx={{ textAlign: 'center' }}>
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
              </Paper>
            </Fade>
          </Grid>
        </Grid>
      </Container>
    </Box>
  );
};