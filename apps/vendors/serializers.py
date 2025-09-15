"""
Vendor Management System Serializers for LeaseMax - Phase 4
Comprehensive serializers for vendor operations, portal management,
performance tracking, and intelligent matching.
"""

from rest_framework import serializers
from decimal import Decimal
from django.utils import timezone
from django.core.exceptions import ValidationError
from .models import (
    VendorProfile,
    VendorCertification,
    VendorServiceCatalog,
    VendorPerformanceMetrics,
    VendorAvailability,
    VendorTerritory
)


class VendorCertificationSerializer(serializers.ModelSerializer):
    """
    WORKING: Serializer for VendorCertification with expiry validation.
    Handles certification data, document uploads, and renewal tracking.
    """
    days_until_expiry = serializers.SerializerMethodField()
    is_expired = serializers.SerializerMethodField()
    is_expiring_soon = serializers.SerializerMethodField()
    verification_status = serializers.SerializerMethodField()
    
    class Meta:
        model = VendorCertification
        fields = [
            'id', 'certification_id', 'certification_type', 'name',
            'description', 'issuing_authority', 'certificate_number',
            'issue_date', 'expiry_date', 'coverage_amount',
            'document_file', 'is_active', 'is_verified',
            'verified_by', 'verified_at', 'renewal_required',
            'auto_renewal', 'renewal_reminder_days', 'notes',
            'created_at', 'updated_at',
            # Computed fields
            'days_until_expiry', 'is_expired', 'is_expiring_soon',
            'verification_status',
        ]
        read_only_fields = [
            'id', 'certification_id', 'verified_by', 'verified_at',
            'created_at', 'updated_at', 'days_until_expiry',
            'is_expired', 'is_expiring_soon', 'verification_status',
        ]
    
    def get_days_until_expiry(self, obj):
        """Get days until certification expires."""
        return obj.days_until_expiry()
    
    def get_is_expired(self, obj):
        """Check if certification is expired."""
        return obj.is_expired()
    
    def get_is_expiring_soon(self, obj):
        """Check if certification is expiring soon."""
        return obj.is_expiring_soon()
    
    def get_verification_status(self, obj):
        """Get human-readable verification status."""
        if obj.is_verified:
            return f"Verified by {obj.verified_by}" if obj.verified_by else "Verified"
        return "Pending Verification"
    
    def validate(self, data):
        """Validate certification data."""
        # Ensure expiry date is after issue date
        issue_date = data.get('issue_date')
        expiry_date = data.get('expiry_date')
        
        if issue_date and expiry_date and expiry_date <= issue_date:
            raise serializers.ValidationError(
                "Expiry date must be after issue date"
            )
        
        return data


class VendorTerritorySerializer(serializers.ModelSerializer):
    """
    =� WORKING: Serializer for VendorTerritory with geographic validation.
    Handles territory coverage, ZIP code mapping, and distance calculations.
    """
    zip_code_count = serializers.SerializerMethodField()
    is_currently_active = serializers.SerializerMethodField()
    coverage_area_display = serializers.SerializerMethodField()
    
    class Meta:
        model = VendorTerritory
        fields = [
            'id', 'territory_id', 'territory_name', 'description',
            'city', 'state', 'zip_codes', 'center_latitude',
            'center_longitude', 'radius_miles', 'is_primary',
            'priority_level', 'coverage_type', 'travel_charge_per_mile',
            'minimum_service_charge', 'emergency_surcharge',
            'standard_response_hours', 'emergency_response_hours',
            'availability_pattern', 'is_active', 'effective_date',
            'end_date', 'notes', 'special_instructions',
            'created_at', 'updated_at',
            # Computed fields
            'zip_code_count', 'is_currently_active', 'coverage_area_display',
        ]
        read_only_fields = [
            'id', 'territory_id', 'created_at', 'updated_at',
            'zip_code_count', 'is_currently_active', 'coverage_area_display',
        ]
    
    def get_zip_code_count(self, obj):
        """Get count of ZIP codes in territory."""
        return len(obj.zip_codes) if obj.zip_codes else 0
    
    def get_is_currently_active(self, obj):
        """Check if territory is currently active."""
        return obj.is_currently_active()
    
    def get_coverage_area_display(self, obj):
        """Get formatted coverage area description."""
        parts = []
        if obj.city:
            parts.append(obj.city)
        if obj.state:
            parts.append(obj.state)
        if obj.radius_miles:
            parts.append(f"{obj.radius_miles} mile radius")
        return ", ".join(parts) if parts else "Coverage area not defined"
    
    def validate(self, data):
        """Validate territory data."""
        # Validate coordinates
        latitude = data.get('center_latitude')
        longitude = data.get('center_longitude')
        
        if latitude is not None and not (-90 <= float(latitude) <= 90):
            raise serializers.ValidationError(
                "Latitude must be between -90 and 90"
            )
        
        if longitude is not None and not (-180 <= float(longitude) <= 180):
            raise serializers.ValidationError(
                "Longitude must be between -180 and 180"
            )
        
        # Validate date range
        effective_date = data.get('effective_date')
        end_date = data.get('end_date')
        
        if end_date and effective_date and end_date <= effective_date:
            raise serializers.ValidationError(
                "End date must be after effective date"
            )
        
        return data


