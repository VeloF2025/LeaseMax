"""
Admin interface for Financial Management module
Provides comprehensive administrative access to all financial models
"""

from django.contrib import admin
from django.utils.html import format_html
from django.urls import reverse
from django.utils.safestring import mark_safe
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


# =============================================================================
# PAYMENT PROCESSING ADMIN
# =============================================================================

@admin.register(PaymentGateway)
class PaymentGatewayAdmin(admin.ModelAdmin):
    """Admin interface for PaymentGateway."""
    
    list_display = [
        'name', 'display_name', 'is_active', 'is_default',
        'transaction_fee_percent', 'supported_methods_count', 'created_at'
    ]
    list_filter = ['is_active', 'is_default', 'name']
    search_fields = ['name', 'display_name']
    readonly_fields = ['created_at', 'updated_at', 'supported_methods_display']
    
    fieldsets = (
        ('Basic Information', {
            'fields': ('name', 'display_name', 'is_active', 'is_default')
        }),
        ('Configuration', {
            'fields': ('supported_methods', 'supported_methods_display'),
            'classes': ('collapse',)
        }),
        ('Fee Structure', {
            'fields': ('transaction_fee_percent', 'transaction_fee_fixed')
        }),
        ('Limits', {
            'fields': ('daily_limit', 'monthly_limit'),
            'classes': ('collapse',)
        }),
        ('Metadata', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        })
    )
    
    def supported_methods_count(self, obj):
        """Display count of supported methods."""
        return len(obj.supported_methods) if obj.supported_methods else 0
    supported_methods_count.short_description = 'Methods'
    
    def supported_methods_display(self, obj):
        """Display supported methods as formatted list."""
        if obj.supported_methods:
            return format_html('<br>'.join(obj.supported_methods))
        return 'None'
    supported_methods_display.short_description = 'Supported Methods'


@admin.register(PaymentMethod)
class PaymentMethodAdmin(admin.ModelAdmin):
    """Admin interface for PaymentMethod."""
    
    list_display = [
        'user', 'method_type', 'display_name', 'is_active', 
        'is_default', 'is_verified', 'is_expired', 'created_at'
    ]
    list_filter = ['method_type', 'is_active', 'is_default', 'is_verified']
    search_fields = ['user__username', 'user__email', 'card_last_four', 'bank_name']
    readonly_fields = ['created_at', 'updated_at', 'display_name', 'is_expired']
    
    fieldsets = (
        ('Basic Information', {
            'fields': ('user', 'method_type', 'is_active', 'is_default', 'is_verified')
        }),
        ('Card Information', {
            'fields': ('card_last_four', 'card_brand', 'card_exp_month', 'card_exp_year'),
            'classes': ('collapse',)
        }),
        ('Bank Information', {
            'fields': ('bank_name', 'bank_account_last_four', 'account_type'),
            'classes': ('collapse',)
        }),
        ('Gateway Integration', {
            'fields': ('gateway', 'gateway_customer_id', 'gateway_payment_method_id'),
            'classes': ('collapse',)
        }),
        ('Metadata', {
            'fields': ('display_name', 'is_expired', 'created_at', 'updated_at'),
            'classes': ('collapse',)
        })
    )


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    """Admin interface for Payment."""
    
    list_display = [
        'payment_reference', 'payer', 'amount', 'payment_type',
        'status', 'processed_at', 'created_at'
    ]
    list_filter = ['status', 'payment_type', 'created_at']
    search_fields = ['payment_reference', 'payer__username', 'payer__email', 'description']
    readonly_fields = [
        'payment_reference', 'net_amount', 'processed_at',
        'created_at', 'updated_at', 'balance_due'
    ]
    
    fieldsets = (
        ('Payment Information', {
            'fields': ('payment_reference', 'payer', 'payment_method', 'payment_type')
        }),
        ('Reference', {
            'fields': ('reference_type', 'reference_id'),
            'classes': ('collapse',)
        }),
        ('Financial Details', {
            'fields': ('amount', 'fee_amount', 'net_amount', 'balance_due')
        }),
        ('Status & Processing', {
            'fields': ('status', 'processed_at')
        }),
        ('Refund Information', {
            'fields': ('refunded_amount', 'refund_reason'),
            'classes': ('collapse',)
        }),
        ('Additional Information', {
            'fields': ('description', 'metadata'),
            'classes': ('collapse',)
        }),
        ('Metadata', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        })
    )
    
    def balance_due(self, obj):
        """Display balance due with formatting."""
        balance = obj.amount - obj.amount_paid
        if balance > 0:
            return format_html('<span style="color: red;">${}</span>', balance)
        else:
            return format_html('<span style="color: green;">$0.00</span>')
    balance_due.short_description = 'Balance Due'


