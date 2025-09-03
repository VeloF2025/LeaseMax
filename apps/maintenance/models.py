"""
Maintenance Request System Models for LeaseMax - Phase 2
Comprehensive maintenance management with work orders, vendor assignment,
SLA tracking, and tenant portal integration.
"""

from decimal import Decimal
from datetime import timedelta
from django.db import models
from django.core.validators import MinValueValidator, MaxValueValidator
from django.core.exceptions import ValidationError
from django.utils import timezone
from apps.core.models import TenantAwareModel
import uuid


class MaintenanceCategoryManager(models.Manager):
    """Custom manager for MaintenanceCategory model."""
    
    def tenant_accessible(self):
        """Return categories accessible to tenants."""
        return self.filter(tenant_accessible=True)
    
    def active(self):
        """Return active categories."""
        return self.filter(is_active=True)


class MaintenanceCategory(TenantAwareModel):
    """
    🟢 WORKING: MaintenanceCategory model for categorizing maintenance requests.
    Supports tenant isolation and access control.
    """
    # Category Identification
    category_id = models.CharField(
        max_length=50,
        unique=True,
        db_index=True,
        help_text="Unique category identifier"
    )
    
    # Basic Information
    name = models.CharField(
        max_length=100,
        help_text="Category name"
    )
    description = models.TextField(
        blank=True,
        help_text="Category description"
    )
    
    # SLA Configuration
    PRIORITY_CHOICES = [
        ('low', 'Low'),
        ('medium', 'Medium'),
        ('high', 'High'),
        ('emergency', 'Emergency'),
    ]
    
    # SLA response times in hours
    low_priority_sla = models.PositiveIntegerField(
        default=72,
        help_text="SLA response time for low priority (hours)"
    )
    medium_priority_sla = models.PositiveIntegerField(
        default=24,
        help_text="SLA response time for medium priority (hours)"
    )
    high_priority_sla = models.PositiveIntegerField(
        default=4,
        help_text="SLA response time for high priority (hours)"
    )
    emergency_sla = models.PositiveIntegerField(
        default=1,
        help_text="SLA response time for emergency (hours)"
    )
    
    # Access Control
    tenant_accessible = models.BooleanField(
        default=False,
        help_text="Whether tenants can submit requests in this category"
    )
    
    # Status
    is_active = models.BooleanField(
        default=True,
        help_text="Whether category is active"
    )
    
    # Custom manager
    objects = MaintenanceCategoryManager()
    
    class Meta:
        db_table = 'maintenance_categories'
        verbose_name = 'Maintenance Category'
        verbose_name_plural = 'Maintenance Categories'
        ordering = ['name']
        indexes = [
            models.Index(fields=['tenant', 'is_active']),
            models.Index(fields=['tenant', 'tenant_accessible']),
            models.Index(fields=['category_id']),
        ]
        unique_together = [['tenant', 'category_id']]
    
    def __str__(self):
        """String representation of MaintenanceCategory."""
        return self.name
    
    def save(self, *args, **kwargs):
        """Custom save method with automatic field population."""
        # Generate category_id if not provided
        if not self.category_id:
            self.category_id = f"CAT{str(uuid.uuid4())[:8].upper()}"
        
        super().save(*args, **kwargs)
    
    def get_sla_hours(self, priority):
        """Get SLA hours for given priority level."""
        sla_mapping = {
            'low': self.low_priority_sla,
            'medium': self.medium_priority_sla,
            'high': self.high_priority_sla,
            'emergency': self.emergency_sla,
        }
        return sla_mapping.get(priority, self.medium_priority_sla)


