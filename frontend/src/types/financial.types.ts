// 🟢 WORKING: Financial type definitions for LeaseMax
import { BaseEntity } from './models';

// Payment Types
export enum PaymentStatus {
  PENDING = 'pending',
  COMPLETED = 'completed',
  FAILED = 'failed',
  REFUNDED = 'refunded',
  CANCELLED = 'cancelled'
}

export enum PaymentMethod {
  BANK_TRANSFER = 'bank',
  CARD = 'card',
  CHECK = 'check',
  CASH = 'cash',
  ACH = 'ach',
  WIRE = 'wire'
}

export interface Payment extends BaseEntity {
  amount: number;
  currency: string;
  status: PaymentStatus;
  method: PaymentMethod;
  reference_number: string;
  description: string;
  tenant_id: string;
  tenant_name?: string;
  property_id: string;
  property_name?: string;
  lease_id?: string;
  invoice_id?: string;
  due_date: string;
  payment_date?: string;
  late_fee?: number;
  notes?: string;
  receipt_url?: string;
  transaction_id?: string;
}

// Invoice Types
export enum InvoiceStatus {
  DRAFT = 'draft',
  SENT = 'sent',
  VIEWED = 'viewed',
  OVERDUE = 'overdue',
  PAID = 'paid',
  PARTIALLY_PAID = 'partially_paid',
  CANCELLED = 'cancelled',
  VOIDED = 'voided'
}

export enum InvoiceType {
  RENT = 'rent',
  LATE_FEE = 'late_fee',
  UTILITIES = 'utilities',
  MAINTENANCE = 'maintenance',
  PARKING = 'parking',
  CLEANING = 'cleaning',
  OTHER = 'other'
}

export interface InvoiceLineItem {
  id: string;
  description: string;
  quantity: number;
  unit_price: number;
  total_amount: number;
  tax_rate?: number;
  tax_amount?: number;
}

export interface Invoice extends BaseEntity {
  invoice_number: string;
  status: InvoiceStatus;
  type: InvoiceType;
  tenant_id: string;
  tenant_name?: string;
  property_id: string;
  property_name?: string;
  lease_id?: string;
  issue_date: string;
  due_date: string;
  subtotal: number;
  tax_amount: number;
  total_amount: number;
  paid_amount: number;
  balance_due: number;
  line_items: InvoiceLineItem[];
  notes?: string;
  terms?: string;
  late_fee_rate?: number;
  recurring?: {
    is_recurring: boolean;
    frequency: 'monthly' | 'quarterly' | 'annually';
    next_invoice_date?: string;
  };
}

// Expense Types
export enum ExpenseStatus {
  DRAFT = 'draft',
  PENDING_APPROVAL = 'pending_approval',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  PAID = 'paid'
}

export enum ExpenseCategory {
  MAINTENANCE = 'maintenance',
  UTILITIES = 'utilities',
  INSURANCE = 'insurance',
  PROPERTY_TAXES = 'property_taxes',
  MANAGEMENT_FEES = 'management_fees',
  LEGAL_PROFESSIONAL = 'legal_professional',
  MARKETING = 'marketing',
  OFFICE_SUPPLIES = 'office_supplies',
  TRAVEL = 'travel',
  EQUIPMENT = 'equipment',
  REPAIRS = 'repairs',
  LANDSCAPING = 'landscaping',
  CLEANING = 'cleaning',
  OTHER = 'other'
}

export interface Expense extends BaseEntity {
  amount: number;
  currency: string;
  category: ExpenseCategory;
  status: ExpenseStatus;
  description: string;
  vendor_id?: string;
  vendor_name?: string;
  property_id?: string;
  property_name?: string;
  expense_date: string;
  due_date?: string;
  payment_date?: string;
  receipt_url?: string;
  invoice_number?: string;
  notes?: string;
  approved_by?: string;
  approval_date?: string;
  recurring?: {
    is_recurring: boolean;
    frequency: 'monthly' | 'quarterly' | 'annually';
    next_expense_date?: string;
  };
}

// Budget Types
export interface BudgetCategory {
  id: string;
  name: string;
  category: ExpenseCategory;
  budgeted_amount: number;
  actual_amount: number;
  variance: number;
  variance_percentage: number;
}

export interface Budget extends BaseEntity {
  name: string;
  year: number;
  total_budgeted_income: number;
  total_actual_income: number;
  total_budgeted_expenses: number;
  total_actual_expenses: number;
  net_budgeted: number;
  net_actual: number;
  property_id?: string;
  property_name?: string;
  categories: BudgetCategory[];
  status: 'draft' | 'approved' | 'active' | 'completed';
}

// Transaction Types
export enum TransactionType {
  INCOME = 'income',
  EXPENSE = 'expense',
  TRANSFER = 'transfer'
}

export interface Transaction extends BaseEntity {
  amount: number;
  currency: string;
  type: TransactionType;
  category: string;
  description: string;
  account_id: string;
  account_name: string;
  reference_number?: string;
  transaction_date: string;
  payment_id?: string;
  invoice_id?: string;
  expense_id?: string;
  tenant_id?: string;
  property_id?: string;
  notes?: string;
}

