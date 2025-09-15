// 🟢 WORKING: Authentication Redux slice with JWT token management

import { createSlice, createAsyncThunk, type PayloadAction } from '@reduxjs/toolkit';
import type { AuthState } from '@/store/types';
import type { LoginCredentials, RegisterData, AuthTokens, Tenant } from '@/types';
import { authApi } from '@/services/api/authApi';
import { tokenStorage } from '@/utils/tokenStorage';

// Initial state
const initialState: AuthState = {
  user: null,
  isAuthenticated: false,
  isLoading: false,
  error: null,
  tokens: {
    access: tokenStorage.getAccessToken(),
    refresh: tokenStorage.getRefreshToken(),
  },
  currentTenant: null,
  availableTenants: [],
};

// Async thunks
export const loginUser = createAsyncThunk(
  'auth/login',
  async (credentials: LoginCredentials, { rejectWithValue }) => {
    try {
      const response = await authApi.login(credentials);
      tokenStorage.setTokens(response.tokens);
      return response;
    } catch (error: any) {
      return rejectWithValue(error.message || 'Login failed');
    }
  }
);

export const registerUser = createAsyncThunk(
  'auth/register',
  async (userData: RegisterData, { rejectWithValue }) => {
    try {
      const response = await authApi.register(userData);
      tokenStorage.setTokens(response.tokens);
      return response;
    } catch (error: any) {
      return rejectWithValue(error.message || 'Registration failed');
    }
  }
);

export const refreshToken = createAsyncThunk(
  'auth/refresh',
  async (_, { getState, rejectWithValue }) => {
    try {
      const state = getState() as { auth: AuthState };
      const refreshToken = state.auth.tokens.refresh;
      
      if (!refreshToken) {
        throw new Error('No refresh token available');
      }

      const response = await authApi.refreshToken(refreshToken);
      tokenStorage.setTokens(response.tokens);
      return response;
    } catch (error: any) {
      tokenStorage.clearTokens();
      return rejectWithValue(error.message || 'Token refresh failed');
    }
  }
);

export const getCurrentUser = createAsyncThunk(
  'auth/getCurrentUser',
  async (_, { rejectWithValue }) => {
    try {
      const user = await authApi.getCurrentUser();
      return user;
    } catch (error: any) {
      return rejectWithValue(error.message || 'Failed to get user');
    }
  }
);

export const logoutUser = createAsyncThunk(
  'auth/logout',
  async (_, { getState }) => {
    const state = getState() as { auth: AuthState };
    const refreshToken = state.auth.tokens.refresh;
    
    try {
      if (refreshToken) {
        await authApi.logout(refreshToken);
      }
    } catch (error) {
      // Continue with logout even if API call fails
    } finally {
      tokenStorage.clearTokens();
    }
  }
);

export const switchTenant = createAsyncThunk(
  'auth/switchTenant',
  async (tenantId: number, { rejectWithValue }) => {
    try {
      const response = await authApi.switchTenant(tenantId);
      return response;
    } catch (error: any) {
      return rejectWithValue(error.message || 'Failed to switch tenant');
    }
  }
);

export const getUserTenants = createAsyncThunk(
  'auth/getUserTenants',
  async (_, { rejectWithValue }) => {
    try {
      const tenants = await authApi.getUserTenants();
      return tenants;
    } catch (error: any) {
      return rejectWithValue(error.message || 'Failed to get user tenants');
    }
  }
);

// Auth slice
const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    setTokens: (state, action: PayloadAction<AuthTokens>) => {
      state.tokens = action.payload;
      state.isAuthenticated = true;
      tokenStorage.setTokens(action.payload);
    },
    clearAuth: (state) => {
      state.user = null;
      state.isAuthenticated = false;
      state.tokens = { access: null, refresh: null };
      state.error = null;
      state.currentTenant = null;
      state.availableTenants = [];
      tokenStorage.clearTokens();
    },
    setCurrentTenant: (state, action: PayloadAction<Tenant>) => {
      state.currentTenant = action.payload;
    },
    setAvailableTenants: (state, action: PayloadAction<Tenant[]>) => {
      state.availableTenants = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      // Login
      .addCase(loginUser.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.isLoading = false;
        state.isAuthenticated = true;
        state.user = action.payload.user;
        state.tokens = action.payload.tokens;
        state.error = null;
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      
      // Register
      .addCase(registerUser.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(registerUser.fulfilled, (state, action) => {
        state.isLoading = false;
        state.isAuthenticated = true;
        state.user = action.payload.user;
        state.tokens = action.payload.tokens;
        state.error = null;
      })
      .addCase(registerUser.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      
      // Refresh token
      .addCase(refreshToken.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(refreshToken.fulfilled, (state, action) => {
        state.isLoading = false;
        state.tokens = action.payload.tokens;
        state.isAuthenticated = true;
        state.error = null;
      })
      .addCase(refreshToken.rejected, (state, action) => {
        state.isLoading = false;
        state.isAuthenticated = false;
        state.user = null;
        state.tokens = { access: null, refresh: null };
        state.error = action.payload as string;
      })
      
      // Get current user
      .addCase(getCurrentUser.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(getCurrentUser.fulfilled, (state, action) => {
        state.isLoading = false;
        state.user = action.payload;
        state.isAuthenticated = true;
      })
      .addCase(getCurrentUser.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      
      // Logout
      .addCase(logoutUser.fulfilled, (state) => {
        state.user = null;
        state.isAuthenticated = false;
        state.tokens = { access: null, refresh: null };
        state.isLoading = false;
        state.error = null;
        state.currentTenant = null;
        state.availableTenants = [];
      })
      
      // Switch tenant
      .addCase(switchTenant.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(switchTenant.fulfilled, (state, action) => {
        state.isLoading = false;
        state.currentTenant = action.payload;
        state.error = null;
      })
      .addCase(switchTenant.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      
      // Get user tenants
      .addCase(getUserTenants.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(getUserTenants.fulfilled, (state, action) => {
        state.isLoading = false;
        state.availableTenants = action.payload;
        state.error = null;
      })
      .addCase(getUserTenants.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      });
  },
});

export const { clearError, setTokens, clearAuth, setCurrentTenant, setAvailableTenants } = authSlice.actions;
export default authSlice.reducer;