class MaintenanceRequestManager(models.Manager):
    """Custom manager for MaintenanceRequest model."""
    
    def by_status(self, status):
        """Filter by status."""
        return self.filter(status=status)
    
    def by_priority(self, priority):
        """Filter by priority."""
        return self.filter(priority=priority)
    
    def overdue(self):
        """Return overdue maintenance requests."""
        overdue_requests = []
        for request in self.filter(status__in=['submitted', 'assigned']):
            if request.is_overdue():
                overdue_requests.append(request.id)
        return self.filter(id__in=overdue_requests)
    
    def emergency(self):
        """Return emergency priority requests."""
        return self.filter(priority='emergency')
    
    def for_tenant_user(self, user):
        """Return requests visible to tenant user."""
        if user.role in ['OWNER', 'ADMIN', 'MANAGER']:
            return self.filter(tenant=user.tenant)
        else:
            # Regular tenant users only see their own requests
            return self.filter(requested_by=user)


class MaintenanceRequest(TenantAwareModel):
    """
    🟢 WORKING: MaintenanceRequest model for tracking maintenance requests.
    Includes priority levels, SLA tracking, and status workflow.
    """
    # Request Identification
    request_id = models.CharField(
        max_length=50,
        unique=True,
        db_index=True,
        help_text="Unique request identifier"
    )
    
    # Relationships
    unit = models.ForeignKey(
        'properties.Unit',
        on_delete=models.CASCADE,
        related_name='maintenance_requests',
        help_text="Unit requiring maintenance"
    )
    category = models.ForeignKey(
        MaintenanceCategory,
        on_delete=models.CASCADE,
        related_name='maintenance_requests',
        help_text="Maintenance category"
    )
    requested_by = models.ForeignKey(
        'users.User',
        on_delete=models.CASCADE,
        related_name='maintenance_requests',
        help_text="User who submitted the request"
    )
    assigned_to = models.ForeignKey(
        'users.User',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='assigned_maintenance_requests',
        help_text="User assigned to handle the request"
    )
    
    # Request Details
    title = models.CharField(
        max_length=200,
        help_text="Brief title describing the issue"
    )
    description = models.TextField(
        help_text="Detailed description of the maintenance issue"
    )
    
    PRIORITY_CHOICES = [
        ('low', 'Low'),
        ('medium', 'Medium'),
        ('high', 'High'),
        ('emergency', 'Emergency'),
    ]
    priority = models.CharField(
        max_length=20,
        choices=PRIORITY_CHOICES,
        default='medium',
        help_text="Priority level of the request"
    )
    
    STATUS_CHOICES = [
        ('submitted', 'Submitted'),
        ('assigned', 'Assigned'),
        ('in_progress', 'In Progress'),
        ('completed', 'Completed'),
        ('closed', 'Closed'),
        ('cancelled', 'Cancelled'),
    ]
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='submitted',
        help_text="Current status of the request"
    )
    
    # Scheduling
    requested_completion_date = models.DateField(
        null=True,
        blank=True,
        help_text="Requested completion date"
    )
    scheduled_date = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Scheduled maintenance date and time"
    )
    
    # Access Control
    tenant_accessible = models.BooleanField(
        default=False,
        help_text="Whether request is visible to tenants"
    )
    
    # Tenant Contact Information
    contact_phone = models.CharField(
        max_length=20,
        blank=True,
        help_text="Contact phone for this request"
    )
    contact_email = models.EmailField(
        blank=True,
        help_text="Contact email for this request"
    )
    
    # Timestamps
    submitted_at = models.DateTimeField(
        auto_now_add=True,
        help_text="Date and time request was submitted"
    )
    assigned_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Date and time request was assigned"
    )
    started_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Date and time work started"
    )
    completed_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Date and time work was completed"
    )
    closed_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Date and time request was closed"
    )
    
    # Additional Information
    notes = models.TextField(
        blank=True,
        help_text="Internal notes"
    )
    tenant_notes = models.TextField(
        blank=True,
        help_text="Notes visible to tenants"
    )
    
    # Custom manager
    objects = MaintenanceRequestManager()
    
    class Meta:
        db_table = 'maintenance_requests'
        verbose_name = 'Maintenance Request'
        verbose_name_plural = 'Maintenance Requests'
        ordering = ['-submitted_at']
        indexes = [
            models.Index(fields=['tenant', 'status']),
            models.Index(fields=['tenant', 'priority']),
            models.Index(fields=['tenant', 'category']),
            models.Index(fields=['request_id']),
            models.Index(fields=['submitted_at']),
            models.Index(fields=['requested_by']),
            models.Index(fields=['assigned_to']),
        ]
        unique_together = [['tenant', 'request_id']]
    
    def __str__(self):
        """String representation of MaintenanceRequest."""
        return f"{self.request_id} - {self.title} ({self.get_priority_display()})"
    
    def save(self, *args, **kwargs):
        """Custom save method with automatic field population."""
        # Generate request_id if not provided
        if not self.request_id:
            self.request_id = f"MNT{str(uuid.uuid4())[:8].upper()}"
        
        # Set timestamps based on status changes
        if self.status == 'assigned' and not self.assigned_at:
            self.assigned_at = timezone.now()
        elif self.status == 'in_progress' and not self.started_at:
            self.started_at = timezone.now()
        elif self.status == 'completed' and not self.completed_at:
            self.completed_at = timezone.now()
        elif self.status == 'closed' and not self.closed_at:
            self.closed_at = timezone.now()
        
        super().save(*args, **kwargs)
    
    def get_sla_hours(self):
        """Get SLA hours for this request based on category and priority."""
        return self.category.get_sla_hours(self.priority)
    
    def get_sla_deadline(self):
        """Calculate SLA deadline for this request."""
        sla_hours = self.get_sla_hours()
        return self.submitted_at + timedelta(hours=sla_hours)
    
    def is_overdue(self):
        """Check if request is overdue based on SLA."""
        if self.status in ['completed', 'closed', 'cancelled']:
            return False
        
        sla_deadline = self.get_sla_deadline()
        return timezone.now() > sla_deadline
    
    def get_response_time(self):
        """Calculate response time in hours."""
        if not self.assigned_at:
            return None
        
        response_time = self.assigned_at - self.submitted_at
        return response_time.total_seconds() / 3600  # Convert to hours
    
    def get_completion_time(self):
        """Calculate total completion time in hours."""
        if not self.completed_at:
            return None
        
        completion_time = self.completed_at - self.submitted_at
        return completion_time.total_seconds() / 3600  # Convert to hours


