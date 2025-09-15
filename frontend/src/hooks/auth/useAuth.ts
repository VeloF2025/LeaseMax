// 🟢 WORKING: Authentication hook with Redux integration

import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '@/store';
import { 
  loginUser, 
  registerUser, 
  logoutUser, 
  getCurrentUser, 
  refreshToken,
  clearError 
} from '@/store/slices/authSlice';
import { tokenStorage } from '@/utils/tokenStorage';
import type { LoginCredentials, RegisterData } from '@/types';

export const useAuth = () => {
  const dispatch = useAppDispatch();
  const authState = useAppSelector((state) => state.auth);

  // Initialize auth state on mount
  useEffect(() => {
    const initializeAuth = async () => {
      if (tokenStorage.hasValidTokens() && !authState.isAuthenticated) {
        try {
          await dispatch(getCurrentUser()).unwrap();
        } catch (error) {
          // Token might be invalid, try refresh
          try {
            await dispatch(refreshToken()).unwrap();
            await dispatch(getCurrentUser()).unwrap();
          } catch (refreshError) {
            // Both failed, clear tokens
            tokenStorage.clearTokens();
          }
        }
      }
    };

    initializeAuth();
  }, [dispatch, authState.isAuthenticated]);

  const login = async (credentials: LoginCredentials) => {
    try {
      await dispatch(loginUser(credentials)).unwrap();
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  };

  const register = async (userData: RegisterData) => {
    try {
      await dispatch(registerUser(userData)).unwrap();
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  };

  const logout = async () => {
    try {
      await dispatch(logoutUser()).unwrap();
    } catch (error) {
      // Continue with logout even if API call fails
    }
  };

  const refreshAuthToken = async () => {
    try {
      await dispatch(refreshToken()).unwrap();
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  };

  const clearAuthError = () => {
    dispatch(clearError());
  };

  const refreshUser = async () => {
    try {
      await dispatch(getCurrentUser()).unwrap();
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  };

  return {
    // State
    user: authState.user,
    isAuthenticated: authState.isAuthenticated,
    isLoading: authState.isLoading,
    error: authState.error,
    tokens: authState.tokens,
    currentTenant: authState.currentTenant,
    availableTenants: authState.availableTenants,

    // Actions
    login,
    register,
    logout,
    refreshAuthToken,
    clearAuthError,
    refreshUser,

    // Utilities
    hasValidTokens: tokenStorage.hasValidTokens,
  };
};