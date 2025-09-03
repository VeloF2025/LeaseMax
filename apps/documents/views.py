"""
Document Management views for LeaseMax API.
Comprehensive viewsets with tenant isolation, security, and advanced features.
"""
import mimetypes
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.exceptions import PermissionDenied
from django.db import transaction
from django.db.models import Q, Count, Sum
from django.http import HttpResponse, Http404
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_exempt

from rest_framework import viewsets, status, permissions
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError, PermissionDenied as DRFPermissionDenied
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.response import Response

from apps.core.permissions import TenantPermission
from apps.core.mixins import TenantQuerysetMixin

from .models import (
    DocumentCategory, DocumentFolder, Document, DocumentVersion,
    DocumentTemplate, DocumentShare, DocumentPermission,
    SignatureRequest, SignatureField, DocumentAuditLog,
    DocumentProcess, DocumentWorkflow, DocumentWorkflowStep,
    DocumentWorkflowProcess
)
from .serializers import (
    DocumentCategorySerializer, DocumentFolderSerializer, DocumentSerializer,
    DocumentVersionSerializer, DocumentTemplateSerializer, DocumentShareSerializer,
    DocumentPermissionSerializer, SignatureRequestSerializer, SignatureFieldSerializer,
    DocumentAuditLogSerializer, DocumentProcessSerializer, DocumentWorkflowSerializer,
    DocumentWorkflowStepSerializer, DocumentWorkflowProcessSerializer,
    DocumentListSerializer, DocumentUploadSerializer, DocumentShareCreateSerializer,
    BulkDocumentActionSerializer
)
from .services import (
    FileStorageService, DocumentProcessingService, ESignatureService,
    DocumentWorkflowService
)

User = get_user_model()


class DocumentCategoryViewSet(TenantQuerysetMixin, viewsets.ModelViewSet):
    """ViewSet for managing document categories."""
    
    serializer_class = DocumentCategorySerializer
    permission_classes = [permissions.IsAuthenticated, TenantPermission]
    filterset_fields = ['is_active', 'is_system', 'parent']
    search_fields = ['name', 'description']
    ordering = ['name']
    
    def get_queryset(self):
        """Get tenant-scoped categories."""
        queryset = super().get_queryset()
        return queryset.prefetch_related('subcategories', 'documents')
    
    @action(detail=True, methods=['get'])
    def documents(self, request, pk=None):
        """Get documents in this category."""
        category = self.get_object()
        documents = Document.objects.filter(
            tenant=request.user.tenant,
            category=category
        ).select_related('uploaded_by', 'folder')
        
        serializer = DocumentListSerializer(documents, many=True, context={'request': request})
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'])
    def tree(self, request):
        """Get hierarchical tree of categories."""
        categories = self.get_queryset().filter(parent__isnull=True)
        serializer = self.get_serializer(categories, many=True, context={'request': request})
        return Response(serializer.data)


