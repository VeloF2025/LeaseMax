"""
Tenant models for multi-tenant architecture.
"""
from django.db import models
from django.contrib.auth.models import AbstractUser
from django.core.validators import RegexValidator
from django.utils import timezone
import uuid


class Tenant(models.Model):
    """
    Main tenant model representing a company/organization using LeaseMax.
    """
    # Unique identifier
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    tenant_id = models.CharField(max_length=50, unique=True, db_index=True)
    
    # Basic Information
    name = models.CharField(max_length=200)
    legal_name = models.CharField(max_length=200, blank=True)
    slug = models.SlugField(max_length=50, unique=True)
    
    # Contact Information
    email = models.EmailField()
    phone = models.CharField(
        max_length=20,
        validators=[RegexValidator(regex=r'^\+?1?\d{9,15}$')]
    )
    
    # Address
    address_line1 = models.CharField(max_length=255)
    address_line2 = models.CharField(max_length=255, blank=True)
    city = models.CharField(max_length=100)
    state_province = models.CharField(max_length=100)
    postal_code = models.CharField(max_length=20)
    country = models.CharField(max_length=2, default='ZA')  # ISO country code
    
    # Subscription & Limits
    subscription_tier = models.CharField(
        max_length=20,
        choices=[
            ('TRIAL', 'Trial'),
            ('BASIC', 'Basic'),
            ('PROFESSIONAL', 'Professional'),
            ('ENTERPRISE', 'Enterprise'),
        ],
        default='TRIAL'
    )
    max_users = models.IntegerField(default=5)
    max_properties = models.IntegerField(default=100)
    max_deals = models.IntegerField(default=500)
    
    # White-label Configuration
    is_white_label = models.BooleanField(default=False)
    primary_color = models.CharField(max_length=7, default='#007bff')
    secondary_color = models.CharField(max_length=7, default='#6c757d')
    logo_url = models.URLField(blank=True)
    favicon_url = models.URLField(blank=True)
    
    # Status & Timestamps
    is_active = models.BooleanField(default=True)
    is_verified = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    activated_at = models.DateTimeField(null=True, blank=True)
    deactivated_at = models.DateTimeField(null=True, blank=True)
    
    # Trial Information
    trial_ends_at = models.DateTimeField(null=True, blank=True)
    
    # Settings (JSON field for flexible settings)
    settings = models.JSONField(default=dict, blank=True)
    
    class Meta:
        db_table = 'tenants'
        ordering = ['name']
        indexes = [
            models.Index(fields=['tenant_id']),
            models.Index(fields=['slug']),
            models.Index(fields=['is_active']),
        ]
    
    def __str__(self):
        return f"{self.name} ({self.tenant_id})"
    
    def save(self, *args, **kwargs):
        if not self.tenant_id:
            # Generate a unique tenant ID
            self.tenant_id = f"TNT{str(uuid.uuid4())[:8].upper()}"
        
        # Set activation timestamp
        if self.is_active and not self.activated_at:
            self.activated_at = timezone.now()
        elif not self.is_active and self.activated_at:
            self.deactivated_at = timezone.now()
        
        super().save(*args, **kwargs)
    
    @property
    def is_trial_expired(self):
        """Check if trial period has expired."""
        if self.trial_ends_at:
            return timezone.now() > self.trial_ends_at
        return False
    
    @property
    def days_until_trial_ends(self):
        """Calculate days remaining in trial."""
        if self.trial_ends_at:
            delta = self.trial_ends_at - timezone.now()
            return max(0, delta.days)
        return 0


class TenantDomain(models.Model):
    """
    Model for managing custom domains for tenants.
    """
    tenant = models.ForeignKey(
        Tenant,
        on_delete=models.CASCADE,
        related_name='domains'
    )
    domain = models.CharField(max_length=253, unique=True, db_index=True)
    is_primary = models.BooleanField(default=False)
    is_verified = models.BooleanField(default=False)
    ssl_enabled = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    verified_at = models.DateTimeField(null=True, blank=True)
    
    class Meta:
        db_table = 'tenant_domains'
        ordering = ['-is_primary', 'domain']
        indexes = [
            models.Index(fields=['domain']),
        ]
    
    def __str__(self):
        return f"{self.domain} ({'Primary' if self.is_primary else 'Secondary'})"
    
    def save(self, *args, **kwargs):
        # Ensure only one primary domain per tenant
        if self.is_primary:
            TenantDomain.objects.filter(
                tenant=self.tenant,
                is_primary=True
            ).exclude(pk=self.pk).update(is_primary=False)
        
        super().save(*args, **kwargs)


class TenantInvitation(models.Model):
    """
    Model for managing tenant invitations.
    """
    tenant = models.ForeignKey(
        Tenant,
        on_delete=models.CASCADE,
        related_name='invitations'
    )
    email = models.EmailField()
    role = models.CharField(
        max_length=20,
        choices=[
            ('ADMIN', 'Administrator'),
            ('MANAGER', 'Manager'),
            ('AGENT', 'Agent'),
            ('VIEWER', 'Viewer'),
        ],
        default='AGENT'
    )
    token = models.UUIDField(default=uuid.uuid4, unique=True)
    invited_by = models.ForeignKey(
        'users.User',
        on_delete=models.SET_NULL,
        null=True,
        related_name='sent_invitations'
    )
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    accepted_at = models.DateTimeField(null=True, blank=True)
    
    class Meta:
        db_table = 'tenant_invitations'
        ordering = ['-created_at']
        unique_together = [['tenant', 'email']]
    
    def __str__(self):
        return f"Invitation to {self.email} for {self.tenant.name}"
    
    @property
    def is_expired(self):
        """Check if invitation has expired."""
        return timezone.now() > self.expires_at
    
    @property
    def is_accepted(self):
        """Check if invitation has been accepted."""
        return self.accepted_at is not None