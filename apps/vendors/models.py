"""
Vendor Management System Models for LeaseMax - Phase 4
Enhanced vendor management with portal access, performance tracking,
certification management, intelligent matching, and compliance validation.
"""

from decimal import Decimal
from datetime import timedelta
from django.db import models
# Note: AbstractUser import removed as it's not needed in this file
from django.core.validators import MinValueValidator, MaxValueValidator
from django.core.exceptions import ValidationError
from django.utils import timezone
from django.contrib.postgres.fields import ArrayField
from apps.core.models import TenantAwareModel
import uuid


class VendorProfileManager(models.Manager):
    """Custom manager for VendorProfile model."""
    
    def active(self):
        """Return only active vendor profiles."""
        return self.filter(is_active=True)
    
    def verified(self):
        """Return only verified vendors."""
        return self.filter(is_verified=True)
    
    def with_portal_access(self):
        """Return vendors with portal access enabled."""
        return self.filter(portal_access_enabled=True)
    
    def by_service_category(self, category):
        """Filter vendors by service category."""
        return self.filter(service_catalog__categories__name__icontains=category)
    
    def in_territory(self, latitude, longitude, radius_miles=50):
        """Find vendors within specified radius of location."""
        # Note: This would require PostGIS in production for proper geo queries
        return self.filter(territories__is_active=True)


class VendorProfile(TenantAwareModel):
    """
    WORKING: Enhanced VendorProfile with portal access and comprehensive management.
    Includes business information, portal credentials, and performance tracking.
    """
    # Vendor Identification
    vendor_code = models.CharField(
        max_length=50,
        unique=True,
        db_index=True,
        help_text="Unique vendor identifier code"
    )
    
    # Business Information
    business_name = models.CharField(
        max_length=200,
        help_text="Legal business name"
    )
    trade_name = models.CharField(
        max_length=200,
        blank=True,
        help_text="Trade or DBA name"
    )
    business_type = models.CharField(
        max_length=50,
        choices=[
            ('sole_proprietor', 'Sole Proprietor'),
            ('llc', 'LLC'),
            ('corporation', 'Corporation'),
            ('partnership', 'Partnership'),
            ('other', 'Other'),
        ],
        default='sole_proprietor',
        help_text="Type of business entity"
    )
    
    # Tax Information
    tax_id = models.CharField(
        max_length=20,
        blank=True,
        help_text="Tax ID (EIN/SSN)"
    )
    
    # Contact Information
    primary_contact_name = models.CharField(
        max_length=100,
        help_text="Primary contact person"
    )
    primary_phone = models.CharField(
        max_length=20,
        help_text="Primary phone number"
    )
    primary_email = models.EmailField(
        help_text="Primary email address"
    )
    secondary_contact_name = models.CharField(
        max_length=100,
        blank=True,
        help_text="Secondary contact person"
    )
    secondary_phone = models.CharField(
        max_length=20,
        blank=True,
        help_text="Secondary phone number"
    )
    secondary_email = models.EmailField(
        blank=True,
        help_text="Secondary email address"
    )
    
    # Address Information
    business_address_line1 = models.CharField(
        max_length=255,
        help_text="Business address line 1"
    )
    business_address_line2 = models.CharField(
        max_length=255,
        blank=True,
        help_text="Business address line 2"
    )
    business_city = models.CharField(
        max_length=100,
        help_text="Business city"
    )
    business_state = models.CharField(
        max_length=50,
        help_text="Business state or province"
    )
    business_zip_code = models.CharField(
        max_length=20,
        help_text="Business ZIP or postal code"
    )
    business_country = models.CharField(
        max_length=50,
        default='USA',
        help_text="Business country"
    )
    
    # Mailing Address (if different)
    mailing_address_same = models.BooleanField(
        default=True,
        help_text="Mailing address same as business address"
    )
    mailing_address_line1 = models.CharField(
        max_length=255,
        blank=True,
        help_text="Mailing address line 1"
    )
    mailing_address_line2 = models.CharField(
        max_length=255,
        blank=True,
        help_text="Mailing address line 2"
    )
    mailing_city = models.CharField(
        max_length=100,
        blank=True,
        help_text="Mailing city"
    )
    mailing_state = models.CharField(
        max_length=50,
        blank=True,
        help_text="Mailing state or province"
    )
    mailing_zip_code = models.CharField(
        max_length=20,
        blank=True,
        help_text="Mailing ZIP or postal code"
    )
    mailing_country = models.CharField(
        max_length=50,
        blank=True,
        help_text="Mailing country"
    )
    
    # Portal Access
    portal_access_enabled = models.BooleanField(
        default=False,
        help_text="Whether vendor has access to the self-service portal"
    )
    portal_username = models.CharField(
        max_length=100,
        blank=True,
        unique=True,
        help_text="Portal login username"
    )
    portal_last_login = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Last portal login timestamp"
    )
    portal_created_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Portal account creation timestamp"
    )
    
    # Status and Verification
    is_active = models.BooleanField(
        default=True,
        help_text="Whether vendor is active"
    )
    is_verified = models.BooleanField(
        default=False,
        help_text="Whether vendor has been verified"
    )
    is_preferred = models.BooleanField(
        default=False,
        help_text="Whether vendor is in preferred list"
    )
    verification_date = models.DateField(
        null=True,
        blank=True,
        help_text="Date of verification"
    )
    verified_by = models.ForeignKey(
        'users.User',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='verified_vendors',
        help_text="User who verified the vendor"
    )
    
    # Additional Information
    website = models.URLField(
        blank=True,
        help_text="Business website URL"
    )
    description = models.TextField(
        blank=True,
        help_text="Business description and services"
    )
    established_year = models.PositiveIntegerField(
        null=True,
        blank=True,
        validators=[
            MinValueValidator(1900),
            MaxValueValidator(timezone.now().year)
        ],
        help_text="Year business was established"
    )
    employee_count = models.PositiveIntegerField(
        null=True,
        blank=True,
        help_text="Number of employees"
    )
    
    # Internal Notes
    internal_notes = models.TextField(
        blank=True,
        help_text="Internal notes about vendor"
    )
    
    # Custom manager
    objects = VendorProfileManager()
    
    class Meta:
        db_table = 'vendor_profiles'
        verbose_name = 'Vendor Profile'
        verbose_name_plural = 'Vendor Profiles'
        ordering = ['business_name']
        indexes = [
            models.Index(fields=['tenant', 'is_active']),
            models.Index(fields=['tenant', 'is_verified']),
            models.Index(fields=['tenant', 'is_preferred']),
            models.Index(fields=['vendor_code']),
            models.Index(fields=['portal_username']),
            models.Index(fields=['primary_email']),
        ]
        unique_together = [['tenant', 'vendor_code']]
    
    def __str__(self):
        """String representation of VendorProfile."""
        return f"{self.business_name} ({self.vendor_code})"
    
    def save(self, *args, **kwargs):
        """Custom save method with automatic field population."""
        # Generate vendor_code if not provided
        if not self.vendor_code:
            self.vendor_code = f"V{str(uuid.uuid4())[:8].upper()}"
        
        # Generate portal username if portal access enabled but no username
        if self.portal_access_enabled and not self.portal_username:
            base_username = self.business_name.lower().replace(' ', '_')[:20]
            self.portal_username = f"{base_username}_{str(uuid.uuid4())[:6]}"
        
        super().save(*args, **kwargs)
    
    def get_full_business_address(self):
        """Get formatted full business address."""
        address_parts = [
            self.business_address_line1,
            self.business_address_line2,
            f"{self.business_city}, {self.business_state} {self.business_zip_code}",
            self.business_country
        ]
        return ', '.join([part for part in address_parts if part])
    
    def get_active_certifications(self):
        """Get active certifications for this vendor."""
        return self.certifications.filter(
            is_active=True,
            expiry_date__gte=timezone.now().date()
        )
    
    def get_expired_certifications(self):
        """Get expired certifications for this vendor."""
        return self.certifications.filter(
            expiry_date__lt=timezone.now().date()
        )
    
    def has_valid_insurance(self):
        """Check if vendor has valid insurance coverage."""
        active_certs = self.get_active_certifications()
        return active_certs.filter(
            certification_type='insurance',
            expiry_date__gte=timezone.now().date()
        ).exists()


