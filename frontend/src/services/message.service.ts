// 🟢 WORKING: Message service for communications hub
import { ApiResponse, PaginatedResponse } from '../types/models/index';
import { Message, Conversation, MessageAttachment } from '../types/communications';
import { apiClient } from '../api/client';

export interface SendMessageRequest {
  conversation_id: string;
  content: string;
  message_type?: 'text' | 'system' | 'notification' | 'attachment';
  reply_to_id?: string;
  attachments?: string[];
  encrypt_content?: boolean;
}

export interface EditMessageRequest {
  content: string;
}

export interface CreateConversationRequest {
  title?: string;
  conversation_type: 'direct' | 'group' | 'broadcast' | 'support';
  participant_ids: string[];
  is_encrypted?: boolean;
  metadata?: Record<string, any>;
}

export interface MessageSearchRequest {
  query?: string;
  conversation_id?: string;
  sender_id?: string;
  message_type?: string;
  date_from?: string;
  date_to?: string;
  has_attachments?: boolean;
  page?: number;
  page_size?: number;
}

export interface ConversationFilters {
  conversation_type?: string;
  is_active?: boolean;
  is_archived?: boolean;
  search?: string;
  page?: number;
  page_size?: number;
}

class MessageService {
  private readonly basePath = '/api/v1/communications';

