// 🟢 WORKING: Redux store type definitions

import type { User, Tenant } from '@/types';

export interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  tokens: {
    access: string | null;
    refresh: string | null;
  };
  currentTenant: Tenant | null;
  availableTenants: Tenant[];
}

export interface UIState {
  theme: {
    mode: 'light' | 'dark';
  };
  sidebarOpen: boolean;
  loading: {
    global: boolean;
    page: boolean;
  };
  snackbar: {
    open: boolean;
    message: string;
    severity: 'success' | 'error' | 'warning' | 'info';
  };
}

export interface RootState {
  auth: AuthState;
  ui: UIState;
}