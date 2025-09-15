"""
Field Service Management System Models for LeaseMax - Phase 4
Comprehensive field service management with GPS tracking, route optimization,
emergency dispatch, and offline synchronization capabilities.
"""

from decimal import Decimal
from datetime import timedelta
from django.db import models
from django.core.validators import MinValueValidator, MaxValueValidator
from django.core.exceptions import ValidationError
from django.utils import timezone
from apps.core.models import TenantAwareModel, BaseModel
import uuid
import json
import math


class FieldServiceTechnicianManager(models.Manager):
    """Custom manager for FieldServiceTechnician model."""
    
    def active(self):
        """Return active technicians."""
        return self.filter(is_active=True)
    
    def available(self):
        """Return available technicians."""
        return self.filter(is_active=True, is_available=True)
    
    def by_territory(self, territory):
        """Return technicians assigned to specific territory."""
        return self.filter(territories=territory)
    
    def with_skill(self, skill):
        """Return technicians with specific skill."""
        return self.filter(skills__icontains=skill)


class FieldServiceTechnician(TenantAwareModel):
    """
    🟢 WORKING: FieldServiceTechnician model for managing field technicians.
    Includes GPS tracking, skills management, and availability tracking.
    """
    # Technician Identification
    technician_id = models.CharField(
        max_length=50,
        unique=True,
        db_index=True,
        help_text="Unique technician identifier"
    )
    
    # User Relationship
    user = models.OneToOneField(
        'users.User',
        on_delete=models.CASCADE,
        related_name='technician_profile',
        help_text="Associated user account"
    )
    
    # Skills and Certifications
    skills = models.JSONField(
        default=list,
        help_text="List of technician skills and certifications"
    )
    skill_levels = models.JSONField(
        default=dict,
        help_text="Skill levels mapping (skill: level)"
    )
    
    # Availability and Status
    is_active = models.BooleanField(
        default=True,
        help_text="Whether technician is active"
    )
    is_available = models.BooleanField(
        default=True,
        help_text="Whether technician is currently available"
    )
    current_status = models.CharField(
        max_length=20,
        choices=[
            ('available', 'Available'),
            ('on_route', 'On Route'),
            ('on_site', 'On Site'),
            ('break', 'On Break'),
            ('offline', 'Offline'),
        ],
        default='offline',
        help_text="Current technician status"
    )
    
    # Location Tracking (latitude/longitude instead of GIS Point)
    current_latitude = models.DecimalField(
        max_digits=10,
        decimal_places=8,
        null=True,
        blank=True,
        validators=[
            MinValueValidator(Decimal('-90.0')),
            MaxValueValidator(Decimal('90.0'))
        ],
        help_text="Current GPS latitude (-90 to 90)"
    )
    current_longitude = models.DecimalField(
        max_digits=11,
        decimal_places=8,
        null=True,
        blank=True,
        validators=[
            MinValueValidator(Decimal('-180.0')),
            MaxValueValidator(Decimal('180.0'))
        ],
        help_text="Current GPS longitude (-180 to 180)"
    )
    last_location_update = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Timestamp of last location update"
    )
    location_accuracy = models.FloatField(
        null=True,
        blank=True,
        help_text="GPS accuracy in meters"
    )
    
    # Work Capacity
    daily_capacity_hours = models.DecimalField(
        max_digits=4,
        decimal_places=2,
        default=Decimal('8.00'),
        validators=[MinValueValidator(Decimal('0.01'))],
        help_text="Daily work capacity in hours"
    )
    weekly_capacity_hours = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        default=Decimal('40.00'),
        validators=[MinValueValidator(Decimal('0.01'))],
        help_text="Weekly work capacity in hours"
    )
    
    # Performance Metrics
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
    total_completed_jobs = models.PositiveIntegerField(
        default=0,
        help_text="Total number of completed jobs"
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
    
    # Emergency Response
    emergency_capable = models.BooleanField(
        default=False,
        help_text="Whether technician can handle emergency calls"
    )
    emergency_response_radius = models.IntegerField(
        null=True,
        blank=True,
        help_text="Emergency response radius in kilometers"
    )
    
    # Work Schedule
    work_schedule = models.JSONField(
        default=dict,
        help_text="Weekly work schedule (day: {start: time, end: time})"
    )
    timezone = models.CharField(
        max_length=50,
        default='UTC',
        help_text="Technician timezone"
    )
    
    # Equipment and Tools
    equipment_list = models.JSONField(
        default=list,
        help_text="List of equipment and tools assigned"
    )
    vehicle_info = models.JSONField(
        default=dict,
        help_text="Vehicle information and tracking"
    )
    
    # Custom manager
    objects = FieldServiceTechnicianManager()
    
    class Meta:
        db_table = 'field_service_technicians'
        verbose_name = 'Field Service Technician'
        verbose_name_plural = 'Field Service Technicians'
        ordering = ['user__first_name', 'user__last_name']
        indexes = [
            models.Index(fields=['tenant', 'is_active']),
            models.Index(fields=['tenant', 'is_available']),
            models.Index(fields=['tenant', 'current_status']),
            models.Index(fields=['technician_id']),
            models.Index(fields=['emergency_capable']),
        ]
        unique_together = [['tenant', 'technician_id']]
    
    def __str__(self):
        """String representation of FieldServiceTechnician."""
        return f"{self.user.get_full_name()} ({self.technician_id})"
    
    def save(self, *args, **kwargs):
        """Custom save method with automatic field population."""
        if not self.technician_id:
            self.technician_id = f"TECH{str(uuid.uuid4())[:8].upper()}"
        super().save(*args, **kwargs)
    
    def update_location(self, latitude: float, longitude: float, accuracy: float = None):
        """Update technician's current location."""
        self.current_latitude = Decimal(str(latitude))
        self.current_longitude = Decimal(str(longitude))
        self.last_location_update = timezone.now()
        if accuracy:
            self.location_accuracy = accuracy
        self.save(update_fields=['current_latitude', 'current_longitude', 'last_location_update', 'location_accuracy'])
    
    def is_location_accurate(self, required_accuracy: float = 50.0) -> bool:
        """Check if current location meets accuracy requirements."""
        return (self.location_accuracy is not None and 
                self.location_accuracy <= required_accuracy)
    
    def get_distance_to(self, latitude: float, longitude: float) -> float:
        """Calculate distance to coordinates in meters using Haversine formula."""
        if not self.current_latitude or not self.current_longitude:
            return None
        
        # Convert to float for calculations
        lat1 = float(self.current_latitude)
        lon1 = float(self.current_longitude)
        lat2 = float(latitude)
        lon2 = float(longitude)
        
        # Haversine formula
        R = 6371000  # Earth's radius in meters
        phi1 = math.radians(lat1)
        phi2 = math.radians(lat2)
        delta_phi = math.radians(lat2 - lat1)
        delta_lambda = math.radians(lon2 - lon1)
        
        a = (math.sin(delta_phi / 2) * math.sin(delta_phi / 2) +
             math.cos(phi1) * math.cos(phi2) *
             math.sin(delta_lambda / 2) * math.sin(delta_lambda / 2))
        c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
        
        return R * c
    
    def has_skill(self, skill: str) -> bool:
        """Check if technician has specific skill."""
        return skill in self.skills
    
    def get_skill_level(self, skill: str) -> int:
        """Get skill level for specific skill (1-5 scale)."""
        return self.skill_levels.get(skill, 0)


class ServiceTerritoryManager(models.Manager):
    """Custom manager for ServiceTerritory model."""
    
    def active(self):
        """Return active territories."""
        return self.filter(is_active=True)
    
    def containing_point(self, latitude: float, longitude: float):
        """Return territories containing the given coordinates."""
        # This would need to be implemented based on specific boundary logic
        # For now, return all territories (could be enhanced with proper boundary checking)
        return self.all()


class ServiceTerritory(TenantAwareModel):
    """
    🟢 WORKING: ServiceTerritory model for geographic assignment areas.
    Manages technician territories and service boundaries.
    """
    # Territory Identification
    territory_id = models.CharField(
        max_length=50,
        unique=True,
        db_index=True,
        help_text="Unique territory identifier"
    )
    
    # Basic Information
    name = models.CharField(
        max_length=100,
        help_text="Territory name"
    )
    description = models.TextField(
        blank=True,
        help_text="Territory description"
    )
    
    # Geographic Boundary (JSON-based coordinates instead of GIS Polygon)
    boundary_coordinates = models.JSONField(
        default=list,
        help_text="Geographic boundary coordinates as list of [lat, lng] pairs"
    )
    center_latitude = models.DecimalField(
        max_digits=10,
        decimal_places=8,
        null=True,
        blank=True,
        validators=[
            MinValueValidator(Decimal('-90.0')),
            MaxValueValidator(Decimal('90.0'))
        ],
        help_text="Center point latitude (-90 to 90)"
    )
    center_longitude = models.DecimalField(
        max_digits=11,
        decimal_places=8,
        null=True,
        blank=True,
        validators=[
            MinValueValidator(Decimal('-180.0')),
            MaxValueValidator(Decimal('180.0'))
        ],
        help_text="Center point longitude (-180 to 180)"
    )
    
    # Territory Properties
    priority_level = models.IntegerField(
        default=1,
        validators=[MinValueValidator(1), MaxValueValidator(5)],
        help_text="Territory priority level (1=highest, 5=lowest)"
    )
    service_level = models.CharField(
        max_length=20,
        choices=[
            ('standard', 'Standard'),
            ('premium', 'Premium'),
            ('emergency', 'Emergency Only'),
        ],
        default='standard',
        help_text="Service level for this territory"
    )
    
    # Status
    is_active = models.BooleanField(
        default=True,
        help_text="Whether territory is active"
    )
    
    # Technician Assignment
    primary_technicians = models.ManyToManyField(
        FieldServiceTechnician,
        through='TerritoryAssignment',
        related_name='primary_territories',
        blank=True,
        help_text="Primary technicians for this territory"
    )
    backup_technicians = models.ManyToManyField(
        FieldServiceTechnician,
        related_name='backup_territories',
        blank=True,
        help_text="Backup technicians for this territory"
    )
    
    # Custom manager
    objects = ServiceTerritoryManager()
    
    class Meta:
        db_table = 'service_territories'
        verbose_name = 'Service Territory'
        verbose_name_plural = 'Service Territories'
        ordering = ['name']
        indexes = [
            models.Index(fields=['tenant', 'is_active']),
            models.Index(fields=['territory_id']),
            models.Index(fields=['priority_level']),
        ]
        unique_together = [['tenant', 'territory_id']]
    
    def __str__(self):
        """String representation of ServiceTerritory."""
        return self.name
    
    def save(self, *args, **kwargs):
        """Custom save method with automatic field population."""
        if not self.territory_id:
            self.territory_id = f"TERR{str(uuid.uuid4())[:8].upper()}"
        super().save(*args, **kwargs)
    
    def contains_point(self, latitude: float, longitude: float) -> bool:
        """Check if territory contains the given coordinates."""
        # Simple implementation - could be enhanced with proper polygon containment
        # For now, check if point is within bounding box of boundary coordinates
        if not self.boundary_coordinates:
            return False
        
        try:
            lats = [coord[0] for coord in self.boundary_coordinates]
            lngs = [coord[1] for coord in self.boundary_coordinates]
            
            min_lat, max_lat = min(lats), max(lats)
            min_lng, max_lng = min(lngs), max(lngs)
            
            return (min_lat <= latitude <= max_lat and 
                   min_lng <= longitude <= max_lng)
        except (IndexError, TypeError):
            return False
    
    def get_available_technicians(self):
        """Get available technicians for this territory."""
        primary = self.primary_technicians.filter(is_available=True)
        backup = self.backup_technicians.filter(is_available=True)
        return primary.union(backup)


class TerritoryAssignmentManager(models.Manager):
    """Custom manager for TerritoryAssignment model."""
    
    def active(self):
        """Return active assignments."""
        return self.filter(is_active=True)
    
    def primary(self):
        """Return primary assignments."""
        return self.filter(assignment_type='primary')


class TerritoryAssignment(BaseModel):
    """
    🟢 WORKING: TerritoryAssignment model for technician-territory relationships.
    """
    # Relationships
    technician = models.ForeignKey(
        FieldServiceTechnician,
        on_delete=models.CASCADE,
        related_name='territory_assignments'
    )
    territory = models.ForeignKey(
        ServiceTerritory,
        on_delete=models.CASCADE,
        related_name='technician_assignments'
    )
    
    # Assignment Details
    assignment_type = models.CharField(
        max_length=20,
        choices=[
            ('primary', 'Primary'),
            ('secondary', 'Secondary'),
            ('backup', 'Backup'),
        ],
        default='primary',
        help_text="Type of territory assignment"
    )
    
    # Scheduling
    start_date = models.DateField(
        help_text="Assignment start date"
    )
    end_date = models.DateField(
        null=True,
        blank=True,
        help_text="Assignment end date"
    )
    
    # Status
    is_active = models.BooleanField(
        default=True,
        help_text="Whether assignment is active"
    )
    
    # Performance Weight
    workload_percentage = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        default=Decimal('100.00'),
        validators=[
            MinValueValidator(Decimal('0.00')),
            MaxValueValidator(Decimal('100.00'))
        ],
        help_text="Percentage of workload for this territory"
    )
    
    # Custom manager
    objects = TerritoryAssignmentManager()
    
    class Meta:
        db_table = 'territory_assignments'
        verbose_name = 'Territory Assignment'
        verbose_name_plural = 'Territory Assignments'
        ordering = ['-start_date']
        indexes = [
            models.Index(fields=['technician', 'is_active']),
            models.Index(fields=['territory', 'is_active']),
            models.Index(fields=['assignment_type']),
        ]
        unique_together = [['technician', 'territory', 'assignment_type']]
    
    def __str__(self):
        """String representation of TerritoryAssignment."""
        return f"{self.technician} -> {self.territory} ({self.assignment_type})"


