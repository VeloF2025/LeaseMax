"""
Django admin configuration for Leases models.
Comprehensive admin interface for lease and payment management.
"""

from django.contrib import admin
from django.utils.html import format_html
from django.urls import reverse
from django.utils import timezone
from django.db import models
from .models import Lease, LeasePayment


class LeasePaymentInline(admin.TabularInline):
    """Inline admin for lease payments within lease admin."""
    model = LeasePayment
    extra = 0
    fields = [
        'payment_type', 'amount_due', 'amount_paid', 'due_date',
        'payment_date', 'status', 'payment_method'
    ]
    readonly_fields = ['payment_id', 'balance_due', 'is_overdue']
    
    def balance_due(self, obj):
        """Display balance due."""
        return f"${obj.balance_due}"
    balance_due.short_description = 'Balance Due'
    
    def is_overdue(self, obj):
        """Display overdue status."""
        if obj.is_overdue:
            return format_html('<span style="color: red;">OVERDUE</span>')
        return ''
    is_overdue.short_description = 'Status'


@admin.register(Lease)
class LeaseAdmin(admin.ModelAdmin):
    """
    🟢 WORKING: Admin interface for Lease model with comprehensive functionality.
    """
    list_display = [
        'lease_id', 'unit_display', 'lessee_name', 'monthly_rent',
        'start_date', 'end_date', 'status', 'days_remaining',
        'total_payments', 'outstanding_balance_display'
    ]
    list_filter = [
        'status', 'lease_type', 'start_date', 'end_date',
        'unit__property_ref__property_type', 'unit__property_ref__state',
        'auto_renew', 'created_at'
    ]
    search_fields = [
        'lease_id', 'lessee__first_name', 'lessee__last_name',
        'lessee__email', 'unit__unit_number', 'unit__property__name'
    ]
    readonly_fields = [
        'lease_id', 'created_at', 'updated_at', 'lease_duration_display',
        'is_active_display', 'is_expired_display', 'days_remaining',
        'total_payments', 'outstanding_balance_display', 'payments_summary'
    ]
    
    fieldsets = (
        ('Basic Information', {
            'fields': (
                'lease_id', 'unit', 'lessee', 'lead', 'status'
            )
        }),
        ('Lease Terms', {
            'fields': (
                'lease_type', 'start_date', 'end_date', 'move_in_date',
                'move_out_date', 'lease_duration_display'
            )
        }),
        ('Financial Terms', {
            'fields': (
                'monthly_rent', 'security_deposit', 'pet_deposit'
            )
        }),
        ('Payment Terms', {
            'fields': (
                'payment_due_day', 'late_fee_amount', 'late_fee_grace_period'
            )
        }),
        ('Status Information', {
            'fields': (
                'is_active_display', 'is_expired_display', 'days_remaining'
            ),
            'classes': ('collapse',)
        }),
        ('Payment Summary', {
            'fields': (
                'total_payments', 'outstanding_balance_display', 'payments_summary'
            ),
            'classes': ('collapse',)
        }),
        ('Renewal Information', {
            'fields': (
                'auto_renew', 'renewal_notice_days'
            ),
            'classes': ('collapse',)
        }),
        ('Terms and Documents', {
            'fields': (
                'lease_terms', 'document_references', 'special_terms'
            ),
            'classes': ('collapse',)
        }),
        ('System Information', {
            'fields': ('notes', 'created_at', 'updated_at'),
            'classes': ('collapse',)
        })
    )
    
    ordering = ['-start_date']
    date_hierarchy = 'start_date'
    inlines = [LeasePaymentInline]
    
    # Bulk actions
    actions = [
        'activate_leases', 'terminate_leases', 'generate_payments',
        'mark_as_expired'
    ]
    
    def unit_display(self, obj):
        """Display unit with link to property."""
        property_url = reverse('admin:properties_property_change', args=[obj.unit.property.id])
        unit_url = reverse('admin:properties_unit_change', args=[obj.unit.id])
        return format_html(
            '<a href="{}">{}</a> - <a href="{}">{}</a>',
            property_url, obj.unit.property.name,
            unit_url, obj.unit.unit_number
        )
    unit_display.short_description = 'Property - Unit'
    unit_display.admin_order_field = 'unit__property__name'
    
    def lessee_name(self, obj):
        """Display lessee name with link."""
        user_url = reverse('admin:users_user_change', args=[obj.lessee.id])
        return format_html(
            '<a href="{}">{}</a>',
            user_url, obj.lessee.get_full_name()
        )
    lessee_name.short_description = 'Lessee'
    lessee_name.admin_order_field = 'lessee__last_name'
    
    def days_remaining(self, obj):
        """Display days until expiry with color coding."""
        days = obj.days_until_expiry
        if days <= 0:
            return format_html('<span style="color: red;">EXPIRED</span>')
        elif days <= 30:
            return format_html('<span style="color: orange;">{} days</span>', days)
        else:
            return format_html('<span style="color: green;">{} days</span>', days)
    days_remaining.short_description = 'Days Remaining'
    
    def total_payments(self, obj):
        """Display total payments received."""
        total = obj.get_total_payments()
        return f"${total}"
    total_payments.short_description = 'Total Paid'
    
    def outstanding_balance_display(self, obj):
        """Display outstanding balance with color coding."""
        balance = obj.get_outstanding_balance()
        if balance > 0:
            return format_html('<span style="color: red;">${}</span>', balance)
        elif balance < 0:
            return format_html('<span style="color: green;">${}</span>', abs(balance))
        else:
            return format_html('<span style="color: green;">$0.00</span>')
    outstanding_balance_display.short_description = 'Outstanding'
    
    def lease_duration_display(self, obj):
        """Display lease duration in months."""
        return f"{obj.lease_duration_months} months"
    lease_duration_display.short_description = 'Duration'
    
    def is_active_display(self, obj):
        """Display active status."""
        if obj.is_active:
            return format_html('<span style="color: green;">✓ Active</span>')
        else:
            return format_html('<span style="color: red;">✗ Not Active</span>')
    is_active_display.short_description = 'Active'
    
    def is_expired_display(self, obj):
        """Display expired status."""
        if obj.is_expired:
            return format_html('<span style="color: red;">✓ Expired</span>')
        else:
            return format_html('<span style="color: green;">✗ Not Expired</span>')
    is_expired_display.short_description = 'Expired'
    
    def payments_summary(self, obj):
        """Display payments summary."""
        payments = obj.payments.all()
        pending = payments.filter(status='pending').count()
        overdue = payments.filter(status='overdue').count()
        paid = payments.filter(status='paid').count()
        
        return format_html(
            'Paid: {} | Pending: {} | <span style="color: red;">Overdue: {}</span>',
            paid, pending, overdue
        )
    payments_summary.short_description = 'Payments Summary'
    
    def activate_leases(self, request, queryset):
        """Bulk activate leases."""
        updated = queryset.update(status='active')
        self.message_user(request, f'{updated} leases activated.')
    activate_leases.short_description = 'Activate selected leases'
    
    def terminate_leases(self, request, queryset):
        """Bulk terminate leases."""
        updated = queryset.update(status='terminated')
        self.message_user(request, f'{updated} leases terminated.')
    terminate_leases.short_description = 'Terminate selected leases'
    
    def generate_payments(self, request, queryset):
        """Generate rent payments for selected leases."""
        count = 0
        for lease in queryset:
            payments = lease.generate_rent_payments()
            count += len(payments)
        self.message_user(request, f'Generated {count} rent payments.')
    generate_payments.short_description = 'Generate rent payments'
    
    def mark_as_expired(self, request, queryset):
        """Mark selected leases as expired."""
        updated = queryset.update(status='expired')
        self.message_user(request, f'{updated} leases marked as expired.')
    mark_as_expired.short_description = 'Mark as expired'


