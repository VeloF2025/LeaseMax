// 🟢 WORKING: Communications API service with comprehensive messaging, notifications, and document management

import { apiClient } from './axiosConfig';
import { 
  Message, 
  Conversation, 
  MessageTemplate, 
  NotificationPreferences, 
  Notification, 
  Document, 
  DocumentFolder,
  EmailCampaign,
  Segment,
  CommunicationPreferences,
  FileUploadResponse
} from '@/types/communications';
import type { AxiosResponse } from 'axios';

// 🟢 WORKING: Message management endpoints
export const messageApi = {
  // Get all conversations for current user
  getConversations: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    archived?: boolean;
    propertyId?: string;
  }): Promise<AxiosResponse<{
    results: Conversation[];
    count: number;
    next?: string;
    previous?: string;
  }>> => {
    return apiClient.get('/communications/conversations/', { params });
  },

  // Get specific conversation
  getConversation: async (conversationId: string): Promise<AxiosResponse<Conversation>> => {
    return apiClient.get(`/communications/conversations/${conversationId}/`);
  },

  // Create new conversation
  createConversation: async (data: {
    title: string;
    participants: string[];
    conversationType: 'direct' | 'group' | 'broadcast';
    propertyId?: string;
    unitId?: string;
    metadata?: any;
  }): Promise<AxiosResponse<Conversation>> => {
    return apiClient.post('/communications/conversations/', data);
  },

  // Update conversation
  updateConversation: async (
    conversationId: string, 
    data: Partial<Conversation>
  ): Promise<AxiosResponse<Conversation>> => {
    return apiClient.patch(`/communications/conversations/${conversationId}/`, data);
  },

  // Archive conversation
  archiveConversation: async (conversationId: string): Promise<AxiosResponse<void>> => {
    return apiClient.post(`/communications/conversations/${conversationId}/archive/`);
  },

  // Get messages for conversation
  getMessages: async (conversationId: string, params?: {
    page?: number;
    limit?: number;
    before?: string;
    after?: string;
  }): Promise<AxiosResponse<{
    results: Message[];
    count: number;
    next?: string;
    previous?: string;
  }>> => {
    return apiClient.get(`/communications/conversations/${conversationId}/messages/`, { params });
  },

  // Send new message
  sendMessage: async (conversationId: string, data: {
    content: string;
    messageType: 'text' | 'image' | 'file' | 'voice' | 'video';
    attachments?: string[];
    replyToId?: string;
    metadata?: any;
  }): Promise<AxiosResponse<Message>> => {
    return apiClient.post(`/communications/conversations/${conversationId}/messages/`, data);
  },

  // Edit message
  editMessage: async (
    messageId: string, 
    data: { content: string }
  ): Promise<AxiosResponse<Message>> => {
    return apiClient.patch(`/communications/messages/${messageId}/`, data);
  },

  // Mark message as read
  markAsRead: async (messageId: string): Promise<AxiosResponse<void>> => {
    return apiClient.post(`/communications/messages/${messageId}/read/`);
  },

  // Mark conversation as read
  markConversationAsRead: async (conversationId: string): Promise<AxiosResponse<void>> => {
    return apiClient.post(`/communications/conversations/${conversationId}/mark-read/`);
  },

  // Search messages
  searchMessages: async (query: string, params?: {
    conversationId?: string;
    dateFrom?: string;
    dateTo?: string;
    messageType?: string;
    senderId?: string;
  }): Promise<AxiosResponse<{
    results: Message[];
    count: number;
  }>> => {
    return apiClient.get('/communications/messages/search/', { 
      params: { q: query, ...params }
    });
  },

  // Get message templates
  getMessageTemplates: async (params?: {
    category?: string;
    search?: string;
    isActive?: boolean;
  }): Promise<AxiosResponse<MessageTemplate[]>> => {
    return apiClient.get('/communications/templates/', { params });
  },

  // Create message template
  createMessageTemplate: async (data: Omit<MessageTemplate, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'usageCount'>): Promise<AxiosResponse<MessageTemplate>> => {
    return apiClient.post('/communications/templates/', data);
  },

  // Update message template
  updateMessageTemplate: async (
    templateId: string, 
    data: Partial<MessageTemplate>
  ): Promise<AxiosResponse<MessageTemplate>> => {
    return apiClient.patch(`/communications/templates/${templateId}/`, data);
  },

  // Delete message template
  deleteMessageTemplate: async (templateId: string): Promise<AxiosResponse<void>> => {
    return apiClient.delete(`/communications/templates/${templateId}/`);
  }
};

