"""
Django admin configuration for Properties models.
Comprehensive admin interface with filtering, search, and bulk operations.
"""

from django.contrib import admin
from django.utils.html import format_html
from django.urls import reverse
from django.utils.safestring import mark_safe
from .models import Property, Unit


@admin.register(Property)
class PropertyAdmin(admin.ModelAdmin):
    """
    🟢 WORKING: Admin interface for Property model with comprehensive functionality.
    """
    list_display = [
        'property_id', 'name', 'property_type', 'city', 'state',
        'total_units', 'occupancy_rate_display', 'status',
        'property_manager', 'created_at'
    ]
    list_filter = [
        'status', 'property_type', 'state', 'year_built',
        'created_at', 'updated_at'
    ]
    search_fields = [
        'name', 'property_id', 'street_address', 'city',
        'zip_code', 'property_manager__first_name',
        'property_manager__last_name', 'property_manager__email'
    ]
    readonly_fields = [
        'property_id', 'created_at', 'updated_at',
        'full_address_display', 'occupancy_rate_display',
        'units_summary'
    ]
    
    fieldsets = (
        ('Basic Information', {
            'fields': (
                'property_id', 'name', 'property_type', 'status',
                'property_manager', 'description'
            )
        }),
        ('Address', {
            'fields': (
                'street_address', 'city', 'state', 'zip_code', 'country',
                'full_address_display'
            )
        }),
        ('Location', {
            'fields': (
                'latitude', 'longitude', 'location'
            ),
            'classes': ('collapse',)
        }),
        ('Property Details', {
            'fields': (
                'year_built', 'total_units', 'total_square_feet', 'lot_size',
                'amenities'
            )
        }),
        ('Financial Information', {
            'fields': (
                'purchase_price', 'market_value'
            ),
            'classes': ('collapse',)
        }),
        ('Units Summary', {
            'fields': ('units_summary', 'occupancy_rate_display'),
            'classes': ('collapse',)
        }),
        ('System Information', {
            'fields': ('notes', 'created_at', 'updated_at'),
            'classes': ('collapse',)
        })
    )
    
    ordering = ['-created_at']
    date_hierarchy = 'created_at'
    
    # Bulk actions
    actions = ['activate_properties', 'deactivate_properties']
    
    def occupancy_rate_display(self, obj):
        """Display occupancy rate with color coding."""
        rate = obj.get_occupancy_rate()
        if rate >= 90:
            color = 'green'
        elif rate >= 70:
            color = 'orange'
        else:
            color = 'red'
        return format_html(
            '<span style="color: {};">{:.1f}%</span>',
            color, rate
        )
    occupancy_rate_display.short_description = 'Occupancy Rate'
    
    def full_address_display(self, obj):
        """Display full formatted address."""
        return obj.full_address
    full_address_display.short_description = 'Full Address'
    
    def units_summary(self, obj):
        """Display units summary with links."""
        vacant = obj.get_vacant_units()
        occupied = obj.get_occupied_units()
        total = obj.total_units
        
        # Create links to filtered unit list
        vacant_url = reverse('admin:properties_unit_changelist') + f'?property={obj.id}&status=vacant'
        occupied_url = reverse('admin:properties_unit_changelist') + f'?property={obj.id}&status=occupied'
        
        return format_html(
            'Total: {} | <a href="{}">Vacant: {}</a> | <a href="{}">Occupied: {}</a>',
            total, vacant_url, vacant, occupied_url, occupied
        )
    units_summary.short_description = 'Units Summary'
    
    def activate_properties(self, request, queryset):
        """Bulk activate properties."""
        updated = queryset.update(status='active')
        self.message_user(request, f'{updated} properties activated.')
    activate_properties.short_description = 'Activate selected properties'
    
    def deactivate_properties(self, request, queryset):
        """Bulk deactivate properties."""
        updated = queryset.update(status='inactive')
        self.message_user(request, f'{updated} properties deactivated.')
    deactivate_properties.short_description = 'Deactivate selected properties'


class UnitInline(admin.TabularInline):
    """Inline admin for units within property admin."""
    model = Unit
    extra = 0
    fields = [
        'unit_number', 'unit_type', 'bedrooms', 'bathrooms',
        'square_feet', 'base_rent', 'status', 'available_date'
    ]
    readonly_fields = ['unit_id', 'created_at', 'updated_at']