class FieldCheckInManager(models.Manager):
    """Custom manager for FieldCheckIn model."""
    
    def active_checkins(self):
        """Return active check-ins (not checked out)."""
        return self.filter(check_out_time__isnull=True)
    
    def by_technician(self, technician):
        """Return check-ins for specific technician."""
        return self.filter(technician=technician)
    
    def by_work_order(self, work_order):
        """Return check-ins for specific work order."""
        return self.filter(work_order=work_order)


class FieldCheckIn(BaseModel):
    """
    🟢 WORKING: FieldCheckIn model for GPS-verified technician check-ins.
    Tracks technician presence at job sites with location verification.
    """
    # Check-in Identification
    checkin_id = models.CharField(
        max_length=50,
        unique=True,
        db_index=True,
        help_text="Unique check-in identifier"
    )
    
    # Relationships
    technician = models.ForeignKey(
        FieldServiceTechnician,
        on_delete=models.CASCADE,
        related_name='checkins',
        help_text="Technician checking in"
    )
    work_order = models.ForeignKey(
        'maintenance.WorkOrder',
        on_delete=models.CASCADE,
        related_name='field_checkins',
        help_text="Associated work order"
    )
    
    # Check-in Location (latitude/longitude instead of GIS Point)
    checkin_latitude = models.DecimalField(
        max_digits=10,
        decimal_places=8,
        validators=[
            MinValueValidator(Decimal('-90.0')),
            MaxValueValidator(Decimal('90.0'))
        ],
        help_text="GPS latitude at check-in (-90 to 90)"
    )
    checkin_longitude = models.DecimalField(
        max_digits=11,
        decimal_places=8,
        validators=[
            MinValueValidator(Decimal('-180.0')),
            MaxValueValidator(Decimal('180.0'))
        ],
        help_text="GPS longitude at check-in (-180 to 180)"
    )
    checkin_accuracy = models.FloatField(
        help_text="GPS accuracy at check-in (meters)"
    )
    
    # Check-out Location (if different)
    checkout_latitude = models.DecimalField(
        max_digits=10,
        decimal_places=8,
        null=True,
        blank=True,
        validators=[
            MinValueValidator(Decimal('-90.0')),
            MaxValueValidator(Decimal('90.0'))
        ],
        help_text="GPS latitude at check-out (-90 to 90)"
    )
    checkout_longitude = models.DecimalField(
        max_digits=11,
        decimal_places=8,
        null=True,
        blank=True,
        validators=[
            MinValueValidator(Decimal('-180.0')),
            MaxValueValidator(Decimal('180.0'))
        ],
        help_text="GPS longitude at check-out (-180 to 180)"
    )
    checkout_accuracy = models.FloatField(
        null=True,
        blank=True,
        help_text="GPS accuracy at check-out (meters)"
    )
    
    # Timing
    check_in_time = models.DateTimeField(
        auto_now_add=True,
        help_text="Time of check-in"
    )
    check_out_time = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Time of check-out"
    )
    
    # Verification
    location_verified = models.BooleanField(
        default=False,
        help_text="Whether location was within acceptable range"
    )
    verification_radius = models.FloatField(
        default=50.0,
        help_text="Required accuracy radius in meters"
    )
    
    # Additional Data
    notes = models.TextField(
        blank=True,
        help_text="Check-in notes"
    )
    device_info = models.JSONField(
        default=dict,
        help_text="Mobile device information"
    )
    
    # Status
    STATUS_CHOICES = [
        ('active', 'Active'),
        ('completed', 'Completed'),
        ('cancelled', 'Cancelled'),
    ]
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='active',
        help_text="Check-in status"
    )
    
    # Custom manager
    objects = FieldCheckInManager()
    
    class Meta:
        db_table = 'field_checkins'
        verbose_name = 'Field Check-In'
        verbose_name_plural = 'Field Check-Ins'
        ordering = ['-check_in_time']
        indexes = [
            models.Index(fields=['checkin_id']),
            models.Index(fields=['technician', 'check_in_time']),
            models.Index(fields=['work_order']),
            models.Index(fields=['status']),
            models.Index(fields=['location_verified']),
        ]
    
    def __str__(self):
        """String representation of FieldCheckIn."""
        return f"{self.technician} - {self.work_order} ({self.check_in_time})"
    
    def save(self, *args, **kwargs):
        """Custom save method with automatic field population."""
        if not self.checkin_id:
            self.checkin_id = f"CHK{str(uuid.uuid4())[:8].upper()}"
        super().save(*args, **kwargs)
    
    def verify_location(self, target_latitude: float, target_longitude: float) -> bool:
        """Verify if check-in location is within acceptable range."""
        distance = self._calculate_distance(
            float(self.checkin_latitude),
            float(self.checkin_longitude),
            target_latitude,
            target_longitude
        )
        self.location_verified = distance <= self.verification_radius
        self.save(update_fields=['location_verified'])
        return self.location_verified
    
    def _calculate_distance(self, lat1: float, lon1: float, lat2: float, lon2: float) -> float:
        """Calculate distance between two points using Haversine formula."""
        R = 6371000  # Earth's radius in meters
        phi1 = math.radians(lat1)
        phi2 = math.radians(lat2)
        delta_phi = math.radians(lat2 - lat1)
        delta_lambda = math.radians(lon2 - lon1)
        
        a = (math.sin(delta_phi / 2) * math.sin(delta_phi / 2) +
             math.cos(phi1) * math.cos(phi2) *
             math.sin(delta_lambda / 2) * math.sin(delta_lambda / 2))
        c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
        
        return R * c
    
    def get_work_duration(self) -> timedelta:
        """Calculate work duration."""
        if self.check_out_time:
            return self.check_out_time - self.check_in_time
        return timezone.now() - self.check_in_time
    
    def checkout(self, latitude: float, longitude: float, accuracy: float, notes: str = ""):
        """Process technician check-out."""
        self.checkout_latitude = Decimal(str(latitude))
        self.checkout_longitude = Decimal(str(longitude))
        self.checkout_accuracy = accuracy
        self.check_out_time = timezone.now()
        self.status = 'completed'
        if notes:
            self.notes = f"{self.notes}\nCheckout: {notes}".strip()
        self.save()


