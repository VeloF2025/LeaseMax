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

from apps.core.permissions import TenantAwarePermission as TenantPermission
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
    DocumentVersionSerializer, DocumentVersionLegacySerializer, DocumentTemplateSerializer, 
    DocumentShareSerializer, DocumentPermissionSerializer, SignatureRequestSerializer, 
    SignatureFieldSerializer, DocumentAuditLogSerializer, DocumentProcessSerializer, 
    DocumentWorkflowSerializer, DocumentWorkflowStepSerializer, DocumentWorkflowProcessSerializer,
    DocumentListSerializer, DocumentUploadSerializer, DocumentShareCreateSerializer,
    BulkDocumentActionSerializer, OCRResultSerializer, ESignatureRequestSerializer,
    BulkDocumentUploadSerializer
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
    
    @action(detail=True, methods=['post'])
    def upload_document(self, request, pk=None):
        """Enhanced document upload with virus scanning."""
        if 'file' not in request.FILES:
            return Response(
                {'error': 'File is required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        file = request.FILES['file']
        title = request.data.get('title', os.path.splitext(file.name)[0])
        description = request.data.get('description', '')
        category_id = request.data.get('category')
        folder_id = request.data.get('folder')
        
        # Validate category
        try:
            category = DocumentCategory.objects.get(
                id=category_id,
                tenant=request.user.tenant
            )
        except DocumentCategory.DoesNotExist:
            return Response(
                {'error': 'Category not found'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Validate folder if provided
        folder = None
        if folder_id:
            try:
                folder = DocumentFolder.objects.get(
                    id=folder_id,
                    tenant=request.user.tenant
                )
            except DocumentFolder.DoesNotExist:
                return Response(
                    {'error': 'Folder not found'},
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
        
        # Perform virus scan
        virus_scan_result = storage_service.scan_for_virus(file)
        if not virus_scan_result['is_clean']:
            return Response(
                {
                    'error': 'File failed virus scan',
                    'threats': virus_scan_result['threats']
                },
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Create document
        document = Document.objects.create(
            title=title,
            description=description,
            category=category,
            folder=folder,
            file=file,
            file_name=file.name,
            file_size=file.size,
            file_type=getattr(file, 'content_type', 'application/octet-stream'),
            uploaded_by=request.user,
            tenant=request.user.tenant
        )
        
        # Start background processing
        processing_service = DocumentProcessingService()
        processing_service.start_processing(
            document=document,
            operations=['OCR', 'INDEX', 'THUMBNAIL']
        )
        
        # Create audit log
        DocumentAuditLog.objects.create(
            tenant=document.tenant,
            document=document,
            user=request.user,
            action='UPLOAD',
            details=f'Document "{document.title}" uploaded with virus scanning',
            ip_address=self.get_client_ip(),
            user_agent=request.META.get('HTTP_USER_AGENT', '')
        )
        
        serializer = self.get_serializer(document)
        return Response(serializer.data, status=status.HTTP_201_CREATED)
    
    @action(detail=True, methods=['post'])
    def rollback_version(self, request, pk=None):
        """Rollback document to a previous version."""
        document = self.get_object()
        
        # Check edit permission
        if not document.user_has_access(request.user, 'EDIT'):
            raise DRFPermissionDenied("You don't have permission to edit this document")
        
        version_number = request.data.get('version_number')
        if not version_number:
            return Response(
                {'error': 'Version number is required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        try:
            version = document.versions.get(version_number=version_number)
        except DocumentVersion.DoesNotExist:
            return Response(
                {'error': 'Version not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        
        # Create new version with rollback content
        rollback_version = document.create_version(
            file=version.file,
            uploaded_by=request.user,
            change_summary=f'Rollback to version {version_number}'
        )
        
        # Update document file reference
        document.file = version.file
        document.save(update_fields=['file'])
        
        # Create audit log
        DocumentAuditLog.objects.create(
            tenant=document.tenant,
            document=document,
            user=request.user,
            action='VERSION_CREATE',
            details=f'Document rolled back to version {version_number}',
            ip_address=self.get_client_ip(),
            user_agent=request.META.get('HTTP_USER_AGENT', '')
        )
        
        serializer = DocumentVersionSerializer(rollback_version, context={'request': request})
        return Response(serializer.data, status=status.HTTP_201_CREATED)
    
    @action(detail=True, methods=['post'])
    def ocr_extract(self, request, pk=None):
        """Perform OCR text extraction on document."""
        document = self.get_object()
        
        # Check view permission
        if not document.user_has_access(request.user, 'VIEW'):
            raise DRFPermissionDenied("You don't have permission to access this document")
        
        if not document.file:
            return Response(
                {'error': 'No file attached to document'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Initialize OCR service
        from .services import OCRService
        ocr_service = OCRService()
        
        try:
            # Perform OCR extraction
            extracted_text = ocr_service.extract_text(document.file)
            confidence_score = ocr_service.get_confidence_score(extracted_text)
            
            # Update document with extracted text
            document.extracted_text = extracted_text
            document.save(update_fields=['extracted_text'])
            
            # Create processing record
            DocumentProcess.objects.create(
                tenant=document.tenant,
                document=document,
                process_type='OCR',
                status='COMPLETED',
                result_data={
                    'extracted_text': extracted_text,
                    'confidence_score': confidence_score,
                    'character_count': len(extracted_text),
                    'word_count': len(extracted_text.split()) if extracted_text else 0
                }
            )
            
            # Create audit log
            DocumentAuditLog.objects.create(
                tenant=document.tenant,
                document=document,
                user=request.user,
                action='OCR',
                details=f'OCR text extraction completed (confidence: {confidence_score:.2f})',
                ip_address=self.get_client_ip(),
                user_agent=request.META.get('HTTP_USER_AGENT', '')
            )
            
            # Return OCR results
            ocr_result = {
                'extracted_text': extracted_text,
                'confidence_score': confidence_score,
                'language_detected': 'en',  # Mock - in production, detect language
                'page_count': 1,  # Mock - in production, count actual pages
                'processing_time': 1.5,  # Mock processing time
                'metadata': {
                    'file_type': document.file_type,
                    'file_size': document.file_size
                },
                'word_count': len(extracted_text.split()) if extracted_text else 0,
                'character_count': len(extracted_text),
                'pages': [{
                    'page_number': 1,
                    'text': extracted_text,
                    'confidence': confidence_score
                }],
                'text_blocks': []
            }
            
            serializer = OCRResultSerializer(ocr_result)
            return Response(serializer.data)
            
        except Exception as e:
            # Create failed processing record
            DocumentProcess.objects.create(
                tenant=document.tenant,
                document=document,
                process_type='OCR',
                status='FAILED',
                error_message=str(e)
            )
            
            return Response(
                {'error': f'OCR extraction failed: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    @action(detail=True, methods=['post'])
    def request_signature(self, request, pk=None):
        """Initiate e-signature workflow for document."""
        document = self.get_object()
        
        # Check if user can request signatures
        if not document.user_has_access(request.user, 'EDIT'):
            raise DRFPermissionDenied("You don't have permission to request signatures for this document")
        
        serializer = ESignatureRequestSerializer(
            data=request.data,
            context={'request': request}
        )
        
        if serializer.is_valid():
            signature_request = serializer.save(document=document)
            
            # Create audit log
            DocumentAuditLog.objects.create(
                tenant=document.tenant,
                document=document,
                user=request.user,
                action='SIGN',
                details=f'E-signature request created: {signature_request.title}',
                ip_address=self.get_client_ip(),
                user_agent=request.META.get('HTTP_USER_AGENT', '')
            )
            
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    @action(detail=False, methods=['post'])
    def bulk_upload(self, request):
        """Bulk document upload with processing."""
        serializer = BulkDocumentUploadSerializer(
            data=request.data,
            context={'request': request}
        )
        
        if serializer.is_valid():
            results = serializer.save()
            
            # Create audit log for bulk operation
            DocumentAuditLog.objects.create(
                tenant=request.user.tenant,
                document=None,  # Bulk operation doesn't have a single document
                user=request.user,
                action='UPLOAD',
                details=f'Bulk upload completed: {results["total_files"]} files processed, '
                       f'{len(results["successful_uploads"])} successful, '
                       f'{len(results["failed_uploads"])} failed',
                ip_address=self.get_client_ip(),
                user_agent=request.META.get('HTTP_USER_AGENT', ''),
                metadata={
                    'bulk_operation': True,
                    'job_id': results['processing_job_id'],
                    'results': results
                }
            )
            
            return Response(results, status=status.HTTP_201_CREATED)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    @action(detail=True, methods=['get'])
    def generate_from_template(self, request, pk=None):
        """Generate document from template (moved to template viewset but kept for compatibility)."""
        return Response(
            {
                'message': 'This endpoint has been moved to /api/templates/{id}/generate/',
                'redirect_url': '/api/templates/'
            },
            status=status.HTTP_301_MOVED_PERMANENTLY
        )
    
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
    def create_template(self, request, pk=None):
        """Create a new template from existing document."""
        # This would typically be a separate endpoint, but including for completeness
        return Response({
            'message': 'Use POST /api/templates/ to create new templates'
        }, status=status.HTTP_200_OK)
    
    @action(detail=True, methods=['get'])
    def preview_template(self, request, pk=None):
        """Preview template with sample data."""
        template = self.get_object()
        
        if not template.can_generate:
            return Response(
                {'error': 'Template is not active or you do not have permission to use it'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        # Get template variables
        try:
            from .services import TemplateService
            template_service = TemplateService()
            variables = template_service.extract_variables(template)
            
            # Generate sample data
            sample_data = {}
            for var in variables:
                if var['type'] == 'text':
                    sample_data[var['name']] = f'Sample {var["name"]}'
                elif var['type'] == 'date':
                    sample_data[var['name']] = timezone.now().strftime('%Y-%m-%d')
                elif var['type'] == 'number':
                    sample_data[var['name']] = '123'
                else:
                    sample_data[var['name']] = f'[{var["name"]}]'
            
            # Generate preview
            preview_content = template_service.render_template(template, sample_data, preview_mode=True)
            
            return Response({
                'template_id': template.id,
                'template_name': template.name,
                'variables': variables,
                'sample_data': sample_data,
                'preview_content': preview_content,
                'output_format': template.output_format
            })
            
        except Exception as e:
            return Response(
                {'error': f'Failed to generate preview: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    @action(detail=True, methods=['post'])
    def generate_document(self, request, pk=None):
        """Generate document from template with provided data."""
        template = self.get_object()
        data = request.data.get('data', {})
        title = request.data.get('title', f'Generated from {template.name}')
        category_id = request.data.get('category')
        folder_id = request.data.get('folder')
        
        if not template.is_active:
            return Response(
                {'error': 'Template is not active'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Check permissions
        user = request.user
        if not (user.has_tenant_permission('use_templates') or template.created_by == user):
            return Response(
                {'error': 'You do not have permission to use this template'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        try:
            # Validate and get category
            category = template.category  # Default to template's category
            if category_id:
                try:
                    category = DocumentCategory.objects.get(
                        id=category_id,
                        tenant=user.tenant
                    )
                except DocumentCategory.DoesNotExist:
                    return Response(
                        {'error': 'Category not found'},
                        status=status.HTTP_400_BAD_REQUEST
                    )
            
            # Validate folder if provided
            folder = None
            if folder_id:
                try:
                    folder = DocumentFolder.objects.get(
                        id=folder_id,
                        tenant=user.tenant
                    )
                except DocumentFolder.DoesNotExist:
                    return Response(
                        {'error': 'Folder not found'},
                        status=status.HTTP_400_BAD_REQUEST
                    )
            
            # Generate document using template service
            from .services import TemplateService
            template_service = TemplateService()
            
            # Render template with provided data
            generated_content = template_service.render_template(template, data)
            
            # Create document from generated content
            from django.core.files.base import ContentFile
            
            # Determine file extension based on output format
            file_extension = template.output_format.lower()
            if file_extension == 'pdf':
                content_type = 'application/pdf'
            elif file_extension == 'docx':
                content_type = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
            else:
                content_type = 'text/html'
            
            filename = f"{title}.{file_extension}"
            file_content = ContentFile(generated_content, name=filename)
            
            # Create document
            document = Document.objects.create(
                title=title,
                description=f'Generated from template: {template.name}',
                category=category,
                folder=folder,
                file=file_content,
                file_name=filename,
                file_size=len(generated_content),
                file_type=content_type,
                uploaded_by=user,
                tenant=user.tenant,
                metadata={
                    'generated_from_template': True,
                    'template_id': str(template.id),
                    'template_name': template.name,
                    'generation_data': data,
                    'generated_at': timezone.now().isoformat()
                }
            )
            
            # Update template usage count
            template.usage_count += 1
            template.save(update_fields=['usage_count'])
            
            # Create audit log
            DocumentAuditLog.objects.create(
                tenant=document.tenant,
                document=document,
                user=user,
                action='UPLOAD',
                details=f'Document generated from template "{template.name}"',
                ip_address=self.get_client_ip() if hasattr(self, 'get_client_ip') else '',
                user_agent=request.META.get('HTTP_USER_AGENT', ''),
                metadata={
                    'template_generation': True,
                    'template_id': str(template.id)
                }
            )
            
            # Return document data
            from .serializers import DocumentSerializer
            document_serializer = DocumentSerializer(document, context={'request': request})
            
            return Response({
                'message': 'Document generated successfully',
                'document': document_serializer.data,
                'template': {
                    'id': template.id,
                    'name': template.name,
                    'usage_count': template.usage_count
                }
            }, status=status.HTTP_201_CREATED)
            
        except Exception as e:
            return Response(
                {'error': f'Failed to generate document: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    def get_client_ip(self):
        """Get client IP address from request."""
        x_forwarded_for = self.request.META.get('HTTP_X_FORWARDED_FOR')
        if x_forwarded_for:
            ip = x_forwarded_for.split(',')[0]
        else:
            ip = self.request.META.get('REMOTE_ADDR', '')
        return ip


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