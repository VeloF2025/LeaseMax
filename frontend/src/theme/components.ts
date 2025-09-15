/**
 * MUI Components Theme Overrides
 * Custom component styling and default props
 */

import { Components, Theme } from '@mui/material/styles';

export const components = (mode: 'light' | 'dark'): Components<Theme> => ({
  MuiButton: {
    defaultProps: {
      disableElevation: true,
    },
    styleOverrides: {
      root: {
        borderRadius: 8,
        textTransform: 'none',
        fontWeight: 600,
        padding: '8px 16px',
      },
      sizeLarge: {
        padding: '12px 24px',
        fontSize: '1rem',
      },
      sizeSmall: {
        padding: '6px 12px',
        fontSize: '0.813rem',
      },
      containedPrimary: {
        boxShadow: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
        '&:hover': {
          boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
        },
      },
      outlinedPrimary: {
        borderWidth: 2,
        '&:hover': {
          borderWidth: 2,
        },
      },
    },
  },
  
  MuiTextField: {
    defaultProps: {
      variant: 'outlined',
      size: 'medium',
    },
    styleOverrides: {
      root: {
        '& .MuiOutlinedInput-root': {
          borderRadius: 8,
        },
      },
    },
  },
  
  MuiOutlinedInput: {
    styleOverrides: {
      root: {
        '&:hover .MuiOutlinedInput-notchedOutline': {
          borderColor: mode === 'light' ? '#9ca3af' : '#4b5563',
        },
      },
      notchedOutline: {
        borderColor: mode === 'light' ? '#e5e7eb' : '#374151',
      },
    },
  },
  
  MuiCard: {
    defaultProps: {
      elevation: 0,
    },
    styleOverrides: {
      root: {
        borderRadius: 12,
        border: `1px solid ${mode === 'light' ? '#e5e7eb' : '#374151'}`,
        boxShadow: mode === 'light' 
          ? '0 1px 3px 0 rgb(0 0 0 / 0.1)' 
          : '0 1px 3px 0 rgb(0 0 0 / 0.3)',
      },
    },
  },
  
  MuiPaper: {
    defaultProps: {
      elevation: 0,
    },
    styleOverrides: {
      root: {
        backgroundImage: 'none',
      },
      elevation1: {
        boxShadow: mode === 'light'
          ? '0 1px 3px 0 rgb(0 0 0 / 0.1)'
          : '0 1px 3px 0 rgb(0 0 0 / 0.3)',
      },
      elevation2: {
        boxShadow: mode === 'light'
          ? '0 4px 6px -1px rgb(0 0 0 / 0.1)'
          : '0 4px 6px -1px rgb(0 0 0 / 0.3)',
      },
      rounded: {
        borderRadius: 12,
      },
    },
  },
  
  MuiAppBar: {
    defaultProps: {
      elevation: 0,
    },
    styleOverrides: {
      root: {
        borderBottom: `1px solid ${mode === 'light' ? '#e5e7eb' : '#374151'}`,
        backgroundColor: mode === 'light' ? '#ffffff' : '#1e293b',
        color: mode === 'light' ? '#111827' : '#f1f5f9',
      },
    },
  },
  
  MuiDrawer: {
    styleOverrides: {
      paper: {
        borderRight: `1px solid ${mode === 'light' ? '#e5e7eb' : '#374151'}`,
      },
    },
  },
  
  MuiDialog: {
    styleOverrides: {
      paper: {
        borderRadius: 16,
      },
    },
  },
  
  MuiDialogTitle: {
    styleOverrides: {
      root: {
        fontSize: '1.25rem',
        fontWeight: 600,
      },
    },
  },
  
  MuiChip: {
    styleOverrides: {
      root: {
        borderRadius: 6,
        fontWeight: 500,
      },
      sizeSmall: {
        fontSize: '0.75rem',
      },
    },
  },
  
  MuiAlert: {
    styleOverrides: {
      root: {
        borderRadius: 8,
      },
      standardSuccess: {
        backgroundColor: mode === 'light' ? '#f0fdf4' : '#064e3b',
        color: mode === 'light' ? '#065f46' : '#34d399',
      },
      standardError: {
        backgroundColor: mode === 'light' ? '#fef2f2' : '#7f1d1d',
        color: mode === 'light' ? '#991b1b' : '#fca5a5',
      },
      standardWarning: {
        backgroundColor: mode === 'light' ? '#fffbeb' : '#78350f',
        color: mode === 'light' ? '#92400e' : '#fde68a',
      },
      standardInfo: {
        backgroundColor: mode === 'light' ? '#eff6ff' : '#1e3a8a',
        color: mode === 'light' ? '#1e40af' : '#93c5fd',
      },
    },
  },
  
  MuiTableCell: {
    styleOverrides: {
      root: {
        borderBottom: `1px solid ${mode === 'light' ? '#f3f4f6' : '#374151'}`,
      },
      head: {
        fontWeight: 600,
        backgroundColor: mode === 'light' ? '#f9fafb' : '#1e293b',
      },
    },
  },
  
  MuiTableRow: {
    styleOverrides: {
      root: {
        '&:hover': {
          backgroundColor: mode === 'light' 
            ? 'rgba(0, 0, 0, 0.02)' 
            : 'rgba(255, 255, 255, 0.02)',
        },
      },
    },
  },
  
  MuiTabs: {
    styleOverrides: {
      root: {
        borderBottom: `1px solid ${mode === 'light' ? '#e5e7eb' : '#374151'}`,
      },
      indicator: {
        height: 3,
        borderRadius: '3px 3px 0 0',
      },
    },
  },
  
  MuiTab: {
    styleOverrides: {
      root: {
        textTransform: 'none',
        fontWeight: 500,
        fontSize: '0.875rem',
        minHeight: 48,
      },
    },
  },
  
  MuiSwitch: {
    styleOverrides: {
      root: {
        width: 42,
        height: 26,
        padding: 0,
      },
      switchBase: {
        padding: 0,
        margin: 2,
        '&.Mui-checked': {
          transform: 'translateX(16px)',
        },
      },
      thumb: {
        width: 22,
        height: 22,
      },
      track: {
        borderRadius: 26 / 2,
        opacity: 1,
        backgroundColor: mode === 'light' ? '#e5e7eb' : '#4b5563',
      },
    },
  },
  
  MuiTooltip: {
    styleOverrides: {
      tooltip: {
        backgroundColor: mode === 'light' ? '#1f2937' : '#f3f4f6',
        color: mode === 'light' ? '#f9fafb' : '#111827',
        fontSize: '0.75rem',
        fontWeight: 500,
        padding: '6px 12px',
        borderRadius: 6,
      },
      arrow: {
        color: mode === 'light' ? '#1f2937' : '#f3f4f6',
      },
    },
  },
  
  MuiDivider: {
    styleOverrides: {
      root: {
        borderColor: mode === 'light' ? '#e5e7eb' : '#374151',
      },
    },
  },
  
  MuiSkeleton: {
    styleOverrides: {
      root: {
        backgroundColor: mode === 'light' 
          ? 'rgba(0, 0, 0, 0.06)' 
          : 'rgba(255, 255, 255, 0.06)',
      },
    },
  },
  
  MuiLinearProgress: {
    styleOverrides: {
      root: {
        borderRadius: 4,
        height: 6,
        backgroundColor: mode === 'light' ? '#e5e7eb' : '#374151',
      },
    },
  },
  
  MuiCircularProgress: {
    styleOverrides: {
      root: {
        color: mode === 'light' ? '#2563eb' : '#60a5fa',
      },
    },
  },
  
  MuiBreadcrumbs: {
    styleOverrides: {
      separator: {
        color: mode === 'light' ? '#9ca3af' : '#6b7280',
      },
    },
  },
  
  MuiAvatar: {
    styleOverrides: {
      root: {
        backgroundColor: mode === 'light' ? '#e5e7eb' : '#4b5563',
        color: mode === 'light' ? '#4b5563' : '#e5e7eb',
        fontWeight: 600,
      },
    },
  },
  
  MuiBackdrop: {
    styleOverrides: {
      root: {
        backgroundColor: mode === 'light' 
          ? 'rgba(0, 0, 0, 0.5)' 
          : 'rgba(0, 0, 0, 0.8)',
      },
    },
  },
  
  MuiPopover: {
    styleOverrides: {
      paper: {
        borderRadius: 8,
        boxShadow: mode === 'light'
          ? '0 10px 15px -3px rgb(0 0 0 / 0.1)'
          : '0 10px 15px -3px rgb(0 0 0 / 0.3)',
      },
    },
  },
  
  MuiMenu: {
    styleOverrides: {
      paper: {
        borderRadius: 8,
        marginTop: 8,
        minWidth: 180,
        boxShadow: mode === 'light'
          ? '0 10px 15px -3px rgb(0 0 0 / 0.1)'
          : '0 10px 15px -3px rgb(0 0 0 / 0.3)',
      },
    },
  },
  
  MuiMenuItem: {
    styleOverrides: {
      root: {
        fontSize: '0.875rem',
        padding: '8px 16px',
        '&:hover': {
          backgroundColor: mode === 'light' 
            ? 'rgba(0, 0, 0, 0.04)' 
            : 'rgba(255, 255, 255, 0.04)',
        },
      },
    },
  },
  
  MuiListItemButton: {
    styleOverrides: {
      root: {
        borderRadius: 8,
        '&.Mui-selected': {
          backgroundColor: mode === 'light' 
            ? 'rgba(37, 99, 235, 0.08)' 
            : 'rgba(96, 165, 250, 0.08)',
        },
      },
    },
  },
  
  MuiListItemIcon: {
    styleOverrides: {
      root: {
        minWidth: 40,
        color: mode === 'light' ? '#6b7280' : '#9ca3af',
      },
    },
  },
});

export default components;