class MaintenanceVendorManager(models.Manager):
    """Custom manager for MaintenanceVendor model."""
    
    def active(self):
        """Return only active vendors."""
        return self.filter(is_active=True)
    
    def by_category(self, category):
        """Filter vendors by maintenance category."""
        return self.filter(categories=category)
    
    def with_valid_insurance(self):
        """Return vendors with valid insurance."""
        from django.utils import timezone
        today = timezone.now().date()
        return self.filter(
            models.Q(insurance_expiry__isnull=True) |
            models.Q(insurance_expiry__gte=today)
        )


class MaintenanceVendor(TenantAwareModel):
    """
    🟢 WORKING: MaintenanceVendor model for managing maintenance service providers.
    Includes performance tracking, insurance management, and category assignment.
    """
    # Vendor Identification
    vendor_id = models.CharField(
        max_length=50,
        unique=True,
        db_index=True,
        help_text="Unique vendor identifier"
    )
    
    # Basic Information
    name = models.CharField(
        max_length=200,
        help_text="Vendor company name"
    )
    contact_name = models.CharField(
        max_length=100,
        help_text="Primary contact person name"
    )
    phone = models.CharField(
        max_length=20,
        help_text="Primary phone number"
    )
    email = models.EmailField(
        help_text="Primary email address"
    )
    
    # Address Information
    address_line1 = models.CharField(
        max_length=255,
        blank=True,
        help_text="Street address line 1"
    )
    address_line2 = models.CharField(
        max_length=255,
        blank=True,
        help_text="Street address line 2"
    )
    city = models.CharField(
        max_length=100,
        blank=True,
        help_text="City"
    )
    state = models.CharField(
        max_length=50,
        blank=True,
        help_text="State or province"
    )
    zip_code = models.CharField(
        max_length=20,
        blank=True,
        help_text="ZIP or postal code"
    )
    
    # Service Information
    specialties = models.JSONField(
        default=list,
        help_text="List of service specialties"
    )
    categories = models.ManyToManyField(
        MaintenanceCategory,
        related_name='vendors',
        blank=True,
        help_text="Maintenance categories this vendor handles"
    )
    
    # Pricing
    hourly_rate = models.DecimalField(
        max_digits=8,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal('0.01'))],
        help_text="Standard hourly rate"
    )
    
    # Performance Tracking
    average_rating = models.DecimalField(
        max_digits=3,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[
            MinValueValidator(Decimal('0.00')),
            MaxValueValidator(Decimal('5.00'))
        ],
        help_text="Average customer rating (0-5)"
    )
    total_jobs = models.PositiveIntegerField(
        default=0,
        help_text="Total number of jobs completed"
    )
    
    # Insurance and Licensing
    license_number = models.CharField(
        max_length=100,
        blank=True,
        help_text="Business license number"
    )
    insurance_company = models.CharField(
        max_length=200,
        blank=True,
        help_text="Insurance company name"
    )
    insurance_policy_number = models.CharField(
        max_length=100,
        blank=True,
        help_text="Insurance policy number"
    )
    insurance_expiry = models.DateField(
        null=True,
        blank=True,
        help_text="Insurance expiration date"
    )
    
    # Status
    is_active = models.BooleanField(
        default=True,
        help_text="Whether vendor is active"
    )
    is_preferred = models.BooleanField(
        default=False,
        help_text="Whether vendor is preferred for assignments"
    )
    
    # Additional Information
    notes = models.TextField(
        blank=True,
        help_text="Internal notes about vendor"
    )
    
    # Custom manager
    objects = MaintenanceVendorManager()
    
    class Meta:
        db_table = 'maintenance_vendors'
        verbose_name = 'Maintenance Vendor'
        verbose_name_plural = 'Maintenance Vendors'
        ordering = ['name']
        indexes = [
            models.Index(fields=['tenant', 'is_active']),
            models.Index(fields=['tenant', 'is_preferred']),
            models.Index(fields=['vendor_id']),
            models.Index(fields=['insurance_expiry']),
        ]
        unique_together = [['tenant', 'vendor_id']]
    
    def __str__(self):
        """String representation of MaintenanceVendor."""
        return self.name
    
    def save(self, *args, **kwargs):
        """Custom save method with automatic field population."""
        # Generate vendor_id if not provided
        if not self.vendor_id:
            self.vendor_id = f"VND{str(uuid.uuid4())[:8].upper()}"
        
        super().save(*args, **kwargs)
    
    def is_insurance_expired(self):
        """Check if vendor's insurance is expired."""
        if not self.insurance_expiry:
            return False
        
        from django.utils import timezone
        today = timezone.now().date()
        return self.insurance_expiry < today
    
    def get_rating_display(self):
        """Get formatted rating display."""
        if self.average_rating:
            return f"{self.average_rating}/5.0"
        return "No ratings yet"