class VendorCertificationManager(models.Manager):
    """Custom manager for VendorCertification model."""
    
    def active(self):
        """Return active certifications."""
        return self.filter(is_active=True)
    
    def valid(self):
        """Return valid (non-expired) certifications."""
        return self.filter(expiry_date__gte=timezone.now().date())
    
    def expiring_soon(self, days=30):
        """Return certifications expiring within specified days."""
        cutoff_date = timezone.now().date() + timedelta(days=days)
        return self.filter(
            expiry_date__lte=cutoff_date,
            expiry_date__gte=timezone.now().date()
        )
    
    def by_type(self, cert_type):
        """Filter by certification type."""
        return self.filter(certification_type=cert_type)


class VendorCertification(TenantAwareModel):
    """
    WORKING: VendorCertification with expiry tracking and compliance management.
    Tracks various types of vendor certifications including insurance and licenses.
    """
    # Certification Identification
    certification_id = models.CharField(
        max_length=50,
        unique=True,
        db_index=True,
        help_text="Unique certification identifier"
    )
    
    # Relationships
    vendor = models.ForeignKey(
        VendorProfile,
        on_delete=models.CASCADE,
        related_name='certifications',
        help_text="Vendor who holds this certification"
    )
    
    # Certification Details
    CERTIFICATION_TYPES = [
        ('license', 'Business License'),
        ('insurance', 'Insurance Coverage'),
        ('bond', 'Surety Bond'),
        ('permit', 'Special Permit'),
        ('certification', 'Professional Certification'),
        ('safety', 'Safety Certification'),
        ('environmental', 'Environmental Certification'),
        ('other', 'Other'),
    ]
    certification_type = models.CharField(
        max_length=50,
        choices=CERTIFICATION_TYPES,
        help_text="Type of certification"
    )
    
    name = models.CharField(
        max_length=200,
        help_text="Certification name"
    )
    description = models.TextField(
        blank=True,
        help_text="Certification description"
    )
    
    # Issuing Authority
    issuing_authority = models.CharField(
        max_length=200,
        help_text="Authority that issued the certification"
    )
    
    # Certificate Details
    certificate_number = models.CharField(
        max_length=100,
        blank=True,
        help_text="Certificate or policy number"
    )
    issue_date = models.DateField(
        help_text="Date certification was issued"
    )
    expiry_date = models.DateField(
        help_text="Date certification expires"
    )
    
    # Coverage Amount (for insurance)
    coverage_amount = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal('0.01'))],
        help_text="Coverage amount for insurance policies"
    )
    
    # Document Management
    document_file = models.FileField(
        upload_to='vendor_certifications/',
        null=True,
        blank=True,
        help_text="Uploaded certification document"
    )
    
    # Status
    is_active = models.BooleanField(
        default=True,
        help_text="Whether certification is active"
    )
    is_verified = models.BooleanField(
        default=False,
        help_text="Whether certification has been verified"
    )
    verified_by = models.ForeignKey(
        'users.User',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='verified_certifications',
        help_text="User who verified the certification"
    )
    verified_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="When certification was verified"
    )
    
    # Renewal Information
    renewal_required = models.BooleanField(
        default=True,
        help_text="Whether this certification requires renewal"
    )
    auto_renewal = models.BooleanField(
        default=False,
        help_text="Whether certification auto-renews"
    )
    renewal_reminder_days = models.PositiveIntegerField(
        default=30,
        help_text="Days before expiry to send reminder"
    )
    
    # Notes
    notes = models.TextField(
        blank=True,
        help_text="Additional notes about certification"
    )
    
    # Custom manager
    objects = VendorCertificationManager()
    
    class Meta:
        db_table = 'vendor_certifications'
        verbose_name = 'Vendor Certification'
        verbose_name_plural = 'Vendor Certifications'
        ordering = ['-expiry_date']
        indexes = [
            models.Index(fields=['tenant', 'vendor']),
            models.Index(fields=['tenant', 'certification_type']),
            models.Index(fields=['certification_id']),
            models.Index(fields=['expiry_date']),
            models.Index(fields=['is_active', 'expiry_date']),
        ]
        unique_together = [['tenant', 'certification_id']]
    
    def __str__(self):
        """String representation of VendorCertification."""
        return f"{self.vendor.business_name} - {self.name}"
    
    def save(self, *args, **kwargs):
        """Custom save method with automatic field population."""
        # Generate certification_id if not provided
        if not self.certification_id:
            self.certification_id = f"CERT{str(uuid.uuid4())[:8].upper()}"
        
        super().save(*args, **kwargs)
    
    def is_expired(self):
        """Check if certification is expired."""
        return self.expiry_date < timezone.now().date()
    
    def is_expiring_soon(self, days=30):
        """Check if certification is expiring within specified days."""
        cutoff_date = timezone.now().date() + timedelta(days=days)
        return self.expiry_date <= cutoff_date and not self.is_expired()
    
    def days_until_expiry(self):
        """Get number of days until expiry."""
        today = timezone.now().date()
        if self.expiry_date < today:
            return 0  # Already expired
        return (self.expiry_date - today).days
    
    def clean(self):
        """Validate certification data."""
        super().clean()
        
        # Ensure expiry date is after issue date
        if self.issue_date and self.expiry_date and self.expiry_date <= self.issue_date:
            raise ValidationError("Expiry date must be after issue date")


