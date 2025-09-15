"""
Document Management serializers for LeaseMax API.
Comprehensive serializers with tenant isolation and validation.
"""
import os
import uuid
from datetime import timedelta

from rest_framework import serializers
from rest_framework.exceptions import ValidationError
from django.contrib.auth import get_user_model
from django.utils import timezone

from .models import (
    DocumentCategory, DocumentFolder, Document, DocumentVersion,
    DocumentTemplate, DocumentShare, DocumentPermission,
    SignatureRequest, SignatureField, DocumentAuditLog,
    DocumentProcess, DocumentWorkflow, DocumentWorkflowStep,
    DocumentWorkflowProcess
)
# Import existing services - some may need to be created
try:
    from .services import (
        FileStorageService, DocumentProcessingService
    )
except ImportError:
    # Fallback if services don't exist yet
    FileStorageService = None
    DocumentProcessingService = None

User = get_user_model()


class DocumentCategorySerializer(serializers.ModelSerializer):
    """Serializer for DocumentCategory model."""
    
    full_name = serializers.CharField(read_only=True, source='get_full_name')
    subcategories = serializers.SerializerMethodField()
    document_count = serializers.SerializerMethodField()
    
    class Meta:
        model = DocumentCategory
        fields = [
            'id', 'name', 'description', 'color', 'icon', 'is_system',
            'is_active', 'parent', 'full_name', 'subcategories',
            'requires_approval', 'auto_expires_days', 'retention_days',
            'document_count', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'is_system', 'created_at', 'updated_at']
    
    def get_subcategories(self, obj):
        """Get subcategories if requested."""
        if not hasattr(obj, 'subcategories'):
            return None
        
        subcategories = obj.subcategories.filter(is_active=True)
        return DocumentCategorySerializer(subcategories, many=True, context=self.context).data
    
    def get_document_count(self, obj):
        """Get count of documents in this category."""
        return obj.documents.count()
    
    def validate_parent(self, value):
        """Validate parent category to prevent circular references."""
        if value:
            # Check if this would create a circular reference
            current = value
            while current:
                if current.parent and current.parent == self.instance:
                    raise ValidationError("Circular reference detected in category hierarchy")
                current = current.parent
        return value


class DocumentFolderSerializer(serializers.ModelSerializer):
    """Serializer for DocumentFolder model."""
    
    full_path = serializers.CharField(read_only=True, source='get_full_path')
    ancestors = serializers.SerializerMethodField()
    children = serializers.SerializerMethodField()
    document_count = serializers.SerializerMethodField()
    
    class Meta:
        model = DocumentFolder
        fields = [
            'id', 'name', 'description', 'parent', 'color', 'is_private',
            'full_path', 'ancestors', 'children', 'document_count',
            'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']
    
    def get_ancestors(self, obj):
        """Get ancestor folders."""
        ancestors = obj.get_ancestors()
        return [{'id': folder.id, 'name': folder.name} for folder in ancestors]
    
    def get_children(self, obj):
        """Get child folders if requested."""
        if self.context.get('include_children'):
            children = obj.children.all()
            return DocumentFolderSerializer(children, many=True, context=self.context).data
        return None
    
    def get_document_count(self, obj):
        """Get count of documents in this folder."""
        return obj.documents.count()


class DocumentVersionLegacySerializer(serializers.ModelSerializer):
    """Legacy serializer for DocumentVersion model - kept for backward compatibility."""
    
    uploaded_by = serializers.StringRelatedField(read_only=True)
    file_url = serializers.SerializerMethodField()
    
    class Meta:
        model = DocumentVersion
        fields = [
            'id', 'version_number', 'file', 'file_size', 'file_hash',
            'uploaded_by', 'change_summary', 'file_url', 'created_at'
        ]
        read_only_fields = ['id', 'file_hash', 'created_at']
    
    def get_file_url(self, obj):
        """Get secure URL for file access."""
        if obj.file:
            return self.context['request'].build_absolute_uri(obj.file.url)
        return None


