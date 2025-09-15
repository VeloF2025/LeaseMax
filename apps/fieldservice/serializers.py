"""
Field Service Management System Serializers for LeaseMax - Phase 4
Comprehensive serializers for field service operations with GPS validation,
mobile optimization, and offline synchronization support.
"""

from decimal import Decimal
from rest_framework import serializers
try:
    from rest_framework_gis.serializers import GeoFeatureModelSerializer, GeometrySerializerMethodField
    from django.contrib.gis.geos import Point
    GIS_AVAILABLE = True
except ImportError:
    # Mock GIS components when GDAL is not available
    GeoFeatureModelSerializer = serializers.ModelSerializer
    GeometrySerializerMethodField = serializers.SerializerMethodField
    Point = None
    GIS_AVAILABLE = False
from django.utils import timezone
from apps.core.serializers import TenantAwareSerializer
from apps.users.serializers import UserSerializer
from apps.maintenance.serializers import WorkOrderSerializer
from .models import (
    FieldServiceTechnician,
    ServiceTerritory,
    TerritoryAssignment,
    FieldCheckIn,
    ServiceRoute,
    RouteStop,
    FieldServicePhoto,
    OfflineSyncQueue,
    EmergencyDispatch
)
import logging

logger = logging.getLogger(__name__)


class FieldServiceTechnicianSerializer(TenantAwareSerializer):
    """
    🟢 WORKING: FieldServiceTechnician serializer with GPS tracking and skills management.
    """
    user_details = UserSerializer(source='user', read_only=True)
    current_location_coords = serializers.SerializerMethodField()
    location_age_minutes = serializers.SerializerMethodField()
    skill_summary = serializers.SerializerMethodField()
    performance_summary = serializers.SerializerMethodField()
    
    class Meta:
        model = FieldServiceTechnician
        fields = [
            'id', 'technician_id', 'user', 'user_details',
            'skills', 'skill_levels', 'is_active', 'is_available',
            'current_status', 'current_location', 'current_location_coords',
            'last_location_update', 'location_age_minutes', 'location_accuracy',
            'daily_capacity_hours', 'weekly_capacity_hours',
            'average_rating', 'total_completed_jobs', 'on_time_completion_rate',
            'emergency_capable', 'emergency_response_radius',
            'work_schedule', 'timezone', 'equipment_list', 'vehicle_info',
            'skill_summary', 'performance_summary',
            'created_at', 'updated_at'
        ]
        read_only_fields = ['technician_id', 'user_details', 'skill_summary', 'performance_summary']
    
    def get_current_location_coords(self, obj):
        """Get current location coordinates as [lng, lat]."""
        if obj.current_location:
            return [obj.current_location.x, obj.current_location.y]
        return None
    
    def get_location_age_minutes(self, obj):
        """Calculate age of location data in minutes."""
        if obj.last_location_update:
            age = timezone.now() - obj.last_location_update
            return int(age.total_seconds() / 60)
        return None
    
    def get_skill_summary(self, obj):
        """Get skill summary with levels."""
        return {
            'total_skills': len(obj.skills),
            'skills_with_levels': len([s for s in obj.skill_levels.values() if s > 0]),
            'average_skill_level': sum(obj.skill_levels.values()) / len(obj.skill_levels) if obj.skill_levels else 0
        }
    
    def get_performance_summary(self, obj):
        """Get performance summary."""
        return {
            'total_jobs': obj.total_completed_jobs,
            'average_rating': float(obj.average_rating) if obj.average_rating else None,
            'on_time_rate': float(obj.on_time_completion_rate) if obj.on_time_completion_rate else None,
            'emergency_capable': obj.emergency_capable
        }
    
    def validate(self, attrs):
        """Validate technician data."""
        # Validate skill levels
        if 'skill_levels' in attrs:
            for skill, level in attrs['skill_levels'].items():
                if not isinstance(level, int) or level < 0 or level > 5:
                    raise serializers.ValidationError(
                        f"Skill level for '{skill}' must be an integer between 0 and 5"
                    )
        
        # Validate work schedule format
        if 'work_schedule' in attrs:
            schedule = attrs['work_schedule']
            valid_days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
            for day, times in schedule.items():
                if day not in valid_days:
                    raise serializers.ValidationError(f"Invalid day '{day}' in work schedule")
                if not isinstance(times, dict) or 'start' not in times or 'end' not in times:
                    raise serializers.ValidationError(f"Work schedule for {day} must have 'start' and 'end' times")
        
        return super().validate(attrs)


