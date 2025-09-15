// 🟢 WORKING: Communications & Analytics type definitions for LeaseMax

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  senderType: 'tenant' | 'manager' | 'vendor' | 'admin';
  recipientId: string;
  recipientName: string;
  recipientType: 'tenant' | 'manager' | 'vendor' | 'admin';
  content: string;
  messageType: 'text' | 'image' | 'file' | 'voice' | 'video';
  attachments: MessageAttachment[];
  timestamp: string;
  readAt?: string;
  status: 'sent' | 'delivered' | 'read' | 'failed';
  isEdited: boolean;
  editedAt?: string;
  replyToId?: string;
  metadata?: {
    propertyId?: string;
    unitId?: string;
    maintenanceRequestId?: string;
    leaseId?: string;
    urgent?: boolean;
    tags?: string[];
  };
}

export interface MessageAttachment {
  id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  url: string;
  thumbnailUrl?: string;
  uploadedAt: string;
  uploadedBy: string;
}

export interface Conversation {
  id: string;
  title: string;
  participants: ConversationParticipant[];
  lastMessage?: Message;
  lastActivity: string;
  unreadCount: number;
  isArchived: boolean;
  isPinned: boolean;
  conversationType: 'direct' | 'group' | 'broadcast';
  propertyId?: string;
  unitId?: string;
  maintenanceRequestId?: string;
  leaseId?: string;
  metadata?: {
    description?: string;
    tags?: string[];
    priority?: 'low' | 'medium' | 'high' | 'urgent';
  };
}

export interface ConversationParticipant {
  id: string;
  name: string;
  email: string;
  type: 'tenant' | 'manager' | 'vendor' | 'admin';
  avatar?: string;
  isActive: boolean;
  lastSeen?: string;
  role?: 'owner' | 'admin' | 'member';
}

