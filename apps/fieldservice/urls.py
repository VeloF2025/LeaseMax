"""
Field Service Management System URLs for LeaseMax - Phase 4
URL routing for field service operations including mobile API endpoints,
GPS tracking, route optimization, and emergency dispatch.
"""

from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    FieldServiceTechnicianViewSet,
    ServiceTerritoryViewSet,
    FieldCheckInViewSet,
    ServiceRouteViewSet,
    FieldServicePhotoViewSet,
    EmergencyDispatchViewSet,
    OfflineSyncViewSet,
    RouteOptimizationViewSet
)
from . import mobile_api

app_name = 'fieldservice'

# Main API Router
router = DefaultRouter()
router.register(r'technicians', FieldServiceTechnicianViewSet, basename='technician')
router.register(r'territories', ServiceTerritoryViewSet, basename='territory')
router.register(r'checkins', FieldCheckInViewSet, basename='checkin')
router.register(r'routes', ServiceRouteViewSet, basename='route')
router.register(r'photos', FieldServicePhotoViewSet, basename='photo')
router.register(r'emergencies', EmergencyDispatchViewSet, basename='emergency')
router.register(r'sync', OfflineSyncViewSet, basename='sync')
router.register(r'route-optimization', RouteOptimizationViewSet, basename='route-optimization')

# Mobile API URL patterns
mobile_patterns = [
    # Core mobile endpoints
    path('dashboard/', mobile_api.mobile_dashboard, name='mobile-dashboard'),
    path('work-orders/', mobile_api.mobile_work_orders, name='mobile-work-orders'),
    path('routes/', mobile_api.mobile_routes, name='mobile-routes'),
    
    # GPS and location
    path('location/update/', mobile_api.mobile_location_update, name='mobile-location-update'),
    
    # Check-in/Check-out
    path('checkin/', mobile_api.mobile_quick_checkin, name='mobile-checkin'),
    path('checkout/', mobile_api.mobile_quick_checkout, name='mobile-checkout'),
    
    # Emergency management
    path('emergencies/', mobile_api.mobile_emergencies, name='mobile-emergencies'),
    path('emergencies/status/', mobile_api.mobile_emergency_status, name='mobile-emergency-status'),
    
    # Offline synchronization
    path('sync/batch/', mobile_api.mobile_batch_sync, name='mobile-batch-sync'),
    path('sync/status/', mobile_api.mobile_sync_status, name='mobile-sync-status'),
    path('offline-data/', mobile_api.mobile_offline_data, name='mobile-offline-data'),
    
    # Device settings
    path('device/settings/', mobile_api.mobile_device_settings, name='mobile-device-settings'),
]

urlpatterns = [
    # Main fieldservice API
    path('api/', include(router.urls)),
    
    # Mobile-optimized API
    path('mobile/', include(mobile_patterns)),
    
    # Legacy support
    path('', include(router.urls)),
]
