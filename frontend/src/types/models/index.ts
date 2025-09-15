/**
 * Core domain models and interfaces for LeaseMax
 * All models follow strict TypeScript typing with no 'any' types
 */

// Base interfaces
export interface BaseEntity {
  id: string;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
  updatedBy?: string;
}

export interface TenantScoped extends BaseEntity {
  tenantId: string;
}

// User and Authentication
export interface User extends BaseEntity {
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  avatar?: string;
  role: UserRole;
  permissions: Permission[];
  tenantId?: string;
  isActive: boolean;
  isVerified: boolean;
  lastLogin?: string;
  preferences?: UserPreferences;
}

export enum UserRole {
  SYSTEM_ADMIN = 'SYSTEM_ADMIN',
  OWNER = 'OWNER',
  ADMIN = 'ADMIN',
  MANAGER = 'MANAGER',
  STAFF = 'STAFF',
  TENANT = 'TENANT',
  VENDOR = 'VENDOR',
}

export interface Permission {
  id: string;
  name: string;
  resource: string;
  action: string;
  scope?: string;
}

export interface UserPreferences {
  theme: 'light' | 'dark' | 'system';
  language: string;
  timezone: string;
  notifications: NotificationPreferences;
  dashboard: DashboardPreferences;
}

export interface NotificationPreferences {
  email: boolean;
  sms: boolean;
  push: boolean;
  categories: {
    maintenance: boolean;
    payments: boolean;
    leases: boolean;
    system: boolean;
  };
}

export interface DashboardPreferences {
  widgets: string[];
  layout: 'grid' | 'list';
  defaultView: string;
}

// Tenant
export interface Tenant extends BaseEntity {
  name: string;
  subdomain: string;
  logo?: string;
  settings: TenantSettings;
  subscription: Subscription;
  isActive: boolean;
  address: Address;
  contactEmail: string;
  contactPhone: string;
}

export interface TenantSettings {
  branding: {
    primaryColor: string;
    secondaryColor: string;
    logo?: string;
    favicon?: string;
  };
  features: {
    [key: string]: boolean;
  };
  integrations: {
    stripe?: StripeIntegration;
    quickbooks?: QuickbooksIntegration;
    twilio?: TwilioIntegration;
  };
  localization: {
    currency: string;
    dateFormat: string;
    timezone: string;
  };
}

export interface Subscription {
  plan: 'FREE' | 'STARTER' | 'PROFESSIONAL' | 'ENTERPRISE';
  status: 'ACTIVE' | 'EXPIRED' | 'CANCELLED' | 'SUSPENDED';
  startDate: string;
  endDate?: string;
  maxUsers: number;
  maxProperties: number;
  features: string[];
}

// Property Management
export interface Property extends TenantScoped {
  name: string;
  type: PropertyType;
  address: Address;
  description?: string;
  images: PropertyImage[];
  units: Unit[];
  amenities: Amenity[];
  features: string[];
  yearBuilt?: number;
  size: {
    value: number;
    unit: 'sqft' | 'sqm';
  };
  status: PropertyStatus;
  manager?: User;
  documents: Document[];
  metadata?: Record<string, unknown>;
}

export enum PropertyType {
  SINGLE_FAMILY = 'SINGLE_FAMILY',
  MULTI_FAMILY = 'MULTI_FAMILY',
  APARTMENT = 'APARTMENT',
  CONDO = 'CONDO',
  TOWNHOUSE = 'TOWNHOUSE',
  COMMERCIAL = 'COMMERCIAL',
  MIXED_USE = 'MIXED_USE',
}

export enum PropertyStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
  MAINTENANCE = 'MAINTENANCE',
  SOLD = 'SOLD',
}

export interface Unit extends TenantScoped {
  propertyId: string;
  unitNumber: string;
  floor?: number;
  bedrooms: number;
  bathrooms: number;
  size: {
    value: number;
    unit: 'sqft' | 'sqm';
  };
  rent: Money;
  deposit: Money;
  status: UnitStatus;
  features: string[];
  amenities: string[];
  images: PropertyImage[];
  currentLease?: Lease;
}

