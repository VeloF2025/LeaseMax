"""
Comprehensive Document Management System models for LeaseMax.
Implemented following TDD principles with full tenant isolation.
"""
import hashlib
import uuid
from datetime import datetime, timedelta
from decimal import Decimal

from django.db import models
from django.contrib.auth import get_user_model
from django.core.validators import FileExtensionValidator, MinValueValidator
from django.core.exceptions import ValidationError
from django.utils import timezone
from django.utils.text import slugify
from django.db.models.signals import post_save
from django.dispatch import receiver
from django.urls import reverse

from apps.core.models import TenantAwareModel, BaseModel

User = get_user_model()


class DocumentCategory(TenantAwareModel):
    """
    Categories for organizing documents (lease, application, notice, invoice, etc.).
    """
    name = models.CharField(max_length=100)
    description = models.TextField(blank=True)
    color = models.CharField(max_length=7, default='#007bff')  # Hex color code
    icon = models.CharField(max_length=50, blank=True)  # Font Awesome icon class
    is_system = models.BooleanField(default=False)  # System-defined categories
    is_active = models.BooleanField(default=True)
    parent = models.ForeignKey(
        'self',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='subcategories'
    )
    
    # Settings
    requires_approval = models.BooleanField(default=False)
    auto_expires_days = models.IntegerField(null=True, blank=True)
    retention_days = models.IntegerField(null=True, blank=True)
    
    class Meta:
        verbose_name_plural = "Document Categories"
        unique_together = [['tenant', 'name']]
        indexes = [
            models.Index(fields=['tenant', 'name']),
            models.Index(fields=['tenant', 'is_active']),
        ]
    
    def __str__(self):
        return f"{self.name} ({self.tenant.name})"
    
    def get_full_name(self):
        """Get full category name including parent."""
        if self.parent:
            return f"{self.parent.get_full_name()} > {self.name}"
        return self.name


class DocumentFolder(TenantAwareModel):
    """
    Hierarchical folder structure for organizing documents.
    """
    name = models.CharField(max_length=100)
    description = models.TextField(blank=True)
    parent = models.ForeignKey(
        'self',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='children'
    )
    color = models.CharField(max_length=7, default='#17a2b8')
    is_private = models.BooleanField(default=False)
    
    class Meta:
        unique_together = [['tenant', 'parent', 'name']]
        indexes = [
            models.Index(fields=['tenant', 'parent']),
            models.Index(fields=['tenant', 'name']),
        ]
    
    def __str__(self):
        return f"{self.get_full_path()} ({self.tenant.name})"
    
    def get_full_path(self):
        """Get full folder path."""
        if self.parent:
            return f"{self.parent.get_full_path()}/{self.name}"
        return self.name
    
    def get_ancestors(self):
        """Get all ancestor folders."""
        ancestors = []
        current = self.parent
        while current:
            ancestors.insert(0, current)
            current = current.parent
        return ancestors


