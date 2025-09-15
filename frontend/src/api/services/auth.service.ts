/**
 * Authentication Service
 * Handles all authentication-related API calls
 */

import { api } from '@/api/client';
import { AUTH_ENDPOINTS } from '@/api/endpoints';
import type {
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  RegisterResponse,
  RefreshTokenRequest,
  RefreshTokenResponse,
  ForgotPasswordRequest,
  ResetPasswordRequest,
  ChangePasswordRequest,
  UserProfile,
  TwoFactorVerifyRequest,
} from '@/types/auth.types';

class AuthService {
  /**
   * User login
   */
  async login(credentials: LoginRequest): Promise<LoginResponse> {
    const response = await api.post<LoginResponse>(AUTH_ENDPOINTS.LOGIN, credentials);
    return response;
  }

  /**
   * User registration
   */
  async register(data: RegisterRequest): Promise<RegisterResponse> {
    const response = await api.post<RegisterResponse>(AUTH_ENDPOINTS.REGISTER, data);
    return response;
  }

  /**
   * Logout user
   */
  async logout(): Promise<void> {
    try {
      await api.post(AUTH_ENDPOINTS.LOGOUT);
    } catch (error) {
      // Logout anyway, even if API call fails
      console.error('Logout API error:', error);
    }
  }

  /**
   * Refresh access token
   */
  async refreshToken(refreshToken: string): Promise<RefreshTokenResponse> {
    const response = await api.post<RefreshTokenResponse>(
      AUTH_ENDPOINTS.REFRESH,
      { refresh: refreshToken }
    );
    return response;
  }

  /**
   * Verify token validity
   */
  async verifyToken(token: string): Promise<boolean> {
    try {
      await api.post(AUTH_ENDPOINTS.VERIFY, { token });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Request password reset
   */
  async forgotPassword(data: ForgotPasswordRequest): Promise<void> {
    await api.post(AUTH_ENDPOINTS.FORGOT_PASSWORD, data);
  }

  /**
   * Reset password with token
   */
  async resetPassword(data: ResetPasswordRequest): Promise<void> {
    await api.post(AUTH_ENDPOINTS.RESET_PASSWORD, data);
  }

  /**
   * Change password for authenticated user
   */
  async changePassword(data: ChangePasswordRequest): Promise<void> {
    await api.post(AUTH_ENDPOINTS.CHANGE_PASSWORD, data);
  }

  /**
   * Get current user profile
   */
  async getProfile(): Promise<UserProfile> {
    const response = await api.get<UserProfile>(AUTH_ENDPOINTS.PROFILE);
    return response;
  }

  /**
   * Update user profile
   */
  async updateProfile(data: Partial<UserProfile>): Promise<UserProfile> {
    const response = await api.patch<UserProfile>(AUTH_ENDPOINTS.PROFILE, data);
    return response;
  }

  /**
   * Enable two-factor authentication
   */
  async enable2FA(): Promise<{ qr_code: string; secret: string }> {
    const response = await api.post<{ qr_code: string; secret: string }>(
      AUTH_ENDPOINTS.TWO_FACTOR.ENABLE
    );
    return response;
  }

  /**
   * Disable two-factor authentication
   */
  async disable2FA(): Promise<void> {
    await api.post(AUTH_ENDPOINTS.TWO_FACTOR.DISABLE);
  }

  /**
   * Verify two-factor authentication code
   */
  async verify2FA(data: TwoFactorVerifyRequest): Promise<LoginResponse> {
    const response = await api.post<LoginResponse>(
      AUTH_ENDPOINTS.TWO_FACTOR.VERIFY,
      data
    );
    return response;
  }

  /**
   * Check if user is authenticated (has valid token in store)
   */
  isAuthenticated(): boolean {
    const token = localStorage.getItem('access_token');
    return !!token;
  }

  /**
   * Get stored access token
   */
  getAccessToken(): string | null {
    return localStorage.getItem('access_token');
  }

  /**
   * Get stored refresh token
   */
  getRefreshToken(): string | null {
    return localStorage.getItem('refresh_token');
  }

  /**
   * Store authentication tokens
   */
  setTokens(accessToken: string, refreshToken: string): void {
    localStorage.setItem('access_token', accessToken);
    localStorage.setItem('refresh_token', refreshToken);
  }

  /**
   * Clear stored tokens
   */
  clearTokens(): void {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('user_profile');
  }

  /**
   * Store user profile
   */
  setUserProfile(profile: UserProfile): void {
    localStorage.setItem('user_profile', JSON.stringify(profile));
  }

  /**
   * Get stored user profile
   */
  getUserProfile(): UserProfile | null {
    const profile = localStorage.getItem('user_profile');
    return profile ? JSON.parse(profile) : null;
  }
}

// Export singleton instance
export const authService = new AuthService();

// Export class for testing
export default AuthService;