class VendorServiceCatalogSerializer(serializers.ModelSerializer):
    """
    =� WORKING: Serializer for VendorServiceCatalog with pricing calculations.
    Handles service offerings, pricing models, and availability status.
    """
    warranty_days = serializers.SerializerMethodField()
    estimated_cost_display = serializers.SerializerMethodField()
    service_category_display = serializers.SerializerMethodField()
    availability_status = serializers.SerializerMethodField()
    
    class Meta:
        model = VendorServiceCatalog
        fields = [
            'id', 'service_id', 'service_name', 'description',
            'primary_category', 'secondary_categories', 'pricing_model',
            'base_rate', 'minimum_charge', 'emergency_rate',
            'weekend_rate', 'estimated_duration_hours', 'materials_included',
            'travel_charge', 'is_available', 'is_emergency_service',
            'warranty_period', 'custom_warranty_days', 'requires_permit',
            'requires_inspection', 'minimum_notice_hours',
            'service_radius_miles', 'is_active', 'notes',
            'created_at', 'updated_at',
            # Computed fields
            'warranty_days', 'estimated_cost_display',
            'service_category_display', 'availability_status',
        ]
        read_only_fields = [
            'id', 'service_id', 'created_at', 'updated_at',
            'warranty_days', 'estimated_cost_display',
            'service_category_display', 'availability_status',
        ]
    
    def get_warranty_days(self, obj):
        """Get warranty period in days."""
        return obj.get_warranty_days()
    
    def get_estimated_cost_display(self, obj):
        """Get formatted estimated cost display."""
        if obj.pricing_model == 'hourly':
            rate = obj.base_rate or Decimal('0.00')
            return f"${rate}/hour"
        elif obj.pricing_model == 'flat_rate':
            rate = obj.base_rate or Decimal('0.00')
            return f"${rate} flat rate"
        elif obj.pricing_model == 'per_unit':
            rate = obj.base_rate or Decimal('0.00')
            return f"${rate}/unit"
        else:
            return "Custom estimate required"
    
    def get_service_category_display(self, obj):
        """Get formatted service category display."""
        categories = [obj.get_primary_category_display()]
        if obj.secondary_categories:
            categories.extend(obj.secondary_categories)
        return ", ".join(categories)
    
    def get_availability_status(self, obj):
        """Get service availability status."""
        if not obj.is_active:
            return "Inactive"
        elif not obj.is_available:
            return "Temporarily Unavailable"
        elif obj.is_emergency_service:
            return "Available (Including Emergency)"
        else:
            return "Available"