export enum UnitStatus {
  AVAILABLE = 'AVAILABLE',
  OCCUPIED = 'OCCUPIED',
  MAINTENANCE = 'MAINTENANCE',
  RESERVED = 'RESERVED',
}

export interface PropertyImage {
  id: string;
  url: string;
  thumbnailUrl?: string;
  caption?: string;
  isPrimary: boolean;
  order: number;
}

export interface Amenity {
  id: string;
  name: string;
  category: string;
  icon?: string;
}

// Lease Management
export interface Lease extends TenantScoped {
  leaseNumber: string;
  propertyId: string;
  unitId: string;
  tenants: LeaseTenant[];
  startDate: string;
  endDate: string;
  rent: Money;
  deposit: Money;
  paymentSchedule: PaymentSchedule;
  status: LeaseStatus;
  terms: LeaseTerms;
  documents: Document[];
  notes?: string;
  renewalOptions?: RenewalOption[];
}

export enum LeaseStatus {
  DRAFT = 'DRAFT',
  PENDING = 'PENDING',
  ACTIVE = 'ACTIVE',
  EXPIRING = 'EXPIRING',
  EXPIRED = 'EXPIRED',
  TERMINATED = 'TERMINATED',
}

export interface LeaseTenant {
  id: string;
  userId?: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  isPrimary: boolean;
  emergencyContact?: EmergencyContact;
}

export interface EmergencyContact {
  name: string;
  relationship: string;
  phone: string;
  email?: string;
}

export interface PaymentSchedule {
  frequency: 'MONTHLY' | 'QUARTERLY' | 'SEMI_ANNUAL' | 'ANNUAL';
  dayOfMonth: number;
  firstPaymentDate: string;
  lastPaymentDate: string;
  autoCharge: boolean;
}

export interface LeaseTerms {
  lateFeeDays: number;
  lateFeeAmount: Money;
  petPolicy: PetPolicy;
  utilities: UtilityResponsibility[];
  specialTerms?: string;
}

export interface PetPolicy {
  allowed: boolean;
  types?: string[];
  maxNumber?: number;
  deposit?: Money;
  monthlyFee?: Money;
  restrictions?: string;
}

export interface UtilityResponsibility {
  type: 'ELECTRICITY' | 'GAS' | 'WATER' | 'SEWER' | 'TRASH' | 'INTERNET';
  responsibleParty: 'TENANT' | 'LANDLORD';
}

export interface RenewalOption {
  startDate: string;
  endDate: string;
  rent: Money;
  terms?: string;
}

// Financial Management
export interface Transaction extends TenantScoped {
  transactionNumber: string;
  type: TransactionType;
  category: TransactionCategory;
  amount: Money;
  date: string;
  status: TransactionStatus;
  propertyId?: string;
  unitId?: string;
  leaseId?: string;
  vendorId?: string;
  description: string;
  attachments: Document[];
  paymentMethod?: PaymentMethod;
  reference?: string;
}

export enum TransactionType {
  INCOME = 'INCOME',
  EXPENSE = 'EXPENSE',
}

export enum TransactionCategory {
  RENT = 'RENT',
  DEPOSIT = 'DEPOSIT',
  LATE_FEE = 'LATE_FEE',
  MAINTENANCE = 'MAINTENANCE',
  UTILITIES = 'UTILITIES',
  INSURANCE = 'INSURANCE',
  TAXES = 'TAXES',
  OTHER = 'OTHER',
}

export enum TransactionStatus {
  PENDING = 'PENDING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
  REFUNDED = 'REFUNDED',
}

export enum PaymentMethod {
  CASH = 'CASH',
  CHECK = 'CHECK',
  BANK_TRANSFER = 'BANK_TRANSFER',
  CREDIT_CARD = 'CREDIT_CARD',
  DEBIT_CARD = 'DEBIT_CARD',
  ACH = 'ACH',
  PAYPAL = 'PAYPAL',
  STRIPE = 'STRIPE',
}