class WorkOrderManager(models.Manager):
    """Custom manager for WorkOrder model."""
    
    def by_status(self, status):
        """Filter by status."""
        return self.filter(status=status)
    
    def assigned_to(self, user):
        """Filter work orders assigned to specific user."""
        return self.filter(assigned_to=user)
    
    def overdue(self):
        """Return overdue work orders."""
        from django.utils import timezone
        return self.filter(
            due_date__lt=timezone.now().date(),
            status__in=['pending', 'in_progress']
        )


class WorkOrder(models.Model):
    """
    🟢 WORKING: WorkOrder model for managing work order execution.
    Includes cost tracking, time tracking, and vendor assignment.
    """
    # Work Order Identification
    work_order_id = models.CharField(
        max_length=50,
        unique=True,
        db_index=True,
        help_text="Unique work order identifier"
    )
    
    # Relationship
    maintenance_request = models.ForeignKey(
        MaintenanceRequest,
        on_delete=models.CASCADE,
        related_name='work_orders',
        help_text="Associated maintenance request"
    )
    
    # Assignment
    assigned_to = models.ForeignKey(
        'users.User',
        on_delete=models.CASCADE,
        related_name='work_orders',
        help_text="User assigned to complete the work"
    )
    
    # Work Details
    title = models.CharField(
        max_length=200,
        help_text="Work order title"
    )
    description = models.TextField(
        help_text="Detailed work description and instructions"
    )
    
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('in_progress', 'In Progress'),
        ('completed', 'Completed'),
        ('cancelled', 'Cancelled'),
    ]
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='pending',
        help_text="Current work order status"
    )
    
    # Scheduling
    due_date = models.DateField(
        null=True,
        blank=True,
        help_text="Due date for completion"
    )
    scheduled_start = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Scheduled start date and time"
    )
    
    # Cost Tracking
    estimated_cost = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal('0.00'))],
        help_text="Estimated cost for the work"
    )
    actual_cost = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal('0.00'))],
        help_text="Actual cost of completed work"
    )
    
    # Time Tracking
    estimated_hours = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal('0.01'))],
        help_text="Estimated hours to complete"
    )
    started_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Date and time work started"
    )
    completed_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Date and time work was completed"
    )
    
    # Additional Information
    notes = models.TextField(
        blank=True,
        help_text="Work notes and updates"
    )
    completion_notes = models.TextField(
        blank=True,
        help_text="Notes upon completion"
    )
    
    # Timestamps
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    # Custom manager
    objects = WorkOrderManager()
    
    class Meta:
        db_table = 'work_orders'
        verbose_name = 'Work Order'
        verbose_name_plural = 'Work Orders'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['work_order_id']),
            models.Index(fields=['maintenance_request']),
            models.Index(fields=['assigned_to']),
            models.Index(fields=['status']),
            models.Index(fields=['due_date']),
        ]
    
    def __str__(self):
        """String representation of WorkOrder."""
        return f"{self.work_order_id} - {self.title}"
    
    def save(self, *args, **kwargs):
        """Custom save method with automatic field population."""
        # Generate work_order_id if not provided
        if not self.work_order_id:
            self.work_order_id = f"WO{str(uuid.uuid4())[:8].upper()}"
        
        # Set timestamps based on status changes
        if self.status == 'in_progress' and not self.started_at:
            self.started_at = timezone.now()
        elif self.status == 'completed' and not self.completed_at:
            self.completed_at = timezone.now()
        
        super().save(*args, **kwargs)
    
    def get_cost_variance(self):
        """Calculate cost variance (actual - estimated)."""
        if self.estimated_cost and self.actual_cost:
            return self.actual_cost - self.estimated_cost
        return None
    
    def get_actual_hours(self):
        """Calculate actual hours worked."""
        if self.started_at and self.completed_at:
            duration = self.completed_at - self.started_at
            return duration.total_seconds() / 3600  # Convert to hours
        return None
    
    def get_time_variance(self):
        """Calculate time variance (actual - estimated)."""
        actual_hours = self.get_actual_hours()
        if self.estimated_hours and actual_hours:
            return actual_hours - float(self.estimated_hours)
        return None


