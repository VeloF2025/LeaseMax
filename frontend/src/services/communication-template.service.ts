// 🟢 WORKING: Communication template service for communications hub
import { ApiResponse, PaginatedResponse } from '../types/models/index';
import { MessageTemplate, TemplateVariable } from '../types/communications';
import { apiClient } from '../api/client';

export interface NotificationTemplate {
  id: string;
  name: string;
  category: 'system' | 'payment' | 'lease' | 'maintenance' | 'reminder' | 'marketing';
  description?: string;
  subject_template: string;
  email_template: string;
  sms_template: string;
  push_template: string;
  in_app_template: string;
  available_variables: string[];
  is_active: boolean;
  requires_approval: boolean;
  usage_count: number;
  last_used?: string;
  created_at: string;
  updated_at: string;
}

export interface CreateTemplateRequest {
  name: string;
  category: 'system' | 'payment' | 'lease' | 'maintenance' | 'reminder' | 'marketing';
  description?: string;
  subject_template: string;
  email_template: string;
  sms_template: string;
  push_template: string;
  in_app_template: string;
  available_variables: string[];
  is_active?: boolean;
  requires_approval?: boolean;
}

export interface UpdateTemplateRequest extends Partial<CreateTemplateRequest> {}

export interface TemplateFilters {
  category?: string;
  is_active?: boolean;
  search?: string;
  page?: number;
  page_size?: number;
}

export interface TestRenderRequest {
  context: Record<string, any>;
  channel: 'email' | 'sms' | 'push' | 'in_app';
}

export interface TemplateAnalytics {
  template_id: string;
  template_name: string;
  usage_count: number;
  last_used?: string;
  success_rate: number;
  average_delivery_time: number;
  channel_performance: Array<{
    channel: string;
    usage_count: number;
    success_rate: number;
  }>;
  recipient_engagement: {
    total_sent: number;
    delivered: number;
    opened: number;
    clicked: number;
    open_rate: number;
    click_rate: number;
  };
}

class CommunicationTemplateService {
  private readonly basePath = '/api/v1/communications';

