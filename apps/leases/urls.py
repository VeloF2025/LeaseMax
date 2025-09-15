"""
Lease Management URL Configuration for LeaseMax - Phase 2
API endpoints for leases, payment schedules, and lease documents.
"""

from django.urls import path, include
from rest_framework.routers import DefaultRouter

from apps.leases.views import (
    LeaseViewSet,
    PaymentScheduleViewSet,
    LeaseDocumentViewSet
)

app_name = 'leases'

# Create router for viewsets
router = DefaultRouter()
router.register(r'leases', LeaseViewSet, basename='lease')
router.register(r'payments', PaymentScheduleViewSet, basename='payment')
router.register(r'documents', LeaseDocumentViewSet, basename='lease-document')

urlpatterns = [
    # Include all viewset routes
    path('', include(router.urls)),
]