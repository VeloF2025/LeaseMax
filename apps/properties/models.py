"""
Property and Unit models for LeaseMax - TDD GREEN Phase
Comprehensive property management with multi-tenancy support.
"""

from decimal import Decimal
from django.db import models
from django.core.validators import MinValueValidator, MaxValueValidator, RegexValidator
from django.core.exceptions import ValidationError
# GIS support disabled for Windows development environment
HAS_GIS = False
Point = None
from django.utils import timezone
from apps.core.models import TenantAwareModel
import uuid


class PropertyManager(models.Manager):
    """Custom manager for Property model with tenant-aware filtering and Phase 2 features."""
    
    def active(self):
        """Return only active properties."""
        return self.filter(status='active')
    
    def for_tenant(self, tenant):
        """Return properties for specific tenant."""
        return self.filter(tenant=tenant)
    
    # 🟢 Phase 2: Advanced Property Management Features
    
    def search(self, query):
        """Search properties by name, address, or description."""
        return self.filter(
            models.Q(name__icontains=query) |
            models.Q(street_address__icontains=query) |
            models.Q(city__icontains=query) |
            models.Q(description__icontains=query)
        )
    
    def filter_by_type(self, property_type):
        """Filter properties by type."""
        return self.filter(property_type=property_type)
    
    def filter_by_location(self, city=None, state=None, zip_code=None):
        """Filter properties by location parameters."""
        queryset = self.all()
        if city:
            queryset = queryset.filter(city__icontains=city)
        if state:
            queryset = queryset.filter(state__icontains=state)
        if zip_code:
            queryset = queryset.filter(zip_code=zip_code)
        return queryset
    
    def filter_by_year_range(self, min_year, max_year):
        """Filter properties by year built range."""
        return self.filter(year_built__gte=min_year, year_built__lte=max_year)
    
    def filter_by_unit_count_range(self, min_units, max_units):
        """Filter properties by unit count range."""
        return self.filter(total_units__gte=min_units, total_units__lte=max_units)
    
    def get_tenant_occupancy_report(self, tenant):
        """Generate tenant-wide occupancy report."""
        properties = self.filter(tenant=tenant)
        
        total_properties = properties.count()
        total_units = sum(prop.total_units for prop in properties)
        occupied_units = sum(prop.get_occupied_units() for prop in properties)
        vacant_units = total_units - occupied_units
        
        overall_occupancy_rate = round((occupied_units / total_units * 100), 2) if total_units > 0 else 0
        
        property_details = []
        for prop in properties:
            property_details.append({
                'property_name': prop.name,
                'occupancy_rate': prop.get_occupancy_rate(),
                'units': prop.total_units
            })
        
        return {
            'total_properties': total_properties,
            'total_units': total_units,
            'occupied_units': occupied_units,
            'vacant_units': vacant_units,
            'overall_occupancy_rate': overall_occupancy_rate,
            'properties': property_details
        }


