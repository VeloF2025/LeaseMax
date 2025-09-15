// Test data factories for creating mock data

export const createMockUser = (overrides = {}) => ({
  id: 1,
  username: 'testuser',
  email: 'test@example.com',
  first_name: 'Test',
  last_name: 'User',
  role: 'property_manager',
  is_active: true,
  date_joined: '2024-01-01T00:00:00Z',
  permissions: [
    'view_properties',
    'add_properties',
    'change_properties',
    'view_leases',
    'add_leases',
  ],
  ...overrides,
});

export const createMockProperty = (overrides = {}) => ({
  id: 1,
  name: 'Test Property',
  address: '123 Test St',
  city: 'Test City',
  state: 'TS',
  zip_code: '12345',
  property_type: 'apartment_complex',
  units_count: 10,
  total_area: 10000,
  year_built: 2000,
  amenities: ['pool', 'gym'],
  description: 'A test property',
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
  is_active: true,
  owner: 1,
  property_manager: 1,
  ...overrides,
});

export const createMockUnit = (overrides = {}) => ({
  id: 1,
  property: 1,
  unit_number: '101',
  unit_type: '1_bedroom',
  square_footage: 800,
  bedrooms: 1,
  bathrooms: 1,
  rent_amount: 1500.00,
  deposit_amount: 1500.00,
  is_available: true,
  amenities: ['balcony'],
  description: 'A test unit',
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
  ...overrides,
});

export const createMockLease = (overrides = {}) => ({
  id: 1,
  unit: 1,
  tenant: 1,
  start_date: '2024-01-01',
  end_date: '2024-12-31',
  rent_amount: 1500.00,
  deposit_amount: 1500.00,
  status: 'active',
  lease_terms: 'Standard lease terms',
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
  ...overrides,
});

export const createMockMaintenanceRequest = (overrides = {}) => ({
  id: 1,
  unit: 1,
  tenant: 1,
  title: 'Test maintenance request',
  description: 'Something needs fixing',
  priority: 'medium',
  status: 'open',
  category: 'general',
  estimated_cost: 150.00,
  photos: [],
  tenant_available: true,
  emergency: false,
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
  ...overrides,
});

export const createMockApiResponse = <T>(data: T, meta = {}) => ({
  count: Array.isArray(data) ? data.length : 1,
  next: null,
  previous: null,
  results: Array.isArray(data) ? data : [data],
  ...meta,
});

export const createMockFormData = () => new FormData();

// Helper to create mock file for file upload tests
export const createMockFile = (name = 'test.pdf', type = 'application/pdf') => {
  return new File(['test content'], name, { type });
};

// Helper to create mock error response
export const createMockError = (message = 'Test error', status = 400) => ({
  message,
  status,
  errors: { detail: [message] },
});

// Sprint 3 Additional Factories

export const createMockTransaction = (overrides = {}) => ({
  id: 1,
  type: 'income',
  category: 'rent',
  amount: 2200.00,
  description: 'Monthly rent payment',
  date: '2024-01-01',
  property: 1,
  unit: 1,
  tenant: 1,
  status: 'completed',
  payment_method: 'bank_transfer',
  reference_number: 'REF001',
  created_at: '2024-01-01T00:00:00Z',
  ...overrides,
});

export const createMockInvoice = (overrides = {}) => ({
  id: 1,
  invoice_number: 'INV-2024-001',
  tenant: 1,
  unit: 1,
  amount: 2200.00,
  due_date: '2024-02-01',
  status: 'pending',
  line_items: [
    { description: 'Monthly Rent', amount: 2000.00 },
    { description: 'Parking Fee', amount: 200.00 },
  ],
  payment_date: null,
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
  ...overrides,
});

export const createMockPayment = (overrides = {}) => ({
  id: 1,
  invoice: 1,
  tenant: 1,
  amount: 2200.00,
  payment_date: '2024-01-28',
  payment_method: 'bank_transfer',
  reference_number: 'PAY001',
  status: 'completed',
  fees: 5.00,
  net_amount: 2195.00,
  created_at: '2024-01-28T00:00:00Z',
  ...overrides,
});

export const createMockBudget = (overrides = {}) => ({
  id: 1,
  property: 1,
  year: 2024,
  categories: {
    maintenance: { budgeted: 12000, actual: 8500, remaining: 3500 },
    utilities: { budgeted: 8000, actual: 5200, remaining: 2800 },
    insurance: { budgeted: 3000, actual: 3000, remaining: 0 },
    marketing: { budgeted: 2000, actual: 1200, remaining: 800 },
  },
  total_budget: 25000,
  total_actual: 17900,
  total_remaining: 7100,
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-15T00:00:00Z',
  ...overrides,
});