class Document(TenantAwareModel):
    """
    Core document model with metadata and file management.
    """
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    category = models.ForeignKey(
        DocumentCategory,
        on_delete=models.PROTECT,
        related_name='documents'
    )
    folder = models.ForeignKey(
        DocumentFolder,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='documents'
    )
    
    # File information
    file = models.FileField(
        upload_to='documents/%Y/%m/',
        validators=[
            FileExtensionValidator(
                allowed_extensions=['pdf', 'doc', 'docx', 'txt', 'jpg', 'jpeg', 'png', 'gif']
            )
        ]
    )
    file_name = models.CharField(max_length=255)
    file_size = models.PositiveIntegerField()
    file_type = models.CharField(max_length=100)
    file_hash = models.CharField(max_length=64, unique=True)  # SHA-256 hash
    
    # Version control
    current_version = models.PositiveIntegerField(default=1)
    
    # Metadata
    tags = models.JSONField(default=list, blank=True)
    metadata = models.JSONField(default=dict, blank=True)
    extracted_text = models.TextField(blank=True)  # OCR extracted text
    
    # Status and workflow
    status = models.CharField(
        max_length=20,
        choices=[
            ('DRAFT', 'Draft'),
            ('PENDING', 'Pending Review'),
            ('APPROVED', 'Approved'),
            ('REJECTED', 'Rejected'),
            ('ARCHIVED', 'Archived'),
        ],
        default='DRAFT'
    )
    
    # Access control
    is_confidential = models.BooleanField(default=False)
    is_encrypted = models.BooleanField(default=False)
    encryption_key_id = models.CharField(max_length=100, blank=True)
    
    # User tracking
    uploaded_by = models.ForeignKey(
        User,
        on_delete=models.PROTECT,
        related_name='uploaded_documents'
    )
    approved_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='approved_documents'
    )
    approved_at = models.DateTimeField(null=True, blank=True)
    
    # Expiry and retention
    expires_at = models.DateTimeField(null=True, blank=True)
    retention_until = models.DateTimeField(null=True, blank=True)
    
    # Statistics
    download_count = models.PositiveIntegerField(default=0)
    view_count = models.PositiveIntegerField(default=0)
    last_accessed = models.DateTimeField(null=True, blank=True)
    
    # Search and indexing
    search_vector = models.TextField(blank=True)  # For full-text search
    
    class Meta:
        indexes = [
            models.Index(fields=['tenant', 'category']),
            models.Index(fields=['tenant', 'folder']),
            models.Index(fields=['tenant', 'status']),
            models.Index(fields=['tenant', 'uploaded_by']),
            models.Index(fields=['tenant', 'is_confidential']),
            models.Index(fields=['file_hash']),
            models.Index(fields=['expires_at']),
        ]
    
    def __str__(self):
        return f"{self.title} (v{self.current_version})"
    
    def save(self, *args, **kwargs):
        if not self.file_name and self.file:
            self.file_name = self.file.name
        
        if not self.file_hash and self.file:
            # Generate SHA-256 hash of file content
            hasher = hashlib.sha256()
            for chunk in self.file.chunks():
                hasher.update(chunk)
            self.file_hash = hasher.hexdigest()
        
        # Auto-set expiry based on category settings
        if not self.expires_at and self.category.auto_expires_days:
            self.expires_at = timezone.now() + timedelta(days=self.category.auto_expires_days)
        
        # Auto-set retention based on category settings
        if not self.retention_until and self.category.retention_days:
            self.retention_until = timezone.now() + timedelta(days=self.category.retention_days)
        
        super().save(*args, **kwargs)
    
    @property
    def is_expired(self):
        """Check if document has expired."""
        if self.expires_at:
            return timezone.now() > self.expires_at
        return False
    
    def is_expiring_soon(self, days=30):
        """Check if document is expiring within specified days."""
        if self.expires_at:
            warning_date = timezone.now() + timedelta(days=days)
            return self.expires_at <= warning_date
        return False
    
    def get_absolute_url(self):
        """Get URL for document view."""
        return reverse('documents:detail', kwargs={'pk': self.pk})
    
    def user_has_access(self, user, permission_type='VIEW'):
        """Check if user has specified access to document."""
        # Owner always has access
        if self.uploaded_by == user:
            return True
        
        # System admins always have access
        if user.is_system_admin:
            return True
        
        # Check explicit permissions
        return DocumentPermission.objects.filter(
            document=self,
            user=user,
            permission_type=permission_type,
            is_active=True
        ).exists()
    
    def create_version(self, file, uploaded_by, change_summary=''):
        """Create a new version of this document."""
        self.current_version += 1
        self.save()
        
        return DocumentVersion.objects.create(
            document=self,
            version_number=self.current_version,
            file=file,
            file_size=file.size,
            uploaded_by=uploaded_by,
            change_summary=change_summary
        )


