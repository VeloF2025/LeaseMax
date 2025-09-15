// 🟢 WORKING: Notification service for communications hub
import { ApiResponse, PaginatedResponse } from '../types/models/index';
import { Notification, NotificationPreferences } from '../types/communications';
import { apiClient } from '../api/client';

export interface SendNotificationRequest {
  recipient_ids: string[];
  subject: string;
  content: string;
  notification_type: string;
  priority?: 'low' | 'normal' | 'high' | 'urgent';
  channels?: string[];
  action_url?: string;
  action_data?: Record<string, any>;
  scheduled_for?: string;
}

export interface BulkNotificationRequest {
  template_id: string;
  recipient_ids: string[];
  context_data: Record<string, any>;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  channels: string[];
  scheduled_for?: string;
}

export interface NotificationFilters {
  status?: string;
  priority?: string;
  notification_type?: string;
  date_from?: string;
  date_to?: string;
  page?: number;
  page_size?: number;
}

export interface NotificationChannel {
  id: string;
  channel_type: 'email' | 'sms' | 'push' | 'in_app' | 'webhook';
  destination: string;
  is_verified: boolean;
  is_active: boolean;
  is_primary: boolean;
  preferences: Record<string, any>;
  quiet_hours_start?: string;
  quiet_hours_end?: string;
  timezone: string;
}

export interface CreateChannelRequest {
  channel_type: 'email' | 'sms' | 'push' | 'in_app' | 'webhook';
  destination: string;
  preferences?: Record<string, any>;
  quiet_hours_start?: string;
  quiet_hours_end?: string;
  timezone?: string;
}

class NotificationService {
  private readonly basePath = '/api/v1/communications';