// Account Types
export enum AccountType {
  CHECKING = 'checking',
  SAVINGS = 'savings',
  CREDIT = 'credit',
  LOAN = 'loan',
  INVESTMENT = 'investment'
}

export interface BankAccount extends BaseEntity {
  account_name: string;
  account_type: AccountType;
  account_number: string;
  bank_name: string;
  routing_number?: string;
  balance: number;
  currency: string;
  is_active: boolean;
  last_sync: string;
  plaid_account_id?: string;
}

// Report Types
export interface FinancialKPI {
  total_revenue: number;
  total_expenses: number;
  net_income: number;
  outstanding_balance: number;
  collection_rate: number;
  occupancy_rate: number;
  average_rent: number;
  total_properties: number;
}

export interface RevenueData {
  period: string;
  rent: number;
  late_fees: number;
  other_income: number;
  total: number;
}

export interface ExpenseData {
  category: ExpenseCategory;
  amount: number;
  percentage: number;
}

export interface CashFlowData {
  period: string;
  income: number;
  expenses: number;
  net_cash_flow: number;
}

export interface AccountsReceivableAging {
  current: number;
  days_30: number;
  days_60: number;
  days_90: number;
  over_90: number;
}

export interface ProfitLossStatement {
  period: string;
  revenue: {
    rent_income: number;
    late_fees: number;
    other_income: number;
    total_revenue: number;
  };
  expenses: {
    [key in ExpenseCategory]?: number;
  } & {
    total_expenses: number;
  };
  net_income: number;
}

export interface BalanceSheet {
  date: string;
  assets: {
    cash: number;
    accounts_receivable: number;
    security_deposits: number;
    property_value: number;
    total_assets: number;
  };
  liabilities: {
    accounts_payable: number;
    security_deposits_liability: number;
    loans_payable: number;
    total_liabilities: number;
  };
  equity: {
    owners_equity: number;
    retained_earnings: number;
    total_equity: number;
  };
}

// Filter Types
export interface PaymentFilters {
  status?: PaymentStatus[];
  method?: PaymentMethod[];
  date_from?: string;
  date_to?: string;
  amount_min?: number;
  amount_max?: number;
  tenant_id?: string;
  property_id?: string;
  search?: string;
}

export interface InvoiceFilters {
  status?: InvoiceStatus[];
  type?: InvoiceType[];
  date_from?: string;
  date_to?: string;
  amount_min?: number;
  amount_max?: number;
  tenant_id?: string;
  property_id?: string;
  overdue_only?: boolean;
  search?: string;
}

export interface ExpenseFilters {
  status?: ExpenseStatus[];
  category?: ExpenseCategory[];
  date_from?: string;
  date_to?: string;
  amount_min?: number;
  amount_max?: number;
  vendor_id?: string;
  property_id?: string;
  search?: string;
}

// Form Types
export interface PaymentFormData {
  amount: number;
  method: PaymentMethod;
  tenant_id: string;
  property_id?: string;
  invoice_id?: string;
  payment_date: string;
  reference_number?: string;
  notes?: string;
}

export interface InvoiceFormData {
  type: InvoiceType;
  tenant_id: string;
  property_id: string;
  lease_id?: string;
  due_date: string;
  line_items: Omit<InvoiceLineItem, 'id' | 'total_amount' | 'tax_amount'>[];
  notes?: string;
  terms?: string;
  recurring?: {
    is_recurring: boolean;
    frequency: 'monthly' | 'quarterly' | 'annually';
  };
}

export interface ExpenseFormData {
  amount: number;
  category: ExpenseCategory;
  description: string;
  vendor_id?: string;
  property_id?: string;
  expense_date: string;
  due_date?: string;
  invoice_number?: string;
  notes?: string;
  receipt_file?: File;
  recurring?: {
    is_recurring: boolean;
    frequency: 'monthly' | 'quarterly' | 'annually';
  };
}

export interface BudgetFormData {
  name: string;
  year: number;
  property_id?: string;
  categories: {
    category: ExpenseCategory;
    budgeted_amount: number;
  }[];
  total_budgeted_income: number;
}

// API Response Types
export interface FinancialDashboardData {
  kpis: FinancialKPI;
  revenue_trend: RevenueData[];
  expense_breakdown: ExpenseData[];
  cash_flow: CashFlowData[];
  ar_aging: AccountsReceivableAging;
  recent_transactions: Transaction[];
}

export interface PaymentPlanInstallment {
  id: string;
  due_date: string;
  amount: number;
  status: 'pending' | 'paid' | 'overdue';
  payment_id?: string;
}

export interface PaymentPlan extends BaseEntity {
  tenant_id: string;
  tenant_name?: string;
  total_amount: number;
  down_payment: number;
  remaining_balance: number;
  installments: PaymentPlanInstallment[];
  start_date: string;
  status: 'active' | 'completed' | 'defaulted' | 'cancelled';
  notes?: string;
}

// Utility Types
export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'CAD' | 'AUD';

export interface CurrencyFormat {
  code: CurrencyCode;
  symbol: string;
  decimal_places: number;
}

export interface ReportDateRange {
  start_date: string;
  end_date: string;
  period_type: 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'annually';
}