class Property(TenantAwareModel):
    """
    🟢 WORKING: Property model representing a real estate property.
    Includes comprehensive property details, financial information, and tenant scoping.
    """
    # Property Identification
    property_id = models.CharField(
        max_length=50, 
        unique=True, 
        db_index=True,
        help_text="Unique property identifier"
    )
    name = models.CharField(
        max_length=200,
        help_text="Property name or title"
    )
    
    # Property Classification
    PROPERTY_TYPES = [
        ('apartment', 'Apartment Complex'),
        ('house', 'Single Family House'),
        ('condo', 'Condominium'),
        ('townhouse', 'Townhouse'),
        ('commercial', 'Commercial Property'),
    ]
    property_type = models.CharField(
        max_length=20,
        choices=PROPERTY_TYPES,
        help_text="Type of property"
    )
    
    STATUS_CHOICES = [
        ('active', 'Active'),
        ('inactive', 'Inactive'),
        ('under_construction', 'Under Construction'),
        ('sold', 'Sold'),
    ]
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='active',
        help_text="Current property status"
    )
    
    # Address Information
    street_address = models.CharField(
        max_length=255,
        help_text="Street address"
    )
    city = models.CharField(
        max_length=100,
        help_text="City"
    )
    state = models.CharField(
        max_length=50,
        help_text="State or province"
    )
    zip_code = models.CharField(
        max_length=20,
        validators=[
            RegexValidator(
                regex=r'^\d{5}(-\d{4})?$',
                message='Enter a valid ZIP code (e.g., 12345 or 12345-6789)'
            )
        ],
        help_text="ZIP or postal code"
    )
    country = models.CharField(
        max_length=50,
        default='USA',
        help_text="Country"
    )
    
    # Geographic Location
    latitude = models.DecimalField(
        max_digits=10,
        decimal_places=7,
        null=True,
        blank=True,
        validators=[
            MinValueValidator(Decimal('-90.0')),
            MaxValueValidator(Decimal('90.0'))
        ],
        help_text="Latitude coordinate"
    )
    longitude = models.DecimalField(
        max_digits=10,
        decimal_places=7,
        null=True,
        blank=True,
        validators=[
            MinValueValidator(Decimal('-180.0')),
            MaxValueValidator(Decimal('180.0'))
        ],
        help_text="Longitude coordinate"
    )
    # Store location as text (GIS requires GDAL which is not available on Windows dev environment)
    location = models.TextField(
        null=True,
        blank=True,
        help_text="Geographic point location (stored as WKT text)"
    )
    
    # Financial Information
    purchase_price = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal('0.01'))],
        help_text="Original purchase price"
    )
    market_value = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal('0.01'))],
        help_text="Current market value"
    )
    
    # Property Details
    year_built = models.PositiveIntegerField(
        validators=[
            MinValueValidator(1850),
            MaxValueValidator(timezone.now().year + 5)  # Allow some future construction
        ],
        help_text="Year the property was built"
    )
    total_units = models.PositiveIntegerField(
        default=1,
        validators=[MinValueValidator(1)],
        help_text="Total number of units in the property"
    )
    total_square_feet = models.PositiveIntegerField(
        validators=[MinValueValidator(100)],
        help_text="Total square footage"
    )
    lot_size = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal('0.01'))],
        help_text="Lot size in square feet"
    )
    
    # Property Manager Assignment
    property_manager = models.ForeignKey(
        'users.User',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='managed_properties',
        help_text="Assigned property manager"
    )
    
    # Amenities and Features (JSON field for flexibility)
    amenities = models.JSONField(
        default=list,
        blank=True,
        help_text="List of property amenities"
    )
    
    # Additional Information
    description = models.TextField(
        blank=True,
        help_text="Property description"
    )
    notes = models.TextField(
        blank=True,
        help_text="Internal notes"
    )
    
    # Custom manager
    objects = PropertyManager()
    
    class Meta:
        db_table = 'properties'
        verbose_name = 'Property'
        verbose_name_plural = 'Properties'
        ordering = ['name']
        indexes = [
            models.Index(fields=['tenant', 'status']),
            models.Index(fields=['tenant', 'property_type']),
            models.Index(fields=['property_id']),
            models.Index(fields=['zip_code']),
        ]
        unique_together = [['tenant', 'property_id']]
    
    def __str__(self):
        """String representation of Property."""
        return f"{self.name} - {self.city}, {self.state}"
    
    def save(self, *args, **kwargs):
        """Custom save method with validation and automatic field population."""
        # Generate property_id if not provided
        if not self.property_id:
            self.property_id = f"PROP{str(uuid.uuid4())[:8].upper()}"
        
        # Set location point from lat/lng if provided and GIS is available
        if self.latitude and self.longitude and HAS_GIS and Point:
            self.location = Point(float(self.longitude), float(self.latitude))
        elif self.latitude and self.longitude:
            # Fallback: store as text
            self.location = f"POINT({float(self.longitude)} {float(self.latitude)})"
        
        # Validate year_built is not in the future (beyond construction allowance)
        current_year = timezone.now().year
        if self.year_built > current_year + 5:
            raise ValidationError(f"Year built cannot be more than 5 years in the future (current: {current_year})")
        
        super().save(*args, **kwargs)
    
    def clean(self):
        """Model validation."""
        super().clean()
        
        # Validate purchase_price and market_value are positive
        if self.purchase_price and self.purchase_price <= 0:
            raise ValidationError({'purchase_price': 'Purchase price must be positive'})
        
        if self.market_value and self.market_value <= 0:
            raise ValidationError({'market_value': 'Market value must be positive'})
        
        # Validate year_built
        current_year = timezone.now().year
        if self.year_built < 1850:
            raise ValidationError({'year_built': 'Year built cannot be before 1850'})
        if self.year_built > current_year + 5:
            raise ValidationError({'year_built': f'Year built cannot be more than 5 years in the future'})
    
    @property
    def full_address(self):
        """Return formatted full address."""
        return f"{self.street_address}, {self.city}, {self.state} {self.zip_code}"
    
    @property
    def is_multi_unit(self):
        """Check if property has multiple units."""
        return self.total_units > 1
    
    def get_vacant_units(self):
        """Return count of vacant units."""
        return self.units.filter(status='vacant').count()
    
    def get_occupied_units(self):
        """Return count of occupied units."""
        return self.units.filter(status='occupied').count()
    
    def get_occupancy_rate(self):
        """Calculate occupancy rate as percentage."""
        if self.total_units == 0:
            return 0
        occupied = self.get_occupied_units()
        return round((occupied / self.total_units) * 100, 2)
    
    # 🟢 Phase 2: Advanced Property Management Features
    
    def get_available_units(self):
        """Return queryset of available units for lease."""
        return self.units.filter(status__in=['vacant', 'pending_lease'])
    
    def get_maintenance_units(self):
        """Return queryset of units under maintenance."""
        return self.units.filter(status='maintenance')
    
    def get_units_available_now(self):
        """Return units available right now."""
        from django.utils import timezone
        today = timezone.now().date()
        return self.units.filter(
            status__in=['vacant', 'pending_lease']
        ).filter(
            models.Q(available_date__isnull=True) | 
            models.Q(available_date__lte=today)
        )
    
    def get_units_available_on(self, target_date):
        """Return units that will be available on a specific date."""
        return self.units.filter(
            status__in=['vacant', 'pending_lease']
        ).filter(
            models.Q(available_date__isnull=True) | 
            models.Q(available_date__lte=target_date)
        )
    
    def get_occupancy_summary(self):
        """Generate detailed occupancy summary for this property."""
        total_units = self.total_units
        occupied_units = self.get_occupied_units()
        vacant_units = self.get_vacant_units()
        maintenance_units = self.units.filter(status='maintenance').count()
        
        occupancy_rate = round((occupied_units / total_units * 100), 2) if total_units > 0 else 0
        vacancy_rate = round((vacant_units / total_units * 100), 2) if total_units > 0 else 0
        
        return {
            'total_units': total_units,
            'occupied_units': occupied_units,
            'vacant_units': vacant_units,
            'maintenance_units': maintenance_units,
            'occupancy_rate': occupancy_rate,
            'vacancy_rate': vacancy_rate
        }
    
    def create_occupancy_snapshot(self):
        """Create an occupancy snapshot for historical tracking."""
        from django.utils import timezone
        
        return OccupancySnapshot.objects.create(
            property_ref=self,
            snapshot_date=timezone.now().date(),
            total_units=self.total_units,
            occupied_units=self.get_occupied_units(),
            vacant_units=self.get_vacant_units(),
            maintenance_units=self.units.filter(status='maintenance').count(),
            occupancy_rate=self.get_occupancy_rate()
        )
    
    def assign_amenity(self, amenity):
        """Assign an amenity to this property."""
        assignment, created = PropertyAmenityAssignment.objects.get_or_create(
            property_ref=self,
            amenity=amenity
        )
        return assignment
    
    def get_amenities(self):
        """Get all amenities assigned to this property."""
        return PropertyAmenity.objects.filter(
            property_assignments__property_ref=self
        )