class ServiceTerritorySerializer(TenantAwareSerializer, GeoFeatureModelSerializer):
    """
    =� WORKING: ServiceTerritory serializer with geographic boundary support.
    """
    center_coords = serializers.SerializerMethodField()
    technician_count = serializers.SerializerMethodField()
    primary_technicians_details = FieldServiceTechnicianSerializer(
        source='primary_technicians', many=True, read_only=True
    )
    
    class Meta:
        model = ServiceTerritory
        geo_field = 'boundary'
        fields = [
            'id', 'territory_id', 'name', 'description', 'boundary',
            'center_point', 'center_coords', 'priority_level', 'service_level',
            'is_active', 'technician_count', 'primary_technicians_details',
            'created_at', 'updated_at'
        ]
        read_only_fields = ['territory_id', 'center_coords', 'technician_count']
    
    def get_center_coords(self, obj):
        """Get center point coordinates as [lng, lat]."""
        if obj.center_point:
            return [obj.center_point.x, obj.center_point.y]
        return None
    
    def get_technician_count(self, obj):
        """Get total number of assigned technicians."""
        return {
            'primary': obj.primary_technicians.count(),
            'backup': obj.backup_technicians.count(),
            'total': obj.primary_technicians.count() + obj.backup_technicians.count()
        }


class TerritoryAssignmentSerializer(serializers.ModelSerializer):
    """
    =� WORKING: TerritoryAssignment serializer for technician-territory relationships.
    """
    technician_name = serializers.CharField(source='technician.user.get_full_name', read_only=True)
    territory_name = serializers.CharField(source='territory.name', read_only=True)
    
    class Meta:
        model = TerritoryAssignment
        fields = [
            'id', 'technician', 'technician_name', 'territory', 'territory_name',
            'assignment_type', 'start_date', 'end_date', 'is_active',
            'workload_percentage', 'created_at', 'updated_at'
        ]
    
    def validate(self, attrs):
        """Validate territory assignment."""
        if attrs.get('end_date') and attrs.get('start_date'):
            if attrs['end_date'] <= attrs['start_date']:
                raise serializers.ValidationError("End date must be after start date")
        
        if attrs.get('workload_percentage', 0) > 100:
            raise serializers.ValidationError("Workload percentage cannot exceed 100%")
        
        return attrs


class GPSLocationSerializer(serializers.Serializer):
    """
    =� WORKING: GPS location serializer with validation.
    """
    latitude = serializers.FloatField(min_value=-90, max_value=90)
    longitude = serializers.FloatField(min_value=-180, max_value=180)
    accuracy = serializers.FloatField(min_value=0, required=False)
    timestamp = serializers.DateTimeField(required=False)
    
    def validate(self, attrs):
        """Validate GPS coordinates."""
        lat, lng = attrs['latitude'], attrs['longitude']
        
        # Basic coordinate validation
        if abs(lat) == 0 and abs(lng) == 0:
            raise serializers.ValidationError("Invalid GPS coordinates (0,0)")
        
        # Set timestamp if not provided
        if 'timestamp' not in attrs:
            attrs['timestamp'] = timezone.now()
        
        return attrs
    
    def to_point(self):
        """Convert to Django Point object."""
        if self.is_valid():
            return Point(self.validated_data['longitude'], self.validated_data['latitude'])
        return None


