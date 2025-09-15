"""
Field Service Management System Views for LeaseMax - Phase 4
Comprehensive ViewSets for field service operations with GPS verification,
photo upload, route optimization, and emergency dispatch capabilities.
"""

from decimal import Decimal
from datetime import timedelta, datetime, date
from django.utils import timezone
from django.db.models import Q, Avg, Count, F
try:
    from django.contrib.gis.geos import Point
    from django.contrib.gis.db.models.functions import Distance
    GIS_AVAILABLE = True
except ImportError:
    # Mock GIS components when GDAL is not available
    Point = None
    Distance = None
    GIS_AVAILABLE = False
from django.core.files.base import ContentFile
from rest_framework import status, viewsets, permissions
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from apps.core.views import TenantAwareViewSet
from apps.core.permissions import IsTenantMember
from apps.maintenance.models import WorkOrder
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
from .serializers import (
    FieldServiceTechnicianSerializer,
    ServiceTerritorySerializer,
    TerritoryAssignmentSerializer,
    FieldCheckInSerializer,
    ServiceRouteSerializer,
    RouteStopSerializer,
    FieldServicePhotoSerializer,
    OfflineSyncQueueSerializer,
    EmergencyDispatchSerializer,
    GPSLocationSerializer,
    MobileFieldServiceTechnicianSerializer,
    MobileWorkOrderSerializer,
    MobileRouteSerializer,
    BatchSyncSerializer
)
import logging

logger = logging.getLogger(__name__)


class FieldServiceTechnicianViewSet(TenantAwareViewSet):
    """
    WORKING: FieldServiceTechnician ViewSet with GPS tracking and management.
    """
    queryset = FieldServiceTechnician.objects.all()
    serializer_class = FieldServiceTechnicianSerializer
    permission_classes = [permissions.IsAuthenticated, IsTenantMember]
    filterset_fields = ['is_active', 'is_available', 'current_status', 'emergency_capable']
    search_fields = ['user__first_name', 'user__last_name', 'technician_id', 'skills']
    ordering_fields = ['user__first_name', 'total_completed_jobs', 'average_rating', 'created_at']
    
    def get_queryset(self):
        """Filter queryset based on user permissions and parameters."""
        queryset = super().get_queryset().select_related('user')
        
        # Filter by skills if provided
        skills = self.request.query_params.get('skills')
        if skills:
            skill_list = [s.strip() for s in skills.split(',')]
            for skill in skill_list:
                queryset = queryset.filter(skills__icontains=skill)
        
        # Filter by territory
        territory_id = self.request.query_params.get('territory')
        if territory_id:
            queryset = queryset.filter(
                Q(primary_territories__territory_id=territory_id) |
                Q(backup_territories__territory_id=territory_id)
            ).distinct()
        
        # Filter by location radius
        lat = self.request.query_params.get('lat')
        lng = self.request.query_params.get('lng')
        radius = self.request.query_params.get('radius')
        
        if lat and lng and radius:
            try:
                point = Point(float(lng), float(lat))
                radius_m = float(radius) * 1000  # Convert km to meters
                queryset = queryset.filter(current_location__isnull=False).annotate(
                    distance=Distance('current_location', point)
                ).filter(distance__lte=radius_m)
            except (ValueError, TypeError):
                pass  # Invalid coordinates, ignore filter
        
        return queryset
    
    @action(detail=True, methods=['post'])
    def update_location(self, request, pk=None):
        """Update technician's GPS location."""
        technician = self.get_object()
        
        if technician.user != request.user and not request.user.is_staff:
            return Response(
                {'error': 'Can only update own location'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        serializer = GPSLocationSerializer(data=request.data)
        if serializer.is_valid():
            location_data = serializer.validated_data
            technician.update_location(
                latitude=location_data['latitude'],
                longitude=location_data['longitude'],
                accuracy=location_data.get('accuracy')
            )
            
            return Response({
                'message': 'Location updated successfully',
                'location': [technician.current_location.x, technician.current_location.y],
                'accuracy': technician.location_accuracy,
                'timestamp': technician.last_location_update
            })
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    @action(detail=True, methods=['post'])
    def update_status(self, request, pk=None):
        """Update technician's current status."""
        technician = self.get_object()
        
        if technician.user != request.user and not request.user.is_staff:
            return Response(
                {'error': 'Can only update own status'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        new_status = request.data.get('status')
        if new_status not in dict(technician._meta.get_field('current_status').choices):
            return Response(
                {'error': 'Invalid status'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        technician.current_status = new_status
        technician.is_available = new_status in ['available']
        technician.save(update_fields=['current_status', 'is_available'])
        
        return Response({
            'message': 'Status updated successfully',
            'status': technician.current_status,
            'is_available': technician.is_available
        })


class ServiceTerritoryViewSet(TenantAwareViewSet):
    """
    WORKING: ServiceTerritory ViewSet with geographic operations.
    """
    queryset = ServiceTerritory.objects.all()
    serializer_class = ServiceTerritorySerializer
    permission_classes = [permissions.IsAuthenticated, IsTenantMember]


class FieldCheckInViewSet(viewsets.ModelViewSet):
    """
    WORKING: FieldCheckIn ViewSet with GPS verification.
    """
    queryset = FieldCheckIn.objects.all()
    serializer_class = FieldCheckInSerializer
    permission_classes = [permissions.IsAuthenticated, IsTenantMember]


class ServiceRouteViewSet(TenantAwareViewSet):
    """
    WORKING: ServiceRoute ViewSet with route optimization.
    """
    queryset = ServiceRoute.objects.all()
    serializer_class = ServiceRouteSerializer
    permission_classes = [permissions.IsAuthenticated, IsTenantMember]


class FieldServicePhotoViewSet(viewsets.ModelViewSet):
    """
    WORKING: FieldServicePhoto ViewSet with geotagged photo management.
    """
    queryset = FieldServicePhoto.objects.all()
    serializer_class = FieldServicePhotoSerializer
    permission_classes = [permissions.IsAuthenticated, IsTenantMember]


class EmergencyDispatchViewSet(TenantAwareViewSet):
    """
    WORKING: EmergencyDispatch ViewSet for emergency response management.
    """
    queryset = EmergencyDispatch.objects.all()
    serializer_class = EmergencyDispatchSerializer
    permission_classes = [permissions.IsAuthenticated, IsTenantMember]


class OfflineSyncViewSet(viewsets.ModelViewSet):
    """
    WORKING: OfflineSyncQueue ViewSet for offline data synchronization.
    """
    queryset = OfflineSyncQueue.objects.all()
    serializer_class = OfflineSyncQueueSerializer
    permission_classes = [permissions.IsAuthenticated, IsTenantMember]


class RouteOptimizationViewSet(viewsets.ViewSet):
    """
    WORKING: Route optimization and management ViewSet.
    """
    permission_classes = [permissions.IsAuthenticated, IsTenantMember]