class UnitManager(models.Manager):
    """Custom manager for Unit model with status-based filtering and Phase 2 bulk operations."""
    
    def vacant(self):
        """Return only vacant units."""
        return self.filter(status='vacant')
    
    def occupied(self):
        """Return only occupied units."""
        return self.filter(status='occupied')
    
    def available(self):
        """Return units available for lease (vacant or pending_lease)."""
        return self.filter(status__in=['vacant', 'pending_lease'])
    
    # 🟢 Phase 2: Bulk Operations
    
    def bulk_update_status(self, unit_ids, new_status):
        """Bulk update status for multiple units."""
        if not unit_ids:
            return 0
        
        return self.filter(id__in=unit_ids).update(status=new_status)
    
    def bulk_rent_increase(self, unit_ids, increase_amount):
        """Bulk rent increase by fixed amount."""
        if not unit_ids:
            return 0
        
        from django.db.models import F
        return self.filter(id__in=unit_ids).update(
            base_rent=F('base_rent') + increase_amount
        )
    
    def bulk_rent_increase_percentage(self, unit_ids, percentage):
        """Bulk rent increase by percentage."""
        if not unit_ids:
            return 0
        
        from django.db.models import F
        from decimal import Decimal
        multiplier = Decimal('1') + (percentage / Decimal('100'))
        return self.filter(id__in=unit_ids).update(
            base_rent=F('base_rent') * multiplier
        )
    
    def bulk_update_available_date(self, unit_ids, available_date):
        """Bulk update available date for multiple units."""
        if not unit_ids:
            return 0
        
        return self.filter(id__in=unit_ids).update(available_date=available_date)
    
    def bulk_assign_amenity(self, unit_ids, amenity):
        """Bulk assign amenity to multiple units."""
        if not unit_ids:
            return 0
        
        assignments_created = 0
        
        for unit_id in unit_ids:
            try:
                unit = self.get(id=unit_id)
                assignment, created = UnitAmenityAssignment.objects.get_or_create(
                    unit=unit,
                    amenity=amenity
                )
                if created:
                    assignments_created += 1
            except self.model.DoesNotExist:
                continue
        
        return assignments_created


