"""
URL routing for Maintenance Management System - LeaseMax Phase 2.
Comprehensive routing for maintenance requests, work orders, vendors, and checklists.
"""

from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views

app_name = 'maintenance'

# Create router and register viewsets
router = DefaultRouter()
router.register(
    r'requests',
    views.MaintenanceRequestViewSet,
    basename='maintenancerequest'
)
router.register(
    r'work-orders',
    views.WorkOrderViewSet,
    basename='workorder'
)
router.register(
    r'vendors',
    views.VendorViewSet,
    basename='vendor'
)
router.register(
    r'checklists',
    views.MaintenanceChecklistViewSet,
    basename='checklist'
)
router.register(
    r'categories',
    views.MaintenanceCategoryViewSet,
    basename='category'
)

urlpatterns = [
    # API endpoints
    path('api/', include(router.urls)),
    
    # Additional custom endpoints
    path(
        'api/requests/<uuid:pk>/assign-priority/',
        views.MaintenanceRequestViewSet.as_view({'patch': 'assign_priority'}),
        name='request-assign-priority'
    ),
    path(
        'api/requests/<uuid:pk>/create-work-order/',
        views.MaintenanceRequestViewSet.as_view({'post': 'create_work_order'}),
        name='request-create-work-order'
    ),
    path(
        'api/requests/tenant-requests/',
        views.MaintenanceRequestViewSet.as_view({'get': 'tenant_requests'}),
        name='tenant-requests'
    ),
    path(
        'api/requests/overdue-requests/',
        views.MaintenanceRequestViewSet.as_view({'get': 'overdue_requests'}),
        name='overdue-requests'
    ),
    path(
        'api/requests/statistics/',
        views.MaintenanceRequestViewSet.as_view({'get': 'statistics'}),
        name='request-statistics'
    ),
    
    # Work Order specific endpoints
    path(
        'api/work-orders/<uuid:pk>/assign-vendor/',
        views.WorkOrderViewSet.as_view({'post': 'assign_vendor'}),
        name='workorder-assign-vendor'
    ),
    path(
        'api/work-orders/<uuid:pk>/complete/',
        views.WorkOrderViewSet.as_view({'patch': 'complete'}),
        name='workorder-complete'
    ),
    path(
        'api/work-orders/<uuid:pk>/schedule/',
        views.WorkOrderViewSet.as_view({'patch': 'schedule'}),
        name='workorder-schedule'
    ),
    path(
        'api/work-orders/<uuid:pk>/track-time/',
        views.WorkOrderViewSet.as_view({'post': 'track_time'}),
        name='workorder-track-time'
    ),
    path(
        'api/work-orders/<uuid:pk>/add-cost/',
        views.WorkOrderViewSet.as_view({'post': 'add_cost'}),
        name='workorder-add-cost'
    ),
    
    # Vendor specific endpoints
    path(
        'api/vendors/available-vendors/',
        views.VendorViewSet.as_view({'get': 'available_vendors'}),
        name='available-vendors'
    ),
    path(
        'api/vendors/<uuid:pk>/performance-metrics/',
        views.VendorViewSet.as_view({'get': 'performance_metrics'}),
        name='vendor-performance-metrics'
    ),
    path(
        'api/vendors/<uuid:pk>/assign-work/',
        views.VendorViewSet.as_view({'post': 'assign_work'}),
        name='vendor-assign-work'
    ),
]