export interface Invoice extends TenantScoped {
  invoiceNumber: string;
  leaseId: string;
  amount: Money;
  dueDate: string;
  status: InvoiceStatus;
  items: InvoiceItem[];
  paidAmount: Money;
  paidDate?: string;
  paymentMethod?: PaymentMethod;
  notes?: string;
}

export enum InvoiceStatus {
  DRAFT = 'DRAFT',
  SENT = 'SENT',
  VIEWED = 'VIEWED',
  PARTIALLY_PAID = 'PARTIALLY_PAID',
  PAID = 'PAID',
  OVERDUE = 'OVERDUE',
  CANCELLED = 'CANCELLED',
}

export interface InvoiceItem {
  description: string;
  quantity: number;
  unitPrice: Money;
  total: Money;
  category: TransactionCategory;
}

// Maintenance Management
export interface MaintenanceRequest extends TenantScoped {
  requestNumber: string;
  propertyId: string;
  unitId?: string;
  title: string;
  description: string;
  category: MaintenanceCategory;
  priority: MaintenancePriority;
  status: MaintenanceStatus;
  reportedBy: User;
  reportedDate: string;
  assignedTo?: User | Vendor;
  scheduledDate?: string;
  completedDate?: string;
  cost?: Money;
  images: PropertyImage[];
  notes: MaintenanceNote[];
  workOrders: WorkOrder[];
}

export enum MaintenanceCategory {
  PLUMBING = 'PLUMBING',
  ELECTRICAL = 'ELECTRICAL',
  HVAC = 'HVAC',
  APPLIANCE = 'APPLIANCE',
  STRUCTURAL = 'STRUCTURAL',
  EXTERIOR = 'EXTERIOR',
  INTERIOR = 'INTERIOR',
  LANDSCAPING = 'LANDSCAPING',
  OTHER = 'OTHER',
}

export enum MaintenancePriority {
  EMERGENCY = 'EMERGENCY',
  HIGH = 'HIGH',
  MEDIUM = 'MEDIUM',
  LOW = 'LOW',
}

