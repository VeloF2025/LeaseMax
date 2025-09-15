"""
Serializers for Financial Management module
Provides comprehensive API serialization for all financial models
"""

from rest_framework import serializers
from decimal import Decimal
from django.contrib.auth import get_user_model
from apps.financial.models import (
    # Payment Processing
    PaymentGateway, PaymentMethod, Payment, Transaction,
    PaymentPlan, AutoPayment,
    # Accounting
    ChartOfAccounts, GeneralLedger, FinancialPeriod, 
    AccountReconciliation,
    # Fee Management
    Fee, FeeRule, FeeWaiver,
    # Billing and Invoicing
    Invoice, InvoiceItem, Statement, BulkBilling
)

User = get_user_model()


# =============================================================================
# PAYMENT PROCESSING SERIALIZERS
# =============================================================================

class PaymentGatewaySerializer(serializers.ModelSerializer):
    """Serializer for PaymentGateway model."""
    
    class Meta:
        model = PaymentGateway
        fields = [
            'id', 'name', 'display_name', 'is_active', 'is_default',
            'supported_methods', 'transaction_fee_percent', 'transaction_fee_fixed',
            'daily_limit', 'monthly_limit', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']
    
    def validate(self, data):
        """Validate gateway data."""
        # Only one default gateway per tenant
        if data.get('is_default', False):
            request = self.context.get('request')
            if request and hasattr(request, 'tenant'):
                existing_default = PaymentGateway.objects.filter(
                    tenant=request.tenant,
                    is_default=True
                ).exclude(pk=self.instance.pk if self.instance else None)
                
                if existing_default.exists():
                    raise serializers.ValidationError(
                        "Only one default gateway allowed per tenant"
                    )
        
        return data


class PaymentMethodSerializer(serializers.ModelSerializer):
    """Serializer for PaymentMethod model."""
    
    display_name = serializers.CharField(read_only=True)
    is_expired = serializers.BooleanField(read_only=True)
    
    class Meta:
        model = PaymentMethod
        fields = [
            'id', 'user', 'method_type', 'card_last_four', 'card_brand',
            'card_exp_month', 'card_exp_year', 'bank_name', 'bank_account_last_four',
            'account_type', 'is_active', 'is_default', 'is_verified',
            'display_name', 'is_expired', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at', 'display_name', 'is_expired']
        extra_kwargs = {
            'bank_routing_number': {'write_only': True},
            'gateway_customer_id': {'write_only': True},
            'gateway_payment_method_id': {'write_only': True},
        }


class PaymentSerializer(serializers.ModelSerializer):
    """Serializer for Payment model."""
    
    balance_due = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    is_refundable = serializers.BooleanField(read_only=True)
    refund_balance = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    
    class Meta:
        model = Payment
        fields = [
            'id', 'payment_reference', 'payer', 'payment_method', 'reference_type',
            'reference_id', 'payment_type', 'amount', 'fee_amount', 'net_amount',
            'status', 'processed_at', 'description', 'metadata', 'refunded_amount',
            'refund_reason', 'balance_due', 'is_refundable', 'refund_balance',
            'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'payment_reference', 'net_amount', 'processed_at',
            'balance_due', 'is_refundable', 'refund_balance',
            'created_at', 'updated_at'
        ]


class TransactionSerializer(serializers.ModelSerializer):
    """Serializer for Transaction model."""
    
    class Meta:
        model = Transaction
        fields = [
            'id', 'payment', 'transaction_type', 'amount', 'status',
            'gateway', 'gateway_transaction_id', 'gateway_response',
            'processed_at', 'failure_reason'
        ]
        read_only_fields = ['id', 'processed_at']


class PaymentPlanSerializer(serializers.ModelSerializer):
    """Serializer for PaymentPlan model."""
    
    remaining_balance = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    total_paid = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    is_complete = serializers.BooleanField(read_only=True)
    
    class Meta:
        model = PaymentPlan
        fields = [
            'id', 'user', 'plan_name', 'total_amount', 'number_of_installments',
            'installment_amount', 'start_date', 'frequency', 'status',
            'reference_type', 'reference_id', 'payments_made', 'amount_paid',
            'remaining_balance', 'total_paid', 'is_complete',
            'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'remaining_balance', 'total_paid', 'is_complete',
            'created_at', 'updated_at'
        ]


class AutoPaymentSerializer(serializers.ModelSerializer):
    """Serializer for AutoPayment model."""
    
    success_rate = serializers.DecimalField(max_digits=5, decimal_places=2, read_only=True)
    
    class Meta:
        model = AutoPayment
        fields = [
            'id', 'user', 'payment_method', 'amount', 'description',
            'frequency', 'start_date', 'end_date', 'next_payment_date',
            'is_active', 'reference_type', 'reference_id',
            'successful_payments', 'failed_payments', 'total_amount_paid',
            'success_rate', 'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'successful_payments', 'failed_payments', 'total_amount_paid',
            'success_rate', 'created_at', 'updated_at'
        ]


# =============================================================================
# ACCOUNTING SERIALIZERS
# =============================================================================

class ChartOfAccountsSerializer(serializers.ModelSerializer):
    """Serializer for ChartOfAccounts model."""
    
    full_account_name = serializers.CharField(read_only=True)
    account_level = serializers.IntegerField(read_only=True)
    current_balance = serializers.DecimalField(max_digits=15, decimal_places=2, read_only=True)
    
    class Meta:
        model = ChartOfAccounts
        fields = [
            'id', 'account_code', 'account_name', 'account_type', 'account_sub_type',
            'parent_account', 'is_active', 'is_reconcilable', 'current_balance',
            'description', 'full_account_name', 'account_level',
            'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'current_balance', 'full_account_name', 'account_level',
            'created_at', 'updated_at'
        ]


class GeneralLedgerSerializer(serializers.ModelSerializer):
    """Serializer for GeneralLedger model."""
    
    amount = serializers.DecimalField(max_digits=15, decimal_places=2, read_only=True)
    entry_type = serializers.CharField(read_only=True)
    
    class Meta:
        model = GeneralLedger
        fields = [
            'id', 'account', 'transaction_date', 'description',
            'debit_amount', 'credit_amount', 'reference_type', 'reference_id',
            'financial_period', 'created_by', 'amount', 'entry_type',
            'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'amount', 'entry_type', 'created_at', 'updated_at']


class FinancialPeriodSerializer(serializers.ModelSerializer):
    """Serializer for FinancialPeriod model."""
    
    is_open = serializers.SerializerMethodField()
    duration_days = serializers.SerializerMethodField()
    
    class Meta:
        model = FinancialPeriod
        fields = [
            'id', 'period_name', 'start_date', 'end_date', 'period_type',
            'status', 'closed_at', 'closed_by', 'total_revenue', 'total_expenses',
            'net_income', 'is_open', 'duration_days', 'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'closed_at', 'total_revenue', 'total_expenses', 'net_income',
            'is_open', 'duration_days', 'created_at', 'updated_at'
        ]
    
    def get_is_open(self, obj):
        """Get whether period is open."""
        return obj.is_open()
    
    def get_duration_days(self, obj):
        """Calculate period duration in days."""
        return (obj.end_date - obj.start_date).days


class AccountReconciliationSerializer(serializers.ModelSerializer):
    """Serializer for AccountReconciliation model."""
    
    difference = serializers.DecimalField(max_digits=15, decimal_places=2, read_only=True)
    is_balanced = serializers.BooleanField(read_only=True)
    
    class Meta:
        model = AccountReconciliation
        fields = [
            'id', 'account', 'reconciliation_date', 'book_balance', 'bank_balance',
            'adjusted_book_balance', 'outstanding_deposits', 'outstanding_checks',
            'bank_fees', 'interest_earned', 'status', 'reconciled_at', 'reconciled_by',
            'notes', 'difference', 'is_balanced', 'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'adjusted_book_balance', 'reconciled_at', 'difference', 'is_balanced',
            'created_at', 'updated_at'
        ]


# =============================================================================
# FEE MANAGEMENT SERIALIZERS
# =============================================================================

class FeeSerializer(serializers.ModelSerializer):
    """Serializer for Fee model."""
    
    class Meta:
        model = Fee
        fields = [
            'id', 'fee_name', 'fee_type', 'amount', 'is_recurring', 'recurrence_period',
            'is_prorated', 'proration_method', 'is_usage_based', 'usage_unit',
            'is_taxable', 'tax_rate', 'is_active', 'is_mandatory', 'description',
            'revenue_account', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']


class FeeRuleSerializer(serializers.ModelSerializer):
    """Serializer for FeeRule model."""
    
    class Meta:
        model = FeeRule
        fields = [
            'id', 'rule_name', 'trigger_event', 'fee', 'fee_amount', 'conditions',
            'grace_period_days', 'max_applications', 'is_active', 'priority',
            'description', 'times_applied', 'total_fees_generated',
            'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'times_applied', 'total_fees_generated', 'created_at', 'updated_at'
        ]


class FeeWaiverSerializer(serializers.ModelSerializer):
    """Serializer for FeeWaiver model."""
    
    is_active = serializers.BooleanField(read_only=True)
    effective_fee_amount = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    waiver_amount_calculated = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    
    class Meta:
        model = FeeWaiver
        fields = [
            'id', 'fee', 'user', 'waiver_type', 'waiver_amount', 'waiver_percentage',
            'status', 'reason', 'authorized_by', 'approved_at', 'valid_from',
            'valid_until', 'times_used', 'total_amount_waived', 'is_active',
            'effective_fee_amount', 'waiver_amount_calculated', 'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'approved_at', 'times_used', 'total_amount_waived', 'is_active',
            'effective_fee_amount', 'waiver_amount_calculated', 'created_at', 'updated_at'
        ]


# =============================================================================
# BILLING AND INVOICING SERIALIZERS
# =============================================================================

class InvoiceItemSerializer(serializers.ModelSerializer):
    """Serializer for InvoiceItem model."""
    
    class Meta:
        model = InvoiceItem
        fields = [
            'id', 'description', 'quantity', 'unit_price', 'total_price',
            'fee', 'is_taxable', 'tax_rate', 'tax_amount'
        ]
        read_only_fields = ['id', 'total_price', 'tax_amount']


class InvoiceSerializer(serializers.ModelSerializer):
    """Serializer for Invoice model."""
    
    items = InvoiceItemSerializer(many=True, read_only=True)
    balance_due = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    is_overdue = serializers.BooleanField(read_only=True)
    days_overdue = serializers.IntegerField(read_only=True)
    
    class Meta:
        model = Invoice
        fields = [
            'id', 'invoice_number', 'customer', 'reference_type', 'reference_id',
            'invoice_date', 'due_date', 'subtotal', 'tax_amount', 'discount_amount',
            'total_amount', 'amount_paid', 'status', 'bill_to_name', 'bill_to_address',
            'payment_terms', 'sent_at', 'paid_at', 'notes', 'items', 'balance_due',
            'is_overdue', 'days_overdue', 'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'invoice_number', 'total_amount', 'sent_at', 'paid_at',
            'balance_due', 'is_overdue', 'days_overdue', 'created_at', 'updated_at'
        ]


class StatementSerializer(serializers.ModelSerializer):
    """Serializer for Statement model."""
    
    class Meta:
        model = Statement
        fields = [
            'id', 'statement_number', 'customer', 'statement_date',
            'period_start', 'period_end', 'opening_balance', 'charges',
            'payments', 'adjustments', 'closing_balance', 'is_sent',
            'sent_at', 'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'statement_number', 'closing_balance', 'sent_at',
            'created_at', 'updated_at'
        ]


class BulkBillingSerializer(serializers.ModelSerializer):
    """Serializer for BulkBilling model."""
    
    success_rate = serializers.DecimalField(max_digits=5, decimal_places=2, read_only=True)
    progress_percentage = serializers.DecimalField(max_digits=5, decimal_places=2, read_only=True)
    
    class Meta:
        model = BulkBilling
        fields = [
            'id', 'billing_name', 'billing_date', 'billing_criteria', 'status',
            'total_customers', 'total_invoices', 'successful_count', 'failed_count',
            'total_amount', 'started_at', 'completed_at', 'initiated_by',
            'errors', 'success_rate', 'progress_percentage', 'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'total_invoices', 'successful_count', 'failed_count',
            'total_amount', 'started_at', 'completed_at', 'errors',
            'success_rate', 'progress_percentage', 'created_at', 'updated_at'
        ]


# =============================================================================
# REPORTING SERIALIZERS
# =============================================================================

class RentRollReportSerializer(serializers.Serializer):
    """Serializer for rent roll report data."""
    
    property_id = serializers.UUIDField()
    property_name = serializers.CharField()
    unit_number = serializers.CharField()
    tenant_name = serializers.CharField()
    lease_start = serializers.DateField()
    lease_end = serializers.DateField()
    monthly_rent = serializers.DecimalField(max_digits=10, decimal_places=2)
    security_deposit = serializers.DecimalField(max_digits=10, decimal_places=2)
    balance_due = serializers.DecimalField(max_digits=10, decimal_places=2)
    status = serializers.CharField()


class IncomeStatementSerializer(serializers.Serializer):
    """Serializer for income statement report."""
    
    period_name = serializers.CharField()
    start_date = serializers.DateField()
    end_date = serializers.DateField()
    total_revenue = serializers.DecimalField(max_digits=15, decimal_places=2)
    total_expenses = serializers.DecimalField(max_digits=15, decimal_places=2)
    net_income = serializers.DecimalField(max_digits=15, decimal_places=2)
    revenue_breakdown = serializers.DictField()
    expense_breakdown = serializers.DictField()


class CashFlowReportSerializer(serializers.Serializer):
    """Serializer for cash flow report."""
    
    period_name = serializers.CharField()
    start_date = serializers.DateField()
    end_date = serializers.DateField()
    opening_balance = serializers.DecimalField(max_digits=15, decimal_places=2)
    cash_inflows = serializers.DecimalField(max_digits=15, decimal_places=2)
    cash_outflows = serializers.DecimalField(max_digits=15, decimal_places=2)
    net_cash_flow = serializers.DecimalField(max_digits=15, decimal_places=2)
    closing_balance = serializers.DecimalField(max_digits=15, decimal_places=2)
    inflow_breakdown = serializers.DictField()
    outflow_breakdown = serializers.DictField()


class AccountsReceivableAgingSerializer(serializers.Serializer):
    """Serializer for accounts receivable aging report."""
    
    customer_id = serializers.UUIDField()
    customer_name = serializers.CharField()
    total_outstanding = serializers.DecimalField(max_digits=12, decimal_places=2)
    current = serializers.DecimalField(max_digits=12, decimal_places=2)
    days_30 = serializers.DecimalField(max_digits=12, decimal_places=2)
    days_60 = serializers.DecimalField(max_digits=12, decimal_places=2)
    days_90_plus = serializers.DecimalField(max_digits=12, decimal_places=2)
    oldest_invoice_days = serializers.IntegerField()


# =============================================================================
# PHASE 3: ADVANCED FINANCIAL MANAGEMENT SERIALIZERS
# =============================================================================

class BankAccountSerializer(serializers.Serializer):
    """Serializer for BankAccount with multi-currency support."""
    
    id = serializers.UUIDField(read_only=True)
    account_name = serializers.CharField(max_length=200)
    account_number = serializers.CharField(max_length=50, write_only=True)
    account_number_masked = serializers.CharField(read_only=True)
    bank_name = serializers.CharField(max_length=200)
    routing_number = serializers.CharField(max_length=20, write_only=True)
    account_type = serializers.ChoiceField(choices=[
        ('checking', 'Checking'),
        ('savings', 'Savings'),
        ('money_market', 'Money Market'),
        ('credit_line', 'Credit Line'),
    ])
    currency = serializers.CharField(max_length=3, default='USD')
    current_balance = serializers.DecimalField(max_digits=15, decimal_places=2, read_only=True)
    available_balance = serializers.DecimalField(max_digits=15, decimal_places=2, read_only=True)
    is_active = serializers.BooleanField(default=True)
    is_default = serializers.BooleanField(default=False)
    is_reconciled = serializers.BooleanField(read_only=True)
    last_reconciled_at = serializers.DateTimeField(read_only=True)
    created_at = serializers.DateTimeField(read_only=True)
    updated_at = serializers.DateTimeField(read_only=True)

    def validate(self, data):
        """Validate bank account data."""
        # Only one default account per currency per tenant
        if data.get('is_default', False):
            request = self.context.get('request')
            if request and hasattr(request, 'tenant'):
                # This would integrate with actual BankAccount model when implemented
                # For now, just validate the data structure
                pass
        
        return data


class PaymentRequestSerializer(serializers.Serializer):
    """Serializer for PaymentRequest with approval workflow."""
    
    id = serializers.UUIDField(read_only=True)
    request_number = serializers.CharField(read_only=True)
    requested_by = serializers.CharField(source='requested_by.get_full_name', read_only=True)
    payee_name = serializers.CharField(max_length=200)
    payee_type = serializers.ChoiceField(choices=[
        ('vendor', 'Vendor'),
        ('contractor', 'Contractor'),
        ('employee', 'Employee'),
        ('tenant', 'Tenant'),
        ('other', 'Other'),
    ])
    amount = serializers.DecimalField(max_digits=12, decimal_places=2)
    currency = serializers.CharField(max_length=3, default='USD')
    description = serializers.CharField(max_length=500)
    priority = serializers.ChoiceField(choices=[
        ('low', 'Low'),
        ('medium', 'Medium'),
        ('high', 'High'),
        ('urgent', 'Urgent'),
    ], default='medium')
    payment_method = serializers.ChoiceField(choices=[
        ('check', 'Check'),
        ('ach', 'ACH Transfer'),
        ('wire', 'Wire Transfer'),
        ('card', 'Credit Card'),
    ])
    bank_account = BankAccountSerializer(read_only=True)
    requested_payment_date = serializers.DateField()
    reference_type = serializers.CharField(max_length=50, required=False)
    reference_id = serializers.UUIDField(required=False)
    status = serializers.ChoiceField(choices=[
        ('pending', 'Pending Review'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
        ('processing', 'Processing'),
        ('completed', 'Completed'),
        ('failed', 'Failed'),
    ], read_only=True)
    approval_required = serializers.BooleanField(read_only=True)
    dual_approval_required = serializers.BooleanField(read_only=True)
    created_at = serializers.DateTimeField(read_only=True)
    updated_at = serializers.DateTimeField(read_only=True)


class PaymentApprovalSerializer(serializers.Serializer):
    """Serializer for PaymentApproval with dual-control authorization."""
    
    id = serializers.UUIDField(read_only=True)
    payment_request = PaymentRequestSerializer(read_only=True)
    approver = serializers.CharField(source='approver.get_full_name', read_only=True)
    approval_level = serializers.ChoiceField(choices=[
        (1, 'First Approval'),
        (2, 'Final Approval'),
    ], read_only=True)
    status = serializers.ChoiceField(choices=[
        ('pending', 'Pending'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
    ])
    comments = serializers.CharField(max_length=500, required=False)
    approved_at = serializers.DateTimeField(read_only=True)
    is_final_approval = serializers.BooleanField(read_only=True)
    created_at = serializers.DateTimeField(read_only=True)


class CommissionSerializer(serializers.Serializer):
    """Serializer for Commission calculations."""
    
    id = serializers.UUIDField(read_only=True)
    commission_type = serializers.ChoiceField(choices=[
        ('lease_signing', 'Lease Signing'),
        ('renewal', 'Lease Renewal'),
        ('referral', 'Referral'),
        ('maintenance', 'Maintenance'),
        ('sale', 'Property Sale'),
    ])
    agent = serializers.CharField(source='agent.get_full_name', read_only=True)
    agent_id = serializers.UUIDField()
    property_id = serializers.UUIDField(required=False)
    lease_id = serializers.UUIDField(required=False)
    base_amount = serializers.DecimalField(max_digits=12, decimal_places=2)
    commission_rate = serializers.DecimalField(max_digits=5, decimal_places=4)
    commission_amount = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    status = serializers.ChoiceField(choices=[
        ('pending', 'Pending'),
        ('approved', 'Approved'),
        ('paid', 'Paid'),
        ('cancelled', 'Cancelled'),
    ], read_only=True)
    earned_date = serializers.DateField()
    payout_date = serializers.DateField(read_only=True)
    description = serializers.CharField(max_length=500, required=False)
    created_at = serializers.DateTimeField(read_only=True)
    updated_at = serializers.DateTimeField(read_only=True)


class TreasuryReportSerializer(serializers.Serializer):
    """Serializer for TreasuryReport financial summaries."""
    
    report_date = serializers.DateField()
    report_type = serializers.ChoiceField(choices=[
        ('daily', 'Daily Summary'),
        ('weekly', 'Weekly Summary'),
        ('monthly', 'Monthly Summary'),
        ('quarterly', 'Quarterly Summary'),
    ])
    
    # Cash Position
    total_cash = serializers.DecimalField(max_digits=15, decimal_places=2)
    bank_balances = serializers.ListField(
        child=serializers.DictField()
    )
    
    # Cash Flow
    cash_inflows = serializers.DecimalField(max_digits=15, decimal_places=2)
    cash_outflows = serializers.DecimalField(max_digits=15, decimal_places=2)
    net_cash_flow = serializers.DecimalField(max_digits=15, decimal_places=2)
    
    # Accounts Receivable
    total_receivables = serializers.DecimalField(max_digits=15, decimal_places=2)
    current_receivables = serializers.DecimalField(max_digits=15, decimal_places=2)
    overdue_receivables = serializers.DecimalField(max_digits=15, decimal_places=2)
    
    # Accounts Payable
    total_payables = serializers.DecimalField(max_digits=15, decimal_places=2)
    current_payables = serializers.DecimalField(max_digits=15, decimal_places=2)
    overdue_payables = serializers.DecimalField(max_digits=15, decimal_places=2)
    
    # Key Metrics
    collection_rate = serializers.DecimalField(max_digits=5, decimal_places=2)
    dso = serializers.IntegerField()  # Days Sales Outstanding
    dpo = serializers.IntegerField()  # Days Payable Outstanding
    
    # Forecasting
    projected_cash_flow = serializers.ListField(
        child=serializers.DictField()
    )


class ReconciliationSerializer(serializers.ModelSerializer):
    """Enhanced serializer for bank reconciliation."""
    
    class Meta:
        model = AccountReconciliation
        fields = [
            'id', 'account', 'reconciliation_date', 'book_balance', 'bank_balance',
            'adjusted_book_balance', 'outstanding_deposits', 'outstanding_checks',
            'bank_fees', 'interest_earned', 'status', 'reconciled_at', 'reconciled_by',
            'notes', 'difference', 'is_balanced', 'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'adjusted_book_balance', 'reconciled_at', 'difference', 'is_balanced',
            'created_at', 'updated_at'
        ]
    
    difference = serializers.DecimalField(max_digits=15, decimal_places=2, read_only=True)
    is_balanced = serializers.BooleanField(read_only=True)
    reconciliation_items = serializers.ListField(
        child=serializers.DictField(), 
        read_only=True
    )


class FinancialAuditSerializer(serializers.Serializer):
    """Serializer for financial audit trail."""
    
    id = serializers.UUIDField(read_only=True)
    audit_type = serializers.ChoiceField(choices=[
        ('transaction', 'Transaction'),
        ('payment', 'Payment'),
        ('approval', 'Approval'),
        ('reconciliation', 'Reconciliation'),
        ('report', 'Report Access'),
    ])
    entity_type = serializers.CharField(max_length=50)
    entity_id = serializers.UUIDField()
    action = serializers.ChoiceField(choices=[
        ('create', 'Created'),
        ('update', 'Updated'),
        ('delete', 'Deleted'),
        ('approve', 'Approved'),
        ('reject', 'Rejected'),
        ('view', 'Viewed'),
    ])
    user = serializers.CharField(source='user.get_full_name', read_only=True)
    ip_address = serializers.IPAddressField(read_only=True)
    user_agent = serializers.CharField(max_length=500, read_only=True)
    changes = serializers.JSONField(read_only=True)
    timestamp = serializers.DateTimeField(read_only=True)
    
    # Financial specific fields
    amount = serializers.DecimalField(max_digits=15, decimal_places=2, required=False)
    currency = serializers.CharField(max_length=3, required=False)
    reference_number = serializers.CharField(max_length=100, required=False)


# Enhanced Transaction Serializer for Phase 3
class EnhancedTransactionSerializer(TransactionSerializer):
    """Enhanced Transaction serializer with balance calculations and audit trail."""
    
    balance_before = serializers.DecimalField(max_digits=15, decimal_places=2, read_only=True)
    balance_after = serializers.DecimalField(max_digits=15, decimal_places=2, read_only=True)
    requires_approval = serializers.BooleanField(read_only=True)
    approval_status = serializers.CharField(max_length=20, read_only=True)
    approved_by = serializers.CharField(source='approved_by.get_full_name', read_only=True)
    approved_at = serializers.DateTimeField(read_only=True)
    reconciliation_status = serializers.CharField(max_length=20, read_only=True)
    audit_trail = FinancialAuditSerializer(many=True, read_only=True)
    
    class Meta(TransactionSerializer.Meta):
        fields = TransactionSerializer.Meta.fields + [
            'balance_before', 'balance_after', 'requires_approval', 'approval_status',
            'approved_by', 'approved_at', 'reconciliation_status', 'audit_trail'
        ]


# =============================================================================
# FINANCIAL SUMMARY SERIALIZERS  
# =============================================================================

class FinancialSummarySerializer(serializers.Serializer):
    """Serializer for financial dashboard summary."""
    
    total_revenue = serializers.DecimalField(max_digits=15, decimal_places=2)
    total_expenses = serializers.DecimalField(max_digits=15, decimal_places=2)
    net_income = serializers.DecimalField(max_digits=15, decimal_places=2)
    accounts_receivable = serializers.DecimalField(max_digits=15, decimal_places=2)
    cash_balance = serializers.DecimalField(max_digits=15, decimal_places=2)
    outstanding_invoices_count = serializers.IntegerField()
    overdue_invoices_count = serializers.IntegerField()
    pending_payments_count = serializers.IntegerField()
    collection_rate = serializers.DecimalField(max_digits=5, decimal_places=2)
    
    # Recent activity
    recent_payments = PaymentSerializer(many=True)
    recent_invoices = InvoiceSerializer(many=True)
    
    # Trends (last 6 months)
    revenue_trend = serializers.ListField(
        child=serializers.DictField()
    )
    expense_trend = serializers.ListField(
        child=serializers.DictField()
    )