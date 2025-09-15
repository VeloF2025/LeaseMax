import { http, HttpResponse } from 'msw';

const baseUrl = 'http://127.0.0.1:8000/api';

const mockMessages = [
  {
    id: 1,
    subject: 'Welcome to your new home!',
    content: 'Welcome to Unit 101. We hope you enjoy your stay.',
    sender: 1,
    recipient: 2,
    recipient_type: 'tenant',
    channel: 'email',
    status: 'sent',
    priority: 'normal',
    scheduled_at: null,
    sent_at: '2024-01-01T10:00:00Z',
    read_at: '2024-01-01T11:30:00Z',
    created_at: '2024-01-01T09:00:00Z',
    attachments: [],
    thread_id: null,
  },
  {
    id: 2,
    subject: 'Maintenance Request Update',
    content: 'Your maintenance request has been assigned to our vendor.',
    sender: 1,
    recipient: 2,
    recipient_type: 'tenant',
    channel: 'sms',
    status: 'sent',
    priority: 'high',
    scheduled_at: null,
    sent_at: '2024-01-05T14:00:00Z',
    read_at: null,
    created_at: '2024-01-05T13:45:00Z',
    attachments: [],
    thread_id: 1,
  },
];

const mockNotifications = [
  {
    id: 1,
    title: 'New Lease Application',
    message: 'A new lease application has been submitted for Unit 102',
    type: 'lease_application',
    priority: 'normal',
    status: 'unread',
    recipient: 1,
    action_url: '/leases/applications/1',
    data: { application_id: 1, unit_id: 2 },
    created_at: '2024-01-15T09:00:00Z',
    read_at: null,
  },
  {
    id: 2,
    title: 'Maintenance Request',
    message: 'Emergency maintenance request submitted for Unit 101',
    type: 'maintenance_request',
    priority: 'high',
    status: 'unread',
    recipient: 1,
    action_url: '/maintenance/requests/1',
    data: { request_id: 1, unit_id: 1, emergency: true },
    created_at: '2024-01-15T15:30:00Z',
    read_at: null,
  },
];

const mockTemplates = [
  {
    id: 1,
    name: 'Welcome Message',
    category: 'tenant_onboarding',
    subject: 'Welcome to {{property_name}}!',
    content: 'Dear {{tenant_name}},\n\nWelcome to your new home at {{property_name}}. Your move-in date is {{move_in_date}}.\n\nBest regards,\n{{manager_name}}',
    variables: ['property_name', 'tenant_name', 'move_in_date', 'manager_name'],
    channel: 'email',
    is_active: true,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
  },
  {
    id: 2,
    name: 'Rent Reminder',
    category: 'payment_reminder',
    subject: 'Rent Due Reminder - {{unit_number}}',
    content: 'Hi {{tenant_name}},\n\nThis is a reminder that rent for {{unit_number}} is due on {{due_date}}.\n\nAmount: ${{rent_amount}}\n\nThank you!',
    variables: ['tenant_name', 'unit_number', 'due_date', 'rent_amount'],
    channel: 'email',
    is_active: true,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
  },
];

const mockAnnouncements = [
  {
    id: 1,
    title: 'Pool Maintenance Scheduled',
    content: 'The pool will be closed for maintenance on January 20th from 9 AM to 3 PM.',
    priority: 'normal',
    status: 'published',
    target_audience: 'all_tenants',
    property: 1,
    publish_date: '2024-01-15',
    expire_date: '2024-01-21',
    author: 1,
    created_at: '2024-01-15T08:00:00Z',
    updated_at: '2024-01-15T08:00:00Z',
  },
  {
    id: 2,
    title: 'New Parking Regulations',
    content: 'Please note the new parking regulations effective February 1st. Visitor parking is now limited to 2 hours.',
    priority: 'high',
    status: 'draft',
    target_audience: 'all_tenants',
    property: 1,
    publish_date: '2024-01-25',
    expire_date: null,
    author: 1,
    created_at: '2024-01-18T10:00:00Z',
    updated_at: '2024-01-18T10:00:00Z',
  },
];

const mockCommunicationHistory = [
  {
    id: 1,
    type: 'email',
    subject: 'Welcome to your new home!',
    recipient_email: 'john@example.com',
    recipient_name: 'John Smith',
    status: 'delivered',
    sent_at: '2024-01-01T10:00:00Z',
    delivered_at: '2024-01-01T10:05:00Z',
    opened_at: '2024-01-01T11:30:00Z',
    clicked_at: null,
    bounced_at: null,
    error_message: null,
  },
  {
    id: 2,
    type: 'sms',
    subject: null,
    recipient_phone: '+1234567890',
    recipient_name: 'John Smith',
    status: 'delivered',
    sent_at: '2024-01-05T14:00:00Z',
    delivered_at: '2024-01-05T14:01:00Z',
    opened_at: null,
    clicked_at: null,
    bounced_at: null,
    error_message: null,
  },
];