class ServiceRouteManager(models.Manager):
    """Custom manager for ServiceRoute model."""
    
    def active(self):
        """Return active routes."""
        return self.filter(status='active')
    
    def by_technician(self, technician):
        """Return routes for specific technician."""
        return self.filter(technician=technician)
    
    def by_date(self, date):
        """Return routes for specific date."""
        return self.filter(route_date=date)


class ServiceRoute(TenantAwareModel):
    """
    🟢 WORKING: ServiceRoute model for optimized multi-stop routes.
    Manages route planning, optimization, and execution tracking.
    """
    # Route Identification
    route_id = models.CharField(
        max_length=50,
        unique=True,
        db_index=True,
        help_text="Unique route identifier"
    )
    
    # Assignment
    technician = models.ForeignKey(
        FieldServiceTechnician,
        on_delete=models.CASCADE,
        related_name='routes',
        help_text="Assigned technician"
    )
    
    # Route Information
    route_name = models.CharField(
        max_length=200,
        help_text="Route name or description"
    )
    route_date = models.DateField(
        help_text="Date for this route"
    )
    
    # Work Orders
    work_orders = models.ManyToManyField(
        'maintenance.WorkOrder',
        through='RouteStop',
        related_name='service_routes',
        help_text="Work orders included in this route"
    )
    
    # Route Optimization
    total_distance = models.FloatField(
        null=True,
        blank=True,
        help_text="Total route distance in kilometers"
    )
    estimated_duration = models.DurationField(
        null=True,
        blank=True,
        help_text="Estimated total duration"
    )
    actual_duration = models.DurationField(
        null=True,
        blank=True,
        help_text="Actual completion duration"
    )
    
    # Route Path (JSON-based coordinates instead of GIS LineString)
    route_path_coordinates = models.JSONField(
        default=list,
        help_text="Optimized route path as list of [lat, lng] coordinate pairs"
    )
    optimization_data = models.JSONField(
        default=dict,
        help_text="Route optimization metadata"
    )
    
    # Status and Timing
    STATUS_CHOICES = [
        ('planned', 'Planned'),
        ('active', 'Active'),
        ('completed', 'Completed'),
        ('cancelled', 'Cancelled'),
    ]
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='planned',
        help_text="Route status"
    )
    
    started_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Route start time"
    )
    completed_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Route completion time"
    )
    
    # Performance Metrics
    efficiency_score = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[
            MinValueValidator(Decimal('0.00')),
            MaxValueValidator(Decimal('100.00'))
        ],
        help_text="Route efficiency score (0-100)"
    )
    
    # Mileage Tracking
    starting_odometer = models.IntegerField(
        null=True,
        blank=True,
        help_text="Starting odometer reading"
    )
    ending_odometer = models.IntegerField(
        null=True,
        blank=True,
        help_text="Ending odometer reading"
    )
    actual_mileage = models.FloatField(
        null=True,
        blank=True,
        help_text="Actual mileage driven"
    )
    
    # Custom manager
    objects = ServiceRouteManager()
    
    class Meta:
        db_table = 'service_routes'
        verbose_name = 'Service Route'
        verbose_name_plural = 'Service Routes'
        ordering = ['-route_date', '-created_at']
        indexes = [
            models.Index(fields=['tenant', 'status']),
            models.Index(fields=['route_id']),
            models.Index(fields=['technician', 'route_date']),
            models.Index(fields=['route_date']),
        ]
        unique_together = [['tenant', 'route_id']]
    
    def __str__(self):
        """String representation of ServiceRoute."""
        return f"{self.route_name} - {self.technician} ({self.route_date})"
    
    def save(self, *args, **kwargs):
        """Custom save method with automatic field population."""
        if not self.route_id:
            self.route_id = f"RT{str(uuid.uuid4())[:8].upper()}"
        super().save(*args, **kwargs)
    
    def calculate_efficiency(self) -> Decimal:
        """Calculate route efficiency score."""
        if not self.estimated_duration or not self.actual_duration:
            return None
        
        estimated_seconds = self.estimated_duration.total_seconds()
        actual_seconds = self.actual_duration.total_seconds()
        
        if actual_seconds == 0:
            return Decimal('100.00')
        
        efficiency = (estimated_seconds / actual_seconds) * 100
        return min(Decimal('100.00'), max(Decimal('0.00'), Decimal(str(efficiency))))
    
    def get_total_stops(self) -> int:
        """Get total number of stops in route."""
        return self.route_stops.count()
    
    def get_completed_stops(self) -> int:
        """Get number of completed stops."""
        return self.route_stops.filter(status='completed').count()


