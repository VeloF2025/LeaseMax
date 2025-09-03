"""
Django admin configuration for Document Management System.
Comprehensive admin interfaces with proper tenant isolation and security.
"""
from django.contrib import admin
from django.db.models import Count, Sum
from django.http import HttpResponse
from django.shortcuts import render
from django.urls import path, reverse
from django.utils.html import format_html
from django.utils import timezone
from django.contrib.admin import SimpleListFilter

from .models import (
    DocumentCategory, DocumentFolder, Document, DocumentVersion,
    DocumentTemplate, DocumentShare, DocumentPermission,
    SignatureRequest, SignatureField, DocumentAuditLog,
    DocumentProcess, DocumentWorkflow, DocumentWorkflowStep,
    DocumentWorkflowProcess
)


class TenantFilter(SimpleListFilter):
    """Filter by tenant for superuser access."""
    title = 'Tenant'
    parameter_name = 'tenant'
    
    def lookups(self, request, model_admin):
        if request.user.is_superuser:
            from apps.tenants.models import Tenant
            return [(t.id, t.name) for t in Tenant.objects.all()[:50]]
        return []
    
    def queryset(self, request, queryset):
        if self.value() and request.user.is_superuser:
            return queryset.filter(tenant_id=self.value())
        return queryset


class TenantAdminMixin:
    """Mixin for tenant-aware admin classes."""
    
    def get_queryset(self, request):
        """Filter queryset based on user's tenant."""
        queryset = super().get_queryset(request)
        
        if request.user.is_superuser:
            return queryset
        elif hasattr(request.user, 'tenant') and request.user.tenant:
            return queryset.filter(tenant=request.user.tenant)
        else:
            return queryset.none()
    
    def save_model(self, request, obj, form, change):
        """Auto-assign tenant on save."""
        if not change and hasattr(obj, 'tenant') and not obj.tenant:
            if hasattr(request.user, 'tenant'):
                obj.tenant = request.user.tenant
        super().save_model(request, obj, form, change)


@admin.register(DocumentCategory)
class DocumentCategoryAdmin(TenantAdminMixin, admin.ModelAdmin):
    """Admin interface for DocumentCategory."""
    
    list_display = [
        'name', 'parent', 'is_active', 'is_system', 'document_count',
        'requires_approval', 'created_at'
    ]
    list_filter = [
        TenantFilter, 'is_active', 'is_system', 'requires_approval', 'parent'
    ]
    search_fields = ['name', 'description']
    readonly_fields = ['created_at', 'updated_at']
    raw_id_fields = ['parent']
    
    fieldsets = (
        ('Basic Information', {
            'fields': ('name', 'description', 'parent', 'color', 'icon')
        }),
        ('Settings', {
            'fields': ('is_active', 'is_system', 'requires_approval')
        }),
        ('Automation', {
            'fields': ('auto_expires_days', 'retention_days'),
            'classes': ('collapse',)
        }),
        ('Timestamps', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        })
    )
    
    def document_count(self, obj):
        """Get count of documents in this category."""
        count = obj.documents.count()
        if count > 0:
            url = reverse('admin:documents_document_changelist')
            return format_html(
                '<a href="{}?category__id__exact={}">{} documents</a>',
                url, obj.id, count
            )
        return '0 documents'
    document_count.short_description = 'Documents'


@admin.register(DocumentFolder)
class DocumentFolderAdmin(TenantAdminMixin, admin.ModelAdmin):
    """Admin interface for DocumentFolder."""
    
    list_display = [
        'name', 'parent', 'is_private', 'document_count', 'created_at'
    ]
    list_filter = [TenantFilter, 'is_private', 'parent']
    search_fields = ['name', 'description']
    readonly_fields = ['created_at', 'updated_at', 'full_path']
    raw_id_fields = ['parent']
    
    fieldsets = (
        ('Basic Information', {
            'fields': ('name', 'description', 'parent', 'color')
        }),
        ('Settings', {
            'fields': ('is_private',)
        }),
        ('Computed Fields', {
            'fields': ('full_path',),
            'classes': ('collapse',)
        }),
        ('Timestamps', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        })
    )
    
    def full_path(self, obj):
        """Show full folder path."""
        return obj.get_full_path()
    full_path.short_description = 'Full Path'
    
    def document_count(self, obj):
        """Get count of documents in this folder."""
        count = obj.documents.count()
        if count > 0:
            url = reverse('admin:documents_document_changelist')
            return format_html(
                '<a href="{}?folder__id__exact={}">{} documents</a>',
                url, obj.id, count
            )
        return '0 documents'
    document_count.short_description = 'Documents'


