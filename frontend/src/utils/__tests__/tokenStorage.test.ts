import { describe, it, expect, beforeEach, vi } from 'vitest';
import { tokenStorage } from '../tokenStorage';

describe('Token Storage', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  describe('getAccessToken', () => {
    it('should return access token from localStorage', () => {
      localStorage.setItem('leasemax_access_token', 'test-access-token');
      
      const token = tokenStorage.getAccessToken();
      expect(token).toBe('test-access-token');
    });

    it('should return null when no token exists', () => {
      const token = tokenStorage.getAccessToken();
      expect(token).toBeNull();
    });

    it('should return null on storage error', () => {
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
        throw new Error('Storage error');
      });
      
      const token = tokenStorage.getAccessToken();
      expect(token).toBeNull();
    });
  });

  describe('getRefreshToken', () => {
    it('should return refresh token from localStorage', () => {
      localStorage.setItem('leasemax_refresh_token', 'test-refresh-token');
      
      const token = tokenStorage.getRefreshToken();
      expect(token).toBe('test-refresh-token');
    });

    it('should return null when no token exists', () => {
      const token = tokenStorage.getRefreshToken();
      expect(token).toBeNull();
    });

    it('should return null on storage error', () => {
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
        throw new Error('Storage error');
      });
      
      const token = tokenStorage.getRefreshToken();
      expect(token).toBeNull();
    });
  });

  describe('setTokens', () => {
    it('should store both tokens in localStorage', () => {
      const tokens = {
        access: 'new-access-token',
        refresh: 'new-refresh-token',
      };
      
      tokenStorage.setTokens(tokens);
      
      expect(localStorage.getItem('leasemax_access_token')).toBe('new-access-token');
      expect(localStorage.getItem('leasemax_refresh_token')).toBe('new-refresh-token');
    });

    it('should handle storage errors silently', () => {
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('Storage error');
      });
      
      const tokens = {
        access: 'new-access-token',
        refresh: 'new-refresh-token',
      };
      
      expect(() => tokenStorage.setTokens(tokens)).not.toThrow();
    });
  });

  describe('clearTokens', () => {
    it('should remove both tokens from localStorage', () => {
      localStorage.setItem('leasemax_access_token', 'test-access-token');
      localStorage.setItem('leasemax_refresh_token', 'test-refresh-token');
      
      tokenStorage.clearTokens();
      
      expect(localStorage.getItem('leasemax_access_token')).toBeNull();
      expect(localStorage.getItem('leasemax_refresh_token')).toBeNull();
    });

    it('should handle storage errors silently', () => {
      vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
        throw new Error('Storage error');
      });
      
      expect(() => tokenStorage.clearTokens()).not.toThrow();
    });
  });

  describe('hasValidTokens', () => {
    it('should return true when both tokens exist', () => {
      localStorage.setItem('leasemax_access_token', 'test-access-token');
      localStorage.setItem('leasemax_refresh_token', 'test-refresh-token');
      
      expect(tokenStorage.hasValidTokens()).toBe(true);
    });

    it('should return false when access token is missing', () => {
      localStorage.setItem('leasemax_refresh_token', 'test-refresh-token');
      
      expect(tokenStorage.hasValidTokens()).toBe(false);
    });

    it('should return false when refresh token is missing', () => {
      localStorage.setItem('leasemax_access_token', 'test-access-token');
      
      expect(tokenStorage.hasValidTokens()).toBe(false);
    });

    it('should return false when both tokens are missing', () => {
      expect(tokenStorage.hasValidTokens()).toBe(false);
    });

    it('should return false when tokens are empty strings', () => {
      localStorage.setItem('leasemax_access_token', '');
      localStorage.setItem('leasemax_refresh_token', '');
      
      expect(tokenStorage.hasValidTokens()).toBe(false);
    });
  });
});