class VendorAvailabilitySerializer(serializers.ModelSerializer):
    """
    =� WORKING: Serializer for VendorAvailability with booking management.
    Handles scheduling, capacity tracking, and real-time availability.
    """
    duration_hours = serializers.SerializerMethodField()
    remaining_capacity = serializers.SerializerMethodField()
    availability_status = serializers.SerializerMethodField()
    booking_info = serializers.SerializerMethodField()
    
    class Meta:
        model = VendorAvailability
        fields = [
            'id', 'availability_id', 'date', 'start_time', 'end_time',
            'is_available', 'is_booked', 'emergency_available',
            'max_concurrent_jobs', 'current_bookings', 'service_types',
            'recurrence_type', 'recurrence_end_date', 'work_location',
            'travel_radius_miles', 'special_rate', 'is_active',
            'notes', 'booked_by', 'booking_reference', 'booked_at',
            'created_at', 'updated_at',
            # Computed fields
            'duration_hours', 'remaining_capacity',
            'availability_status', 'booking_info',
        ]
        read_only_fields = [
            'id', 'availability_id', 'current_bookings', 'booked_by',
            'booking_reference', 'booked_at', 'created_at', 'updated_at',
            'duration_hours', 'remaining_capacity', 'availability_status',
            'booking_info',
        ]
    
    def get_duration_hours(self, obj):
        """Get duration of availability window in hours."""
        return obj.get_duration_hours()
    
    def get_remaining_capacity(self, obj):
        """Get remaining booking capacity."""
        return obj.remaining_capacity()
    
    def get_availability_status(self, obj):
        """Get availability status."""
        if not obj.is_active:
            return "Inactive"
        elif not obj.is_available:
            return "Unavailable"
        elif obj.is_booked:
            return "Fully Booked"
        elif obj.current_bookings > 0:
            return f"Partially Booked ({obj.remaining_capacity()} slots remaining)"
        else:
            return "Available"
    
    def get_booking_info(self, obj):
        """Get booking information if booked."""
        if obj.booked_by:
            return {
                'booked_by': str(obj.booked_by),
                'booking_reference': obj.booking_reference,
                'booked_at': obj.booked_at,
                'current_bookings': obj.current_bookings,
            }
        return None
    
    def validate(self, data):
        """Validate availability data."""
        # Ensure end time is after start time
        start_time = data.get('start_time')
        end_time = data.get('end_time')
        
        if start_time and end_time and end_time <= start_time:
            raise serializers.ValidationError(
                "End time must be after start time"
            )
        
        return data


class VendorPerformanceMetricsSerializer(serializers.ModelSerializer):
    """
    =� WORKING: Serializer for VendorPerformanceMetrics with KPI calculations.
    Handles performance tracking, scoring algorithms, and grade calculations.
    """
    completion_rate = serializers.SerializerMethodField()
    performance_grade = serializers.SerializerMethodField()
    period_duration_days = serializers.SerializerMethodField()
    metrics_summary = serializers.SerializerMethodField()
    
    class Meta:
        model = VendorPerformanceMetrics
        fields = [
            'id', 'metrics_id', 'period_start', 'period_end',
            'total_jobs', 'completed_jobs', 'cancelled_jobs',
            'average_response_hours', 'average_completion_hours',
            'on_time_completion_rate', 'average_rating', 'total_ratings',
            'average_cost_variance', 'total_revenue', 'no_show_rate',
            'cancellation_rate', 'insurance_compliance_score',
            'certification_compliance_score', 'overall_score',
            'quality_score', 'reliability_score', 'efficiency_score',
            'compliance_score', 'calculated_at', 'calculation_method',
            'created_at', 'updated_at',
            # Computed fields
            'completion_rate', 'performance_grade',
            'period_duration_days', 'metrics_summary',
        ]
        read_only_fields = [
            'id', 'metrics_id', 'calculated_at', 'created_at', 'updated_at',
            'completion_rate', 'performance_grade', 'period_duration_days',
            'metrics_summary',
        ]
    
    def get_completion_rate(self, obj):
        """Get job completion rate percentage."""
        return float(obj.calculate_completion_rate())
    
    def get_performance_grade(self, obj):
        """Get performance grade letter."""
        return obj.get_performance_grade()
    
    def get_period_duration_days(self, obj):
        """Get duration of metrics period in days."""
        if obj.period_start and obj.period_end:
            return (obj.period_end - obj.period_start).days
        return 0
    
    def get_metrics_summary(self, obj):
        """Get summary of key metrics."""
        return {
            'completion_rate': float(obj.calculate_completion_rate()),
            'average_rating': float(obj.average_rating) if obj.average_rating else None,
            'overall_score': float(obj.overall_score) if obj.overall_score else None,
            'performance_grade': obj.get_performance_grade(),
            'total_revenue': float(obj.total_revenue),
            'jobs_completed': obj.completed_jobs,
        }