class DocumentFolderViewSet(TenantQuerysetMixin, viewsets.ModelViewSet):
    """ViewSet for managing document folders."""
    
    serializer_class = DocumentFolderSerializer
    permission_classes = [permissions.IsAuthenticated, TenantPermission]
    filterset_fields = ['parent', 'is_private']
    search_fields = ['name', 'description']
    ordering = ['name']
    
    def get_queryset(self):
        """Get tenant-scoped folders with access control."""
        queryset = super().get_queryset()
        
        # Filter private folders if not owner or admin
        if not self.request.user.has_tenant_permission('manage_folders'):
            queryset = queryset.filter(
                Q(is_private=False) | Q(created_by=self.request.user)
            )
        
        return queryset.prefetch_related('children', 'documents')
    
    @action(detail=True, methods=['get'])
    def contents(self, request, pk=None):
        """Get folder contents (subfolders and documents)."""
        folder = self.get_object()
        
        # Get subfolders
        subfolders = folder.children.all()
        folder_data = DocumentFolderSerializer(
            subfolders, many=True, context={'request': request}
        ).data
        
        # Get documents
        documents = Document.objects.filter(
            tenant=request.user.tenant,
            folder=folder
        ).select_related('uploaded_by', 'category')
        document_data = DocumentListSerializer(
            documents, many=True, context={'request': request}
        ).data
        
        return Response({
            'folders': folder_data,
            'documents': document_data,
            'total_items': len(folder_data) + len(document_data)
        })
    
    @action(detail=True, methods=['post'])
    def move(self, request, pk=None):
        """Move folder to a different parent."""
        folder = self.get_object()
        new_parent_id = request.data.get('parent_id')
        
        if new_parent_id:
            try:
                new_parent = DocumentFolder.objects.get(
                    id=new_parent_id,
                    tenant=request.user.tenant
                )
                folder.parent = new_parent
                folder.save()
            except DocumentFolder.DoesNotExist:
                return Response(
                    {'error': 'Parent folder not found'},
                    status=status.HTTP_400_BAD_REQUEST
                )
        else:
            folder.parent = None
            folder.save()
        
        serializer = self.get_serializer(folder)
        return Response(serializer.data)