class RouteStopManager(models.Manager):
    """Custom manager for RouteStop model."""
    
    def by_status(self, status):
        """Filter by status."""
        return self.filter(status=status)
    
    def ordered(self):
        """Return stops ordered by sequence."""
        return self.order_by('sequence_number')


class RouteStop(BaseModel):
    """
    🟢 WORKING: RouteStop model for individual stops within a service route.
    """
    # Relationships
    route = models.ForeignKey(
        ServiceRoute,
        on_delete=models.CASCADE,
        related_name='route_stops',
        help_text="Parent service route"
    )
    work_order = models.ForeignKey(
        'maintenance.WorkOrder',
        on_delete=models.CASCADE,
        related_name='route_stops',
        help_text="Work order for this stop"
    )
    
    # Stop Information
    sequence_number = models.PositiveIntegerField(
        help_text="Order of this stop in the route"
    )
    
    # Location (latitude/longitude instead of GIS Point)
    stop_latitude = models.DecimalField(
        max_digits=10,
        decimal_places=8,
        validators=[
            MinValueValidator(Decimal('-90.0')),
            MaxValueValidator(Decimal('90.0'))
        ],
        help_text="GPS latitude of the stop (-90 to 90)"
    )
    stop_longitude = models.DecimalField(
        max_digits=11,
        decimal_places=8,
        validators=[
            MinValueValidator(Decimal('-180.0')),
            MaxValueValidator(Decimal('180.0'))
        ],
        help_text="GPS longitude of the stop (-180 to 180)"
    )
    
    # Timing Estimates
    estimated_arrival = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Estimated arrival time"
    )
    estimated_duration = models.DurationField(
        null=True,
        blank=True,
        help_text="Estimated work duration"
    )
    
    # Actual Timing
    actual_arrival = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Actual arrival time"
    )
    actual_departure = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Actual departure time"
    )
    
    # Status
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('en_route', 'En Route'),
        ('arrived', 'Arrived'),
        ('in_progress', 'In Progress'),
        ('completed', 'Completed'),
        ('skipped', 'Skipped'),
    ]
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='pending',
        help_text="Stop status"
    )
    
    # Navigation
    distance_from_previous = models.FloatField(
        null=True,
        blank=True,
        help_text="Distance from previous stop (km)"
    )
    travel_time_from_previous = models.DurationField(
        null=True,
        blank=True,
        help_text="Travel time from previous stop"
    )
    
    # Custom manager
    objects = RouteStopManager()
    
    class Meta:
        db_table = 'route_stops'
        verbose_name = 'Route Stop'
        verbose_name_plural = 'Route Stops'
        ordering = ['route', 'sequence_number']
        indexes = [
            models.Index(fields=['route', 'sequence_number']),
            models.Index(fields=['work_order']),
            models.Index(fields=['status']),
        ]
        unique_together = [['route', 'sequence_number'], ['route', 'work_order']]
    
    def __str__(self):
        """String representation of RouteStop."""
        return f"Stop {self.sequence_number}: {self.work_order}"
    
    def calculate_actual_duration(self) -> timedelta:
        """Calculate actual time spent at stop."""
        if self.actual_arrival and self.actual_departure:
            return self.actual_departure - self.actual_arrival
        return None
    
    def is_on_time(self) -> bool:
        """Check if arrival was on time."""
        if not self.estimated_arrival or not self.actual_arrival:
            return None
        return self.actual_arrival <= self.estimated_arrival