class DocumentVersionInline(admin.TabularInline):
    """Inline admin for document versions."""
    model = DocumentVersion
    extra = 0
    readonly_fields = ['created_at', 'file_hash', 'file_size']
    fields = ['version_number', 'file', 'file_size', 'uploaded_by', 'change_summary', 'created_at']


class DocumentPermissionInline(admin.TabularInline):
    """Inline admin for document permissions."""
    model = DocumentPermission
    extra = 0
    readonly_fields = ['granted_at']
    fields = ['user', 'permission_type', 'granted_by', 'expires_at', 'is_active']


class DocumentShareInline(admin.TabularInline):
    """Inline admin for document shares."""
    model = DocumentShare
    extra = 0
    readonly_fields = ['share_token', 'created_at', 'access_count', 'download_count']
    fields = [
        'recipient_email', 'recipient_user', 'access_type', 'expires_at',
        'access_count', 'download_count', 'is_active'
    ]


@admin.register(Document)
class DocumentAdmin(TenantAdminMixin, admin.ModelAdmin):
    """Admin interface for Document."""
    
    list_display = [
        'title', 'category', 'folder', 'status', 'is_confidential',
        'uploaded_by', 'file_size_display', 'view_count', 'download_count',
        'created_at'
    ]
    list_filter = [
        TenantFilter, 'category', 'status', 'is_confidential', 'is_encrypted',
        'uploaded_by', 'created_at'
    ]
    search_fields = ['title', 'description', 'file_name', 'extracted_text']
    readonly_fields = [
        'file_hash', 'current_version', 'extracted_text', 'download_count',
        'view_count', 'last_accessed', 'created_at', 'updated_at'
    ]
    raw_id_fields = ['category', 'folder', 'uploaded_by', 'approved_by']
    date_hierarchy = 'created_at'
    
    fieldsets = (
        ('Basic Information', {
            'fields': ('title', 'description', 'category', 'folder', 'tags')
        }),
        ('File Information', {
            'fields': ('file', 'file_name', 'file_size', 'file_type', 'file_hash')
        }),
        ('Status & Workflow', {
            'fields': ('status', 'uploaded_by', 'approved_by', 'approved_at')
        }),
        ('Security & Access', {
            'fields': ('is_confidential', 'is_encrypted', 'encryption_key_id'),
            'classes': ('collapse',)
        }),
        ('Expiry & Retention', {
            'fields': ('expires_at', 'retention_until'),
            'classes': ('collapse',)
        }),
        ('Processing Results', {
            'fields': ('current_version', 'extracted_text'),
            'classes': ('collapse',)
        }),
        ('Statistics', {
            'fields': ('view_count', 'download_count', 'last_accessed'),
            'classes': ('collapse',)
        }),
        ('Timestamps', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        })
    )
    
    inlines = [DocumentVersionInline, DocumentPermissionInline, DocumentShareInline]
    
    actions = ['mark_as_approved', 'mark_as_archived', 'generate_download_links']
    
    def file_size_display(self, obj):
        """Format file size for display."""
        if obj.file_size:
            if obj.file_size < 1024:
                return f"{obj.file_size} B"
            elif obj.file_size < 1024 * 1024:
                return f"{obj.file_size / 1024:.1f} KB"
            else:
                return f"{obj.file_size / (1024 * 1024):.1f} MB"
        return "N/A"
    file_size_display.short_description = 'File Size'
    
    def mark_as_approved(self, request, queryset):
        """Mark selected documents as approved."""
        updated = queryset.update(
            status='APPROVED',
            approved_by=request.user,
            approved_at=timezone.now()
        )
        self.message_user(request, f"{updated} documents marked as approved.")
    mark_as_approved.short_description = "Mark selected documents as approved"
    
    def mark_as_archived(self, request, queryset):
        """Mark selected documents as archived."""
        updated = queryset.update(status='ARCHIVED')
        self.message_user(request, f"{updated} documents archived.")
    mark_as_archived.short_description = "Archive selected documents"


@admin.register(DocumentTemplate)
class DocumentTemplateAdmin(TenantAdminMixin, admin.ModelAdmin):
    """Admin interface for DocumentTemplate."""
    
    list_display = [
        'name', 'category', 'output_format', 'is_active', 'is_system',
        'usage_count', 'created_by', 'created_at'
    ]
    list_filter = [
        TenantFilter, 'category', 'output_format', 'is_active', 'is_system'
    ]
    search_fields = ['name', 'description']
    readonly_fields = ['usage_count', 'created_at', 'updated_at']
    raw_id_fields = ['category', 'created_by']
    
    fieldsets = (
        ('Basic Information', {
            'fields': ('name', 'description', 'category')
        }),
        ('Template Configuration', {
            'fields': ('template_file', 'template_data', 'output_format')
        }),
        ('Settings', {
            'fields': ('is_active', 'is_system', 'created_by')
        }),
        ('Usage Statistics', {
            'fields': ('usage_count',),
            'classes': ('collapse',)
        }),
        ('Timestamps', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        })
    )


