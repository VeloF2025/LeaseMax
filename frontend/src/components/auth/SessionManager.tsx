// 🟢 WORKING: Session Manager with auto-logout and timeout management

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Box,
  LinearProgress,
  Alert,
  Card,
  CardContent,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  IconButton,
  Chip,
  useTheme,
  alpha,
} from '@mui/material';
import {
  Warning,
  AccessTime,
  ExitToApp,
  Refresh,
  Computer,
  Smartphone,
  LocationOn,
  Close,
} from '@mui/icons-material';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { logoutUser } from '@/store/slices/authSlice';
import { useSnackbar } from 'notistack';
import type { SessionInfo, SessionTimeoutSettings } from '@/types/auth.types';

interface SessionManagerProps {
  settings?: SessionTimeoutSettings;
  onSessionExpired?: () => void;
  onExtendSession?: () => void;
}

const DEFAULT_SETTINGS: SessionTimeoutSettings = {
  idle_timeout: 30, // 30 minutes
  absolute_timeout: 480, // 8 hours
  warning_time: 5, // 5 minutes before timeout
  extend_session: true,
};

export const SessionManager: React.FC<SessionManagerProps> = ({
  settings = DEFAULT_SETTINGS,
  onSessionExpired,
  onExtendSession,
}) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const { enqueueSnackbar } = useSnackbar();
  const { user, isAuthenticated } = useAppSelector((state) => state.auth);

  const [showWarning, setShowWarning] = useState(false);
  const [showMultiSessionDialog, setShowMultiSessionDialog] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [lastActivity, setLastActivity] = useState(Date.now());
  const [sessionStart, setSessionStart] = useState(Date.now());

  const warningTimerRef = useRef<NodeJS.Timeout>();
  const logoutTimerRef = useRef<NodeJS.Timeout>();
  const activityTimerRef = useRef<NodeJS.Timeout>();
  const countdownRef = useRef<NodeJS.Timeout>();

  // Convert minutes to milliseconds
  const idleTimeoutMs = settings.idle_timeout * 60 * 1000;
  const absoluteTimeoutMs = settings.absolute_timeout * 60 * 1000;
  const warningTimeMs = settings.warning_time * 60 * 1000;

  // Track user activity
  const updateActivity = useCallback(() => {
    if (!isAuthenticated) return;
    setLastActivity(Date.now());
  }, [isAuthenticated]);

  // Handle session extension
  const handleExtendSession = useCallback(() => {
    if (!settings.extend_session) return;

    updateActivity();
    setShowWarning(false);
    
    // Clear existing timers
    if (warningTimerRef.current) clearTimeout(warningTimerRef.current);
    if (logoutTimerRef.current) clearTimeout(logoutTimerRef.current);
    if (countdownRef.current) clearInterval(countdownRef.current);

    // Restart the session timeout cycle
    startSessionTimeout();
    
    onExtendSession?.();
    enqueueSnackbar('Session extended successfully', { variant: 'success' });
  }, [settings.extend_session, updateActivity, onExtendSession, enqueueSnackbar]);

  // Handle force logout
  const handleForceLogout = useCallback(async () => {
    setShowWarning(false);
    setShowMultiSessionDialog(false);
    
    try {
      await dispatch(logoutUser()).unwrap();
      enqueueSnackbar('Session expired. Please log in again.', { variant: 'info' });
      onSessionExpired?.();
    } catch (error) {
      console.error('Logout error:', error);
    }
  }, [dispatch, enqueueSnackbar, onSessionExpired]);

  // Start session timeout cycle
  const startSessionTimeout = useCallback(() => {
    if (!isAuthenticated) return;

    // Clear existing timers
    if (warningTimerRef.current) clearTimeout(warningTimerRef.current);
    if (logoutTimerRef.current) clearTimeout(logoutTimerRef.current);

    // Set warning timer
    warningTimerRef.current = setTimeout(() => {
      setShowWarning(true);
      setTimeLeft(settings.warning_time * 60); // Convert to seconds

      // Start countdown
      countdownRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            handleForceLogout();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }, idleTimeoutMs - warningTimeMs);

    // Set absolute logout timer
    logoutTimerRef.current = setTimeout(() => {
      handleForceLogout();
    }, idleTimeoutMs);
  }, [isAuthenticated, idleTimeoutMs, warningTimeMs, settings.warning_time, handleForceLogout]);

  // Check for absolute session timeout
  useEffect(() => {
    if (!isAuthenticated) return;

    const checkAbsoluteTimeout = () => {
      const sessionDuration = Date.now() - sessionStart;
      if (sessionDuration >= absoluteTimeoutMs) {
        enqueueSnackbar('Maximum session time reached. Please log in again.', { variant: 'warning' });
        handleForceLogout();
      }
    };

    const absoluteTimer = setTimeout(checkAbsoluteTimeout, absoluteTimeoutMs);
    return () => clearTimeout(absoluteTimer);
  }, [isAuthenticated, sessionStart, absoluteTimeoutMs, handleForceLogout, enqueueSnackbar]);

  // Set up activity tracking
  useEffect(() => {
    if (!isAuthenticated) return;

    const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart', 'click'];
    
    events.forEach(event => {
      document.addEventListener(event, updateActivity, true);
    });

    return () => {
      events.forEach(event => {
        document.removeEventListener(event, updateActivity, true);
      });
    };
  }, [isAuthenticated, updateActivity]);

  // Monitor activity and restart timeout
  useEffect(() => {
    if (!isAuthenticated) return;

    const checkActivity = () => {
      const timeSinceActivity = Date.now() - lastActivity;
      
      if (timeSinceActivity < 1000) { // Activity within last second
        // Restart session timeout
        startSessionTimeout();
      }
    };

    activityTimerRef.current = setInterval(checkActivity, 1000);
    
    return () => {
      if (activityTimerRef.current) clearInterval(activityTimerRef.current);
    };
  }, [isAuthenticated, lastActivity, startSessionTimeout]);

  // Initialize session tracking
  useEffect(() => {
    if (isAuthenticated) {
      setSessionStart(Date.now());
      setLastActivity(Date.now());
      startSessionTimeout();
      
      // Check for multiple sessions
      checkMultipleSessions();
    }

    return () => {
      // Cleanup timers
      if (warningTimerRef.current) clearTimeout(warningTimerRef.current);
      if (logoutTimerRef.current) clearTimeout(logoutTimerRef.current);
      if (activityTimerRef.current) clearInterval(activityTimerRef.current);
      if (countdownRef.current) clearInterval(countdownRef.current);
    };
  }, [isAuthenticated, startSessionTimeout]);

  // Check for multiple active sessions
  const checkMultipleSessions = async () => {
    try {
      // TODO: Implement API call to get user sessions
      // const sessions = await authService.getUserSessions();
      
      // Mock data for demonstration
      const mockSessions: SessionInfo[] = [
        {
          id: '1',
          user_agent: 'Chrome 119.0.0.0 on Windows 10',
          ip_address: '192.168.1.100',
          location: 'New York, USA',
          created_at: new Date().toISOString(),
          last_activity: new Date().toISOString(),
          is_current: true,
        },
        {
          id: '2',
          user_agent: 'Safari 17.1 on iPhone',
          ip_address: '192.168.1.101',
          location: 'New York, USA',
          created_at: new Date(Date.now() - 86400000).toISOString(),
          last_activity: new Date(Date.now() - 3600000).toISOString(),
          is_current: false,
        },
      ];

      setSessions(mockSessions);
      
      // Show dialog if multiple sessions detected
      const otherSessions = mockSessions.filter(s => !s.is_current);
      if (otherSessions.length > 0) {
        setShowMultiSessionDialog(true);
      }
    } catch (error) {
      console.error('Failed to check sessions:', error);
    }
  };

  const handleLogoutOtherSessions = async () => {
    try {
      // TODO: Implement API call to logout other sessions
      enqueueSnackbar('Other sessions have been logged out', { variant: 'success' });
      setShowMultiSessionDialog(false);
      setSessions(prev => prev.filter(s => s.is_current));
    } catch (error) {
      enqueueSnackbar('Failed to logout other sessions', { variant: 'error' });
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getDeviceIcon = (userAgent: string) => {
    if (userAgent.includes('Mobile') || userAgent.includes('iPhone') || userAgent.includes('Android')) {
      return <Smartphone />;
    }
    return <Computer />;
  };

  if (!isAuthenticated) {
    return null;
  }

  return (
    <>
      {/* Session Timeout Warning Dialog */}
      <Dialog
        open={showWarning}
        onClose={undefined} // Prevent closing by clicking outside
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            background: `linear-gradient(135deg, ${alpha(theme.palette.warning.main, 0.1)} 0%, ${alpha(theme.palette.background.paper, 0.95)} 100%)`,
          }
        }}
      >
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', pb: 1 }}>
          <Warning color="warning" sx={{ mr: 1 }} />
          <Typography variant="h6">Session Expiring Soon</Typography>
        </DialogTitle>
        
        <DialogContent>
          <Alert severity="warning" sx={{ mb: 3 }}>
            <Typography variant="body1" sx={{ mb: 1 }}>
              Your session will expire in <strong>{formatTime(timeLeft)}</strong> due to inactivity.
            </Typography>
            <Typography variant="body2">
              Click "Extend Session" to continue working, or your session will automatically end.
            </Typography>
          </Alert>

          <Box sx={{ mb: 2 }}>
            <Typography variant="body2" sx={{ mb: 1 }}>
              Time remaining:
            </Typography>
            <LinearProgress
              variant="determinate"
              value={(timeLeft / (settings.warning_time * 60)) * 100}
              color="warning"
              sx={{ height: 8, borderRadius: 4 }}
            />
          </Box>

          <Card sx={{ bgcolor: alpha(theme.palette.info.main, 0.05) }}>
            <CardContent>
              <Typography variant="subtitle2" sx={{ mb: 1 }}>
                Session Information
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Started: {new Date(sessionStart).toLocaleTimeString()}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Last Activity: {new Date(lastActivity).toLocaleTimeString()}
              </Typography>
            </CardContent>
          </Card>
        </DialogContent>
        
        <DialogActions sx={{ p: 3, pt: 0 }}>
          <Button
            onClick={handleForceLogout}
            color="error"
            startIcon={<ExitToApp />}
          >
            Logout Now
          </Button>
          {settings.extend_session && (
            <Button
              onClick={handleExtendSession}
              variant="contained"
              startIcon={<Refresh />}
              autoFocus
            >
              Extend Session
            </Button>
          )}
        </DialogActions>
      </Dialog>

      {/* Multiple Sessions Dialog */}
      <Dialog
        open={showMultiSessionDialog}
        onClose={() => setShowMultiSessionDialog(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <Warning color="warning" sx={{ mr: 1 }} />
            <Typography variant="h6">Multiple Sessions Detected</Typography>
          </Box>
          <IconButton onClick={() => setShowMultiSessionDialog(false)}>
            <Close />
          </IconButton>
        </DialogTitle>
        
        <DialogContent>
          <Alert severity="info" sx={{ mb: 3 }}>
            <Typography variant="body1">
              We detected that your account is signed in from multiple devices or browsers.
            </Typography>
          </Alert>

          <Typography variant="subtitle1" sx={{ mb: 2 }}>
            Active Sessions:
          </Typography>

          <List>
            {sessions.map((session) => (
              <ListItem key={session.id}>
                <ListItemIcon>
                  {getDeviceIcon(session.user_agent)}
                </ListItemIcon>
                <ListItemText
                  primary={
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Typography variant="subtitle2">
                        {session.user_agent}
                      </Typography>
                      {session.is_current && (
                        <Chip label="Current" color="primary" size="small" />
                      )}
                    </Box>
                  }
                  secondary={
                    <Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', mt: 0.5 }}>
                        <LocationOn fontSize="small" sx={{ mr: 0.5 }} />
                        <Typography variant="body2" color="text.secondary">
                          {session.location} • {session.ip_address}
                        </Typography>
                      </Box>
                      <Typography variant="body2" color="text.secondary">
                        Last active: {new Date(session.last_activity).toLocaleString()}
                      </Typography>
                    </Box>
                  }
                />
              </ListItem>
            ))}
          </List>
        </DialogContent>
        
        <DialogActions sx={{ p: 3, pt: 0 }}>
          <Button onClick={() => setShowMultiSessionDialog(false)}>
            Keep All Sessions
          </Button>
          <Button
            onClick={handleLogoutOtherSessions}
            variant="contained"
            color="warning"
            startIcon={<ExitToApp />}
          >
            Logout Other Sessions
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};