class VendorServiceCatalogManager(models.Manager):
    """Custom manager for VendorServiceCatalog model."""
    
    def active(self):
        """Return active service catalogs."""
        return self.filter(is_active=True)
    
    def by_category(self, category):
        """Filter by service category."""
        return self.filter(categories__name__icontains=category)
    
    def available(self):
        """Return available services."""
        return self.filter(is_active=True, is_available=True)


class VendorServiceCatalog(TenantAwareModel):
    """
    WORKING: VendorServiceCatalog with comprehensive service and pricing management.
    Tracks vendor service offerings, pricing structures, and availability.
    """
    # Service Identification
    service_id = models.CharField(
        max_length=50,
        unique=True,
        db_index=True,
        help_text="Unique service identifier"
    )
    
    # Relationships
    vendor = models.ForeignKey(
        VendorProfile,
        on_delete=models.CASCADE,
        related_name='service_catalog',
        help_text="Vendor offering this service"
    )
    
    # Service Details
    service_name = models.CharField(
        max_length=200,
        help_text="Service name"
    )
    description = models.TextField(
        help_text="Detailed service description"
    )
    
    # Service Categories
    SERVICE_CATEGORIES = [
        ('plumbing', 'Plumbing'),
        ('electrical', 'Electrical'),
        ('hvac', 'HVAC'),
        ('carpentry', 'Carpentry'),
        ('painting', 'Painting'),
        ('flooring', 'Flooring'),
        ('appliance', 'Appliance Repair'),
        ('pest_control', 'Pest Control'),
        ('cleaning', 'Cleaning'),
        ('landscaping', 'Landscaping'),
        ('roofing', 'Roofing'),
        ('window', 'Window/Door'),
        ('security', 'Security Systems'),
        ('other', 'Other'),
    ]
    primary_category = models.CharField(
        max_length=50,
        choices=SERVICE_CATEGORIES,
        help_text="Primary service category"
    )
    secondary_categories = models.JSONField(
        default=list,
        blank=True,
        help_text="Additional service categories"
    )
    
    # Pricing Structure
    PRICING_MODELS = [
        ('hourly', 'Hourly Rate'),
        ('flat_rate', 'Flat Rate'),
        ('per_unit', 'Per Unit'),
        ('estimate', 'Custom Estimate'),
    ]
    pricing_model = models.CharField(
        max_length=20,
        choices=PRICING_MODELS,
        default='hourly',
        help_text="Pricing model for this service"
    )
    
    # Pricing Details
    base_rate = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal('0.01'))],
        help_text="Base rate for the service"
    )
    minimum_charge = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal('0.01'))],
        help_text="Minimum charge for the service"
    )
    emergency_rate = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal('0.01'))],
        help_text="Emergency/after-hours rate"
    )
    weekend_rate = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal('0.01'))],
        help_text="Weekend rate"
    )
    
    # Service Parameters
    estimated_duration_hours = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal('0.01'))],
        help_text="Estimated duration in hours"
    )
    materials_included = models.BooleanField(
        default=False,
        help_text="Whether materials are included in pricing"
    )
    travel_charge = models.DecimalField(
        max_digits=8,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal('0.00'))],
        help_text="Travel/service call charge"
    )
    
    # Availability
    is_available = models.BooleanField(
        default=True,
        help_text="Whether service is currently available"
    )
    is_emergency_service = models.BooleanField(
        default=False,
        help_text="Whether available for emergency calls"
    )
    
    # Service Level
    WARRANTY_PERIODS = [
        ('none', 'No Warranty'),
        ('30_days', '30 Days'),
        ('90_days', '90 Days'),
        ('6_months', '6 Months'),
        ('1_year', '1 Year'),
        ('custom', 'Custom Period'),
    ]
    warranty_period = models.CharField(
        max_length=20,
        choices=WARRANTY_PERIODS,
        default='30_days',
        help_text="Warranty period for this service"
    )
    custom_warranty_days = models.PositiveIntegerField(
        null=True,
        blank=True,
        help_text="Custom warranty period in days"
    )
    
    # Requirements
    requires_permit = models.BooleanField(
        default=False,
        help_text="Whether service requires permits"
    )
    requires_inspection = models.BooleanField(
        default=False,
        help_text="Whether service requires inspection"
    )
    minimum_notice_hours = models.PositiveIntegerField(
        default=24,
        help_text="Minimum notice required in hours"
    )
    
    # Service Area
    service_radius_miles = models.PositiveIntegerField(
        null=True,
        blank=True,
        help_text="Service radius in miles from vendor location"
    )
    
    # Status
    is_active = models.BooleanField(
        default=True,
        help_text="Whether service offering is active"
    )
    
    # Notes
    notes = models.TextField(
        blank=True,
        help_text="Additional service notes and conditions"
    )
    
    # Custom manager
    objects = VendorServiceCatalogManager()
    
    class Meta:
        db_table = 'vendor_service_catalog'
        verbose_name = 'Vendor Service Catalog'
        verbose_name_plural = 'Vendor Service Catalogs'
        ordering = ['vendor__business_name', 'service_name']
        indexes = [
            models.Index(fields=['tenant', 'vendor']),
            models.Index(fields=['tenant', 'primary_category']),
            models.Index(fields=['service_id']),
            models.Index(fields=['is_active', 'is_available']),
            models.Index(fields=['is_emergency_service']),
        ]
        unique_together = [['tenant', 'service_id']]
    
    def __str__(self):
        """String representation of VendorServiceCatalog."""
        return f"{self.vendor.business_name} - {self.service_name}"
    
    def save(self, *args, **kwargs):
        """Custom save method with automatic field population."""
        # Generate service_id if not provided
        if not self.service_id:
            self.service_id = f"SVC{str(uuid.uuid4())[:8].upper()}"
        
        super().save(*args, **kwargs)
    
    def get_effective_rate(self, is_emergency=False, is_weekend=False):
        """Get effective rate based on service conditions."""
        if is_emergency and self.emergency_rate:
            return self.emergency_rate
        elif is_weekend and self.weekend_rate:
            return self.weekend_rate
        return self.base_rate
    
    def calculate_estimated_cost(self, hours=None, is_emergency=False, is_weekend=False):
        """Calculate estimated cost for the service."""
        if self.pricing_model == 'flat_rate':
            base_cost = self.base_rate or Decimal('0.00')
        elif self.pricing_model == 'hourly':
            hours = hours or self.estimated_duration_hours or Decimal('1.00')
            rate = self.get_effective_rate(is_emergency, is_weekend) or Decimal('0.00')
            base_cost = hours * rate
        else:
            return None  # Custom estimate required
        
        # Add minimum charge if applicable
        if self.minimum_charge and base_cost < self.minimum_charge:
            base_cost = self.minimum_charge
        
        # Add travel charge
        if self.travel_charge:
            base_cost += self.travel_charge
        
        return base_cost
    
    def get_warranty_days(self):
        """Get warranty period in days."""
        if self.warranty_period == 'custom':
            return self.custom_warranty_days
        
        warranty_mapping = {
            'none': 0,
            '30_days': 30,
            '90_days': 90,
            '6_months': 180,
            '1_year': 365,
        }
        return warranty_mapping.get(self.warranty_period, 30)