class DocumentViewSet(TenantQuerysetMixin, viewsets.ModelViewSet):
    """ViewSet for managing documents with full functionality."""
    
    serializer_class = DocumentSerializer
    permission_classes = [permissions.IsAuthenticated, TenantPermission]
    parser_classes = [MultiPartParser, FormParser]
    filterset_fields = ['category', 'folder', 'status', 'is_confidential', 'uploaded_by']
    search_fields = ['title', 'description', 'extracted_text', 'tags']
    ordering = ['-created_at']
    
    def get_queryset(self):
        """Get tenant-scoped documents with access control."""
        queryset = super().get_queryset()
        
        # Apply access control based on user permissions
        if not self.request.user.has_tenant_permission('view_all_documents'):
            # Users can see their own documents and documents shared with them
            queryset = queryset.filter(
                Q(uploaded_by=self.request.user) |
                Q(permissions__user=self.request.user, permissions__is_active=True) |
                Q(shares__recipient_user=self.request.user, shares__is_active=True) |
                Q(shares__recipient_email=self.request.user.email, shares__is_active=True)
            ).distinct()
        
        return queryset.select_related(
            'category', 'folder', 'uploaded_by', 'approved_by'
        ).prefetch_related('versions', 'shares', 'permissions')
    
    def get_serializer_class(self):
        """Return appropriate serializer based on action."""
        if self.action == 'list':
            return DocumentListSerializer
        elif self.action == 'upload':
            return DocumentUploadSerializer
        return DocumentSerializer
    
    def perform_create(self, serializer):
        """Create document with audit logging."""
        document = serializer.save()
        
        # Create audit log entry
        DocumentAuditLog.objects.create(
            tenant=document.tenant,
            document=document,
            user=self.request.user,
            action='UPLOAD',
            details=f'Document "{document.title}" uploaded',
            ip_address=self.get_client_ip(),
            user_agent=self.request.META.get('HTTP_USER_AGENT', '')
        )
        
        # Trigger workflows
        workflow_service = DocumentWorkflowService()
        workflow_service.trigger_workflow(document)
    
    def get_client_ip(self):
        """Get client IP address from request."""
        x_forwarded_for = self.request.META.get('HTTP_X_FORWARDED_FOR')
        if x_forwarded_for:
            ip = x_forwarded_for.split(',')[0]
        else:
            ip = self.request.META.get('REMOTE_ADDR', '')
        return ip
    
    @action(detail=True, methods=['get'])
    def download(self, request, pk=None):
        """Download document file."""
        document = self.get_object()
        
        # Check download permission
        if not document.user_has_access(request.user, 'DOWNLOAD'):
            raise DRFPermissionDenied("You don't have permission to download this document")
        
        # Update download count and last accessed
        document.download_count += 1
        document.last_accessed = timezone.now()
        document.save(update_fields=['download_count', 'last_accessed'])
        
        # Create audit log
        DocumentAuditLog.objects.create(
            tenant=document.tenant,
            document=document,
            user=request.user,
            action='DOWNLOAD',
            details=f'Document "{document.title}" downloaded',
            ip_address=self.get_client_ip(),
            user_agent=request.META.get('HTTP_USER_AGENT', '')
        )
        
        # Serve file
        if document.file:
            response = HttpResponse(
                document.file.read(),
                content_type=document.file_type or 'application/octet-stream'
            )
            response['Content-Disposition'] = f'attachment; filename="{document.file_name}"'
            return response
        
        raise Http404("File not found")
    
    @action(detail=True, methods=['get'])
    def view(self, request, pk=None):
        """View document (updates view count)."""
        document = self.get_object()
        
        # Check view permission
        if not document.user_has_access(request.user, 'VIEW'):
            raise DRFPermissionDenied("You don't have permission to view this document")
        
        # Update view count and last accessed
        document.view_count += 1
        document.last_accessed = timezone.now()
        document.save(update_fields=['view_count', 'last_accessed'])
        
        # Create audit log
        DocumentAuditLog.objects.create(
            tenant=document.tenant,
            document=document,
            user=request.user,
            action='VIEW',
            details=f'Document "{document.title}" viewed',
            ip_address=self.get_client_ip(),
            user_agent=request.META.get('HTTP_USER_AGENT', '')
        )
        
        serializer = self.get_serializer(document)
        return Response(serializer.data)
    
    @action(detail=True, methods=['post'])
    def create_version(self, request, pk=None):
        """Create a new version of the document."""
        document = self.get_object()
        
        # Check edit permission
        if not document.user_has_access(request.user, 'EDIT'):
            raise DRFPermissionDenied("You don't have permission to edit this document")
        
        file = request.FILES.get('file')
        change_summary = request.data.get('change_summary', '')
        
        if not file:
            return Response(
                {'error': 'File is required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Validate file
        storage_service = FileStorageService()
        try:
            storage_service.validate_file(file)
        except ValidationError as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Create new version
        version = document.create_version(
            file=file,
            uploaded_by=request.user,
            change_summary=change_summary
        )
        
        # Create audit log
        DocumentAuditLog.objects.create(
            tenant=document.tenant,
            document=document,
            user=request.user,
            action='VERSION_CREATE',
            details=f'Version {version.version_number} created: {change_summary}',
            ip_address=self.get_client_ip(),
            user_agent=request.META.get('HTTP_USER_AGENT', '')
        )
        
        serializer = DocumentVersionSerializer(version, context={'request': request})
        return Response(serializer.data, status=status.HTTP_201_CREATED)
    
    @action(detail=True, methods=['get'])
    def versions(self, request, pk=None):
        """Get all versions of the document."""
        document = self.get_object()
        versions = document.versions.order_by('-version_number')
        serializer = DocumentVersionSerializer(
            versions, many=True, context={'request': request}
        )
        return Response(serializer.data)
    
    @action(detail=True, methods=['post'])
    def share(self, request, pk=None):
        """Create a share link for the document."""
        document = self.get_object()
        
        # Check share permission
        if not document.user_has_access(request.user, 'SHARE'):
            raise DRFPermissionDenied("You don't have permission to share this document")
        
        serializer = DocumentShareCreateSerializer(
            data=request.data,
            context={'request': request}
        )
        
        if serializer.is_valid():
            share = serializer.save(document=document)
            
            # Create audit log
            recipient = share.recipient_email or share.recipient_user.email
            DocumentAuditLog.objects.create(
                tenant=document.tenant,
                document=document,
                user=request.user,
                action='SHARE',
                details=f'Document shared with {recipient}',
                ip_address=self.get_client_ip(),
                user_agent=request.META.get('HTTP_USER_AGENT', '')
            )
            
            response_serializer = DocumentShareSerializer(
                share, context={'request': request}
            )
            return Response(response_serializer.data, status=status.HTTP_201_CREATED)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    @action(detail=False, methods=['post'])
    def bulk_actions(self, request):
        """Perform bulk actions on multiple documents."""
        serializer = BulkDocumentActionSerializer(data=request.data)
        
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        
        document_ids = serializer.validated_data['document_ids']
        action = serializer.validated_data['action']
        
        # Get documents with permission check
        documents = Document.objects.filter(
            id__in=document_ids,
            tenant=request.user.tenant
        )
        
        # Check permissions for each document
        accessible_documents = []
        for document in documents:
            if document.user_has_access(request.user, 'EDIT'):
                accessible_documents.append(document)
        
        if not accessible_documents:
            return Response(
                {'error': 'No accessible documents found'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        # Perform bulk action
        with transaction.atomic():
            if action == 'delete':
                count = len(accessible_documents)
                for document in accessible_documents:
                    document.delete()
                message = f'{count} documents deleted'
            
            elif action == 'archive':
                count = Document.objects.filter(
                    id__in=[doc.id for doc in accessible_documents]
                ).update(status='ARCHIVED')
                message = f'{count} documents archived'
            
            elif action == 'change_category':
                category_id = serializer.validated_data['category']
                count = Document.objects.filter(
                    id__in=[doc.id for doc in accessible_documents]
                ).update(category_id=category_id)
                message = f'{count} documents moved to new category'
            
            elif action == 'change_folder':
                folder_id = serializer.validated_data['folder']
                count = Document.objects.filter(
                    id__in=[doc.id for doc in accessible_documents]
                ).update(folder_id=folder_id)
                message = f'{count} documents moved to new folder'
            
            elif action == 'add_tags':
                tags = serializer.validated_data['tags']
                count = 0
                for document in accessible_documents:
                    existing_tags = set(document.tags)
                    existing_tags.update(tags)
                    document.tags = list(existing_tags)
                    document.save(update_fields=['tags'])
                    count += 1
                message = f'Tags added to {count} documents'
        
        return Response({'message': message, 'affected_count': count})
    
    @action(detail=False, methods=['get'])
    def expiring_soon(self, request):
        """Get documents that are expiring soon."""
        days = int(request.query_params.get('days', 30))
        warning_date = timezone.now() + timedelta(days=days)
        
        documents = self.get_queryset().filter(
            expires_at__lte=warning_date,
            expires_at__gt=timezone.now()
        )
        
        serializer = DocumentListSerializer(
            documents, many=True, context={'request': request}
        )
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'])
    def search(self, request):
        """Advanced document search."""
        query = request.query_params.get('q', '')
        category_id = request.query_params.get('category')
        folder_id = request.query_params.get('folder')
        tags = request.query_params.getlist('tags')
        date_from = request.query_params.get('date_from')
        date_to = request.query_params.get('date_to')
        
        queryset = self.get_queryset()
        
        if query:
            queryset = queryset.filter(
                Q(title__icontains=query) |
                Q(description__icontains=query) |
                Q(extracted_text__icontains=query) |
                Q(tags__icontains=query)
            )
        
        if category_id:
            queryset = queryset.filter(category_id=category_id)
        
        if folder_id:
            queryset = queryset.filter(folder_id=folder_id)
        
        if tags:
            for tag in tags:
                queryset = queryset.filter(tags__icontains=tag)
        
        if date_from:
            queryset = queryset.filter(created_at__gte=date_from)
        
        if date_to:
            queryset = queryset.filter(created_at__lte=date_to)
        
        serializer = DocumentListSerializer(
            queryset, many=True, context={'request': request}
        )
        return Response(serializer.data)


class DocumentShareViewSet(TenantQuerysetMixin, viewsets.ModelViewSet):
    """ViewSet for managing document shares."""
    
    serializer_class = DocumentShareSerializer
    permission_classes = [permissions.IsAuthenticated, TenantPermission]
    filterset_fields = ['document', 'access_type', 'is_active']
    search_fields = ['recipient_email', 'document__title']
    ordering = ['-created_at']
    
    def get_queryset(self):
        """Get shares created by or for the current user."""
        queryset = super().get_queryset()
        
        if not self.request.user.has_tenant_permission('manage_all_shares'):
            queryset = queryset.filter(
                Q(shared_by=self.request.user) |
                Q(recipient_user=self.request.user) |
                Q(recipient_email=self.request.user.email)
            )
        
        return queryset.select_related('document', 'shared_by', 'recipient_user')
    
    @action(detail=True, methods=['post'])
    def revoke(self, request, pk=None):
        """Revoke a document share."""
        share = self.get_object()
        
        # Check permission to revoke
        if not (share.shared_by == request.user or 
                request.user.has_tenant_permission('manage_all_shares')):
            raise DRFPermissionDenied("You don't have permission to revoke this share")
        
        share.is_active = False
        share.save()
        
        return Response({'message': 'Share revoked successfully'})
    
    @method_decorator(csrf_exempt)
    @action(detail=False, methods=['get'], permission_classes=[])
    def access(self, request):
        """Access shared document via token."""
        token = request.query_params.get('token')
        
        if not token:
            return Response(
                {'error': 'Token is required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        try:
            share = DocumentShare.objects.get(share_token=token)
        except DocumentShare.DoesNotExist:
            raise Http404("Share not found")
        
        # Check if share is still valid
        if not share.can_access():
            return Response(
                {'error': 'Share has expired or is no longer valid'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        # Record access
        share.record_access()
        
        # Return document info
        document_data = {
            'id': share.document.id,
            'title': share.document.title,
            'description': share.document.description,
            'file_name': share.document.file_name,
            'file_size': share.document.file_size,
            'file_type': share.document.file_type,
            'access_type': share.access_type,
            'expires_at': share.expires_at,
        }
        
        return Response({
            'document': document_data,
            'share': {
                'access_type': share.access_type,
                'expires_at': share.expires_at,
                'access_count': share.access_count,
                'download_count': share.download_count
            }
        })


class SignatureRequestViewSet(TenantQuerysetMixin, viewsets.ModelViewSet):
    """ViewSet for managing e-signature requests."""
    
    serializer_class = SignatureRequestSerializer
    permission_classes = [permissions.IsAuthenticated, TenantPermission]
    filterset_fields = ['document', 'status', 'provider']
    search_fields = ['title', 'document__title']
    ordering = ['-created_at']
    
    def get_queryset(self):
        """Get signature requests for current user's tenant."""
        queryset = super().get_queryset()
        return queryset.select_related('document', 'requested_by')
    
    @action(detail=True, methods=['post'])
    def send(self, request, pk=None):
        """Send signature request to signers."""
        signature_request = self.get_object()
        
        if signature_request.status != 'DRAFT':
            return Response(
                {'error': 'Signature request has already been sent'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Send for signature using service
        esignature_service = ESignatureService()
        result = esignature_service.send_for_signature(signature_request)
        
        if result['status'] == 'sent':
            signature_request.send_for_signature()
            serializer = self.get_serializer(signature_request)
            return Response(serializer.data)
        else:
            return Response(
                {'error': 'Failed to send signature request'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    @action(detail=True, methods=['post'])
    def cancel(self, request, pk=None):
        """Cancel signature request."""
        signature_request = self.get_object()
        
        if signature_request.status not in ['SENT', 'IN_PROGRESS']:
            return Response(
                {'error': 'Cannot cancel signature request in current status'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        signature_request.status = 'CANCELLED'
        signature_request.save()
        
        return Response({'message': 'Signature request cancelled'})


class DocumentWorkflowViewSet(TenantQuerysetMixin, viewsets.ModelViewSet):
    """ViewSet for managing document workflows."""
    
    serializer_class = DocumentWorkflowSerializer
    permission_classes = [permissions.IsAuthenticated, TenantPermission]
    filterset_fields = ['is_active', 'trigger_category', 'trigger_folder']
    search_fields = ['name', 'description']
    ordering = ['name']
    
    def get_queryset(self):
        """Get workflows for current tenant."""
        queryset = super().get_queryset()
        return queryset.select_related(
            'trigger_category', 'trigger_folder', 'created_by'
        ).prefetch_related('steps')
    
    @action(detail=True, methods=['post'])
    def activate(self, request, pk=None):
        """Activate workflow."""
        workflow = self.get_object()
        workflow.is_active = True
        workflow.save()
        return Response({'message': 'Workflow activated'})
    
    @action(detail=True, methods=['post'])
    def deactivate(self, request, pk=None):
        """Deactivate workflow."""
        workflow = self.get_object()
        workflow.is_active = False
        workflow.save()
        return Response({'message': 'Workflow deactivated'})


class DocumentAuditLogViewSet(TenantQuerysetMixin, viewsets.ReadOnlyModelViewSet):
    """ViewSet for viewing document audit logs."""
    
    serializer_class = DocumentAuditLogSerializer
    permission_classes = [permissions.IsAuthenticated, TenantPermission]
    filterset_fields = ['document', 'user', 'action']
    search_fields = ['details', 'document__title', 'user__email']
    ordering = ['-created_at']
    
    def get_queryset(self):
        """Get audit logs for current tenant."""
        queryset = super().get_queryset()
        
        # Only admins can see all logs
        if not self.request.user.has_tenant_permission('view_audit_logs'):
            queryset = queryset.filter(user=self.request.user)
        
        return queryset.select_related('document', 'user')


class DocumentProcessViewSet(TenantQuerysetMixin, viewsets.ReadOnlyModelViewSet):
    """ViewSet for viewing document processing status."""
    
    serializer_class = DocumentProcessSerializer
    permission_classes = [permissions.IsAuthenticated, TenantPermission]
    filterset_fields = ['document', 'process_type', 'status']
    ordering = ['-created_at']
    
    def get_queryset(self):
        """Get processing status for current tenant."""
        queryset = super().get_queryset()
        return queryset.select_related('document')


# Template and other supporting viewsets

class DocumentTemplateViewSet(TenantQuerysetMixin, viewsets.ModelViewSet):
    """ViewSet for managing document templates."""
    
    serializer_class = DocumentTemplateSerializer
    permission_classes = [permissions.IsAuthenticated, TenantPermission]
    filterset_fields = ['category', 'is_active', 'is_system']
    search_fields = ['name', 'description']
    ordering = ['name']
    
    def get_queryset(self):
        """Get templates for current tenant."""
        queryset = super().get_queryset()
        return queryset.select_related('category', 'created_by')
    
    @action(detail=True, methods=['post'])
    def generate(self, request, pk=None):
        """Generate document from template."""
        template = self.get_object()
        data = request.data.get('data', {})
        title = request.data.get('title', f'Generated from {template.name}')
        
        try:
            # Generate document
            generated_content = template.generate_document(
                data=data,
                title=title,
                uploaded_by=request.user
            )
            
            return Response({
                'message': 'Document generated successfully',
                'title': title
            })
        
        except Exception as e:
            return Response(
                {'error': f'Failed to generate document: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class DocumentPermissionViewSet(TenantQuerysetMixin, viewsets.ModelViewSet):
    """ViewSet for managing document permissions."""
    
    serializer_class = DocumentPermissionSerializer
    permission_classes = [permissions.IsAuthenticated, TenantPermission]
    filterset_fields = ['document', 'user', 'permission_type', 'is_active']
    
    def get_queryset(self):
        """Get permissions for current tenant."""
        queryset = super().get_queryset()
        
        # Users can only see permissions for documents they own or manage
        if not self.request.user.has_tenant_permission('manage_all_permissions'):
            queryset = queryset.filter(
                Q(document__uploaded_by=self.request.user) |
                Q(granted_by=self.request.user)
            )
        
        return queryset.select_related('document', 'user', 'granted_by')