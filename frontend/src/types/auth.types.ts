/**
 * Authentication Type Definitions
 */

// User roles
export enum UserRole {
  SUPER_ADMIN = 'super_admin',
  PROPERTY_MANAGER = 'property_manager',
  LEASING_AGENT = 'leasing_agent',
  MAINTENANCE_STAFF = 'maintenance_staff',
  ACCOUNTANT = 'accountant',
  TENANT = 'tenant',
  VENDOR = 'vendor',
  OWNER = 'owner',
}

// User status
export enum UserStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  SUSPENDED = 'suspended',
  PENDING = 'pending',
}

// Base user interface
export interface User {
  id: string;
  email: string;
  username: string;
  first_name: string;
  last_name: string;
  full_name: string;
  phone?: string;
  avatar?: string;
  role: UserRole;
  status: UserStatus;
  is_active: boolean;
  is_verified: boolean;
  created_at: string;
  updated_at: string;
  last_login?: string;
}

// User profile with additional details
export interface UserProfile extends User {
  address?: {
    street: string;
    city: string;
    state: string;
    zip_code: string;
    country: string;
  };
  emergency_contact?: {
    name: string;
    phone: string;
    relationship: string;
  };
  preferences?: {
    notifications: {
      email: boolean;
      sms: boolean;
      push: boolean;
    };
    theme: 'light' | 'dark' | 'system';
    language: string;
    timezone: string;
  };
  permissions: string[];
  tenants: Tenant[];
  current_tenant?: string;
  two_factor_enabled: boolean;
}

// Tenant/Organization
export interface Tenant {
  id: string;
  name: string;
  slug: string;
  logo?: string;
  is_active: boolean;
  created_at: string;
  subscription_plan?: string;
  subscription_status?: string;
}

// Authentication tokens
export interface AuthTokens {
  access: string;
  refresh: string;
  access_expires_at: string;
  refresh_expires_at: string;
}

// Login request
export interface LoginRequest {
  email: string;
  password: string;
  remember_me?: boolean;
}

// Login response
export interface LoginResponse {
  user: UserProfile;
  tokens: AuthTokens;
  requires_2fa?: boolean;
}

// Register request
export interface RegisterRequest {
  email: string;
  username: string;
  password: string;
  password_confirm: string;
  first_name: string;
  last_name: string;
  phone?: string;
  company_name?: string;
  agree_to_terms: boolean;
}

// Register response
export interface RegisterResponse {
  user: User;
  tokens?: AuthTokens;
  verification_sent: boolean;
  message: string;
}

// Refresh token request
export interface RefreshTokenRequest {
  refresh: string;
}

// Refresh token response
export interface RefreshTokenResponse {
  access: string;
  access_expires_at: string;
}

// Forgot password request
export interface ForgotPasswordRequest {
  email: string;
}

// Reset password request
export interface ResetPasswordRequest {
  token: string;
  password: string;
  password_confirm: string;
}

// Change password request
export interface ChangePasswordRequest {
  current_password: string;
  new_password: string;
  new_password_confirm: string;
}

// Two-factor authentication
export interface TwoFactorVerifyRequest {
  code: string;
  remember_device?: boolean;
}

// Permission
export interface Permission {
  id: string;
  name: string;
  codename: string;
  description: string;
  category: string;
}

// Role with permissions
export interface RoleWithPermissions {
  id: string;
  name: string;
  description: string;
  permissions: Permission[];
  is_system: boolean;
}

// Auth state for Redux
export interface AuthState {
  isAuthenticated: boolean;
  isLoading: boolean;
  user: UserProfile | null;
  accessToken: string | null;
  refreshToken: string | null;
  currentTenant: string | null;
  permissions: string[];
  error: string | null;
  requires2FA: boolean;
}

// Session info
export interface SessionInfo {
  id: string;
  user_agent: string;
  ip_address: string;
  location?: string;
  created_at: string;
  last_activity: string;
  is_current: boolean;
}

// Activity log entry
export interface ActivityLog {
  id: string;
  user: string;
  action: string;
  description: string;
  ip_address: string;
  user_agent: string;
  timestamp: string;
  metadata?: Record<string, any>;
}

// Password strength
export interface PasswordStrength {
  score: number; // 0-4
  feedback: {
    warning?: string;
    suggestions: string[];
  };
}

// Social auth providers
export enum SocialProvider {
  GOOGLE = 'google',
  FACEBOOK = 'facebook',
  APPLE = 'apple',
  MICROSOFT = 'microsoft',
}

// Social auth request
export interface SocialAuthRequest {
  provider: SocialProvider;
  access_token: string;
}

// Email verification
export interface EmailVerificationRequest {
  token: string;
}

// Resend verification
export interface ResendVerificationRequest {
  email: string;
}

// Multi-step registration data
export interface RegistrationStep1Data {
  first_name: string;
  last_name: string;
  email: string;
  password: string;
  password_confirm: string;
}

export interface RegistrationStep2Data {
  company_name: string;
  role: UserRole;
  phone?: string;
}

export interface RegistrationStep3Data {
  agree_to_terms: boolean;
  agree_to_privacy: boolean;
  subscribe_to_newsletter?: boolean;
}

// Profile update data
export interface ProfileUpdateRequest {
  first_name?: string;
  last_name?: string;
  phone?: string;
  avatar?: File;
  address?: {
    street: string;
    city: string;
    state: string;
    zip_code: string;
    country: string;
  };
  emergency_contact?: {
    name: string;
    phone: string;
    relationship: string;
  };
  preferences?: {
    notifications: {
      email: boolean;
      sms: boolean;
      push: boolean;
    };
    theme: 'light' | 'dark' | 'system';
    language: string;
    timezone: string;
  };
}

// Two-factor setup response
export interface TwoFactorSetupResponse {
  qr_code: string;
  secret_key: string;
  backup_codes: string[];
  recovery_codes: string[];
}

// Session timeout settings
export interface SessionTimeoutSettings {
  idle_timeout: number; // minutes
  absolute_timeout: number; // minutes
  warning_time: number; // minutes before timeout
  extend_session: boolean;
}

// Login form data
export interface LoginFormData {
  email: string;
  password: string;
  remember_me: boolean;
}

// Registration form data (complete)
export interface RegistrationFormData extends RegistrationStep1Data, RegistrationStep2Data, RegistrationStep3Data {}

// Forgot password form data
export interface ForgotPasswordFormData {
  email: string;
}

// Reset password form data
export interface ResetPasswordFormData {
  password: string;
  password_confirm: string;
}

export default {
  UserRole,
  UserStatus,
  SocialProvider,
};