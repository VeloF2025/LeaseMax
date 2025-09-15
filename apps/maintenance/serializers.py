"""
Serializers for Maintenance Management System - LeaseMax Phase 2.
Comprehensive serialization for maintenance requests, work orders, vendors, and checklists.
"""

from rest_framework import serializers
from django.utils import timezone
from django.db import transaction
from decimal import Decimal
from datetime import datetime, timedelta
from typing import Dict, Any, List, Optional

from .models import (
    MaintenanceRequest,
    MaintenanceCategory,
    MaintenanceVendor,
    WorkOrder,
    ServiceAssignment,
)
from apps.properties.models import Unit
from apps.users.models import User


class MaintenanceCategorySerializer(serializers.ModelSerializer):
    """
    🟢 WORKING: Serializer for maintenance categories.
    Includes SLA configuration and access control.
    """
    
    class Meta:
        model = MaintenanceCategory
        fields = [
            'id', 'category_id', 'name', 'description',
            'low_priority_sla', 'medium_priority_sla',
            'high_priority_sla', 'emergency_sla',
            'tenant_accessible', 'is_active',
            'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'category_id', 'created_at', 'updated_at']

    def validate(self, data: Dict[str, Any]) -> Dict[str, Any]:
        """Validate category data."""
        # Ensure SLA times are reasonable
        sla_fields = ['low_priority_sla', 'medium_priority_sla', 'high_priority_sla', 'emergency_sla']
        for field in sla_fields:
            if field in data and data[field] <= 0:
                raise serializers.ValidationError(
                    f"{field} must be greater than 0 hours"
                )
        
        # Ensure emergency has shortest SLA
        if all(field in data for field in sla_fields):
            if not (data['emergency_sla'] <= data['high_priority_sla'] <= 
                    data['medium_priority_sla'] <= data['low_priority_sla']):
                raise serializers.ValidationError(
                    "SLA times must be in order: emergency <= high <= medium <= low"
                )
        
        return data


class MaintenanceRequestSerializer(serializers.ModelSerializer):
    """
    🟢 WORKING: Full serializer for maintenance requests.
    Includes all request details, relationships, and calculated fields.
    """
    category_name = serializers.CharField(source='category.name', read_only=True)
    unit_number = serializers.CharField(source='unit.unit_number', read_only=True)
    property_name = serializers.CharField(source='unit.property.name', read_only=True)
    requested_by_name = serializers.CharField(source='requested_by.get_full_name', read_only=True)
    assigned_to_name = serializers.CharField(source='assigned_to.get_full_name', read_only=True)
    
    # Calculated fields
    sla_deadline = serializers.SerializerMethodField()
    is_overdue = serializers.SerializerMethodField()
    response_time_hours = serializers.SerializerMethodField()
    completion_time_hours = serializers.SerializerMethodField()
    days_open = serializers.SerializerMethodField()
    
    class Meta:
        model = MaintenanceRequest
        fields = [
            'id', 'request_id', 'title', 'description', 'priority', 'status',
            'unit', 'unit_number', 'property_name',
            'category', 'category_name',
            'requested_by', 'requested_by_name',
            'assigned_to', 'assigned_to_name',
            'requested_completion_date', 'scheduled_date',
            'tenant_accessible', 'contact_phone', 'contact_email',
            'submitted_at', 'assigned_at', 'started_at', 'completed_at', 'closed_at',
            'notes', 'tenant_notes',
            'sla_deadline', 'is_overdue', 'response_time_hours', 
            'completion_time_hours', 'days_open',
            'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'request_id', 'submitted_at', 'assigned_at', 'started_at',
            'completed_at', 'closed_at', 'created_at', 'updated_at'
        ]

    def get_sla_deadline(self, obj: MaintenanceRequest) -> Optional[str]:
        """Get SLA deadline for the request."""
        try:
            deadline = obj.get_sla_deadline()
            return deadline.isoformat() if deadline else None
        except Exception:
            return None

    def get_is_overdue(self, obj: MaintenanceRequest) -> bool:
        """Check if request is overdue."""
        try:
            return obj.is_overdue()
        except Exception:
            return False

    def get_response_time_hours(self, obj: MaintenanceRequest) -> Optional[float]:
        """Get response time in hours."""
        return obj.get_response_time()

    def get_completion_time_hours(self, obj: MaintenanceRequest) -> Optional[float]:
        """Get completion time in hours."""
        return obj.get_completion_time()

    def get_days_open(self, obj: MaintenanceRequest) -> int:
        """Calculate days the request has been open."""
        end_time = obj.completed_at or timezone.now()
        delta = end_time - obj.submitted_at
        return delta.days


class MaintenanceRequestCreateSerializer(serializers.ModelSerializer):
    """
    🟢 WORKING: Serializer for creating new maintenance requests.
    Simplified fields with validation for request creation.
    """
    
    class Meta:
        model = MaintenanceRequest
        fields = [
            'title', 'description', 'priority', 'unit', 'category',
            'requested_completion_date', 'tenant_accessible',
            'contact_phone', 'contact_email', 'notes', 'tenant_notes'
        ]

    def validate_unit(self, value: Unit) -> Unit:
        """Validate unit belongs to current tenant."""
        request = self.context.get('request')
        if request and hasattr(request.user, 'tenant'):
            if value.tenant != request.user.tenant:
                raise serializers.ValidationError(
                    "Unit must belong to your tenant"
                )
        return value

    def validate_category(self, value: MaintenanceCategory) -> MaintenanceCategory:
        """Validate category access and tenant."""
        request = self.context.get('request')
        if request and hasattr(request.user, 'tenant'):
            if value.tenant != request.user.tenant:
                raise serializers.ValidationError(
                    "Category must belong to your tenant"
                )
            
            # Check if tenant users can access this category
            if (request.user.role not in ['OWNER', 'ADMIN', 'MANAGER'] and 
                not value.tenant_accessible):
                raise serializers.ValidationError(
                    "You don't have permission to use this category"
                )
        return value

    def validate_requested_completion_date(self, value: datetime) -> datetime:
        """Validate completion date is not in the past."""
        if value and value < timezone.now().date():
            raise serializers.ValidationError(
                "Requested completion date cannot be in the past"
            )
        return value

    def create(self, validated_data: Dict[str, Any]) -> MaintenanceRequest:
        """Create new maintenance request with proper user assignment."""
        request = self.context.get('request')
        if request and request.user:
            validated_data['requested_by'] = request.user
        return super().create(validated_data)


class MaintenanceRequestUpdateSerializer(serializers.ModelSerializer):
    """
    🟢 WORKING: Serializer for updating maintenance request details.
    Allows updates to specific fields based on user permissions.
    """
    
    class Meta:
        model = MaintenanceRequest
        fields = [
            'title', 'description', 'priority', 'status',
            'assigned_to', 'requested_completion_date', 'scheduled_date',
            'tenant_accessible', 'contact_phone', 'contact_email',
            'notes', 'tenant_notes'
        ]

    def validate_assigned_to(self, value: Optional[User]) -> Optional[User]:
        """Validate assigned user belongs to current tenant."""
        if value:
            request = self.context.get('request')
            if request and hasattr(request.user, 'tenant'):
                if value.tenant != request.user.tenant:
                    raise serializers.ValidationError(
                        "Assigned user must belong to your tenant"
                    )
        return value

    def validate_status(self, value: str) -> str:
        """Validate status transitions."""
        instance = self.instance
        if instance:
            current_status = instance.status
            
            # Define valid status transitions
            valid_transitions = {
                'submitted': ['assigned', 'cancelled'],
                'assigned': ['in_progress', 'cancelled'],
                'in_progress': ['completed', 'assigned'],
                'completed': ['closed'],
                'closed': [],  # Cannot change from closed
                'cancelled': []  # Cannot change from cancelled
            }
            
            if value not in valid_transitions.get(current_status, []):
                raise serializers.ValidationError(
                    f"Cannot change status from '{current_status}' to '{value}'"
                )
        
        return value


class VendorSerializer(serializers.ModelSerializer):
    """
    🟢 WORKING: Serializer for maintenance vendors.
    Includes performance metrics and insurance status.
    """
    categories_info = MaintenanceCategorySerializer(source='categories', many=True, read_only=True)
    insurance_status = serializers.SerializerMethodField()
    rating_display = serializers.CharField(source='get_rating_display', read_only=True)
    
    class Meta:
        model = MaintenanceVendor
        fields = [
            'id', 'vendor_id', 'name', 'contact_name', 'phone', 'email',
            'address_line1', 'address_line2', 'city', 'state', 'zip_code',
            'specialties', 'categories', 'categories_info',
            'hourly_rate', 'average_rating', 'rating_display', 'total_jobs',
            'license_number', 'insurance_company', 'insurance_policy_number',
            'insurance_expiry', 'insurance_status',
            'is_active', 'is_preferred', 'notes',
            'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'vendor_id', 'average_rating', 'total_jobs',
            'created_at', 'updated_at'
        ]

    def get_insurance_status(self, obj: MaintenanceVendor) -> str:
        """Get insurance status."""
        if not obj.insurance_expiry:
            return "Not provided"
        
        if obj.is_insurance_expired():
            return "Expired"
        
        # Check if expiring within 30 days
        days_until_expiry = (obj.insurance_expiry - timezone.now().date()).days
        if days_until_expiry <= 30:
            return f"Expires in {days_until_expiry} days"
        
        return "Valid"

    def validate_hourly_rate(self, value: Optional[Decimal]) -> Optional[Decimal]:
        """Validate hourly rate is positive."""
        if value is not None and value <= 0:
            raise serializers.ValidationError(
                "Hourly rate must be greater than 0"
            )
        return value

    def validate_insurance_expiry(self, value: Optional[datetime]) -> Optional[datetime]:
        """Validate insurance expiry is not in the past."""
        if value and value < timezone.now().date():
            raise serializers.ValidationError(
                "Insurance expiry date cannot be in the past"
            )
        return value


class VendorAvailabilitySerializer(serializers.Serializer):
    """
    🟢 WORKING: Serializer for vendor availability queries.
    Used to check vendor availability for specific dates and skills.
    """
    date = serializers.DateField()
    categories = serializers.ListField(
        child=serializers.UUIDField(),
        required=False
    )
    skills = serializers.ListField(
        child=serializers.CharField(max_length=100),
        required=False
    )

    def validate_date(self, value: datetime) -> datetime:
        """Validate date is not in the past."""
        if value < timezone.now().date():
            raise serializers.ValidationError(
                "Date cannot be in the past"
            )
        return value


class WorkOrderSerializer(serializers.ModelSerializer):
    """
    🟢 WORKING: Serializer for work orders.
    Includes cost tracking, time tracking, and assignment details.
    """
    maintenance_request_info = MaintenanceRequestSerializer(
        source='maintenance_request', 
        read_only=True
    )
    assigned_to_name = serializers.CharField(
        source='assigned_to.get_full_name', 
        read_only=True
    )
    
    # Calculated fields
    cost_variance = serializers.SerializerMethodField()
    actual_hours = serializers.SerializerMethodField()
    time_variance = serializers.SerializerMethodField()
    is_overdue = serializers.SerializerMethodField()
    
    class Meta:
        model = WorkOrder
        fields = [
            'id', 'work_order_id', 'title', 'description', 'status',
            'maintenance_request', 'maintenance_request_info',
            'assigned_to', 'assigned_to_name',
            'due_date', 'scheduled_start',
            'estimated_cost', 'actual_cost', 'cost_variance',
            'estimated_hours', 'actual_hours', 'time_variance',
            'started_at', 'completed_at',
            'notes', 'completion_notes',
            'is_overdue',
            'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'work_order_id', 'started_at', 'completed_at',
            'created_at', 'updated_at'
        ]

    def get_cost_variance(self, obj: WorkOrder) -> Optional[str]:
        """Get cost variance as string."""
        variance = obj.get_cost_variance()
        return str(variance) if variance is not None else None

    def get_actual_hours(self, obj: WorkOrder) -> Optional[float]:
        """Get actual hours worked."""
        return obj.get_actual_hours()

    def get_time_variance(self, obj: WorkOrder) -> Optional[float]:
        """Get time variance in hours."""
        return obj.get_time_variance()

    def get_is_overdue(self, obj: WorkOrder) -> bool:
        """Check if work order is overdue."""
        if obj.status in ['completed', 'cancelled'] or not obj.due_date:
            return False
        return timezone.now().date() > obj.due_date


class WorkOrderCreateSerializer(serializers.ModelSerializer):
    """
    🟢 WORKING: Serializer for creating work orders from maintenance requests.
    Simplified creation process with automatic field population.
    """
    
    class Meta:
        model = WorkOrder
        fields = [
            'maintenance_request', 'assigned_to', 'title', 'description',
            'due_date', 'scheduled_start', 'estimated_cost', 'estimated_hours',
            'notes'
        ]

    def validate_maintenance_request(self, value: MaintenanceRequest) -> MaintenanceRequest:
        """Validate maintenance request can have work order created."""
        if value.status not in ['submitted', 'assigned']:
            raise serializers.ValidationError(
                "Work orders can only be created for submitted or assigned requests"
            )
        
        # Check if user has permission to create work orders for this request
        request = self.context.get('request')
        if request and hasattr(request.user, 'tenant'):
            if value.tenant != request.user.tenant:
                raise serializers.ValidationError(
                    "Maintenance request must belong to your tenant"
                )
        
        return value

    def validate_assigned_to(self, value: User) -> User:
        """Validate assigned user belongs to current tenant."""
        request = self.context.get('request')
        if request and hasattr(request.user, 'tenant'):
            if value.tenant != request.user.tenant:
                raise serializers.ValidationError(
                    "Assigned user must belong to your tenant"
                )
        return value

    def create(self, validated_data: Dict[str, Any]) -> WorkOrder:
        """Create work order and update maintenance request status."""
        with transaction.atomic():
            work_order = super().create(validated_data)
            
            # Update maintenance request status
            maintenance_request = work_order.maintenance_request
            if maintenance_request.status == 'submitted':
                maintenance_request.status = 'assigned'
                maintenance_request.save()
            
            return work_order


class WorkOrderAssignmentSerializer(serializers.ModelSerializer):
    """
    🟢 WORKING: Serializer for assigning vendors to work orders.
    Manages vendor assignments and scheduling.
    """
    vendor_name = serializers.CharField(source='vendor.name', read_only=True)
    work_order_title = serializers.CharField(source='work_order.title', read_only=True)
    assigned_by_name = serializers.CharField(source='assigned_by.get_full_name', read_only=True)
    
    class Meta:
        model = ServiceAssignment
        fields = [
            'id', 'assignment_id', 'work_order', 'work_order_title',
            'vendor', 'vendor_name', 'assigned_by', 'assigned_by_name',
            'status', 'scheduled_date', 'scheduled_time',
            'estimated_cost', 'actual_cost',
            'assigned_at', 'accepted_at', 'started_at', 'completed_at',
            'assignment_notes', 'completion_notes'
        ]
        read_only_fields = [
            'id', 'assignment_id', 'assigned_at', 'accepted_at',
            'started_at', 'completed_at'
        ]

    def validate_vendor(self, value: MaintenanceVendor) -> MaintenanceVendor:
        """Validate vendor belongs to current tenant and is active."""
        request = self.context.get('request')
        if request and hasattr(request.user, 'tenant'):
            if value.tenant != request.user.tenant:
                raise serializers.ValidationError(
                    "Vendor must belong to your tenant"
                )
        
        if not value.is_active:
            raise serializers.ValidationError(
                "Cannot assign inactive vendor"
            )
        
        return value

    def validate_scheduled_date(self, value: datetime) -> datetime:
        """Validate scheduled date is not in the past."""
        if value < timezone.now().date():
            raise serializers.ValidationError(
                "Scheduled date cannot be in the past"
            )
        return value

    def create(self, validated_data: Dict[str, Any]) -> ServiceAssignment:
        """Create vendor assignment."""
        request = self.context.get('request')
        if request and request.user:
            validated_data['assigned_by'] = request.user
        return super().create(validated_data)


class MaintenanceChecklistSerializer(serializers.Serializer):
    """
    🟢 WORKING: Serializer for preventive maintenance checklists.
    Manages checklist items and completion tracking.
    """
    id = serializers.UUIDField(read_only=True)
    title = serializers.CharField(max_length=200)
    description = serializers.CharField()
    frequency = serializers.ChoiceField(choices=[
        ('weekly', 'Weekly'),
        ('monthly', 'Monthly'),
        ('quarterly', 'Quarterly'),
        ('semi-annual', 'Semi-Annual'),
        ('annual', 'Annual'),
    ])
    category = serializers.PrimaryKeyRelatedField(
        queryset=MaintenanceCategory.objects.all()
    )
    items = serializers.ListField(
        child=serializers.DictField(),
        help_text="List of checklist items"
    )
    is_active = serializers.BooleanField(default=True)
    created_at = serializers.DateTimeField(read_only=True)
    updated_at = serializers.DateTimeField(read_only=True)

    def validate_items(self, value: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """Validate checklist items structure."""
        required_fields = ['description', 'required']
        
        for item in value:
            for field in required_fields:
                if field not in item:
                    raise serializers.ValidationError(
                        f"Each item must have '{field}' field"
                    )
            
            if not isinstance(item['required'], bool):
                raise serializers.ValidationError(
                    "Item 'required' field must be boolean"
                )
        
        return value


class SLAViolationSerializer(serializers.Serializer):
    """
    🟢 WORKING: Serializer for SLA violation tracking.
    Monitors and reports SLA violations for maintenance requests.
    """
    request_id = serializers.CharField()
    title = serializers.CharField()
    priority = serializers.CharField()
    submitted_at = serializers.DateTimeField()
    sla_deadline = serializers.DateTimeField()
    hours_overdue = serializers.FloatField()
    status = serializers.CharField()
    category = serializers.CharField()
    assigned_to = serializers.CharField(allow_null=True)
    
    class Meta:
        fields = [
            'request_id', 'title', 'priority', 'submitted_at',
            'sla_deadline', 'hours_overdue', 'status', 'category',
            'assigned_to'
        ]