class Unit(models.Model):
    """
    🟢 WORKING: Unit model representing individual rental units within properties.
    Includes detailed unit specifications, rental terms, and features.
    """
    # Unit Identification
    unit_id = models.CharField(
        max_length=50,
        unique=True,
        db_index=True,
        help_text="Unique unit identifier"
    )
    property_ref = models.ForeignKey(
        Property,
        on_delete=models.CASCADE,
        related_name='units',
        help_text="Property this unit belongs to"
    )
    unit_number = models.CharField(
        max_length=50,
        help_text="Unit number or identifier within the property"
    )
    
    # Unit Classification
    UNIT_TYPES = [
        ('studio', 'Studio'),
        ('1br1ba', '1 Bedroom, 1 Bathroom'),
        ('2br1ba', '2 Bedrooms, 1 Bathroom'),
        ('2br2ba', '2 Bedrooms, 2 Bathrooms'),
        ('3br2ba', '3 Bedrooms, 2 Bathrooms'),
        ('3br3ba', '3 Bedrooms, 3 Bathrooms'),
        ('4br3ba', '4+ Bedrooms, 3+ Bathrooms'),
    ]
    unit_type = models.CharField(
        max_length=20,
        choices=UNIT_TYPES,
        help_text="Unit type/configuration"
    )
    
    STATUS_CHOICES = [
        ('vacant', 'Vacant'),
        ('occupied', 'Occupied'),
        ('maintenance', 'Under Maintenance'),
        ('pending_lease', 'Pending Lease'),
    ]
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='vacant',
        help_text="Current unit status"
    )
    
    # Unit Specifications
    bedrooms = models.PositiveIntegerField(
        validators=[MinValueValidator(0), MaxValueValidator(10)],
        help_text="Number of bedrooms"
    )
    bathrooms = models.PositiveIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(10)],
        help_text="Number of bathrooms"
    )
    square_feet = models.PositiveIntegerField(
        validators=[MinValueValidator(100)],
        help_text="Unit square footage"
    )
    floor_number = models.PositiveIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(100)],
        help_text="Floor number"
    )
    
    # Rental Information
    base_rent = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))],
        help_text="Monthly base rent amount"
    )
    security_deposit = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.00'))],
        default=Decimal('0.00'),
        help_text="Required security deposit"
    )
    pet_deposit = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.00'))],
        default=Decimal('0.00'),
        help_text="Pet deposit if pets are allowed"
    )
    
    # Availability
    available_date = models.DateField(
        null=True,
        blank=True,
        help_text="Date when unit becomes available"
    )
    
    # Features and Amenities
    has_balcony = models.BooleanField(
        default=False,
        help_text="Unit has balcony/patio"
    )
    has_parking = models.BooleanField(
        default=False,
        help_text="Parking space included"
    )
    parking_spaces = models.PositiveIntegerField(
        default=0,
        validators=[MinValueValidator(0), MaxValueValidator(5)],
        help_text="Number of parking spaces"
    )
    has_storage = models.BooleanField(
        default=False,
        help_text="Storage space included"
    )
    pets_allowed = models.BooleanField(
        default=False,
        help_text="Pets are allowed in this unit"
    )
    
    # Unit-specific amenities (JSON field for flexibility)
    amenities = models.JSONField(
        default=list,
        blank=True,
        help_text="List of unit-specific amenities"
    )
    
    # Additional Information
    description = models.TextField(
        blank=True,
        help_text="Unit description"
    )
    notes = models.TextField(
        blank=True,
        help_text="Internal notes"
    )
    
    # Timestamps
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    # Custom manager
    objects = UnitManager()
    
    class Meta:
        db_table = 'units'
        verbose_name = 'Unit'
        verbose_name_plural = 'Units'
        ordering = ['property_ref', 'unit_number']
        indexes = [
            models.Index(fields=['property_ref', 'status']),
            models.Index(fields=['property_ref', 'unit_type']),
            models.Index(fields=['unit_id']),
            models.Index(fields=['status']),
            models.Index(fields=['available_date']),
        ]
        unique_together = [['property_ref', 'unit_number']]
    
    def __str__(self):
        """String representation of Unit."""
        return f"{self.property_ref.name} - {self.unit_number}"
    
    def save(self, *args, **kwargs):
        """Custom save method with validation and automatic field population."""
        # Generate unit_id if not provided
        if not self.unit_id:
            self.unit_id = f"UNIT{str(uuid.uuid4())[:8].upper()}"
        
        super().save(*args, **kwargs)
    
    def clean(self):
        """Model validation."""
        super().clean()
        
        # Validate financial fields are positive
        if self.base_rent <= 0:
            raise ValidationError({'base_rent': 'Base rent must be positive'})
        
        if self.security_deposit < 0:
            raise ValidationError({'security_deposit': 'Security deposit cannot be negative'})
        
        if self.pet_deposit < 0:
            raise ValidationError({'pet_deposit': 'Pet deposit cannot be negative'})
        
        # Validate bedroom/bathroom counts
        if self.bedrooms < 0:
            raise ValidationError({'bedrooms': 'Bedrooms cannot be negative'})
        
        if self.bathrooms < 1:
            raise ValidationError({'bathrooms': 'Must have at least 1 bathroom'})
        
        # Validate floor number
        if self.floor_number <= 0:
            raise ValidationError({'floor_number': 'Floor number must be positive'})
        
        # Validate square feet minimum
        if self.square_feet < 100:
            raise ValidationError({'square_feet': 'Square feet must be at least 100'})
        
        # Validate parking logic
        if not self.has_parking and self.parking_spaces > 0:
            raise ValidationError({
                'parking_spaces': 'Parking spaces must be 0 if parking is not available'
            })
        
        # Validate pet deposit logic
        if not self.pets_allowed and self.pet_deposit > 0:
            raise ValidationError({
                'pet_deposit': 'Pet deposit must be 0 if pets are not allowed'
            })
    
    @property
    def is_available(self):
        """Check if unit is available for lease."""
        return self.status in ['vacant', 'pending_lease']
    
    @property
    def monthly_total(self):
        """Calculate total monthly cost including base rent."""
        # NOTE: This is basic calculation, could include utilities, etc.
        return self.base_rent
    
    def get_current_lease(self):
        """Get the current active lease for this unit."""
        from apps.leases.models import Lease  # Import here to avoid circular imports
        return Lease.objects.filter(
            unit=self,
            status='active'
        ).first()
    
    def is_occupied(self):
        """Check if unit is currently occupied."""
        return self.status == 'occupied'
    
    # 🟢 Phase 2: Unit Amenity Management
    
    def get_amenities(self):
        """Get all amenities assigned to this unit."""
        return PropertyAmenity.objects.filter(
            unit_assignments__unit=self
        )


