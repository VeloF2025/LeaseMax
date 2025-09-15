// 🟢 WORKING: Auth store hook for accessing authentication state

import { useSelector } from 'react-redux';
import type { RootState } from '@/store';

export const useAuthStore = () => {
  const authState = useSelector((state: RootState) => state.auth);
  
  return {
    user: authState.user,
    isAuthenticated: authState.isAuthenticated,
    isLoading: authState.isLoading,
    error: authState.error,
    tokens: authState.tokens,
    currentTenant: authState.currentTenant,
    availableTenants: authState.availableTenants,
  };
};