@admin.register(DocumentShare)
class DocumentShareAdmin(TenantAdminMixin, admin.ModelAdmin):
    """Admin interface for DocumentShare."""
    
    list_display = [
        'document', 'recipient_display', 'access_type', 'is_active',
        'expires_at', 'access_count', 'download_count', 'created_at'
    ]
    list_filter = [
        TenantFilter, 'access_type', 'is_active', 'password_protected', 'expires_at'
    ]
    search_fields = ['document__title', 'recipient_email', 'recipient_user__email']
    readonly_fields = [
        'share_token', 'access_count', 'download_count', 'last_accessed',
        'created_at', 'updated_at'
    ]
    raw_id_fields = ['document', 'shared_by', 'recipient_user']
    date_hierarchy = 'created_at'
    
    fieldsets = (
        ('Share Information', {
            'fields': ('document', 'shared_by', 'share_token')
        }),
        ('Access Control', {
            'fields': (
                'access_type', 'recipient_email', 'recipient_user',
                'password_protected', 'expires_at', 'max_downloads'
            )
        }),
        ('Usage Statistics', {
            'fields': ('access_count', 'download_count', 'last_accessed'),
            'classes': ('collapse',)
        }),
        ('Status', {
            'fields': ('is_active',)
        }),
        ('Timestamps', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        })
    )
    
    def recipient_display(self, obj):
        """Display recipient information."""
        if obj.recipient_user:
            return f"{obj.recipient_user.get_full_name()} ({obj.recipient_user.email})"
        return obj.recipient_email
    recipient_display.short_description = 'Recipient'


@admin.register(SignatureRequest)
class SignatureRequestAdmin(TenantAdminMixin, admin.ModelAdmin):
    """Admin interface for SignatureRequest."""
    
    list_display = [
        'title', 'document', 'status', 'provider', 'requested_by',
        'sent_at', 'expires_at', 'completed_at'
    ]
    list_filter = [
        TenantFilter, 'status', 'provider', 'sent_at', 'expires_at'
    ]
    search_fields = ['title', 'document__title', 'message']
    readonly_fields = [
        'request_id', 'sent_at', 'completed_at', 'external_id',
        'created_at', 'updated_at'
    ]
    raw_id_fields = ['document', 'requested_by']
    date_hierarchy = 'created_at'
    
    fieldsets = (
        ('Request Information', {
            'fields': ('title', 'message', 'document', 'requested_by')
        }),
        ('Status & Timing', {
            'fields': ('status', 'sent_at', 'expires_at', 'completed_at')
        }),
        ('Provider Integration', {
            'fields': ('provider', 'external_id', 'provider_data'),
            'classes': ('collapse',)
        }),
        ('Results', {
            'fields': ('signed_document',),
            'classes': ('collapse',)
        }),
        ('System Fields', {
            'fields': ('request_id', 'created_at', 'updated_at'),
            'classes': ('collapse',)
        })
    )


@admin.register(DocumentWorkflow)
class DocumentWorkflowAdmin(TenantAdminMixin, admin.ModelAdmin):
    """Admin interface for DocumentWorkflow."""
    
    list_display = [
        'name', 'trigger_category', 'trigger_folder', 'is_active',
        'created_by', 'created_at'
    ]
    list_filter = [
        TenantFilter, 'is_active', 'trigger_category', 'created_by'
    ]
    search_fields = ['name', 'description']
    readonly_fields = ['created_at', 'updated_at']
    raw_id_fields = [
        'trigger_category', 'trigger_folder', 'created_by', 'auto_generate_template'
    ]
    
    fieldsets = (
        ('Basic Information', {
            'fields': ('name', 'description', 'is_active')
        }),
        ('Trigger Conditions', {
            'fields': ('trigger_category', 'trigger_folder', 'trigger_conditions')
        }),
        ('Automation', {
            'fields': ('auto_generate_template',),
            'classes': ('collapse',)
        }),
        ('Metadata', {
            'fields': ('created_by', 'created_at', 'updated_at'),
            'classes': ('collapse',)
        })
    )