# 🟢 Phase 2: Amenity Management Models

class PropertyAmenityManager(models.Manager):
    """Custom manager for PropertyAmenity model."""
    
    def filter_by_category(self, category):
        """Filter amenities by category."""
        return self.filter(category=category)
    
    def active(self):
        """Return only active amenities."""
        return self.filter(is_active=True)


class PropertyAmenity(TenantAwareModel):
    """
    🟢 WORKING: PropertyAmenity model for managing property and unit amenities.
    Supports categorization and tenant isolation.
    """
    # Amenity Identification
    amenity_id = models.CharField(
        max_length=50,
        unique=True,
        db_index=True,
        help_text="Unique amenity identifier"
    )
    
    # Basic Information
    name = models.CharField(
        max_length=100,
        help_text="Amenity name"
    )
    
    CATEGORY_CHOICES = [
        ('recreation', 'Recreation'),
        ('fitness', 'Fitness'),
        ('parking', 'Parking'),
        ('storage', 'Storage'),
        ('outdoor', 'Outdoor'),
        ('security', 'Security'),
        ('utilities', 'Utilities'),
        ('convenience', 'Convenience'),
        ('appliances', 'Appliances'),
        ('other', 'Other'),
    ]
    category = models.CharField(
        max_length=20,
        choices=CATEGORY_CHOICES,
        default='other',
        help_text="Amenity category"
    )
    
    description = models.TextField(
        blank=True,
        help_text="Amenity description"
    )
    
    # Status
    is_active = models.BooleanField(
        default=True,
        help_text="Whether amenity is active and available for assignment"
    )
    
    # Additional Details
    cost_impact = models.DecimalField(
        max_digits=8,
        decimal_places=2,
        default=Decimal('0.00'),
        validators=[MinValueValidator(Decimal('0.00'))],
        help_text="Additional cost impact (monthly)"
    )
    
    # Custom manager
    objects = PropertyAmenityManager()
    
    class Meta:
        db_table = 'property_amenities'
        verbose_name = 'Property Amenity'
        verbose_name_plural = 'Property Amenities'
        ordering = ['category', 'name']
        indexes = [
            models.Index(fields=['tenant', 'category']),
            models.Index(fields=['tenant', 'is_active']),
            models.Index(fields=['amenity_id']),
        ]
        unique_together = [['tenant', 'amenity_id']]
    
    def __str__(self):
        """String representation of PropertyAmenity."""
        return f"{self.name} ({self.get_category_display()})"
    
    def save(self, *args, **kwargs):
        """Custom save method with automatic field population."""
        # Generate amenity_id if not provided
        if not self.amenity_id:
            self.amenity_id = f"AMN{str(uuid.uuid4())[:8].upper()}"
        
        super().save(*args, **kwargs)


