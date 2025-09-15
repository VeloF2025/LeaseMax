/**
 * Authentication slice for Redux store
 * Manages user authentication state, tokens, and permissions
 */

import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { User, Permission, UserRole } from '@/types/models';
import authService from '@/api/services/auth.service';
import { RootState } from '../store';

// Types
interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isInitialized: boolean;
  error: string | null;
  permissions: Permission[];
  tokenExpiry: number | null;
  lastActivity: number;
  sessionTimeout: number; // in minutes
  twoFactorRequired: boolean;
  rememberMe: boolean;
}

interface LoginCredentials {
  email: string;
  password: string;
  rememberMe?: boolean;
}

interface LoginResponse {
  user: User;
  access: string;
  refresh: string;
  expiresIn: number;
  permissions: Permission[];
  requiresTwoFactor?: boolean;
}

interface TwoFactorVerification {
  code: string;
  trustDevice?: boolean;
}

// Initial state
const initialState: AuthState = {
  user: null,
  isAuthenticated: false,
  isLoading: false,
  isInitialized: false,
  error: null,
  permissions: [],
  tokenExpiry: null,
  lastActivity: Date.now(),
  sessionTimeout: 30, // 30 minutes default
  twoFactorRequired: false,
  rememberMe: false,
};

// Async thunks
export const login = createAsyncThunk(
  'auth/login',
  async (credentials: LoginCredentials, { rejectWithValue }) => {
    try {
      const response = await authService.login(credentials);
      return response;
    } catch (error: any) {
      return rejectWithValue(error.message || 'Login failed');
    }
  }
);

export const verifyTwoFactor = createAsyncThunk(
  'auth/verifyTwoFactor',
  async (verification: TwoFactorVerification, { rejectWithValue }) => {
    try {
      const response = await authService.verifyTwoFactor(verification);
      return response;
    } catch (error: any) {
      return rejectWithValue(error.message || 'Two-factor verification failed');
    }
  }
);

export const logout = createAsyncThunk(
  'auth/logout',
  async (_, { rejectWithValue }) => {
    try {
      await authService.logout();
      return true;
    } catch (error: any) {
      return rejectWithValue(error.message || 'Logout failed');
    }
  }
);

export const refreshToken = createAsyncThunk(
  'auth/refreshToken',
  async (_, { getState, rejectWithValue }) => {
    try {
      const response = await authService.refreshToken();
      return response;
    } catch (error: any) {
      return rejectWithValue(error.message || 'Token refresh failed');
    }
  }
);

export const fetchUserProfile = createAsyncThunk(
  'auth/fetchProfile',
  async (_, { rejectWithValue }) => {
    try {
      const user = await authService.getProfile();
      return user;
    } catch (error: any) {
      return rejectWithValue(error.message || 'Failed to fetch profile');
    }
  }
);

export const updateUserProfile = createAsyncThunk(
  'auth/updateProfile',
  async (data: Partial<User>, { rejectWithValue }) => {
    try {
      const user = await authService.updateProfile(data);
      return user;
    } catch (error: any) {
      return rejectWithValue(error.message || 'Failed to update profile');
    }
  }
);

export const changePassword = createAsyncThunk(
  'auth/changePassword',
  async (data: { currentPassword: string; newPassword: string }, { rejectWithValue }) => {
    try {
      await authService.changePassword(data);
      return true;
    } catch (error: any) {
      return rejectWithValue(error.message || 'Failed to change password');
    }
  }
);

export const requestPasswordReset = createAsyncThunk(
  'auth/requestPasswordReset',
  async (email: string, { rejectWithValue }) => {
    try {
      await authService.requestPasswordReset(email);
      return true;
    } catch (error: any) {
      return rejectWithValue(error.message || 'Failed to request password reset');
    }
  }
);

export const resetPassword = createAsyncThunk(
  'auth/resetPassword',
  async (data: { token: string; password: string }, { rejectWithValue }) => {
    try {
      await authService.resetPassword(data);
      return true;
    } catch (error: any) {
      return rejectWithValue(error.message || 'Failed to reset password');
    }
  }
);