class DocumentVersion(BaseModel):
    """
    Version history for documents.
    """
    document = models.ForeignKey(
        Document,
        on_delete=models.CASCADE,
        related_name='versions'
    )
    version_number = models.PositiveIntegerField()
    file = models.FileField(upload_to='document_versions/%Y/%m/')
    file_size = models.PositiveIntegerField()
    file_hash = models.CharField(max_length=64)
    
    uploaded_by = models.ForeignKey(
        User,
        on_delete=models.PROTECT,
        related_name='document_versions'
    )
    change_summary = models.TextField(blank=True)
    
    class Meta:
        unique_together = [['document', 'version_number']]
        indexes = [
            models.Index(fields=['document', 'version_number']),
        ]
    
    def __str__(self):
        return f"{self.document.title} v{self.version_number}"
    
    def save(self, *args, **kwargs):
        if not self.file_hash and self.file:
            hasher = hashlib.sha256()
            for chunk in self.file.chunks():
                hasher.update(chunk)
            self.file_hash = hasher.hexdigest()
        
        super().save(*args, **kwargs)


class DocumentTemplate(TenantAwareModel):
    """
    Reusable document templates for automated generation.
    """
    name = models.CharField(max_length=100)
    description = models.TextField(blank=True)
    category = models.ForeignKey(
        DocumentCategory,
        on_delete=models.PROTECT,
        related_name='templates'
    )
    
    # Template file
    template_file = models.FileField(
        upload_to='templates/',
        validators=[FileExtensionValidator(allowed_extensions=['pdf', 'docx', 'html'])]
    )
    
    # Template configuration
    template_data = models.JSONField(default=dict)  # Template variables and settings
    output_format = models.CharField(
        max_length=10,
        choices=[('PDF', 'PDF'), ('DOCX', 'DOCX'), ('HTML', 'HTML')],
        default='PDF'
    )
    
    created_by = models.ForeignKey(
        User,
        on_delete=models.PROTECT,
        related_name='created_templates'
    )
    
    is_active = models.BooleanField(default=True)
    is_system = models.BooleanField(default=False)
    
    # Usage statistics
    usage_count = models.PositiveIntegerField(default=0)
    
    class Meta:
        unique_together = [['tenant', 'name']]
        indexes = [
            models.Index(fields=['tenant', 'category']),
            models.Index(fields=['tenant', 'is_active']),
        ]
    
    def __str__(self):
        return f"{self.name} ({self.category.name})"
    
    def generate_document(self, data, title, uploaded_by):
        """Generate a document from this template."""
        # This will be implemented in services
        from apps.documents.services import PDFService
        
        pdf_service = PDFService()
        generated_content = pdf_service.generate_from_template(
            template=self,
            data=data
        )
        
        # Create document from generated content
        # Implementation details in services
        pass


class DocumentShare(TenantAwareModel):
    """
    Controlled sharing of documents with time limits and access control.
    """
    document = models.ForeignKey(
        Document,
        on_delete=models.CASCADE,
        related_name='shares'
    )
    shared_by = models.ForeignKey(
        User,
        on_delete=models.PROTECT,
        related_name='document_shares'
    )
    
    # Access control
    access_type = models.CharField(
        max_length=20,
        choices=[
            ('VIEW', 'View Only'),
            ('DOWNLOAD', 'View and Download'),
            ('COMMENT', 'View, Download and Comment'),
        ],
        default='VIEW'
    )
    
    # Recipient information
    recipient_email = models.EmailField(blank=True)
    recipient_user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='received_shares'
    )
    
    # Access settings
    share_token = models.UUIDField(default=uuid.uuid4, unique=True)
    password_protected = models.BooleanField(default=False)
    password_hash = models.CharField(max_length=128, blank=True)
    
    # Time limits
    expires_at = models.DateTimeField(null=True, blank=True)
    max_downloads = models.PositiveIntegerField(null=True, blank=True)
    
    # Usage tracking
    access_count = models.PositiveIntegerField(default=0)
    download_count = models.PositiveIntegerField(default=0)
    last_accessed = models.DateTimeField(null=True, blank=True)
    
    is_active = models.BooleanField(default=True)
    
    class Meta:
        indexes = [
            models.Index(fields=['document']),
            models.Index(fields=['share_token']),
            models.Index(fields=['recipient_email']),
            models.Index(fields=['expires_at']),
        ]
    
    def __str__(self):
        recipient = self.recipient_email or self.recipient_user.email
        return f"{self.document.title} shared with {recipient}"
    
    @property
    def is_expired(self):
        """Check if share has expired."""
        if self.expires_at:
            return timezone.now() > self.expires_at
        return False
    
    @property
    def download_limit_reached(self):
        """Check if download limit has been reached."""
        if self.max_downloads:
            return self.download_count >= self.max_downloads
        return False
    
    def can_access(self):
        """Check if share can still be accessed."""
        return (
            self.is_active and
            not self.is_expired and
            not self.download_limit_reached
        )
    
    def record_access(self):
        """Record an access to this share."""
        self.access_count += 1
        self.last_accessed = timezone.now()
        self.save(update_fields=['access_count', 'last_accessed'])
    
    def record_download(self):
        """Record a download from this share."""
        self.download_count += 1
        self.last_accessed = timezone.now()
        self.save(update_fields=['download_count', 'last_accessed'])


