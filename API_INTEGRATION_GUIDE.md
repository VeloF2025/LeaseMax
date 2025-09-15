# 🔗 LeaseMax API Integration Guide

**Version**: 1.0.0  
**Date**: September 11, 2024  
**Sprint**: Phase 5 Sprint 3 - Core Business Modules  

---

## 📋 Overview

This comprehensive guide covers all API integrations implemented in LeaseMax Phase 5 Sprint 3, including REST APIs, WebSocket connections, authentication patterns, and real-time features. The guide provides detailed information for developers integrating with LeaseMax's backend services.

### **Integration Architecture**
- **REST APIs**: Standard HTTP endpoints for CRUD operations
- **WebSocket Integration**: Real-time communication and live updates
- **Authentication**: JWT token-based authentication with refresh tokens
- **Data Models**: Comprehensive type definitions and relationships
- **Error Handling**: Standardized error responses and handling patterns

---

## 🔐 Authentication & Authorization

### **JWT Token Management**

LeaseMax uses JSON Web Tokens (JWT) for authentication with automatic refresh token handling.

#### **Authentication Flow**
```typescript
// Login and token management
import { authApi } from '@/services/api/authApi';

// User login
const loginResponse = await authApi.login({
  username: 'user@example.com',
  password: 'securePassword123'
});

// Response structure
interface LoginResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  user: {
    id: number;
    email: string;
    first_name: string;
    last_name: string;
    role: string;
    tenant_id: number;
    permissions: string[];
  };
}
```

#### **Token Refresh**
```typescript
// Automatic token refresh
const refreshResponse = await authApi.refreshToken(refreshToken);

// Manual token validation
const isValid = await authApi.validateToken(accessToken);
```

#### **Authorization Headers**
All API requests require authentication:
```typescript
headers: {
  'Authorization': `Bearer ${accessToken}`,
  'Content-Type': 'application/json'
}
```

### **Role-Based Access Control (RBAC)**

#### **Available Roles**
- **Super Admin**: Full system access across all tenants
- **Tenant Admin**: Full access within tenant boundary
- **Property Manager**: Property management and tenant relations
- **Leasing Agent**: Lease management and applications
- **Maintenance Coordinator**: Maintenance and vendor management
- **Financial Manager**: Financial operations and reporting
- **Tenant**: Limited tenant portal access

#### **Permission Structure**
```typescript
interface UserPermissions {
  properties: {
    view: boolean;
    create: boolean;
    update: boolean;
    delete: boolean;
  };
  leases: {
    view: boolean;
    create: boolean;
    update: boolean;
    delete: boolean;
    approve: boolean;
  };
  financial: {
    view: boolean;
    process_payments: boolean;
    generate_reports: boolean;
    approve_expenses: boolean;
  };
  maintenance: {
    view: boolean;
    create_requests: boolean;
    assign_vendors: boolean;
    approve_costs: boolean;
  };
  communications: {
    send_messages: boolean;
    broadcast_announcements: boolean;
    manage_templates: boolean;
  };
}
```

---

## 🏠 Lease Management API

### **Lease Operations**

#### **Get Leases**
```typescript
// GET /api/v1/leases/
const leases = await leaseApi.getLeases({
  page: 1,
  pageSize: 20,
  includeUnit: true,
  includeProperty: true,
  includeTenant: true,
  filters: {
    status: ['ACTIVE', 'PENDING'],
    propertyId: [1, 2, 3],
    rentMin: 1000,
    rentMax: 2500,
    startDateFrom: '2024-01-01',
    endDateFrom: '2024-12-31'
  },
  sort: {
    field: 'start_date',
    direction: 'desc'
  }
});

// Response structure
interface PaginatedLeases {
  count: number;
  next: string | null;
  previous: string | null;
  results: Lease[];
}
```

#### **Create Lease**
```typescript
// POST /api/v1/leases/
const newLease = await leaseApi.createLease({
  property_id: 123,
  unit_id: 456,
  tenant_id: 789,
  start_date: '2024-10-01',
  end_date: '2025-09-30',
  rent_amount: 1500.00,
  security_deposit: 1500.00,
  lease_terms: {
    pet_policy: 'allowed',
    parking_included: true,
    utilities_included: ['water', 'sewer']
  },
  documents: [
    {
      type: 'lease_agreement',
      file_url: 'https://docs.example.com/lease-123.pdf',
      requires_signature: true
    }
  ]
});
```