class VendorProfileSerializer(serializers.ModelSerializer):
    """
    =� WORKING: Comprehensive VendorProfile serializer with related data.
    Includes business information, portal access, and performance summaries.
    """
    full_business_address = serializers.SerializerMethodField()
    active_certifications_count = serializers.SerializerMethodField()
    expired_certifications_count = serializers.SerializerMethodField()
    has_valid_insurance = serializers.SerializerMethodField()
    service_categories = serializers.SerializerMethodField()
    territory_coverage = serializers.SerializerMethodField()
    latest_performance = serializers.SerializerMethodField()
    portal_status = serializers.SerializerMethodField()
    
    # Related data (optional, controlled by request context)
    certifications = VendorCertificationSerializer(many=True, read_only=True)
    service_catalog = VendorServiceCatalogSerializer(many=True, read_only=True)
    territories = VendorTerritorySerializer(many=True, read_only=True)
    
    class Meta:
        model = VendorProfile
        fields = [
            'id', 'vendor_code', 'business_name', 'trade_name',
            'business_type', 'tax_id', 'primary_contact_name',
            'primary_phone', 'primary_email', 'secondary_contact_name',
            'secondary_phone', 'secondary_email', 'business_address_line1',
            'business_address_line2', 'business_city', 'business_state',
            'business_zip_code', 'business_country', 'mailing_address_same',
            'mailing_address_line1', 'mailing_address_line2',
            'mailing_city', 'mailing_state', 'mailing_zip_code',
            'mailing_country', 'portal_access_enabled', 'portal_username',
            'portal_last_login', 'portal_created_at', 'is_active',
            'is_verified', 'is_preferred', 'verification_date',
            'verified_by', 'website', 'description', 'established_year',
            'employee_count', 'internal_notes', 'created_at', 'updated_at',
            # Computed fields
            'full_business_address', 'active_certifications_count',
            'expired_certifications_count', 'has_valid_insurance',
            'service_categories', 'territory_coverage', 'latest_performance',
            'portal_status',
            # Related data
            'certifications', 'service_catalog', 'territories',
        ]
        read_only_fields = [
            'id', 'vendor_code', 'portal_username', 'portal_last_login',
            'portal_created_at', 'verified_by', 'verification_date',
            'created_at', 'updated_at', 'full_business_address',
            'active_certifications_count', 'expired_certifications_count',
            'has_valid_insurance', 'service_categories', 'territory_coverage',
            'latest_performance', 'portal_status',
        ]
    
    def get_full_business_address(self, obj):
        """Get formatted full business address."""
        return obj.get_full_business_address()
    
    def get_active_certifications_count(self, obj):
        """Get count of active certifications."""
        return obj.get_active_certifications().count()
    
    def get_expired_certifications_count(self, obj):
        """Get count of expired certifications."""
        return obj.get_expired_certifications().count()
    
    def get_has_valid_insurance(self, obj):
        """Check if vendor has valid insurance."""
        return obj.has_valid_insurance()
    
    def get_service_categories(self, obj):
        """Get list of service categories offered."""
        categories = set()
        for service in obj.service_catalog.filter(is_active=True):
            categories.add(service.get_primary_category_display())
            if service.secondary_categories:
                categories.update(service.secondary_categories)
        return list(categories)
    
    def get_territory_coverage(self, obj):
        """Get territory coverage summary."""
        territories = obj.territories.filter(is_active=True)
        if not territories.exists():
            return None
        
        states = set()
        total_zip_codes = 0
        
        for territory in territories:
            if territory.state:
                states.add(territory.state)
            total_zip_codes += len(territory.zip_codes) if territory.zip_codes else 0
        
        return {
            'states_covered': list(states),
            'total_zip_codes': total_zip_codes,
            'territory_count': territories.count(),
        }
    
    def get_latest_performance(self, obj):
        """Get latest performance metrics summary."""
        latest_metrics = obj.performance_metrics.order_by('-period_end').first()
        if not latest_metrics:
            return None
        
        return {
            'period_end': latest_metrics.period_end,
            'overall_score': float(latest_metrics.overall_score) if latest_metrics.overall_score else None,
            'performance_grade': latest_metrics.get_performance_grade(),
            'completed_jobs': latest_metrics.completed_jobs,
            'average_rating': float(latest_metrics.average_rating) if latest_metrics.average_rating else None,
        }
    
    def get_portal_status(self, obj):
        """Get vendor portal status."""
        if not obj.portal_access_enabled:
            return "Portal access disabled"
        elif obj.portal_last_login:
            return f"Last login: {obj.portal_last_login.strftime('%Y-%m-%d %H:%M')}"
        elif obj.portal_created_at:
            return f"Portal created: {obj.portal_created_at.strftime('%Y-%m-%d')} (Never logged in)"
        else:
            return "Portal access enabled (Not set up)"