@admin.register(Transaction)
class TransactionAdmin(admin.ModelAdmin):
    """Admin interface for Transaction."""
    
    list_display = [
        'gateway_transaction_id', 'payment', 'transaction_type',
        'amount', 'status', 'gateway', 'processed_at'
    ]
    list_filter = ['status', 'transaction_type', 'gateway']
    search_fields = ['gateway_transaction_id', 'payment__payment_reference']
    readonly_fields = ['processed_at']


@admin.register(PaymentPlan)
class PaymentPlanAdmin(admin.ModelAdmin):
    """Admin interface for PaymentPlan."""
    
    list_display = [
        'plan_name', 'user', 'total_amount', 'number_of_installments',
        'installment_amount', 'status', 'remaining_balance', 'created_at'
    ]
    list_filter = ['status', 'frequency']
    search_fields = ['plan_name', 'user__username', 'user__email']
    readonly_fields = ['remaining_balance', 'total_paid', 'is_complete', 'created_at', 'updated_at']
    
    def remaining_balance(self, obj):
        """Display remaining balance with formatting."""
        balance = obj.remaining_balance
        if balance > 0:
            return format_html('<span style="color: orange;">${}</span>', balance)
        else:
            return format_html('<span style="color: green;">$0.00</span>')
    remaining_balance.short_description = 'Remaining Balance'


@admin.register(AutoPayment)
class AutoPaymentAdmin(admin.ModelAdmin):
    """Admin interface for AutoPayment."""
    
    list_display = [
        'description', 'user', 'amount', 'frequency',
        'is_active', 'next_payment_date', 'success_rate_display', 'created_at'
    ]
    list_filter = ['is_active', 'frequency']
    search_fields = ['description', 'user__username', 'user__email']
    readonly_fields = [
        'successful_payments', 'failed_payments', 'total_amount_paid',
        'success_rate_display', 'created_at', 'updated_at'
    ]
    
    def success_rate_display(self, obj):
        """Display success rate with formatting."""
        total = obj.successful_payments + obj.failed_payments
        if total == 0:
            return 'N/A'
        
        rate = (obj.successful_payments / total) * 100
        if rate >= 90:
            color = 'green'
        elif rate >= 70:
            color = 'orange'
        else:
            color = 'red'
        
        return format_html('<span style="color: {};">{:.1f}%</span>', color, rate)
    success_rate_display.short_description = 'Success Rate'


# =============================================================================
# ACCOUNTING ADMIN
# =============================================================================

@admin.register(ChartOfAccounts)
class ChartOfAccountsAdmin(admin.ModelAdmin):
    """Admin interface for ChartOfAccounts."""
    
    list_display = [
        'account_code', 'account_name', 'account_type',
        'parent_account', 'current_balance', 'is_active', 'created_at'
    ]
    list_filter = ['account_type', 'is_active', 'is_reconcilable']
    search_fields = ['account_code', 'account_name', 'description']
    readonly_fields = ['current_balance', 'full_account_name', 'account_level', 'created_at', 'updated_at']
    list_editable = ['is_active']
    
    fieldsets = (
        ('Basic Information', {
            'fields': ('account_code', 'account_name', 'account_type', 'account_sub_type')
        }),
        ('Hierarchy', {
            'fields': ('parent_account', 'full_account_name', 'account_level')
        }),
        ('Properties', {
            'fields': ('is_active', 'is_reconcilable')
        }),
        ('Balance', {
            'fields': ('current_balance',)
        }),
        ('Description', {
            'fields': ('description',),
            'classes': ('collapse',)
        }),
        ('Metadata', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        })
    )


