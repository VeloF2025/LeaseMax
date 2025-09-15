/**
 * API Endpoints Configuration
 * Centralized endpoint definitions for all API routes
 */

// Base API URL
export const API_BASE_URL = import.meta.env['VITE_API_URL'] || 'http://127.0.0.1:8000/api/v1';

// WebSocket URL
export const WS_BASE_URL = import.meta.env['VITE_WS_URL'] || 'ws://127.0.0.1:8000/ws';

// API Version
export const API_VERSION = 'v1';

// Authentication Endpoints
export const AUTH_ENDPOINTS = {
  LOGIN: '/auth/login/',
  LOGOUT: '/auth/logout/',
  REGISTER: '/auth/register/',
  REFRESH: '/auth/token/refresh/',
  VERIFY: '/auth/token/verify/',
  FORGOT_PASSWORD: '/auth/password/forgot/',
  RESET_PASSWORD: '/auth/password/reset/',
  CHANGE_PASSWORD: '/auth/password/change/',
  PROFILE: '/auth/profile/',
  TWO_FACTOR: {
    ENABLE: '/auth/2fa/enable/',
    DISABLE: '/auth/2fa/disable/',
    VERIFY: '/auth/2fa/verify/',
  },
} as const;

// User Management Endpoints
export const USER_ENDPOINTS = {
  LIST: '/users/',
  DETAIL: (id: string | number) => `/users/${id}/`,
  CREATE: '/users/',
  UPDATE: (id: string | number) => `/users/${id}/`,
  DELETE: (id: string | number) => `/users/${id}/`,
  ROLES: '/users/roles/',
  PERMISSIONS: '/users/permissions/',
  BULK_INVITE: '/users/bulk-invite/',
  ACTIVITY_LOG: (id: string | number) => `/users/${id}/activity/`,
} as const;

// Property Management Endpoints
export const PROPERTY_ENDPOINTS = {
  LIST: '/properties/',
  DETAIL: (id: string | number) => `/properties/${id}/`,
  CREATE: '/properties/',
  UPDATE: (id: string | number) => `/properties/${id}/`,
  DELETE: (id: string | number) => `/properties/${id}/`,
  UNITS: {
    LIST: (propertyId: string | number) => `/properties/${propertyId}/units/`,
    DETAIL: (propertyId: string | number, unitId: string | number) => 
      `/properties/${propertyId}/units/${unitId}/`,
    CREATE: (propertyId: string | number) => `/properties/${propertyId}/units/`,
    UPDATE: (propertyId: string | number, unitId: string | number) => 
      `/properties/${propertyId}/units/${unitId}/`,
    DELETE: (propertyId: string | number, unitId: string | number) => 
      `/properties/${propertyId}/units/${unitId}/`,
  },
  AMENITIES: '/properties/amenities/',
  AVAILABILITY: '/properties/availability/',
  SEARCH: '/properties/search/',
  IMPORT: '/properties/import/',
  EXPORT: '/properties/export/',
  ANALYTICS: (id: string | number) => `/properties/${id}/analytics/`,
} as const;

// Lease Management Endpoints
export const LEASE_ENDPOINTS = {
  LIST: '/leases/',
  DETAIL: (id: string | number) => `/leases/${id}/`,
  CREATE: '/leases/',
  UPDATE: (id: string | number) => `/leases/${id}/`,
  DELETE: (id: string | number) => `/leases/${id}/`,
  APPLICATIONS: {
    LIST: '/leases/applications/',
    DETAIL: (id: string | number) => `/leases/applications/${id}/`,
    CREATE: '/leases/applications/',
    UPDATE: (id: string | number) => `/leases/applications/${id}/`,
    APPROVE: (id: string | number) => `/leases/applications/${id}/approve/`,
    REJECT: (id: string | number) => `/leases/applications/${id}/reject/`,
  },
  RENEWALS: {
    LIST: '/leases/renewals/',
    CREATE: (leaseId: string | number) => `/leases/${leaseId}/renew/`,
    DETAIL: (id: string | number) => `/leases/renewals/${id}/`,
  },
  DOCUMENTS: {
    LIST: (leaseId: string | number) => `/leases/${leaseId}/documents/`,
    UPLOAD: (leaseId: string | number) => `/leases/${leaseId}/documents/upload/`,
    DOWNLOAD: (leaseId: string | number, docId: string | number) => 
      `/leases/${leaseId}/documents/${docId}/download/`,
  },
  TEMPLATES: '/leases/templates/',
  SIGN: (id: string | number) => `/leases/${id}/sign/`,
} as const;