class DocumentPermission(TenantAwareModel):
    """
    Role-based document access control.
    """
    document = models.ForeignKey(
        Document,
        on_delete=models.CASCADE,
        related_name='permissions'
    )
    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='document_permissions'
    )
    
    permission_type = models.CharField(
        max_length=20,
        choices=[
            ('VIEW', 'View'),
            ('DOWNLOAD', 'Download'),
            ('EDIT', 'Edit'),
            ('DELETE', 'Delete'),
            ('SHARE', 'Share'),
            ('APPROVE', 'Approve'),
        ]
    )
    
    granted_by = models.ForeignKey(
        User,
        on_delete=models.PROTECT,
        related_name='granted_permissions'
    )
    granted_at = models.DateTimeField(auto_now_add=True)
    
    expires_at = models.DateTimeField(null=True, blank=True)
    is_active = models.BooleanField(default=True)
    
    class Meta:
        unique_together = [['document', 'user', 'permission_type']]
        indexes = [
            models.Index(fields=['document', 'user']),
            models.Index(fields=['user', 'permission_type']),
        ]
    
    def __str__(self):
        return f"{self.user.email} - {self.permission_type} - {self.document.title}"
    
    @property
    def is_expired(self):
        """Check if permission has expired."""
        if self.expires_at:
            return timezone.now() > self.expires_at
        return False


class SignatureRequest(TenantAwareModel):
    """
    E-signature requests for documents.
    """
    document = models.ForeignKey(
        Document,
        on_delete=models.PROTECT,
        related_name='signature_requests'
    )
    
    # Request details
    title = models.CharField(max_length=255)
    message = models.TextField(blank=True)
    request_id = models.UUIDField(default=uuid.uuid4, unique=True)
    
    requested_by = models.ForeignKey(
        User,
        on_delete=models.PROTECT,
        related_name='signature_requests'
    )
    
    # Status tracking
    status = models.CharField(
        max_length=20,
        choices=[
            ('DRAFT', 'Draft'),
            ('SENT', 'Sent'),
            ('IN_PROGRESS', 'In Progress'),
            ('COMPLETED', 'Completed'),
            ('CANCELLED', 'Cancelled'),
            ('EXPIRED', 'Expired'),
        ],
        default='DRAFT'
    )
    
    # Timing
    sent_at = models.DateTimeField(null=True, blank=True)
    expires_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    
    # Integration settings
    provider = models.CharField(
        max_length=50,
        choices=[
            ('DOCUSIGN', 'DocuSign'),
            ('ADOBE_SIGN', 'Adobe Sign'),
            ('HELLOSIGN', 'HelloSign'),
            ('INTERNAL', 'Internal'),
        ],
        default='INTERNAL'
    )
    external_id = models.CharField(max_length=255, blank=True)  # Provider's ID
    provider_data = models.JSONField(default=dict, blank=True)
    
    # Signed document
    signed_document = models.FileField(
        upload_to='signed_documents/',
        null=True,
        blank=True
    )
    
    class Meta:
        indexes = [
            models.Index(fields=['tenant', 'status']),
            models.Index(fields=['request_id']),
            models.Index(fields=['expires_at']),
        ]
    
    def __str__(self):
        return f"{self.title} - {self.status}"
    
    def send_for_signature(self):
        """Send document for signature."""
        self.status = 'SENT'
        self.sent_at = timezone.now()
        
        # Set expiry if not set (default 30 days)
        if not self.expires_at:
            self.expires_at = timezone.now() + timedelta(days=30)
        
        self.save()
        
        # Integration with signature providers will be handled in services
    
    def complete_signature(self, signer_email, signature_data):
        """Mark signature as completed."""
        self.status = 'COMPLETED'
        self.completed_at = timezone.now()
        self.save()
        
        # Create audit log entry
        DocumentAuditLog.objects.create(
            tenant=self.tenant,
            document=self.document,
            action='SIGNED',
            details=f'Document signed by {signer_email}',
            ip_address='',  # Will be set from request context
            user_agent=''
        )