  /**
   * Get notifications for current user
   */
  async getNotifications(filters?: NotificationFilters): Promise<PaginatedResponse<Notification>> {
    const params = new URLSearchParams();
    
    if (filters) {
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          params.append(key, value.toString());
        }
      });
    }

    const response = await apiClient.get<PaginatedResponse<Notification>>(
      `${this.basePath}/notifications/?${params.toString()}`
    );
    
    return response.data;
  }

  /**
   * Send notification to specific users
   */
  async sendNotification(request: SendNotificationRequest): Promise<ApiResponse<{
    notification_ids: string[];
  }>> {
    const response = await apiClient.post<ApiResponse<{
      notification_ids: string[];
    }>>(
      `${this.basePath}/notifications/send_notification/`,
      request
    );
    
    return response.data;
  }

  /**
   * Send bulk notifications using templates
   */
  async sendBulkNotification(request: BulkNotificationRequest): Promise<ApiResponse<{
    notification_ids: string[];
  }>> {
    const response = await apiClient.post<ApiResponse<{
      notification_ids: string[];
    }>>(
      `${this.basePath}/notifications/bulk_send/`,
      request
    );
    
    return response.data;
  }

  /**
   * Mark notification as delivered
   */
  async markDelivered(
    notificationId: string, 
    channel?: string
  ): Promise<ApiResponse<{ delivered_at: string }>> {
    const response = await apiClient.post<ApiResponse<{ delivered_at: string }>>(
      `${this.basePath}/notifications/${notificationId}/mark_delivered/`,
      { channel }
    );
    
    return response.data;
  }

  /**
   * Mark notification as read
   */
  async markRead(notificationId: string): Promise<ApiResponse<{ read_at: string }>> {
    const response = await apiClient.post<ApiResponse<{ read_at: string }>>(
      `${this.basePath}/notifications/${notificationId}/mark_read/`
    );
    
    return response.data;
  }

  /**
   * Get unread notifications
   */
  async getUnreadNotifications(): Promise<ApiResponse<{
    unread_count: number;
    recent_notifications: Notification[];
  }>> {
    const response = await apiClient.get<ApiResponse<{
      unread_count: number;
      recent_notifications: Notification[];
    }>>(`${this.basePath}/notifications/get_unread/`);
    
    return response.data;
  }

  /**
   * Mark all notifications as read
   */
  async markAllRead(): Promise<ApiResponse<{ marked_read: number }>> {
    const response = await apiClient.post<ApiResponse<{ marked_read: number }>>(
      `${this.basePath}/notifications/mark_all_read/`
    );
    
    return response.data;
  }

  /**
   * Delete notification
   */
  async deleteNotification(notificationId: string): Promise<ApiResponse<string>> {
    const response = await apiClient.delete<ApiResponse<string>>(
      `${this.basePath}/notifications/${notificationId}/`
    );
    
    return response.data;
  }

  /**
   * Get notification channels for current user
   */
  async getChannels(): Promise<NotificationChannel[]> {
    const response = await apiClient.get<NotificationChannel[]>(
      `${this.basePath}/notification-channels/`
    );
    
    return response.data;
  }

  /**
   * Create notification channel
   */
  async createChannel(request: CreateChannelRequest): Promise<NotificationChannel> {
    const response = await apiClient.post<NotificationChannel>(
      `${this.basePath}/notification-channels/`,
      request
    );
    
    return response.data;
  }

  /**
   * Update notification channel
   */
  async updateChannel(
    channelId: string, 
    updates: Partial<CreateChannelRequest>
  ): Promise<NotificationChannel> {
    const response = await apiClient.patch<NotificationChannel>(
      `${this.basePath}/notification-channels/${channelId}/`,
      updates
    );
    
    return response.data;
  }

  /**
   * Delete notification channel
   */
  async deleteChannel(channelId: string): Promise<ApiResponse<string>> {
    const response = await apiClient.delete<ApiResponse<string>>(
      `${this.basePath}/notification-channels/${channelId}/`
    );
    
    return response.data;
  }

  /**
   * Verify notification channel
   */
  async verifyChannel(
    channelId: string, 
    verificationCode: string
  ): Promise<ApiResponse<{ verified_at: string }>> {
    const response = await apiClient.post<ApiResponse<{ verified_at: string }>>(
      `${this.basePath}/notification-channels/${channelId}/verify/`,
      { verification_code: verificationCode }
    );
    
    return response.data;
  }

  /**
   * Resend verification code
   */
  async resendVerification(channelId: string): Promise<ApiResponse<string>> {
    const response = await apiClient.post<ApiResponse<string>>(
      `${this.basePath}/notification-channels/${channelId}/resend_verification/`
    );
    
    return response.data;
  }

  /**
   * Get notification preferences for current user
   */
  async getPreferences(): Promise<NotificationPreferences> {
    const response = await apiClient.get<NotificationPreferences>(
      `${this.basePath}/preferences/`
    );
    
    return response.data;
  }

  /**
   * Update notification preferences
   */
  async updatePreferences(preferences: Partial<NotificationPreferences>): Promise<NotificationPreferences> {
    const response = await apiClient.patch<NotificationPreferences>(
      `${this.basePath}/preferences/`,
      preferences
    );
    
    return response.data;
  }

  /**
   * Get notification statistics
   */
  async getNotificationStats(timeframe: 'day' | 'week' | 'month' | 'year' = 'week'): Promise<{
    total_sent: number;
    total_delivered: number;
    total_read: number;
    delivery_rate: number;
    read_rate: number;
    notifications_by_type: Array<{ type: string; count: number }>;
    notifications_by_channel: Array<{ channel: string; count: number }>;
    failed_deliveries: Array<{ 
      notification_id: string; 
      channel: string; 
      error: string; 
      failed_at: string; 
    }>;
  }> {
    const response = await apiClient.get<{
      total_sent: number;
      total_delivered: number;
      total_read: number;
      delivery_rate: number;
      read_rate: number;
      notifications_by_type: Array<{ type: string; count: number }>;
      notifications_by_channel: Array<{ channel: string; count: number }>;
      failed_deliveries: Array<{ 
        notification_id: string; 
        channel: string; 
        error: string; 
        failed_at: string; 
      }>;
    }>(`${this.basePath}/notifications/stats/?timeframe=${timeframe}`);
    
    return response.data;
  }

  /**
   * Subscribe to push notifications
   */
  async subscribePush(subscription: PushSubscription): Promise<ApiResponse<string>> {
    const response = await apiClient.post<ApiResponse<string>>(
      `${this.basePath}/push/subscribe/`,
      {
        endpoint: subscription.endpoint,
        keys: {
          p256dh: subscription.getKey('p256dh'),
          auth: subscription.getKey('auth')
        }
      }
    );
    
    return response.data;
  }

  /**
   * Unsubscribe from push notifications
   */
  async unsubscribePush(endpoint: string): Promise<ApiResponse<string>> {
    const response = await apiClient.post<ApiResponse<string>>(
      `${this.basePath}/push/unsubscribe/`,
      { endpoint }
    );
    
    return response.data;
  }

  /**
   * Test notification delivery
   */
  async testNotification(
    channelId: string, 
    message: string
  ): Promise<ApiResponse<{ status: string; delivery_id?: string }>> {
    const response = await apiClient.post<ApiResponse<{ status: string; delivery_id?: string }>>(
      `${this.basePath}/notification-channels/${channelId}/test/`,
      { message }
    );
    
    return response.data;
  }

  /**
   * Get notification delivery status
   */
  async getDeliveryStatus(notificationId: string): Promise<{
    notification_id: string;
    status: string;
    delivery_status: Record<string, {
      status: 'pending' | 'sent' | 'delivered' | 'failed';
      delivered_at?: string;
      error?: string;
    }>;
    retry_count: number;
    next_retry_at?: string;
  }> {
    const response = await apiClient.get<{
      notification_id: string;
      status: string;
      delivery_status: Record<string, {
        status: 'pending' | 'sent' | 'delivered' | 'failed';
        delivered_at?: string;
        error?: string;
      }>;
      retry_count: number;
      next_retry_at?: string;
    }>(`${this.basePath}/notifications/${notificationId}/delivery_status/`);
    
    return response.data;
  }

  /**
   * Retry failed notification
   */
  async retryNotification(
    notificationId: string, 
    channels?: string[]
  ): Promise<ApiResponse<{ retry_scheduled: boolean }>> {
    const response = await apiClient.post<ApiResponse<{ retry_scheduled: boolean }>>(
      `${this.basePath}/notifications/${notificationId}/retry/`,
      { channels }
    );
    
    return response.data;
  }
}

export const notificationService = new NotificationService();