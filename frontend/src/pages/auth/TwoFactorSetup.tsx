// 🟢 WORKING: Two-Factor Authentication Setup page with QR code and backup codes

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm, Controller } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import {
  Box,
  Paper,
  TextField,
  Button,
  Typography,
  Container,
  Card,
  CardContent,
  Grid,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Divider,
  Alert,
  Stepper,
  Step,
  StepLabel,
  StepContent,
  Chip,
  useTheme,
  alpha,
  Fade,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';
import {
  QrCode,
  Security,
  CheckCircle,
  Download,
  ContentCopy,
  Smartphone,
  Warning,
  ArrowBack,
  ArrowForward,
  Shield,
  Key,
  Backup,
} from '@mui/icons-material';
import { authService } from '@/api/services/auth.service';
import { useSnackbar } from 'notistack';
import type { TwoFactorSetupResponse, TwoFactorVerifyRequest } from '@/types/auth.types';

const verificationSchema = yup.object({
  code: yup
    .string()
    .matches(/^\d{6}$/, 'Verification code must be 6 digits')
    .required('Verification code is required'),
});

const steps = [
  'Install Authenticator App',
  'Scan QR Code',
  'Verify Setup',
  'Save Backup Codes',
];

interface VerificationFormData {
  code: string;
}

export const TwoFactorSetup: React.FC = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  
  const [activeStep, setActiveStep] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [setupData, setSetupData] = useState<TwoFactorSetupResponse | null>(null);
  const [isVerified, setIsVerified] = useState(false);
  const [showBackupCodes, setShowBackupCodes] = useState(false);
  const [backupCodesSaved, setBackupCodesSaved] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
    setError,
    reset,
  } = useForm<VerificationFormData>({
    resolver: yupResolver(verificationSchema),
    defaultValues: {
      code: '',
    },
  });

  useEffect(() => {
    // Initialize 2FA setup when component mounts
    initializeTwoFactorSetup();
  }, []);

  const initializeTwoFactorSetup = async () => {
    setIsLoading(true);
    try {
      const response = await authService.enable2FA();
      setSetupData(response);
    } catch (error: any) {
      enqueueSnackbar(error.message || 'Failed to initialize 2FA setup', { variant: 'error' });
      navigate('/profile');
    } finally {
      setIsLoading(false);
    }
  };

  const handleNext = () => {
    setActiveStep((prevStep) => prevStep + 1);
  };

  const handleBack = () => {
    setActiveStep((prevStep) => prevStep - 1);
  };

  const onVerificationSubmit = async (data: VerificationFormData) => {
    if (!setupData) return;

    setIsLoading(true);
    try {
      await authService.verify2FA({
        code: data.code,
        remember_device: false,
      });
      
      setIsVerified(true);
      enqueueSnackbar('2FA setup verified successfully!', { variant: 'success' });
      handleNext();
    } catch (error: any) {
      if (error.response?.status === 400) {
        setError('code', { message: 'Invalid verification code. Please try again.' });
      } else {
        enqueueSnackbar(error.message || 'Verification failed', { variant: 'error' });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      enqueueSnackbar('Copied to clipboard!', { variant: 'success' });
    }).catch(() => {
      enqueueSnackbar('Failed to copy to clipboard', { variant: 'error' });
    });
  };

  const handleDownloadBackupCodes = () => {
    if (!setupData) return;

    const codesText = setupData.backup_codes.join('\n');
    const blob = new Blob([codesText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'leasemax-backup-codes.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    enqueueSnackbar('Backup codes downloaded successfully', { variant: 'success' });
  };

  const handleFinish = () => {
    enqueueSnackbar('Two-Factor Authentication has been enabled successfully!', { 
      variant: 'success',
      autoHideDuration: 5000,
    });
    navigate('/profile');
  };

  const renderStepContent = (step: number) => {
    switch (step) {
      case 0:
        return (
          <Box>
            <Typography variant="h6" sx={{ mb: 2 }}>
              Install an Authenticator App
            </Typography>
            <Typography variant="body1" sx={{ mb: 3 }}>
              First, you'll need to install an authenticator app on your mobile device. 
              We recommend one of the following apps:
            </Typography>
            
            <Grid container spacing={2}>
              {[
                { name: 'Google Authenticator', description: 'Free app from Google' },
                { name: 'Microsoft Authenticator', description: 'Free app from Microsoft' },
                { name: 'Authy', description: 'Multi-device support' },
                { name: '1Password', description: 'Built into 1Password app' },
              ].map((app, index) => (
                <Grid item xs={12} sm={6} key={index}>
                  <Card variant="outlined">
                    <CardContent>
                      <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                        <Smartphone sx={{ mr: 1, color: 'primary.main' }} />
                        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                          {app.name}
                        </Typography>
                      </Box>
                      <Typography variant="body2" color="text.secondary">
                        {app.description}
                      </Typography>
                    </CardContent>
                  </Card>
                </Grid>
              ))}
            </Grid>

            <Alert severity="info" sx={{ mt: 3 }}>
              Download any of these apps from your device's app store before proceeding to the next step.
            </Alert>
          </Box>
        );

      case 1:
        return (
          <Box>
            <Typography variant="h6" sx={{ mb: 2 }}>
              Scan the QR Code
            </Typography>
            <Typography variant="body1" sx={{ mb: 3 }}>
              Open your authenticator app and scan the QR code below, or manually enter the secret key.
            </Typography>

            {setupData && (
              <Grid container spacing={3}>
                <Grid item xs={12} md={6}>
                  <Card>
                    <CardContent sx={{ textAlign: 'center' }}>
                      <Typography variant="subtitle1" sx={{ mb: 2 }}>
                        QR Code
                      </Typography>
                      <Box
                        sx={{
                          display: 'inline-block',
                          p: 2,
                          border: 1,
                          borderColor: 'divider',
                          borderRadius: 1,
                          bgcolor: 'white',
                        }}
                      >
                        <img
                          src={setupData.qr_code}
                          alt="QR Code for 2FA setup"
                          style={{ width: 200, height: 200 }}
                        />
                      </Box>
                    </CardContent>
                  </Card>
                </Grid>

                <Grid item xs={12} md={6}>
                  <Card>
                    <CardContent>
                      <Typography variant="subtitle1" sx={{ mb: 2 }}>
                        Manual Entry
                      </Typography>
                      <Typography variant="body2" sx={{ mb: 2 }}>
                        If you can't scan the QR code, manually enter this secret key:
                      </Typography>
                      <Box
                        sx={{
                          p: 2,
                          bgcolor: alpha(theme.palette.primary.main, 0.05),
                          borderRadius: 1,
                          fontFamily: 'monospace',
                          wordBreak: 'break-all',
                          mb: 2,
                        }}
                      >
                        {setupData.secret_key}
                      </Box>
                      <Button
                        variant="outlined"
                        size="small"
                        startIcon={<ContentCopy />}
                        onClick={() => handleCopyToClipboard(setupData.secret_key)}
                        fullWidth
                      >
                        Copy Secret Key
                      </Button>
                    </CardContent>
                  </Card>
                </Grid>
              </Grid>
            )}

            <Alert severity="warning" sx={{ mt: 3 }}>
              <Typography variant="body2">
                Keep your secret key safe! You'll need it if you lose access to your authenticator app.
              </Typography>
            </Alert>
          </Box>
        );

      case 2:
        return (
          <Box>
            <Typography variant="h6" sx={{ mb: 2 }}>
              Verify Your Setup
            </Typography>
            <Typography variant="body1" sx={{ mb: 3 }}>
              Enter the 6-digit code from your authenticator app to verify the setup.
            </Typography>

            <form onSubmit={handleSubmit(onVerificationSubmit)}>
              <Controller
                name="code"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Verification Code"
                    placeholder="000000"
                    fullWidth
                    error={!!errors.code}
                    helperText={errors.code?.message || 'Enter the 6-digit code from your authenticator app'}
                    sx={{ mb: 3 }}
                    inputProps={{
                      maxLength: 6,
                      style: { textAlign: 'center', fontSize: '1.5rem', letterSpacing: '0.5em' },
                    }}
                  />
                )}
              />

              <Button
                type="submit"
                variant="contained"
                size="large"
                disabled={isLoading}
                sx={{ width: '100%', mb: 2 }}
              >
                {isLoading ? (
                  <CircularProgress size={24} color="inherit" />
                ) : (
                  'Verify Code'
                )}
              </Button>
            </form>

            <Alert severity="info">
              <Typography variant="body2">
                The code changes every 30 seconds. If it doesn't work, wait for a new code and try again.
              </Typography>
            </Alert>
          </Box>
        );

      case 3:
        return (
          <Box>
            <Typography variant="h6" sx={{ mb: 2 }}>
              Save Your Backup Codes
            </Typography>
            <Typography variant="body1" sx={{ mb: 3 }}>
              Save these backup codes in a safe place. You can use them to access your account 
              if you lose your authenticator device.
            </Typography>

            {setupData && (
              <Card sx={{ mb: 3 }}>
                <CardContent>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                    <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                      Backup Codes
                    </Typography>
                    <Box>
                      <Button
                        size="small"
                        startIcon={<ContentCopy />}
                        onClick={() => handleCopyToClipboard(setupData.backup_codes.join('\n'))}
                        sx={{ mr: 1 }}
                      >
                        Copy
                      </Button>
                      <Button
                        size="small"
                        startIcon={<Download />}
                        onClick={handleDownloadBackupCodes}
                      >
                        Download
                      </Button>
                    </Box>
                  </Box>
                  
                  <Grid container spacing={1}>
                    {setupData.backup_codes.map((code, index) => (
                      <Grid item xs={6} sm={4} md={3} key={index}>
                        <Box
                          sx={{
                            p: 1,
                            bgcolor: alpha(theme.palette.primary.main, 0.05),
                            borderRadius: 1,
                            fontFamily: 'monospace',
                            textAlign: 'center',
                            fontSize: '0.9rem',
                          }}
                        >
                          {code}
                        </Box>
                      </Grid>
                    ))}
                  </Grid>
                </CardContent>
              </Card>
            )}

            <Alert severity="error" sx={{ mb: 3 }}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                Important: Each backup code can only be used once.
              </Typography>
              <Typography variant="body2">
                Store these codes in a password manager or print them and keep them in a secure location.
              </Typography>
            </Alert>

            <Card sx={{ bgcolor: alpha(theme.palette.success.main, 0.05) }}>
              <CardContent>
                <List dense>
                  <ListItem>
                    <ListItemIcon>
                      <CheckCircle color="success" />
                    </ListItemIcon>
                    <ListItemText
                      primary="Two-Factor Authentication Enabled"
                      secondary="Your account is now protected with 2FA"
                    />
                  </ListItem>
                  <ListItem>
                    <ListItemIcon>
                      <Backup color="success" />
                    </ListItemIcon>
                    <ListItemText
                      primary="Backup Codes Generated"
                      secondary="Use these if you lose access to your authenticator"
                    />
                  </ListItem>
                  <ListItem>
                    <ListItemIcon>
                      <Shield color="success" />
                    </ListItemIcon>
                    <ListItemText
                      primary="Enhanced Security"
                      secondary="Your account is now more secure against unauthorized access"
                    />
                  </ListItem>
                </List>
              </CardContent>
            </Card>
          </Box>
        );

      default:
        return null;
    }
  };

  if (isLoading && !setupData) {
    return (
      <Box
        sx={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Paper elevation={8} sx={{ p: 4, textAlign: 'center', maxWidth: 400 }}>
          <CircularProgress size={48} sx={{ mb: 2 }} />
          <Typography variant="h6">Setting up Two-Factor Authentication...</Typography>
          <Typography variant="body2" color="text.secondary">
            Please wait while we prepare your 2FA setup.
          </Typography>
        </Paper>
      </Box>
    );
  }

  return (
    <Box
      sx={{
        minHeight: '100vh',
        background: `linear-gradient(135deg, ${alpha(theme.palette.primary.main, 0.1)} 0%, ${alpha(theme.palette.secondary.main, 0.05)} 100%)`,
        py: 3,
      }}
    >
      <Container component="main" maxWidth="md">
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
              <Security sx={{ fontSize: 48, color: 'primary.main', mb: 2 }} />
              <Typography variant="h4" sx={{ fontWeight: 700, color: 'primary.main', mb: 1 }}>
                Two-Factor Authentication Setup
              </Typography>
              <Typography variant="h6" color="text.secondary">
                Add an extra layer of security to your account
              </Typography>
            </Box>

            {/* Stepper */}
            <Stepper activeStep={activeStep} sx={{ mb: 4 }}>
              {steps.map((label) => (
                <Step key={label}>
                  <StepLabel>{label}</StepLabel>
                </Step>
              ))}
            </Stepper>

            {/* Step Content */}
            <Box sx={{ mb: 4 }}>
              {renderStepContent(activeStep)}
            </Box>

            {/* Navigation */}
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <Button
                disabled={activeStep === 0}
                onClick={handleBack}
                startIcon={<ArrowBack />}
              >
                Back
              </Button>

              <Box>
                {activeStep === steps.length - 1 ? (
                  <Button
                    variant="contained"
                    onClick={handleFinish}
                    endIcon={<CheckCircle />}
                    sx={{
                      px: 4,
                      py: 1.5,
                      textTransform: 'none',
                      fontSize: 16,
                      fontWeight: 600,
                    }}
                  >
                    Complete Setup
                  </Button>
                ) : (
                  <Button
                    variant="contained"
                    onClick={handleNext}
                    disabled={activeStep === 2 && !isVerified}
                    endIcon={<ArrowForward />}
                    sx={{
                      px: 4,
                      py: 1.5,
                      textTransform: 'none',
                      fontSize: 16,
                      fontWeight: 600,
                    }}
                  >
                    {activeStep === 2 ? 'Continue' : 'Next'}
                  </Button>
                )}
              </Box>
            </Box>

            {/* Footer */}
            <Divider sx={{ mt: 4, mb: 2 }} />
            <Box sx={{ textAlign: 'center' }}>
              <Typography variant="body2" color="text.secondary">
                Need help? Contact our{' '}
                <Button variant="text" size="small" sx={{ textTransform: 'none' }}>
                  support team
                </Button>
              </Typography>
            </Box>
          </Paper>
        </Fade>
      </Container>
    </Box>
  );
};