@admin.register(GeneralLedger)
class GeneralLedgerAdmin(admin.ModelAdmin):
    """Admin interface for GeneralLedger."""
    
    list_display = [
        'transaction_date', 'account', 'description',
        'debit_amount', 'credit_amount', 'entry_type', 'created_by'
    ]
    list_filter = ['transaction_date', 'account__account_type', 'reference_type']
    search_fields = ['description', 'reference_id', 'account__account_name']
    readonly_fields = ['amount', 'entry_type', 'created_at', 'updated_at']
    date_hierarchy = 'transaction_date'
    
    def entry_type(self, obj):
        """Display entry type with formatting."""
        if obj.debit_amount > 0:
            return format_html('<span style="color: blue;">Debit</span>')
        else:
            return format_html('<span style="color: green;">Credit</span>')
    entry_type.short_description = 'Type'


@admin.register(FinancialPeriod)
class FinancialPeriodAdmin(admin.ModelAdmin):
    """Admin interface for FinancialPeriod."""
    
    list_display = [
        'period_name', 'period_type', 'start_date', 'end_date',
        'status', 'net_income', 'closed_at'
    ]
    list_filter = ['status', 'period_type']
    search_fields = ['period_name']
    readonly_fields = [
        'total_revenue', 'total_expenses', 'net_income',
        'closed_at', 'is_open', 'duration_days', 'created_at', 'updated_at'
    ]
    
    def is_open(self, obj):
        """Display period status with formatting."""
        if obj.is_open():
            return format_html('<span style="color: green;">Open</span>')
        else:
            return format_html('<span style="color: red;">Closed</span>')
    is_open.short_description = 'Status'
    
    def duration_days(self, obj):
        """Calculate and display period duration."""
        return (obj.end_date - obj.start_date).days
    duration_days.short_description = 'Duration (Days)'


@admin.register(AccountReconciliation)
class AccountReconciliationAdmin(admin.ModelAdmin):
    """Admin interface for AccountReconciliation."""
    
    list_display = [
        'account', 'reconciliation_date', 'book_balance',
        'bank_balance', 'difference', 'status', 'reconciled_at'
    ]
    list_filter = ['status', 'reconciliation_date']
    search_fields = ['account__account_name', 'account__account_code']
    readonly_fields = ['difference', 'is_balanced', 'reconciled_at', 'created_at', 'updated_at']
    
    def difference(self, obj):
        """Display difference with formatting."""
        diff = obj.difference
        if abs(diff) < 0.01:
            return format_html('<span style="color: green;">${}</span>', diff)
        else:
            return format_html('<span style="color: red;">${}</span>', diff)
    difference.short_description = 'Difference'


# =============================================================================
# FEE MANAGEMENT ADMIN
# =============================================================================

@admin.register(Fee)
class FeeAdmin(admin.ModelAdmin):
    """Admin interface for Fee."""
    
    list_display = [
        'fee_name', 'fee_type', 'amount', 'is_recurring',
        'is_active', 'is_mandatory', 'created_at'
    ]
    list_filter = ['fee_type', 'is_active', 'is_recurring', 'is_mandatory']
    search_fields = ['fee_name', 'description']
    readonly_fields = ['created_at', 'updated_at']
    list_editable = ['is_active']
    
    fieldsets = (
        ('Basic Information', {
            'fields': ('fee_name', 'fee_type', 'amount')
        }),
        ('Recurring Properties', {
            'fields': ('is_recurring', 'recurrence_period')
        }),
        ('Calculation Options', {
            'fields': ('is_prorated', 'proration_method', 'is_usage_based', 'usage_unit'),
            'classes': ('collapse',)
        }),
        ('Tax Information', {
            'fields': ('is_taxable', 'tax_rate'),
            'classes': ('collapse',)
        }),
        ('Properties', {
            'fields': ('is_active', 'is_mandatory')
        }),
        ('Accounting', {
            'fields': ('revenue_account',),
            'classes': ('collapse',)
        }),
        ('Description', {
            'fields': ('description',),
            'classes': ('collapse',)
        })
    )


@admin.register(FeeRule)
class FeeRuleAdmin(admin.ModelAdmin):
    """Admin interface for FeeRule."""
    
    list_display = [
        'rule_name', 'trigger_event', 'fee', 'is_active',
        'priority', 'times_applied', 'total_fees_generated'
    ]
    list_filter = ['trigger_event', 'is_active']
    search_fields = ['rule_name', 'description']
    readonly_fields = ['times_applied', 'total_fees_generated', 'created_at', 'updated_at']
    list_editable = ['is_active', 'priority']


