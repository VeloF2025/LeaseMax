/**
 * 🟢 WORKING: Comprehensive maintenance type definitions for LeaseMax Phase 5
 * Supports all maintenance operations including requests, work orders, scheduling, and vendor management
 */

// Base interfaces
export interface BaseEntity {
  id: string;
  created_at: string;
  updated_at: string;
}

export interface TenantAware {
  tenant: string;
}

// Priority and Status Enums
export type Priority = 'low' | 'medium' | 'high' | 'emergency';
export type RequestStatus = 'submitted' | 'assigned' | 'in_progress' | 'completed' | 'closed' | 'cancelled';
export type WorkOrderStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled';
export type AssignmentStatus = 'assigned' | 'accepted' | 'in_progress' | 'completed' | 'cancelled' | 'rejected';

// Maintenance Category
export interface MaintenanceCategory extends BaseEntity, TenantAware {
  category_id: string;
  name: string;
  description?: string;
  tenant_accessible: boolean;
  is_active: boolean;
  
  // SLA Configuration (hours)
  low_priority_sla: number;
  medium_priority_sla: number;
  high_priority_sla: number;
  emergency_sla: number;
}

// Unit reference (simplified from property types)
export interface MaintenanceUnit {
  id: string;
  unit_number: string;
  property_id: string;
  property_name: string;
  tenant_id?: string;
  tenant_name?: string;
}

// User reference for assignments
export interface MaintenanceUser {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  role: string;
  phone?: string;
}

// Maintenance Request
export interface MaintenanceRequest extends BaseEntity, TenantAware {
  request_id: string;
  unit: MaintenanceUnit;
  category: MaintenanceCategory;
  requested_by: MaintenanceUser;
  assigned_to?: MaintenanceUser;
  
  title: string;
  description: string;
  priority: Priority;
  status: RequestStatus;
  
  // Scheduling
  requested_completion_date?: string;
  scheduled_date?: string;
  
  // Contact Information
  contact_phone?: string;
  contact_email?: string;
  
  // Access Control
  tenant_accessible: boolean;
  
  // Timestamps
  submitted_at: string;
  assigned_at?: string;
  started_at?: string;
  completed_at?: string;
  closed_at?: string;
  
  // Notes
  notes?: string;
  tenant_notes?: string;
  
  // Computed properties
  sla_hours?: number;
  sla_deadline?: string;
  is_overdue?: boolean;
  response_time?: number;
  completion_time?: number;
  
  // Related entities
  work_orders?: WorkOrder[];
  attachments?: RequestAttachment[];
  activities?: RequestActivity[];
}

// Work Order
export interface WorkOrder extends BaseEntity {
  work_order_id: string;
  maintenance_request: string; // ID reference
  assigned_to: MaintenanceUser;
  
  title: string;
  description: string;
  status: WorkOrderStatus;
  
  // Scheduling
  due_date?: string;
  scheduled_start?: string;
  
  // Cost Tracking
  estimated_cost?: number;
  actual_cost?: number;
  
  // Time Tracking
  estimated_hours?: number;
  started_at?: string;
  completed_at?: string;
  
  // Notes
  notes?: string;
  completion_notes?: string;
  
  // Computed properties
  cost_variance?: number;
  actual_hours?: number;
  time_variance?: number;
  
  // Related entities
  vendor_assignments?: ServiceAssignment[];
  parts?: WorkOrderPart[];
  labor_entries?: LaborEntry[];
}

// Maintenance Vendor
export interface MaintenanceVendor extends BaseEntity, TenantAware {
  vendor_id: string;
  name: string;
  contact_name: string;
  phone: string;
  email: string;
  
  // Address
  address_line1?: string;
  address_line2?: string;
  city?: string;
  state?: string;
  zip_code?: string;
  
  // Service Information
  specialties: string[];
  categories: string[]; // Category IDs
  hourly_rate?: number;
  
  // Performance
  average_rating?: number;
  total_jobs: number;
  
  // Licensing & Insurance
  license_number?: string;
  insurance_company?: string;
  insurance_policy_number?: string;
  insurance_expiry?: string;
  
  // Status
  is_active: boolean;
  is_preferred: boolean;
  notes?: string;
  
  // Computed properties
  is_insurance_expired?: boolean;
  rating_display?: string;
}

// Service Assignment
export interface ServiceAssignment extends BaseEntity {
  assignment_id: string;
  work_order: string; // ID reference
  vendor: MaintenanceVendor;
  assigned_by: MaintenanceUser;
  
  status: AssignmentStatus;
  
  // Scheduling
  scheduled_date: string;
  scheduled_time?: string;
  
  // Cost
  estimated_cost?: number;
  actual_cost?: number;
  
  // Timestamps
  assigned_at: string;
  accepted_at?: string;
  started_at?: string;
  completed_at?: string;
  
  // Notes
  assignment_notes?: string;
  completion_notes?: string;
  
  // Computed properties
  cost_variance?: number;
}

// Supporting entities
export interface RequestAttachment extends BaseEntity {
  request: string; // Request ID
  file_name: string;
  file_url: string;
  file_size: number;
  file_type: string;
  uploaded_by: MaintenanceUser;
  uploaded_at: string;
}

export interface RequestActivity extends BaseEntity {
  request: string; // Request ID
  user: MaintenanceUser;
  activity_type: 'created' | 'assigned' | 'status_changed' | 'note_added' | 'completed' | 'closed';
  description: string;
  timestamp: string;
  metadata?: Record<string, any>;
}

export interface WorkOrderPart extends BaseEntity {
  work_order: string; // Work order ID
  part_name: string;
  part_number?: string;
  quantity: number;
  unit_cost: number;
  total_cost: number;
  supplier?: string;
  notes?: string;
}

