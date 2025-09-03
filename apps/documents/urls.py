"""
URL configuration for Document Management System.
"""
from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import (
    DocumentCategoryViewSet, DocumentFolderViewSet, DocumentViewSet,
    DocumentShareViewSet, DocumentPermissionViewSet, SignatureRequestViewSet,
    DocumentWorkflowViewSet, DocumentAuditLogViewSet, DocumentProcessViewSet,
    DocumentTemplateViewSet
)

app_name = 'documents'

# Create a router for API endpoints
router = DefaultRouter()

# Register viewsets
router.register(r'categories', DocumentCategoryViewSet, basename='category')
router.register(r'folders', DocumentFolderViewSet, basename='folder')
router.register(r'documents', DocumentViewSet, basename='document')
router.register(r'templates', DocumentTemplateViewSet, basename='template')
router.register(r'shares', DocumentShareViewSet, basename='share')
router.register(r'permissions', DocumentPermissionViewSet, basename='permission')
router.register(r'signatures', SignatureRequestViewSet, basename='signature')
router.register(r'workflows', DocumentWorkflowViewSet, basename='workflow')
router.register(r'audit-logs', DocumentAuditLogViewSet, basename='audit-log')
router.register(r'processes', DocumentProcessViewSet, basename='process')

urlpatterns = [
    path('api/', include(router.urls)),
    
    # Additional custom endpoints
    path('api/shared/<uuid:token>/', DocumentShareViewSet.as_view({'get': 'access'}), name='shared-access'),
]