class VendorPerformanceMetricsManager(models.Manager):
    """Custom manager for VendorPerformanceMetrics model."""
    
    def for_period(self, start_date, end_date):
        """Filter metrics for specific period."""
        return self.filter(
            period_start__gte=start_date,
            period_end__lte=end_date
        )
    
    def current_period(self):
        """Get current period metrics."""
        today = timezone.now().date()
        return self.filter(
            period_start__lte=today,
            period_end__gte=today
        )


class VendorPerformanceMetrics(TenantAwareModel):
    """
    WORKING: VendorPerformanceMetrics with comprehensive KPI tracking and scoring.
    Tracks vendor performance across multiple dimensions with automated calculations.
    """
    # Metrics Identification
    metrics_id = models.CharField(
        max_length=50,
        unique=True,
        db_index=True,
        help_text="Unique metrics identifier"
    )
    
    # Relationships
    vendor = models.ForeignKey(
        VendorProfile,
        on_delete=models.CASCADE,
        related_name='performance_metrics',
        help_text="Vendor for these metrics"
    )
    
    # Period Information
    period_start = models.DateField(
        help_text="Start date of metrics period"
    )
    period_end = models.DateField(
        help_text="End date of metrics period"
    )
    
    # Job Performance Metrics
    total_jobs = models.PositiveIntegerField(
        default=0,
        help_text="Total jobs assigned during period"
    )
    completed_jobs = models.PositiveIntegerField(
        default=0,
        help_text="Total jobs completed during period"
    )
    cancelled_jobs = models.PositiveIntegerField(
        default=0,
        help_text="Total jobs cancelled during period"
    )
    
    # Time Performance
    average_response_hours = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        null=True,
        blank=True,
        help_text="Average response time in hours"
    )
    average_completion_hours = models.DecimalField(
        max_digits=7,
        decimal_places=2,
        null=True,
        blank=True,
        help_text="Average completion time in hours"
    )
    on_time_completion_rate = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[
            MinValueValidator(Decimal('0.00')),
            MaxValueValidator(Decimal('100.00'))
        ],
        help_text="On-time completion rate percentage"
    )
    
    # Quality Metrics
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
    total_ratings = models.PositiveIntegerField(
        default=0,
        help_text="Total number of ratings received"
    )
    
    # Cost Performance
    average_cost_variance = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        help_text="Average cost variance (positive = over budget)"
    )
    total_revenue = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
        help_text="Total revenue generated during period"
    )
    
    # Reliability Metrics
    no_show_rate = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[
            MinValueValidator(Decimal('0.00')),
            MaxValueValidator(Decimal('100.00'))
        ],
        help_text="No-show rate percentage"
    )
    cancellation_rate = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[
            MinValueValidator(Decimal('0.00')),
            MaxValueValidator(Decimal('100.00'))
        ],
        help_text="Vendor cancellation rate percentage"
    )
    
    # Compliance Metrics
    insurance_compliance_score = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[
            MinValueValidator(Decimal('0.00')),
            MaxValueValidator(Decimal('100.00'))
        ],
        help_text="Insurance compliance score percentage"
    )
    certification_compliance_score = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[
            MinValueValidator(Decimal('0.00')),
            MaxValueValidator(Decimal('100.00'))
        ],
        help_text="Certification compliance score percentage"
    )
    
    # Overall Performance Score
    overall_score = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[
            MinValueValidator(Decimal('0.00')),
            MaxValueValidator(Decimal('100.00'))
        ],
        help_text="Overall performance score (0-100)"
    )
    
    # Score Components (weighted averages)
    quality_score = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        null=True,
        blank=True,
        help_text="Quality component of overall score"
    )
    reliability_score = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        null=True,
        blank=True,
        help_text="Reliability component of overall score"
    )
    efficiency_score = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        null=True,
        blank=True,
        help_text="Efficiency component of overall score"
    )
    compliance_score = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        null=True,
        blank=True,
        help_text="Compliance component of overall score"
    )
    
    # Calculation Metadata
    calculated_at = models.DateTimeField(
        auto_now=True,
        help_text="When metrics were last calculated"
    )
    calculation_method = models.CharField(
        max_length=50,
        default='standard',
        help_text="Method used for calculations"
    )
    
    # Custom manager
    objects = VendorPerformanceMetricsManager()
    
    class Meta:
        db_table = 'vendor_performance_metrics'
        verbose_name = 'Vendor Performance Metrics'
        verbose_name_plural = 'Vendor Performance Metrics'
        ordering = ['-period_end']
        indexes = [
            models.Index(fields=['tenant', 'vendor']),
            models.Index(fields=['metrics_id']),
            models.Index(fields=['period_start', 'period_end']),
            models.Index(fields=['overall_score']),
        ]
        unique_together = [['tenant', 'metrics_id'], ['vendor', 'period_start', 'period_end']]
    
    def __str__(self):
        """String representation of VendorPerformanceMetrics."""
        return f"{self.vendor.business_name} - {self.period_start} to {self.period_end}"
    
    def save(self, *args, **kwargs):
        """Custom save method with automatic field population."""
        # Generate metrics_id if not provided
        if not self.metrics_id:
            self.metrics_id = f"PERF{str(uuid.uuid4())[:8].upper()}"
        
        super().save(*args, **kwargs)
    
    def calculate_completion_rate(self):
        """Calculate job completion rate."""
        if self.total_jobs == 0:
            return Decimal('0.00')
        return (Decimal(self.completed_jobs) / Decimal(self.total_jobs)) * Decimal('100.00')
    
    def calculate_overall_score(self):
        """Calculate overall performance score with weighted components."""
        # Default weights (can be configurable)
        weights = {
            'quality': 0.30,
            'reliability': 0.25,
            'efficiency': 0.25,
            'compliance': 0.20,
        }
        
        scores = []
        if self.quality_score is not None:
            scores.append(float(self.quality_score) * weights['quality'])
        if self.reliability_score is not None:
            scores.append(float(self.reliability_score) * weights['reliability'])
        if self.efficiency_score is not None:
            scores.append(float(self.efficiency_score) * weights['efficiency'])
        if self.compliance_score is not None:
            scores.append(float(self.compliance_score) * weights['compliance'])
        
        if scores:
            return Decimal(str(sum(scores)))
        return None
    
    def get_performance_grade(self):
        """Get letter grade based on overall score."""
        if not self.overall_score:
            return 'N/A'
        
        score = float(self.overall_score)
        if score >= 90:
            return 'A+'
        elif score >= 85:
            return 'A'
        elif score >= 80:
            return 'B+'
        elif score >= 75:
            return 'B'
        elif score >= 70:
            return 'C+'
        elif score >= 65:
            return 'C'
        elif score >= 60:
            return 'D'
        else:
            return 'F'