export interface LaborEntry extends BaseEntity {
  work_order: string; // Work order ID
  technician: MaintenanceUser;
  start_time: string;
  end_time?: string;
  hours: number;
  hourly_rate: number;
  total_cost: number;
  description?: string;
}

// Dashboard and Analytics Types
export interface MaintenanceKPI {
  metric: string;
  value: number;
  change: number;
  trend: 'up' | 'down' | 'stable';
  period: string;
}

export interface MaintenanceDashboardData {
  kpis: {
    open_requests: MaintenanceKPI;
    in_progress: MaintenanceKPI;
    completed_today: MaintenanceKPI;
    average_resolution_time: MaintenanceKPI;
    total_cost_this_month: MaintenanceKPI;
    sla_compliance: MaintenanceKPI;
  };
  charts: {
    priority_distribution: Array<{ priority: Priority; count: number; percentage: number }>;
    status_breakdown: Array<{ status: RequestStatus; count: number; percentage: number }>;
    category_distribution: Array<{ category: string; count: number; percentage: number }>;
    cost_trends: Array<{ month: string; cost: number; requests: number }>;
    technician_workload: Array<{ technician: string; active_jobs: number; completion_rate: number }>;
  };
  recent_activities: RequestActivity[];
  upcoming_maintenance: Array<{
    id: string;
    title: string;
    scheduled_date: string;
    priority: Priority;
    unit: string;
  }>;
}

// Form types for React Hook Form
export interface CreateMaintenanceRequestForm {
  unit_id: string;
  category_id: string;
  title: string;
  description: string;
  priority: Priority;
  requested_completion_date?: string;
  contact_phone?: string;
  contact_email?: string;
  preferred_time_slots?: string[];
  attachments?: File[];
}

export interface CreateWorkOrderForm {
  maintenance_request_id: string;
  assigned_to: string;
  title: string;
  description: string;
  due_date?: string;
  scheduled_start?: string;
  estimated_cost?: number;
  estimated_hours?: number;
  notes?: string;
}

export interface VendorForm {
  name: string;
  contact_name: string;
  phone: string;
  email: string;
  address_line1?: string;
  address_line2?: string;
  city?: string;
  state?: string;
  zip_code?: string;
  specialties: string[];
  category_ids: string[];
  hourly_rate?: number;
  license_number?: string;
  insurance_company?: string;
  insurance_policy_number?: string;
  insurance_expiry?: string;
  is_preferred: boolean;
  notes?: string;
}

// Filter and Search Types
export interface MaintenanceFilters {
  status?: RequestStatus[];
  priority?: Priority[];
  category_ids?: string[];
  unit_ids?: string[];
  assigned_to?: string[];
  date_range?: {
    start: string;
    end: string;
  };
  search_term?: string;
}

export interface WorkOrderFilters {
  status?: WorkOrderStatus[];
  assigned_to?: string[];
  due_date_range?: {
    start: string;
    end: string;
  };
  cost_range?: {
    min: number;
    max: number;
  };
  search_term?: string;
}

export interface VendorFilters {
  is_active?: boolean;
  is_preferred?: boolean;
  category_ids?: string[];
  insurance_status?: 'valid' | 'expired' | 'missing';
  rating_min?: number;
  search_term?: string;
}

// API Response Types
export interface MaintenanceRequestListResponse {
  results: MaintenanceRequest[];
  count: number;
  next?: string;
  previous?: string;
}

export interface WorkOrderListResponse {
  results: WorkOrder[];
  count: number;
  next?: string;
  previous?: string;
}

export interface VendorListResponse {
  results: MaintenanceVendor[];
  count: number;
  next?: string;
  previous?: string;
}

// Scheduling Types
export interface TechnicianSchedule {
  technician: MaintenanceUser;
  date: string;
  appointments: Array<{
    id: string;
    work_order_id: string;
    title: string;
    start_time: string;
    end_time: string;
    address: string;
    priority: Priority;
    status: WorkOrderStatus;
  }>;
  availability: Array<{
    start: string;
    end: string;
    is_available: boolean;
  }>;
  total_hours: number;
  utilization_rate: number;
}

export interface PreventiveMaintenanceTask {
  id: string;
  name: string;
  description: string;
  category: MaintenanceCategory;
  frequency: 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'semi-annually' | 'annually';
  frequency_interval: number;
  estimated_duration: number;
  estimated_cost: number;
  assigned_to?: MaintenanceUser;
  asset_types: string[];
  instructions: string;
  checklist_items: Array<{
    id: string;
    description: string;
    is_required: boolean;
  }>;
  is_active: boolean;
}

export interface PreventiveMaintenanceSchedule {
  task: PreventiveMaintenanceTask;
  scheduled_date: string;
  assigned_units: MaintenanceUnit[];
  status: 'scheduled' | 'in_progress' | 'completed' | 'overdue';
  completion_date?: string;
  notes?: string;
  cost?: number;
}

// Mobile and Offline Types
export interface OfflineMaintenance {
  id: string;
  type: 'request' | 'work_order' | 'vendor_assignment';
  data: any;
  timestamp: string;
  synced: boolean;
}

// Notification Types
export interface MaintenanceNotification {
  id: string;
  type: 'new_request' | 'assignment' | 'status_change' | 'sla_breach' | 'completion';
  title: string;
  message: string;
  request_id?: string;
  work_order_id?: string;
  priority: Priority;
  timestamp: string;
  read: boolean;
  recipient: MaintenanceUser;
}

// Export all types for easy importing
export type {
  BaseEntity,
  TenantAware,
  Priority,
  RequestStatus,
  WorkOrderStatus,
  AssignmentStatus,
};