@admin.register(Unit)
class UnitAdmin(admin.ModelAdmin):
    """
    🟢 WORKING: Admin interface for Unit model with comprehensive functionality.
    """
    list_display = [
        'unit_id', 'unit_number', 'property_name', 'unit_type',
        'bedrooms', 'bathrooms', 'base_rent', 'status',
        'available_date', 'is_available_display'
    ]
    list_filter = [
        'status', 'unit_type', 'bedrooms', 'bathrooms',
        'has_parking', 'pets_allowed', 'property_ref__property_type',
        'property_ref__state', 'created_at'
    ]
    search_fields = [
        'unit_number', 'unit_id', 'property_ref__name',
        'property_ref__street_address', 'property_ref__city'
    ]
    readonly_fields = [
        'unit_id', 'created_at', 'updated_at',
        'monthly_total', 'current_lease_info'
    ]
    
    fieldsets = (
        ('Basic Information', {
            'fields': (
                'unit_id', 'property_ref', 'unit_number', 'unit_type', 'status'
            )
        }),
        ('Unit Specifications', {
            'fields': (
                'bedrooms', 'bathrooms', 'square_feet', 'floor_number'
            )
        }),
        ('Rental Information', {
            'fields': (
                'base_rent', 'security_deposit', 'pet_deposit',
                'monthly_total', 'available_date'
            )
        }),
        ('Features & Amenities', {
            'fields': (
                'has_balcony', 'has_parking', 'parking_spaces',
                'has_storage', 'pets_allowed', 'amenities'
            )
        }),
        ('Current Lease', {
            'fields': ('current_lease_info',),
            'classes': ('collapse',)
        }),
        ('Additional Information', {
            'fields': ('description', 'notes'),
            'classes': ('collapse',)
        }),
        ('System Information', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        })
    )
    
    ordering = ['property_ref__name', 'unit_number']
    date_hierarchy = 'created_at'
    
    # Bulk actions
    actions = ['mark_vacant', 'mark_maintenance', 'mark_occupied']
    
    def property_name(self, obj):
        """Display property name with link."""
        url = reverse('admin:properties_property_change', args=[obj.property_ref.id])
        return format_html('<a href="{}">{}</a>', url, obj.property_ref.name)
    property_name.short_description = 'Property'
    property_name.admin_order_field = 'property_ref__name'
    
    def is_available_display(self, obj):
        """Display availability status with icon."""
        if obj.is_available:
            return format_html('<span style="color: green;">✓ Available</span>')
        else:
            return format_html('<span style="color: red;">✗ Not Available</span>')
    is_available_display.short_description = 'Available'
    
    def current_lease_info(self, obj):
        """Display current lease information."""
        current_lease = obj.get_current_lease()
        if current_lease:
            lease_url = reverse('admin:leases_lease_change', args=[current_lease.id])
            return format_html(
                '<a href="{}">Lease {}</a><br>Tenant: {}<br>Rent: ${}<br>Expires: {}',
                lease_url, current_lease.lease_id,
                current_lease.lessee.get_full_name(),
                current_lease.monthly_rent,
                current_lease.end_date
            )
        return 'No active lease'
    current_lease_info.short_description = 'Current Lease'
    
    def mark_vacant(self, request, queryset):
        """Bulk mark units as vacant."""
        updated = queryset.update(status='vacant')
        self.message_user(request, f'{updated} units marked as vacant.')
    mark_vacant.short_description = 'Mark selected units as vacant'
    
    def mark_maintenance(self, request, queryset):
        """Bulk mark units as under maintenance."""
        updated = queryset.update(status='maintenance')
        self.message_user(request, f'{updated} units marked as under maintenance.')
    mark_maintenance.short_description = 'Mark selected units as under maintenance'
    
    def mark_occupied(self, request, queryset):
        """Bulk mark units as occupied."""
        updated = queryset.update(status='occupied')
        self.message_user(request, f'{updated} units marked as occupied.')
    mark_occupied.short_description = 'Mark selected units as occupied'


# Register the inline with PropertyAdmin
PropertyAdmin.inlines = [UnitInline]