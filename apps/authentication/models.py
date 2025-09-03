"""
Authentication models for LeaseMax.
"""
from django.db import models
from django.utils import timezone
from apps.core.models import BaseModel
import uuid


class RefreshToken(BaseModel):
    """
    Model to track refresh tokens for enhanced security.
    """
    user = models.ForeignKey(
        'users.User',
        on_delete=models.CASCADE,
        related_name='refresh_tokens'
    )
    token = models.CharField(max_length=255, unique=True)
    expires_at = models.DateTimeField()
    is_blacklisted = models.BooleanField(default=False)
    device_info = models.JSONField(default=dict, blank=True)
    
    class Meta:
        db_table = 'auth_refresh_tokens'
        indexes = [
            models.Index(fields=['token']),
            models.Index(fields=['user', 'is_blacklisted']),
        ]
    
    def __str__(self):
        return f"Token for {self.user.email}"
    
    @property
    def is_expired(self):
        return timezone.now() > self.expires_at


class PasswordResetToken(BaseModel):
    """
    Model for password reset tokens.
    """
    user = models.ForeignKey(
        'users.User',
        on_delete=models.CASCADE,
        related_name='password_reset_tokens'
    )
    token = models.UUIDField(default=uuid.uuid4, unique=True)
    expires_at = models.DateTimeField()
    used_at = models.DateTimeField(null=True, blank=True)
    
    class Meta:
        db_table = 'auth_password_reset_tokens'
        indexes = [
            models.Index(fields=['token']),
            models.Index(fields=['user', 'used_at']),
        ]
    
    def __str__(self):
        return f"Reset token for {self.user.email}"
    
    @property
    def is_expired(self):
        return timezone.now() > self.expires_at
    
    @property
    def is_used(self):
        return self.used_at is not None