class FieldServicePhotoManager(models.Manager):
    """Custom manager for FieldServicePhoto model."""
    
    def by_work_order(self, work_order):
        """Return photos for specific work order."""
        return self.filter(work_order=work_order)
    
    def by_checkin(self, checkin):
        """Return photos for specific check-in."""
        return self.filter(checkin=checkin)
    
    def geotagged(self):
        """Return photos with GPS location data."""
        return self.filter(latitude__isnull=False, longitude__isnull=False)


class FieldServicePhoto(BaseModel):
    """
    🟢 WORKING: FieldServicePhoto model for geotagged service photos.
    Captures photos with GPS coordinates and metadata.
    """
    # Photo Identification
    photo_id = models.CharField(
        max_length=50,
        unique=True,
        db_index=True,
        help_text="Unique photo identifier"
    )
    
    # Relationships
    technician = models.ForeignKey(
        FieldServiceTechnician,
        on_delete=models.CASCADE,
        related_name='photos',
        help_text="Technician who took the photo"
    )
    work_order = models.ForeignKey(
        'maintenance.WorkOrder',
        on_delete=models.CASCADE,
        related_name='field_photos',
        help_text="Associated work order"
    )
    checkin = models.ForeignKey(
        FieldCheckIn,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='photos',
        help_text="Associated check-in session"
    )
    
    # Photo File
    image = models.ImageField(
        upload_to='field_service/photos/%Y/%m/%d/',
        help_text="Photo image file"
    )
    thumbnail = models.ImageField(
        upload_to='field_service/thumbnails/%Y/%m/%d/',
        null=True,
        blank=True,
        help_text="Photo thumbnail"
    )
    
    # Location Data (latitude/longitude instead of GIS Point)
    latitude = models.DecimalField(
        max_digits=10,
        decimal_places=8,
        null=True,
        blank=True,
        validators=[
            MinValueValidator(Decimal('-90.0')),
            MaxValueValidator(Decimal('90.0'))
        ],
        help_text="GPS latitude where photo was taken (-90 to 90)"
    )
    longitude = models.DecimalField(
        max_digits=11,
        decimal_places=8,
        null=True,
        blank=True,
        validators=[
            MinValueValidator(Decimal('-180.0')),
            MaxValueValidator(Decimal('180.0'))
        ],
        help_text="GPS longitude where photo was taken (-180 to 180)"
    )
    location_accuracy = models.FloatField(
        null=True,
        blank=True,
        help_text="GPS accuracy in meters"
    )
    
    # Photo Metadata
    PHOTO_TYPE_CHOICES = [
        ('before', 'Before Work'),
        ('during', 'During Work'),
        ('after', 'After Work'),
        ('damage', 'Damage Documentation'),
        ('parts', 'Parts/Materials'),
        ('signature', 'Customer Signature'),
        ('other', 'Other'),
    ]
    photo_type = models.CharField(
        max_length=20,
        choices=PHOTO_TYPE_CHOICES,
        default='other',
        help_text="Type of photo"
    )
    
    caption = models.CharField(
        max_length=500,
        blank=True,
        help_text="Photo caption or description"
    )
    
    # EXIF Data
    exif_data = models.JSONField(
        default=dict,
        help_text="EXIF metadata from the photo"
    )
    
    # Verification
    is_verified = models.BooleanField(
        default=False,
        help_text="Whether photo location is verified"
    )
    verification_radius = models.FloatField(
        default=100.0,
        help_text="Required verification radius in meters"
    )
    
    # File Information
    file_size = models.PositiveIntegerField(
        null=True,
        blank=True,
        help_text="File size in bytes"
    )
    file_hash = models.CharField(
        max_length=64,
        blank=True,
        help_text="SHA-256 hash of the file"
    )
    
    # Custom manager
    objects = FieldServicePhotoManager()
    
    class Meta:
        db_table = 'field_service_photos'
        verbose_name = 'Field Service Photo'
        verbose_name_plural = 'Field Service Photos'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['photo_id']),
            models.Index(fields=['technician']),
            models.Index(fields=['work_order']),
            models.Index(fields=['checkin']),
            models.Index(fields=['photo_type']),
            models.Index(fields=['is_verified']),
        ]
    
    def __str__(self):
        """String representation of FieldServicePhoto."""
        return f"Photo {self.photo_id} - {self.work_order}"
    
    def save(self, *args, **kwargs):
        """Custom save method with automatic field population."""
        if not self.photo_id:
            self.photo_id = f"PHO{str(uuid.uuid4())[:8].upper()}"
        super().save(*args, **kwargs)
    
    def verify_location(self, target_latitude: float, target_longitude: float) -> bool:
        """Verify photo location against target."""
        if not self.latitude or not self.longitude:
            return False
        
        distance = self._calculate_distance(
            float(self.latitude),
            float(self.longitude),
            target_latitude,
            target_longitude
        )
        self.is_verified = distance <= self.verification_radius
        self.save(update_fields=['is_verified'])
        return self.is_verified
    
    def _calculate_distance(self, lat1: float, lon1: float, lat2: float, lon2: float) -> float:
        """Calculate distance between two points using Haversine formula."""
        R = 6371000  # Earth's radius in meters
        phi1 = math.radians(lat1)
        phi2 = math.radians(lat2)
        delta_phi = math.radians(lat2 - lat1)
        delta_lambda = math.radians(lon2 - lon1)
        
        a = (math.sin(delta_phi / 2) * math.sin(delta_phi / 2) +
             math.cos(phi1) * math.cos(phi2) *
             math.sin(delta_lambda / 2) * math.sin(delta_lambda / 2))
        c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
        
        return R * c