class SignatureField(BaseModel):
    """
    Positioning and configuration for signature fields.
    """
    signature_request = models.ForeignKey(
        SignatureRequest,
        on_delete=models.CASCADE,
        related_name='signature_fields'
    )
    
    field_type = models.CharField(
        max_length=20,
        choices=[
            ('SIGNATURE', 'Signature'),
            ('INITIAL', 'Initial'),
            ('DATE', 'Date'),
            ('TEXT', 'Text'),
            ('CHECKBOX', 'Checkbox'),
        ]
    )
    
    # Signer information
    signer_email = models.EmailField()
    signer_name = models.CharField(max_length=255, blank=True)
    signer_order = models.PositiveIntegerField(default=1)
    
    # Field positioning
    page_number = models.PositiveIntegerField()
    x_position = models.FloatField()  # X coordinate
    y_position = models.FloatField()  # Y coordinate
    width = models.FloatField()
    height = models.FloatField()
    
    # Field properties
    is_required = models.BooleanField(default=True)
    field_label = models.CharField(max_length=100, blank=True)
    default_value = models.CharField(max_length=255, blank=True)
    
    # Signing status
    is_signed = models.BooleanField(default=False)
    signed_at = models.DateTimeField(null=True, blank=True)
    signed_value = models.TextField(blank=True)  # Signature data or field value
    
    class Meta:
        indexes = [
            models.Index(fields=['signature_request', 'signer_email']),
            models.Index(fields=['signature_request', 'page_number']),
        ]
    
    def __str__(self):
        return f"{self.field_type} for {self.signer_email} on page {self.page_number}"