class PropertyAmenityAssignment(models.Model):
    """
    🟢 WORKING: Assignment of amenities to properties.
    Links PropertyAmenity to Property with additional metadata.
    """
    # Relationships
    property_ref = models.ForeignKey(
        Property,
        on_delete=models.CASCADE,
        related_name='amenity_assignments',
        help_text="Property receiving the amenity"
    )
    amenity = models.ForeignKey(
        PropertyAmenity,
        on_delete=models.CASCADE,
        related_name='property_assignments',
        help_text="Amenity being assigned"
    )
    
    # Assignment Details
    assigned_date = models.DateField(
        auto_now_add=True,
        help_text="Date amenity was assigned"
    )
    notes = models.TextField(
        blank=True,
        help_text="Assignment notes or special instructions"
    )
    
    # Status
    is_active = models.BooleanField(
        default=True,
        help_text="Whether this assignment is currently active"
    )
    
    # Timestamps
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = 'property_amenity_assignments'
        verbose_name = 'Property Amenity Assignment'
        verbose_name_plural = 'Property Amenity Assignments'
        unique_together = [['property_ref', 'amenity']]
        indexes = [
            models.Index(fields=['property_ref', 'is_active']),
            models.Index(fields=['amenity', 'is_active']),
        ]
    
    def __str__(self):
        """String representation of PropertyAmenityAssignment."""
        return f"{self.property_ref.name} - {self.amenity.name}"


