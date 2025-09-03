"""
Django admin configuration for Maintenance models.
Comprehensive admin interface for maintenance management.
"""

from django.contrib import admin
from django.utils.html import format_html
from django.urls import reverse
from django.utils import timezone
from .models import (
    MaintenanceCategory, MaintenanceRequest, MaintenanceVendor,
    WorkOrder, ServiceAssignment
)


@admin.register(MaintenanceCategory)
class MaintenanceCategoryAdmin(admin.ModelAdmin):
    """Admin interface for MaintenanceCategory model."""
    
    list_display = [
        'category_id', 'name', 'tenant_accessible', 'is_active',
        'sla_display', 'created_at'
    ]
    list_filter = ['is_active', 'tenant_accessible', 'created_at']
    search_fields = ['name', 'category_id', 'description']
    readonly_fields = ['category_id', 'created_at', 'updated_at']
    
    fieldsets = (
        ('Basic Information', {
            'fields': ('category_id', 'name', 'description')
        }),
        ('SLA Configuration', {
            'fields': (
                'low_priority_sla', 'medium_priority_sla',
                'high_priority_sla', 'emergency_sla'
            )
        }),
        ('Access Control', {
            'fields': ('tenant_accessible', 'is_active')
        }),
        ('System Information', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        })
    )
    
    def sla_display(self, obj):
        """Display SLA times."""
        return format_html(
            'Emergency: {}h | High: {}h | Medium: {}h | Low: {}h',
            obj.emergency_sla, obj.high_priority_sla,
            obj.medium_priority_sla, obj.low_priority_sla
        )
    sla_display.short_description = 'SLA Times'


@admin.register(MaintenanceRequest)
class MaintenanceRequestAdmin(admin.ModelAdmin):
    """Admin interface for MaintenanceRequest model."""
    
    list_display = [
        'request_id', 'title', 'unit_display', 'category', 'priority',
        'status', 'requested_by', 'overdue_display', 'submitted_at'
    ]
    list_filter = [
        'status', 'priority', 'category', 'tenant_accessible',
        'submitted_at', 'unit__property_ref'
    ]
    search_fields = [
        'request_id', 'title', 'description', 'requested_by__email',
        'unit__unit_number', 'unit__property_ref__name'
    ]
    readonly_fields = [
        'request_id', 'submitted_at', 'assigned_at', 'started_at',
        'completed_at', 'closed_at', 'sla_info'
    ]
    
    fieldsets = (
        ('Request Information', {
            'fields': ('request_id', 'title', 'description', 'category')
        }),
        ('Location & Assignment', {
            'fields': ('unit', 'requested_by', 'assigned_to')
        }),
        ('Priority & Status', {
            'fields': ('priority', 'status', 'sla_info')
        }),
        ('Scheduling', {
            'fields': ('requested_completion_date', 'scheduled_date')
        }),
        ('Contact Information', {
            'fields': ('contact_phone', 'contact_email'),
            'classes': ('collapse',)
        }),
        ('Notes', {
            'fields': ('notes', 'tenant_notes'),
            'classes': ('collapse',)
        }),
        ('Timestamps', {
            'fields': (
                'submitted_at', 'assigned_at', 'started_at',
                'completed_at', 'closed_at'
            ),
            'classes': ('collapse',)
        })
    )
    
    actions = ['mark_assigned', 'mark_in_progress', 'mark_completed']
    
    def unit_display(self, obj):
        """Display unit with link to property."""
        property_url = reverse('admin:properties_property_change', args=[obj.unit.property_ref.id])
        return format_html(
            '<a href="{}">{}</a> - {}',
            property_url, obj.unit.property_ref.name, obj.unit.unit_number
        )
    unit_display.short_description = 'Unit'
    
    def overdue_display(self, obj):
        """Display overdue status."""
        if obj.is_overdue():
            return format_html('<span style="color: red;">OVERDUE</span>')
        return ''
    overdue_display.short_description = 'Overdue'
    
    def sla_info(self, obj):
        """Display SLA information."""
        sla_hours = obj.get_sla_hours()
        deadline = obj.get_sla_deadline()
        return format_html(
            'SLA: {} hours<br>Deadline: {}',
            sla_hours, deadline.strftime('%Y-%m-%d %H:%M')
        )
    sla_info.short_description = 'SLA Information'
    
    def mark_assigned(self, request, queryset):
        """Mark requests as assigned."""
        updated = queryset.update(status='assigned')
        self.message_user(request, f'{updated} requests marked as assigned.')
    mark_assigned.short_description = 'Mark selected requests as assigned'
    
    def mark_in_progress(self, request, queryset):
        """Mark requests as in progress."""
        updated = queryset.update(status='in_progress')
        self.message_user(request, f'{updated} requests marked as in progress.')
    mark_in_progress.short_description = 'Mark selected requests as in progress'
    
    def mark_completed(self, request, queryset):
        """Mark requests as completed."""
        updated = queryset.update(status='completed')
        self.message_user(request, f'{updated} requests marked as completed.')
    mark_completed.short_description = 'Mark selected requests as completed'