#### **Lease Application Management**
```typescript
// POST /api/v1/lease-applications/
const application = await leaseApi.createApplication({
  property_id: 123,
  unit_id: 456,
  applicant: {
    first_name: 'John',
    last_name: 'Doe',
    email: 'john.doe@example.com',
    phone: '555-0123'
  },
  employment_info: {
    employer: 'Tech Corp',
    position: 'Software Developer',
    monthly_income: 5000.00,
    employment_length: '2 years'
  },
  rental_history: [
    {
      address: '123 Previous St',
      landlord_name: 'Previous Landlord',
      landlord_phone: '555-0124',
      rent_amount: 1200.00,
      duration: '2 years'
    }
  ],
  references: [
    {
      name: 'Reference Name',
      relationship: 'colleague',
      phone: '555-0125'
    }
  ]
});

// Application status updates
await leaseApi.updateApplicationStatus(applicationId, {
  status: 'APPROVED',
  notes: 'Application approved after background check'
});
```

#### **Lease Renewal Workflow**
```typescript
// GET /api/v1/leases/{id}/renewal-options/
const renewalOptions = await leaseApi.getRenewalOptions(leaseId);

// POST /api/v1/leases/{id}/initiate-renewal/
const renewal = await leaseApi.initiateRenewal(leaseId, {
  new_end_date: '2026-09-30',
  new_rent_amount: 1650.00,
  rent_increase_percentage: 10.0,
  renewal_terms: {
    early_renewal_discount: 50.00,
    lease_break_fee: 500.00
  }
});

// Tenant renewal response
await leaseApi.respondToRenewal(renewalId, {
  response: 'ACCEPTED',
  signature_date: '2024-08-15',
  move_out_notice_period: 60
});
```

---

## 🔧 Maintenance System API

### **Maintenance Request Management**

#### **Create Maintenance Request**
```typescript
// POST /api/v1/maintenance-requests/
const request = await maintenanceApi.createRequest({
  property_id: 123,
  unit_id: 456,
  tenant_id: 789,
  title: 'Kitchen Sink Leak',
  description: 'Water leaking from under kitchen sink, appears to be pipe joint',
  category: 'PLUMBING',
  priority: 'HIGH',
  location: 'Kitchen',
  photos: [
    {
      file: imageFile,
      description: 'Leak location under sink'
    }
  ],
  tenant_available_times: [
    {
      date: '2024-09-15',
      time_slots: ['09:00-12:00', '13:00-17:00']
    }
  ]
});
```

#### **Work Order Management**
```typescript
// Convert request to work order
// POST /api/v1/maintenance-requests/{id}/create-work-order/
const workOrder = await maintenanceApi.createWorkOrder(requestId, {
  assigned_vendor_id: 123,
  estimated_cost: 250.00,
  estimated_completion: '2024-09-16',
  materials_needed: [
    {
      item: 'Pipe joint',
      quantity: 2,
      estimated_cost: 15.00
    }
  ],
  work_description: 'Replace faulty pipe joint and test for leaks'
});

// Update work order status
await maintenanceApi.updateWorkOrderStatus(workOrderId, {
  status: 'IN_PROGRESS',
  progress_notes: 'Vendor has arrived and started work',
  progress_photos: ['photo1.jpg'],
  actual_start_time: '2024-09-16T09:30:00Z'
});
```

#### **Vendor Integration**
```typescript
// GET /api/v1/vendors/
const availableVendors = await maintenanceApi.getAvailableVendors({
  category: 'PLUMBING',
  location: 'New York, NY',
  availability_date: '2024-09-16'
});

// POST /api/v1/work-orders/{id}/assign-vendor/
await maintenanceApi.assignVendor(workOrderId, {
  vendor_id: 123,
  assignment_notes: 'Preferred vendor for plumbing repairs',
  expected_arrival: '2024-09-16T10:00:00Z'
});

// Vendor acceptance/rejection
await maintenanceApi.vendorResponse(workOrderId, {
  response: 'ACCEPTED',
  estimated_arrival: '2024-09-16T10:30:00Z',
  revised_cost_estimate: 275.00
});
```

---

## 💰 Financial Management API

### **Payment Processing**