export interface MessageTemplate {
  id: string;
  name: string;
  subject?: string;
  content: string;
  category: 'lease' | 'maintenance' | 'payment' | 'general' | 'marketing';
  isActive: boolean;
  variables: TemplateVariable[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  usageCount: number;
}

export interface TemplateVariable {
  name: string;
  label: string;
  type: 'text' | 'date' | 'number' | 'boolean';
  required: boolean;
  defaultValue?: string;
  description?: string;
}

export interface NotificationPreferences {
  id: string;
  userId: string;
  email: {
    enabled: boolean;
    newMessages: boolean;
    maintenanceUpdates: boolean;
    paymentReminders: boolean;
    leaseExpiry: boolean;
    marketingEmails: boolean;
    emergencyAlerts: boolean;
  };
  push: {
    enabled: boolean;
    newMessages: boolean;
    maintenanceUpdates: boolean;
    paymentReminders: boolean;
    leaseExpiry: boolean;
    emergencyAlerts: boolean;
  };
  sms: {
    enabled: boolean;
    emergencyAlerts: boolean;
    paymentReminders: boolean;
    maintenanceUpdates: boolean;
  };
  inApp: {
    enabled: boolean;
    sound: boolean;
    desktop: boolean;
  };
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error' | 'marketing';
  category: 'message' | 'maintenance' | 'payment' | 'lease' | 'system' | 'marketing';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  isRead: boolean;
  createdAt: string;
  readAt?: string;
  expiresAt?: string;
  metadata?: {
    actionUrl?: string;
    actionText?: string;
    propertyId?: string;
    unitId?: string;
    leaseId?: string;
    maintenanceRequestId?: string;
    imageUrl?: string;
    tags?: string[];
  };
  deliveryStatus: {
    email?: 'pending' | 'sent' | 'delivered' | 'failed';
    push?: 'pending' | 'sent' | 'delivered' | 'failed';
    sms?: 'pending' | 'sent' | 'delivered' | 'failed';
    inApp?: 'pending' | 'delivered' | 'read';
  };
}

export interface Document {
  id: string;
  name: string;
  originalName: string;
  description?: string;
  mimeType: string;
  size: number;
  url: string;
  thumbnailUrl?: string;
  folderId?: string;
  propertyId?: string;
  unitId?: string;
  leaseId?: string;
  tenantId?: string;
  maintenanceRequestId?: string;
  category: 'lease' | 'maintenance' | 'financial' | 'legal' | 'insurance' | 'inspection' | 'other';
  tags: string[];
  uploadedBy: string;
  uploadedAt: string;
  updatedAt: string;
  version: number;
  versions: DocumentVersion[];
  permissions: DocumentPermission[];
  isPublic: boolean;
  expiresAt?: string;
  ocrText?: string;
  metadata?: {
    author?: string;
    title?: string;
    subject?: string;
    keywords?: string[];
    createdDate?: string;
    modifiedDate?: string;
    pageCount?: number;
    language?: string;
  };
}

export interface DocumentVersion {
  id: string;
  version: number;
  url: string;
  uploadedBy: string;
  uploadedAt: string;
  comment?: string;
  size: number;
}

export interface DocumentPermission {
  id: string;
  userId: string;
  userType: 'tenant' | 'manager' | 'vendor' | 'admin';
  permission: 'view' | 'edit' | 'delete' | 'share';
  grantedBy: string;
  grantedAt: string;
  expiresAt?: string;
}

export interface DocumentFolder {
  id: string;
  name: string;
  description?: string;
  parentId?: string;
  propertyId?: string;
  unitId?: string;
  isPublic: boolean;
  permissions: DocumentPermission[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  documentCount: number;
  subfolderCount: number;
}

export interface EmailCampaign {
  id: string;
  name: string;
  subject: string;
  content: string;
  htmlContent: string;
  fromName: string;
  fromEmail: string;
  replyTo?: string;
  status: 'draft' | 'scheduled' | 'sending' | 'sent' | 'paused' | 'cancelled';
  type: 'broadcast' | 'drip' | 'autoresponder' | 'transactional';
  scheduledAt?: string;
  sentAt?: string;
  recipients: CampaignRecipient[];
  segmentIds: string[];
  templateId?: string;
  settings: CampaignSettings;
  analytics: CampaignAnalytics;
  abTest?: ABTestConfiguration;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignRecipient {
  id: string;
  email: string;
  name: string;
  type: 'tenant' | 'manager' | 'vendor' | 'prospect';
  propertyId?: string;
  unitId?: string;
  personalizations?: Record<string, string>;
  status: 'pending' | 'sent' | 'delivered' | 'opened' | 'clicked' | 'bounced' | 'unsubscribed';
  sentAt?: string;
  deliveredAt?: string;
  openedAt?: string;
  clickedAt?: string;
}

export interface CampaignSettings {
  trackOpens: boolean;
  trackClicks: boolean;
  enableUnsubscribe: boolean;
  enableWebVersion: boolean;
  sendTestEmail: boolean;
  testEmails: string[];
  timezone: string;
  deliveryOptions: {
    batchSize?: number;
    deliverySpeed?: 'slow' | 'medium' | 'fast';
    respectTimezone?: boolean;
  };
}

export interface CampaignAnalytics {
  totalRecipients: number;
  sent: number;
  delivered: number;
  bounced: number;
  opened: number;
  clicked: number;
  unsubscribed: number;
  complained: number;
  openRate: number;
  clickRate: number;
  bounceRate: number;
  unsubscribeRate: number;
  topLinks: {
    url: string;
    clicks: number;
  }[];
  opensByDevice: {
    desktop: number;
    mobile: number;
    tablet: number;
  };
  opensByLocation: {
    country: string;
    city: string;
    count: number;
  }[];
}

export interface ABTestConfiguration {
  id: string;
  name: string;
  variants: ABTestVariant[];
  splitPercentage: number[];
  testDuration: number;
  testMetric: 'open_rate' | 'click_rate' | 'conversion_rate';
  status: 'active' | 'completed' | 'paused';
  startedAt?: string;
  completedAt?: string;
  winner?: string;
  results?: ABTestResults;
}

export interface ABTestVariant {
  id: string;
  name: string;
  subject?: string;
  content?: string;
  fromName?: string;
  sendTime?: string;
}

export interface ABTestResults {
  variants: {
    variantId: string;
    recipients: number;
    opens: number;
    clicks: number;
    conversions: number;
    openRate: number;
    clickRate: number;
    conversionRate: number;
    statisticalSignificance: number;
  }[];
  winner: {
    variantId: string;
    reason: string;
    confidence: number;
  };
}

export interface Segment {
  id: string;
  name: string;
  description?: string;
  criteria: SegmentCriteria;
  recipientCount: number;
  isActive: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  lastCalculated: string;
}

export interface SegmentCriteria {
  conditions: SegmentCondition[];
  logic: 'AND' | 'OR';
}

export interface SegmentCondition {
  field: string;
  operator: 'equals' | 'not_equals' | 'contains' | 'not_contains' | 'greater_than' | 'less_than' | 'in' | 'not_in';
  value: string | number | string[];
  type: 'property' | 'lease' | 'payment' | 'maintenance' | 'profile';
}

// WebSocket message types for real-time communication
export interface WebSocketMessage {
  type: 'message' | 'typing' | 'read_receipt' | 'presence' | 'notification';
  data: any;
  timestamp: string;
}

export interface TypingIndicator {
  conversationId: string;
  userId: string;
  userName: string;
  isTyping: boolean;
}

export interface ReadReceipt {
  messageId: string;
  conversationId: string;
  userId: string;
  readAt: string;
}

export interface PresenceStatus {
  userId: string;
  status: 'online' | 'away' | 'busy' | 'offline';
  lastSeen: string;
}

// Communication preferences
export interface CommunicationPreferences {
  id: string;
  userId: string;
  preferredLanguage: string;
  timezone: string;
  quietHours: {
    enabled: boolean;
    startTime: string;
    endTime: string;
    timezone: string;
  };
  autoReply: {
    enabled: boolean;
    message: string;
    activePeriods: {
      startDate: string;
      endDate: string;
      message: string;
    }[];
  };
  signature: {
    enabled: boolean;
    content: string;
  };
}

// File upload types
export interface FileUploadProgress {
  fileId: string;
  filename: string;
  progress: number;
  status: 'pending' | 'uploading' | 'processing' | 'completed' | 'error';
  error?: string;
}

export interface FileUploadResponse {
  id: string;
  url: string;
  filename: string;
  mimeType: string;
  size: number;
  thumbnailUrl?: string;
}