const mockCommunicationSettings = {
  id: 1,
  user: 1,
  email_notifications: true,
  sms_notifications: true,
  push_notifications: true,
  marketing_emails: false,
  newsletter: true,
  maintenance_updates: true,
  lease_reminders: true,
  payment_reminders: true,
  emergency_alerts: true,
  quiet_hours_start: '22:00',
  quiet_hours_end: '08:00',
  preferred_language: 'en',
  time_zone: 'America/New_York',
  updated_at: '2024-01-01T00:00:00Z',
};

export const communicationHandlers = [
  // Messages
  http.get(`${baseUrl}/communications/messages/`, ({ request }) => {
    const url = new URL(request.url);
    const channel = url.searchParams.get('channel');
    const status = url.searchParams.get('status');
    const recipient = url.searchParams.get('recipient');
    
    let filtered = mockMessages;
    if (channel) {
      filtered = filtered.filter(msg => msg.channel === channel);
    }
    if (status) {
      filtered = filtered.filter(msg => msg.status === status);
    }
    if (recipient) {
      filtered = filtered.filter(msg => msg.recipient === Number(recipient));
    }

    return HttpResponse.json({
      count: filtered.length,
      results: filtered,
    });
  }),

  http.get(`${baseUrl}/communications/messages/:id/`, ({ params }) => {
    const message = mockMessages.find(msg => msg.id === Number(params.id));
    if (!message) {
      return HttpResponse.json({ error: 'Message not found' }, { status: 404 });
    }
    return HttpResponse.json(message);
  }),

  http.post(`${baseUrl}/communications/messages/`, async ({ request }) => {
    const data = await request.json() as any;
    const newMessage = {
      id: mockMessages.length + 1,
      status: data.scheduled_at ? 'scheduled' : 'sent',
      priority: 'normal',
      sent_at: data.scheduled_at ? null : new Date().toISOString(),
      read_at: null,
      created_at: new Date().toISOString(),
      attachments: [],
      thread_id: null,
      ...data,
    };
    mockMessages.push(newMessage);
    return HttpResponse.json(newMessage, { status: 201 });
  }),

  http.put(`${baseUrl}/communications/messages/:id/`, async ({ params, request }) => {
    const messageIndex = mockMessages.findIndex(msg => msg.id === Number(params.id));
    if (messageIndex === -1) {
      return HttpResponse.json({ error: 'Message not found' }, { status: 404 });
    }
    
    const data = await request.json() as any;
    mockMessages[messageIndex] = {
      ...mockMessages[messageIndex],
      ...data,
    };
    
    return HttpResponse.json(mockMessages[messageIndex]);
  }),

  // Notifications
  http.get(`${baseUrl}/communications/notifications/`, ({ request }) => {
    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    const type = url.searchParams.get('type');
    const recipient = url.searchParams.get('recipient');
    
    let filtered = mockNotifications;
    if (status) {
      filtered = filtered.filter(notif => notif.status === status);
    }
    if (type) {
      filtered = filtered.filter(notif => notif.type === type);
    }
    if (recipient) {
      filtered = filtered.filter(notif => notif.recipient === Number(recipient));
    }

    return HttpResponse.json({
      count: filtered.length,
      results: filtered,
    });
  }),

  http.get(`${baseUrl}/communications/notifications/:id/`, ({ params }) => {
    const notification = mockNotifications.find(notif => notif.id === Number(params.id));
    if (!notification) {
      return HttpResponse.json({ error: 'Notification not found' }, { status: 404 });
    }
    return HttpResponse.json(notification);
  }),

  http.post(`${baseUrl}/communications/notifications/`, async ({ request }) => {
    const data = await request.json() as any;
    const newNotification = {
      id: mockNotifications.length + 1,
      priority: 'normal',
      status: 'unread',
      created_at: new Date().toISOString(),
      read_at: null,
      ...data,
    };
    mockNotifications.push(newNotification);
    return HttpResponse.json(newNotification, { status: 201 });
  }),

  http.patch(`${baseUrl}/communications/notifications/:id/`, async ({ params, request }) => {
    const notificationIndex = mockNotifications.findIndex(notif => notif.id === Number(params.id));
    if (notificationIndex === -1) {
      return HttpResponse.json({ error: 'Notification not found' }, { status: 404 });
    }
    
    const data = await request.json() as any;
    if (data.status === 'read') {
      mockNotifications[notificationIndex].read_at = new Date().toISOString();
    }
    
    mockNotifications[notificationIndex] = {
      ...mockNotifications[notificationIndex],
      ...data,
    };
    
    return HttpResponse.json(mockNotifications[notificationIndex]);
  }),

  // Templates
  http.get(`${baseUrl}/communications/templates/`, ({ request }) => {
    const url = new URL(request.url);
    const category = url.searchParams.get('category');
    const channel = url.searchParams.get('channel');
    const active = url.searchParams.get('is_active');
    
    let filtered = mockTemplates;
    if (category) {
      filtered = filtered.filter(template => template.category === category);
    }
    if (channel) {
      filtered = filtered.filter(template => template.channel === channel);
    }
    if (active !== null) {
      filtered = filtered.filter(template => template.is_active === (active === 'true'));
    }

    return HttpResponse.json({
      count: filtered.length,
      results: filtered,
    });
  }),

  http.get(`${baseUrl}/communications/templates/:id/`, ({ params }) => {
    const template = mockTemplates.find(tmpl => tmpl.id === Number(params.id));
    if (!template) {
      return HttpResponse.json({ error: 'Template not found' }, { status: 404 });
    }
    return HttpResponse.json(template);
  }),

  http.post(`${baseUrl}/communications/templates/`, async ({ request }) => {
    const data = await request.json() as any;
    const newTemplate = {
      id: mockTemplates.length + 1,
      variables: [],
      channel: 'email',
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      ...data,
    };
    mockTemplates.push(newTemplate);
    return HttpResponse.json(newTemplate, { status: 201 });
  }),

  http.put(`${baseUrl}/communications/templates/:id/`, async ({ params, request }) => {
    const templateIndex = mockTemplates.findIndex(tmpl => tmpl.id === Number(params.id));
    if (templateIndex === -1) {
      return HttpResponse.json({ error: 'Template not found' }, { status: 404 });
    }
    
    const data = await request.json() as any;
    mockTemplates[templateIndex] = {
      ...mockTemplates[templateIndex],
      ...data,
      updated_at: new Date().toISOString(),
    };
    
    return HttpResponse.json(mockTemplates[templateIndex]);
  }),

  http.delete(`${baseUrl}/communications/templates/:id/`, ({ params }) => {
    const templateIndex = mockTemplates.findIndex(tmpl => tmpl.id === Number(params.id));
    if (templateIndex === -1) {
      return HttpResponse.json({ error: 'Template not found' }, { status: 404 });
    }
    
    mockTemplates.splice(templateIndex, 1);
    return HttpResponse.json({ message: 'Template deleted successfully' });
  }),

  // Announcements
  http.get(`${baseUrl}/communications/announcements/`, ({ request }) => {
    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    const property = url.searchParams.get('property');
    const audience = url.searchParams.get('target_audience');
    
    let filtered = mockAnnouncements;
    if (status) {
      filtered = filtered.filter(ann => ann.status === status);
    }
    if (property) {
      filtered = filtered.filter(ann => ann.property === Number(property));
    }
    if (audience) {
      filtered = filtered.filter(ann => ann.target_audience === audience);
    }

    return HttpResponse.json({
      count: filtered.length,
      results: filtered,
    });
  }),

  http.get(`${baseUrl}/communications/announcements/:id/`, ({ params }) => {
    const announcement = mockAnnouncements.find(ann => ann.id === Number(params.id));
    if (!announcement) {
      return HttpResponse.json({ error: 'Announcement not found' }, { status: 404 });
    }
    return HttpResponse.json(announcement);
  }),

  http.post(`${baseUrl}/communications/announcements/`, async ({ request }) => {
    const data = await request.json() as any;
    const newAnnouncement = {
      id: mockAnnouncements.length + 1,
      priority: 'normal',
      status: 'draft',
      target_audience: 'all_tenants',
      expire_date: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      ...data,
    };
    mockAnnouncements.push(newAnnouncement);
    return HttpResponse.json(newAnnouncement, { status: 201 });
  }),

  http.put(`${baseUrl}/communications/announcements/:id/`, async ({ params, request }) => {
    const announcementIndex = mockAnnouncements.findIndex(ann => ann.id === Number(params.id));
    if (announcementIndex === -1) {
      return HttpResponse.json({ error: 'Announcement not found' }, { status: 404 });
    }
    
    const data = await request.json() as any;
    mockAnnouncements[announcementIndex] = {
      ...mockAnnouncements[announcementIndex],
      ...data,
      updated_at: new Date().toISOString(),
    };
    
    return HttpResponse.json(mockAnnouncements[announcementIndex]);
  }),

  http.delete(`${baseUrl}/communications/announcements/:id/`, ({ params }) => {
    const announcementIndex = mockAnnouncements.findIndex(ann => ann.id === Number(params.id));
    if (announcementIndex === -1) {
      return HttpResponse.json({ error: 'Announcement not found' }, { status: 404 });
    }
    
    mockAnnouncements.splice(announcementIndex, 1);
    return HttpResponse.json({ message: 'Announcement deleted successfully' });
  }),

  // Communication History
  http.get(`${baseUrl}/communications/history/`, ({ request }) => {
    const url = new URL(request.url);
    const type = url.searchParams.get('type');
    const status = url.searchParams.get('status');
    const dateFrom = url.searchParams.get('date_from');
    const dateTo = url.searchParams.get('date_to');
    
    let filtered = mockCommunicationHistory;
    if (type) {
      filtered = filtered.filter(comm => comm.type === type);
    }
    if (status) {
      filtered = filtered.filter(comm => comm.status === status);
    }
    if (dateFrom) {
      filtered = filtered.filter(comm => new Date(comm.sent_at) >= new Date(dateFrom));
    }
    if (dateTo) {
      filtered = filtered.filter(comm => new Date(comm.sent_at) <= new Date(dateTo));
    }

    return HttpResponse.json({
      count: filtered.length,
      results: filtered,
    });
  }),

  // Communication Settings
  http.get(`${baseUrl}/communications/settings/`, () => {
    return HttpResponse.json(mockCommunicationSettings);
  }),

  http.put(`${baseUrl}/communications/settings/`, async ({ request }) => {
    const data = await request.json() as any;
    Object.assign(mockCommunicationSettings, {
      ...data,
      updated_at: new Date().toISOString(),
    });
    
    return HttpResponse.json(mockCommunicationSettings);
  }),

  // Bulk Operations
  http.post(`${baseUrl}/communications/messages/bulk/`, async ({ request }) => {
    const data = await request.json() as any;
    const { recipients, template_id, variables } = data;
    
    const results = recipients.map((recipient: any, index: number) => ({
      id: mockMessages.length + index + 1,
      recipient: recipient.id,
      status: 'sent',
      sent_at: new Date().toISOString(),
    }));
    
    return HttpResponse.json({
      message: `Messages sent to ${recipients.length} recipients`,
      results,
    }, { status: 201 });
  }),

  // Message Actions
  http.post(`${baseUrl}/communications/messages/:id/read/`, ({ params }) => {
    const messageIndex = mockMessages.findIndex(msg => msg.id === Number(params.id));
    if (messageIndex === -1) {
      return HttpResponse.json({ error: 'Message not found' }, { status: 404 });
    }
    
    mockMessages[messageIndex].read_at = new Date().toISOString();
    
    return HttpResponse.json({
      message: 'Message marked as read',
      read_at: mockMessages[messageIndex].read_at,
    });
  }),

  http.post(`${baseUrl}/communications/messages/:id/archive/`, ({ params }) => {
    const messageIndex = mockMessages.findIndex(msg => msg.id === Number(params.id));
    if (messageIndex === -1) {
      return HttpResponse.json({ error: 'Message not found' }, { status: 404 });
    }
    
    mockMessages[messageIndex].status = 'archived';
    
    return HttpResponse.json({
      message: 'Message archived',
      status: mockMessages[messageIndex].status,
    });
  }),

  // Analytics
  http.get(`${baseUrl}/communications/analytics/`, ({ request }) => {
    const url = new URL(request.url);
    const period = url.searchParams.get('period') || 'month';
    
    const totalMessages = mockMessages.length;
    const emailMessages = mockMessages.filter(msg => msg.channel === 'email').length;
    const smsMessages = mockMessages.filter(msg => msg.channel === 'sms').length;
    const sentMessages = mockMessages.filter(msg => msg.status === 'sent').length;
    const readMessages = mockMessages.filter(msg => msg.read_at).length;
    
    return HttpResponse.json({
      period,
      total_messages: totalMessages,
      messages_by_channel: {
        email: emailMessages,
        sms: smsMessages,
        push: 0,
      },
      delivery_stats: {
        sent: sentMessages,
        delivered: sentMessages,
        failed: 0,
        pending: 0,
      },
      engagement_stats: {
        total_sent: sentMessages,
        total_read: readMessages,
        read_rate: sentMessages > 0 ? (readMessages / sentMessages) * 100 : 0,
      },
      notification_stats: {
        total: mockNotifications.length,
        unread: mockNotifications.filter(n => n.status === 'unread').length,
        read: mockNotifications.filter(n => n.status === 'read').length,
      },
    });
  }),

  // WebSocket simulation for real-time notifications
  http.get(`${baseUrl}/communications/notifications/realtime/`, () => {
    return HttpResponse.json({
      endpoint: 'ws://127.0.0.1:8000/ws/notifications/',
      token: 'mock_websocket_token',
    });
  }),
];