// Maintenance Management Endpoints
export const MAINTENANCE_ENDPOINTS = {
  REQUESTS: {
    LIST: '/maintenance/requests/',
    DETAIL: (id: string | number) => `/maintenance/requests/${id}/`,
    CREATE: '/maintenance/requests/',
    UPDATE: (id: string | number) => `/maintenance/requests/${id}/`,
    DELETE: (id: string | number) => `/maintenance/requests/${id}/`,
    ASSIGN: (id: string | number) => `/maintenance/requests/${id}/assign/`,
    STATUS: (id: string | number) => `/maintenance/requests/${id}/status/`,
  },
  WORK_ORDERS: {
    LIST: '/maintenance/work-orders/',
    DETAIL: (id: string | number) => `/maintenance/work-orders/${id}/`,
    CREATE: '/maintenance/work-orders/',
    UPDATE: (id: string | number) => `/maintenance/work-orders/${id}/`,
    COMPLETE: (id: string | number) => `/maintenance/work-orders/${id}/complete/`,
    SCHEDULE: '/maintenance/work-orders/schedule/',
  },
  VENDORS: {
    LIST: '/vendors/',
    DETAIL: (id: string | number) => `/vendors/${id}/`,
    CREATE: '/vendors/',
    UPDATE: (id: string | number) => `/vendors/${id}/`,
    DELETE: (id: string | number) => `/vendors/${id}/`,
    RATINGS: (id: string | number) => `/vendors/${id}/ratings/`,
  },
  INSPECTIONS: {
    LIST: '/maintenance/inspections/',
    DETAIL: (id: string | number) => `/maintenance/inspections/${id}/`,
    CREATE: '/maintenance/inspections/',
    SCHEDULE: '/maintenance/inspections/schedule/',
  },
  PREVENTIVE: {
    LIST: '/maintenance/preventive/',
    CREATE: '/maintenance/preventive/',
    TEMPLATES: '/maintenance/preventive/templates/',
  },
} as const;

// Financial Management Endpoints
export const FINANCIAL_ENDPOINTS = {
  TRANSACTIONS: {
    LIST: '/financial/transactions/',
    DETAIL: (id: string | number) => `/financial/transactions/${id}/`,
    CREATE: '/financial/transactions/',
    EXPORT: '/financial/transactions/export/',
  },
  PAYMENTS: {
    LIST: '/financial/payments/',
    DETAIL: (id: string | number) => `/financial/payments/${id}/`,
    CREATE: '/financial/payments/',
    PROCESS: '/financial/payments/process/',
    REFUND: (id: string | number) => `/financial/payments/${id}/refund/`,
    METHODS: '/financial/payments/methods/',
  },
  INVOICES: {
    LIST: '/financial/invoices/',
    DETAIL: (id: string | number) => `/financial/invoices/${id}/`,
    CREATE: '/financial/invoices/',
    SEND: (id: string | number) => `/financial/invoices/${id}/send/`,
    DOWNLOAD: (id: string | number) => `/financial/invoices/${id}/download/`,
    BATCH: '/financial/invoices/batch/',
  },
  EXPENSES: {
    LIST: '/financial/expenses/',
    DETAIL: (id: string | number) => `/financial/expenses/${id}/`,
    CREATE: '/financial/expenses/',
    APPROVE: (id: string | number) => `/financial/expenses/${id}/approve/`,
    CATEGORIES: '/financial/expenses/categories/',
  },
  REPORTS: {
    PROFIT_LOSS: '/financial/reports/profit-loss/',
    BALANCE_SHEET: '/financial/reports/balance-sheet/',
    CASH_FLOW: '/financial/reports/cash-flow/',
    AGING: '/financial/reports/aging/',
    TAX: '/financial/reports/tax/',
    CUSTOM: '/financial/reports/custom/',
  },
  BUDGETS: {
    LIST: '/financial/budgets/',
    CREATE: '/financial/budgets/',
    DETAIL: (id: string | number) => `/financial/budgets/${id}/`,
  },
  ACCOUNTING: {
    SYNC: '/financial/accounting/sync/',
    CHART_OF_ACCOUNTS: '/financial/accounting/chart/',
    JOURNAL_ENTRIES: '/financial/accounting/journal/',
  },
} as const;