@admin.register(LeasePayment)
class LeasePaymentAdmin(admin.ModelAdmin):
    """
    🟢 WORKING: Admin interface for LeasePayment model with comprehensive functionality.
    """
    list_display = [
        'payment_id', 'lease_display', 'payment_type', 'amount_due',
        'amount_paid', 'balance_due_display', 'due_date', 'payment_date',
        'status', 'overdue_status'
    ]
    list_filter = [
        'status', 'payment_type', 'payment_method', 'due_date',
        'payment_date', 'late_fee_applied', 'created_at'
    ]
    search_fields = [
        'payment_id', 'lease__lease_id', 'lease__lessee__first_name',
        'lease__lessee__last_name', 'transaction_id'
    ]
    readonly_fields = [
        'payment_id', 'created_at', 'updated_at', 'balance_due_display',
        'overdue_status', 'days_overdue_display', 'calculated_late_fee'
    ]
    
    fieldsets = (
        ('Basic Information', {
            'fields': (
                'payment_id', 'lease', 'payment_type', 'status'
            )
        }),
        ('Financial Details', {
            'fields': (
                'amount_due', 'amount_paid', 'balance_due_display'
            )
        }),
        ('Payment Dates', {
            'fields': (
                'due_date', 'payment_date', 'overdue_status', 'days_overdue_display'
            )
        }),
        ('Payment Information', {
            'fields': (
                'payment_method', 'transaction_id'
            )
        }),
        ('Late Fee Information', {
            'fields': (
                'late_fee_applied', 'late_fee_amount', 'calculated_late_fee'
            ),
            'classes': ('collapse',)
        }),
        ('Additional Information', {
            'fields': ('notes',),
            'classes': ('collapse',)
        }),
        ('System Information', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        })
    )
    
    ordering = ['-due_date']
    date_hierarchy = 'due_date'
    
    # Bulk actions
    actions = [
        'mark_as_paid', 'mark_as_overdue', 'apply_late_fees',
        'send_payment_reminders'
    ]
    
    def lease_display(self, obj):
        """Display lease with link."""
        lease_url = reverse('admin:leases_lease_change', args=[obj.lease.id])
        return format_html(
            '<a href="{}">{}</a><br>{}',
            lease_url, obj.lease.lease_id,
            obj.lease.lessee.get_full_name()
        )
    lease_display.short_description = 'Lease'
    lease_display.admin_order_field = 'lease__lease_id'
    
    def balance_due_display(self, obj):
        """Display balance due with color coding."""
        balance = obj.balance_due
        if balance > 0:
            return format_html('<span style="color: red;">${}</span>', balance)
        else:
            return format_html('<span style="color: green;">$0.00</span>')
    balance_due_display.short_description = 'Balance Due'
    
    def overdue_status(self, obj):
        """Display overdue status."""
        if obj.is_overdue:
            days = obj.days_overdue
            return format_html(
                '<span style="color: red;">OVERDUE ({} days)</span>', days
            )
        return format_html('<span style="color: green;">Current</span>')
    overdue_status.short_description = 'Status'
    
    def days_overdue_display(self, obj):
        """Display days overdue."""
        if obj.is_overdue:
            return f"{obj.days_overdue} days"
        return "Not overdue"
    days_overdue_display.short_description = 'Days Overdue'
    
    def calculated_late_fee(self, obj):
        """Display calculated late fee."""
        fee = obj.calculate_late_fee()
        return f"${fee}"
    calculated_late_fee.short_description = 'Calculated Late Fee'
    
    def mark_as_paid(self, request, queryset):
        """Mark selected payments as paid."""
        updated = 0
        for payment in queryset:
            payment.mark_as_paid()
            updated += 1
        self.message_user(request, f'{updated} payments marked as paid.')
    mark_as_paid.short_description = 'Mark as paid (full amount)'
    
    def mark_as_overdue(self, request, queryset):
        """Mark selected payments as overdue."""
        updated = queryset.filter(
            due_date__lt=timezone.now().date(),
            status='pending'
        ).update(status='overdue')
        self.message_user(request, f'{updated} payments marked as overdue.')
    mark_as_overdue.short_description = 'Mark as overdue'
    
    def apply_late_fees(self, request, queryset):
        """Apply late fees to overdue payments."""
        count = 0
        for payment in queryset:
            if payment.apply_late_fee():
                count += 1
        self.message_user(request, f'Applied late fees to {count} payments.')
    apply_late_fees.short_description = 'Apply late fees'
    
    def send_payment_reminders(self, request, queryset):
        """Send payment reminders (placeholder)."""
        # NOTE: This would integrate with email/SMS system
        count = queryset.filter(status__in=['pending', 'overdue']).count()
        self.message_user(request, f'Would send reminders for {count} payments.')
    send_payment_reminders.short_description = 'Send payment reminders'