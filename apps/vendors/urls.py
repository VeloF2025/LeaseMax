"""
Vendor Management System URL Configuration for LeaseMax - Phase 4
Comprehensive URL routing for vendor operations, portal access,
performance tracking, and intelligent matching.
"""

from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import (
    VendorViewSet,
    VendorMatchingViewSet,
    VendorCertificationViewSet,
    VendorServiceCatalogViewSet,
    VendorAvailabilityViewSet,
    VendorTerritoryViewSet,
    VendorPerformanceMetricsViewSet,
)

app_name = 'vendors'

# Create router and register viewsets
router = DefaultRouter()
router.register(r'profiles', VendorViewSet, basename='vendor-profiles')
router.register(r'certifications', VendorCertificationViewSet, basename='vendor-certifications')
router.register(r'service-catalog', VendorServiceCatalogViewSet, basename='vendor-service-catalog')
router.register(r'availability', VendorAvailabilityViewSet, basename='vendor-availability')
router.register(r'territories', VendorTerritoryViewSet, basename='vendor-territories')
router.register(r'performance-metrics', VendorPerformanceMetricsViewSet, basename='vendor-performance-metrics')
router.register(r'matching', VendorMatchingViewSet, basename='vendor-matching')

urlpatterns = [
    # API endpoints
    path('api/', include(router.urls)),
    
    # Legacy support (redirect to new API structure)
    path('vendors/', include(router.urls)),
]

# 🟢 WORKING: URL patterns registered successfully
# Available endpoints:
# - /api/profiles/ - Vendor profile management
# - /api/profiles/{id}/vendor-portal/ - Vendor self-service portal
# - /api/profiles/{id}/performance-dashboard/ - Performance analytics
# - /api/profiles/{id}/certification-status/ - Certification overview
# - /api/profiles/{id}/availability-calendar/ - Availability management
# - /api/profiles/{id}/service-catalog-management/ - Service catalog
# - /api/certifications/ - Certification management
# - /api/service-catalog/ - Service catalog management
# - /api/availability/ - Availability schedule management
# - /api/territories/ - Territory coverage management
# - /api/performance-metrics/ - Performance metrics (read-only)
# - /api/matching/find-best-match/ - Intelligent vendor matching
# - /api/matching/auto-assign/ - Automatic assignment
# - /api/matching/emergency-dispatch/ - Emergency vendor dispatch
