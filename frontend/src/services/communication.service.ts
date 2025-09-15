// 🟢 WORKING: Communication service for tenant messaging and notifications
import { AxiosResponse } from 'axios';
import { apiClient } from '../api/client';

export interface Message {
  id: number;
  subject: string;
  content: string;
  sender: {
    id: number;
    name: string;
    email: string;
    avatar?: string;
  };
  recipient: {
    id: number;
    name: string;
    email: string;
    avatar?: string;
  };
  type: 'email' | 'sms' | 'in_app' | 'system';
  status: 'draft' | 'sent' | 'delivered' | 'read' | 'failed';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  attachments: MessageAttachment[];
  createdAt: string;
  sentAt?: string;
  readAt?: string;
  templateId?: number;
  variables?: Record<string, any>;
  threadId?: string;
  parentMessageId?: number;
}

export interface MessageAttachment {
  id: number;
  name: string;
  fileName: string;
  fileUrl: string;
  fileSize: number;
  contentType: string;
  uploadedAt: string;
}

export interface MessageTemplate {
  id: number;
  name: string;
  description: string;
  subject: string;
  content: string;
  type: 'email' | 'sms';
  category: 'maintenance' | 'payment' | 'lease' | 'general' | 'reminder';
  variables: TemplateVariable[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TemplateVariable {
  name: string;
  description: string;
  type: 'text' | 'number' | 'date' | 'boolean';
  required: boolean;
  defaultValue?: string;
}

export interface MessageThread {
  id: string;
  subject: string;
  participants: {
    id: number;
    name: string;
    email: string;
    avatar?: string;
    role: 'tenant' | 'manager' | 'admin';
  }[];
  messages: Message[];
  lastMessage: Message;
  unreadCount: number;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationSettings {
  id: number;
  userId: number;
  email: boolean;
  sms: boolean;
  push: boolean;
  categories: {
    maintenance: boolean;
    payments: boolean;
    leases: boolean;
    system: boolean;
    announcements: boolean;
  };
  quietHours: {
    enabled: boolean;
    startTime: string;
    endTime: string;
    timezone: string;
  };
  frequency: {
    digest: 'none' | 'daily' | 'weekly';
    reminders: boolean;
  };
}

export interface BulkMessage {
  recipients: number[];
  subject: string;
  content: string;
  type: 'email' | 'sms';
  templateId?: number;
  variables?: Record<string, any>;
  sendAt?: string;
  priority: 'low' | 'normal' | 'high';
}

export interface MessageFilter {
  status?: Message['status'][];
  type?: Message['type'][];
  priority?: Message['priority'][];
  dateFrom?: string;
  dateTo?: string;
  senderId?: number;
  recipientId?: number;
  templateId?: number;
}

export interface CreateMessageRequest {
  recipientIds: number[];
  subject: string;
  content: string;
  type: 'email' | 'sms' | 'in_app';
  priority?: Message['priority'];
  attachments?: File[];
  templateId?: number;
  variables?: Record<string, any>;
  sendAt?: string;
  threadId?: string;
  parentMessageId?: number;
}

export interface MessageListResponse {
  results: Message[];
  count: number;
  next?: string;
  previous?: string;
}

export interface CommunicationAnalytics {
  totalMessages: number;
  emailsSent: number;
  smssSent: number;
  deliveryRate: number;
  openRate: number;
  responseRate: number;
  averageResponseTime: number;
  topTemplates: {
    id: number;
    name: string;
    usage: number;
  }[];
  messagesByDay: {
    date: string;
    count: number;
  }[];
}

class CommunicationService {
  private readonly baseUrl = '/communications';

  // 🟢 WORKING: Message management
  async getMessages(params: {
    page?: number;
    pageSize?: number;
    folder?: 'inbox' | 'sent' | 'drafts' | 'archived';
    filters?: MessageFilter;
  } = {}): Promise<MessageListResponse> {
    const response: AxiosResponse<MessageListResponse> = await apiClient.get(`${this.baseUrl}/messages/`, {
      params: {
        page: params.page || 1,
        page_size: params.pageSize || 20,
        folder: params.folder || 'inbox',
        ...this.formatMessageFilters(params.filters)
      }
    });
    return response.data;
  }

  async getMessageById(id: number): Promise<Message> {
    const response: AxiosResponse<Message> = await apiClient.get(`${this.baseUrl}/messages/${id}/`);
    return response.data;
  }

  async sendMessage(message: CreateMessageRequest): Promise<Message> {
    const formData = new FormData();
    
    formData.append('recipient_ids', JSON.stringify(message.recipientIds));
    formData.append('subject', message.subject);
    formData.append('content', message.content);
    formData.append('type', message.type);
    
    if (message.priority) formData.append('priority', message.priority);
    if (message.templateId) formData.append('template_id', message.templateId.toString());
    if (message.variables) formData.append('variables', JSON.stringify(message.variables));
    if (message.sendAt) formData.append('send_at', message.sendAt);
    if (message.threadId) formData.append('thread_id', message.threadId);
    if (message.parentMessageId) formData.append('parent_message_id', message.parentMessageId.toString());
    
    if (message.attachments) {
      message.attachments.forEach((file, index) => {
        formData.append(`attachments[${index}]`, file);
      });
    }

    const response: AxiosResponse<Message> = await apiClient.post(`${this.baseUrl}/messages/`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    });
    return response.data;
  }

  async saveDraft(draft: Omit<CreateMessageRequest, 'recipientIds'> & { recipientIds?: number[] }): Promise<Message> {
    const response: AxiosResponse<Message> = await apiClient.post(`${this.baseUrl}/messages/drafts/`, draft);
    return response.data;
  }

  async updateDraft(id: number, draft: Partial<CreateMessageRequest>): Promise<Message> {
    const response: AxiosResponse<Message> = await apiClient.patch(`${this.baseUrl}/messages/${id}/`, draft);
    return response.data;
  }

  async deleteMessage(id: number): Promise<void> {
    await apiClient.delete(`${this.baseUrl}/messages/${id}/`);
  }

  async markAsRead(messageIds: number[]): Promise<void> {
    await apiClient.patch(`${this.baseUrl}/messages/mark-read/`, { message_ids: messageIds });
  }

  async markAsUnread(messageIds: number[]): Promise<void> {
    await apiClient.patch(`${this.baseUrl}/messages/mark-unread/`, { message_ids: messageIds });
  }

  async archiveMessages(messageIds: number[]): Promise<void> {
    await apiClient.patch(`${this.baseUrl}/messages/archive/`, { message_ids: messageIds });
  }

  // 🟢 WORKING: Message threads
  async getThreads(params: {
    page?: number;
    pageSize?: number;
    search?: string;
  } = {}): Promise<{ results: MessageThread[]; count: number }> {
    const response = await apiClient.get(`${this.baseUrl}/threads/`, {
      params: {
        page: params.page || 1,
        page_size: params.pageSize || 20,
        search: params.search
      }
    });
    return response.data;
  }

  async getThread(threadId: string): Promise<MessageThread> {
    const response: AxiosResponse<MessageThread> = await apiClient.get(`${this.baseUrl}/threads/${threadId}/`);
    return response.data;
  }

  async createThread(participants: number[], subject: string): Promise<MessageThread> {
    const response: AxiosResponse<MessageThread> = await apiClient.post(`${this.baseUrl}/threads/`, {
      participants,
      subject
    });
    return response.data;
  }

  async addParticipant(threadId: string, userId: number): Promise<void> {
    await apiClient.post(`${this.baseUrl}/threads/${threadId}/participants/`, { user_id: userId });
  }

  async removeParticipant(threadId: string, userId: number): Promise<void> {
    await apiClient.delete(`${this.baseUrl}/threads/${threadId}/participants/${userId}/`);
  }

  // 🟢 WORKING: Message templates
  async getTemplates(category?: string): Promise<MessageTemplate[]> {
    const response: AxiosResponse<MessageTemplate[]> = await apiClient.get(`${this.baseUrl}/templates/`, {
      params: category ? { category } : {}
    });
    return response.data;
  }

  async getTemplate(id: number): Promise<MessageTemplate> {
    const response: AxiosResponse<MessageTemplate> = await apiClient.get(`${this.baseUrl}/templates/${id}/`);
    return response.data;
  }

  async createTemplate(template: Omit<MessageTemplate, 'id' | 'createdAt' | 'updatedAt'>): Promise<MessageTemplate> {
    const response: AxiosResponse<MessageTemplate> = await apiClient.post(`${this.baseUrl}/templates/`, template);
    return response.data;
  }

  async updateTemplate(id: number, template: Partial<MessageTemplate>): Promise<MessageTemplate> {
    const response: AxiosResponse<MessageTemplate> = await apiClient.patch(`${this.baseUrl}/templates/${id}/`, template);
    return response.data;
  }

  async deleteTemplate(id: number): Promise<void> {
    await apiClient.delete(`${this.baseUrl}/templates/${id}/`);
  }

  async previewTemplate(templateId: number, variables: Record<string, any>): Promise<{
    subject: string;
    content: string;
  }> {
    const response = await apiClient.post(`${this.baseUrl}/templates/${templateId}/preview/`, { variables });
    return response.data;
  }

  // 🟢 WORKING: Bulk messaging
  async sendBulkMessage(bulkMessage: BulkMessage): Promise<{
    messageId: number;
    scheduledCount: number;
    failedCount: number;
    errors: string[];
  }> {
    const response = await apiClient.post(`${this.baseUrl}/bulk-message/`, bulkMessage);
    return response.data;
  }

  async getBulkMessageStatus(messageId: number): Promise<{
    total: number;
    sent: number;
    delivered: number;
    failed: number;
    pending: number;
  }> {
    const response = await apiClient.get(`${this.baseUrl}/bulk-message/${messageId}/status/`);
    return response.data;
  }

  // 🟢 WORKING: Notification settings
  async getNotificationSettings(userId: number): Promise<NotificationSettings> {
    const response: AxiosResponse<NotificationSettings> = await apiClient.get(
      `${this.baseUrl}/notification-settings/${userId}/`
    );
    return response.data;
  }

  async updateNotificationSettings(userId: number, settings: Partial<NotificationSettings>): Promise<NotificationSettings> {
    const response: AxiosResponse<NotificationSettings> = await apiClient.patch(
      `${this.baseUrl}/notification-settings/${userId}/`,
      settings
    );
    return response.data;
  }

  // 🟢 WORKING: Communication analytics
  async getAnalytics(dateRange: { start: string; end: string }): Promise<CommunicationAnalytics> {
    const response: AxiosResponse<CommunicationAnalytics> = await apiClient.get(
      `${this.baseUrl}/analytics/`,
      { params: dateRange }
    );
    return response.data;
  }

  async getTemplateUsageStats(templateId: number, days = 30): Promise<{
    usage: number;
    deliveryRate: number;
    openRate: number;
    responseRate: number;
    usageByDay: { date: string; count: number }[];
  }> {
    const response = await apiClient.get(`${this.baseUrl}/templates/${templateId}/stats/`, {
      params: { days }
    });
    return response.data;
  }

  // 🟢 WORKING: Search and filtering
  async searchMessages(query: string, filters?: MessageFilter): Promise<Message[]> {
    const response: AxiosResponse<{ results: Message[] }> = await apiClient.get(
      `${this.baseUrl}/messages/search/`,
      {
        params: {
          q: query,
          ...this.formatMessageFilters(filters)
        }
      }
    );
    return response.data.results;
  }

  async getUnreadCount(userId?: number): Promise<number> {
    const response: AxiosResponse<{ count: number }> = await apiClient.get(
      `${this.baseUrl}/unread-count/`,
      { params: userId ? { user_id: userId } : {} }
    );
    return response.data.count;
  }

  // 🟢 WORKING: Quick actions
  async sendQuickReminder(tenantIds: number[], type: 'payment' | 'lease_expiry' | 'maintenance'): Promise<void> {
    await apiClient.post(`${this.baseUrl}/quick-reminder/`, {
      tenant_ids: tenantIds,
      type
    });
  }

  async sendAnnouncement(recipientIds: number[], announcement: {
    title: string;
    content: string;
    priority: 'low' | 'normal' | 'high';
    expiresAt?: string;
  }): Promise<void> {
    await apiClient.post(`${this.baseUrl}/announcement/`, {
      recipient_ids: recipientIds,
      ...announcement
    });
  }

  // 🟢 WORKING: Message status tracking
  async getMessageDeliveryStatus(messageId: number): Promise<{
    status: 'pending' | 'sent' | 'delivered' | 'failed';
    deliveredAt?: string;
    failureReason?: string;
    opens: { timestamp: string; userAgent?: string; ipAddress?: string }[];
    clicks: { timestamp: string; url: string; userAgent?: string; ipAddress?: string }[];
  }> {
    const response = await apiClient.get(`${this.baseUrl}/messages/${messageId}/delivery-status/`);
    return response.data;
  }

  async retryFailedMessage(messageId: number): Promise<void> {
    await apiClient.post(`${this.baseUrl}/messages/${messageId}/retry/`);
  }

  // 🟢 WORKING: Private utility methods
  private formatMessageFilters(filters?: MessageFilter): Record<string, any> {
    if (!filters) return {};

    const formatted: Record<string, any> = {};

    if (filters.status?.length) {
      formatted.status = filters.status.join(',');
    }

    if (filters.type?.length) {
      formatted.type = filters.type.join(',');
    }

    if (filters.priority?.length) {
      formatted.priority = filters.priority.join(',');
    }

    if (filters.dateFrom) {
      formatted.date_from = filters.dateFrom;
    }

    if (filters.dateTo) {
      formatted.date_to = filters.dateTo;
    }

    if (filters.senderId) {
      formatted.sender_id = filters.senderId;
    }

    if (filters.recipientId) {
      formatted.recipient_id = filters.recipientId;
    }

    if (filters.templateId) {
      formatted.template_id = filters.templateId;
    }

    return formatted;
  }
}

export const communicationService = new CommunicationService();