// 🟢 WORKING: Notification management endpoints
export const notificationApi = {
  // Get notifications for current user
  getNotifications: async (params?: {
    page?: number;
    limit?: number;
    isRead?: boolean;
    category?: string;
    priority?: string;
    dateFrom?: string;
    dateTo?: string;
  }): Promise<AxiosResponse<{
    results: Notification[];
    count: number;
    unreadCount: number;
  }>> => {
    return apiClient.get('/communications/notifications/', { params });
  },

  // Mark notification as read
  markNotificationAsRead: async (notificationId: string): Promise<AxiosResponse<void>> => {
    return apiClient.post(`/communications/notifications/${notificationId}/read/`);
  },

  // Mark all notifications as read
  markAllAsRead: async (): Promise<AxiosResponse<void>> => {
    return apiClient.post('/communications/notifications/mark-all-read/');
  },

  // Delete notification
  deleteNotification: async (notificationId: string): Promise<AxiosResponse<void>> => {
    return apiClient.delete(`/communications/notifications/${notificationId}/`);
  },

  // Create notification
  createNotification: async (data: {
    userId: string;
    title: string;
    message: string;
    type: string;
    category: string;
    priority: string;
    metadata?: any;
    expiresAt?: string;
  }): Promise<AxiosResponse<Notification>> => {
    return apiClient.post('/communications/notifications/', data);
  },

  // Get notification preferences
  getNotificationPreferences: async (userId?: string): Promise<AxiosResponse<NotificationPreferences>> => {
    const endpoint = userId 
      ? `/communications/preferences/${userId}/`
      : '/communications/preferences/';
    return apiClient.get(endpoint);
  },

  // Update notification preferences
  updateNotificationPreferences: async (data: Partial<NotificationPreferences>): Promise<AxiosResponse<NotificationPreferences>> => {
    return apiClient.patch('/communications/preferences/', data);
  },

  // Send bulk notifications
  sendBulkNotifications: async (data: {
    recipients: string[];
    title: string;
    message: string;
    type: string;
    category: string;
    priority: string;
    metadata?: any;
  }): Promise<AxiosResponse<{ sent: number; failed: number }>> => {
    return apiClient.post('/communications/notifications/bulk/', data);
  }
};