class VendorAvailabilityManager(models.Manager):
    """Custom manager for VendorAvailability model."""
    
    def active(self):
        """Return active availability records."""
        return self.filter(is_active=True)
    
    def for_date(self, date):
        """Get availability for specific date."""
        return self.filter(
            date=date,
            is_active=True
        )
    
    def available_now(self):
        """Get vendors available right now."""
        now = timezone.now()
        current_time = now.time()
        today = now.date()
        
        return self.filter(
            date=today,
            start_time__lte=current_time,
            end_time__gte=current_time,
            is_available=True,
            is_active=True
        )
    
    def emergency_available(self):
        """Get vendors available for emergency calls."""
        return self.filter(
            emergency_available=True,
            is_active=True,
            is_available=True
        )


class VendorAvailability(TenantAwareModel):
    """
    WORKING: VendorAvailability with calendar integration and real-time tracking.
    Manages vendor scheduling, availability windows, and emergency availability.
    """
    # Availability Identification
    availability_id = models.CharField(
        max_length=50,
        unique=True,
        db_index=True,
        help_text="Unique availability identifier"
    )
    
    # Relationships
    vendor = models.ForeignKey(
        VendorProfile,
        on_delete=models.CASCADE,
        related_name='availability_schedule',
        help_text="Vendor for this availability record"
    )
    
    # Date and Time
    date = models.DateField(
        help_text="Date for this availability"
    )
    start_time = models.TimeField(
        help_text="Start time of availability window"
    )
    end_time = models.TimeField(
        help_text="End time of availability window"
    )
    
    # Availability Status
    is_available = models.BooleanField(
        default=True,
        help_text="Whether vendor is available during this window"
    )
    is_booked = models.BooleanField(
        default=False,
        help_text="Whether this time slot is booked"
    )
    emergency_available = models.BooleanField(
        default=False,
        help_text="Whether available for emergency calls"
    )
    
    # Capacity Management
    max_concurrent_jobs = models.PositiveIntegerField(
        default=1,
        help_text="Maximum number of concurrent jobs"
    )
    current_bookings = models.PositiveIntegerField(
        default=0,
        help_text="Current number of bookings for this slot"
    )
    
    # Service Constraints
    service_types = models.JSONField(
        default=list,
        blank=True,
        help_text="Service types available during this window"
    )
    
    # Recurring Schedule
    RECURRENCE_TYPES = [
        ('none', 'One-time'),
        ('daily', 'Daily'),
        ('weekly', 'Weekly'),
        ('monthly', 'Monthly'),
    ]
    recurrence_type = models.CharField(
        max_length=20,
        choices=RECURRENCE_TYPES,
        default='none',
        help_text="Recurrence pattern for this availability"
    )
    recurrence_end_date = models.DateField(
        null=True,
        blank=True,
        help_text="End date for recurring availability"
    )
    
    # Location Information
    work_location = models.CharField(
        max_length=200,
        blank=True,
        help_text="Specific work location for this availability"
    )
    travel_radius_miles = models.PositiveIntegerField(
        null=True,
        blank=True,
        help_text="Travel radius in miles for this availability"
    )
    
    # Pricing Overrides
    special_rate = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal('0.01'))],
        help_text="Special rate for this time slot"
    )
    
    # Status
    is_active = models.BooleanField(
        default=True,
        help_text="Whether availability record is active"
    )
    
    # Notes
    notes = models.TextField(
        blank=True,
        help_text="Additional notes about availability"
    )
    
    # Booking Information (if booked)
    booked_by = models.ForeignKey(
        'users.User',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='vendor_bookings',
        help_text="User who made the booking"
    )
    booking_reference = models.CharField(
        max_length=100,
        blank=True,
        help_text="Reference to booking (work order, etc.)"
    )
    booked_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="When the booking was made"
    )
    
    # Custom manager
    objects = VendorAvailabilityManager()
    
    class Meta:
        db_table = 'vendor_availability'
        verbose_name = 'Vendor Availability'
        verbose_name_plural = 'Vendor Availability'
        ordering = ['date', 'start_time']
        indexes = [
            models.Index(fields=['tenant', 'vendor']),
            models.Index(fields=['availability_id']),
            models.Index(fields=['date', 'start_time', 'end_time']),
            models.Index(fields=['is_available', 'is_booked']),
            models.Index(fields=['emergency_available']),
        ]
        unique_together = [['tenant', 'availability_id']]
    
    def __str__(self):
        """String representation of VendorAvailability."""
        return f"{self.vendor.business_name} - {self.date} {self.start_time}-{self.end_time}"
    
    def save(self, *args, **kwargs):
        """Custom save method with automatic field population."""
        # Generate availability_id if not provided
        if not self.availability_id:
            self.availability_id = f"AVAIL{str(uuid.uuid4())[:8].upper()}"
        
        # Update booking status based on current bookings
        if self.current_bookings >= self.max_concurrent_jobs:
            self.is_booked = True
        elif self.current_bookings == 0:
            self.is_booked = False
        
        super().save(*args, **kwargs)
    
    def clean(self):
        """Validate availability data."""
        super().clean()
        
        # Ensure end time is after start time
        if self.start_time and self.end_time and self.end_time <= self.start_time:
            raise ValidationError("End time must be after start time")
        
        # Ensure recurrence end date is after current date
        if self.recurrence_end_date and self.recurrence_end_date <= self.date:
            raise ValidationError("Recurrence end date must be after availability date")
    
    def get_duration_hours(self):
        """Calculate duration of availability window in hours."""
        if not self.start_time or not self.end_time:
            return 0
        
        start_datetime = timezone.datetime.combine(self.date, self.start_time)
        end_datetime = timezone.datetime.combine(self.date, self.end_time)
        
        # Handle overnight availability (end time next day)
        if self.end_time < self.start_time:
            end_datetime += timedelta(days=1)
        
        duration = end_datetime - start_datetime
        return duration.total_seconds() / 3600
    
    def has_capacity(self):
        """Check if availability slot has remaining capacity."""
        return self.current_bookings < self.max_concurrent_jobs
    
    def remaining_capacity(self):
        """Get remaining capacity for this availability slot."""
        return max(0, self.max_concurrent_jobs - self.current_bookings)
    
    def book_slot(self, user, reference=None):
        """Book this availability slot."""
        if not self.has_capacity():
            raise ValidationError("No remaining capacity for this time slot")
        
        self.current_bookings += 1
        self.booked_by = user
        self.booking_reference = reference or ""
        self.booked_at = timezone.now()
        
        if self.current_bookings >= self.max_concurrent_jobs:
            self.is_booked = True
        
        self.save()
    
    def cancel_booking(self):
        """Cancel booking for this availability slot."""
        if self.current_bookings > 0:
            self.current_bookings -= 1
        
        if self.current_bookings == 0:
            self.is_booked = False
            self.booked_by = None
            self.booking_reference = ""
            self.booked_at = None
        
        self.save()


