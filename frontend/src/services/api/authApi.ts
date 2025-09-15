// 🟢 WORKING: Authentication API service

import apiClient from './axiosConfig';
import type { 
  User, 
  LoginCredentials, 
  RegisterData, 
  AuthTokens, 
  Tenant, 
  InviteUserData,
  UserInvitation,
  AuditEntry,
  PaginatedResponse 
} from '@/types';

export interface LoginResponse {
  user: User;
  tokens: AuthTokens;
}

export interface RegisterResponse {
  user: User;
  tokens: AuthTokens;
}

export interface RefreshResponse {
  tokens: AuthTokens;
}

export const authApi = {
  // Login user
  async login(credentials: LoginCredentials): Promise<LoginResponse> {
    const response = await apiClient.post('/auth/login/', credentials);
    return response.data;
  },

  // Register new user
  async register(userData: RegisterData): Promise<RegisterResponse> {
    const response = await apiClient.post('/auth/register/', userData);
    return response.data;
  },

  // Refresh access token
  async refreshToken(refreshToken: string): Promise<RefreshResponse> {
    const response = await apiClient.post('/auth/token/refresh/', {
      refresh: refreshToken,
    });
    return response.data;
  },

  // Get current user profile
  async getCurrentUser(): Promise<User> {
    const response = await apiClient.get('/auth/me/');
    return response.data;
  },

  // Logout user
  async logout(refreshToken: string): Promise<void> {
    await apiClient.post('/auth/logout/', {
      refresh: refreshToken,
    });
  },

  // Verify email
  async verifyEmail(token: string): Promise<void> {
    await apiClient.post('/auth/verify-email/', {
      token,
    });
  },

  // Request password reset
  async requestPasswordReset(email: string): Promise<void> {
    await apiClient.post('/auth/password-reset-request/', {
      email,
    });
  },

  // Confirm password reset
  async confirmPasswordReset(data: {
    token: string;
    password: string;
    confirmPassword: string;
  }): Promise<void> {
    await apiClient.post('/auth/password-reset-confirm/', data);
  },

  // Change password (authenticated user)
  async changePassword(data: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }): Promise<void> {
    await apiClient.post('/auth/change-password/', data);
  },

  // Update user profile
  async updateProfile(userData: Partial<User>): Promise<User> {
    const response = await apiClient.patch('/auth/me/', userData);
    return response.data;
  },

  // Upload avatar
  async uploadAvatar(file: File): Promise<{ avatar: string }> {
    const formData = new FormData();
    formData.append('avatar', file);
    
    const response = await apiClient.post('/auth/upload-avatar/', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  // Tenant management
  async getUserTenants(): Promise<Tenant[]> {
    const response = await apiClient.get('/auth/tenants/');
    return response.data;
  },

  async switchTenant(tenantId: number): Promise<Tenant> {
    const response = await apiClient.post('/auth/switch-tenant/', {
      tenant_id: tenantId,
    });
    return response.data;
  },

  // User management (admin only)
  async getUsers(params?: {
    page?: number;
    limit?: number;
    search?: string;
    role?: string;
    isActive?: boolean;
  }): Promise<PaginatedResponse<User>> {
    const response = await apiClient.get('/users/', { params });
    return response.data;
  },

  async updateUserStatus(userId: number, isActive: boolean): Promise<User> {
    const response = await apiClient.patch(`/users/${userId}/`, { isActive });
    return response.data;
  },

  async updateUserRole(userId: number, role: string): Promise<User> {
    const response = await apiClient.patch(`/users/${userId}/`, { role });
    return response.data;
  },

  async deleteUser(userId: number): Promise<void> {
    await apiClient.delete(`/users/${userId}/`);
  },

  // User invitations
  async inviteUser(inviteData: InviteUserData): Promise<UserInvitation> {
    const response = await apiClient.post('/auth/invite-user/', inviteData);
    return response.data;
  },

  async getInvitations(params?: {
    page?: number;
    limit?: number;
    status?: string;
  }): Promise<PaginatedResponse<UserInvitation>> {
    const response = await apiClient.get('/auth/invitations/', { params });
    return response.data;
  },

  async cancelInvitation(invitationId: number): Promise<void> {
    await apiClient.post(`/auth/invitations/${invitationId}/cancel/`);
  },

  async resendInvitation(invitationId: number): Promise<void> {
    await apiClient.post(`/auth/invitations/${invitationId}/resend/`);
  },

  async acceptInvitation(token: string): Promise<LoginResponse> {
    const response = await apiClient.post('/auth/accept-invitation/', { token });
    return response.data;
  },

  // Audit trail
  async getAuditEntries(params?: {
    page?: number;
    limit?: number;
    user?: number;
    action?: string;
    resourceType?: string;
    startDate?: string;
    endDate?: string;
  }): Promise<PaginatedResponse<AuditEntry>> {
    const response = await apiClient.get('/auth/audit/', { params });
    return response.data;
  },

  async exportAuditEntries(params?: {
    user?: number;
    action?: string;
    resourceType?: string;
    startDate?: string;
    endDate?: string;
    format?: 'csv' | 'json';
  }): Promise<Blob> {
    const response = await apiClient.get('/auth/audit/export/', {
      params,
      responseType: 'blob',
    });
    return response.data;
  },
};