#### **Process Rent Payment**
```typescript
// POST /api/v1/payments/
const payment = await financialApi.processPayment({
  tenant_id: 123,
  lease_id: 456,
  amount: 1500.00,
  payment_type: 'RENT',
  payment_method: {
    type: 'CARD',
    card_token: 'tok_1234567890',
    save_method: true
  },
  due_date: '2024-09-01',
  late_fee_applied: 0.00,
  memo: 'September 2024 rent payment'
});

// Payment response
interface PaymentResponse {
  id: string;
  status: 'COMPLETED' | 'PENDING' | 'FAILED';
  transaction_id: string;
  processed_at: string;
  fees: {
    processing_fee: number;
    late_fee: number;
    total_fees: number;
  };
  receipt_url: string;
}
```

#### **Invoice Management**
```typescript
// GET /api/v1/invoices/
const invoices = await financialApi.getInvoices({
  tenant_id: 123,
  status: ['PENDING', 'OVERDUE'],
  date_from: '2024-09-01',
  date_to: '2024-09-30'
});

// POST /api/v1/invoices/
const invoice = await financialApi.createInvoice({
  tenant_id: 123,
  lease_id: 456,
  invoice_type: 'RENT',
  amount: 1500.00,
  due_date: '2024-10-01',
  line_items: [
    {
      description: 'October 2024 Rent',
      amount: 1500.00,
      quantity: 1
    }
  ],
  tax_amount: 0.00,
  late_fee_policy: {
    grace_period_days: 5,
    late_fee_amount: 50.00,
    daily_late_fee: 5.00
  }
});
```

#### **Financial Reporting**
```typescript
// GET /api/v1/financial-reports/revenue/
const revenueReport = await financialApi.generateRevenueReport({
  date_range: {
    start_date: '2024-08-01',
    end_date: '2024-08-31'
  },
  property_ids: [1, 2, 3],
  include_breakdown: true,
  group_by: 'property'
});

// GET /api/v1/financial-reports/expenses/
const expenseReport = await financialApi.generateExpenseReport({
  date_range: {
    start_date: '2024-08-01',
    end_date: '2024-08-31'
  },
  categories: ['MAINTENANCE', 'UTILITIES', 'MANAGEMENT'],
  include_subcategories: true
});
```

### **Expense Tracking**
```typescript
// POST /api/v1/expenses/
const expense = await financialApi.recordExpense({
  property_id: 123,
  category: 'MAINTENANCE',
  subcategory: 'PLUMBING',
  amount: 275.00,
  vendor_id: 456,
  description: 'Kitchen sink leak repair',
  receipt_url: 'https://docs.example.com/receipt-789.pdf',
  expense_date: '2024-09-16',
  work_order_id: 789,
  tax_deductible: true,
  approval_required: true
});
```

---

## 📢 Communications Hub API

### **Message Management**

#### **Send Messages**
```typescript
// POST /api/v1/messages/
const message = await communicationsApi.sendMessage({
  recipient_type: 'INDIVIDUAL', // or 'GROUP', 'PROPERTY', 'BROADCAST'
  recipient_ids: [123], // tenant/user IDs
  subject: 'Maintenance Update',
  content: 'Your plumbing repair has been completed.',
  message_type: 'MAINTENANCE_UPDATE',
  priority: 'NORMAL',
  channels: ['IN_APP', 'EMAIL', 'SMS'],
  attachments: [
    {
      file_name: 'completion_photo.jpg',
      file_url: 'https://files.example.com/photo.jpg',
      file_type: 'image/jpeg'
    }
  ],
  scheduled_send_time: null // Send immediately
});
```

#### **Real-time Conversations**
```typescript
// GET /api/v1/conversations/
const conversations = await communicationsApi.getConversations({
  participant_id: 123,
  status: 'ACTIVE',
  include_last_message: true,
  page: 1,
  page_size: 20
});

// GET /api/v1/conversations/{id}/messages/
const messages = await communicationsApi.getConversationMessages(conversationId, {
  page: 1,
  page_size: 50,
  include_read_receipts: true
});

// POST /api/v1/conversations/{id}/messages/
const newMessage = await communicationsApi.sendConversationMessage(conversationId, {
  content: 'Thank you for the update!',
  message_type: 'TEXT',
  attachments: []
});
```

#### **Announcements**
```typescript
// POST /api/v1/announcements/
const announcement = await communicationsApi.createAnnouncement({
  title: 'Pool Maintenance Scheduled',
  content: 'The pool will be closed for maintenance September 20-22.',
  announcement_type: 'MAINTENANCE',
  priority: 'MEDIUM',
  target_audience: {
    type: 'PROPERTY',
    property_ids: [1, 2],
    unit_types: ['APARTMENT'] // Optional filter
  },
  publication_date: '2024-09-15T08:00:00Z',
  expiration_date: '2024-09-23T23:59:59Z',
  requires_acknowledgment: true,
  channels: ['IN_APP', 'EMAIL']
});
```