class DocumentVersionSerializer(serializers.ModelSerializer):
    """Enhanced serializer for DocumentVersion model with rollback capabilities."""
    
    uploaded_by = serializers.StringRelatedField(read_only=True)
    file_url = serializers.SerializerMethodField()
    can_rollback = serializers.SerializerMethodField()
    
    class Meta:
        model = DocumentVersion
        fields = [
            'id', 'version_number', 'file', 'file_size', 'file_hash',
            'uploaded_by', 'change_summary', 'file_url', 'can_rollback',
            'created_at'
        ]
        read_only_fields = ['id', 'file_hash', 'created_at']
    
    def get_file_url(self, obj):
        """Get secure URL for file access."""
        if obj.file:
            return self.context['request'].build_absolute_uri(obj.file.url)
        return None
    
    def get_can_rollback(self, obj):
        """Check if user can rollback to this version."""
        user = self.context['request'].user
        return obj.document.user_has_access(user, 'EDIT')


class DocumentSerializer(serializers.ModelSerializer):
    """Serializer for Document model."""
    
    category_name = serializers.CharField(source='category.name', read_only=True)
    folder_path = serializers.CharField(source='folder.get_full_path', read_only=True)
    uploaded_by_name = serializers.CharField(source='uploaded_by.get_full_name', read_only=True)
    approved_by_name = serializers.CharField(source='approved_by.get_full_name', read_only=True)
    file_url = serializers.SerializerMethodField()
    can_edit = serializers.SerializerMethodField()
    can_delete = serializers.SerializerMethodField()
    can_share = serializers.SerializerMethodField()
    versions = serializers.SerializerMethodField()
    
    class Meta:
        model = Document
        fields = [
            'id', 'title', 'description', 'category', 'category_name',
            'folder', 'folder_path', 'file', 'file_name', 'file_size',
            'file_type', 'file_hash', 'current_version', 'tags', 'metadata',
            'extracted_text', 'status', 'is_confidential', 'is_encrypted',
            'uploaded_by', 'uploaded_by_name', 'approved_by', 'approved_by_name',
            'approved_at', 'expires_at', 'retention_until', 'download_count',
            'view_count', 'last_accessed', 'file_url', 'can_edit', 'can_delete',
            'can_share', 'versions', 'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'file_hash', 'current_version', 'extracted_text',
            'approved_by', 'approved_at', 'download_count', 'view_count',
            'last_accessed', 'created_at', 'updated_at'
        ]
    
    def get_file_url(self, obj):
        """Get secure URL for file access."""
        if obj.file:
            return self.context['request'].build_absolute_uri(obj.file.url)
        return None
    
    def get_can_edit(self, obj):
        """Check if current user can edit document."""
        user = self.context['request'].user
        return obj.user_has_access(user, 'EDIT')
    
    def get_can_delete(self, obj):
        """Check if current user can delete document."""
        user = self.context['request'].user
        return obj.user_has_access(user, 'DELETE')
    
    def get_can_share(self, obj):
        """Check if current user can share document."""
        user = self.context['request'].user
        return obj.user_has_access(user, 'SHARE')
    
    def get_versions(self, obj):
        """Get document versions."""
        versions = obj.versions.all().order_by('-version_number')
        # Use the DocumentVersionSerializer which is defined later in this file
        serializer = DocumentVersionSerializer(versions, many=True, context=self.context)
        return serializer.data
    
    def validate_file(self, value):
        """Validate uploaded file."""
        if value:
            storage_service = FileStorageService()
            try:
                storage_service.validate_file(value)
            except ValidationError as e:
                raise serializers.ValidationError(str(e))
        return value
    
    def create(self, validated_data):
        """Create document with proper file handling."""
        # Set uploaded_by to current user
        validated_data['uploaded_by'] = self.context['request'].user
        
        # Handle file upload
        file = validated_data.get('file')
        if file:
            # Extract file metadata
            validated_data['file_name'] = file.name
            validated_data['file_size'] = file.size
            validated_data['file_type'] = getattr(file, 'content_type', 'application/octet-stream')
        
        document = super().create(validated_data)
        
        # Start background processing
        if file:
            processing_service = DocumentProcessingService()
            processing_service.start_processing(
                document=document,
                operations=['OCR', 'INDEX', 'VIRUS_SCAN']
            )
        
        return document


