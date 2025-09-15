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
    
    # Document sharing and access endpoints
    path('api/shared/<uuid:token>/', DocumentShareViewSet.as_view({'get': 'access'}), name='shared-access'),
    path('api/shared/<uuid:token>/qr/', DocumentShareViewSet.as_view({'get': 'qr_code'}), name='shared-qr'),
    
    # E-signature endpoints
    path('api/sign/<uuid:request_id>/', SignatureRequestViewSet.as_view({'get': 'signing_view', 'post': 'submit_signature'}), name='signature-sign'),
    path('api/signatures/webhook/<str:provider>/', SignatureRequestViewSet.as_view({'post': 'webhook_handler'}), name='signature-webhook'),
    
    # Template management endpoints
    path('api/templates/<uuid:pk>/preview/', DocumentTemplateViewSet.as_view({'get': 'preview_template'}), name='template-preview'),
    path('api/templates/<uuid:pk>/generate/', DocumentTemplateViewSet.as_view({'post': 'generate_document'}), name='template-generate'),
    
    # Document processing endpoints
    path('api/documents/<uuid:pk>/ocr/', DocumentViewSet.as_view({'post': 'ocr_extract'}), name='document-ocr'),
    path('api/documents/<uuid:pk>/virus-scan/', DocumentViewSet.as_view({'post': 'virus_scan'}), name='document-virus-scan'),
    path('api/documents/<uuid:pk>/convert/', DocumentViewSet.as_view({'post': 'convert_format'}), name='document-convert'),
    path('api/documents/<uuid:pk>/versions/<int:version>/rollback/', DocumentViewSet.as_view({'post': 'rollback_version'}), name='document-rollback'),
    
    # Bulk operations
    path('api/documents/bulk-upload/', DocumentViewSet.as_view({'post': 'bulk_upload'}), name='bulk-upload'),
    path('api/documents/bulk-actions/', DocumentViewSet.as_view({'post': 'bulk_actions'}), name='bulk-actions'),
    
    # Analytics and reporting
    path('api/documents/analytics/', DocumentViewSet.as_view({'get': 'analytics'}), name='document-analytics'),
    path('api/shares/analytics/', DocumentShareViewSet.as_view({'get': 'analytics'}), name='share-analytics'),
    
    # Security and admin endpoints
    path('api/documents/quarantine/', DocumentViewSet.as_view({'get': 'quarantine_list', 'post': 'release_quarantine'}), name='quarantine'),
    path('api/audit/export/', DocumentAuditLogViewSet.as_view({'get': 'export_logs'}), name='audit-export'),
]
