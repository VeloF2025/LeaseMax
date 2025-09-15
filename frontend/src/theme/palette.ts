/**
 * MUI Palette Configuration
 * Color system for light and dark themes
 */

import { PaletteOptions } from '@mui/material/styles';

export const palette = (mode: 'light' | 'dark'): PaletteOptions => ({
  mode,
  primary: {
    main: '#2563eb', // Blue 600
    light: '#60a5fa', // Blue 400
    dark: '#1e40af', // Blue 800
    contrastText: '#ffffff',
  },
  secondary: {
    main: '#7c3aed', // Violet 600
    light: '#a78bfa', // Violet 400
    dark: '#5b21b6', // Violet 800
    contrastText: '#ffffff',
  },
  error: {
    main: '#dc2626', // Red 600
    light: '#f87171', // Red 400
    dark: '#991b1b', // Red 800
    contrastText: '#ffffff',
  },
  warning: {
    main: '#d97706', // Amber 600 - Better contrast ratio (4.7:1)
    light: '#f59e0b', // Amber 500
    dark: '#92400e', // Amber 700
    contrastText: '#ffffff', // White text for better contrast
  },
  info: {
    main: '#0891b2', // Cyan 600
    light: '#22d3ee', // Cyan 400
    dark: '#065f46', // Cyan 900
    contrastText: '#ffffff',
  },
  success: {
    main: '#059669', // Emerald 600
    light: '#34d399', // Emerald 400
    dark: '#047857', // Emerald 700
    contrastText: '#ffffff',
  },
  grey: {
    50: '#f9fafb',
    100: '#f3f4f6',
    200: '#e5e7eb',
    300: '#d1d5db',
    400: '#9ca3af',
    500: '#6b7280',
    600: '#4b5563',
    700: '#374151',
    800: '#1f2937',
    900: '#111827',
  },
  ...(mode === 'light'
    ? {
        background: {
          default: '#f9fafb',
          paper: '#ffffff',
        },
        text: {
          primary: '#111827',
          secondary: '#4b5563',
          disabled: '#9ca3af',
        },
        divider: 'rgba(0, 0, 0, 0.08)',
        action: {
          active: '#6b7280',
          hover: 'rgba(0, 0, 0, 0.04)',
          selected: 'rgba(0, 0, 0, 0.08)',
          disabled: 'rgba(0, 0, 0, 0.26)',
          disabledBackground: 'rgba(0, 0, 0, 0.12)',
        },
      }
    : {
        background: {
          default: '#0f172a',
          paper: '#1e293b',
        },
        text: {
          primary: '#f1f5f9',
          secondary: '#cbd5e1',
          disabled: '#64748b',
        },
        divider: 'rgba(255, 255, 255, 0.12)',
        action: {
          active: '#cbd5e1',
          hover: 'rgba(255, 255, 255, 0.08)',
          selected: 'rgba(255, 255, 255, 0.16)',
          disabled: 'rgba(255, 255, 255, 0.3)',
          disabledBackground: 'rgba(255, 255, 255, 0.12)',
        },
      }),
});

// Additional custom colors
export const customColors = {
  // Status colors
  status: {
    pending: '#f59e0b',
    active: '#10b981',
    inactive: '#6b7280',
    expired: '#ef4444',
    completed: '#059669',
  },
  // Chart colors
  chart: {
    primary: '#2563eb',
    secondary: '#7c3aed',
    tertiary: '#06b6d4',
    quaternary: '#10b981',
    quinary: '#f59e0b',
    senary: '#ef4444',
  },
  // Gradient colors
  gradients: {
    primary: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    secondary: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
    success: 'linear-gradient(135deg, #13b955 0%, #06b6d4 100%)',
    warning: 'linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)',
    info: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
  },
  // Semantic colors
  semantic: {
    rent: '#10b981',
    maintenance: '#f59e0b',
    utilities: '#06b6d4',
    late: '#ef4444',
    upcoming: '#7c3aed',
  },
};

export default palette;