// Communications Endpoints
export const COMMUNICATION_ENDPOINTS = {
  MESSAGES: {
    LIST: '/communications/messages/',
    DETAIL: (id: string | number) => `/communications/messages/${id}/`,
    SEND: '/communications/messages/send/',
    THREADS: '/communications/messages/threads/',
    MARK_READ: (id: string | number) => `/communications/messages/${id}/read/`,
  },
  ANNOUNCEMENTS: {
    LIST: '/communications/announcements/',
    CREATE: '/communications/announcements/',
    DETAIL: (id: string | number) => `/communications/announcements/${id}/`,
    PUBLISH: (id: string | number) => `/communications/announcements/${id}/publish/`,
  },
  NOTIFICATIONS: {
    LIST: '/communications/notifications/',
    MARK_READ: (id: string | number) => `/communications/notifications/${id}/read/`,
    MARK_ALL_READ: '/communications/notifications/mark-all-read/',
    PREFERENCES: '/communications/notifications/preferences/',
  },
  TEMPLATES: {
    LIST: '/communications/templates/',
    CREATE: '/communications/templates/',
    DETAIL: (id: string | number) => `/communications/templates/${id}/`,
  },
} as const;

// Analytics Endpoints
export const ANALYTICS_ENDPOINTS = {
  DASHBOARD: '/analytics/dashboard/',
  METRICS: {
    OCCUPANCY: '/analytics/metrics/occupancy/',
    REVENUE: '/analytics/metrics/revenue/',
    MAINTENANCE: '/analytics/metrics/maintenance/',
    TENANT_SATISFACTION: '/analytics/metrics/tenant-satisfaction/',
  },
  REPORTS: {
    GENERATE: '/analytics/reports/generate/',
    LIST: '/analytics/reports/',
    DOWNLOAD: (id: string | number) => `/analytics/reports/${id}/download/`,
    SCHEDULE: '/analytics/reports/schedule/',
  },
  KPI: {
    LIST: '/analytics/kpi/',
    CONFIGURE: '/analytics/kpi/configure/',
    ALERTS: '/analytics/kpi/alerts/',
  },
  EXPORT: {
    DATA: '/analytics/export/data/',
    PDF: '/analytics/export/pdf/',
    EXCEL: '/analytics/export/excel/',
  },
} as const;

// Document Management Endpoints
export const DOCUMENT_ENDPOINTS = {
  LIST: '/documents/',
  DETAIL: (id: string | number) => `/documents/${id}/`,
  UPLOAD: '/documents/upload/',
  DOWNLOAD: (id: string | number) => `/documents/${id}/download/`,
  DELETE: (id: string | number) => `/documents/${id}/`,
  CATEGORIES: '/documents/categories/',
  SEARCH: '/documents/search/',
  SHARE: (id: string | number) => `/documents/${id}/share/`,
  VERSIONS: (id: string | number) => `/documents/${id}/versions/`,
  SIGN: {
    REQUEST: (id: string | number) => `/documents/${id}/sign/request/`,
    STATUS: (id: string | number) => `/documents/${id}/sign/status/`,
  },
} as const;

// Settings Endpoints
export const SETTINGS_ENDPOINTS = {
  GENERAL: '/settings/general/',
  COMPANY: '/settings/company/',
  BILLING: '/settings/billing/',
  INTEGRATIONS: '/settings/integrations/',
  WEBHOOKS: '/settings/webhooks/',
  API_KEYS: '/settings/api-keys/',
  AUDIT_LOG: '/settings/audit-log/',
} as const;

// Helper function to build full URL
export const buildUrl = (endpoint: string): string => {
  return `${API_BASE_URL}${endpoint}`;
};

// Helper function to build WebSocket URL
export const buildWsUrl = (channel: string): string => {
  return `${WS_BASE_URL}/${channel}/`;
};

// Export all endpoints
export default {
  AUTH: AUTH_ENDPOINTS,
  USERS: USER_ENDPOINTS,
  PROPERTIES: PROPERTY_ENDPOINTS,
  LEASES: LEASE_ENDPOINTS,
  MAINTENANCE: MAINTENANCE_ENDPOINTS,
  FINANCIAL: FINANCIAL_ENDPOINTS,
  COMMUNICATIONS: COMMUNICATION_ENDPOINTS,
  ANALYTICS: ANALYTICS_ENDPOINTS,
  DOCUMENTS: DOCUMENT_ENDPOINTS,
  SETTINGS: SETTINGS_ENDPOINTS,
};