class VendorTerritoryManager(models.Manager):
    """Custom manager for VendorTerritory model."""
    
    def active(self):
        """Return active territories."""
        return self.filter(is_active=True)
    
    def primary(self):
        """Return primary territories only."""
        return self.filter(is_primary=True, is_active=True)
    
    def by_state(self, state):
        """Filter by state."""
        return self.filter(state__iexact=state)
    
    def by_zip_code(self, zip_code):
        """Filter by ZIP code coverage."""
        return self.filter(
            zip_codes__contains=[zip_code],
            is_active=True
        )


class VendorTerritory(TenantAwareModel):
    """
    WORKING: VendorTerritory for geographic coverage and territory-based assignment.
    Manages vendor service areas with ZIP code mapping and priority levels.
    """
    # Territory Identification
    territory_id = models.CharField(
        max_length=50,
        unique=True,
        db_index=True,
        help_text="Unique territory identifier"
    )
    
    # Relationships
    vendor = models.ForeignKey(
        VendorProfile,
        on_delete=models.CASCADE,
        related_name='territories',
        help_text="Vendor for this territory"
    )
    
    # Territory Definition
    territory_name = models.CharField(
        max_length=200,
        help_text="Name of the territory"
    )
    description = models.TextField(
        blank=True,
        help_text="Description of territory coverage"
    )
    
    # Geographic Coverage
    city = models.CharField(
        max_length=100,
        blank=True,
        help_text="City covered by this territory"
    )
    state = models.CharField(
        max_length=50,
        help_text="State or province"
    )
    zip_codes = models.JSONField(
        default=list,
        help_text="List of ZIP codes covered"
    )
    
    # Territory Boundaries
    center_latitude = models.DecimalField(
        max_digits=10,
        decimal_places=7,
        null=True,
        blank=True,
        help_text="Center latitude for territory"
    )
    center_longitude = models.DecimalField(
        max_digits=10,
        decimal_places=7,
        null=True,
        blank=True,
        help_text="Center longitude for territory"
    )
    radius_miles = models.PositiveIntegerField(
        null=True,
        blank=True,
        help_text="Service radius in miles from center"
    )
    
    # Service Parameters
    is_primary = models.BooleanField(
        default=False,
        help_text="Whether this is vendor's primary territory"
    )
    priority_level = models.PositiveIntegerField(
        default=1,
        validators=[
            MinValueValidator(1),
            MaxValueValidator(10)
        ],
        help_text="Priority level (1=highest, 10=lowest)"
    )
    
    # Service Constraints
    COVERAGE_TYPES = [
        ('full', 'Full Service'),
        ('emergency_only', 'Emergency Only'),
        ('limited', 'Limited Service'),
        ('no_service', 'No Service'),
    ]
    coverage_type = models.CharField(
        max_length=20,
        choices=COVERAGE_TYPES,
        default='full',
        help_text="Type of service coverage"
    )
    
    # Pricing and Charges
    travel_charge_per_mile = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal('0.00'))],
        help_text="Travel charge per mile within territory"
    )
    minimum_service_charge = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal('0.01'))],
        help_text="Minimum service charge for this territory"
    )
    emergency_surcharge = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal('0.00'))],
        help_text="Additional charge for emergency services"
    )
    
    # Service Level Commitments
    standard_response_hours = models.PositiveIntegerField(
        default=24,
        help_text="Standard response time commitment in hours"
    )
    emergency_response_hours = models.PositiveIntegerField(
        default=2,
        help_text="Emergency response time commitment in hours"
    )
    
    # Availability
    AVAILABILITY_PATTERNS = [
        ('24_7', '24/7'),
        ('business_hours', 'Business Hours Only'),
        ('weekdays', 'Weekdays Only'),
        ('weekends', 'Weekends Only'),
        ('custom', 'Custom Schedule'),
    ]
    availability_pattern = models.CharField(
        max_length=20,
        choices=AVAILABILITY_PATTERNS,
        default='business_hours',
        help_text="Availability pattern for this territory"
    )
    
    # Status
    is_active = models.BooleanField(
        default=True,
        help_text="Whether territory is active"
    )
    effective_date = models.DateField(
        default=timezone.now,
        help_text="Date when territory coverage became effective"
    )
    end_date = models.DateField(
        null=True,
        blank=True,
        help_text="End date for territory coverage (if temporary)"
    )
    
    # Notes
    notes = models.TextField(
        blank=True,
        help_text="Additional notes about territory"
    )
    special_instructions = models.TextField(
        blank=True,
        help_text="Special instructions for service in this territory"
    )
    
    # Custom manager
    objects = VendorTerritoryManager()
    
    class Meta:
        db_table = 'vendor_territories'
        verbose_name = 'Vendor Territory'
        verbose_name_plural = 'Vendor Territories'
        ordering = ['vendor__business_name', 'priority_level']
        indexes = [
            models.Index(fields=['tenant', 'vendor']),
            models.Index(fields=['territory_id']),
            models.Index(fields=['state']),
            models.Index(fields=['is_active', 'is_primary']),
            models.Index(fields=['priority_level']),
            models.Index(fields=['coverage_type']),
        ]
        unique_together = [['tenant', 'territory_id']]
    
    def __str__(self):
        """String representation of VendorTerritory."""
        return f"{self.vendor.business_name} - {self.territory_name}"
    
    def save(self, *args, **kwargs):
        """Custom save method with automatic field population."""
        # Generate territory_id if not provided
        if not self.territory_id:
            self.territory_id = f"TERR{str(uuid.uuid4())[:8].upper()}"
        
        super().save(*args, **kwargs)
    
    def clean(self):
        """Validate territory data."""
        super().clean()
        
        # Ensure end date is after effective date
        if self.end_date and self.end_date <= self.effective_date:
            raise ValidationError("End date must be after effective date")
        
        # Validate geographic coordinates
        if self.center_latitude is not None:
            if not (-90 <= float(self.center_latitude) <= 90):
                raise ValidationError("Latitude must be between -90 and 90")
        
        if self.center_longitude is not None:
            if not (-180 <= float(self.center_longitude) <= 180):
                raise ValidationError("Longitude must be between -180 and 180")
    
    def covers_zip_code(self, zip_code):
        """Check if territory covers specified ZIP code."""
        return zip_code in self.zip_codes
    
    def add_zip_code(self, zip_code):
        """Add ZIP code to territory coverage."""
        if zip_code not in self.zip_codes:
            self.zip_codes.append(zip_code)
            self.save()
    
    def remove_zip_code(self, zip_code):
        """Remove ZIP code from territory coverage."""
        if zip_code in self.zip_codes:
            self.zip_codes.remove(zip_code)
            self.save()
    
    def calculate_distance_miles(self, latitude, longitude):
        """Calculate distance in miles from territory center to given coordinates."""
        if not self.center_latitude or not self.center_longitude:
            return None
        
        # Simplified distance calculation (Haversine formula would be more accurate)
        from math import sqrt, pow
        
        lat_diff = float(self.center_latitude) - float(latitude)
        lon_diff = float(self.center_longitude) - float(longitude)
        
        # Rough conversion: 1 degree ≈ 69 miles
        distance = sqrt(pow(lat_diff * 69, 2) + pow(lon_diff * 69, 2))
        return round(distance, 2)
    
    def is_within_radius(self, latitude, longitude):
        """Check if coordinates are within territory radius."""
        if not self.radius_miles:
            return True  # No radius restriction
        
        distance = self.calculate_distance_miles(latitude, longitude)
        if distance is None:
            return True  # Can't calculate distance
        
        return distance <= self.radius_miles
    
    def calculate_travel_cost(self, distance_miles):
        """Calculate travel cost for given distance."""
        if not self.travel_charge_per_mile:
            return Decimal('0.00')
        
        travel_cost = Decimal(str(distance_miles)) * self.travel_charge_per_mile
        
        # Apply minimum service charge if specified
        if self.minimum_service_charge and travel_cost < self.minimum_service_charge:
            travel_cost = self.minimum_service_charge
        
        return travel_cost
    
    def is_currently_active(self):
        """Check if territory is currently active."""
        if not self.is_active:
            return False
        
        today = timezone.now().date()
        if today < self.effective_date:
            return False
        
        if self.end_date and today > self.end_date:
            return False
        
        return True