---

## 🔄 WebSocket Integration

### **Real-time Connection Setup**

#### **WebSocket Service Configuration**
```typescript
import { WebSocketService } from '@/services/websocket.service';

// Initialize WebSocket connection
const wsService = new WebSocketService();

// Connect with authentication token
wsService.connect(accessToken);

// Listen for connection events
wsService.on('connection.open', () => {
  console.log('WebSocket connected');
});

wsService.on('connection.error', (error) => {
  console.error('WebSocket error:', error);
});
```

#### **Real-time Event Handling**

**Message Events**
```typescript
// Listen for new messages
wsService.on('message.new', (message) => {
  // Update message list in UI
  dispatch(addMessage(message));
  // Show notification if message is not from current conversation
  if (message.conversation_id !== currentConversationId) {
    showNotification(`New message from ${message.sender.name}`);
  }
});

// Listen for message updates
wsService.on('message.updated', (message) => {
  dispatch(updateMessage(message));
});

// Listen for typing indicators
wsService.on('typing.start', (indicator) => {
  if (indicator.conversation_id === currentConversationId) {
    setTypingUsers(prev => [...prev, indicator.user]);
  }
});

wsService.on('typing.stop', (indicator) => {
  setTypingUsers(prev => prev.filter(user => user.id !== indicator.user.id));
});
```

**Maintenance Events**
```typescript
// Listen for maintenance request updates
wsService.on('maintenance.request_updated', (request) => {
  dispatch(updateMaintenanceRequest(request));
  
  // Show notification for status changes
  if (request.status === 'COMPLETED') {
    showNotification('Maintenance request completed!');
  }
});

// Listen for work order updates
wsService.on('maintenance.work_order_updated', (workOrder) => {
  dispatch(updateWorkOrder(workOrder));
  
  // Update vendor arrival notifications
  if (workOrder.status === 'VENDOR_ARRIVED') {
    showNotification(`Vendor has arrived for ${workOrder.title}`);
  }
});
```

**Financial Events**
```typescript
// Listen for payment status updates
wsService.on('payment.status_updated', (payment) => {
  dispatch(updatePayment(payment));
  
  if (payment.status === 'COMPLETED') {
    showSuccessNotification('Payment processed successfully!');
  } else if (payment.status === 'FAILED') {
    showErrorNotification('Payment failed. Please try again.');
  }
});

// Listen for invoice updates
wsService.on('invoice.created', (invoice) => {
  dispatch(addInvoice(invoice));
  showNotification(`New invoice: ${invoice.description}`);
});
```

#### **Sending Real-time Events**
```typescript
// Send typing indicator
wsService.send('typing.start', {
  conversation_id: conversationId,
  user_id: currentUserId
});

// Send message read receipt
wsService.send('message.read', {
  message_id: messageId,
  read_at: new Date().toISOString()
});

// Send presence update
wsService.send('presence.update', {
  status: 'ONLINE',
  last_seen: new Date().toISOString()
});
```

---

## 📊 Data Models & Relationships

### **Core Entity Relationships**

```typescript
// Lease Management Entities
interface Lease {
  id: number;
  property_id: number;
  unit_id: number;
  tenant_id: number;
  start_date: string;
  end_date: string;
  status: 'DRAFT' | 'ACTIVE' | 'EXPIRED' | 'TERMINATED';
  rent_amount: number;
  security_deposit: number;
  lease_terms: LeaseTerms;
  documents: LeaseDocument[];
  payments: RentPayment[];
  property: Property; // Populated with includeProperty
  unit: Unit; // Populated with includeUnit  
  tenant: Tenant; // Populated with includeTenant
}

// Maintenance System Entities
interface MaintenanceRequest {
  id: number;
  property_id: number;
  unit_id: number;
  tenant_id: number;
  title: string;
  description: string;
  category: MaintenanceCategory;
  priority: 'LOW' | 'NORMAL' | 'HIGH' | 'EMERGENCY';
  status: 'OPEN' | 'ASSIGNED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  photos: RequestPhoto[];
  work_orders: WorkOrder[];
  created_at: string;
  updated_at: string;
}

// Financial Management Entities
interface Payment {
  id: string;
  tenant_id: number;
  lease_id: number;
  amount: number;
  payment_type: 'RENT' | 'DEPOSIT' | 'FEE' | 'UTILITY';
  payment_method: PaymentMethod;
  status: 'PENDING' | 'COMPLETED' | 'FAILED' | 'REFUNDED';
  processed_at: string;
  transaction_id: string;
  fees: PaymentFees;
}

// Communications Entities
interface Message {
  id: string;
  conversation_id: string;
  sender_id: number;
  content: string;
  message_type: 'TEXT' | 'FILE' | 'IMAGE' | 'SYSTEM';
  attachments: MessageAttachment[];
  sent_at: string;
  read_receipts: ReadReceipt[];
  edited_at?: string;
}
```