class DocumentTemplateSerializer(serializers.ModelSerializer):
    """Serializer for DocumentTemplate model."""
    
    category_name = serializers.CharField(source='category.name', read_only=True)
    created_by_name = serializers.CharField(source='created_by.get_full_name', read_only=True)
    
    class Meta:
        model = DocumentTemplate
        fields = [
            'id', 'name', 'description', 'category', 'category_name',
            'template_file', 'template_data', 'output_format',
            'created_by', 'created_by_name', 'is_active', 'is_system',
            'usage_count', 'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'created_by', 'is_system', 'usage_count',
            'created_at', 'updated_at'
        ]
    
    def create(self, validated_data):
        """Create template with current user as creator."""
        validated_data['created_by'] = self.context['request'].user
        return super().create(validated_data)


class DocumentShareSerializer(serializers.ModelSerializer):
    """Serializer for DocumentShare model."""
    
    document_title = serializers.CharField(source='document.title', read_only=True)
    shared_by_name = serializers.CharField(source='shared_by.get_full_name', read_only=True)
    recipient_user_name = serializers.CharField(source='recipient_user.get_full_name', read_only=True)
    share_url = serializers.SerializerMethodField()
    can_access = serializers.BooleanField(read_only=True)
    
    class Meta:
        model = DocumentShare
        fields = [
            'id', 'document', 'document_title', 'shared_by', 'shared_by_name',
            'access_type', 'recipient_email', 'recipient_user',
            'recipient_user_name', 'share_token', 'password_protected',
            'expires_at', 'max_downloads', 'access_count', 'download_count',
            'last_accessed', 'is_active', 'share_url', 'can_access',
            'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'shared_by', 'share_token', 'access_count', 'download_count',
            'last_accessed', 'created_at', 'updated_at'
        ]
    
    def get_share_url(self, obj):
        """Get public share URL."""
        request = self.context.get('request')
        if request:
            return request.build_absolute_uri(f'/documents/shared/{obj.share_token}/')
        return None
    
    def create(self, validated_data):
        """Create share with current user as sharer."""
        validated_data['shared_by'] = self.context['request'].user
        return super().create(validated_data)
    
    def validate(self, data):
        """Validate share data."""
        # Ensure either recipient_email or recipient_user is provided
        if not data.get('recipient_email') and not data.get('recipient_user'):
            raise ValidationError("Either recipient_email or recipient_user must be provided")
        
        return data


class DocumentPermissionSerializer(serializers.ModelSerializer):
    """Serializer for DocumentPermission model."""
    
    document_title = serializers.CharField(source='document.title', read_only=True)
    user_name = serializers.CharField(source='user.get_full_name', read_only=True)
    granted_by_name = serializers.CharField(source='granted_by.get_full_name', read_only=True)
    
    class Meta:
        model = DocumentPermission
        fields = [
            'id', 'document', 'document_title', 'user', 'user_name',
            'permission_type', 'granted_by', 'granted_by_name',
            'granted_at', 'expires_at', 'is_active',
            'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'granted_by', 'granted_at', 'created_at', 'updated_at'
        ]
    
    def create(self, validated_data):
        """Create permission with current user as granter."""
        validated_data['granted_by'] = self.context['request'].user
        return super().create(validated_data)


class SignatureFieldSerializer(serializers.ModelSerializer):
    """Serializer for SignatureField model."""
    
    class Meta:
        model = SignatureField
        fields = [
            'id', 'field_type', 'signer_email', 'signer_name', 'signer_order',
            'page_number', 'x_position', 'y_position', 'width', 'height',
            'is_required', 'field_label', 'default_value', 'is_signed',
            'signed_at', 'signed_value', 'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'is_signed', 'signed_at', 'signed_value',
            'created_at', 'updated_at'
        ]