class VendorPortalSerializer(serializers.ModelSerializer):
    """
    =� WORKING: Specialized serializer for vendor self-service portal.
    Provides limited, portal-specific fields for vendor users.
    """
    upcoming_jobs = serializers.SerializerMethodField()
    availability_summary = serializers.SerializerMethodField()
    recent_performance = serializers.SerializerMethodField()
    certification_alerts = serializers.SerializerMethodField()
    
    class Meta:
        model = VendorProfile
        fields = [
            'vendor_code', 'business_name', 'trade_name',
            'primary_contact_name', 'primary_phone', 'primary_email',
            'website', 'description', 'portal_last_login',
            # Portal-specific computed fields
            'upcoming_jobs', 'availability_summary',
            'recent_performance', 'certification_alerts',
        ]
        read_only_fields = [
            'vendor_code', 'portal_last_login', 'upcoming_jobs',
            'availability_summary', 'recent_performance',
            'certification_alerts',
        ]
    
    def get_upcoming_jobs(self, obj):
        """Get summary of upcoming job assignments."""
        # This would integrate with work order system
        # For now, return placeholder data
        return {
            'total_upcoming': 0,
            'this_week': 0,
            'emergency_calls': 0,
        }
    
    def get_availability_summary(self, obj):
        """Get vendor availability summary."""
        today = timezone.now().date()
        week_from_today = today + timezone.timedelta(days=7)
        
        availability = obj.availability_schedule.filter(
            date__range=[today, week_from_today],
            is_active=True
        )
        
        return {
            'slots_this_week': availability.count(),
            'available_slots': availability.filter(is_available=True, is_booked=False).count(),
            'booked_slots': availability.filter(is_booked=True).count(),
        }
    
    def get_recent_performance(self, obj):
        """Get recent performance summary."""
        latest_metrics = obj.performance_metrics.order_by('-period_end').first()
        if not latest_metrics:
            return None
        
        return {
            'overall_score': float(latest_metrics.overall_score) if latest_metrics.overall_score else None,
            'performance_grade': latest_metrics.get_performance_grade(),
            'completed_jobs': latest_metrics.completed_jobs,
            'average_rating': float(latest_metrics.average_rating) if latest_metrics.average_rating else None,
            'period': f"{latest_metrics.period_start} to {latest_metrics.period_end}",
        }
    
    def get_certification_alerts(self, obj):
        """Get certification expiry alerts."""
        expiring_soon = obj.certifications.filter(
            is_active=True,
            expiry_date__gte=timezone.now().date(),
            expiry_date__lte=timezone.now().date() + timezone.timedelta(days=30)
        )
        
        expired = obj.certifications.filter(
            expiry_date__lt=timezone.now().date()
        )
        
        return {
            'expiring_soon_count': expiring_soon.count(),
            'expired_count': expired.count(),
            'expiring_soon': [
                {
                    'name': cert.name,
                    'expiry_date': cert.expiry_date,
                    'days_remaining': cert.days_until_expiry(),
                }
                for cert in expiring_soon
            ],
        }


