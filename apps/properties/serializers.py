"""
Property Management Serializers for LeaseMax - Phase 2
Comprehensive serializers for properties, units, and amenities with tenant isolation.
"""

from rest_framework import serializers
from decimal import Decimal
from django.db import transaction
from django.core.exceptions import ValidationError as DjangoValidationError
from apps.properties.models import (
    Property, Unit, PropertyAmenity, 
    PropertyAmenityAssignment, UnitAmenityAssignment,
    OccupancySnapshot
)
from apps.users.models import User


class PropertyAmenitySerializer(serializers.ModelSerializer):
    """Serializer for property amenities."""
    
    class Meta:
        model = PropertyAmenity
        fields = [
            'id', 'amenity_id', 'name', 'category', 'description',
            'is_active', 'cost_impact', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'amenity_id', 'created_at', 'updated_at']
    
    def validate_cost_impact(self, value):
        """Ensure cost impact is non-negative."""
        if value < Decimal('0.00'):
            raise serializers.ValidationError("Cost impact cannot be negative.")
        return value


class UnitSerializer(serializers.ModelSerializer):
    """Serializer for property units."""
    
    is_available = serializers.ReadOnlyField()
    monthly_total = serializers.ReadOnlyField()
    current_lease = serializers.SerializerMethodField()
    amenities = PropertyAmenitySerializer(many=True, read_only=True, source='get_amenities')
    
    class Meta:
        model = Unit
        fields = [
            'id', 'unit_id', 'property_ref', 'unit_number', 'unit_type',
            'status', 'bedrooms', 'bathrooms', 'square_feet', 'floor_number',
            'base_rent', 'security_deposit', 'pet_deposit', 'available_date',
            'has_balcony', 'has_parking', 'parking_spaces', 'has_storage',
            'pets_allowed', 'amenities', 'description', 'notes',
            'is_available', 'monthly_total', 'current_lease',
            'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'unit_id', 'created_at', 'updated_at']
    
    def get_current_lease(self, obj):
        """Get current active lease information."""
        lease = obj.get_current_lease()
        if lease:
            return {
                'lease_id': lease.lease_id,
                'lessee_name': lease.lessee.get_full_name() if lease.lessee else None,
                'start_date': lease.start_date,
                'end_date': lease.end_date,
                'monthly_rent': str(lease.monthly_rent)
            }
        return None
    
    def validate_base_rent(self, value):
        """Ensure base rent is positive."""
        if value <= Decimal('0'):
            raise serializers.ValidationError("Base rent must be positive.")
        return value
    
    def validate(self, data):
        """Cross-field validation."""
        # Validate parking logic
        if not data.get('has_parking', False) and data.get('parking_spaces', 0) > 0:
            raise serializers.ValidationError({
                'parking_spaces': 'Parking spaces must be 0 if parking is not available.'
            })
        
        # Validate pet deposit logic
        if not data.get('pets_allowed', False) and data.get('pet_deposit', Decimal('0')) > 0:
            raise serializers.ValidationError({
                'pet_deposit': 'Pet deposit must be 0 if pets are not allowed.'
            })
        
        return data


class UnitSummarySerializer(serializers.Serializer):
    """Lightweight serializer for unit summaries."""
    
    id = serializers.IntegerField()
    unit_number = serializers.CharField()
    unit_type = serializers.CharField()
    status = serializers.CharField()
    base_rent = serializers.DecimalField(max_digits=10, decimal_places=2)
    is_available = serializers.BooleanField()


class PropertySerializer(serializers.ModelSerializer):
    """Comprehensive serializer for properties."""
    
    full_address = serializers.ReadOnlyField()
    is_multi_unit = serializers.ReadOnlyField()
    occupancy_rate = serializers.SerializerMethodField()
    vacant_units_count = serializers.SerializerMethodField()
    occupied_units_count = serializers.SerializerMethodField()
    units = UnitSummarySerializer(many=True, read_only=True)
    property_manager_name = serializers.SerializerMethodField()
    amenities_list = PropertyAmenitySerializer(
        many=True, read_only=True, source='get_amenities'
    )
    
    class Meta:
        model = Property
        fields = [
            'id', 'property_id', 'name', 'property_type', 'status',
            'street_address', 'city', 'state', 'zip_code', 'country',
            'latitude', 'longitude', 'full_address',
            'purchase_price', 'market_value',
            'year_built', 'total_units', 'total_square_feet', 'lot_size',
            'property_manager', 'property_manager_name',
            'amenities', 'amenities_list', 'description', 'notes',
            'is_multi_unit', 'occupancy_rate', 'vacant_units_count', 
            'occupied_units_count', 'units',
            'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'property_id', 'created_at', 'updated_at']
    
    def get_occupancy_rate(self, obj):
        """Calculate current occupancy rate."""
        return obj.get_occupancy_rate()
    
    def get_vacant_units_count(self, obj):
        """Get count of vacant units."""
        return obj.get_vacant_units()
    
    def get_occupied_units_count(self, obj):
        """Get count of occupied units."""
        return obj.get_occupied_units()
    
    def get_property_manager_name(self, obj):
        """Get property manager's full name."""
        if obj.property_manager:
            return obj.property_manager.get_full_name()
        return None
    
    def validate_year_built(self, value):
        """Validate year built is reasonable."""
        from django.utils import timezone
        current_year = timezone.now().year
        
        if value < 1850:
            raise serializers.ValidationError("Year built cannot be before 1850.")
        if value > current_year + 5:
            raise serializers.ValidationError(
                f"Year built cannot be more than 5 years in the future."
            )
        return value
    
    def validate_zip_code(self, value):
        """Validate ZIP code format."""
        import re
        if not re.match(r'^\d{5}(-\d{4})?$', value):
            raise serializers.ValidationError(
                "Enter a valid ZIP code (e.g., 12345 or 12345-6789)"
            )
        return value


class PropertyCreateSerializer(PropertySerializer):
    """Serializer for creating properties with units."""
    
    units_data = serializers.ListField(
        child=serializers.DictField(),
        write_only=True,
        required=False,
        help_text="List of units to create with the property"
    )
    
    class Meta(PropertySerializer.Meta):
        fields = PropertySerializer.Meta.fields + ['units_data']
    
    @transaction.atomic
    def create(self, validated_data):
        """Create property with optional units."""
        units_data = validated_data.pop('units_data', [])
        
        # Set tenant from request context
        validated_data['tenant'] = self.context['request'].user.tenant
        
        property_instance = Property.objects.create(**validated_data)
        
        # Create units if provided
        for unit_data in units_data:
            unit_data['property_ref'] = property_instance
            Unit.objects.create(**unit_data)
        
        return property_instance


class PropertyUpdateSerializer(PropertySerializer):
    """Serializer for updating properties."""
    
    class Meta(PropertySerializer.Meta):
        fields = PropertySerializer.Meta.fields
        read_only_fields = PropertySerializer.Meta.read_only_fields + [
            'property_type', 'year_built'  # Some fields shouldn't change after creation
        ]


class OccupancySnapshotSerializer(serializers.ModelSerializer):
    """Serializer for occupancy snapshots."""
    
    property_name = serializers.CharField(source='property_ref.name', read_only=True)
    
    class Meta:
        model = OccupancySnapshot
        fields = [
            'id', 'property_ref', 'property_name', 'snapshot_date',
            'total_units', 'occupied_units', 'vacant_units',
            'maintenance_units', 'occupancy_rate', 'created_at'
        ]
        read_only_fields = ['id', 'created_at']


class PropertySearchSerializer(serializers.Serializer):
    """Serializer for property search parameters."""
    
    query = serializers.CharField(required=False, help_text="Search term")
    property_type = serializers.ChoiceField(
        choices=Property.PROPERTY_TYPES,
        required=False
    )
    status = serializers.ChoiceField(
        choices=Property.STATUS_CHOICES,
        required=False
    )
    city = serializers.CharField(required=False)
    state = serializers.CharField(required=False)
    zip_code = serializers.CharField(required=False)
    min_year = serializers.IntegerField(required=False, min_value=1850)
    max_year = serializers.IntegerField(required=False)
    min_units = serializers.IntegerField(required=False, min_value=1)
    max_units = serializers.IntegerField(required=False)
    min_rent = serializers.DecimalField(
        max_digits=10, decimal_places=2, required=False
    )
    max_rent = serializers.DecimalField(
        max_digits=10, decimal_places=2, required=False
    )


class BulkUnitUpdateSerializer(serializers.Serializer):
    """Serializer for bulk unit operations."""
    
    unit_ids = serializers.ListField(
        child=serializers.IntegerField(),
        help_text="List of unit IDs to update"
    )
    operation = serializers.ChoiceField(
        choices=[
            ('update_status', 'Update Status'),
            ('rent_increase_amount', 'Increase Rent by Amount'),
            ('rent_increase_percentage', 'Increase Rent by Percentage'),
            ('update_available_date', 'Update Available Date'),
            ('assign_amenity', 'Assign Amenity'),
        ]
    )
    status = serializers.ChoiceField(
        choices=Unit.STATUS_CHOICES,
        required=False
    )
    amount = serializers.DecimalField(
        max_digits=10, decimal_places=2, required=False
    )
    percentage = serializers.DecimalField(
        max_digits=5, decimal_places=2, required=False
    )
    available_date = serializers.DateField(required=False)
    amenity_id = serializers.IntegerField(required=False)
    
    def validate(self, data):
        """Validate operation-specific fields."""
        operation = data.get('operation')
        
        if operation == 'update_status' and 'status' not in data:
            raise serializers.ValidationError({
                'status': 'Status is required for update_status operation.'
            })
        
        if operation == 'rent_increase_amount' and 'amount' not in data:
            raise serializers.ValidationError({
                'amount': 'Amount is required for rent_increase_amount operation.'
            })
        
        if operation == 'rent_increase_percentage' and 'percentage' not in data:
            raise serializers.ValidationError({
                'percentage': 'Percentage is required for rent_increase_percentage operation.'
            })
        
        if operation == 'update_available_date' and 'available_date' not in data:
            raise serializers.ValidationError({
                'available_date': 'Available date is required for update_available_date operation.'
            })
        
        if operation == 'assign_amenity' and 'amenity_id' not in data:
            raise serializers.ValidationError({
                'amenity_id': 'Amenity ID is required for assign_amenity operation.'
            })
        
        return data


class PropertyOccupancyReportSerializer(serializers.Serializer):
    """Serializer for property occupancy reports."""
    
    total_properties = serializers.IntegerField()
    total_units = serializers.IntegerField()
    occupied_units = serializers.IntegerField()
    vacant_units = serializers.IntegerField()
    overall_occupancy_rate = serializers.DecimalField(max_digits=5, decimal_places=2)
    properties = serializers.ListField(
        child=serializers.DictField()
    )