class UnitAmenityAssignment(models.Model):
    """
    🟢 WORKING: Assignment of amenities to specific units.
    Links PropertyAmenity to Unit with additional metadata.
    """
    # Relationships
    unit = models.ForeignKey(
        Unit,
        on_delete=models.CASCADE,
        related_name='amenity_assignments',
        help_text="Unit receiving the amenity"
    )
    amenity = models.ForeignKey(
        PropertyAmenity,
        on_delete=models.CASCADE,
        related_name='unit_assignments',
        help_text="Amenity being assigned"
    )
    
    # Assignment Details
    assigned_date = models.DateField(
        auto_now_add=True,
        help_text="Date amenity was assigned"
    )
    notes = models.TextField(
        blank=True,
        help_text="Assignment notes or special instructions"
    )
    
    # Status
    is_active = models.BooleanField(
        default=True,
        help_text="Whether this assignment is currently active"
    )
    
    # Timestamps
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = 'unit_amenity_assignments'
        verbose_name = 'Unit Amenity Assignment'
        verbose_name_plural = 'Unit Amenity Assignments'
        unique_together = [['unit', 'amenity']]
        indexes = [
            models.Index(fields=['unit', 'is_active']),
            models.Index(fields=['amenity', 'is_active']),
        ]
    
    def __str__(self):
        """String representation of UnitAmenityAssignment."""
        return f"{self.unit} - {self.amenity.name}"


# 🟢 Phase 2: Occupancy Tracking Models

class OccupancySnapshot(models.Model):
    """
    🟢 WORKING: Historical occupancy tracking for properties.
    Stores daily snapshots of occupancy data for reporting and analytics.
    """
    # Relationship
    property_ref = models.ForeignKey(
        Property,
        on_delete=models.CASCADE,
        related_name='occupancy_snapshots',
        help_text="Property for this occupancy snapshot"
    )
    
    # Snapshot Data
    snapshot_date = models.DateField(
        help_text="Date of this occupancy snapshot"
    )
    total_units = models.PositiveIntegerField(
        help_text="Total units in property on this date"
    )
    occupied_units = models.PositiveIntegerField(
        help_text="Number of occupied units on this date"
    )
    vacant_units = models.PositiveIntegerField(
        help_text="Number of vacant units on this date"
    )
    maintenance_units = models.PositiveIntegerField(
        default=0,
        help_text="Number of units under maintenance on this date"
    )
    
    # Calculated Fields
    occupancy_rate = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        help_text="Occupancy rate as percentage"
    )
    
    # Timestamps
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        db_table = 'occupancy_snapshots'
        verbose_name = 'Occupancy Snapshot'
        verbose_name_plural = 'Occupancy Snapshots'
        ordering = ['-snapshot_date', 'property_ref']
        indexes = [
            models.Index(fields=['property_ref', 'snapshot_date']),
            models.Index(fields=['snapshot_date']),
        ]
        unique_together = [['property_ref', 'snapshot_date']]
    
    def __str__(self):
        """String representation of OccupancySnapshot."""
        return f"{self.property_ref.name} - {self.snapshot_date} ({self.occupancy_rate}% occupied)"