class FieldCheckInSerializer(serializers.ModelSerializer):
    """
    =� WORKING: FieldCheckIn serializer with GPS verification.
    """
    technician_name = serializers.CharField(source='technician.user.get_full_name', read_only=True)
    work_order_details = serializers.StringRelatedField(source='work_order', read_only=True)
    checkin_coords = serializers.SerializerMethodField()
    checkout_coords = serializers.SerializerMethodField()
    work_duration_minutes = serializers.SerializerMethodField()
    verification_status = serializers.SerializerMethodField()
    
    class Meta:
        model = FieldCheckIn
        fields = [
            'id', 'checkin_id', 'technician', 'technician_name',
            'work_order', 'work_order_details', 'checkin_location', 'checkin_coords',
            'checkin_accuracy', 'checkout_location', 'checkout_coords',
            'checkout_accuracy', 'check_in_time', 'check_out_time',
            'work_duration_minutes', 'location_verified', 'verification_radius',
            'verification_status', 'notes', 'device_info', 'status',
            'created_at', 'updated_at'
        ]
        read_only_fields = [
            'checkin_id', 'technician_name', 'work_order_details',
            'work_duration_minutes', 'verification_status'
        ]
    
    def get_checkin_coords(self, obj):
        """Get check-in coordinates as [lng, lat]."""
        if obj.checkin_location:
            return [obj.checkin_location.x, obj.checkin_location.y]
        return None
    
    def get_checkout_coords(self, obj):
        """Get check-out coordinates as [lng, lat]."""
        if obj.checkout_location:
            return [obj.checkout_location.x, obj.checkout_location.y]
        return None
    
    def get_work_duration_minutes(self, obj):
        """Get work duration in minutes."""
        duration = obj.get_work_duration()
        return int(duration.total_seconds() / 60) if duration else None
    
    def get_verification_status(self, obj):
        """Get location verification status."""
        return {
            'verified': obj.location_verified,
            'accuracy_ok': obj.checkin_accuracy <= obj.verification_radius if obj.checkin_accuracy else None,
            'required_radius': obj.verification_radius
        }


class ServiceRouteSerializer(TenantAwareSerializer):
    """
    =� WORKING: ServiceRoute serializer with optimization data.
    """
    technician_name = serializers.CharField(source='technician.user.get_full_name', read_only=True)
    route_stops_count = serializers.SerializerMethodField()
    completion_percentage = serializers.SerializerMethodField()
    route_summary = serializers.SerializerMethodField()
    
    class Meta:
        model = ServiceRoute
        fields = [
            'id', 'route_id', 'technician', 'technician_name',
            'route_name', 'route_date', 'total_distance',
            'estimated_duration', 'actual_duration', 'route_geometry',
            'optimization_data', 'status', 'started_at', 'completed_at',
            'efficiency_score', 'starting_odometer', 'ending_odometer',
            'actual_mileage', 'route_stops_count', 'completion_percentage',
            'route_summary', 'created_at', 'updated_at'
        ]
        read_only_fields = ['route_id', 'route_stops_count', 'completion_percentage', 'route_summary']
    
    def get_route_stops_count(self, obj):
        """Get route stops count."""
        return obj.get_total_stops()
    
    def get_completion_percentage(self, obj):
        """Get route completion percentage."""
        total = obj.get_total_stops()
        completed = obj.get_completed_stops()
        return round((completed / total) * 100, 2) if total > 0 else 0
    
    def get_route_summary(self, obj):
        """Get route summary information."""
        return {
            'total_stops': obj.get_total_stops(),
            'completed_stops': obj.get_completed_stops(),
            'distance_km': obj.total_distance,
            'efficiency_score': float(obj.efficiency_score) if obj.efficiency_score else None,
            'is_active': obj.status == 'active'
        }


class RouteStopSerializer(serializers.ModelSerializer):
    """
    =� WORKING: RouteStop serializer for individual route stops.
    """
    work_order_title = serializers.CharField(source='work_order.title', read_only=True)
    stop_coords = serializers.SerializerMethodField()
    timing_summary = serializers.SerializerMethodField()
    
    class Meta:
        model = RouteStop
        fields = [
            'id', 'route', 'work_order', 'work_order_title',
            'sequence_number', 'stop_location', 'stop_coords',
            'estimated_arrival', 'estimated_duration',
            'actual_arrival', 'actual_departure', 'status',
            'distance_from_previous', 'travel_time_from_previous',
            'timing_summary', 'created_at', 'updated_at'
        ]
    
    def get_stop_coords(self, obj):
        """Get stop coordinates as [lng, lat]."""
        if obj.stop_location:
            return [obj.stop_location.x, obj.stop_location.y]
        return None
    
    def get_timing_summary(self, obj):
        """Get timing summary for the stop."""
        actual_duration = obj.calculate_actual_duration()
        return {
            'on_time': obj.is_on_time(),
            'actual_duration_minutes': int(actual_duration.total_seconds() / 60) if actual_duration else None,
            'estimated_duration_minutes': int(obj.estimated_duration.total_seconds() / 60) if obj.estimated_duration else None
        }


