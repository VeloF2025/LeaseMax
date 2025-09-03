"""
CRM URL patterns for LeaseMax.
"""
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import LeadViewSet, PublicLeadCaptureViewSet

app_name = 'crm'
router = DefaultRouter()

# Register viewsets
router.register(r'leads', LeadViewSet, basename='lead')
router.register(r'public', PublicLeadCaptureViewSet, basename='public-lead')

urlpatterns = [
    path('', include(router.urls)),
]