class OfflineSyncQueueManager(models.Manager):
    """Custom manager for OfflineSyncQueue model."""
    
    def pending(self):
        """Return pending sync items."""
        return self.filter(sync_status='pending')
    
    def failed(self):
        """Return failed sync items."""
        return self.filter(sync_status='failed')
    
    def by_technician(self, technician):
        """Return sync items for specific technician."""
        return self.filter(technician=technician)


class OfflineSyncQueue(BaseModel):
    """
    🟢 WORKING: OfflineSyncQueue model for offline data synchronization.
    Manages data sync between mobile devices and server when connectivity is restored.
    """
    # Sync Identification
    sync_id = models.CharField(
        max_length=50,
        unique=True,
        db_index=True,
        help_text="Unique sync identifier"
    )
    
    # Source Information
    technician = models.ForeignKey(
        FieldServiceTechnician,
        on_delete=models.CASCADE,
        related_name='sync_queue',
        help_text="Technician who created the data"
    )
    device_id = models.CharField(
        max_length=100,
        help_text="Mobile device identifier"
    )
    
    # Data Information
    OPERATION_CHOICES = [
        ('create', 'Create'),
        ('update', 'Update'),
        ('delete', 'Delete'),
    ]
    operation_type = models.CharField(
        max_length=20,
        choices=OPERATION_CHOICES,
        help_text="Type of operation to sync"
    )
    
    model_name = models.CharField(
        max_length=100,
        help_text="Django model name"
    )
    object_id = models.CharField(
        max_length=100,
        help_text="Object identifier"
    )
    
    # Sync Data
    data_payload = models.JSONField(
        help_text="Data to be synchronized"
    )
    original_data = models.JSONField(
        null=True,
        blank=True,
        help_text="Original data for conflict resolution"
    )
    
    # Sync Status
    SYNC_STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('processing', 'Processing'),
        ('completed', 'Completed'),
        ('failed', 'Failed'),
        ('conflict', 'Conflict'),
    ]
    sync_status = models.CharField(
        max_length=20,
        choices=SYNC_STATUS_CHOICES,
        default='pending',
        help_text="Current sync status"
    )
    
    # Timing
    offline_timestamp = models.DateTimeField(
        help_text="Timestamp when data was created offline"
    )
    sync_attempts = models.PositiveIntegerField(
        default=0,
        help_text="Number of sync attempts"
    )
    last_sync_attempt = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Last sync attempt timestamp"
    )
    synced_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Successfully synced timestamp"
    )
    
    # Error Handling
    error_message = models.TextField(
        blank=True,
        help_text="Error message if sync failed"
    )
    conflict_details = models.JSONField(
        default=dict,
        help_text="Conflict resolution details"
    )
    
    # Priority
    priority = models.IntegerField(
        default=5,
        validators=[MinValueValidator(1), MaxValueValidator(10)],
        help_text="Sync priority (1=highest, 10=lowest)"
    )
    
    # Custom manager
    objects = OfflineSyncQueueManager()
    
    class Meta:
        db_table = 'offline_sync_queue'
        verbose_name = 'Offline Sync Queue Item'
        verbose_name_plural = 'Offline Sync Queue'
        ordering = ['priority', '-offline_timestamp']
        indexes = [
            models.Index(fields=['sync_id']),
            models.Index(fields=['technician', 'sync_status']),
            models.Index(fields=['sync_status', 'priority']),
            models.Index(fields=['model_name', 'object_id']),
            models.Index(fields=['offline_timestamp']),
        ]
    
    def __str__(self):
        """String representation of OfflineSyncQueue."""
        return f"Sync {self.sync_id} - {self.operation_type} {self.model_name}"
    
    def save(self, *args, **kwargs):
        """Custom save method with automatic field population."""
        if not self.sync_id:
            self.sync_id = f"SYN{str(uuid.uuid4())[:8].upper()}"
        super().save(*args, **kwargs)
    
    def increment_attempts(self):
        """Increment sync attempts counter."""
        self.sync_attempts += 1
        self.last_sync_attempt = timezone.now()
        self.save(update_fields=['sync_attempts', 'last_sync_attempt'])
    
    def mark_completed(self):
        """Mark sync as completed."""
        self.sync_status = 'completed'
        self.synced_at = timezone.now()
        self.save(update_fields=['sync_status', 'synced_at'])
    
    def mark_failed(self, error_message: str):
        """Mark sync as failed with error message."""
        self.sync_status = 'failed'
        self.error_message = error_message
        self.increment_attempts()