class ServiceAssignmentManager(models.Manager):
    """Custom manager for ServiceAssignment model."""
    
    def by_status(self, status):
        """Filter by assignment status."""
        return self.filter(status=status)
    
    def by_vendor(self, vendor):
        """Filter assignments for specific vendor."""
        return self.filter(vendor=vendor)
    
    def active(self):
        """Return active assignments."""
        return self.filter(status__in=['assigned', 'accepted', 'in_progress'])


class ServiceAssignment(models.Model):
    """
    🟢 WORKING: ServiceAssignment model for assigning vendors to work orders.
    Manages vendor assignments, cost tracking, and status workflow.
    """
    # Assignment Identification
    assignment_id = models.CharField(
        max_length=50,
        unique=True,
        db_index=True,
        help_text="Unique assignment identifier"
    )
    
    # Relationships
    work_order = models.ForeignKey(
        WorkOrder,
        on_delete=models.CASCADE,
        related_name='vendor_assignments',
        help_text="Work order being assigned"
    )
    vendor = models.ForeignKey(
        MaintenanceVendor,
        on_delete=models.CASCADE,
        related_name='assignments',
        help_text="Vendor receiving the assignment"
    )
    assigned_by = models.ForeignKey(
        'users.User',
        on_delete=models.CASCADE,
        related_name='vendor_assignments',
        help_text="User who made the assignment"
    )
    
    # Assignment Details
    STATUS_CHOICES = [
        ('assigned', 'Assigned'),
        ('accepted', 'Accepted'),
        ('in_progress', 'In Progress'),
        ('completed', 'Completed'),
        ('cancelled', 'Cancelled'),
        ('rejected', 'Rejected'),
    ]
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='assigned',
        help_text="Assignment status"
    )
    
    # Scheduling
    scheduled_date = models.DateField(
        help_text="Scheduled service date"
    )
    scheduled_time = models.TimeField(
        null=True,
        blank=True,
        help_text="Scheduled service time"
    )
    
    # Cost Information
    estimated_cost = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal('0.00'))],
        help_text="Estimated cost for the service"
    )
    actual_cost = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal('0.00'))],
        help_text="Actual cost of completed service"
    )
    
    # Timestamps
    assigned_at = models.DateTimeField(auto_now_add=True)
    accepted_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Date and time assignment was accepted"
    )
    started_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Date and time service started"
    )
    completed_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Date and time service was completed"
    )
    
    # Additional Information
    assignment_notes = models.TextField(
        blank=True,
        help_text="Assignment instructions and notes"
    )
    completion_notes = models.TextField(
        blank=True,
        help_text="Vendor completion notes"
    )
    
    # Custom manager
    objects = ServiceAssignmentManager()
    
    class Meta:
        db_table = 'service_assignments'
        verbose_name = 'Service Assignment'
        verbose_name_plural = 'Service Assignments'
        ordering = ['-assigned_at']
        indexes = [
            models.Index(fields=['assignment_id']),
            models.Index(fields=['work_order']),
            models.Index(fields=['vendor']),
            models.Index(fields=['status']),
            models.Index(fields=['scheduled_date']),
        ]
    
    def __str__(self):
        """String representation of ServiceAssignment."""
        return f"{self.assignment_id} - {self.vendor.name} for {self.work_order.title}"
    
    def save(self, *args, **kwargs):
        """Custom save method with automatic field population."""
        # Generate assignment_id if not provided
        if not self.assignment_id:
            self.assignment_id = f"SA{str(uuid.uuid4())[:8].upper()}"
        
        # Set timestamps based on status changes
        if self.status == 'accepted' and not self.accepted_at:
            self.accepted_at = timezone.now()
        elif self.status == 'in_progress' and not self.started_at:
            self.started_at = timezone.now()
        elif self.status == 'completed' and not self.completed_at:
            self.completed_at = timezone.now()
        
        super().save(*args, **kwargs)
    
    def get_cost_variance(self):
        """Calculate cost variance (actual - estimated)."""
        if self.estimated_cost and self.actual_cost:
            return self.actual_cost - self.estimated_cost
        return Decimal('0.00')