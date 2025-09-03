"""
User models for multi-tenant LeaseMax application.
"""
from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models
from django.utils import timezone
import uuid


class UserManager(BaseUserManager):
    """
    Custom user manager for multi-tenant users.
    """
    
    def create_user(self, email, password=None, tenant=None, **extra_fields):
        """Create and return a regular user."""
        if not email:
            raise ValueError('Users must have an email address')
        
        email = self.normalize_email(email)
        user = self.model(email=email, tenant=tenant, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user
    
    def create_superuser(self, email, password=None, **extra_fields):
        """Create and return a superuser."""
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        extra_fields.setdefault('is_system_admin', True)
        
        if extra_fields.get('is_staff') is not True:
            raise ValueError('Superuser must have is_staff=True.')
        if extra_fields.get('is_superuser') is not True:
            raise ValueError('Superuser must have is_superuser=True.')
        
        # Superusers don't belong to a specific tenant
        return self.create_user(email, password, tenant=None, **extra_fields)


class User(AbstractUser):
    """
    Custom user model for multi-tenant application.
    """
    # Remove username field and use email as unique identifier
    username = None
    email = models.EmailField(unique=True)
    
    # User ID
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    
    # Tenant relationship (nullable for superusers)
    tenant = models.ForeignKey(
        'tenants.Tenant',
        on_delete=models.CASCADE,
        related_name='users',
        null=True,
        blank=True
    )
    
    # Profile Information
    phone = models.CharField(max_length=20, blank=True)
    mobile = models.CharField(max_length=20, blank=True)
    job_title = models.CharField(max_length=100, blank=True)
    department = models.CharField(max_length=100, blank=True)
    
    # Avatar
    avatar_url = models.URLField(blank=True)
    
    # Role within tenant
    role = models.CharField(
        max_length=20,
        choices=[
            ('OWNER', 'Owner'),
            ('ADMIN', 'Administrator'),
            ('MANAGER', 'Manager'),
            ('AGENT', 'Agent'),
            ('VIEWER', 'Viewer'),
        ],
        default='AGENT'
    )
    
    # Permissions
    is_tenant_admin = models.BooleanField(default=False)
    is_system_admin = models.BooleanField(default=False)  # For LeaseMax administrators
    
    # Status
    is_active = models.BooleanField(default=True)
    is_verified = models.BooleanField(default=False)
    last_login_ip = models.GenericIPAddressField(null=True, blank=True)
    last_activity = models.DateTimeField(null=True, blank=True)
    
    # Timestamps
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    verified_at = models.DateTimeField(null=True, blank=True)
    
    # Settings (JSON field for user preferences)
    preferences = models.JSONField(default=dict, blank=True)
    
    # Manager
    objects = UserManager()
    
    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = []
    
    class Meta:
        db_table = 'users'
        ordering = ['first_name', 'last_name']
        indexes = [
            models.Index(fields=['email']),
            models.Index(fields=['tenant', 'email']),
            models.Index(fields=['tenant', 'role']),
        ]
        unique_together = [['tenant', 'email']]
    
    def __str__(self):
        return f"{self.get_full_name()} ({self.email})"
    
    def get_full_name(self):
        """Return the full name of the user."""
        full_name = f"{self.first_name} {self.last_name}".strip()
        return full_name or self.email
    
    def get_short_name(self):
        """Return the short name of the user."""
        return self.first_name or self.email.split('@')[0]
    
    @property
    def is_tenant_owner(self):
        """Check if user is the owner of their tenant."""
        return self.role == 'OWNER'
    
    def has_tenant_permission(self, permission):
        """Check if user has a specific permission within their tenant."""
        if self.is_system_admin:
            return True
        if self.is_tenant_admin or self.is_tenant_owner:
            return True
        
        # Role-based permissions
        role_permissions = {
            'VIEWER': ['view'],
            'AGENT': ['view', 'create', 'edit_own'],
            'MANAGER': ['view', 'create', 'edit', 'delete_own'],
            'ADMIN': ['view', 'create', 'edit', 'delete', 'manage_users'],
            'OWNER': ['view', 'create', 'edit', 'delete', 'manage_users', 'manage_tenant'],
        }
        
        return permission in role_permissions.get(self.role, [])


class UserSession(models.Model):
    """
    Model to track user sessions for security and analytics.
    """
    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='sessions'
    )
    session_key = models.CharField(max_length=255, unique=True)
    ip_address = models.GenericIPAddressField()
    user_agent = models.TextField()
    device_type = models.CharField(
        max_length=20,
        choices=[
            ('DESKTOP', 'Desktop'),
            ('MOBILE', 'Mobile'),
            ('TABLET', 'Tablet'),
            ('UNKNOWN', 'Unknown'),
        ],
        default='UNKNOWN'
    )
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    last_activity = models.DateTimeField(auto_now=True)
    expired_at = models.DateTimeField(null=True, blank=True)
    
    class Meta:
        db_table = 'user_sessions'
        ordering = ['-last_activity']
        indexes = [
            models.Index(fields=['session_key']),
            models.Index(fields=['user', 'is_active']),
        ]
    
    def __str__(self):
        return f"Session for {self.user.email} from {self.ip_address}"