export const createMockWorkOrder = (overrides = {}) => ({
  id: 1,
  maintenance_request: 1,
  vendor: 1,
  title: 'Fix leaky faucet',
  description: 'Replace faulty faucet components',
  status: 'pending',
  priority: 'medium',
  estimated_cost: 150.00,
  actual_cost: null,
  scheduled_date: '2024-01-10',
  completed_date: null,
  work_notes: '',
  materials_used: [],
  labor_hours: 0,
  created_at: '2024-01-08T00:00:00Z',
  updated_at: '2024-01-08T00:00:00Z',
  ...overrides,
});

export const createMockVendor = (overrides = {}) => ({
  id: 1,
  name: 'ABC Plumbing Services',
  email: 'contact@abcplumbing.com',
  phone: '555-0123',
  services: ['plumbing'],
  rating: 4.5,
  insurance_expires: '2024-12-31',
  license_number: 'PL12345',
  emergency_contact: true,
  hourly_rate: 85.00,
  ...overrides,
});

export const createMockMessage = (overrides = {}) => ({
  id: 1,
  subject: 'Test message',
  content: 'This is a test message content.',
  sender: 1,
  recipient: 2,
  recipient_type: 'tenant',
  channel: 'email',
  status: 'sent',
  priority: 'normal',
  scheduled_at: null,
  sent_at: '2024-01-01T10:00:00Z',
  read_at: null,
  created_at: '2024-01-01T09:00:00Z',
  attachments: [],
  thread_id: null,
  ...overrides,
});

export const createMockNotification = (overrides = {}) => ({
  id: 1,
  title: 'Test notification',
  message: 'This is a test notification message.',
  type: 'info',
  priority: 'normal',
  status: 'unread',
  recipient: 1,
  action_url: '/dashboard',
  data: {},
  created_at: '2024-01-01T09:00:00Z',
  read_at: null,
  ...overrides,
});

export const createMockTemplate = (overrides = {}) => ({
  id: 1,
  name: 'Test Template',
  category: 'general',
  subject: 'Test Subject',
  content: 'Dear {{name}}, this is a test template.',
  variables: ['name'],
  channel: 'email',
  is_active: true,
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
  ...overrides,
});

export const createMockAnnouncement = (overrides = {}) => ({
  id: 1,
  title: 'Test Announcement',
  content: 'This is a test announcement content.',
  priority: 'normal',
  status: 'published',
  target_audience: 'all_tenants',
  property: 1,
  publish_date: '2024-01-01',
  expire_date: null,
  author: 1,
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
  ...overrides,
});

export const createMockLeaseApplication = (overrides = {}) => ({
  id: 1,
  applicant_name: 'John Doe',
  applicant_email: 'john@example.com',
  unit: 1,
  status: 'pending',
  application_data: {
    employment: 'Software Engineer',
    income: 75000,
    references: ['Jane Smith - 555-1234'],
  },
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
  ...overrides,
});

export const createMockLeaseTemplate = (overrides = {}) => ({
  id: 1,
  name: 'Standard Residential Lease',
  template_type: 'residential',
  content: 'This is a standard lease template content...',
  clauses: ['pet_policy', 'parking', 'utilities'],
  is_default: true,
  created_at: '2024-01-01T00:00:00Z',
  ...overrides,
});

// Helper functions for complex scenarios
export const createMockLeaseWithRenewal = (overrides = {}) => ({
  ...createMockLease({
    status: 'active',
    end_date: '2024-12-31',
    auto_renewal: true,
    ...overrides,
  }),
});

export const createMockEmergencyMaintenanceRequest = (overrides = {}) => ({
  ...createMockMaintenanceRequest({
    priority: 'high',
    emergency: true,
    status: 'open',
    ...overrides,
  }),
});

export const createMockOverdueInvoice = (overrides = {}) => ({
  ...createMockInvoice({
    status: 'overdue',
    due_date: '2023-12-01', // Past due date
    ...overrides,
  }),
});

// Mock WebSocket event for real-time testing
export const createMockWebSocketEvent = (type = 'notification', data = {}) => ({
  type,
  timestamp: new Date().toISOString(),
  data,
});