---

## 🛡️ Error Handling

### **Standard Error Responses**

```typescript
// API Error Response Format
interface ApiError {
  error: {
    code: string;
    message: string;
    details?: any;
    field_errors?: Record<string, string[]>;
    timestamp: string;
  };
  request_id: string;
}

// Common Error Codes
const ERROR_CODES = {
  // Authentication & Authorization
  UNAUTHORIZED: 'AUTH_001',
  FORBIDDEN: 'AUTH_002',
  TOKEN_EXPIRED: 'AUTH_003',
  INVALID_TOKEN: 'AUTH_004',
  
  // Validation Errors
  VALIDATION_ERROR: 'VAL_001',
  REQUIRED_FIELD: 'VAL_002',
  INVALID_FORMAT: 'VAL_003',
  VALUE_OUT_OF_RANGE: 'VAL_004',
  
  // Business Logic Errors
  LEASE_OVERLAP: 'LEASE_001',
  UNIT_OCCUPIED: 'LEASE_002',
  PAYMENT_FAILED: 'FIN_001',
  INSUFFICIENT_FUNDS: 'FIN_002',
  MAINTENANCE_ASSIGNED: 'MAINT_001',
  
  // System Errors
  INTERNAL_ERROR: 'SYS_001',
  SERVICE_UNAVAILABLE: 'SYS_002',
  RATE_LIMIT_EXCEEDED: 'SYS_003'
};
```

### **Error Handling in Frontend**

```typescript
// Global error handler
const handleApiError = (error: AxiosError<ApiError>) => {
  const apiError = error.response?.data?.error;
  
  switch (apiError?.code) {
    case 'AUTH_001':
    case 'AUTH_003':
      // Redirect to login
      dispatch(logout());
      navigate('/auth/login');
      break;
      
    case 'VAL_001':
      // Show field validation errors
      setFormErrors(apiError.field_errors || {});
      break;
      
    case 'LEASE_001':
      showErrorNotification('This unit already has an active lease for the selected dates.');
      break;
      
    case 'SYS_002':
      showErrorNotification('Service temporarily unavailable. Please try again later.');
      break;
      
    default:
      showErrorNotification(apiError?.message || 'An unexpected error occurred.');
  }
};

// Usage in API calls
try {
  const lease = await leaseApi.createLease(leaseData);
  showSuccessNotification('Lease created successfully!');
} catch (error) {
  handleApiError(error as AxiosError<ApiError>);
}
```

---

## 🔒 Security Considerations

### **API Security Best Practices**

#### **Request Security**
```typescript
// CSRF Protection
headers: {
  'X-CSRFToken': csrfToken,
  'Authorization': `Bearer ${accessToken}`
}

// Request signing for sensitive operations
const signRequest = (payload: any, secretKey: string) => {
  const signature = crypto
    .createHmac('sha256', secretKey)
    .update(JSON.stringify(payload))
    .digest('hex');
  
  return {
    ...payload,
    signature
  };
};
```

#### **Data Sanitization**
```typescript
// Input sanitization
import DOMPurify from 'dompurify';

const sanitizeInput = (input: string): string => {
  return DOMPurify.sanitize(input, {
    ALLOWED_TAGS: [],
    ALLOWED_ATTR: []
  });
};

// Usage in forms
const handleFormSubmit = (data: FormData) => {
  const sanitizedData = {
    ...data,
    description: sanitizeInput(data.description),
    notes: sanitizeInput(data.notes)
  };
  
  submitData(sanitizedData);
};
```