class EmergencyDispatchManager(models.Manager):
    """Custom manager for EmergencyDispatch model."""
    
    def active(self):
        """Return active emergencies."""
        return self.filter(status='active')
    
    def by_priority(self, priority):
        """Filter by priority level."""
        return self.filter(priority=priority)
    
    def unassigned(self):
        """Return unassigned emergencies."""
        return self.filter(assigned_technician__isnull=True)


class EmergencyDispatch(TenantAwareModel):
    """
    🟢 WORKING: EmergencyDispatch model for emergency work order handling.
    Manages rapid response, technician assignment, and escalation procedures.
    """
    # Emergency Identification
    emergency_id = models.CharField(
        max_length=50,
        unique=True,
        db_index=True,
        help_text="Unique emergency identifier"
    )
    
    # Relationships
    work_order = models.OneToOneField(
        'maintenance.WorkOrder',
        on_delete=models.CASCADE,
        related_name='emergency_dispatch',
        help_text="Associated emergency work order"
    )
    assigned_technician = models.ForeignKey(
        FieldServiceTechnician,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='emergency_assignments',
        help_text="Assigned emergency technician"
    )
    dispatcher = models.ForeignKey(
        'users.User',
        on_delete=models.CASCADE,
        related_name='emergency_dispatches',
        help_text="User who initiated the dispatch"
    )
    
    # Emergency Details
    PRIORITY_CHOICES = [
        ('critical', 'Critical'),
        ('high', 'High'),
        ('medium', 'Medium'),
    ]
    priority = models.CharField(
        max_length=20,
        choices=PRIORITY_CHOICES,
        default='high',
        help_text="Emergency priority level"
    )
    
    # Location (latitude/longitude instead of GIS Point)
    emergency_latitude = models.DecimalField(
        max_digits=10,
        decimal_places=8,
        validators=[
            MinValueValidator(Decimal('-90.0')),
            MaxValueValidator(Decimal('90.0'))
        ],
        help_text="Emergency location latitude (-90 to 90)"
    )
    emergency_longitude = models.DecimalField(
        max_digits=11,
        decimal_places=8,
        validators=[
            MinValueValidator(Decimal('-180.0')),
            MaxValueValidator(Decimal('180.0'))
        ],
        help_text="Emergency location longitude (-180 to 180)"
    )
    location_description = models.CharField(
        max_length=500,
        help_text="Human-readable location description"
    )
    
    # Status and Timing
    STATUS_CHOICES = [
        ('dispatched', 'Dispatched'),
        ('assigned', 'Assigned'),
        ('en_route', 'En Route'),
        ('on_site', 'On Site'),
        ('resolved', 'Resolved'),
        ('escalated', 'Escalated'),
        ('cancelled', 'Cancelled'),
    ]
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='dispatched',
        help_text="Emergency dispatch status"
    )
    
    # Response Time Targets
    target_response_time = models.DurationField(
        default=timedelta(minutes=30),
        help_text="Target response time"
    )
    
    # Actual Timings
    dispatched_at = models.DateTimeField(
        auto_now_add=True,
        help_text="Emergency dispatch time"
    )
    assigned_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Technician assignment time"
    )
    acknowledged_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Technician acknowledgment time"
    )
    en_route_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Technician departure time"
    )
    arrived_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="On-site arrival time"
    )
    resolved_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Resolution time"
    )
    
    # Escalation
    escalation_level = models.IntegerField(
        default=0,
        validators=[MinValueValidator(0), MaxValueValidator(5)],
        help_text="Current escalation level"
    )
    escalation_history = models.JSONField(
        default=list,
        help_text="Escalation history and actions taken"
    )
    
    # Communication
    contact_phone = models.CharField(
        max_length=20,
        help_text="Emergency contact phone"
    )
    contact_name = models.CharField(
        max_length=200,
        help_text="Emergency contact name"
    )
    
    # Additional Information
    special_instructions = models.TextField(
        blank=True,
        help_text="Special instructions for responders"
    )
    notes = models.TextField(
        blank=True,
        help_text="Dispatch notes and updates"
    )
    
    # Custom manager
    objects = EmergencyDispatchManager()
    
    class Meta:
        db_table = 'emergency_dispatches'
        verbose_name = 'Emergency Dispatch'
        verbose_name_plural = 'Emergency Dispatches'
        ordering = ['-dispatched_at']
        indexes = [
            models.Index(fields=['tenant', 'status']),
            models.Index(fields=['emergency_id']),
            models.Index(fields=['priority']),
            models.Index(fields=['assigned_technician']),
            models.Index(fields=['dispatched_at']),
            models.Index(fields=['escalation_level']),
        ]
        unique_together = [['tenant', 'emergency_id']]
    
    def __str__(self):
        """String representation of EmergencyDispatch."""
        return f"Emergency {self.emergency_id} - {self.priority} ({self.status})"
    
    def save(self, *args, **kwargs):
        """Custom save method with automatic field population."""
        if not self.emergency_id:
            self.emergency_id = f"EMG{str(uuid.uuid4())[:8].upper()}"
        
        # Update timestamps based on status changes
        if self.status == 'assigned' and not self.assigned_at:
            self.assigned_at = timezone.now()
        elif self.status == 'en_route' and not self.en_route_at:
            self.en_route_at = timezone.now()
        elif self.status == 'on_site' and not self.arrived_at:
            self.arrived_at = timezone.now()
        elif self.status == 'resolved' and not self.resolved_at:
            self.resolved_at = timezone.now()
        
        super().save(*args, **kwargs)
    
    def get_response_time(self) -> timedelta:
        """Calculate actual response time."""
        if self.arrived_at:
            return self.arrived_at - self.dispatched_at
        return None
    
    def is_response_time_met(self) -> bool:
        """Check if response time target was met."""
        response_time = self.get_response_time()
        if response_time:
            return response_time <= self.target_response_time
        return None
    
    def escalate(self, reason: str, escalated_by: str):
        """Escalate emergency to next level."""
        self.escalation_level += 1
        escalation_record = {
            'level': self.escalation_level,
            'timestamp': timezone.now().isoformat(),
            'reason': reason,
            'escalated_by': escalated_by
        }
        self.escalation_history.append(escalation_record)
        self.status = 'escalated'
        self.save()
    
    def find_nearest_technician(self, radius_km: int = 50):
        """Find nearest available emergency-capable technician."""
        available_techs = FieldServiceTechnician.objects.filter(
            tenant=self.tenant,
            is_active=True,
            is_available=True,
            emergency_capable=True,
            current_latitude__isnull=False,
            current_longitude__isnull=False
        )
        
        # Calculate distances and filter by radius
        nearby_techs = []
        for tech in available_techs:
            distance = self._calculate_distance(
                float(self.emergency_latitude),
                float(self.emergency_longitude),
                float(tech.current_latitude),
                float(tech.current_longitude)
            )
            if distance <= radius_km * 1000:  # Convert km to meters
                nearby_techs.append((tech, distance))
        
        # Sort by distance and return closest
        if nearby_techs:
            nearby_techs.sort(key=lambda x: x[1])
            return nearby_techs[0][0]
        return None
    
    def _calculate_distance(self, lat1: float, lon1: float, lat2: float, lon2: float) -> float:
        """Calculate distance between two points using Haversine formula."""
        R = 6371000  # Earth's radius in meters
        phi1 = math.radians(lat1)
        phi2 = math.radians(lat2)
        delta_phi = math.radians(lat2 - lat1)
        delta_lambda = math.radians(lon2 - lon1)
        
        a = (math.sin(delta_phi / 2) * math.sin(delta_phi / 2) +
             math.cos(phi1) * math.cos(phi2) *
             math.sin(delta_lambda / 2) * math.sin(delta_lambda / 2))
        c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
        
        return R * c