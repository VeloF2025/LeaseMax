/**
 * MUI Theme Configuration
 * Comprehensive theme setup for LeaseMax application
 */

import { createTheme, ThemeOptions } from '@mui/material/styles';
import { palette } from './palette';
import { typography } from './typography';
import { components } from './components';
import { breakpoints } from './breakpoints';
import { shadows } from './shadows';

// Theme mode type
export type ThemeMode = 'light' | 'dark';

// Create theme function
export const createAppTheme = (mode: ThemeMode = 'light') => {
  const themeOptions: ThemeOptions = {
    palette: palette(mode),
    typography: typography,
    components: components(mode),
    breakpoints: breakpoints,
    shadows: shadows,
    shape: {
      borderRadius: 8,
    },
    spacing: 8,
    transitions: {
      duration: {
        shortest: 150,
        shorter: 200,
        short: 250,
        standard: 300,
        complex: 375,
        enteringScreen: 225,
        leavingScreen: 195,
      },
      easing: {
        easeInOut: 'cubic-bezier(0.4, 0, 0.2, 1)',
        easeOut: 'cubic-bezier(0.0, 0, 0.2, 1)',
        easeIn: 'cubic-bezier(0.4, 0, 1, 1)',
        sharp: 'cubic-bezier(0.4, 0, 0.6, 1)',
      },
    },
  };

  return createTheme(themeOptions);
};

// Light theme export
export const lightTheme = createAppTheme('light');

// Dark theme export
export const darkTheme = createAppTheme('dark');

// Default theme export
export const theme = lightTheme;

export default theme;