class VendorMatchingSerializer(serializers.Serializer):
    """
    =� WORKING: Serializer for intelligent vendor matching requests.
    Handles search criteria and matching algorithm parameters.
    """
    service_category = serializers.CharField(required=True)
    location_zip_code = serializers.CharField(required=False, allow_blank=True)
    location_latitude = serializers.DecimalField(
        max_digits=10, decimal_places=7, required=False, allow_null=True
    )
    location_longitude = serializers.DecimalField(
        max_digits=10, decimal_places=7, required=False, allow_null=True
    )
    
    # Service requirements
    is_emergency = serializers.BooleanField(default=False)
    required_availability_date = serializers.DateField(required=False, allow_null=True)
    required_availability_time = serializers.TimeField(required=False, allow_null=True)
    estimated_duration_hours = serializers.DecimalField(
        max_digits=5, decimal_places=2, required=False, allow_null=True
    )
    
    # Matching preferences
    max_distance_miles = serializers.IntegerField(default=50, min_value=1, max_value=500)
    min_performance_score = serializers.DecimalField(
        max_digits=5, decimal_places=2, default=70.00,
        min_value=0.00, max_value=100.00
    )
    preferred_vendors_only = serializers.BooleanField(default=False)
    max_results = serializers.IntegerField(default=10, min_value=1, max_value=50)
    
    # Sorting preferences
    SORT_CHOICES = [
        ('performance', 'Performance Score'),
        ('distance', 'Distance'),
        ('price', 'Price'),
        ('availability', 'Availability'),
        ('rating', 'Customer Rating'),
    ]
    sort_by = serializers.ChoiceField(
        choices=SORT_CHOICES, default='performance'
    )
    
    def validate(self, data):
        """Validate matching criteria."""
        # Require either ZIP code or coordinates for location-based matching
        if not data.get('location_zip_code') and not (
            data.get('location_latitude') and data.get('location_longitude')
        ):
            # Location is optional - can match without location constraints
            pass
        
        return data


class VendorMatchResultSerializer(serializers.Serializer):
    """
    =� WORKING: Serializer for vendor matching results.
    Provides matched vendor data with scoring and availability information.
    """
    vendor = VendorProfileSerializer(read_only=True)
    match_score = serializers.DecimalField(max_digits=5, decimal_places=2, read_only=True)
    distance_miles = serializers.DecimalField(
        max_digits=8, decimal_places=2, read_only=True, allow_null=True
    )
    estimated_cost = serializers.DecimalField(
        max_digits=10, decimal_places=2, read_only=True, allow_null=True
    )
    availability_status = serializers.CharField(read_only=True)
    next_available_slot = serializers.DateTimeField(read_only=True, allow_null=True)
    service_offering = VendorServiceCatalogSerializer(read_only=True, allow_null=True)
    
    # Matching factors
    performance_score = serializers.DecimalField(
        max_digits=5, decimal_places=2, read_only=True, allow_null=True
    )
    customer_rating = serializers.DecimalField(
        max_digits=3, decimal_places=2, read_only=True, allow_null=True
    )
    compliance_status = serializers.CharField(read_only=True)
    territory_coverage = serializers.CharField(read_only=True)
    
    # Match reasoning
    match_reasons = serializers.ListField(
        child=serializers.CharField(), read_only=True
    )
    potential_issues = serializers.ListField(
        child=serializers.CharField(), read_only=True, allow_empty=True
    )