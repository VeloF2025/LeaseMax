// 🟢 WORKING: Theme settings component

import React from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  FormControl,
  RadioGroup,
  FormControlLabel,
  Radio,
  Switch,
  Divider,
  Alert,
} from '@mui/material';
import {
  Palette,
  LightMode,
  DarkMode,
  SettingsBrightness,
} from '@mui/icons-material';

import { useAppDispatch, useAppSelector } from '@/store';
import { toggleTheme, setTheme } from '@/store/slices/uiSlice';

export const ThemeSettings: React.FC = () => {
  const dispatch = useAppDispatch();
  const { theme } = useAppSelector((state) => state.ui);

  const handleThemeChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const mode = event.target.value as 'light' | 'dark';
    dispatch(setTheme(mode));
  };

  const handleToggleTheme = () => {
    dispatch(toggleTheme());
  };

  return (
    <Box>
      <Card>
        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 3 }}>
            <Palette color="primary" />
            <Typography variant="h6" component="h2">
              Theme Settings
            </Typography>
          </Box>

          <Alert severity="info" sx={{ mb: 3 }}>
            Choose your preferred theme mode. Your selection will be saved and applied across all sessions.
          </Alert>

          <FormControl component="fieldset" sx={{ width: '100%' }}>
            <Typography variant="subtitle1" gutterBottom>
              Theme Mode
            </Typography>
            <RadioGroup
              value={theme.mode}
              onChange={handleThemeChange}
              sx={{ gap: 2 }}
            >
              <FormControlLabel
                value="light"
                control={<Radio />}
                label={
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <LightMode sx={{ fontSize: 20 }} />
                    <Box>
                      <Typography variant="body1">Light Theme</Typography>
                      <Typography variant="body2" color="text.secondary">
                        Clean and bright interface
                      </Typography>
                    </Box>
                  </Box>
                }
                sx={{
                  border: 1,
                  borderColor: theme.mode === 'light' ? 'primary.main' : 'divider',
                  borderRadius: 1,
                  p: 1.5,
                  m: 0,
                  '&:hover': {
                    backgroundColor: 'action.hover',
                  },
                }}
              />
              
              <FormControlLabel
                value="dark"
                control={<Radio />}
                label={
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <DarkMode sx={{ fontSize: 20 }} />
                    <Box>
                      <Typography variant="body1">Dark Theme</Typography>
                      <Typography variant="body2" color="text.secondary">
                        Easy on the eyes in low light
                      </Typography>
                    </Box>
                  </Box>
                }
                sx={{
                  border: 1,
                  borderColor: theme.mode === 'dark' ? 'primary.main' : 'divider',
                  borderRadius: 1,
                  p: 1.5,
                  m: 0,
                  '&:hover': {
                    backgroundColor: 'action.hover',
                  },
                }}
              />
            </RadioGroup>
          </FormControl>

          <Divider sx={{ my: 3 }} />

          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <SettingsBrightness />
              <Box>
                <Typography variant="body1">
                  Quick Theme Toggle
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Toggle between light and dark themes instantly
                </Typography>
              </Box>
            </Box>
            <Switch
              checked={theme.mode === 'dark'}
              onChange={handleToggleTheme}
              color="primary"
            />
          </Box>

          <Box sx={{ mt: 3, p: 2, bgcolor: 'background.default', borderRadius: 1 }}>
            <Typography variant="body2" color="text.secondary">
              <strong>Current Theme:</strong> {theme.mode.charAt(0).toUpperCase() + theme.mode.slice(1)} Mode
            </Typography>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
};