class DocumentAuditLog(TenantAwareModel):
    """
    Audit trail for document access and modifications.
    """
    document = models.ForeignKey(
        Document,
        on_delete=models.CASCADE,
        related_name='audit_logs'
    )
    user = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='document_audit_logs'
    )
    
    action = models.CharField(
        max_length=50,
        choices=[
            ('VIEW', 'Viewed'),
            ('DOWNLOAD', 'Downloaded'),
            ('EDIT', 'Edited'),
            ('DELETE', 'Deleted'),
            ('SHARE', 'Shared'),
            ('APPROVE', 'Approved'),
            ('REJECT', 'Rejected'),
            ('SIGN', 'Signed'),
            ('COMMENT', 'Commented'),
            ('UPLOAD', 'Uploaded'),
            ('VERSION_CREATE', 'Version Created'),
        ]
    )
    
    details = models.TextField(blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.TextField(blank=True)
    session_id = models.CharField(max_length=255, blank=True)
    
    # Additional metadata
    metadata = models.JSONField(default=dict, blank=True)
    
    class Meta:
        indexes = [
            models.Index(fields=['tenant', 'document']),
            models.Index(fields=['tenant', 'user']),
            models.Index(fields=['tenant', 'action']),
            models.Index(fields=['created_at']),
        ]
    
    def __str__(self):
        user_str = self.user.email if self.user else 'Anonymous'
        return f"{user_str} - {self.action} - {self.document.title}"


class DocumentProcess(TenantAwareModel):
    """
    Document processing status and results.
    """
    document = models.ForeignKey(
        Document,
        on_delete=models.CASCADE,
        related_name='processes'
    )
    
    process_type = models.CharField(
        max_length=50,
        choices=[
            ('UPLOAD', 'File Upload'),
            ('OCR', 'Text Extraction'),
            ('THUMBNAIL', 'Thumbnail Generation'),
            ('INDEX', 'Search Indexing'),
            ('VIRUS_SCAN', 'Virus Scanning'),
            ('WATERMARK', 'Watermarking'),
            ('ENCRYPT', 'Encryption'),
        ]
    )
    
    status = models.CharField(
        max_length=20,
        choices=[
            ('PENDING', 'Pending'),
            ('PROCESSING', 'Processing'),
            ('COMPLETED', 'Completed'),
            ('FAILED', 'Failed'),
        ],
        default='PENDING'
    )
    
    started_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    
    # Results
    result_data = models.JSONField(default=dict, blank=True)
    error_message = models.TextField(blank=True)
    
    # Progress tracking
    progress_percentage = models.PositiveIntegerField(default=0)
    
    class Meta:
        indexes = [
            models.Index(fields=['document', 'process_type']),
            models.Index(fields=['status']),
        ]
    
    def __str__(self):
        return f"{self.document.title} - {self.process_type} - {self.status}"
    
    def mark_started(self):
        """Mark process as started."""
        self.status = 'PROCESSING'
        self.started_at = timezone.now()
        self.save()
    
    def mark_completed(self, result_data=None):
        """Mark process as completed."""
        self.status = 'COMPLETED'
        self.completed_at = timezone.now()
        self.progress_percentage = 100
        if result_data:
            self.result_data = result_data
        self.save()
    
    def mark_failed(self, error_message):
        """Mark process as failed."""
        self.status = 'FAILED'
        self.completed_at = timezone.now()
        self.error_message = error_message
        self.save()


class DocumentWorkflow(TenantAwareModel):
    """
    Automated document workflows and approval processes.
    """
    name = models.CharField(max_length=100)
    description = models.TextField(blank=True)
    
    # Trigger conditions
    trigger_category = models.ForeignKey(
        DocumentCategory,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='workflows'
    )
    trigger_folder = models.ForeignKey(
        DocumentFolder,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='workflows'
    )
    trigger_conditions = models.JSONField(default=dict, blank=True)
    
    created_by = models.ForeignKey(
        User,
        on_delete=models.PROTECT,
        related_name='created_workflows'
    )
    
    is_active = models.BooleanField(default=True)
    
    # Automation settings
    auto_generate_template = models.ForeignKey(
        DocumentTemplate,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='workflows'
    )
    
    class Meta:
        unique_together = [['tenant', 'name']]
        indexes = [
            models.Index(fields=['tenant', 'is_active']),
            models.Index(fields=['trigger_category']),
        ]
    
    def __str__(self):
        return f"{self.name} ({self.tenant.name})"
    
    def execute_auto_generation(self, data):
        """Execute automatic document generation."""
        if self.auto_generate_template:
            return self.auto_generate_template.generate_document(
                data=data,
                title=f"Auto-generated: {data.get('title', 'Document')}",
                uploaded_by=self.created_by
            )
        return None


class DocumentWorkflowStep(BaseModel):
    """
    Individual steps in document workflows.
    """
    workflow = models.ForeignKey(
        DocumentWorkflow,
        on_delete=models.CASCADE,
        related_name='steps'
    )
    
    name = models.CharField(max_length=100)
    description = models.TextField(blank=True)
    step_order = models.PositiveIntegerField()
    
    step_type = models.CharField(
        max_length=20,
        choices=[
            ('APPROVAL', 'Approval Required'),
            ('NOTIFICATION', 'Send Notification'),
            ('PROCESSING', 'Document Processing'),
            ('ASSIGNMENT', 'Assign to User'),
            ('CONDITION', 'Conditional Step'),
        ]
    )
    
    # Assignment
    assignee_user = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='workflow_assignments'
    )
    assignee_role = models.CharField(max_length=20, blank=True)
    
    # Step configuration
    step_config = models.JSONField(default=dict, blank=True)
    
    # Timing
    timeout_hours = models.PositiveIntegerField(null=True, blank=True)
    
    class Meta:
        unique_together = [['workflow', 'step_order']]
        indexes = [
            models.Index(fields=['workflow', 'step_order']),
        ]
    
    def __str__(self):
        return f"{self.workflow.name} - Step {self.step_order}: {self.name}"