// Slice
const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setUser: (state, action: PayloadAction<User>) => {
      state.user = action.payload;
    },
    
    setPermissions: (state, action: PayloadAction<Permission[]>) => {
      state.permissions = action.payload;
    },
    
    updateLastActivity: (state) => {
      state.lastActivity = Date.now();
    },
    
    setSessionTimeout: (state, action: PayloadAction<number>) => {
      state.sessionTimeout = action.payload;
    },
    
    clearError: (state) => {
      state.error = null;
    },
    
    setInitialized: (state, action: PayloadAction<boolean>) => {
      state.isInitialized = action.payload;
    },
    
    resetAuth: () => initialState,
  },
  
  extraReducers: (builder) => {
    // Login
    builder
      .addCase(login.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(login.fulfilled, (state, action) => {
        if (action.payload.requiresTwoFactor) {
          state.twoFactorRequired = true;
          state.isLoading = false;
        } else {
          state.user = action.payload.user;
          state.isAuthenticated = true;
          state.permissions = action.payload.permissions;
          state.tokenExpiry = Date.now() + (action.payload.expiresIn * 1000);
          state.rememberMe = action.meta.arg.rememberMe || false;
          state.isLoading = false;
          state.error = null;
        }
      })
      .addCase(login.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
        state.isAuthenticated = false;
      });
    
    // Two-factor verification
    builder
      .addCase(verifyTwoFactor.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(verifyTwoFactor.fulfilled, (state, action) => {
        state.user = action.payload.user;
        state.isAuthenticated = true;
        state.permissions = action.payload.permissions;
        state.tokenExpiry = Date.now() + (action.payload.expiresIn * 1000);
        state.twoFactorRequired = false;
        state.isLoading = false;
        state.error = null;
      })
      .addCase(verifyTwoFactor.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      });
    
    // Logout
    builder
      .addCase(logout.fulfilled, () => initialState)
      .addCase(logout.rejected, () => initialState);
    
    // Refresh token
    builder
      .addCase(refreshToken.fulfilled, (state, action) => {
        state.tokenExpiry = Date.now() + (action.payload.expiresIn * 1000);
      })
      .addCase(refreshToken.rejected, (state) => {
        state.isAuthenticated = false;
        state.user = null;
        state.permissions = [];
      });
    
    // Fetch profile
    builder
      .addCase(fetchUserProfile.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(fetchUserProfile.fulfilled, (state, action) => {
        state.user = action.payload;
        state.isLoading = false;
      })
      .addCase(fetchUserProfile.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      });
    
    // Update profile
    builder
      .addCase(updateUserProfile.fulfilled, (state, action) => {
        state.user = action.payload;
      });
    
    // Password reset
    builder
      .addCase(requestPasswordReset.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(requestPasswordReset.fulfilled, (state) => {
        state.isLoading = false;
      })
      .addCase(requestPasswordReset.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      });
  },
});

// Actions
export const {
  setUser,
  setPermissions,
  updateLastActivity,
  setSessionTimeout,
  clearError,
  setInitialized,
  resetAuth,
} = authSlice.actions;

// Selectors
export const selectAuth = (state: RootState): AuthState => state.auth;

export const selectUser = (state: RootState): User | null => state.auth.user;

export const selectIsAuthenticated = (state: RootState): boolean => state.auth.isAuthenticated;

export const selectIsLoading = (state: RootState): boolean => state.auth.isLoading;

export const selectAuthError = (state: RootState): string | null => state.auth.error;

export const selectPermissions = (state: RootState): Permission[] => state.auth.permissions;

export const selectHasPermission = (permission: string) => (state: RootState): boolean => {
  return state.auth.permissions.some(p => p.name === permission);
};

export const selectHasAnyPermission = (permissions: string[]) => (state: RootState): boolean => {
  return permissions.some(permission => 
    state.auth.permissions.some(p => p.name === permission)
  );
};

export const selectHasAllPermissions = (permissions: string[]) => (state: RootState): boolean => {
  return permissions.every(permission => 
    state.auth.permissions.some(p => p.name === permission)
  );
};

export const selectUserRole = (state: RootState): UserRole | null => {
  return state.auth.user?.role || null;
};

export const selectIsRole = (role: UserRole) => (state: RootState): boolean => {
  return state.auth.user?.role === role;
};

export const selectIsRoleOrHigher = (role: UserRole) => (state: RootState): boolean => {
  const roleHierarchy: Record<UserRole, number> = {
    [UserRole.SYSTEM_ADMIN]: 100,
    [UserRole.OWNER]: 90,
    [UserRole.ADMIN]: 80,
    [UserRole.MANAGER]: 70,
    [UserRole.STAFF]: 60,
    [UserRole.TENANT]: 50,
    [UserRole.VENDOR]: 40,
  };
  
  const userRole = state.auth.user?.role;
  if (!userRole) return false;
  
  return roleHierarchy[userRole] >= roleHierarchy[role];
};

export const selectIsSessionExpired = (state: RootState): boolean => {
  const { lastActivity, sessionTimeout } = state.auth;
  const timeoutMs = sessionTimeout * 60 * 1000;
  return Date.now() - lastActivity > timeoutMs;
};

export const selectTokenExpiry = (state: RootState): number | null => {
  return state.auth.tokenExpiry;
};

export const selectIsTokenExpired = (state: RootState): boolean => {
  const { tokenExpiry } = state.auth;
  if (!tokenExpiry) return true;
  return Date.now() > tokenExpiry;
};

export default authSlice.reducer;