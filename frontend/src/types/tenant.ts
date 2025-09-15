// 🟢 WORKING: Comprehensive tenant types for LeaseMax tenant management
export interface TenantUser {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  dateOfBirth?: string;
  socialSecurityNumber?: string;
  emergencyContacts: EmergencyContact[];
  employmentInfo?: EmploymentInfo;
  references: Reference[];
  avatar?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  lastLogin?: string;
}

export interface EmergencyContact {
  id: number;
  name: string;
  relationship: string;
  phone: string;
  email?: string;
  address?: string;
  isPrimary: boolean;
}

export interface EmploymentInfo {
  id: number;
  employerName: string;
  jobTitle: string;
  workPhone?: string;
  workEmail?: string;
  employerAddress: string;
  monthlyIncome: number;
  employmentStartDate: string;
  isCurrentEmployment: boolean;
  supervisorName?: string;
  supervisorPhone?: string;
  verificationStatus: 'pending' | 'verified' | 'rejected';
  verificationDate?: string;
}

export interface Reference {
  id: number;
  name: string;
  type: 'personal' | 'professional' | 'previous_landlord';
  phone: string;
  email?: string;
  relationship?: string;
  company?: string;
  address?: string;
  contactedDate?: string;
  notes?: string;
  rating?: number;
  verificationStatus: 'pending' | 'contacted' | 'verified' | 'unreachable';
}

export interface TenantDocument {
  id: number;
  type: 'id' | 'lease' | 'insurance' | 'income_verification' | 'background_check' | 'other';
  name: string;
  fileName: string;
  fileUrl: string;
  uploadedAt: string;
  verificationStatus: 'pending' | 'verified' | 'rejected';
  expirationDate?: string;
  notes?: string;
}

export interface LeaseHistory {
  id: number;
  propertyName: string;
  unitNumber: string;
  startDate: string;
  endDate?: string;
  monthlyRent: number;
  securityDeposit: number;
  status: 'active' | 'expired' | 'terminated' | 'pending';
  earlyTerminationDate?: string;
  terminationReason?: string;
  renewalCount: number;
}

export interface PaymentHistory {
  id: number;
  date: string;
  amount: number;
  type: 'rent' | 'deposit' | 'fee' | 'refund';
  status: 'paid' | 'pending' | 'overdue' | 'failed';
  method: 'cash' | 'check' | 'credit_card' | 'bank_transfer' | 'online';
  description: string;
  dueDate?: string;
  lateFeeApplied?: number;
  confirmationNumber?: string;
}

export interface TenantNote {
  id: number;
  content: string;
  type: 'general' | 'reminder' | 'warning' | 'positive';
  isPrivate: boolean;
  createdBy: string;
  createdAt: string;
  reminderDate?: string;
  isCompleted?: boolean;
}

export interface TenantCommunication {
  id: number;
  type: 'email' | 'sms' | 'phone' | 'in_person' | 'letter';
  subject?: string;
  content: string;
  direction: 'inbound' | 'outbound';
  status: 'sent' | 'delivered' | 'read' | 'failed';
  timestamp: string;
  createdBy?: string;
  attachments?: string[];
}

export interface TenantScreening {
  id: number;
  creditScore?: number;
  creditReportUrl?: string;
  backgroundCheckStatus: 'pending' | 'clear' | 'flag' | 'reject';
  backgroundCheckUrl?: string;
  incomeVerificationStatus: 'pending' | 'verified' | 'insufficient';
  referencesChecked: number;
  referencesPositive: number;
  overallRisk: 'low' | 'medium' | 'high';
  approvalStatus: 'pending' | 'approved' | 'rejected';
  screeningDate: string;
  notes?: string;
}

export interface TenantFilter {
  search?: string;
  leaseStatus?: ('active' | 'expired' | 'pending')[];
  paymentStatus?: ('current' | 'overdue')[];
  propertyIds?: number[];
  moveInDateFrom?: string;
  moveInDateTo?: string;
  riskLevel?: ('low' | 'medium' | 'high')[];
}

export interface TenantListResponse {
  results: TenantUser[];
  count: number;
  next?: string;
  previous?: string;
}

export interface TenantOnboardingStep {
  id: string;
  title: string;
  description: string;
  isCompleted: boolean;
  isRequired: boolean;
  data?: Record<string, any>;
}

export interface TenantOnboardingData {
  personalInfo: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    dateOfBirth: string;
    socialSecurityNumber: string;
  };
  emergencyContacts: Omit<EmergencyContact, 'id'>[];
  employmentInfo: Omit<EmploymentInfo, 'id' | 'verificationStatus' | 'verificationDate'>;
  references: Omit<Reference, 'id' | 'contactedDate' | 'notes' | 'rating' | 'verificationStatus'>[];
  backgroundCheckConsent: boolean;
  documentsUploaded: string[];
  leaseAgreementSigned: boolean;
  moveInDate: string;
  currentStep: string;
}

export interface TenantPortalStats {
  accountBalance: number;
  nextPaymentDue: string;
  nextPaymentAmount: number;
  maintenanceRequestsOpen: number;
  unreadMessages: number;
  leaseExpirationDate: string;
  daysUntilExpiration: number;
}

export interface TenantSurvey {
  id: number;
  title: string;
  description: string;
  questions: SurveyQuestion[];
  isActive: boolean;
  createdAt: string;
  dueDate?: string;
  completedAt?: string;
  responses?: SurveyResponse[];
}

export interface SurveyQuestion {
  id: number;
  type: 'text' | 'rating' | 'multiple_choice' | 'boolean';
  question: string;
  options?: string[];
  required: boolean;
}

export interface SurveyResponse {
  questionId: number;
  answer: string | number | boolean;
}

export interface TenantBulkAction {
  action: 'email' | 'export' | 'status_update' | 'send_notice';
  tenantIds: number[];
  params?: Record<string, any>;
}

export interface TenantExportOptions {
  format: 'csv' | 'excel' | 'pdf';
  fields: string[];
  filters?: TenantFilter;
}

export interface TenantStatusUpdate {
  status: 'active' | 'inactive' | 'pending' | 'terminated';
  reason?: string;
  effectiveDate: string;
  notifyTenant: boolean;
}

// API Request/Response types
export interface CreateTenantRequest {
  personalInfo: TenantOnboardingData['personalInfo'];
  emergencyContacts?: TenantOnboardingData['emergencyContacts'];
  employmentInfo?: TenantOnboardingData['employmentInfo'];
  references?: TenantOnboardingData['references'];
}

export interface UpdateTenantRequest extends Partial<CreateTenantRequest> {
  isActive?: boolean;
}

export interface TenantSearchParams {
  page?: number;
  pageSize?: number;
  search?: string;
  ordering?: string;
  filters?: TenantFilter;
}

export interface TenantAnalytics {
  totalTenants: number;
  activeTenants: number;
  pendingApplications: number;
  expiringLeases: number;
  overduePayments: number;
  averageStayDuration: number;
  occupancyRate: number;
  renewalRate: number;
  satisfactionScore?: number;
}