class DocumentWorkflowProcess(TenantAwareModel):
    """
    Active workflow processes for documents.
    """
    document = models.ForeignKey(
        Document,
        on_delete=models.CASCADE,
        related_name='workflow_processes'
    )
    workflow = models.ForeignKey(
        DocumentWorkflow,
        on_delete=models.CASCADE,
        related_name='processes'
    )
    
    current_step = models.ForeignKey(
        DocumentWorkflowStep,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='current_processes'
    )
    
    status = models.CharField(
        max_length=20,
        choices=[
            ('PENDING', 'Pending'),
            ('IN_PROGRESS', 'In Progress'),
            ('COMPLETED', 'Completed'),
            ('FAILED', 'Failed'),
            ('CANCELLED', 'Cancelled'),
        ],
        default='PENDING'
    )
    
    started_by = models.ForeignKey(
        User,
        on_delete=models.PROTECT,
        related_name='started_workflow_processes'
    )
    
    # Approval tracking
    approved_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='approved_workflow_processes'
    )
    approved_at = models.DateTimeField(null=True, blank=True)
    rejection_reason = models.TextField(blank=True)
    
    # Process data
    process_data = models.JSONField(default=dict, blank=True)
    
    class Meta:
        indexes = [
            models.Index(fields=['document', 'workflow']),
            models.Index(fields=['status']),
            models.Index(fields=['current_step']),
        ]
    
    def __str__(self):
        return f"{self.document.title} - {self.workflow.name} - {self.status}"
    
    def approve(self, approved_by, comments=''):
        """Approve the workflow process."""
        self.approved_by = approved_by
        self.approved_at = timezone.now()
        self.status = 'COMPLETED'
        
        if comments:
            self.process_data['approval_comments'] = comments
        
        self.save()
        
        # Update document status
        self.document.status = 'APPROVED'
        self.document.approved_by = approved_by
        self.document.approved_at = timezone.now()
        self.document.save()
    
    def reject(self, rejected_by, reason):
        """Reject the workflow process."""
        self.status = 'FAILED'
        self.rejection_reason = reason
        self.process_data['rejected_by'] = rejected_by.email
        self.save()
        
        # Update document status
        self.document.status = 'REJECTED'
        self.document.save()


# Remove the alias that was causing admin conflicts
# DocumentProcess model is separate from DocumentWorkflowProcess


# Signal handlers for automatic workflow creation
@receiver(post_save, sender=Document)
def create_workflow_process(sender, instance, created, **kwargs):
    """
    Automatically create workflow processes when documents are uploaded.
    """
    if created and instance.category:
        # Find workflows that should be triggered by this category
        workflows = DocumentWorkflow.objects.filter(
            tenant=instance.tenant,
            trigger_category=instance.category,
            is_active=True
        )
        
        for workflow in workflows:
            # Create workflow process
            process = DocumentWorkflowProcess.objects.create(
                tenant=instance.tenant,
                document=instance,
                workflow=workflow,
                status='PENDING',
                started_by=instance.uploaded_by
            )
            
            # Set current step to first step
            first_step = workflow.steps.filter(step_order=1).first()
            if first_step:
                process.current_step = first_step
                process.save()
