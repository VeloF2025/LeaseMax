"""
CRM models for LeaseMax application.
"""
from django.db import models
from django.utils import timezone
from apps.core.models import TenantAwareModel, TenantScopedModel
import uuid


class Lead(TenantAwareModel):
    """
    Lead model for capturing and managing potential customers.
    """
    # Lead identifier
    lead_id = models.CharField(max_length=50, unique=True, db_index=True)
    
    # Basic Information
    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100)
    email = models.EmailField()
    phone = models.CharField(max_length=20, blank=True)
    
    # Lead Details
    SOURCE_CHOICES = [
        ('WEBSITE', 'Website'),
        ('PHONE', 'Phone Call'),
        ('EMAIL', 'Email'),
        ('REFERRAL', 'Referral'),
        ('SOCIAL_MEDIA', 'Social Media'),
        ('WALK_IN', 'Walk-in'),
        ('OTHER', 'Other'),
    ]
    
    source = models.CharField(
        max_length=50,
        choices=SOURCE_CHOICES,
        default='WEBSITE'
    )
    
    status = models.CharField(
        max_length=20,
        choices=[
            ('NEW', 'New'),
            ('CONTACTED', 'Contacted'),
            ('QUALIFIED', 'Qualified'),
            ('UNQUALIFIED', 'Unqualified'),
            ('CONVERTED', 'Converted'),
            ('LOST', 'Lost'),
        ],
        default='NEW'
    )
    
    # Property interest
    property_interest = models.CharField(max_length=500, blank=True, help_text="Property or units interested in")
    
    # Budget
    budget_min = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    budget_max = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    
    # Message from lead
    message = models.TextField(blank=True, help_text="Initial message from the lead")
    
    # Assignment
    assigned_to = models.ForeignKey(
        'users.User',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='assigned_leads'
    )
    
    # Notes
    notes = models.TextField(blank=True)
    
    # Last contact
    last_contacted = models.DateTimeField(null=True, blank=True)
    
    # Timestamps for status changes
    contacted_at = models.DateTimeField(null=True, blank=True)
    qualified_at = models.DateTimeField(null=True, blank=True)
    converted_at = models.DateTimeField(null=True, blank=True)
    
    class Meta:
        db_table = 'crm_leads'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['tenant', 'status']),
            models.Index(fields=['tenant', 'email']),
        ]
        unique_together = [['tenant', 'email']]
    
    def __str__(self):
        return f"{self.first_name} {self.last_name} ({self.lead_id})"
    
    def save(self, *args, **kwargs):
        if not self.lead_id:
            # Generate a unique lead ID
            self.lead_id = f"LD{str(uuid.uuid4())[:8].upper()}"
        
        # Update status timestamps
        if self.status == 'CONTACTED' and not self.contacted_at:
            self.contacted_at = timezone.now()
        elif self.status == 'QUALIFIED' and not self.qualified_at:
            self.qualified_at = timezone.now()
        elif self.status == 'CONVERTED' and not self.converted_at:
            self.converted_at = timezone.now()
        
        super().save(*args, **kwargs)
