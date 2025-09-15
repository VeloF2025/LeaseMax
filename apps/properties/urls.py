"""
Property Management URL Configuration for LeaseMax - Phase 2
API endpoints for properties, units, and amenities.
"""

from django.urls import path, include
from rest_framework.routers import DefaultRouter

from apps.properties.views import (
    PropertyViewSet,
    UnitViewSet,
    PropertyAmenityViewSet
)

app_name = 'properties'

# Create router for viewsets
router = DefaultRouter()
router.register(r'properties', PropertyViewSet, basename='property')
router.register(r'units', UnitViewSet, basename='unit')
router.register(r'amenities', PropertyAmenityViewSet, basename='amenity')

urlpatterns = [
    # Include all viewset routes
    path('', include(router.urls)),
]