class FieldServicePhotoSerializer(serializers.ModelSerializer):
    """
    =� WORKING: FieldServicePhoto serializer with geotagged metadata.
    """
    technician_name = serializers.CharField(source='technician.user.get_full_name', read_only=True)
    work_order_title = serializers.CharField(source='work_order.title', read_only=True)
    photo_coords = serializers.SerializerMethodField()
    verification_info = serializers.SerializerMethodField()
    
    class Meta:
        model = FieldServicePhoto
        fields = [
            'id', 'photo_id', 'technician', 'technician_name',
            'work_order', 'work_order_title', 'checkin',
            'image', 'thumbnail', 'location', 'photo_coords',
            'location_accuracy', 'photo_type', 'caption',
            'exif_data', 'is_verified', 'verification_radius',
            'verification_info', 'file_size', 'file_hash',
            'created_at', 'updated_at'
        ]
        read_only_fields = ['photo_id', 'thumbnail', 'file_size', 'file_hash', 'verification_info']
    
    def get_photo_coords(self, obj):
        """Get photo coordinates as [lng, lat]."""
        if obj.location:
            return [obj.location.x, obj.location.y]
        return None
    
    def get_verification_info(self, obj):
        """Get photo verification information."""
        return {
            'is_verified': obj.is_verified,
            'accuracy_meters': obj.location_accuracy,
            'required_radius': obj.verification_radius,
            'has_exif': bool(obj.exif_data),
            'file_size_kb': round(obj.file_size / 1024, 2) if obj.file_size else None
        }


class OfflineSyncQueueSerializer(serializers.ModelSerializer):
    """
    =� WORKING: OfflineSyncQueue serializer for offline synchronization.
    """
    technician_name = serializers.CharField(source='technician.user.get_full_name', read_only=True)
    sync_age_minutes = serializers.SerializerMethodField()
    conflict_info = serializers.SerializerMethodField()
    
    class Meta:
        model = OfflineSyncQueue
        fields = [
            'id', 'sync_id', 'technician', 'technician_name', 'device_id',
            'operation_type', 'model_name', 'object_id', 'data_payload',
            'original_data', 'sync_status', 'offline_timestamp',
            'sync_attempts', 'last_sync_attempt', 'synced_at',
            'sync_age_minutes', 'error_message', 'conflict_details',
            'conflict_info', 'priority', 'created_at', 'updated_at'
        ]
        read_only_fields = ['sync_id', 'sync_age_minutes', 'conflict_info']
    
    def get_sync_age_minutes(self, obj):
        """Calculate age of sync request in minutes."""
        age = timezone.now() - obj.offline_timestamp
        return int(age.total_seconds() / 60)
    
    def get_conflict_info(self, obj):
        """Get conflict information summary."""
        has_conflicts = obj.sync_status == 'conflict'
        return {
            'has_conflicts': has_conflicts,
            'conflict_type': obj.conflict_details.get('type') if has_conflicts else None,
            'resolution_required': has_conflicts and not obj.conflict_details.get('resolved', False)
        }
    
    def validate_data_payload(self, value):
        """Validate data payload structure."""
        if not isinstance(value, dict):
            raise serializers.ValidationError("Data payload must be a dictionary")
        
        # Basic validation - ensure required fields are present
        if 'id' not in value and self.initial_data.get('operation_type') != 'create':
            raise serializers.ValidationError("Data payload must include 'id' field for update/delete operations")
        
        return value


class EmergencyDispatchSerializer(TenantAwareSerializer):
    """
    =� WORKING: EmergencyDispatch serializer for emergency response management.
    """
    work_order_details = WorkOrderSerializer(source='work_order', read_only=True)
    technician_details = FieldServiceTechnicianSerializer(source='assigned_technician', read_only=True)
    dispatcher_name = serializers.CharField(source='dispatcher.get_full_name', read_only=True)
    emergency_coords = serializers.SerializerMethodField()
    response_metrics = serializers.SerializerMethodField()
    escalation_info = serializers.SerializerMethodField()
    
    class Meta:
        model = EmergencyDispatch
        fields = [
            'id', 'emergency_id', 'work_order', 'work_order_details',
            'assigned_technician', 'technician_details', 'dispatcher',
            'dispatcher_name', 'priority', 'emergency_location',
            'emergency_coords', 'location_description', 'status',
            'target_response_time', 'dispatched_at', 'assigned_at',
            'acknowledged_at', 'en_route_at', 'arrived_at', 'resolved_at',
            'escalation_level', 'escalation_history', 'escalation_info',
            'contact_phone', 'contact_name', 'special_instructions',
            'notes', 'response_metrics', 'created_at', 'updated_at'
        ]
        read_only_fields = [
            'emergency_id', 'work_order_details', 'technician_details',
            'dispatcher_name', 'response_metrics', 'escalation_info'
        ]
    
    def get_emergency_coords(self, obj):
        """Get emergency location coordinates as [lng, lat]."""
        if obj.emergency_location:
            return [obj.emergency_location.x, obj.emergency_location.y]
        return None
    
    def get_response_metrics(self, obj):
        """Get emergency response metrics."""
        response_time = obj.get_response_time()
        return {
            'response_time_minutes': int(response_time.total_seconds() / 60) if response_time else None,
            'target_time_minutes': int(obj.target_response_time.total_seconds() / 60),
            'response_time_met': obj.is_response_time_met(),
            'time_since_dispatch_minutes': int((timezone.now() - obj.dispatched_at).total_seconds() / 60)
        }
    
    def get_escalation_info(self, obj):
        """Get escalation information."""
        return {
            'current_level': obj.escalation_level,
            'max_level': 5,
            'escalation_count': len(obj.escalation_history),
            'last_escalation': obj.escalation_history[-1] if obj.escalation_history else None
        }