  /**
   * Get notification templates
   */
  async getNotificationTemplates(filters?: TemplateFilters): Promise<PaginatedResponse<NotificationTemplate>> {
    const params = new URLSearchParams();
    
    if (filters) {
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          params.append(key, value.toString());
        }
      });
    }

    const response = await apiClient.get<PaginatedResponse<NotificationTemplate>>(
      `${this.basePath}/notification-templates/?${params.toString()}`
    );
    
    return response.data;
  }

  /**
   * Get notification template by ID
   */
  async getNotificationTemplate(templateId: string): Promise<NotificationTemplate> {
    const response = await apiClient.get<NotificationTemplate>(
      `${this.basePath}/notification-templates/${templateId}/`
    );
    
    return response.data;
  }

  /**
   * Create notification template
   */
  async createNotificationTemplate(request: CreateTemplateRequest): Promise<NotificationTemplate> {
    const response = await apiClient.post<NotificationTemplate>(
      `${this.basePath}/notification-templates/`,
      request
    );
    
    return response.data;
  }

  /**
   * Update notification template
   */
  async updateNotificationTemplate(
    templateId: string, 
    request: UpdateTemplateRequest
  ): Promise<NotificationTemplate> {
    const response = await apiClient.patch<NotificationTemplate>(
      `${this.basePath}/notification-templates/${templateId}/`,
      request
    );
    
    return response.data;
  }

  /**
   * Delete notification template
   */
  async deleteNotificationTemplate(templateId: string): Promise<ApiResponse<string>> {
    const response = await apiClient.delete<ApiResponse<string>>(
      `${this.basePath}/notification-templates/${templateId}/`
    );
    
    return response.data;
  }

  /**
   * Test template rendering
   */
  async testRender(templateId: string, request: TestRenderRequest): Promise<ApiResponse<{
    rendered_content: string;
    channel: string;
  }>> {
    const response = await apiClient.post<ApiResponse<{
      rendered_content: string;
      channel: string;
    }>>(
      `${this.basePath}/notification-templates/${templateId}/test_render/`,
      request
    );
    
    return response.data;
  }

  /**
   * Get message templates
   */
  async getMessageTemplates(filters?: TemplateFilters): Promise<PaginatedResponse<MessageTemplate>> {
    const params = new URLSearchParams();
    
    if (filters) {
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          params.append(key, value.toString());
        }
      });
    }

    const response = await apiClient.get<PaginatedResponse<MessageTemplate>>(
      `${this.basePath}/message-templates/?${params.toString()}`
    );
    
    return response.data;
  }

  /**
   * Get message template by ID
   */
  async getMessageTemplate(templateId: string): Promise<MessageTemplate> {
    const response = await apiClient.get<MessageTemplate>(
      `${this.basePath}/message-templates/${templateId}/`
    );
    
    return response.data;
  }

  /**
   * Create message template
   */
  async createMessageTemplate(template: Omit<MessageTemplate, 'id' | 'createdAt' | 'updatedAt' | 'usageCount'>): Promise<MessageTemplate> {
    const response = await apiClient.post<MessageTemplate>(
      `${this.basePath}/message-templates/`,
      template
    );
    
    return response.data;
  }

  /**
   * Update message template
   */
  async updateMessageTemplate(
    templateId: string, 
    updates: Partial<MessageTemplate>
  ): Promise<MessageTemplate> {
    const response = await apiClient.patch<MessageTemplate>(
      `${this.basePath}/message-templates/${templateId}/`,
      updates
    );
    
    return response.data;
  }

  /**
   * Delete message template
   */
  async deleteMessageTemplate(templateId: string): Promise<ApiResponse<string>> {
    const response = await apiClient.delete<ApiResponse<string>>(
      `${this.basePath}/message-templates/${templateId}/`
    );
    
    return response.data;
  }

  /**
   * Duplicate template
   */
  async duplicateTemplate(templateId: string, name: string): Promise<NotificationTemplate> {
    const response = await apiClient.post<NotificationTemplate>(
      `${this.basePath}/notification-templates/${templateId}/duplicate/`,
      { name }
    );
    
    return response.data;
  }

  /**
   * Get template categories
   */
  async getTemplateCategories(): Promise<Array<{
    value: string;
    label: string;
    count: number;
    description?: string;
  }>> {
    const response = await apiClient.get<Array<{
      value: string;
      label: string;
      count: number;
      description?: string;
    }>>(`${this.basePath}/templates/categories/`);
    
    return response.data;
  }

  /**
   * Get available template variables
   */
  async getAvailableVariables(): Promise<Array<{
    name: string;
    label: string;
    description: string;
    category: string;
    example: string;
  }>> {
    const response = await apiClient.get<Array<{
      name: string;
      label: string;
      description: string;
      category: string;
      example: string;
    }>>(`${this.basePath}/templates/variables/`);
    
    return response.data;
  }

  /**
   * Get template analytics
   */
  async getTemplateAnalytics(
    templateId: string, 
    timeframe: 'day' | 'week' | 'month' | 'year' = 'week'
  ): Promise<TemplateAnalytics> {
    const response = await apiClient.get<TemplateAnalytics>(
      `${this.basePath}/notification-templates/${templateId}/analytics/?timeframe=${timeframe}`
    );
    
    return response.data;
  }

  /**
   * Get template usage trends
   */
  async getUsageTrends(timeframe: 'day' | 'week' | 'month' | 'year' = 'week'): Promise<{
    total_templates: number;
    active_templates: number;
    most_used: Array<{
      template_id: string;
      template_name: string;
      usage_count: number;
      category: string;
    }>;
    usage_by_category: Array<{
      category: string;
      usage_count: number;
      template_count: number;
    }>;
    usage_timeline: Array<{
      date: string;
      usage_count: number;
    }>;
  }> {
    const response = await apiClient.get<{
      total_templates: number;
      active_templates: number;
      most_used: Array<{
        template_id: string;
        template_name: string;
        usage_count: number;
        category: string;
      }>;
      usage_by_category: Array<{
        category: string;
        usage_count: number;
        template_count: number;
      }>;
      usage_timeline: Array<{
        date: string;
        usage_count: number;
      }>;
    }>(`${this.basePath}/templates/usage-trends/?timeframe=${timeframe}`);
    
    return response.data;
  }

  /**
   * Preview template rendering
   */
  async previewTemplate(
    templateId: string, 
    channel: 'email' | 'sms' | 'push' | 'in_app',
    context: Record<string, any>
  ): Promise<{
    rendered_subject?: string;
    rendered_content: string;
    preview_html?: string;
    character_count: number;
    estimated_delivery_time?: number;
    warnings?: string[];
  }> {
    const response = await apiClient.post<{
      rendered_subject?: string;
      rendered_content: string;
      preview_html?: string;
      character_count: number;
      estimated_delivery_time?: number;
      warnings?: string[];
    }>(`${this.basePath}/notification-templates/${templateId}/preview/`, {
      channel,
      context
    });
    
    return response.data;
  }

  /**
   * Import template from file
   */
  async importTemplate(file: File): Promise<NotificationTemplate> {
    const formData = new FormData();
    formData.append('file', file);

    const response = await apiClient.post<NotificationTemplate>(
      `${this.basePath}/templates/import/`,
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
   * Export template to file
   */
  async exportTemplate(templateId: string, format: 'json' | 'html' | 'txt'): Promise<Blob> {
    const response = await apiClient.get(
      `${this.basePath}/notification-templates/${templateId}/export/?format=${format}`,
      {
        responseType: 'blob',
      }
    );

    return response.data;
  }

  /**
   * Validate template syntax
   */
  async validateTemplate(template: {
    subject_template: string;
    email_template: string;
    sms_template: string;
    push_template: string;
    in_app_template: string;
  }): Promise<{
    is_valid: boolean;
    errors: Array<{
      field: string;
      error: string;
      line?: number;
      column?: number;
    }>;
    warnings: Array<{
      field: string;
      warning: string;
      suggestion?: string;
    }>;
  }> {
    const response = await apiClient.post<{
      is_valid: boolean;
      errors: Array<{
        field: string;
        error: string;
        line?: number;
        column?: number;
      }>;
      warnings: Array<{
        field: string;
        warning: string;
        suggestion?: string;
      }>;
    }>(`${this.basePath}/templates/validate/`, template);
    
    return response.data;
  }

  /**
   * Get template version history
   */
  async getVersionHistory(templateId: string): Promise<Array<{
    version: number;
    changes: Record<string, { old_value: any; new_value: any }>;
    changed_by: string;
    changed_at: string;
    comment?: string;
  }>> {
    const response = await apiClient.get<Array<{
      version: number;
      changes: Record<string, { old_value: any; new_value: any }>;
      changed_by: string;
      changed_at: string;
      comment?: string;
    }>>(`${this.basePath}/notification-templates/${templateId}/versions/`);
    
    return response.data;
  }
}

export const communicationTemplateService = new CommunicationTemplateService();