// 🟢 WORKING: Document management endpoints
export const documentApi = {
  // Get documents
  getDocuments: async (params?: {
    page?: number;
    limit?: number;
    folderId?: string;
    category?: string;
    tags?: string[];
    search?: string;
    propertyId?: string;
    unitId?: string;
    leaseId?: string;
    dateFrom?: string;
    dateTo?: string;
  }): Promise<AxiosResponse<{
    results: Document[];
    count: number;
  }>> => {
    return apiClient.get('/documents/', { params });
  },

  // Get specific document
  getDocument: async (documentId: string): Promise<AxiosResponse<Document>> => {
    return apiClient.get(`/documents/${documentId}/`);
  },

  // Upload document
  uploadDocument: async (file: File, data: {
    name?: string;
    description?: string;
    folderId?: string;
    category: string;
    tags?: string[];
    propertyId?: string;
    unitId?: string;
    leaseId?: string;
    tenantId?: string;
    isPublic?: boolean;
    expiresAt?: string;
  }): Promise<AxiosResponse<Document>> => {
    const formData = new FormData();
    formData.append('file', file);
    
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined) {
        if (Array.isArray(value)) {
          value.forEach(item => formData.append(`${key}[]`, item));
        } else {
          formData.append(key, String(value));
        }
      }
    });

    return apiClient.post('/documents/', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
  },

  // Update document
  updateDocument: async (
    documentId: string, 
    data: Partial<Document>
  ): Promise<AxiosResponse<Document>> => {
    return apiClient.patch(`/documents/${documentId}/`, data);
  },

  // Delete document
  deleteDocument: async (documentId: string): Promise<AxiosResponse<void>> => {
    return apiClient.delete(`/documents/${documentId}/`);
  },

  // Download document
  downloadDocument: async (documentId: string): Promise<AxiosResponse<Blob>> => {
    return apiClient.get(`/documents/${documentId}/download/`, {
      responseType: 'blob',
    });
  },

  // Share document
  shareDocument: async (documentId: string, data: {
    recipients: string[];
    permissions: 'view' | 'edit';
    expiresAt?: string;
    message?: string;
  }): Promise<AxiosResponse<{ shareId: string; shareUrl: string }>> => {
    return apiClient.post(`/documents/${documentId}/share/`, data);
  },

  // Get document versions
  getDocumentVersions: async (documentId: string): Promise<AxiosResponse<Document[]>> => {
    return apiClient.get(`/documents/${documentId}/versions/`);
  },

  // Upload new version
  uploadDocumentVersion: async (
    documentId: string, 
    file: File, 
    comment?: string
  ): Promise<AxiosResponse<Document>> => {
    const formData = new FormData();
    formData.append('file', file);
    if (comment) {
      formData.append('comment', comment);
    }

    return apiClient.post(`/documents/${documentId}/versions/`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
  },

  // Get folders
  getFolders: async (parentId?: string): Promise<AxiosResponse<DocumentFolder[]>> => {
    return apiClient.get('/documents/folders/', { 
      params: parentId ? { parent: parentId } : {}
    });
  },

  // Create folder
  createFolder: async (data: {
    name: string;
    description?: string;
    parentId?: string;
    propertyId?: string;
    unitId?: string;
    isPublic?: boolean;
  }): Promise<AxiosResponse<DocumentFolder>> => {
    return apiClient.post('/documents/folders/', data);
  },

  // Update folder
  updateFolder: async (
    folderId: string, 
    data: Partial<DocumentFolder>
  ): Promise<AxiosResponse<DocumentFolder>> => {
    return apiClient.patch(`/documents/folders/${folderId}/`, data);
  },

  // Delete folder
  deleteFolder: async (folderId: string): Promise<AxiosResponse<void>> => {
    return apiClient.delete(`/documents/folders/${folderId}/`);
  },

  // Search documents
  searchDocuments: async (query: string, filters?: {
    category?: string;
    tags?: string[];
    propertyId?: string;
    dateFrom?: string;
    dateTo?: string;
  }): Promise<AxiosResponse<{
    results: Document[];
    count: number;
  }>> => {
    return apiClient.get('/documents/search/', { 
      params: { q: query, ...filters }
    });
  }
};

