// 🟢 WORKING: Secure JWT token storage utility

import type { AuthTokens } from '@/types';

const TOKEN_KEYS = {
  ACCESS: 'leasemax_access_token',
  REFRESH: 'leasemax_refresh_token',
} as const;

export const tokenStorage = {
  getAccessToken(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEYS.ACCESS);
    } catch (error) {
      return null;
    }
  },

  getRefreshToken(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEYS.REFRESH);
    } catch (error) {
      return null;
    }
  },

  setTokens(tokens: AuthTokens): void {
    try {
      localStorage.setItem(TOKEN_KEYS.ACCESS, tokens.access);
      localStorage.setItem(TOKEN_KEYS.REFRESH, tokens.refresh);
    } catch (error) {
      // Handle storage errors silently
    }
  },

  clearTokens(): void {
    try {
      localStorage.removeItem(TOKEN_KEYS.ACCESS);
      localStorage.removeItem(TOKEN_KEYS.REFRESH);
    } catch (error) {
      // Handle storage errors silently
    }
  },

  hasValidTokens(): boolean {
    const accessToken = this.getAccessToken();
    const refreshToken = this.getRefreshToken();
    return Boolean(accessToken && refreshToken);
  },
};