@admin.register(FeeWaiver)
class FeeWaiverAdmin(admin.ModelAdmin):
    """Admin interface for FeeWaiver."""
    
    list_display = [
        'fee', 'user', 'waiver_type', 'waiver_amount',
        'status', 'is_active', 'approved_at'
    ]
    list_filter = ['status', 'waiver_type']
    search_fields = ['fee__fee_name', 'user__username', 'user__email', 'reason']
    readonly_fields = [
        'approved_at', 'times_used', 'total_amount_waived',
        'is_active', 'effective_fee_amount', 'waiver_amount_calculated',
        'created_at', 'updated_at'
    ]


# =============================================================================
# BILLING AND INVOICING ADMIN
# =============================================================================

class InvoiceItemInline(admin.TabularInline):
    """Inline admin for InvoiceItem."""
    
    model = InvoiceItem
    fields = ['description', 'quantity', 'unit_price', 'total_price', 'fee']
    readonly_fields = ['total_price']
    extra = 1


@admin.register(Invoice)
class InvoiceAdmin(admin.ModelAdmin):
    """Admin interface for Invoice."""
    
    list_display = [
        'invoice_number', 'customer', 'invoice_date', 'due_date',
        'total_amount', 'amount_paid', 'balance_due', 'status'
    ]
    list_filter = ['status', 'invoice_date', 'due_date']
    search_fields = ['invoice_number', 'customer__username', 'bill_to_name']
    readonly_fields = [
        'invoice_number', 'total_amount', 'balance_due',
        'is_overdue', 'days_overdue', 'sent_at', 'paid_at',
        'created_at', 'updated_at'
    ]
    inlines = [InvoiceItemInline]
    date_hierarchy = 'invoice_date'
    
    def balance_due(self, obj):
        """Display balance due with formatting."""
        balance = obj.balance_due
        if balance > 0:
            return format_html('<span style="color: red;">${}</span>', balance)
        else:
            return format_html('<span style="color: green;">$0.00</span>')
    balance_due.short_description = 'Balance Due'


@admin.register(Statement)
class StatementAdmin(admin.ModelAdmin):
    """Admin interface for Statement."""
    
    list_display = [
        'statement_number', 'customer', 'statement_date',
        'opening_balance', 'charges', 'payments', 'closing_balance', 'is_sent'
    ]
    list_filter = ['is_sent', 'statement_date']
    search_fields = ['statement_number', 'customer__username']
    readonly_fields = ['statement_number', 'closing_balance', 'sent_at', 'created_at', 'updated_at']
    date_hierarchy = 'statement_date'


@admin.register(BulkBilling)
class BulkBillingAdmin(admin.ModelAdmin):
    """Admin interface for BulkBilling."""
    
    list_display = [
        'billing_name', 'billing_date', 'status',
        'total_invoices', 'successful_count', 'failed_count',
        'success_rate', 'total_amount'
    ]
    list_filter = ['status', 'billing_date']
    search_fields = ['billing_name']
    readonly_fields = [
        'total_invoices', 'successful_count', 'failed_count',
        'total_amount', 'started_at', 'completed_at',
        'success_rate_display', 'progress_percentage_display',
        'created_at', 'updated_at'
    ]
    
    def success_rate_display(self, obj):
        """Display success rate with formatting."""
        rate = obj.success_rate
        if rate >= 90:
            color = 'green'
        elif rate >= 70:
            color = 'orange'
        else:
            color = 'red'
        
        return format_html('<span style="color: {};">{:.1f}%</span>', color, rate)
    success_rate_display.short_description = 'Success Rate'
    
    def progress_percentage_display(self, obj):
        """Display progress percentage with formatting."""
        progress = obj.progress_percentage
        if progress == 100:
            color = 'green'
        elif progress >= 50:
            color = 'orange'
        else:
            color = 'blue'
        
        return format_html('<span style="color: {};">{:.1f}%</span>', color, progress)
    progress_percentage_display.short_description = 'Progress'