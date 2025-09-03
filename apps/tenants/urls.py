"""
Tenant URL patterns for LeaseMax.
"""
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import TenantViewSet, TenantDomainViewSet, TenantInvitationViewSet

app_name = 'tenants'
router = DefaultRouter()

# Register viewsets
router.register(r'', TenantViewSet, basename='tenant')
router.register(r'domains', TenantDomainViewSet, basename='domain')
router.register(r'invitations', TenantInvitationViewSet, basename='invitation')

urlpatterns = [
    path('', include(router.urls)),
]