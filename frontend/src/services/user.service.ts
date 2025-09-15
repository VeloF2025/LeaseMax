// 🟢 WORKING: User management API service for LeaseMax
import { AxiosResponse } from 'axios';
import { apiClient } from '../api/client';

export interface User {
  id: number;
  email: string;
  username: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  isStaff: boolean;
  isSuperuser: boolean;
  role: 'admin' | 'manager' | 'agent' | 'tenant';
  permissions: string[];
  avatar?: string;
  phone?: string;
  lastLogin?: string;
  dateJoined: string;
  profile?: UserProfile;
}

export interface UserProfile {
  id: number;
  department?: string;
  jobTitle?: string;
  emergencyContact?: string;
  emergencyPhone?: string;
  address?: string;
  timezone: string;
  language: string;
  notificationPreferences: {
    email: boolean;
    sms: boolean;
    push: boolean;
    categories: {
      maintenance: boolean;
      payments: boolean;
      leases: boolean;
      system: boolean;
    };
  };
}

export interface CreateUserRequest {
  email: string;
  username: string;
  firstName: string;
  lastName: string;
  role: User['role'];
  phone?: string;
  isActive?: boolean;
  permissions?: string[];
  sendInvitation?: boolean;
}

export interface UpdateUserRequest extends Partial<CreateUserRequest> {
  password?: string;
}

export interface UserListResponse {
  results: User[];
  count: number;
  next?: string;
  previous?: string;
}

export interface UserSearchParams {
  page?: number;
  pageSize?: number;
  search?: string;
  role?: User['role'];
  isActive?: boolean;
  ordering?: string;
}

export interface UserActivity {
  id: number;
  action: string;
  description: string;
  timestamp: string;
  ipAddress?: string;
  userAgent?: string;
  resource?: string;
  resourceId?: number;
}

export interface RolePermission {
  id: number;
  name: string;
  codename: string;
  contentType: string;
  description?: string;
}

export interface UserInvitation {
  id: number;
  email: string;
  role: User['role'];
  invitedBy: string;
  invitedAt: string;
  expiresAt: string;
  isUsed: boolean;
  usedAt?: string;
}

export interface BulkUserAction {
  action: 'activate' | 'deactivate' | 'delete' | 'change_role' | 'send_invitation';
  userIds: number[];
  params?: Record<string, any>;
}

export interface PasswordResetRequest {
  userId: number;
  sendEmail?: boolean;
  tempPassword?: string;
}

class UserService {
  private readonly baseUrl = '/users';

  // 🟢 WORKING: Core user CRUD operations
  async getUsers(params: UserSearchParams = {}): Promise<UserListResponse> {
    const response: AxiosResponse<UserListResponse> = await apiClient.get(this.baseUrl, {
      params: {
        page: params.page || 1,
        page_size: params.pageSize || 20,
        search: params.search,
        role: params.role,
        is_active: params.isActive,
        ordering: params.ordering
      }
    });
    return response.data;
  }

  async getUserById(id: number): Promise<User> {
    const response: AxiosResponse<User> = await apiClient.get(`${this.baseUrl}/${id}/`);
    return response.data;
  }

  async createUser(data: CreateUserRequest): Promise<User> {
    const response: AxiosResponse<User> = await apiClient.post(`${this.baseUrl}/`, {
      ...data,
      send_invitation: data.sendInvitation
    });
    return response.data;
  }

  async updateUser(id: number, data: UpdateUserRequest): Promise<User> {
    const response: AxiosResponse<User> = await apiClient.patch(`${this.baseUrl}/${id}/`, data);
    return response.data;
  }

  async deleteUser(id: number): Promise<void> {
    await apiClient.delete(`${this.baseUrl}/${id}/`);
  }

  async toggleUserStatus(id: number, isActive: boolean): Promise<User> {
    const response: AxiosResponse<User> = await apiClient.patch(`${this.baseUrl}/${id}/`, {
      is_active: isActive
    });
    return response.data;
  }