  /**
   * Get conversations for current user
   */
  async getConversations(filters?: ConversationFilters): Promise<PaginatedResponse<Conversation>> {
    const params = new URLSearchParams();
    
    if (filters) {
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          params.append(key, value.toString());
        }
      });
    }

    const response = await apiClient.get<PaginatedResponse<Conversation>>(
      `${this.basePath}/conversations/?${params.toString()}`
    );
    
    return response.data;
  }

  /**
   * Get a specific conversation
   */
  async getConversation(conversationId: string): Promise<Conversation> {
    const response = await apiClient.get<Conversation>(
      `${this.basePath}/conversations/${conversationId}/`
    );
    
    return response.data;
  }

  /**
   * Create a new conversation
   */
  async createConversation(request: CreateConversationRequest): Promise<Conversation> {
    const response = await apiClient.post<Conversation>(
      `${this.basePath}/conversations/`,
      request
    );
    
    return response.data;
  }

  /**
   * Add participants to conversation
   */
  async addParticipants(
    conversationId: string, 
    userIds: string[], 
    role: string = 'member'
  ): Promise<ApiResponse<{ added_users: any[] }>> {
    const response = await apiClient.post<ApiResponse<{ added_users: any[] }>>(
      `${this.basePath}/conversations/${conversationId}/add_participants/`,
      { user_ids: userIds, role }
    );
    
    return response.data;
  }

  /**
   * Archive/unarchive conversation
   */
  async archiveConversation(
    conversationId: string, 
    archive: boolean = true
  ): Promise<ApiResponse<{ is_archived: boolean; archived_at?: string }>> {
    const response = await apiClient.post<ApiResponse<{ is_archived: boolean; archived_at?: string }>>(
      `${this.basePath}/conversations/${conversationId}/archive/`,
      { archive }
    );
    
    return response.data;
  }

  /**
   * Mark conversation as read
   */
  async markConversationRead(
    conversationId: string
  ): Promise<ApiResponse<{ last_read_at: string }>> {
    const response = await apiClient.post<ApiResponse<{ last_read_at: string }>>(
      `${this.basePath}/conversations/${conversationId}/mark_read/`
    );
    
    return response.data;
  }

  /**
   * Get messages from conversations
   */
  async getMessages(filters?: MessageSearchRequest): Promise<PaginatedResponse<Message>> {
    const params = new URLSearchParams();
    
    if (filters) {
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          params.append(key, value.toString());
        }
      });
    }

    const response = await apiClient.get<PaginatedResponse<Message>>(
      `${this.basePath}/messages/?${params.toString()}`
    );
    
    return response.data;
  }

  /**
   * Send a new message
   */
  async sendMessage(request: SendMessageRequest): Promise<Message> {
    const response = await apiClient.post<Message>(
      `${this.basePath}/messages/send_message/`,
      request
    );
    
    return response.data;
  }

  /**
   * Edit an existing message
   */
  async editMessage(messageId: string, request: EditMessageRequest): Promise<Message> {
    const response = await apiClient.patch<Message>(
      `${this.basePath}/messages/${messageId}/edit_message/`,
      request
    );
    
    return response.data;
  }

  /**
   * Delete a message
   */
  async deleteMessage(messageId: string): Promise<ApiResponse<string>> {
    const response = await apiClient.delete<ApiResponse<string>>(
      `${this.basePath}/messages/${messageId}/delete_message/`
    );
    
    return response.data;
  }

  /**
   * Mark message as read and get read receipts
   */
  async markMessageRead(messageId: string): Promise<ApiResponse<{ read_receipts: any[] }>> {
    const response = await apiClient.post<ApiResponse<{ read_receipts: any[] }>>(
      `${this.basePath}/messages/${messageId}/read_receipts/`
    );
    
    return response.data;
  }

  /**
   * Upload file attachment
   */
  async uploadAttachment(file: File): Promise<MessageAttachment> {
    const formData = new FormData();
    formData.append('file', file);

    const response = await apiClient.post<MessageAttachment>(
      `${this.basePath}/attachments/upload/`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    );

    return response.data;
  }

  /**
   * Get conversation statistics
   */
  async getConversationStats(): Promise<{
    total_conversations: number;
    active_conversations: number;
    unread_messages: number;
    messages_today: number;
    response_rate: number;
  }> {
    const response = await apiClient.get<{
      total_conversations: number;
      active_conversations: number;
      unread_messages: number;
      messages_today: number;
      response_rate: number;
    }>(`${this.basePath}/conversations/stats/`);
    
    return response.data;
  }

  /**
   * Search messages across all conversations
   */
  async searchMessages(query: string, filters?: Partial<MessageSearchRequest>): Promise<PaginatedResponse<Message>> {
    const params = new URLSearchParams({ query });
    
    if (filters) {
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          params.append(key, value.toString());
        }
      });
    }

    const response = await apiClient.get<PaginatedResponse<Message>>(
      `${this.basePath}/messages/search/?${params.toString()}`
    );
    
    return response.data;
  }

  /**
   * Get message analytics
   */
  async getMessageAnalytics(timeframe: 'day' | 'week' | 'month' | 'year' = 'week'): Promise<{
    total_messages: number;
    messages_by_day: Array<{ date: string; count: number }>;
    messages_by_type: Array<{ type: string; count: number }>;
    response_times: Array<{ conversation_id: string; avg_response_time: number }>;
    busiest_hours: Array<{ hour: number; count: number }>;
  }> {
    const response = await apiClient.get<{
      total_messages: number;
      messages_by_day: Array<{ date: string; count: number }>;
      messages_by_type: Array<{ type: string; count: number }>;
      response_times: Array<{ conversation_id: string; avg_response_time: number }>;
      busiest_hours: Array<{ hour: number; count: number }>;
    }>(`${this.basePath}/messages/analytics/?timeframe=${timeframe}`);
    
    return response.data;
  }

  /**
   * Get draft messages
   */
  async getDrafts(): Promise<Message[]> {
    const response = await apiClient.get<Message[]>(`${this.basePath}/messages/drafts/`);
    return response.data;
  }

  /**
   * Save message as draft
   */
  async saveDraft(request: Partial<SendMessageRequest> & { id?: string }): Promise<Message> {
    const response = await apiClient.post<Message>(
      `${this.basePath}/messages/save_draft/`,
      request
    );
    
    return response.data;
  }

  /**
   * Delete draft
   */
  async deleteDraft(draftId: string): Promise<ApiResponse<string>> {
    const response = await apiClient.delete<ApiResponse<string>>(
      `${this.basePath}/messages/drafts/${draftId}/`
    );
    
    return response.data;
  }
}

export const messageService = new MessageService();