#### **File Upload Security**
```typescript
// File upload validation
const validateFile = (file: File): ValidationResult => {
  const allowedTypes = ['image/jpeg', 'image/png', 'application/pdf'];
  const maxSize = 10 * 1024 * 1024; // 10MB
  
  if (!allowedTypes.includes(file.type)) {
    return { valid: false, error: 'Invalid file type' };
  }
  
  if (file.size > maxSize) {
    return { valid: false, error: 'File too large' };
  }
  
  return { valid: true };
};
```

---

## 📈 Performance Optimization

### **API Response Caching**

```typescript
// React Query configuration for different data types
const queryConfig = {
  // Static data - cache for 1 hour
  properties: {
    staleTime: 1000 * 60 * 60, // 1 hour
    cacheTime: 1000 * 60 * 60 * 24, // 24 hours
  },
  
  // Dynamic data - cache for 5 minutes
  leases: {
    staleTime: 1000 * 60 * 5, // 5 minutes
    cacheTime: 1000 * 60 * 30, // 30 minutes
  },
  
  // Real-time data - minimal caching
  messages: {
    staleTime: 1000 * 30, // 30 seconds
    cacheTime: 1000 * 60 * 5, // 5 minutes
  }
};
```

### **Pagination & Virtual Scrolling**

```typescript
// Infinite scrolling for large datasets
const useInfiniteLeases = (filters?: LeaseFilters) => {
  return useInfiniteQuery({
    queryKey: ['leases', filters],
    queryFn: ({ pageParam = 1 }) => 
      leaseApi.getLeases({ 
        page: pageParam, 
        pageSize: 20, 
        filters 
      }),
    getNextPageParam: (lastPage, pages) => 
      lastPage.next ? pages.length + 1 : undefined,
    staleTime: queryConfig.leases.staleTime
  });
};
```

### **Request Batching**

```typescript
// Batch multiple requests for efficiency
const batchRequests = async (operations: BatchOperation[]) => {
  const batchPayload = {
    operations,
    batch_id: generateUUID()
  };
  
  const response = await apiClient.post('/batch/', batchPayload);
  return response.data;
};

// Usage example
const operations = [
  { method: 'GET', endpoint: '/leases/123' },
  { method: 'GET', endpoint: '/properties/456' },
  { method: 'POST', endpoint: '/messages/', data: messageData }
];

const results = await batchRequests(operations);
```

---

## 🧪 Testing Integration

### **API Testing with MSW**

```typescript
// Mock Service Worker setup for testing
import { rest } from 'msw';
import { setupServer } from 'msw/node';

const server = setupServer(
  // Lease API mocks
  rest.get('/api/v1/leases/', (req, res, ctx) => {
    return res(ctx.json({
      count: 100,
      results: mockLeases
    }));
  }),
  
  rest.post('/api/v1/leases/', (req, res, ctx) => {
    const newLease = { id: 999, ...req.body };
    return res(ctx.status(201), ctx.json(newLease));
  }),
  
  // WebSocket mock
  rest.get('/ws/communications/', (req, res, ctx) => {
    // Mock WebSocket connection
    return res(ctx.status(101));
  })
);

// Test example
describe('Lease API Integration', () => {
  beforeAll(() => server.listen());
  afterEach(() => server.resetHandlers());
  afterAll(() => server.close());
  
  test('creates lease successfully', async () => {
    const leaseData = { /* test data */ };
    const result = await leaseApi.createLease(leaseData);
    expect(result.id).toBe(999);
  });
});
```

---

## 📋 Summary

The LeaseMax API Integration provides:

### **Comprehensive Coverage**
- **4 Core Modules**: Lease, Maintenance, Financial, Communications
- **50+ API Endpoints**: Full CRUD operations for all business entities
- **Real-time Features**: WebSocket integration for live updates
- **Authentication**: Secure JWT-based authentication with RBAC

### **Developer Experience**
- **Type Safety**: Full TypeScript definitions for all APIs
- **Error Handling**: Standardized error responses and handling
- **Testing Support**: Complete MSW mock setup for testing
- **Documentation**: Comprehensive examples and usage patterns

### **Production Ready**
- **Performance Optimized**: Caching, pagination, and batching
- **Security Hardened**: Input validation, CSRF protection, file validation
- **Monitoring**: Error tracking and performance monitoring
- **Scalable**: Designed for high-volume production use

This guide serves as the definitive reference for all LeaseMax API integrations, supporting both frontend development and third-party integrations.

---

*Generated for LeaseMax Phase 5 Sprint 3 - September 11, 2024*  
*API Integration Guide v1.0.0*