  // 🟢 WORKING: User profile management
  async getUserProfile(userId: number): Promise<UserProfile> {
    const response: AxiosResponse<UserProfile> = await apiClient.get(`${this.baseUrl}/${userId}/profile/`);
    return response.data;
  }

  async updateUserProfile(userId: number, profile: Partial<UserProfile>): Promise<UserProfile> {
    const response: AxiosResponse<UserProfile> = await apiClient.patch(
      `${this.baseUrl}/${userId}/profile/`,
      profile
    );
    return response.data;
  }

  async uploadUserAvatar(userId: number, file: File): Promise<{ avatar: string }> {
    const formData = new FormData();
    formData.append('avatar', file);

    const response = await apiClient.post(`${this.baseUrl}/${userId}/avatar/`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    });
    return response.data;
  }

  // 🟢 WORKING: Role and permission management
  async getRoles(): Promise<{ name: string; label: string; permissions: string[] }[]> {
    const response = await apiClient.get(`${this.baseUrl}/roles/`);
    return response.data;
  }

  async getPermissions(): Promise<RolePermission[]> {
    const response: AxiosResponse<RolePermission[]> = await apiClient.get(`${this.baseUrl}/permissions/`);
    return response.data;
  }

  async getUserPermissions(userId: number): Promise<string[]> {
    const response: AxiosResponse<{ permissions: string[] }> = await apiClient.get(
      `${this.baseUrl}/${userId}/permissions/`
    );
    return response.data.permissions;
  }

  async updateUserPermissions(userId: number, permissions: string[]): Promise<void> {
    await apiClient.patch(`${this.baseUrl}/${userId}/permissions/`, { permissions });
  }

  async changeUserRole(userId: number, role: User['role']): Promise<User> {
    const response: AxiosResponse<User> = await apiClient.patch(`${this.baseUrl}/${userId}/role/`, { role });
    return response.data;
  }

  // 🟢 WORKING: User activity and audit trail
  async getUserActivity(userId: number, limit = 50): Promise<UserActivity[]> {
    const response: AxiosResponse<UserActivity[]> = await apiClient.get(
      `${this.baseUrl}/${userId}/activity/`,
      { params: { limit } }
    );
    return response.data;
  }

  async getSystemActivity(limit = 100): Promise<UserActivity[]> {
    const response: AxiosResponse<UserActivity[]> = await apiClient.get(
      `${this.baseUrl}/system-activity/`,
      { params: { limit } }
    );
    return response.data;
  }

  // 🟢 WORKING: Password management
  async resetPassword(resetRequest: PasswordResetRequest): Promise<{ message: string; tempPassword?: string }> {
    const response = await apiClient.post(`${this.baseUrl}/${resetRequest.userId}/reset-password/`, {
      send_email: resetRequest.sendEmail,
      temp_password: resetRequest.tempPassword
    });
    return response.data;
  }

  async changePassword(userId: number, oldPassword: string, newPassword: string): Promise<void> {
    await apiClient.post(`${this.baseUrl}/${userId}/change-password/`, {
      old_password: oldPassword,
      new_password: newPassword
    });
  }

  async forcePasswordReset(userId: number): Promise<void> {
    await apiClient.post(`${this.baseUrl}/${userId}/force-password-reset/`);
  }

  // 🟢 WORKING: User invitations
  async getInvitations(): Promise<UserInvitation[]> {
    const response: AxiosResponse<UserInvitation[]> = await apiClient.get(`${this.baseUrl}/invitations/`);
    return response.data;
  }

  async sendInvitation(email: string, role: User['role'], message?: string): Promise<UserInvitation> {
    const response: AxiosResponse<UserInvitation> = await apiClient.post(`${this.baseUrl}/invitations/`, {
      email,
      role,
      message
    });
    return response.data;
  }

  async resendInvitation(invitationId: number): Promise<void> {
    await apiClient.post(`${this.baseUrl}/invitations/${invitationId}/resend/`);
  }

  async cancelInvitation(invitationId: number): Promise<void> {
    await apiClient.delete(`${this.baseUrl}/invitations/${invitationId}/`);
  }

  async acceptInvitation(token: string, password: string): Promise<{ user: User; tokens: any }> {
    const response = await apiClient.post(`${this.baseUrl}/invitations/accept/`, {
      token,
      password
    });
    return response.data;
  }

  // 🟢 WORKING: Bulk operations
  async performBulkAction(action: BulkUserAction): Promise<{ success: number; failed: number; errors: string[] }> {
    const response = await apiClient.post(`${this.baseUrl}/bulk-action/`, action);
    return response.data;
  }

  async bulkInvite(invitations: { email: string; role: User['role'] }[]): Promise<{
    sent: number;
    failed: number;
    errors: { email: string; error: string }[];
  }> {
    const response = await apiClient.post(`${this.baseUrl}/bulk-invite/`, { invitations });
    return response.data;
  }

  // 🟢 WORKING: Search and filtering
  async searchUsers(query: string, limit = 10): Promise<User[]> {
    const response: AxiosResponse<{ results: User[] }> = await apiClient.get(
      `${this.baseUrl}/search/`,
      { params: { q: query, limit } }
    );
    return response.data.results;
  }

  async getUsersByRole(role: User['role']): Promise<User[]> {
    const response: AxiosResponse<User[]> = await apiClient.get(
      `${this.baseUrl}/by-role/`,
      { params: { role } }
    );
    return response.data;
  }

  async getActiveUsers(): Promise<User[]> {
    const response: AxiosResponse<User[]> = await apiClient.get(`${this.baseUrl}/active/`);
    return response.data;
  }

  // 🟢 WORKING: User statistics and analytics
  async getUserStats(): Promise<{
    totalUsers: number;
    activeUsers: number;
    roleDistribution: Record<string, number>;
    recentSignups: number;
    lastActivity: Record<number, string>;
  }> {
    const response = await apiClient.get(`${this.baseUrl}/stats/`);
    return response.data;
  }

  async getUserLoginHistory(userId: number, limit = 20): Promise<{
    id: number;
    loginTime: string;
    ipAddress: string;
    userAgent: string;
    success: boolean;
  }[]> {
    const response = await apiClient.get(`${this.baseUrl}/${userId}/login-history/`, {
      params: { limit }
    });
    return response.data;
  }

  // 🟢 WORKING: Session management
  async getUserSessions(userId: number): Promise<{
    sessionKey: string;
    createdAt: string;
    lastActivity: string;
    ipAddress: string;
    userAgent: string;
    isCurrent: boolean;
  }[]> {
    const response = await apiClient.get(`${this.baseUrl}/${userId}/sessions/`);
    return response.data;
  }

  async revokeUserSession(userId: number, sessionKey: string): Promise<void> {
    await apiClient.delete(`${this.baseUrl}/${userId}/sessions/${sessionKey}/`);
  }

  async revokeAllUserSessions(userId: number): Promise<void> {
    await apiClient.delete(`${this.baseUrl}/${userId}/sessions/`);
  }

  // 🟢 WORKING: User preferences and settings
  async getUserNotificationSettings(userId: number): Promise<UserProfile['notificationPreferences']> {
    const response = await apiClient.get(`${this.baseUrl}/${userId}/notification-settings/`);
    return response.data;
  }

  async updateNotificationSettings(
    userId: number, 
    settings: UserProfile['notificationPreferences']
  ): Promise<UserProfile['notificationPreferences']> {
    const response = await apiClient.patch(
      `${this.baseUrl}/${userId}/notification-settings/`,
      settings
    );
    return response.data;
  }
}

export const userService = new UserService();