# Mobile-Optimized Serializers

class MobileFieldServiceTechnicianSerializer(serializers.ModelSerializer):
    """
    =� WORKING: Mobile-optimized technician serializer with minimal data.
    """
    name = serializers.CharField(source='user.get_full_name', read_only=True)
    current_coords = serializers.SerializerMethodField()
    
    class Meta:
        model = FieldServiceTechnician
        fields = [
            'id', 'technician_id', 'name', 'current_status',
            'current_coords', 'is_available', 'emergency_capable'
        ]
    
    def get_current_coords(self, obj):
        """Get current coordinates for mobile display."""
        if obj.current_location:
            return [obj.current_location.x, obj.current_location.y]
        return None


class MobileWorkOrderSerializer(serializers.Serializer):
    """
    =� WORKING: Mobile-optimized work order serializer.
    """
    id = serializers.UUIDField()
    work_order_id = serializers.CharField()
    title = serializers.CharField()
    priority = serializers.CharField()
    status = serializers.CharField()
    address = serializers.CharField()
    coordinates = serializers.ListField(child=serializers.FloatField(), allow_empty=False)
    estimated_duration = serializers.DurationField()
    notes = serializers.CharField(allow_blank=True)
    
    def validate_coordinates(self, value):
        """Validate coordinates format."""
        if len(value) != 2:
            raise serializers.ValidationError("Coordinates must be [longitude, latitude]")
        
        lng, lat = value
        if not (-180 <= lng <= 180) or not (-90 <= lat <= 90):
            raise serializers.ValidationError("Invalid coordinate values")
        
        return value


class MobileRouteSerializer(serializers.ModelSerializer):
    """
    =� WORKING: Mobile-optimized route serializer.
    """
    stops_count = serializers.IntegerField(source='get_total_stops', read_only=True)
    completed_count = serializers.IntegerField(source='get_completed_stops', read_only=True)
    
    class Meta:
        model = ServiceRoute
        fields = [
            'id', 'route_id', 'route_name', 'route_date',
            'status', 'stops_count', 'completed_count',
            'total_distance', 'estimated_duration'
        ]


class BatchSyncSerializer(serializers.Serializer):
    """
    =� WORKING: Batch synchronization serializer for mobile offline sync.
    """
    device_id = serializers.CharField(max_length=100)
    sync_items = OfflineSyncQueueSerializer(many=True)
    device_info = serializers.JSONField(default=dict)
    last_sync_timestamp = serializers.DateTimeField(required=False)
    
    def validate_sync_items(self, value):
        """Validate sync items batch."""
        if len(value) > 100:  # Limit batch size
            raise serializers.ValidationError("Batch size cannot exceed 100 items")
        
        return value
    
    def create(self, validated_data):
        """Process batch sync creation."""
        sync_items_data = validated_data.pop('sync_items')
        created_items = []
        
        for item_data in sync_items_data:
            item_data.update(validated_data)  # Add device_id and other common fields
            serializer = OfflineSyncQueueSerializer(data=item_data)
            if serializer.is_valid():
                created_items.append(serializer.save())
            else:
                logger.warning(f"Invalid sync item data: {serializer.errors}")
        
        return {
            'created_count': len(created_items),
            'total_requested': len(sync_items_data),
            'items': created_items
        }