// 🟢 WORKING: Email campaign management endpoints
export const campaignApi = {
  // Get campaigns
  getCampaigns: async (params?: {
    page?: number;
    limit?: number;
    status?: string;
    type?: string;
    search?: string;
  }): Promise<AxiosResponse<{
    results: EmailCampaign[];
    count: number;
  }>> => {
    return apiClient.get('/communications/campaigns/', { params });
  },

  // Get specific campaign
  getCampaign: async (campaignId: string): Promise<AxiosResponse<EmailCampaign>> => {
    return apiClient.get(`/communications/campaigns/${campaignId}/`);
  },

  // Create campaign
  createCampaign: async (data: Partial<EmailCampaign>): Promise<AxiosResponse<EmailCampaign>> => {
    return apiClient.post('/communications/campaigns/', data);
  },

  // Update campaign
  updateCampaign: async (
    campaignId: string, 
    data: Partial<EmailCampaign>
  ): Promise<AxiosResponse<EmailCampaign>> => {
    return apiClient.patch(`/communications/campaigns/${campaignId}/`, data);
  },

  // Delete campaign
  deleteCampaign: async (campaignId: string): Promise<AxiosResponse<void>> => {
    return apiClient.delete(`/communications/campaigns/${campaignId}/`);
  },

  // Send campaign
  sendCampaign: async (campaignId: string, data?: {
    scheduledAt?: string;
    testMode?: boolean;
    testEmails?: string[];
  }): Promise<AxiosResponse<{ message: string }>> => {
    return apiClient.post(`/communications/campaigns/${campaignId}/send/`, data);
  },

  // Pause campaign
  pauseCampaign: async (campaignId: string): Promise<AxiosResponse<void>> => {
    return apiClient.post(`/communications/campaigns/${campaignId}/pause/`);
  },

  // Resume campaign
  resumeCampaign: async (campaignId: string): Promise<AxiosResponse<void>> => {
    return apiClient.post(`/communications/campaigns/${campaignId}/resume/`);
  },

  // Cancel campaign
  cancelCampaign: async (campaignId: string): Promise<AxiosResponse<void>> => {
    return apiClient.post(`/communications/campaigns/${campaignId}/cancel/`);
  },

  // Get campaign analytics
  getCampaignAnalytics: async (campaignId: string): Promise<AxiosResponse<any>> => {
    return apiClient.get(`/communications/campaigns/${campaignId}/analytics/`);
  },

  // Get segments
  getSegments: async (): Promise<AxiosResponse<Segment[]>> => {
    return apiClient.get('/communications/segments/');
  },

  // Create segment
  createSegment: async (data: Partial<Segment>): Promise<AxiosResponse<Segment>> => {
    return apiClient.post('/communications/segments/', data);
  },

  // Update segment
  updateSegment: async (
    segmentId: string, 
    data: Partial<Segment>
  ): Promise<AxiosResponse<Segment>> => {
    return apiClient.patch(`/communications/segments/${segmentId}/`, data);
  },

  // Delete segment
  deleteSegment: async (segmentId: string): Promise<AxiosResponse<void>> => {
    return apiClient.delete(`/communications/segments/${segmentId}/`);
  },

  // Preview segment recipients
  previewSegment: async (criteria: any): Promise<AxiosResponse<{
    count: number;
    recipients: any[];
  }>> => {
    return apiClient.post('/communications/segments/preview/', { criteria });
  }
};

// 🟢 WORKING: File upload utilities
export const fileUploadApi = {
  // Upload file for messages
  uploadMessageFile: async (
    file: File,
    onProgress?: (progress: number) => void
  ): Promise<AxiosResponse<FileUploadResponse>> => {
    const formData = new FormData();
    formData.append('file', file);

    return apiClient.post('/communications/upload/', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        if (progressEvent.total && onProgress) {
          const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onProgress(progress);
        }
      },
    });
  },

  // Get upload progress
  getUploadProgress: async (uploadId: string): Promise<AxiosResponse<{
    progress: number;
    status: string;
    url?: string;
  }>> => {
    return apiClient.get(`/communications/upload/${uploadId}/status/`);
  }
};

// 🟢 WORKING: Communication preferences
export const communicationPreferencesApi = {
  // Get preferences
  getPreferences: async (): Promise<AxiosResponse<CommunicationPreferences>> => {
    return apiClient.get('/communications/preferences/');
  },

  // Update preferences
  updatePreferences: async (data: Partial<CommunicationPreferences>): Promise<AxiosResponse<CommunicationPreferences>> => {
    return apiClient.patch('/communications/preferences/', data);
  }
};

// 🟢 WORKING: Real-time WebSocket utilities
export const createWebSocketConnection = (userId: string, onMessage: (message: any) => void) => {
  const wsUrl = `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws/communications/${userId}/`;
  const socket = new WebSocket(wsUrl);

  socket.onopen = () => {
    console.log('WebSocket connected');
  };

  socket.onmessage = (event) => {
    try {
      const message = JSON.parse(event.data);
      onMessage(message);
    } catch (error) {
      console.error('Failed to parse WebSocket message:', error);
    }
  };

  socket.onclose = (event) => {
    console.log('WebSocket disconnected:', event.code, event.reason);
  };

  socket.onerror = (error) => {
    console.error('WebSocket error:', error);
  };

  return socket;
};