class SignatureRequestSerializer(serializers.ModelSerializer):
    """Serializer for SignatureRequest model."""
    
    document_title = serializers.CharField(source='document.title', read_only=True)
    requested_by_name = serializers.CharField(source='requested_by.get_full_name', read_only=True)
    signature_fields = SignatureFieldSerializer(many=True, required=False)
    signing_url = serializers.SerializerMethodField()
    
    class Meta:
        model = SignatureRequest
        fields = [
            'id', 'document', 'document_title', 'title', 'message',
            'request_id', 'requested_by', 'requested_by_name', 'status',
            'sent_at', 'expires_at', 'completed_at', 'provider',
            'external_id', 'provider_data', 'signed_document',
            'signature_fields', 'signing_url', 'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'request_id', 'requested_by', 'sent_at', 'completed_at',
            'external_id', 'provider_data', 'signed_document',
            'created_at', 'updated_at'
        ]
    
    def get_signing_url(self, obj):
        """Get URL for signing the document."""
        request = self.context.get('request')
        if request and obj.status in ['SENT', 'IN_PROGRESS']:
            return request.build_absolute_uri(f'/documents/sign/{obj.request_id}/')
        return None
    
    def create(self, validated_data):
        """Create signature request with fields."""
        signature_fields_data = validated_data.pop('signature_fields', [])
        validated_data['requested_by'] = self.context['request'].user
        
        signature_request = super().create(validated_data)
        
        # Create signature fields
        for field_data in signature_fields_data:
            SignatureField.objects.create(
                signature_request=signature_request,
                **field_data
            )
        
        return signature_request


class DocumentAuditLogSerializer(serializers.ModelSerializer):
    """Serializer for DocumentAuditLog model."""
    
    document_title = serializers.CharField(source='document.title', read_only=True)
    user_name = serializers.CharField(source='user.get_full_name', read_only=True)
    
    class Meta:
        model = DocumentAuditLog
        fields = [
            'id', 'document', 'document_title', 'user', 'user_name',
            'action', 'details', 'ip_address', 'user_agent', 'session_id',
            'metadata', 'created_at'
        ]
        read_only_fields = ['id', 'created_at']


class DocumentProcessSerializer(serializers.ModelSerializer):
    """Serializer for DocumentProcess model."""
    
    document_title = serializers.CharField(source='document.title', read_only=True)
    progress_text = serializers.SerializerMethodField()
    
    class Meta:
        model = DocumentProcess
        fields = [
            'id', 'document', 'document_title', 'process_type', 'status',
            'started_at', 'completed_at', 'result_data', 'error_message',
            'progress_percentage', 'progress_text', 'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'started_at', 'completed_at', 'result_data', 'error_message',
            'progress_percentage', 'created_at', 'updated_at'
        ]
    
    def get_progress_text(self, obj):
        """Get human-readable progress text."""
        if obj.status == 'PENDING':
            return 'Waiting to start...'
        elif obj.status == 'PROCESSING':
            return f'Processing... {obj.progress_percentage}%'
        elif obj.status == 'COMPLETED':
            return 'Completed successfully'
        elif obj.status == 'FAILED':
            return f'Failed: {obj.error_message}'
        return obj.status