@admin.register(MaintenanceVendor)
class MaintenanceVendorAdmin(admin.ModelAdmin):
    """Admin interface for MaintenanceVendor model."""
    
    list_display = [
        'vendor_id', 'name', 'contact_name', 'phone', 'hourly_rate',
        'rating_display', 'insurance_status', 'is_active'
    ]
    list_filter = [
        'is_active', 'is_preferred', 'categories',
        'insurance_expiry', 'created_at'
    ]
    search_fields = [
        'vendor_id', 'name', 'contact_name', 'phone', 'email',
        'license_number'
    ]
    readonly_fields = [
        'vendor_id', 'created_at', 'updated_at', 'total_jobs'
    ]
    filter_horizontal = ['categories']
    
    fieldsets = (
        ('Basic Information', {
            'fields': ('vendor_id', 'name', 'contact_name', 'phone', 'email')
        }),
        ('Address', {
            'fields': (
                'address_line1', 'address_line2', 'city', 'state', 'zip_code'
            ),
            'classes': ('collapse',)
        }),
        ('Service Information', {
            'fields': ('specialties', 'categories', 'hourly_rate')
        }),
        ('Performance', {
            'fields': ('average_rating', 'total_jobs'),
            'classes': ('collapse',)
        }),
        ('Insurance & Licensing', {
            'fields': (
                'license_number', 'insurance_company',
                'insurance_policy_number', 'insurance_expiry'
            ),
            'classes': ('collapse',)
        }),
        ('Status', {
            'fields': ('is_active', 'is_preferred')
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
    
    def rating_display(self, obj):
        """Display vendor rating."""
        return obj.get_rating_display()
    rating_display.short_description = 'Rating'
    
    def insurance_status(self, obj):
        """Display insurance status."""
        if obj.is_insurance_expired():
            return format_html('<span style="color: red;">EXPIRED</span>')
        elif obj.insurance_expiry:
            return format_html('<span style="color: green;">Valid</span>')
        return 'Not specified'
    insurance_status.short_description = 'Insurance Status'


@admin.register(WorkOrder)
class WorkOrderAdmin(admin.ModelAdmin):
    """Admin interface for WorkOrder model."""
    
    list_display = [
        'work_order_id', 'title', 'maintenance_request', 'assigned_to',
        'status', 'cost_display', 'due_date', 'created_at'
    ]
    list_filter = [
        'status', 'due_date', 'created_at',
        'maintenance_request__priority',
        'maintenance_request__category'
    ]
    search_fields = [
        'work_order_id', 'title', 'description',
        'maintenance_request__request_id', 'assigned_to__email'
    ]
    readonly_fields = [
        'work_order_id', 'created_at', 'updated_at',
        'started_at', 'completed_at', 'cost_variance', 'time_info'
    ]
    
    fieldsets = (
        ('Work Order Information', {
            'fields': ('work_order_id', 'maintenance_request', 'title', 'description')
        }),
        ('Assignment & Status', {
            'fields': ('assigned_to', 'status')
        }),
        ('Scheduling', {
            'fields': ('due_date', 'scheduled_start')
        }),
        ('Cost Tracking', {
            'fields': ('estimated_cost', 'actual_cost', 'cost_variance')
        }),
        ('Time Tracking', {
            'fields': ('estimated_hours', 'started_at', 'completed_at', 'time_info')
        }),
        ('Notes', {
            'fields': ('notes', 'completion_notes'),
            'classes': ('collapse',)
        }),
        ('System Information', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        })
    )
    
    def cost_display(self, obj):
        """Display cost information."""
        if obj.estimated_cost and obj.actual_cost:
            variance = obj.get_cost_variance()
            color = 'red' if variance > 0 else 'green'
            return format_html(
                'Est: ${} | Act: ${}<br><span style="color: {};">Var: ${}</span>',
                obj.estimated_cost, obj.actual_cost, color, variance
            )
        elif obj.estimated_cost:
            return f"Est: ${obj.estimated_cost}"
        return "Not specified"
    cost_display.short_description = 'Cost'
    
    def cost_variance(self, obj):
        """Display cost variance."""
        variance = obj.get_cost_variance()
        if variance is not None:
            color = 'red' if variance > 0 else 'green'
            return format_html('<span style="color: {};">${}</span>', color, variance)
        return 'N/A'
    cost_variance.short_description = 'Cost Variance'
    
    def time_info(self, obj):
        """Display time information."""
        actual_hours = obj.get_actual_hours()
        time_variance = obj.get_time_variance()
        
        if actual_hours and time_variance is not None:
            color = 'red' if time_variance > 0 else 'green'
            return format_html(
                'Actual: {:.1f}h<br><span style="color: {};">Variance: {:.1f}h</span>',
                actual_hours, color, time_variance
            )
        return 'Not completed'
    time_info.short_description = 'Time Information'


@admin.register(ServiceAssignment)
class ServiceAssignmentAdmin(admin.ModelAdmin):
    """Admin interface for ServiceAssignment model."""
    
    list_display = [
        'assignment_id', 'vendor', 'work_order', 'status',
        'scheduled_date', 'cost_display', 'assigned_at'
    ]
    list_filter = [
        'status', 'scheduled_date', 'assigned_at', 'vendor'
    ]
    search_fields = [
        'assignment_id', 'vendor__name', 'work_order__work_order_id',
        'work_order__title'
    ]
    readonly_fields = [
        'assignment_id', 'assigned_at', 'accepted_at',
        'started_at', 'completed_at', 'cost_variance_display'
    ]
    
    fieldsets = (
        ('Assignment Information', {
            'fields': ('assignment_id', 'work_order', 'vendor', 'assigned_by')
        }),
        ('Status & Scheduling', {
            'fields': ('status', 'scheduled_date', 'scheduled_time')
        }),
        ('Cost Information', {
            'fields': ('estimated_cost', 'actual_cost', 'cost_variance_display')
        }),
        ('Timestamps', {
            'fields': (
                'assigned_at', 'accepted_at', 'started_at', 'completed_at'
            ),
            'classes': ('collapse',)
        }),
        ('Notes', {
            'fields': ('assignment_notes', 'completion_notes'),
            'classes': ('collapse',)
        })
    )
    
    def cost_display(self, obj):
        """Display cost information."""
        if obj.estimated_cost and obj.actual_cost:
            return f"${obj.actual_cost} (Est: ${obj.estimated_cost})"
        elif obj.estimated_cost:
            return f"Est: ${obj.estimated_cost}"
        return "Not specified"
    cost_display.short_description = 'Cost'
    
    def cost_variance_display(self, obj):
        """Display cost variance."""
        variance = obj.get_cost_variance()
        if variance != 0:
            color = 'red' if variance > 0 else 'green'
            return format_html('<span style="color: {};">${}</span>', color, variance)
        return '$0.00'
    cost_variance_display.short_description = 'Cost Variance'