export enum MaintenanceStatus {
  OPEN = 'OPEN',
  IN_PROGRESS = 'IN_PROGRESS',
  SCHEDULED = 'SCHEDULED',
  ON_HOLD = 'ON_HOLD',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

export interface MaintenanceNote {
  id: string;
  author: User;
  content: string;
  createdAt: string;
  isInternal: boolean;
}

export interface WorkOrder extends TenantScoped {
  orderNumber: string;
  maintenanceRequestId: string;
  assignedTo: User | Vendor;
  scheduledDate: string;
  estimatedDuration: number; // in minutes
  actualDuration?: number;
  status: WorkOrderStatus;
  tasks: WorkOrderTask[];
  materials: Material[];
  laborCost: Money;
  materialsCost: Money;
  totalCost: Money;
  notes?: string;
  completedDate?: string;
  signature?: string;
}

export enum WorkOrderStatus {
  DRAFT = 'DRAFT',
  SCHEDULED = 'SCHEDULED',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

export interface WorkOrderTask {
  id: string;
  description: string;
  completed: boolean;
  completedBy?: User;
  completedAt?: string;
}

export interface Material {
  id: string;
  name: string;
  quantity: number;
  unitCost: Money;
  totalCost: Money;
  supplier?: string;
}

// Vendor Management
export interface Vendor extends TenantScoped {
  companyName: string;
  contactPerson: string;
  email: string;
  phone: string;
  address: Address;
  services: string[];
  rating?: number;
  status: VendorStatus;
  insurance?: Insurance;
  licenses?: License[];
  documents: Document[];
  paymentTerms?: string;
  notes?: string;
}

export enum VendorStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
  PENDING = 'PENDING',
  BLACKLISTED = 'BLACKLISTED',
}

export interface Insurance {
  provider: string;
  policyNumber: string;
  expirationDate: string;
  coverageAmount: Money;
  type: string;
}

export interface License {
  type: string;
  number: string;
  issuingAuthority: string;
  expirationDate: string;
}

// Document Management
export interface Document extends TenantScoped {
  name: string;
  type: DocumentType;
  category: string;
  url: string;
  size: number; // in bytes
  mimeType: string;
  uploadedBy: User;
  uploadedAt: string;
  expirationDate?: string;
  tags: string[];
  isPublic: boolean;
  metadata?: Record<string, unknown>;
}

export enum DocumentType {
  LEASE = 'LEASE',
  APPLICATION = 'APPLICATION',
  INVOICE = 'INVOICE',
  RECEIPT = 'RECEIPT',
  INSPECTION = 'INSPECTION',
  INSURANCE = 'INSURANCE',
  LICENSE = 'LICENSE',
  CONTRACT = 'CONTRACT',
  REPORT = 'REPORT',
  OTHER = 'OTHER',
}

// Communication
export interface Message extends TenantScoped {
  subject: string;
  body: string;
  sender: User;
  recipients: User[];
  propertyId?: string;
  unitId?: string;
  leaseId?: string;
  sentAt: string;
  readBy: MessageRead[];
  attachments: Document[];
  isAnnouncement: boolean;
  priority: 'LOW' | 'NORMAL' | 'HIGH';
}

export interface MessageRead {
  userId: string;
  readAt: string;
}

export interface Notification extends BaseEntity {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  data?: Record<string, unknown>;
  read: boolean;
  readAt?: string;
  actionUrl?: string;
}

export enum NotificationType {
  PAYMENT_DUE = 'PAYMENT_DUE',
  PAYMENT_RECEIVED = 'PAYMENT_RECEIVED',
  MAINTENANCE_UPDATE = 'MAINTENANCE_UPDATE',
  LEASE_EXPIRING = 'LEASE_EXPIRING',
  DOCUMENT_EXPIRING = 'DOCUMENT_EXPIRING',
  SYSTEM = 'SYSTEM',
}

// Analytics
export interface DashboardMetrics {
  occupancyRate: number;
  totalRevenue: Money;
  totalExpenses: Money;
  netIncome: Money;
  activeLeases: number;
  vacantUnits: number;
  pendingMaintenance: number;
  overduePayments: number;
  expiringLeases: number;
  recentActivities: Activity[];
}

export interface Activity extends BaseEntity {
  type: ActivityType;
  entityType: string;
  entityId: string;
  description: string;
  performedBy: User;
  metadata?: Record<string, unknown>;
}

export enum ActivityType {
  CREATE = 'CREATE',
  UPDATE = 'UPDATE',
  DELETE = 'DELETE',
  VIEW = 'VIEW',
  EXPORT = 'EXPORT',
  LOGIN = 'LOGIN',
  LOGOUT = 'LOGOUT',
}

// Common Types
export interface Address {
  street1: string;
  street2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  latitude?: number;
  longitude?: number;
}

export interface Money {
  amount: number;
  currency: string;
}

export interface DateRange {
  startDate: string;
  endDate: string;
}

export interface PaginatedResponse<T> {
  results: T[];
  count: number;
  next?: string;
  previous?: string;
  pageSize: number;
  currentPage: number;
  totalPages: number;
}

export interface ApiError {
  message: string;
  code: string;
  details?: Record<string, unknown>;
  timestamp: string;
}

// Form Types
export interface SelectOption<T = string> {
  value: T;
  label: string;
  disabled?: boolean;
}

export interface FilterConfig {
  field: string;
  operator: FilterOperator;
  value: unknown;
}

export enum FilterOperator {
  EQUALS = 'equals',
  NOT_EQUALS = 'not_equals',
  CONTAINS = 'contains',
  GREATER_THAN = 'greater_than',
  LESS_THAN = 'less_than',
  IN = 'in',
  NOT_IN = 'not_in',
  BETWEEN = 'between',
}

export interface SortConfig {
  field: string;
  direction: 'asc' | 'desc';
}

// Integration Types
export interface StripeIntegration {
  accountId: string;
  publicKey: string;
  webhookSecret: string;
  enabled: boolean;
}

export interface QuickbooksIntegration {
  companyId: string;
  accessToken: string;
  refreshToken: string;
  enabled: boolean;
}

export interface TwilioIntegration {
  accountSid: string;
  authToken: string;
  phoneNumber: string;
  enabled: boolean;
}