class DocumentWorkflowStepSerializer(serializers.ModelSerializer):
    """Serializer for DocumentWorkflowStep model."""
    
    assignee_user_name = serializers.CharField(source='assignee_user.get_full_name', read_only=True)
    
    class Meta:
        model = DocumentWorkflowStep
        fields = [
            'id', 'name', 'description', 'step_order', 'step_type',
            'assignee_user', 'assignee_user_name', 'assignee_role',
            'step_config', 'timeout_hours', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']


class DocumentWorkflowSerializer(serializers.ModelSerializer):
    """Serializer for DocumentWorkflow model."""
    
    trigger_category_name = serializers.CharField(source='trigger_category.name', read_only=True)
    trigger_folder_path = serializers.CharField(source='trigger_folder.get_full_path', read_only=True)
    created_by_name = serializers.CharField(source='created_by.get_full_name', read_only=True)
    auto_generate_template_name = serializers.CharField(source='auto_generate_template.name', read_only=True)
    steps = DocumentWorkflowStepSerializer(many=True, read_only=True)
    
    class Meta:
        model = DocumentWorkflow
        fields = [
            'id', 'name', 'description', 'trigger_category', 'trigger_category_name',
            'trigger_folder', 'trigger_folder_path', 'trigger_conditions',
            'created_by', 'created_by_name', 'is_active', 'auto_generate_template',
            'auto_generate_template_name', 'steps', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_by', 'created_at', 'updated_at']
    
    def create(self, validated_data):
        """Create workflow with current user as creator."""
        validated_data['created_by'] = self.context['request'].user
        return super().create(validated_data)


class DocumentWorkflowProcessSerializer(serializers.ModelSerializer):
    """Serializer for DocumentWorkflowProcess model."""
    
    document_title = serializers.CharField(source='document.title', read_only=True)
    workflow_name = serializers.CharField(source='workflow.name', read_only=True)
    current_step_name = serializers.CharField(source='current_step.name', read_only=True)
    started_by_name = serializers.CharField(source='started_by.get_full_name', read_only=True)
    approved_by_name = serializers.CharField(source='approved_by.get_full_name', read_only=True)
    
    class Meta:
        model = DocumentWorkflowProcess
        fields = [
            'id', 'document', 'document_title', 'workflow', 'workflow_name',
            'current_step', 'current_step_name', 'status', 'started_by',
            'started_by_name', 'approved_by', 'approved_by_name', 'approved_at',
            'rejection_reason', 'process_data', 'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'started_by', 'approved_by', 'approved_at',
            'created_at', 'updated_at'
        ]


# Specialized serializers for specific use cases

class DocumentListSerializer(serializers.ModelSerializer):
    """Lightweight serializer for document listing."""
    
    category_name = serializers.CharField(source='category.name', read_only=True)
    folder_path = serializers.CharField(source='folder.get_full_path', read_only=True)
    uploaded_by_name = serializers.CharField(source='uploaded_by.get_full_name', read_only=True)
    
    class Meta:
        model = Document
        fields = [
            'id', 'title', 'category_name', 'folder_path', 'file_name',
            'file_size', 'file_type', 'status', 'is_confidential',
            'uploaded_by_name', 'expires_at', 'created_at', 'updated_at'
        ]


class DocumentUploadSerializer(serializers.ModelSerializer):
    """Serializer for document upload operations."""
    
    class Meta:
        model = Document
        fields = [
            'title', 'description', 'category', 'folder', 'file',
            'tags', 'is_confidential'
        ]
    
    def validate_file(self, value):
        """Validate uploaded file."""
        storage_service = FileStorageService()
        try:
            storage_service.validate_file(value)
        except ValidationError as e:
            raise serializers.ValidationError(str(e))
        return value
    
    def create(self, validated_data):
        """Create document with metadata extraction."""
        validated_data['uploaded_by'] = self.context['request'].user
        
        file = validated_data.get('file')
        if file:
            validated_data['file_name'] = file.name
            validated_data['file_size'] = file.size
            validated_data['file_type'] = getattr(file, 'content_type', 'application/octet-stream')
        
        return super().create(validated_data)


class DocumentShareCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating document shares."""
    
    class Meta:
        model = DocumentShare
        fields = [
            'document', 'access_type', 'recipient_email', 'recipient_user',
            'password_protected', 'expires_at', 'max_downloads'
        ]
    
    def create(self, validated_data):
        """Create share with security settings."""
        validated_data['shared_by'] = self.context['request'].user
        
        # Set default expiry if not provided
        if not validated_data.get('expires_at'):
            validated_data['expires_at'] = timezone.now() + timezone.timedelta(days=30)
        
        return super().create(validated_data)


class BulkDocumentActionSerializer(serializers.Serializer):
    """Serializer for bulk document operations."""
    
    document_ids = serializers.ListField(
        child=serializers.UUIDField(),
        min_length=1,
        max_length=100
    )
    action = serializers.ChoiceField(
        choices=['delete', 'archive', 'change_category', 'change_folder', 'add_tags']
    )
    
    # Action-specific fields
    category = serializers.UUIDField(required=False)
    folder = serializers.UUIDField(required=False)
    tags = serializers.ListField(child=serializers.CharField(), required=False)
    
    def validate(self, data):
        """Validate bulk action data."""
        action = data.get('action')
        
        if action == 'change_category' and not data.get('category'):
            raise ValidationError("Category is required for change_category action")
        
        if action == 'change_folder' and not data.get('folder'):
            raise ValidationError("Folder is required for change_folder action")
        
        if action == 'add_tags' and not data.get('tags'):
            raise ValidationError("Tags are required for add_tags action")
        
        return data


class OCRResultSerializer(serializers.Serializer):
    """Serializer for OCR data extraction results."""
    
    extracted_text = serializers.CharField(read_only=True)
    confidence_score = serializers.FloatField(read_only=True)
    language_detected = serializers.CharField(read_only=True)
    page_count = serializers.IntegerField(read_only=True)
    processing_time = serializers.FloatField(read_only=True)
    metadata = serializers.JSONField(read_only=True)
    word_count = serializers.IntegerField(read_only=True)
    character_count = serializers.IntegerField(read_only=True)
    
    # Detailed extraction results per page
    pages = serializers.ListField(
        child=serializers.DictField(),
        read_only=True
    )
    
    # Bounding boxes for text elements (advanced OCR)
    text_blocks = serializers.ListField(
        child=serializers.DictField(),
        read_only=True
    )


class ESignatureRequestSerializer(serializers.ModelSerializer):
    """Enhanced serializer for ESignatureRequest model with workflow support."""
    
    document_title = serializers.CharField(source='document.title', read_only=True)
    requested_by_name = serializers.CharField(source='requested_by.get_full_name', read_only=True)
    signature_fields = SignatureFieldSerializer(many=True, required=False)
    signing_url = serializers.SerializerMethodField()
    completion_status = serializers.SerializerMethodField()
    reminder_schedule = serializers.JSONField(required=False)
    
    # Integration-specific fields
    webhook_url = serializers.URLField(required=False, allow_blank=True)
    custom_message = serializers.CharField(max_length=1000, required=False, allow_blank=True)
    signing_order = serializers.ChoiceField(
        choices=[('SEQUENTIAL', 'Sequential'), ('PARALLEL', 'Parallel')],
        default='SEQUENTIAL'
    )
    
    class Meta:
        model = SignatureRequest
        fields = [
            'id', 'document', 'document_title', 'title', 'message',
            'request_id', 'requested_by', 'requested_by_name', 'status',
            'sent_at', 'expires_at', 'completed_at', 'provider',
            'external_id', 'provider_data', 'signed_document',
            'signature_fields', 'signing_url', 'completion_status',
            'reminder_schedule', 'webhook_url', 'custom_message',
            'signing_order', 'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'request_id', 'requested_by', 'sent_at', 'completed_at',
            'external_id', 'provider_data', 'signed_document',
            'created_at', 'updated_at'
        ]
    
    def get_signing_url(self, obj):
        """Get URL for signing the document."""
        request = self.context.get('request')
        if request and obj.status in ['SENT', 'IN_PROGRESS']:
            return request.build_absolute_uri(f'/documents/sign/{obj.request_id}/')
        return None
    
    def get_completion_status(self, obj):
        """Get detailed completion status."""
        total_fields = obj.signature_fields.count()
        signed_fields = obj.signature_fields.filter(is_signed=True).count()
        
        return {
            'total_fields': total_fields,
            'signed_fields': signed_fields,
            'completion_percentage': (signed_fields / total_fields * 100) if total_fields > 0 else 0,
            'pending_signers': list(
                obj.signature_fields.filter(
                    is_signed=False
                ).values_list('signer_email', flat=True).distinct()
            )
        }
    
    def create(self, validated_data):
        """Create signature request with advanced workflow features."""
        signature_fields_data = validated_data.pop('signature_fields', [])
        validated_data['requested_by'] = self.context['request'].user
        
        signature_request = super().create(validated_data)
        
        # Create signature fields with enhanced positioning
        for field_data in signature_fields_data:
            SignatureField.objects.create(
                signature_request=signature_request,
                **field_data
            )
        
        # Set up reminder schedule if not provided
        if not signature_request.reminder_schedule:
            signature_request.reminder_schedule = {
                'initial_delay_hours': 24,
                'reminder_intervals_hours': [72, 168],  # 3 days, 1 week
                'final_reminder_days': 2
            }
            signature_request.save(update_fields=['reminder_schedule'])
        
        return signature_request


class BulkDocumentUploadSerializer(serializers.Serializer):
    """Serializer for bulk document upload operations."""
    
    files = serializers.ListField(
        child=serializers.FileField(allow_empty_file=False),
        min_length=1,
        max_length=50,  # Limit to 50 files per bulk upload
        write_only=True
    )
    category = serializers.PrimaryKeyRelatedField(
        queryset=DocumentCategory.objects.all(),
        required=True
    )
    folder = serializers.PrimaryKeyRelatedField(
        queryset=DocumentFolder.objects.all(),
        required=False,
        allow_null=True
    )
    tags = serializers.ListField(
        child=serializers.CharField(max_length=50),
        required=False,
        default=list
    )
    is_confidential = serializers.BooleanField(default=False)
    auto_ocr = serializers.BooleanField(default=True)
    auto_virus_scan = serializers.BooleanField(default=True)
    
    # Processing options
    processing_options = serializers.JSONField(
        required=False,
        default=dict,
        help_text="Additional processing options like auto-categorization, extraction settings"
    )
    
    # Notification settings
    notify_on_completion = serializers.BooleanField(default=True)
    notification_email = serializers.EmailField(required=False, allow_blank=True)
    
    def validate_files(self, files):
        """Validate uploaded files."""
        storage_service = FileStorageService()
        total_size = 0
        max_total_size = 500 * 1024 * 1024  # 500MB total limit
        
        for file in files:
            try:
                storage_service.validate_file(file)
                total_size += file.size
            except ValidationError as e:
                raise serializers.ValidationError(f"File '{file.name}': {str(e)}")
        
        if total_size > max_total_size:
            raise serializers.ValidationError(
                f"Total upload size ({total_size} bytes) exceeds limit ({max_total_size} bytes)"
            )
        
        return files
    
    def validate_category(self, value):
        """Validate category belongs to current tenant."""
        user = self.context['request'].user
        if value.tenant != user.tenant:
            raise serializers.ValidationError("Category not found")
        return value
    
    def validate_folder(self, value):
        """Validate folder belongs to current tenant."""
        if value:
            user = self.context['request'].user
            if value.tenant != user.tenant:
                raise serializers.ValidationError("Folder not found")
        return value
    
    def create(self, validated_data):
        """Process bulk document upload."""
        files = validated_data['files']
        user = self.context['request'].user
        
        upload_results = {
            'successful_uploads': [],
            'failed_uploads': [],
            'total_files': len(files),
            'processing_job_id': str(uuid.uuid4())
        }
        
        # Process each file
        for file in files:
            try:
                # Extract title from filename
                title = os.path.splitext(file.name)[0]
                
                # Create document
                document_data = {
                    'title': title,
                    'category': validated_data['category'],
                    'folder': validated_data.get('folder'),
                    'file': file,
                    'tags': validated_data.get('tags', []),
                    'is_confidential': validated_data.get('is_confidential', False),
                    'uploaded_by': user
                }
                
                document = Document.objects.create(**document_data)
                
                # Start background processing if requested
                operations = []
                if validated_data.get('auto_virus_scan', True):
                    operations.append('VIRUS_SCAN')
                if validated_data.get('auto_ocr', True):
                    operations.append('OCR')
                operations.extend(['INDEX', 'THUMBNAIL'])
                
                if operations:
                    processing_service = DocumentProcessingService()
                    processing_service.start_processing(document, operations)
                
                upload_results['successful_uploads'].append({
                    'filename': file.name,
                    'document_id': str(document.id),
                    'title': document.title
                })
                
            except Exception as e:
                upload_results['failed_uploads'].append({
                    'filename': file.name,
                    'error': str(e)
                })
        
        return upload_results