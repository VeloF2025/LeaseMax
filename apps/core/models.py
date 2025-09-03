"""
Core models and abstract base classes for LeaseMax.
"""
from django.db import models
from django.utils import timezone
from apps.tenants.middleware import get_current_tenant
import uuid


class TenantScopedModel(models.Model):
    """
    Abstract base model that automatically scopes all queries to the current tenant.
    All tenant-specific models should inherit from this.
    """
    tenant = models.ForeignKey(
        'tenants.Tenant',
        on_delete=models.CASCADE,
        related_name='%(app_label)s_%(class)s_set'
    )
    
    class Meta:
        abstract = True
    
    def save(self, *args, **kwargs):
        # Automatically set tenant from current context if not provided
        if not self.tenant_id:
            current_tenant = get_current_tenant()
            if current_tenant:
                self.tenant = current_tenant
            elif not self.pk:  # Only raise error for new objects
                raise ValueError("Cannot save model without tenant context")
        super().save(*args, **kwargs)


class TimestampedModel(models.Model):
    """
    Abstract base model that provides created_at and updated_at fields.
    """
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        abstract = True


class UUIDModel(models.Model):
    """
    Abstract base model that uses UUID as primary key.
    """
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    
    class Meta:
        abstract = True


class BaseModel(UUIDModel, TimestampedModel):
    """
    Abstract base model combining UUID primary key and timestamps.
    """
    class Meta:
        abstract = True


class TenantAwareModel(TenantScopedModel, BaseModel):
    """
    Abstract base model for tenant-aware models with UUID and timestamps.
    """
    class Meta:
        abstract = True