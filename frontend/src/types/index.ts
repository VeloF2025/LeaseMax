// 🟢 WORKING: Core type definitions for LeaseMax frontend

export interface User {
  id: number;
  email: string;
  username: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  isActive: boolean;
  dateJoined: string;
  lastLogin: string | null;
  avatar?: string;
  phone?: string;
  tenant?: Tenant;
  preferences?: UserPreferences;
}

export type UserRole = 'admin' | 'manager' | 'agent' | 'tenant';

export interface Tenant {
  id: number;
  name: string;
  slug: string;
  isActive: boolean;
  createdAt: string;
  settings?: TenantSettings;
}

export interface TenantSettings {
  timezone: string;
  currency: string;
  dateFormat: string;
  language: string;
}

export interface UserPreferences {
  theme: 'light' | 'dark' | 'system';
  language: string;
  timezone: string;
  notifications: NotificationPreferences;
}

export interface NotificationPreferences {
  email: boolean;
  push: boolean;
  sms: boolean;
  categories: {
    maintenance: boolean;
    payments: boolean;
    leases: boolean;
    system: boolean;
  };
}

export interface AuthTokens {
  access: string;
  refresh: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterData {
  email: string;
  username: string;
  firstName: string;
  lastName: string;
  password: string;
  confirmPassword: string;
}

// 🟢 WORKING: Enhanced Property and Unit type definitions
export interface Property {
  id: number;
  name: string;
  description?: string;
  address: PropertyAddress;
  propertyType: PropertyType;
  status: PropertyStatus;
  totalUnits: number;
  availableUnits: number;
  occupiedUnits: number;
  totalArea: number;
  lotSize?: number;
  yearBuilt: number;
  amenities: PropertyAmenity[];
  images: PropertyImage[];
  financialSummary: PropertyFinancialSummary;
  location: PropertyLocation;
  owner?: PropertyOwner;
  manager?: User;
  documents: PropertyDocument[];
  maintenanceRequests?: MaintenanceRequest[];
  createdAt: string;
  updatedAt: string;
  isActive: boolean;
}

export interface PropertyAddress {
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
  formattedAddress?: string;
}

export interface PropertyLocation {
  latitude?: number;
  longitude?: number;
  mapUrl?: string;
  neighborhood?: string;
  walkScore?: number;
}

export interface PropertyOwner {
  id: number;
  name: string;
  email: string;
  phone?: string;
  type: 'individual' | 'company';
}

export interface PropertyImage {
  id: number;
  url: string;
  thumbnail?: string;
  title?: string;
  description?: string;
  isPrimary: boolean;
  order: number;
  uploadedAt: string;
}

export interface PropertyDocument {
  id: number;
  name: string;
  type: DocumentType;
  fileUrl: string;
  fileSize: number;
  mimeType: string;
  uploadedBy: User;
  uploadedAt: string;
  expiresAt?: string;
  isPublic: boolean;
  version: number;
}

export interface PropertyFinancialSummary {
  totalRevenue: number;
  totalExpenses: number;
  netIncome: number;
  roi: number;
  averageRent: number;
  occupancyRate: number;
  monthlyRevenue: number;
  yearlyRevenue: number;
  lastUpdated: string;
}

export type PropertyType = 
  | 'apartment' 
  | 'house' 
  | 'condo' 
  | 'townhouse'
  | 'duplex'
  | 'commercial'
  | 'office'
  | 'retail'
  | 'warehouse'
  | 'industrial'
  | 'mixed_use'
  | 'land'
  | 'other';

export type PropertyStatus = 
  | 'active'
  | 'inactive'
  | 'maintenance'
  | 'pending_sale'
  | 'sold'
  | 'under_construction';

export interface PropertyAmenity {
  id: number;
  name: string;
  category: AmenityCategory;
  description?: string;
  isHighlight: boolean;
}

export type AmenityCategory = 
  | 'security'
  | 'parking'
  | 'recreation'
  | 'utilities'
  | 'accessibility'
  | 'pet_friendly'
  | 'technology'
  | 'maintenance'
  | 'other';

export interface Unit {
  id: number;
  propertyId: number;
  unitNumber: string;
  unitType: UnitType;
  status: UnitStatus;
  bedrooms: number;
  bathrooms: number;
  area: number;
  rent: number;
  deposit: number;
  availableDate?: string;
  floorPlan?: UnitFloorPlan;
  amenities: UnitAmenity[];
  images: PropertyImage[];
  currentLease?: Lease;
  maintenanceRequests?: MaintenanceRequest[];
  description?: string;
  features: UnitFeature[];
  utilities: UnitUtility[];
  createdAt: string;
  updatedAt: string;
}

export interface UnitFloorPlan {
  id: number;
  name: string;
  imageUrl: string;
  description?: string;
  area: number;
}

export interface UnitAmenity {
  id: number;
  name: string;
  category: string;
  description?: string;
}

export interface UnitFeature {
  id: number;
  name: string;
  category: string;
  value?: string;
}

export interface UnitUtility {
  id: number;
  type: UtilityType;
  includedInRent: boolean;
  provider?: string;
  cost?: number;
}

export type UnitType = 
  | 'studio'
  | '1bed_1bath'
  | '2bed_1bath'
  | '2bed_2bath'
  | '3bed_2bath'
  | '3bed_3bath'
  | '4bed_plus'
  | 'penthouse'
  | 'loft'
  | 'custom';

export type UnitStatus = 
  | 'available'
  | 'occupied'
  | 'maintenance'
  | 'renovating'
  | 'pending_lease'
  | 'unavailable';

export type UtilityType = 
  | 'electricity'
  | 'gas'
  | 'water'
  | 'sewer'
  | 'trash'
  | 'internet'
  | 'cable'
  | 'parking'
  | 'storage';

export interface Lease {
  id: number;
  unitId: number;
  tenant: Tenant;
  startDate: string;
  endDate: string;
  rent: number;
  deposit: number;
  status: LeaseStatus;
  terms: LeaseTerms;
  documents: PropertyDocument[];
  payments: Payment[];
  createdAt: string;
  updatedAt: string;
}

export interface LeaseTerms {
  duration: number; // in months
  renewalOption: boolean;
  petPolicy: PetPolicy;
  lateFeePortion: number;
  lateFeeAmount: number;
  earlyTerminationFee?: number;
  specialTerms?: string;
}

export interface PetPolicy {
  allowed: boolean;
  deposit?: number;
  monthlyFee?: number;
  restrictions?: string;
  maxPets?: number;
}

export type LeaseStatus = 
  | 'draft'
  | 'pending'
  | 'active'
  | 'expired'
  | 'terminated'
  | 'renewed';

export interface Payment {
  id: number;
  leaseId: number;
  amount: number;
  type: PaymentType;
  status: PaymentStatus;
  dueDate: string;
  paidDate?: string;
  method?: PaymentMethod;
  reference?: string;
  createdAt: string;
  updatedAt: string;
}

export type PaymentType = 
  | 'rent'
  | 'deposit'
  | 'late_fee'
  | 'pet_fee'
  | 'utility'
  | 'maintenance'
  | 'other';

export type PaymentStatus = 
  | 'pending'
  | 'paid'
  | 'overdue'
  | 'partial'
  | 'refunded'
  | 'cancelled';

export type PaymentMethod = 
  | 'credit_card'
  | 'bank_transfer'
  | 'check'
  | 'cash'
  | 'online'
  | 'auto_pay'
  | 'ach'
  | 'wire_transfer'
  | 'paypal'
  | 'stripe'
  | 'plaid';

// 🟢 WORKING: Enhanced Financial Management Types

// Transaction Management Types
export interface Transaction {
  id: number;
  accountId: number;
  type: TransactionType;
  category: string;
  subcategory?: string;
  amount: number;
  description: string;
  date: string;
  reference?: string;
  vendor?: string;
  propertyId?: number;
  unitId?: number;
  leaseId?: number;
  invoiceId?: number;
  receiptUrl?: string;
  tags?: string[];
  isReconciled: boolean;
  isRecurring: boolean;
  recurringTransactionId?: number;
  taxDeductible: boolean;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: User;
}

export type TransactionType = 
  | 'income'
  | 'expense'
  | 'transfer'
  | 'deposit'
  | 'withdrawal'
  | 'fee'
  | 'refund'
  | 'adjustment';

export interface TransactionSearchParams {
  accountId?: number;
  type?: TransactionType;
  category?: string;
  propertyId?: number;
  dateFrom?: string;
  dateTo?: string;
  amountMin?: number;
  amountMax?: number;
  isReconciled?: boolean;
  taxDeductible?: boolean;
  search?: string;
  page?: number;
  pageSize?: number;
  ordering?: string;
}

// Enhanced Invoice Types
export interface Invoice {
  id: number;
  invoiceNumber: string;
  type: InvoiceType;
  status: InvoiceStatus;
  propertyId: number;
  property: Property;
  tenantId?: number;
  tenant?: User;
  vendorId?: number;
  vendor?: Vendor;
  leaseId?: number;
  lease?: Lease;
  issueDate: string;
  dueDate: string;
  paidDate?: string;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  amountPaid: number;
  amountDue: number;
  items: InvoiceItem[];
  notes?: string;
  terms?: string;
  paymentTerms: PaymentTerms;
  isRecurring: boolean;
  recurringSchedule?: RecurringSchedule;
  lastSentDate?: string;
  remindersSent: number;
  attachments: InvoiceAttachment[];
  payments: InvoicePayment[];
  createdAt: string;
  updatedAt: string;
  createdBy: User;
}

export type InvoiceType = 
  | 'rent'
  | 'utilities'
  | 'maintenance'
  | 'late_fee'
  | 'deposit'
  | 'vendor'
  | 'service'
  | 'other';

export type InvoiceStatus = 
  | 'draft'
  | 'sent'
  | 'viewed'
  | 'paid'
  | 'partial'
  | 'overdue'
  | 'cancelled'
  | 'refunded';

export interface InvoiceItem {
  id: number;
  description: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  taxRate: number;
  taxAmount: number;
}

export interface InvoiceAttachment {
  id: number;
  fileName: string;
  fileUrl: string;
  fileSize: number;
  uploadedAt: string;
}

export interface InvoicePayment {
  id: number;
  amount: number;
  method: PaymentMethod;
  reference?: string;
  paidAt: string;
  notes?: string;
}

export interface InvoiceCreateRequest {
  type: InvoiceType;
  propertyId: number;
  tenantId?: number;
  vendorId?: number;
  leaseId?: number;
  dueDate: string;
  items: Omit<InvoiceItem, 'id'>[];
  notes?: string;
  terms?: string;
  paymentTerms: PaymentTerms;
  isRecurring?: boolean;
  recurringSchedule?: RecurringSchedule;
}

export interface InvoiceSearchParams {
  status?: InvoiceStatus;
  type?: InvoiceType;
  propertyId?: number;
  tenantId?: number;
  vendorId?: number;
  dateFrom?: string;
  dateTo?: string;
  amountMin?: number;
  amountMax?: number;
  isOverdue?: boolean;
  search?: string;
  page?: number;
  pageSize?: number;
  ordering?: string;
}

// Expense Management Types
export interface Expense {
  id: number;
  type: ExpenseType;
  category: ExpenseCategory;
  subcategory?: string;
  amount: number;
  description: string;
  date: string;
  vendor?: Vendor;
  propertyId?: number;
  property?: Property;
  unitId?: number;
  unit?: Unit;
  invoiceId?: number;
  receiptUrl?: string;
  approvalStatus: ApprovalStatus;
  approvedBy?: User;
  approvedAt?: string;
  budgetId?: number;
  budgetCategory?: string;
  isRecurring: boolean;
  recurringExpenseId?: number;
  taxDeductible: boolean;
  reimbursable: boolean;
  notes?: string;
  tags?: string[];
  createdAt: string;
  updatedAt: string;
  createdBy: User;
}

export type ExpenseType = 
  | 'maintenance'
  | 'utilities'
  | 'marketing'
  | 'professional_services'
  | 'insurance'
  | 'taxes'
  | 'management_fees'
  | 'supplies'
  | 'capital_improvement'
  | 'other';

export type ExpenseCategory = 
  | 'operating'
  | 'capital'
  | 'administrative'
  | 'marketing'
  | 'legal'
  | 'financial';

export type ApprovalStatus = 
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'requires_review';

export interface ExpenseCreateRequest {
  type: ExpenseType;
  category: ExpenseCategory;
  subcategory?: string;
  amount: number;
  description: string;
  date: string;
  vendorId?: number;
  propertyId?: number;
  unitId?: number;
  budgetId?: number;
  budgetCategory?: string;
  isRecurring?: boolean;
  taxDeductible?: boolean;
  reimbursable?: boolean;
  notes?: string;
  tags?: string[];
}

export interface ExpenseSearchParams {
  type?: ExpenseType;
  category?: ExpenseCategory;
  approvalStatus?: ApprovalStatus;
  propertyId?: number;
  vendorId?: number;
  dateFrom?: string;
  dateTo?: string;
  amountMin?: number;
  amountMax?: number;
  taxDeductible?: boolean;
  search?: string;
  page?: number;
  pageSize?: number;
  ordering?: string;
}

// Budget Management Types
export interface Budget {
  id: number;
  name: string;
  description?: string;
  year: number;
  period: BudgetPeriod;
  type: BudgetType;
  status: BudgetStatus;
  propertyId?: number;
  property?: Property;
  totalBudget: number;
  totalActual: number;
  totalVariance: number;
  categories: BudgetCategory[];
  approvedBy?: User;
  approvedAt?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: User;
}

export type BudgetPeriod = 'monthly' | 'quarterly' | 'annual';
export type BudgetType = 'operating' | 'capital' | 'cash_flow';
export type BudgetStatus = 'draft' | 'active' | 'approved' | 'archived';

export interface BudgetCategory {
  id: number;
  name: string;
  budgetedAmount: number;
  actualAmount: number;
  variance: number;
  variancePercent: number;
  subcategories?: BudgetSubcategory[];
}

export interface BudgetSubcategory {
  id: number;
  name: string;
  budgetedAmount: number;
  actualAmount: number;
  variance: number;
  variancePercent: number;
}

export interface BudgetCreateRequest {
  name: string;
  description?: string;
  year: number;
  period: BudgetPeriod;
  type: BudgetType;
  propertyId?: number;
  categories: Omit<BudgetCategory, 'id' | 'actualAmount' | 'variance' | 'variancePercent'>[];
  notes?: string;
}

export interface BudgetAnalysis {
  totalBudget: number;
  totalActual: number;
  totalVariance: number;
  variancePercent: number;
  categoryAnalysis: BudgetCategoryAnalysis[];
  monthlyBreakdown: MonthlyBudgetData[];
  projections: BudgetProjection[];
  alerts: BudgetAlert[];
}

export interface BudgetCategoryAnalysis {
  category: string;
  budgeted: number;
  actual: number;
  variance: number;
  variancePercent: number;
  trend: 'up' | 'down' | 'stable';
  isOverBudget: boolean;
}

export interface MonthlyBudgetData {
  month: string;
  budgeted: number;
  actual: number;
  variance: number;
}

export interface BudgetProjection {
  category: string;
  currentMonth: number;
  projectedYear: number;
  confidence: number;
}

export interface BudgetAlert {
  type: 'over_budget' | 'approaching_limit' | 'variance_high';
  category: string;
  message: string;
  severity: 'low' | 'medium' | 'high';
  amount?: number;
}

// Bank Account & Reconciliation Types
export interface BankAccount {
  id: number;
  name: string;
  accountType: BankAccountType;
  accountNumber: string;
  routingNumber?: string;
  bankName: string;
  currentBalance: number;
  availableBalance: number;
  isActive: boolean;
  isPrimary: boolean;
  lastSyncDate?: string;
  autoSync: boolean;
  plaidAccountId?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type BankAccountType = 
  | 'checking'
  | 'savings'
  | 'money_market'
  | 'business_checking'
  | 'business_savings';

export interface BankAccountCreateRequest {
  name: string;
  accountType: BankAccountType;
  accountNumber: string;
  routingNumber?: string;
  bankName: string;
  initialBalance: number;
  isPrimary?: boolean;
  autoSync?: boolean;
  notes?: string;
}

export interface ReconciliationData {
  accountId: number;
  statementDate: string;
  statementBalance: number;
  bookBalance: number;
  difference: number;
  reconciledTransactions: Transaction[];
  unmatchedTransactions: Transaction[];
  missingTransactions: MissingTransaction[];
  status: ReconciliationStatus;
  notes?: string;
}

export type ReconciliationStatus = 
  | 'in_progress'
  | 'completed'
  | 'needs_attention'
  | 'discrepancy_found';

export interface MissingTransaction {
  id: string;
  date: string;
  amount: number;
  description: string;
  type: TransactionType;
  matched?: boolean;
}

// Payment Processing Types
export interface PaymentProcessingRequest {
  amount: number;
  currency: string;
  paymentMethod: PaymentMethod;
  customerId?: string;
  propertyId?: number;
  leaseId?: number;
  invoiceId?: number;
  description?: string;
  metadata?: Record<string, any>;
  autoCapture?: boolean;
  savePaymentMethod?: boolean;
  returnUrl?: string;
}

export interface RecurringSchedule {
  frequency: RecurringFrequency;
  interval: number;
  dayOfMonth?: number;
  dayOfWeek?: number;
  endDate?: string;
  maxOccurrences?: number;
}

export type RecurringFrequency = 
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'quarterly'
  | 'annually';

// Financial Reporting Types
export interface FinancialReport {
  id: number;
  name: string;
  type: ReportType;
  description?: string;
  parameters: ReportParameters;
  data: any;
  generatedAt: string;
  generatedBy: User;
  isScheduled: boolean;
  schedule?: ReportSchedule;
  recipients?: string[];
}

export type ReportType = 
  | 'profit_loss'
  | 'cash_flow'
  | 'balance_sheet'
  | 'property_performance'
  | 'rent_roll'
  | 'expense_summary'
  | 'budget_variance'
  | 'tax_summary'
  | 'custom';

export interface ReportParameters {
  dateFrom: string;
  dateTo: string;
  propertyIds?: number[];
  includeUnits?: boolean;
  groupBy?: string;
  compareToLastPeriod?: boolean;
  includeBudget?: boolean;
}

export interface ReportGenerationRequest {
  name: string;
  type: ReportType;
  parameters: ReportParameters;
  saveReport?: boolean;
  emailRecipients?: string[];
}

export interface ReportSchedule {
  frequency: RecurringFrequency;
  dayOfMonth?: number;
  dayOfWeek?: number;
  time: string;
  timezone: string;
  isActive: boolean;
}

// Dashboard Data Types
export interface FinancialDashboardData {
  summary: FinancialSummary;
  revenueChart: ChartData;
  expenseChart: ChartData;
  cashFlowChart: ChartData;
  propertyPerformance: PropertyPerformanceData[];
  recentTransactions: Transaction[];
  upcomingPayments: Payment[];
  overdueInvoices: Invoice[];
  budgetAlerts: BudgetAlert[];
  kpis: FinancialKPI[];
}

export interface FinancialSummary {
  totalRevenue: number;
  totalExpenses: number;
  netIncome: number;
  cashOnHand: number;
  accountsReceivable: number;
  accountsPayable: number;
  occupancyRate: number;
  collectionRate: number;
  averageRent: number;
  totalProperties: number;
}

export interface FinancialKPI {
  name: string;
  value: number;
  change: number;
  changePercent: number;
  trend: 'up' | 'down' | 'stable';
  period: string;
}

export interface PropertyPerformanceData {
  propertyId: number;
  propertyName: string;
  revenue: number;
  expenses: number;
  netIncome: number;
  occupancyRate: number;
  roa: number; // Return on Assets
  roi: number; // Return on Investment
}

export interface ChartData {
  labels: string[];
  datasets: ChartDataset[];
}

export interface ChartDataset {
  label: string;
  data: number[];
  backgroundColor?: string | string[];
  borderColor?: string | string[];
  borderWidth?: number;
  fill?: boolean;
  tension?: number;
}

// Cash Flow Types
export interface CashFlowData {
  period: string;
  operatingCashFlow: CashFlowItem[];
  investingCashFlow: CashFlowItem[];
  financingCashFlow: CashFlowItem[];
  netCashFlow: number;
  beginningCash: number;
  endingCash: number;
}

export interface CashFlowItem {
  category: string;
  amount: number;
  subcategories?: CashFlowSubItem[];
}

export interface CashFlowSubItem {
  name: string;
  amount: number;
}

// P&L Types
export interface ProfitLossData {
  period: string;
  revenue: ProfitLossSection;
  expenses: ProfitLossSection;
  netIncome: number;
  grossProfit: number;
  operatingIncome: number;
  margins: ProfitLossMargins;
}

export interface ProfitLossSection {
  total: number;
  categories: ProfitLossCategory[];
}

export interface ProfitLossCategory {
  name: string;
  amount: number;
  percentage: number;
  subcategories?: ProfitLossSubCategory[];
}

export interface ProfitLossSubCategory {
  name: string;
  amount: number;
  percentage: number;
}

export interface ProfitLossMargins {
  grossMargin: number;
  operatingMargin: number;
  netMargin: number;
}

// Tax Reporting Types
export interface TaxReportData {
  year: number;
  properties: PropertyTaxData[];
  summary: TaxSummary;
  form1099Data: Form1099Data[];
  depreciationSchedule: DepreciationItem[];
  deductibleExpenses: TaxDeductibleExpense[];
}

export interface PropertyTaxData {
  propertyId: number;
  propertyName: string;
  rentalIncome: number;
  expenses: number;
  depreciation: number;
  netIncome: number;
}

export interface TaxSummary {
  totalRentalIncome: number;
  totalDeductions: number;
  totalDepreciation: number;
  netRentalIncome: number;
  estimatedTaxLiability: number;
}

export interface Form1099Data {
  recipientName: string;
  recipientTin: string;
  amount: number;
  type: string;
  propertyId: number;
}

export interface DepreciationItem {
  propertyId: number;
  propertyName: string;
  costBasis: number;
  depreciationMethod: string;
  usefulLife: number;
  currentYearDepreciation: number;
  accumulatedDepreciation: number;
}

export interface TaxDeductibleExpense {
  category: string;
  amount: number;
  description: string;
  propertyId?: number;
}

// Financial Metrics Types
export interface FinancialMetrics {
  profitability: ProfitabilityMetrics;
  liquidity: LiquidityMetrics;
  efficiency: EfficiencyMetrics;
  leverage: LeverageMetrics;
  valuation: ValuationMetrics;
}

export interface ProfitabilityMetrics {
  grossProfitMargin: number;
  netProfitMargin: number;
  returnOnAssets: number;
  returnOnEquity: number;
  cashOnCashReturn: number;
}

export interface LiquidityMetrics {
  currentRatio: number;
  quickRatio: number;
  cashRatio: number;
  operatingCashFlowRatio: number;
}

export interface EfficiencyMetrics {
  assetTurnover: number;
  receivablesTurnover: number;
  inventoryTurnover: number;
  operatingExpenseRatio: number;
}

export interface LeverageMetrics {
  debtToAssets: number;
  debtToEquity: number;
  interestCoverageRatio: number;
  debtServiceCoverageRatio: number;
}

export interface ValuationMetrics {
  priceToBook: number;
  priceToEarnings: number;
  enterpriseValue: number;
  capRate: number;
}

export interface MaintenanceRequest {
  id: number;
  propertyId: number;
  unitId?: number;
  title: string;
  description: string;
  category: MaintenanceCategory;
  priority: MaintenancePriority;
  status: MaintenanceStatus;
  requestedBy: User;
  assignedTo?: User;
  vendor?: Vendor;
  estimatedCost?: number;
  actualCost?: number;
  scheduledDate?: string;
  completedDate?: string;
  images: PropertyImage[];
  notes: MaintenanceNote[];
  createdAt: string;
  updatedAt: string;
}

export interface MaintenanceNote {
  id: number;
  content: string;
  createdBy: User;
  createdAt: string;
  isPublic: boolean;
}

export interface Vendor {
  id: number;
  name: string;
  email: string;
  phone: string;
  specialties: string[];
  rating?: number;
  isActive: boolean;
}

export type MaintenanceCategory = 
  | 'plumbing'
  | 'electrical'
  | 'hvac'
  | 'appliances'
  | 'flooring'
  | 'painting'
  | 'roofing'
  | 'windows'
  | 'doors'
  | 'exterior'
  | 'landscaping'
  | 'pest_control'
  | 'security'
  | 'other';

export type MaintenancePriority = 
  | 'low'
  | 'medium'
  | 'high'
  | 'urgent'
  | 'emergency';

export type MaintenanceStatus = 
  | 'submitted'
  | 'acknowledged'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'on_hold';

export type DocumentType = 
  | 'lease'
  | 'insurance'
  | 'deed'
  | 'tax_document'
  | 'inspection_report'
  | 'certificate'
  | 'financial_statement'
  | 'maintenance_record'
  | 'photo'
  | 'floor_plan'
  | 'contract'
  | 'invoice'
  | 'receipt'
  | 'other';

export interface ApiResponse<T = any> {
  data: T;
  message?: string;
  status: number;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface ApiError {
  message: string;
  status: number;
  details?: Record<string, string[]>;
}

export interface LoadingState {
  isLoading: boolean;
  error: string | null;
}

// Navigation and UI types
export interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType;
  path: string;
  children?: NavItem[];
}

export interface Theme {
  mode: 'light' | 'dark';
}

// Form validation types
export interface ValidationError {
  field: string;
  message: string;
}

export interface FormState<T> {
  data: T;
  errors: ValidationError[];
  isSubmitting: boolean;
  isDirty: boolean;
}

// User management types
export interface UserInvitation {
  id: number;
  email: string;
  role: UserRole;
  status: InvitationStatus;
  invitedBy: string;
  invitedAt: string;
  expiresAt: string;
  tenant?: Tenant;
}

export type InvitationStatus = 'pending' | 'accepted' | 'expired' | 'cancelled';

export interface PasswordChangeData {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface InviteUserData {
  email: string;
  role: UserRole;
  firstName?: string;
  lastName?: string;
  message?: string;
}

// Audit trail types
export interface AuditEntry {
  id: number;
  user: User;
  action: string;
  resourceType: string;
  resourceId?: number;
  details: Record<string, any>;
  ipAddress: string;
  userAgent: string;
  timestamp: string;
}

// Permission types for RBAC
export interface Permission {
  id: string;
  name: string;
  description: string;
  resource: string;
  action: PermissionAction;
}

export type PermissionAction = 'create' | 'read' | 'update' | 'delete' | 'manage';

export interface RolePermissions {
  [key: string]: Permission[];
}

// Settings types
export interface UserSettings {
  profile: ProfileSettings;
  preferences: UserPreferences;
  notifications: NotificationPreferences;
  security: SecuritySettings;
}

export interface ProfileSettings {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  avatar?: File | string;
}

export interface SecuritySettings {
  twoFactorEnabled: boolean;
  sessionTimeout: number;
  passwordLastChanged: string;
}

// 🟢 WORKING: Property management API types
export interface PropertyFilters {
  search?: string;
  propertyType?: PropertyType[];
  status?: PropertyStatus[];
  minPrice?: number;
  maxPrice?: number;
  minUnits?: number;
  maxUnits?: number;
  minArea?: number;
  maxArea?: number;
  yearBuiltMin?: number;
  yearBuiltMax?: number;
  city?: string[];
  state?: string[];
  amenities?: number[];
  manager?: number[];
  owner?: number[];
  occupancyRateMin?: number;
  occupancyRateMax?: number;
  roiMin?: number;
  roiMax?: number;
}

export interface PropertySortOptions {
  field: keyof Property | 'occupancyRate' | 'roi' | 'totalRevenue';
  direction: 'asc' | 'desc';
}

export interface PropertyListRequest {
  page?: number;
  pageSize?: number;
  filters?: PropertyFilters;
  sort?: PropertySortOptions;
  includeUnits?: boolean;
  includeFinancials?: boolean;
  includeImages?: boolean;
}

export interface PropertyAnalytics {
  propertyId: number;
  timeRange: AnalyticsTimeRange;
  revenue: AnalyticsDataPoint[];
  expenses: AnalyticsDataPoint[];
  occupancyRate: AnalyticsDataPoint[];
  maintenanceCosts: AnalyticsDataPoint[];
  roi: AnalyticsDataPoint[];
  unitTurnover: AnalyticsDataPoint[];
  averageRent: AnalyticsDataPoint[];
  summary: AnalyticsSummary;
}

export interface AnalyticsDataPoint {
  date: string;
  value: number;
  label?: string;
}

export interface AnalyticsSummary {
  totalRevenue: number;
  totalExpenses: number;
  netIncome: number;
  roi: number;
  occupancyRate: number;
  maintenanceCosts: number;
  averageRent: number;
  unitTurnover: number;
  lastUpdated: string;
}

export type AnalyticsTimeRange = 
  | 'last_7_days'
  | 'last_30_days'
  | 'last_90_days'
  | 'last_6_months'
  | 'last_year'
  | 'year_to_date'
  | 'custom';

export interface BulkPropertyAction {
  action: BulkActionType;
  propertyIds: number[];
  params?: Record<string, any>;
}

export type BulkActionType = 
  | 'delete'
  | 'activate'
  | 'deactivate'
  | 'change_status'
  | 'assign_manager'
  | 'update_amenities'
  | 'export_data';

export interface ExportOptions {
  format: 'csv' | 'pdf' | 'excel';
  fields: string[];
  filters?: PropertyFilters;
  includeUnits?: boolean;
  includeFinancials?: boolean;
}

export interface SavedSearch {
  id: number;
  name: string;
  filters: PropertyFilters;
  sort: PropertySortOptions;
  createdBy: User;
  createdAt: string;
  isPublic: boolean;
  useCount: number;
  lastUsed: string;
}

export interface PropertyCreateRequest {
  name: string;
  description?: string;
  address: PropertyAddress;
  propertyType: PropertyType;
  totalUnits: number;
  totalArea: number;
  lotSize?: number;
  yearBuilt: number;
  amenities?: number[];
  ownerId?: number;
  managerId?: number;
  images?: File[];
}

export interface PropertyUpdateRequest extends Partial<PropertyCreateRequest> {
  id: number;
  status?: PropertyStatus;
  isActive?: boolean;
}

export interface UnitCreateRequest {
  propertyId: number;
  unitNumber: string;
  unitType: UnitType;
  bedrooms: number;
  bathrooms: number;
  area: number;
  rent: number;
  deposit: number;
  availableDate?: string;
  description?: string;
  floorPlanId?: number;
  amenities?: number[];
  features?: Array<{ name: string; category: string; value?: string }>;
  utilities?: Array<{ type: UtilityType; includedInRent: boolean; provider?: string; cost?: number }>;
  images?: File[];
}

export interface UnitUpdateRequest extends Partial<UnitCreateRequest> {
  id: number;
  status?: UnitStatus;
}

export interface MaintenanceRequestCreate {
  propertyId: number;
  unitId?: number;
  title: string;
  description: string;
  category: MaintenanceCategory;
  priority: MaintenancePriority;
  images?: File[];
}

export interface MaintenanceRequestUpdate extends Partial<MaintenanceRequestCreate> {
  id: number;
  status?: MaintenanceStatus;
  assignedToId?: number;
  vendorId?: number;
  estimatedCost?: number;
  actualCost?: number;
  scheduledDate?: string;
  completedDate?: string;
}

export interface DocumentUploadRequest {
  propertyId: number;
  name: string;
  type: DocumentType;
  file: File;
  isPublic?: boolean;
  expiresAt?: string;
}

export interface PropertyPortfolioSummary {
  totalProperties: number;
  totalUnits: number;
  occupiedUnits: number;
  availableUnits: number;
  maintenanceUnits: number;
  totalRevenue: number;
  totalExpenses: number;
  netIncome: number;
  averageOccupancyRate: number;
  averageRoi: number;
  topPerformingProperties: Property[];
  recentMaintenanceRequests: MaintenanceRequest[];
  upcomingLeaseExpirations: Lease[];
  lastUpdated: string;
}

// 🟢 WORKING: Enhanced lease management types

export interface LeaseApplication {
  id: number;
  propertyId: number;
  unitId: number;
  applicantInfo: ApplicantInfo;
  status: ApplicationStatus;
  submittedAt: string;
  reviewedAt?: string;
  reviewedBy?: User;
  creditScore?: number;
  monthlyIncome: number;
  employmentInfo: EmploymentInfo;
  references: Reference[];
  documents: ApplicationDocument[];
  notes: ApplicationNote[];
  decision?: ApplicationDecision;
  createdAt: string;
  updatedAt: string;
}

export interface ApplicantInfo {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  dateOfBirth: string;
  socialSecurityNumber?: string;
  currentAddress: PropertyAddress;
  emergencyContact: EmergencyContact;
  pets: PetInfo[];
  vehicles: VehicleInfo[];
}

export interface EmploymentInfo {
  employer: string;
  position: string;
  monthlyIncome: number;
  startDate: string;
  isCurrentJob: boolean;
  supervisorName?: string;
  supervisorPhone?: string;
  employerAddress: PropertyAddress;
}

export interface Reference {
  id: number;
  name: string;
  email: string;
  phone: string;
  relationship: ReferenceType;
  contactedAt?: string;
  response?: string;
  rating?: number;
}

export interface EmergencyContact {
  name: string;
  phone: string;
  email: string;
  relationship: string;
}

export interface PetInfo {
  type: string;
  breed: string;
  name: string;
  age: number;
  weight: number;
  vaccinated: boolean;
  neutered: boolean;
}

export interface VehicleInfo {
  make: string;
  model: string;
  year: number;
  color: string;
  licensePlate: string;
}

export interface ApplicationDocument {
  id: number;
  type: ApplicationDocumentType;
  name: string;
  fileUrl: string;
  fileSize: number;
  uploadedAt: string;
  isRequired: boolean;
  isVerified: boolean;
}

export interface ApplicationNote {
  id: number;
  content: string;
  createdBy: User;
  createdAt: string;
  isInternal: boolean;
}

export interface ApplicationDecision {
  approved: boolean;
  reason?: string;
  conditions?: string[];
  alternativeOffers?: AlternativeOffer[];
  decisionDate: string;
}

export interface AlternativeOffer {
  unitId: number;
  rent: number;
  deposit: number;
  availableDate: string;
  notes?: string;
}

export type ApplicationStatus = 
  | 'draft'
  | 'submitted'
  | 'under_review'
  | 'credit_check'
  | 'reference_check'
  | 'approved'
  | 'rejected'
  | 'withdrawn'
  | 'expired';

export type ApplicationDocumentType =
  | 'id_document'
  | 'pay_stub'
  | 'bank_statement'
  | 'employment_letter'
  | 'tax_return'
  | 'credit_report'
  | 'rental_history'
  | 'reference_letter'
  | 'pet_vaccination'
  | 'vehicle_registration'
  | 'other';

export type ReferenceType = 
  | 'previous_landlord'
  | 'employer'
  | 'personal'
  | 'professional'
  | 'character';

export interface LeaseTemplate {
  id: number;
  name: string;
  description?: string;
  propertyType: PropertyType;
  jurisdiction: string;
  clauses: LeaseClause[];
  variables: LeaseVariable[];
  isActive: boolean;
  version: string;
  createdBy: User;
  createdAt: string;
  updatedAt: string;
}

export interface LeaseClause {
  id: number;
  title: string;
  content: string;
  category: ClauseCategory;
  isRequired: boolean;
  isCustomizable: boolean;
  order: number;
  variables: string[];
}

export interface LeaseVariable {
  name: string;
  type: VariableType;
  label: string;
  description: string;
  defaultValue?: string;
  options?: string[];
  isRequired: boolean;
  validation?: ValidationRule;
}

export interface ValidationRule {
  type: 'number' | 'date' | 'text' | 'email' | 'phone';
  min?: number;
  max?: number;
  pattern?: string;
  message?: string;
}

export type ClauseCategory =
  | 'term_and_occupancy'
  | 'rent_and_deposits'
  | 'utilities_and_services'
  | 'maintenance_and_repairs'
  | 'property_use'
  | 'pets_and_restrictions'
  | 'termination_and_renewal'
  | 'legal_and_compliance'
  | 'custom';

export type VariableType = 
  | 'text'
  | 'number'
  | 'date'
  | 'currency'
  | 'boolean'
  | 'select'
  | 'multiselect';

export interface LeaseDocument {
  id: number;
  leaseId: number;
  type: LeaseDocumentType;
  name: string;
  fileUrl: string;
  version: number;
  status: DocumentStatus;
  signatures: LeaseSignature[];
  createdAt: string;
  updatedAt: string;
  expiresAt?: string;
}

export interface LeaseSignature {
  id: number;
  signerName: string;
  signerEmail: string;
  signerRole: SignerRole;
  signedAt?: string;
  ipAddress?: string;
  isRequired: boolean;
  signatureImageUrl?: string;
}

export type LeaseDocumentType =
  | 'lease_agreement'
  | 'addendum'
  | 'amendment'
  | 'renewal_offer'
  | 'termination_notice'
  | 'rent_increase_notice'
  | 'violation_notice'
  | 'cure_or_quit_notice'
  | 'move_out_inspection';

export type DocumentStatus =
  | 'draft'
  | 'pending_signatures'
  | 'partially_signed'
  | 'fully_signed'
  | 'expired'
  | 'cancelled';

export type SignerRole = 'tenant' | 'landlord' | 'witness' | 'guarantor';

export interface LeaseRenewal {
  id: number;
  originalLeaseId: number;
  newLeaseId?: number;
  status: RenewalStatus;
  offerDate: string;
  responseDeadline: string;
  newRent: number;
  rentIncrease: number;
  rentIncreasePercentage: number;
  newTermLength: number;
  newStartDate: string;
  newEndDate: string;
  offerTerms?: RenewalTerms;
  tenantResponse?: TenantResponse;
  createdAt: string;
  updatedAt: string;
}

export interface RenewalTerms {
  rentIncrease: number;
  termLength: number;
  specialConditions?: string[];
  amenityChanges?: string[];
  policyUpdates?: string[];
}

export interface TenantResponse {
  decision: RenewalDecision;
  responseDate: string;
  counterOffers?: CounterOffer[];
  notes?: string;
}

export interface CounterOffer {
  type: CounterOfferType;
  proposedValue: string | number;
  reason?: string;
}

export type RenewalStatus =
  | 'pending_offer'
  | 'offer_sent'
  | 'tenant_reviewing'
  | 'accepted'
  | 'rejected'
  | 'counter_offered'
  | 'negotiating'
  | 'expired'
  | 'completed';

export type RenewalDecision = 'accept' | 'reject' | 'counter_offer' | 'request_extension';

export type CounterOfferType = 'rent' | 'term_length' | 'start_date' | 'conditions';

export interface RentPayment extends Payment {
  rentPeriod: RentPeriod;
  lateFees: number;
  discounts: PaymentDiscount[];
  recurringPaymentId?: number;
  nextDueDate?: string;
}

export interface RentPeriod {
  startDate: string;
  endDate: string;
  monthYear: string;
}

export interface PaymentDiscount {
  type: DiscountType;
  amount: number;
  reason: string;
  appliedAt: string;
}

export interface RecurringPayment {
  id: number;
  leaseId: number;
  amount: number;
  frequency: PaymentFrequency;
  nextDueDate: string;
  paymentMethod: PaymentMethod;
  isActive: boolean;
  createdAt: string;
}

export type DiscountType = 'early_payment' | 'senior_citizen' | 'military' | 'loyalty' | 'promotional' | 'custom';

export type PaymentFrequency = 'monthly' | 'quarterly' | 'semi_annual' | 'annual';

export interface PaymentSchedule {
  leaseId: number;
  scheduleItems: PaymentScheduleItem[];
  totalAmount: number;
  totalPaid: number;
  remainingBalance: number;
  nextPaymentDate: string;
  isCompleted: boolean;
}

export interface PaymentScheduleItem {
  id: number;
  dueDate: string;
  amount: number;
  type: PaymentType;
  isPaid: boolean;
  paidDate?: string;
  paidAmount?: number;
  lateFees?: number;
}

export interface LeaseViolation {
  id: number;
  leaseId: number;
  type: ViolationType;
  category: ViolationCategory;
  description: string;
  severity: ViolationSeverity;
  dateOccurred: string;
  dateReported: string;
  reportedBy: User;
  status: ViolationStatus;
  evidence: ViolationEvidence[];
  notices: ViolationNotice[];
  resolution?: ViolationResolution;
  createdAt: string;
  updatedAt: string;
}

export interface ViolationEvidence {
  id: number;
  type: EvidenceType;
  description: string;
  fileUrl?: string;
  collectedAt: string;
  collectedBy: User;
}

export interface ViolationNotice {
  id: number;
  type: NoticeType;
  title: string;
  content: string;
  sentDate: string;
  responseDeadline: string;
  deliveryMethod: DeliveryMethod;
  isDelivered: boolean;
  deliveredAt?: string;
  tenantResponse?: string;
  responseDate?: string;
}

export interface ViolationResolution {
  type: ResolutionType;
  description: string;
  resolvedDate: string;
  resolvedBy: User;
  followUpRequired: boolean;
  followUpDate?: string;
  cost?: number;
}

export type ViolationType =
  | 'lease_breach'
  | 'late_payment'
  | 'noise_complaint'
  | 'unauthorized_pet'
  | 'unauthorized_occupant'
  | 'property_damage'
  | 'illegal_activity'
  | 'health_safety_violation'
  | 'parking_violation'
  | 'maintenance_access_denied'
  | 'other';

export type ViolationCategory = 
  | 'payment'
  | 'occupancy'
  | 'property_use'
  | 'maintenance'
  | 'safety'
  | 'legal'
  | 'other';

export type ViolationSeverity = 'low' | 'medium' | 'high' | 'critical';

export type ViolationStatus =
  | 'reported'
  | 'investigating'
  | 'notice_sent'
  | 'tenant_response_pending'
  | 'in_compliance'
  | 'escalated'
  | 'legal_action'
  | 'resolved'
  | 'dismissed';

export type EvidenceType = 'photo' | 'video' | 'audio' | 'document' | 'witness_statement' | 'other';

export type NoticeType =
  | 'courtesy_notice'
  | 'cure_or_quit'
  | 'pay_or_quit'
  | 'unconditional_quit'
  | 'lease_termination'
  | 'eviction_notice'
  | 'compliance_notice';

export type DeliveryMethod = 'email' | 'certified_mail' | 'hand_delivery' | 'posting' | 'sms';

export type ResolutionType = 'cured' | 'payment_received' | 'lease_terminated' | 'eviction' | 'warning' | 'dismissed';

export interface TenantPortalDashboard {
  lease: Lease;
  unit: Unit;
  property: Property;
  upcomingPayments: RentPayment[];
  paymentHistory: RentPayment[];
  maintenanceRequests: MaintenanceRequest[];
  documents: LeaseDocument[];
  notifications: TenantNotification[];
  renewalOffers: LeaseRenewal[];
}

export interface TenantNotification {
  id: number;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  actionRequired: boolean;
  actionUrl?: string;
  createdAt: string;
  priority: NotificationPriority;
}

export type NotificationType =
  | 'payment_due'
  | 'payment_overdue'
  | 'maintenance_update'
  | 'lease_expiration'
  | 'renewal_offer'
  | 'violation_notice'
  | 'general_announcement'
  | 'document_ready'
  | 'inspection_scheduled';

export type NotificationPriority = 'low' | 'normal' | 'high' | 'urgent';

// Dashboard and Analytics Types
export interface LeaseDashboardData {
  summary: LeaseSummary;
  metrics: LeaseMetrics;
  recentActivity: DashboardActivity[];
  alerts: DashboardAlert[];
  charts: DashboardCharts;
}

export interface LeaseSummary {
  totalLeases: number;
  activeLeases: number;
  expiringLeases: number;
  pendingApplications: number;
  occupancyRate: number;
  averageRent: number;
  totalMonthlyRevenue: number;
  collectionRate: number;
}

export interface LeaseMetrics {
  leasesByStatus: StatusMetric[];
  rentCollection: CollectionMetric[];
  expirationCalendar: ExpirationMetric[];
  applicationStats: ApplicationMetric[];
  violationStats: ViolationMetric[];
}

export interface StatusMetric {
  status: LeaseStatus;
  count: number;
  percentage: number;
}

export interface CollectionMetric {
  month: string;
  collected: number;
  outstanding: number;
  rate: number;
}

export interface ExpirationMetric {
  date: string;
  count: number;
  totalRent: number;
}

export interface ApplicationMetric {
  status: ApplicationStatus;
  count: number;
  averageProcessingTime?: number;
}

export interface ViolationMetric {
  type: ViolationType;
  count: number;
  averageResolutionTime?: number;
}

export interface DashboardActivity {
  id: number;
  type: ActivityType;
  description: string;
  timestamp: string;
  userId?: number;
  propertyId?: number;
  leaseId?: number;
}

export interface DashboardAlert {
  id: number;
  type: AlertType;
  severity: AlertSeverity;
  title: string;
  message: string;
  actionRequired: boolean;
  actionUrl?: string;
  createdAt: string;
}

export interface DashboardCharts {
  occupancyTrend: ChartDataPoint[];
  rentRevenue: ChartDataPoint[];
  applicationFlow: ChartDataPoint[];
  paymentStatus: ChartDataPoint[];
}

export interface ChartDataPoint {
  label: string;
  value: number;
  date?: string;
  metadata?: Record<string, any>;
}

export type ActivityType =
  | 'lease_signed'
  | 'application_submitted'
  | 'payment_received'
  | 'maintenance_request'
  | 'violation_reported'
  | 'lease_expired'
  | 'lease_renewed'
  | 'tenant_moved_in'
  | 'tenant_moved_out';

export type AlertType =
  | 'lease_expiring'
  | 'payment_overdue'
  | 'maintenance_urgent'
  | 'violation_escalated'
  | 'unit_vacant'
  | 'application_pending'
  | 'document_expired'
  | 'inspection_due';

export type AlertSeverity = 'info' | 'warning' | 'error' | 'critical';

// API Request/Response Types
export interface LeaseListRequest {
  page?: number;
  pageSize?: number;
  filters?: LeaseFilters;
  sort?: LeaseSortOptions;
  includeUnit?: boolean;
  includeProperty?: boolean;
  includeTenant?: boolean;
}

export interface LeaseFilters {
  search?: string;
  status?: LeaseStatus[];
  propertyId?: number[];
  unitType?: UnitType[];
  rentMin?: number;
  rentMax?: number;
  startDateFrom?: string;
  startDateTo?: string;
  endDateFrom?: string;
  endDateTo?: string;
  managerId?: number[];
}

export interface LeaseSortOptions {
  field: keyof Lease | 'rent' | 'occupancyRate';
  direction: 'asc' | 'desc';
}

export interface LeaseCreateRequest {
  unitId: number;
  applicationId?: number;
  tenantId?: number;
  startDate: string;
  endDate: string;
  rent: number;
  deposit: number;
  terms: LeaseTerms;
  templateId?: number;
  customClauses?: string[];
}

export interface LeaseUpdateRequest extends Partial<LeaseCreateRequest> {
  id: number;
  status?: LeaseStatus;
}

// 🟢 WORKING: Comprehensive Maintenance & Work Order Types for Phase 5 Sprint 5

export interface WorkOrder {
  id: number;
  requestId?: number;
  propertyId: number;
  unitId?: number;
  title: string;
  description: string;
  category: MaintenanceCategory;
  subcategory?: string;
  priority: MaintenancePriority;
  status: WorkOrderStatus;
  type: WorkOrderType;
  assignedTo?: User;
  vendor?: Vendor;
  technician?: Technician;
  scheduledDate?: string;
  startedDate?: string;
  completedDate?: string;
  estimatedDuration?: number;
  actualDuration?: number;
  estimatedCost?: number;
  actualCost?: number;
  laborCost?: number;
  materialsCost?: number;
  images: MaintenanceImage[];
  attachments: MaintenanceDocument[];
  notes: WorkOrderNote[];
  timeEntries: TimeEntry[];
  materials: MaterialUsage[];
  qualityCheck?: QualityCheck;
  customerSatisfaction?: CustomerSatisfaction;
  createdBy: User;
  createdAt: string;
  updatedAt: string;
  dueDate?: string;
  isEmergency: boolean;
  recurrenceId?: number;
}

export interface MaintenanceRequestDetailed extends MaintenanceRequest {
  tenant?: TenantProfile;
  reportingMethod: ReportingMethod;
  accessInstructions?: string;
  preferredSchedule?: PreferredSchedule;
  contactPreference: ContactPreference;
  workOrders: WorkOrder[];
  followUpRequired: boolean;
  satisfactionRating?: number;
  feedback?: string;
  resolutionSummary?: string;
  costBreakdown?: CostBreakdown;
  timeline: MaintenanceTimeline[];
}

export interface TenantProfile {
  id: number;
  user: User;
  phone?: string;
  preferredContactMethod: ContactPreference;
  emergencyContact?: EmergencyContact;
  accessCodes?: AccessCodes;
  specialInstructions?: string;
}

export interface AccessCodes {
  unitCode?: string;
  buildingCode?: string;
  gateCode?: string;
  parkingCode?: string;
}

export interface VendorDetailed extends Vendor {
  businessType: VendorBusinessType;
  licenseNumber?: string;
  insuranceInfo: InsuranceInfo;
  serviceAreas: string[];
  availability: VendorAvailability;
  pricingStructure: PricingStructure;
  qualifications: VendorQualification[];
  performanceMetrics: VendorMetrics;
  documents: VendorDocument[];
  reviews: VendorReview[];
  contractTerms?: ContractTerms;
  paymentTerms: PaymentTerms;
  communicationPreferences: CommunicationPreferences;
  emergencyContact?: EmergencyContact;
  onboardingStatus: OnboardingStatus;
  lastActiveDate: string;
}

export interface Technician {
  id: number;
  user: User;
  employeeId: string;
  specialties: MaintenanceCategory[];
  certifications: Certification[];
  skillLevel: SkillLevel;
  availability: TechnicianAvailability;
  currentWorkload: number;
  maxWorkload: number;
  vehicleInfo?: VehicleInfo;
  equipment: Equipment[];
  performanceMetrics: TechnicianMetrics;
  isActive: boolean;
  hourlyRate?: number;
  emergencyContact?: EmergencyContact;
}

export interface PreventiveMaintenanceSchedule {
  id: number;
  propertyId: number;
  unitId?: number;
  equipmentId?: number;
  title: string;
  description: string;
  category: MaintenanceCategory;
  frequency: MaintenanceFrequency;
  intervalDays: number;
  seasonality?: SeasonalSettings;
  tasks: PreventiveTask[];
  assignedTo?: User;
  vendor?: Vendor;
  estimatedDuration?: number;
  estimatedCost?: number;
  lastCompleted?: string;
  nextDue: string;
  isActive: boolean;
  priority: MaintenancePriority;
  requiredParts: RequiredPart[];
  safetyRequirements: string[];
  complianceRequirements: ComplianceRequirement[];
  createdAt: string;
  updatedAt: string;
}

export interface InventoryItem {
  id: number;
  name: string;
  description?: string;
  sku: string;
  category: InventoryCategory;
  brand?: string;
  model?: string;
  unitOfMeasure: UnitOfMeasure;
  currentStock: number;
  minStockLevel: number;
  maxStockLevel: number;
  reorderPoint: number;
  unitCost: number;
  averageCost: number;
  totalValue: number;
  supplier: Supplier;
  alternativeSuppliers: Supplier[];
  location: StorageLocation;
  expirationDate?: string;
  batchNumber?: string;
  serialNumbers: string[];
  images: string[];
  specifications: ItemSpecification[];
  isActive: boolean;
  lastRestocked: string;
  usageHistory: UsageRecord[];
  maintenanceSchedule?: InventoryMaintenanceSchedule;
}

export interface MaintenanceAnalytics {
  timeRange: AnalyticsTimeRange;
  summary: MaintenanceSummary;
  workOrderMetrics: WorkOrderMetrics;
  costAnalysis: MaintenanceCostAnalysis;
  performanceMetrics: MaintenancePerformanceMetrics;
  vendorAnalytics: VendorAnalytics;
  inventoryAnalytics: InventoryAnalytics;
  predictiveInsights: PredictiveInsights;
  trends: MaintenanceTrends;
  benchmarks: MaintenanceBenchmarks;
}

// Supporting Types

export type WorkOrderStatus = 
  | 'created'
  | 'scheduled'
  | 'assigned'
  | 'in_progress'
  | 'on_hold'
  | 'completed'
  | 'cancelled'
  | 'closed';

export type WorkOrderType = 
  | 'reactive'
  | 'preventive'
  | 'emergency'
  | 'improvement'
  | 'inspection'
  | 'warranty';

export type ReportingMethod = 
  | 'online_portal'
  | 'mobile_app'
  | 'phone'
  | 'email'
  | 'in_person'
  | 'emergency_hotline';

export type ContactPreference = 'email' | 'phone' | 'sms' | 'app_notification' | 'portal';

export interface PreferredSchedule {
  preferredDays: string[];
  preferredTimeSlots: TimeSlot[];
  unavailableDates: string[];
  specialRequirements?: string;
}

export interface TimeSlot {
  start: string;
  end: string;
  label: string;
}

export interface WorkOrderNote {
  id: number;
  content: string;
  type: NoteType;
  createdBy: User;
  createdAt: string;
  isInternal: boolean;
  attachments: string[];
}

export interface TimeEntry {
  id: number;
  workOrderId: number;
  technician: User;
  startTime: string;
  endTime?: string;
  duration?: number;
  description: string;
  billableHours: number;
  hourlyRate: number;
  totalCost: number;
  isApproved: boolean;
}

export interface MaterialUsage {
  id: number;
  inventoryItemId: number;
  inventoryItem: InventoryItem;
  quantityUsed: number;
  unitCost: number;
  totalCost: number;
  notes?: string;
  returnedQuantity?: number;
}

export interface QualityCheck {
  id: number;
  performedBy: User;
  performedAt: string;
  passed: boolean;
  checklist: QualityCheckItem[];
  notes?: string;
  followUpRequired: boolean;
  photos: string[];
}

export interface CustomerSatisfaction {
  rating: number;
  feedback: string;
  submittedAt: string;
  wouldRecommend: boolean;
  categories: SatisfactionCategory[];
}

export interface MaintenanceImage {
  id: number;
  url: string;
  thumbnail: string;
  title?: string;
  description?: string;
  takenAt: string;
  takenBy: User;
  workOrderId?: number;
  requestId?: number;
  type: ImageType;
}

export interface MaintenanceDocument {
  id: number;
  name: string;
  fileUrl: string;
  fileSize: number;
  mimeType: string;
  uploadedBy: User;
  uploadedAt: string;
  type: MaintenanceDocumentType;
  workOrderId?: number;
  requestId?: number;
}

export interface CostBreakdown {
  laborCost: number;
  materialsCost: number;
  equipmentCost: number;
  vendorCost: number;
  emergencyUpcharge?: number;
  totalCost: number;
  budgetVariance: number;
}

export interface MaintenanceTimeline {
  id: number;
  timestamp: string;
  event: TimelineEventType;
  description: string;
  user: User;
  metadata?: Record<string, any>;
}

export interface InsuranceInfo {
  carrier: string;
  policyNumber: string;
  coverage: number;
  expirationDate: string;
  certificateUrl?: string;
  isActive: boolean;
}

export interface VendorAvailability {
  workingHours: WorkingHours;
  emergencyAvailability: boolean;
  emergencyHours?: WorkingHours;
  blackoutDates: string[];
  responseTime: ResponseTimeCommitment;
}

export interface WorkingHours {
  monday: DayHours;
  tuesday: DayHours;
  wednesday: DayHours;
  thursday: DayHours;
  friday: DayHours;
  saturday: DayHours;
  sunday: DayHours;
}

export interface DayHours {
  isWorking: boolean;
  startTime?: string;
  endTime?: string;
  breakStart?: string;
  breakEnd?: string;
}

export interface PricingStructure {
  type: PricingType;
  hourlyRate?: number;
  flatRateServices: FlatRateService[];
  emergencyMultiplier: number;
  minimumCharge?: number;
  travelFee?: number;
  materialMarkup?: number;
}

export interface VendorQualification {
  type: QualificationType;
  name: string;
  issuingOrganization: string;
  credentialNumber?: string;
  issuedDate: string;
  expirationDate?: string;
  documentUrl?: string;
  isVerified: boolean;
}

export interface VendorMetrics {
  totalWorkOrders: number;
  completedWorkOrders: number;
  averageRating: number;
  totalReviews: number;
  onTimeCompletion: number;
  averageResponseTime: number;
  averageResolutionTime: number;
  repeatCustomerRate: number;
  totalRevenue: number;
  averageInvoiceAmount: number;
  disputedInvoices: number;
  lastPerformanceReview?: string;
}

export interface VendorDocument {
  id: number;
  type: VendorDocumentType;
  name: string;
  fileUrl: string;
  expirationDate?: string;
  isRequired: boolean;
  status: DocumentStatus;
  uploadedAt: string;
}

export interface VendorReview {
  id: number;
  workOrderId: number;
  rating: number;
  review: string;
  reviewedBy: User;
  reviewedAt: string;
  categories: ReviewCategory[];
  isPublic: boolean;
}

export interface ContractTerms {
  startDate: string;
  endDate?: string;
  renewalTerms?: string;
  terminationClause?: string;
  performanceRequirements: string[];
  penaltyClauses: string[];
  exclusiveServices?: MaintenanceCategory[];
}

export interface PaymentTerms {
  method: VendorPaymentMethod;
  schedule: PaymentScheduleType;
  netDays: number;
  discountTerms?: DiscountTerms;
  lateFeePercentage?: number;
  requiresPO: boolean;
}

export interface CommunicationPreferences {
  preferredMethod: ContactPreference;
  workOrderNotifications: boolean;
  paymentNotifications: boolean;
  performanceNotifications: boolean;
  marketingOptIn: boolean;
}

export interface OnboardingStatus {
  status: OnboardingStage;
  completedSteps: string[];
  pendingSteps: string[];
  documents: OnboardingDocument[];
  assignedTo?: User;
  targetCompletionDate?: string;
}

export interface Certification {
  name: string;
  issuingOrganization: string;
  certificationNumber?: string;
  issuedDate: string;
  expirationDate?: string;
  isActive: boolean;
  documentUrl?: string;
}

export interface TechnicianAvailability {
  schedule: WorkingHours;
  vacationDates: string[];
  sickDays: number;
  maxHoursPerWeek: number;
  currentHoursThisWeek: number;
  overtimeApproved: boolean;
}

export interface Equipment {
  id: number;
  name: string;
  type: EquipmentType;
  serialNumber?: string;
  condition: EquipmentCondition;
  lastMaintenance?: string;
  nextMaintenanceDue?: string;
}

export interface TechnicianMetrics {
  totalWorkOrders: number;
  completedWorkOrders: number;
  averageCompletionTime: number;
  qualityScore: number;
  customerSatisfactionScore: number;
  safetyIncidents: number;
  certificationLevel: string;
  yearToDateHours: number;
}

export interface PreventiveTask {
  id: number;
  name: string;
  description: string;
  estimatedTime: number;
  requiredSkills: MaintenanceCategory[];
  requiredTools: string[];
  safetyRequirements: string[];
  checklistItems: TaskChecklistItem[];
  order: number;
  isOptional: boolean;
}

export interface SeasonalSettings {
  seasons: SeasonalSchedule[];
  weatherDependency: boolean;
  temperatureThresholds?: TemperatureRange;
}

export interface SeasonalSchedule {
  season: Season;
  frequency: MaintenanceFrequency;
  adjustedInterval?: number;
  specificMonths?: number[];
}

export interface RequiredPart {
  inventoryItemId?: number;
  name: string;
  quantity: number;
  estimatedCost: number;
  isOptional: boolean;
  alternatives: string[];
}

export interface ComplianceRequirement {
  type: ComplianceType;
  description: string;
  frequency: string;
  lastCompleted?: string;
  nextDue: string;
  responsibleParty: string;
  documentationRequired: boolean;
}

export interface Supplier {
  id: number;
  name: string;
  contactInfo: ContactInfo;
  paymentTerms: SupplierPaymentTerms;
  deliveryInfo: DeliveryInfo;
  catalogUrl?: string;
  discountStructure: DiscountStructure;
  minimumOrder?: number;
  isPreferred: boolean;
  rating: number;
  lastOrderDate?: string;
}

export interface StorageLocation {
  id: number;
  name: string;
  type: LocationType;
  address?: PropertyAddress;
  capacity: number;
  currentUtilization: number;
  climate: ClimateRequirements;
  securityLevel: SecurityLevel;
  accessRestrictions: string[];
}

export interface ItemSpecification {
  name: string;
  value: string;
  unit?: string;
  category: SpecificationCategory;
}

export interface UsageRecord {
  id: number;
  date: string;
  quantityUsed: number;
  workOrderId?: number;
  reason: string;
  cost: number;
  addedBy: User;
}

export interface InventoryMaintenanceSchedule {
  inspectionFrequency: MaintenanceFrequency;
  lastInspection?: string;
  nextInspection: string;
  calibrationRequired: boolean;
  calibrationFrequency?: MaintenanceFrequency;
  lastCalibration?: string;
  nextCalibration?: string;
}

export interface MaintenanceSummary {
  totalWorkOrders: number;
  completedWorkOrders: number;
  pendingWorkOrders: number;
  emergencyWorkOrders: number;
  averageCompletionTime: number;
  totalCost: number;
  budgetUtilization: number;
  customerSatisfactionScore: number;
  firstCallResolutionRate: number;
}

export interface WorkOrderMetrics {
  byStatus: StatusDistribution[];
  byCategory: CategoryMetrics[];
  byPriority: PriorityMetrics[];
  completionTrends: TrendDataPoint[];
  backlogAnalysis: BacklogAnalysis;
  slaCompliance: SLACompliance[];
}

export interface MaintenanceCostAnalysis {
  totalSpend: number;
  laborCosts: number;
  materialCosts: number;
  vendorCosts: number;
  emergencyCosts: number;
  preventiveCosts: number;
  reactiveCosts: number;
  costPerUnit: number;
  costTrends: CostTrendDataPoint[];
  budgetComparison: BudgetComparison;
  costByProperty: PropertyCostBreakdown[];
}

export interface MaintenancePerformanceMetrics {
  averageResponseTime: number;
  averageResolutionTime: number;
  firstTimeFixRate: number;
  reopenRate: number;
  scheduledVsActual: ScheduleVariance;
  resourceUtilization: ResourceUtilization[];
  qualityMetrics: QualityMetrics;
  efficiencyTrends: EfficiencyTrend[];
}

export interface VendorAnalytics {
  totalVendors: number;
  activeVendors: number;
  topPerformingVendors: VendorPerformance[];
  vendorSpend: VendorSpendAnalysis[];
  performanceComparison: VendorComparison[];
  contractStatus: ContractStatusSummary;
}

export interface InventoryAnalytics {
  totalItems: number;
  totalValue: number;
  turnoverRate: number;
  stockoutEvents: number;
  excessStock: ExcessStockItem[];
  reorderAlerts: ReorderAlert[];
  costTrends: InventoryCostTrend[];
  usagePatterns: UsagePattern[];
}

export interface PredictiveInsights {
  equipmentFailurePredictions: FailurePrediction[];
  maintenanceCostForecasts: CostForecast[];
  resourceDemandPredictions: DemandPrediction[];
  seasonalTrends: SeasonalTrend[];
  recommendations: MaintenanceRecommendation[];
}

export interface MaintenanceTrends {
  workOrderVolume: TrendDataPoint[];
  costTrends: TrendDataPoint[];
  performanceTrends: TrendDataPoint[];
  seasonalPatterns: SeasonalPattern[];
  emergencyFrequency: TrendDataPoint[];
}

export interface MaintenanceBenchmarks {
  industryBenchmarks: BenchmarkComparison[];
  historicalComparison: HistoricalBenchmark[];
  portfolioBenchmarks: PortfolioBenchmark[];
  performanceTargets: PerformanceTarget[];
}

// Additional Enums and Supporting Types

export type VendorBusinessType = 'individual' | 'partnership' | 'corporation' | 'llc' | 'nonprofit';

export type SkillLevel = 'apprentice' | 'journeyman' | 'expert' | 'master' | 'specialist';

export type MaintenanceFrequency = 
  | 'daily'
  | 'weekly'
  | 'biweekly'
  | 'monthly'
  | 'quarterly'
  | 'semiannually'
  | 'annually'
  | 'as_needed'
  | 'custom';

export type InventoryCategory = 
  | 'plumbing_supplies'
  | 'electrical_supplies'
  | 'hvac_parts'
  | 'appliance_parts'
  | 'cleaning_supplies'
  | 'safety_equipment'
  | 'tools'
  | 'hardware'
  | 'paint_supplies'
  | 'landscaping_supplies'
  | 'office_supplies'
  | 'other';

export type UnitOfMeasure = 
  | 'each'
  | 'box'
  | 'case'
  | 'gallon'
  | 'liter'
  | 'pound'
  | 'kilogram'
  | 'foot'
  | 'meter'
  | 'square_foot'
  | 'square_meter'
  | 'roll'
  | 'sheet';

export type NoteType = 'general' | 'technical' | 'safety' | 'customer_communication' | 'internal' | 'follow_up';

export type ImageType = 'before' | 'during' | 'after' | 'damage' | 'evidence' | 'reference' | 'progress';

export type MaintenanceDocumentType = 
  | 'work_order'
  | 'invoice'
  | 'receipt'
  | 'warranty'
  | 'manual'
  | 'safety_sheet'
  | 'permit'
  | 'inspection_report'
  | 'photo'
  | 'other';

export type TimelineEventType = 
  | 'created'
  | 'assigned'
  | 'started'
  | 'paused'
  | 'resumed'
  | 'completed'
  | 'cancelled'
  | 'rescheduled'
  | 'note_added'
  | 'status_changed'
  | 'cost_updated';

export type ResponseTimeCommitment = 
  | 'immediate'
  | 'within_1_hour'
  | 'within_2_hours'
  | 'within_4_hours'
  | 'same_day'
  | 'next_day'
  | 'within_48_hours'
  | 'best_effort';

export type PricingType = 'hourly' | 'fixed_price' | 'time_and_materials' | 'cost_plus' | 'unit_pricing';

export type QualificationType = 'license' | 'certification' | 'insurance' | 'education' | 'experience';

export type VendorDocumentType = 'license' | 'insurance' | 'certification' | 'contract' | 'w9' | 'safety_training';

export type VendorPaymentMethod = 'check' | 'ach' | 'wire_transfer' | 'credit_card' | 'online_portal';

export type PaymentScheduleType = 'net_terms' | 'progress_billing' | 'milestone_based' | 'upon_completion';

export type OnboardingStage = 'pending' | 'in_progress' | 'documentation_review' | 'background_check' | 'completed' | 'rejected';

export type EquipmentType = 'power_tool' | 'hand_tool' | 'safety_equipment' | 'measurement_tool' | 'vehicle' | 'other';

export type EquipmentCondition = 'excellent' | 'good' | 'fair' | 'poor' | 'out_of_service';

export type Season = 'spring' | 'summer' | 'fall' | 'winter';

export type ComplianceType = 'safety' | 'environmental' | 'building_code' | 'insurance' | 'regulatory' | 'warranty';

export type LocationType = 'warehouse' | 'storage_room' | 'vehicle' | 'property' | 'vendor';

export type SecurityLevel = 'open' | 'restricted' | 'secure' | 'high_security';

export type SpecificationCategory = 'dimension' | 'material' | 'performance' | 'compatibility' | 'safety' | 'environmental';

// Additional supporting interfaces for metrics and analytics

export interface QualityCheckItem {
  item: string;
  passed: boolean;
  notes?: string;
}

export interface SatisfactionCategory {
  category: string;
  rating: number;
}

export interface FlatRateService {
  serviceName: string;
  price: number;
  description?: string;
  estimatedTime: number;
}

export interface ReviewCategory {
  category: string;
  rating: number;
}

export interface DiscountTerms {
  percentage: number;
  days: number;
  description: string;
}

export interface OnboardingDocument {
  type: string;
  name: string;
  required: boolean;
  status: 'pending' | 'submitted' | 'approved' | 'rejected';
  uploadedAt?: string;
}

export interface TaskChecklistItem {
  item: string;
  completed: boolean;
  notes?: string;
  completedBy?: User;
  completedAt?: string;
}

export interface TemperatureRange {
  min: number;
  max: number;
  unit: 'celsius' | 'fahrenheit';
}

export interface ContactInfo {
  primaryContact: string;
  email: string;
  phone: string;
  alternatePhone?: string;
  address: PropertyAddress;
}

export interface SupplierPaymentTerms {
  method: PaymentMethod;
  netDays: number;
  discountPercent?: number;
  discountDays?: number;
}

export interface DeliveryInfo {
  leadTime: number;
  shippingCost: number;
  freeShippingThreshold?: number;
  deliveryDays: string[];
  expeditedAvailable: boolean;
}

export interface DiscountStructure {
  volumeDiscounts: VolumeDiscount[];
  loyaltyDiscount?: number;
  seasonalDiscounts?: SeasonalDiscount[];
}

export interface VolumeDiscount {
  minQuantity: number;
  discountPercent: number;
}

export interface SeasonalDiscount {
  season: Season;
  discountPercent: number;
  validItems?: string[];
}

export interface ClimateRequirements {
  temperatureControlled: boolean;
  minTemperature?: number;
  maxTemperature?: number;
  humidityControlled: boolean;
  maxHumidity?: number;
  ventilationRequired: boolean;
}

export interface StatusDistribution {
  status: WorkOrderStatus;
  count: number;
  percentage: number;
}

export interface CategoryMetrics {
  category: MaintenanceCategory;
  totalOrders: number;
  averageCost: number;
  averageCompletionTime: number;
  customerSatisfaction: number;
}

export interface PriorityMetrics {
  priority: MaintenancePriority;
  count: number;
  averageResponseTime: number;
  averageResolutionTime: number;
}

export interface TrendDataPoint {
  date: string;
  value: number;
  label?: string;
}

export interface BacklogAnalysis {
  totalBacklog: number;
  backlogByPriority: PriorityBacklog[];
  averageAge: number;
  oldestItem: number;
}

export interface PriorityBacklog {
  priority: MaintenancePriority;
  count: number;
  averageAge: number;
}

export interface SLACompliance {
  metric: string;
  target: number;
  actual: number;
  compliance: number;
}

export interface CostTrendDataPoint {
  date: string;
  laborCost: number;
  materialCost: number;
  vendorCost: number;
  totalCost: number;
}

export interface BudgetComparison {
  budgeted: number;
  actual: number;
  variance: number;
  variancePercent: number;
}

export interface PropertyCostBreakdown {
  propertyId: number;
  propertyName: string;
  totalCost: number;
  costPerUnit: number;
  budgetVariance: number;
}

export interface ScheduleVariance {
  scheduledOnTime: number;
  scheduledEarly: number;
  scheduledLate: number;
  averageVariance: number;
}

export interface ResourceUtilization {
  resourceType: 'technician' | 'vendor' | 'equipment';
  resourceName: string;
  utilizationPercent: number;
  capacity: number;
  currentLoad: number;
}

export interface QualityMetrics {
  defectRate: number;
  reworkRate: number;
  customerComplaintRate: number;
  qualityScore: number;
}

export interface EfficiencyTrend {
  date: string;
  workOrdersCompleted: number;
  averageTime: number;
  resourceHours: number;
  efficiencyScore: number;
}

export interface VendorPerformance {
  vendorId: number;
  vendorName: string;
  totalOrders: number;
  onTimeCompletion: number;
  averageRating: number;
  totalSpend: number;
}

export interface VendorSpendAnalysis {
  vendorId: number;
  vendorName: string;
  totalSpend: number;
  orderCount: number;
  averageOrderValue: number;
  spendTrend: number;
}

export interface VendorComparison {
  metric: string;
  vendors: VendorMetricValue[];
}

export interface VendorMetricValue {
  vendorId: number;
  vendorName: string;
  value: number;
  rank: number;
}

export interface ContractStatusSummary {
  activeContracts: number;
  expiringContracts: number;
  expiredContracts: number;
  pendingRenewals: number;
}

export interface ExcessStockItem {
  itemId: number;
  itemName: string;
  currentStock: number;
  optimalStock: number;
  excessQuantity: number;
  excessValue: number;
}

export interface ReorderAlert {
  itemId: number;
  itemName: string;
  currentStock: number;
  reorderPoint: number;
  suggestedQuantity: number;
  priority: 'low' | 'medium' | 'high' | 'critical';
}

export interface InventoryCostTrend {
  date: string;
  totalValue: number;
  newPurchases: number;
  usage: number;
  variance: number;
}

export interface UsagePattern {
  itemId: number;
  itemName: string;
  averageMonthlyUsage: number;
  seasonalVariation: number;
  trend: 'increasing' | 'decreasing' | 'stable';
}

export interface FailurePrediction {
  equipmentId?: number;
  equipmentName: string;
  failureType: string;
  probability: number;
  predictedDate: string;
  recommendedActions: string[];
}

export interface CostForecast {
  category: MaintenanceCategory;
  currentMonthCost: number;
  forecastedCost: number;
  variance: number;
  confidence: number;
}

export interface DemandPrediction {
  category: MaintenanceCategory;
  predictedDemand: number;
  currentCapacity: number;
  resourceGap: number;
  recommendations: string[];
}

export interface SeasonalTrend {
  category: MaintenanceCategory;
  season: Season;
  averageVolume: number;
  costMultiplier: number;
  resourceRequirement: number;
}

export interface MaintenanceRecommendation {
  type: 'cost_reduction' | 'efficiency_improvement' | 'prevention' | 'resource_optimization';
  title: string;
  description: string;
  expectedBenefit: string;
  implementationCost?: number;
  priority: 'low' | 'medium' | 'high';
}

export interface SeasonalPattern {
  category: MaintenanceCategory;
  patterns: MonthlyPattern[];
}

export interface MonthlyPattern {
  month: number;
  volume: number;
  cost: number;
  averageTime: number;
}

export interface BenchmarkComparison {
  metric: string;
  ourValue: number;
  industryAverage: number;
  bestInClass: number;
  percentile: number;
}

export interface HistoricalBenchmark {
  metric: string;
  currentValue: number;
  previousYear: number;
  twoYearsAgo: number;
  trend: 'improving' | 'declining' | 'stable';
}

export interface PortfolioBenchmark {
  propertyId: number;
  propertyName: string;
  metrics: PropertyMetric[];
  ranking: number;
}

export interface PropertyMetric {
  metric: string;
  value: number;
  rank: number;
  percentile: number;
}

export interface PerformanceTarget {
  metric: string;
  currentValue: number;
  targetValue: number;
  deadline: string;
  progress: number;
}

// API Request/Response Types for Maintenance

export interface MaintenanceListRequest {
  page?: number;
  pageSize?: number;
  filters?: MaintenanceFilters;
  sort?: MaintenanceSortOptions;
  includeProperty?: boolean;
  includeUnit?: boolean;
  includeWorkOrders?: boolean;
}

export interface MaintenanceFilters {
  search?: string;
  status?: MaintenanceStatus[];
  priority?: MaintenancePriority[];
  category?: MaintenanceCategory[];
  propertyId?: number[];
  unitId?: number[];
  assignedTo?: number[];
  vendor?: number[];
  dateFrom?: string;
  dateTo?: string;
  dueDateFrom?: string;
  dueDateTo?: string;
  costMin?: number;
  costMax?: number;
  isEmergency?: boolean;
}

export interface MaintenanceSortOptions {
  field: keyof MaintenanceRequestDetailed | 'priority' | 'dueDate' | 'cost';
  direction: 'asc' | 'desc';
}

export interface WorkOrderCreateRequest {
  requestId?: number;
  propertyId: number;
  unitId?: number;
  title: string;
  description: string;
  category: MaintenanceCategory;
  priority: MaintenancePriority;
  type: WorkOrderType;
  assignedToId?: number;
  vendorId?: number;
  technicianId?: number;
  scheduledDate?: string;
  dueDate?: string;
  estimatedDuration?: number;
  estimatedCost?: number;
  materials?: MaterialUsageRequest[];
  isEmergency?: boolean;
  images?: File[];
}

export interface MaterialUsageRequest {
  inventoryItemId: number;
  quantityUsed: number;
  notes?: string;
}

export interface WorkOrderUpdateRequest extends Partial<WorkOrderCreateRequest> {
  id: number;
  status?: WorkOrderStatus;
  actualCost?: number;
  laborCost?: number;
  materialsCost?: number;
  completedDate?: string;
  qualityCheck?: QualityCheckRequest;
  customerSatisfaction?: CustomerSatisfactionRequest;
}

export interface QualityCheckRequest {
  passed: boolean;
  checklist: { item: string; passed: boolean; notes?: string; }[];
  notes?: string;
  followUpRequired: boolean;
  photos?: File[];
}

export interface CustomerSatisfactionRequest {
  rating: number;
  feedback: string;
  wouldRecommend: boolean;
  categories: { category: string; rating: number; }[];
}

export interface VendorCreateRequest {
  name: string;
  email: string;
  phone: string;
  businessType: VendorBusinessType;
  specialties: string[];
  licenseNumber?: string;
  insuranceInfo: InsuranceInfoRequest;
  serviceAreas: string[];
  availability: VendorAvailabilityRequest;
  pricingStructure: PricingStructureRequest;
  paymentTerms: PaymentTermsRequest;
  communicationPreferences: CommunicationPreferencesRequest;
  emergencyContact?: EmergencyContactRequest;
}

export interface InsuranceInfoRequest {
  carrier: string;
  policyNumber: string;
  coverage: number;
  expirationDate: string;
  certificate?: File;
}

export interface VendorAvailabilityRequest {
  workingHours: WorkingHoursRequest;
  emergencyAvailability: boolean;
  emergencyHours?: WorkingHoursRequest;
  blackoutDates: string[];
  responseTime: ResponseTimeCommitment;
}

export interface WorkingHoursRequest {
  [key: string]: DayHoursRequest;
}

export interface DayHoursRequest {
  isWorking: boolean;
  startTime?: string;
  endTime?: string;
  breakStart?: string;
  breakEnd?: string;
}

export interface PricingStructureRequest {
  type: PricingType;
  hourlyRate?: number;
  flatRateServices: FlatRateServiceRequest[];
  emergencyMultiplier: number;
  minimumCharge?: number;
  travelFee?: number;
  materialMarkup?: number;
}

export interface FlatRateServiceRequest {
  serviceName: string;
  price: number;
  description?: string;
  estimatedTime: number;
}

export interface PaymentTermsRequest {
  method: VendorPaymentMethod;
  schedule: PaymentScheduleType;
  netDays: number;
  discountTerms?: DiscountTermsRequest;
  lateFeePercentage?: number;
  requiresPO: boolean;
}

export interface DiscountTermsRequest {
  percentage: number;
  days: number;
  description: string;
}

export interface CommunicationPreferencesRequest {
  preferredMethod: ContactPreference;
  workOrderNotifications: boolean;
  paymentNotifications: boolean;
  performanceNotifications: boolean;
  marketingOptIn: boolean;
}

export interface EmergencyContactRequest {
  name: string;
  phone: string;
  email: string;
  relationship: string;
}

// Re-export financial types
export * from './financial.types';