@admin.register(DocumentAuditLog)
class DocumentAuditLogAdmin(TenantAdminMixin, admin.ModelAdmin):
    """Admin interface for DocumentAuditLog."""
    
    list_display = [
        'document', 'user', 'action', 'ip_address', 'created_at'
    ]
    list_filter = [
        TenantFilter, 'action', 'created_at'
    ]
    search_fields = ['document__title', 'user__email', 'details', 'ip_address']
    readonly_fields = ['created_at', 'updated_at']
    raw_id_fields = ['document', 'user']
    date_hierarchy = 'created_at'
    
    fieldsets = (
        ('Audit Information', {
            'fields': ('document', 'user', 'action', 'details')
        }),
        ('Session Information', {
            'fields': ('ip_address', 'user_agent', 'session_id'),
            'classes': ('collapse',)
        }),
        ('Additional Data', {
            'fields': ('metadata',),
            'classes': ('collapse',)
        }),
        ('Timestamp', {
            'fields': ('created_at',)
        })
    )
    
    def has_add_permission(self, request):
        """Disable adding audit logs manually."""
        return False
    
    def has_change_permission(self, request, obj=None):
        """Make audit logs read-only."""
        return False
    
    def has_delete_permission(self, request, obj=None):
        """Only superusers can delete audit logs."""
        return request.user.is_superuser


@admin.register(DocumentProcess)
class DocumentProcessAdmin(TenantAdminMixin, admin.ModelAdmin):
    """Admin interface for DocumentProcess."""
    
    list_display = [
        'document', 'process_type', 'status', 'progress_percentage',
        'started_at', 'completed_at'
    ]
    list_filter = [
        TenantFilter, 'process_type', 'status', 'started_at'
    ]
    search_fields = ['document__title', 'error_message']
    readonly_fields = [
        'started_at', 'completed_at', 'created_at', 'updated_at'
    ]
    raw_id_fields = ['document']
    date_hierarchy = 'created_at'
    
    fieldsets = (
        ('Process Information', {
            'fields': ('document', 'process_type', 'status', 'progress_percentage')
        }),
        ('Timing', {
            'fields': ('started_at', 'completed_at')
        }),
        ('Results', {
            'fields': ('result_data', 'error_message'),
            'classes': ('collapse',)
        }),
        ('Timestamps', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        })
    )


# Register remaining models with basic admin interfaces
@admin.register(DocumentVersion)
class DocumentVersionAdmin(TenantAdminMixin, admin.ModelAdmin):
    """Admin interface for DocumentVersion."""
    
    list_display = ['document', 'version_number', 'uploaded_by', 'created_at']
    list_filter = ['created_at']
    search_fields = ['document__title', 'change_summary']
    readonly_fields = ['file_hash', 'created_at', 'updated_at']
    raw_id_fields = ['document', 'uploaded_by']


@admin.register(DocumentPermission)
class DocumentPermissionAdmin(TenantAdminMixin, admin.ModelAdmin):
    """Admin interface for DocumentPermission."""
    
    list_display = [
        'document', 'user', 'permission_type', 'granted_by',
        'is_active', 'expires_at', 'granted_at'
    ]
    list_filter = [TenantFilter, 'permission_type', 'is_active', 'expires_at']
    search_fields = ['document__title', 'user__email']
    readonly_fields = ['granted_at', 'created_at', 'updated_at']
    raw_id_fields = ['document', 'user', 'granted_by']


@admin.register(SignatureField)
class SignatureFieldAdmin(admin.ModelAdmin):
    """Admin interface for SignatureField."""
    
    list_display = [
        'signature_request', 'field_type', 'signer_email',
        'page_number', 'is_required', 'is_signed'
    ]
    list_filter = ['field_type', 'is_required', 'is_signed']
    search_fields = ['signature_request__title', 'signer_email', 'signer_name']
    readonly_fields = ['is_signed', 'signed_at', 'created_at', 'updated_at']
    raw_id_fields = ['signature_request']


@admin.register(DocumentWorkflowStep)
class DocumentWorkflowStepAdmin(admin.ModelAdmin):
    """Admin interface for DocumentWorkflowStep."""
    
    list_display = [
        'workflow', 'name', 'step_order', 'step_type',
        'assignee_user', 'assignee_role'
    ]
    list_filter = ['step_type', 'assignee_role']
    search_fields = ['workflow__name', 'name', 'description']
    readonly_fields = ['created_at', 'updated_at']
    raw_id_fields = ['workflow', 'assignee_user']


@admin.register(DocumentWorkflowProcess)
class DocumentWorkflowProcessAdmin(TenantAdminMixin, admin.ModelAdmin):
    """Admin interface for DocumentWorkflowProcess."""
    
    list_display = [
        'document', 'workflow', 'status', 'current_step',
        'started_by', 'approved_by', 'created_at'
    ]
    list_filter = [TenantFilter, 'status', 'workflow']
    search_fields = ['document__title', 'workflow__name']
    readonly_fields = ['approved_at', 'created_at', 'updated_at']
    raw_id_fields = ['document', 'workflow', 'current_step', 'started_by', 'approved_by']


# Custom admin site configuration
admin.site.site_header = "LeaseMax Document Management"
admin.site.site_title = "Document Admin"
admin.site.index_title = "Document Management System"