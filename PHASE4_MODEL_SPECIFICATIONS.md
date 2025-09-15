# Phase 4 Enhanced Model Specifications
## Field Operations & Vendor Management Data Models

---

## Overview
This document defines the enhanced data models required for Phase 4, building upon the existing maintenance system models to support comprehensive field operations, vendor management, and mobile workforce management.

---

## Enhanced Models

### 1. VendorProfile (Enhanced from MaintenanceVendor)
```python
class VendorProfile(TenantAwareModel):
    """Extended vendor profile with certifications and performance tracking"""
    
    # Existing fields from MaintenanceVendor
    vendor = models.OneToOneField('maintenance.MaintenanceVendor')
    
    # Business Information
    business_type = models.CharField(max_length=50, choices=BUSINESS_TYPES)
    tax_id = models.CharField(max_length=50)
    business_license_number = models.CharField(max_length=100)
    business_license_expiry = models.DateField()
    
    # Service Information
    service_radius_km = models.PositiveIntegerField(default=50)
    emergency_available = models.BooleanField(default=False)
    weekend_available = models.BooleanField(default=False)
    night_service_available = models.BooleanField(default=False)
    
    # Skill Matrix
    skills = models.JSONField(default=dict)  # {skill: level (1-5)}
    certifications = models.ManyToManyField('VendorCertification')
    
    # Performance Metrics
    response_time_avg = models.FloatField(null=True)  # hours
    completion_rate = models.FloatField(default=0.0)  # percentage
    customer_satisfaction = models.FloatField(default=0.0)  # 1-5 scale
    sla_compliance_rate = models.FloatField(default=0.0)  # percentage
    
    # Financial
    payment_terms = models.CharField(max_length=50)  # NET30, NET60, etc
    bank_account = models.JSONField(null=True)  # encrypted
    tax_rate = models.DecimalField(max_digits=5, decimal_places=2)
    
    # Portal Access
    portal_user = models.OneToOneField('users.User', null=True)
    portal_active = models.BooleanField(default=False)
    last_portal_login = models.DateTimeField(null=True)
```

### 2. VendorCertification
```python
class VendorCertification(TenantAwareModel):
    """Vendor certification tracking"""
    
    vendor = models.ForeignKey(VendorProfile)
    certification_type = models.CharField(max_length=100)
    certification_name = models.CharField(max_length=200)
    issuing_authority = models.CharField(max_length=200)
    issue_date = models.DateField()
    expiry_date = models.DateField(null=True)
    document = models.FileField(upload_to='vendor_certs/')
    verified = models.BooleanField(default=False)
    verified_by = models.ForeignKey('users.User', null=True)
    verification_date = models.DateTimeField(null=True)
```

### 3. VendorServiceCatalog
```python
class VendorServiceCatalog(TenantAwareModel):
    """Service offerings and pricing"""
    
    vendor = models.ForeignKey(VendorProfile)
    service_code = models.CharField(max_length=50)
    service_name = models.CharField(max_length=200)
    description = models.TextField()
    category = models.ForeignKey('maintenance.MaintenanceCategory')
    
    # Pricing
    pricing_model = models.CharField(max_length=20, choices=PRICING_MODELS)
    fixed_price = models.DecimalField(max_digits=10, decimal_places=2, null=True)
    hourly_rate = models.DecimalField(max_digits=8, decimal_places=2, null=True)
    minimum_charge = models.DecimalField(max_digits=8, decimal_places=2, null=True)
    
    # Service Details
    estimated_duration_hours = models.DecimalField(max_digits=5, decimal_places=2)
    requires_parts = models.BooleanField(default=False)
    emergency_surcharge = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    weekend_surcharge = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    
    # Availability
    is_active = models.BooleanField(default=True)
    availability_hours = models.JSONField(default=dict)  # {day: [start, end]}
```

### 4. FieldServiceTechnician
```python
class FieldServiceTechnician(TenantAwareModel):
    """Field service technician profile"""
    
    user = models.OneToOneField('users.User')
    employee_id = models.CharField(max_length=50, unique=True)
    
    # Location & Territory
    home_location = models.PointField()  # PostGIS
    assigned_territories = models.ManyToManyField('ServiceTerritory')
    current_location = models.PointField(null=True)  # Updated via GPS
    last_location_update = models.DateTimeField(null=True)
    
    # Availability
    shift_start = models.TimeField()
    shift_end = models.TimeField()
    working_days = models.JSONField(default=list)  # ['MON', 'TUE', ...]
    is_available = models.BooleanField(default=True)
    break_start = models.TimeField(null=True)
    break_duration_minutes = models.PositiveIntegerField(default=30)
    
    # Skills & Certifications
    skills = models.JSONField(default=dict)  # {skill: level}
    certifications = models.JSONField(default=list)
    
    # Performance
    jobs_completed_today = models.PositiveIntegerField(default=0)
    average_job_duration = models.FloatField(null=True)  # minutes
    customer_rating = models.FloatField(default=0.0)  # 1-5 scale
    
    # Mobile App
    device_token = models.CharField(max_length=255, null=True)  # Push notifications
    app_version = models.CharField(max_length=20, null=True)
    last_sync = models.DateTimeField(null=True)
```

### 5. ServiceTerritory
```python
class ServiceTerritory(TenantAwareModel):
    """Geographic service territories"""
    
    territory_id = models.CharField(max_length=50, unique=True)
    name = models.CharField(max_length=100)
    description = models.TextField()
    
    # Geography
    boundary = models.PolygonField()  # PostGIS polygon
    center_point = models.PointField()
    radius_km = models.FloatField()
    
    # Assignment
    primary_technician = models.ForeignKey(FieldServiceTechnician, null=True)
    backup_technicians = models.ManyToManyField(FieldServiceTechnician, related_name='backup_territories')
    vendor_coverage = models.ManyToManyField(VendorProfile)
    
    # Metrics
    active_work_orders = models.PositiveIntegerField(default=0)
    average_response_time = models.FloatField(null=True)  # minutes
    coverage_score = models.FloatField(default=0.0)  # 0-100
```

### 6. FieldCheckIn
```python
class FieldCheckIn(TenantAwareModel):
    """GPS-verified check-in/check-out records"""
    
    technician = models.ForeignKey(FieldServiceTechnician)
    work_order = models.ForeignKey('maintenance.WorkOrder')
    
    # Check-in
    checkin_time = models.DateTimeField()
    checkin_location = models.PointField()
    checkin_accuracy_meters = models.FloatField()
    checkin_method = models.CharField(max_length=20)  # GPS, Manual, QR
    checkin_photo = models.ImageField(upload_to='checkins/', null=True)
    
    # Check-out
    checkout_time = models.DateTimeField(null=True)
    checkout_location = models.PointField(null=True)
    checkout_accuracy_meters = models.FloatField(null=True)
    
    # Verification
    location_verified = models.BooleanField(default=False)
    verification_distance_meters = models.FloatField(null=True)
    manual_override = models.BooleanField(default=False)
    override_reason = models.TextField(null=True)
    
    # Time Tracking
    break_duration_minutes = models.PositiveIntegerField(default=0)
    actual_work_minutes = models.PositiveIntegerField(null=True)
    travel_distance_km = models.FloatField(null=True)
```

### 7. FieldServicePhoto
```python
class FieldServicePhoto(TenantAwareModel):
    """Photos captured during field service"""
    
    work_order = models.ForeignKey('maintenance.WorkOrder')
    technician = models.ForeignKey(FieldServiceTechnician)
    
    # Photo Details
    photo = models.ImageField(upload_to='field_photos/')
    thumbnail = models.ImageField(upload_to='field_photos/thumbs/', null=True)
    caption = models.CharField(max_length=200)
    
    # Metadata
    taken_at = models.DateTimeField()
    location = models.PointField(null=True)
    category = models.CharField(max_length=50)  # Before, After, Issue, etc
    
    # Annotations
    annotations = models.JSONField(default=dict)  # Drawing overlays
    tags = models.JSONField(default=list)
    
    # Sync Status
    uploaded_at = models.DateTimeField(null=True)
    sync_status = models.CharField(max_length=20, default='pending')
```

### 8. DigitalSignature
```python
class DigitalSignature(TenantAwareModel):
    """Digital signatures for work completion"""
    
    work_order = models.ForeignKey('maintenance.WorkOrder')
    
    # Signature Details
    signatory_name = models.CharField(max_length=100)
    signatory_role = models.CharField(max_length=50)  # Customer, Technician, Manager
    signature_image = models.TextField()  # Base64 encoded
    
    # Verification
    signed_at = models.DateTimeField()
    ip_address = models.GenericIPAddressField()
    device_id = models.CharField(max_length=100)
    
    # Agreement
    agreement_text = models.TextField()
    terms_accepted = models.BooleanField(default=True)
    
    # Legal
    legal_hash = models.CharField(max_length=256)  # SHA-256 of signature data
    blockchain_tx = models.CharField(max_length=256, null=True)  # Optional blockchain
```

### 9. RouteOptimization
```python
class RouteOptimization(TenantAwareModel):
    """Optimized routes for field service"""
    
    technician = models.ForeignKey(FieldServiceTechnician)
    optimization_date = models.DateField()
    
    # Route Details
    start_location = models.PointField()
    end_location = models.PointField()
    stops = models.JSONField(default=list)  # Ordered list of work orders
    
    # Optimization
    total_distance_km = models.FloatField()
    estimated_duration_hours = models.FloatField()
    optimization_score = models.FloatField()  # 0-100
    
    # Actual vs Planned
    actual_distance_km = models.FloatField(null=True)
    actual_duration_hours = models.FloatField(null=True)
    deviation_reasons = models.JSONField(default=list)
    
    # Traffic & Conditions
    traffic_conditions = models.JSONField(default=dict)
    weather_conditions = models.JSONField(default=dict)
    recalculation_count = models.PositiveIntegerField(default=0)
```

### 10. VendorPerformanceScore
```python
class VendorPerformanceScore(TenantAwareModel):
    """Vendor performance scoring and history"""
    
    vendor = models.ForeignKey(VendorProfile)
    period_start = models.DateField()
    period_end = models.DateField()
    
    # KPIs
    jobs_completed = models.PositiveIntegerField(default=0)
    jobs_cancelled = models.PositiveIntegerField(default=0)
    
    # Time Metrics
    average_response_time = models.FloatField()  # hours
    average_completion_time = models.FloatField()  # hours
    on_time_completion_rate = models.FloatField()  # percentage
    
    # Quality Metrics
    first_time_fix_rate = models.FloatField()  # percentage
    callback_rate = models.FloatField()  # percentage
    customer_satisfaction = models.FloatField()  # 1-5 scale
    
    # Cost Metrics
    average_cost_variance = models.DecimalField(max_digits=10, decimal_places=2)
    invoice_accuracy_rate = models.FloatField()  # percentage
    
    # Overall Score
    overall_score = models.FloatField()  # 0-100
    ranking = models.PositiveIntegerField(null=True)  # Among all vendors
    
    # Recommendations
    improvement_areas = models.JSONField(default=list)
    recognition_areas = models.JSONField(default=list)
```

### 11. WorkOrderAssignment
```python
class WorkOrderAssignment(TenantAwareModel):
    """Intelligent work order assignment"""
    
    work_order = models.OneToOneField('maintenance.WorkOrder')
    
    # Assignment Details
    assignment_method = models.CharField(max_length=20)  # Auto, Manual, Emergency
    assigned_at = models.DateTimeField()
    assigned_by = models.ForeignKey('users.User', null=True)
    
    # Matching Criteria
    skill_match_score = models.FloatField()  # 0-100
    location_score = models.FloatField()  # 0-100
    availability_score = models.FloatField()  # 0-100
    performance_score = models.FloatField()  # 0-100
    overall_match_score = models.FloatField()  # 0-100
    
    # Candidates
    considered_vendors = models.JSONField(default=list)  # List of vendor IDs
    rejection_reasons = models.JSONField(default=dict)  # {vendor_id: reason}
    
    # Escalation
    escalated = models.BooleanField(default=False)
    escalation_reason = models.TextField(null=True)
    escalation_time = models.DateTimeField(null=True)
```

### 12. OfflineSyncQueue
```python
class OfflineSyncQueue(models.Model):
    """Queue for offline data synchronization"""
    
    device_id = models.CharField(max_length=100)
    user = models.ForeignKey('users.User')
    
    # Sync Details
    sync_id = models.UUIDField(unique=True)
    operation_type = models.CharField(max_length=20)  # CREATE, UPDATE, DELETE
    model_name = models.CharField(max_length=50)
    object_data = models.JSONField()
    
    # Timestamps
    created_offline = models.DateTimeField()
    queued_at = models.DateTimeField(auto_now_add=True)
    synced_at = models.DateTimeField(null=True)
    
    # Status
    sync_status = models.CharField(max_length=20, default='pending')
    sync_attempts = models.PositiveIntegerField(default=0)
    error_message = models.TextField(null=True)
    
    # Conflict Resolution
    conflict_detected = models.BooleanField(default=False)
    conflict_resolution = models.CharField(max_length=20, null=True)
    server_version = models.JSONField(null=True)
```

---

## API Endpoints Required

### Vendor Management
- `POST /api/v1/vendors/register/` - Vendor self-registration
- `GET /api/v1/vendors/profile/` - Get vendor profile
- `PUT /api/v1/vendors/profile/` - Update vendor profile
- `POST /api/v1/vendors/certifications/` - Upload certification
- `GET /api/v1/vendors/performance/` - Performance metrics
- `GET /api/v1/vendors/assignments/` - Current assignments
- `POST /api/v1/vendors/assignments/{id}/accept/` - Accept assignment
- `POST /api/v1/vendors/assignments/{id}/reject/` - Reject assignment

### Field Service
- `POST /api/v1/field-service/checkin/` - GPS check-in
- `POST /api/v1/field-service/checkout/` - GPS check-out
- `POST /api/v1/field-service/photos/` - Upload photos
- `POST /api/v1/field-service/signatures/` - Submit signature
- `GET /api/v1/field-service/route/` - Get optimized route
- `PUT /api/v1/field-service/location/` - Update GPS location
- `POST /api/v1/field-service/expense/` - Submit expense

### Work Order Management
- `POST /api/v1/work-orders/assign/` - Auto-assign work order
- `GET /api/v1/work-orders/matching/` - Get matching vendors
- `POST /api/v1/work-orders/{id}/escalate/` - Escalate work order
- `GET /api/v1/work-orders/emergency/` - Emergency dispatch

### Synchronization
- `POST /api/v1/sync/queue/` - Submit offline queue
- `GET /api/v1/sync/status/` - Check sync status
- `POST /api/v1/sync/resolve/` - Resolve conflicts
- `GET /api/v1/sync/delta/` - Get delta changes

---

## Mobile App Data Storage Schema (SQLite)

```sql
-- Local work orders
CREATE TABLE work_orders (
    id TEXT PRIMARY KEY,
    data JSON,
    status TEXT,
    last_modified INTEGER,
    sync_status TEXT
);

-- Offline queue
CREATE TABLE sync_queue (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    operation TEXT,
    table_name TEXT,
    data JSON,
    created_at INTEGER,
    retry_count INTEGER
);

-- Cached photos
CREATE TABLE photos (
    id TEXT PRIMARY KEY,
    work_order_id TEXT,
    file_path TEXT,
    metadata JSON,
    uploaded INTEGER
);

-- GPS tracking
CREATE TABLE location_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp INTEGER,
    latitude REAL,
    longitude REAL,
    accuracy REAL,
    synced INTEGER
);
```

---

## Performance Considerations

### Indexing Strategy
- Geospatial indexes on all location fields
- Composite indexes on (tenant, status) for work orders
- Text search indexes on vendor skills and services
- Time-based partitioning for location history

### Caching Strategy
- Redis cache for vendor availability
- Route optimization results cached for 1 hour
- Performance scores cached daily
- Territory boundaries cached indefinitely

### Data Retention
- Location history: 90 days
- Photos: 1 year
- Performance scores: 2 years
- Sync queue: 7 days after successful sync

---

## Security Considerations

### Data Encryption
- Vendor bank account details: AES-256 encryption
- Digital signatures: SHA-256 hashing
- GPS locations: Encrypted in transit
- Photos: Encrypted at rest in S3

### Access Control
- Vendors can only see their own data
- Field techs can only access assigned work orders
- Managers can view all territory data
- Location tracking requires explicit consent

### Compliance
- GDPR compliance for location data
- PCI DSS for payment information
- HIPAA ready for healthcare properties
- Digital signature legal compliance

---

**Document Created**: December 2024
**Version**: 1.0
**Status**: Technical Specification Complete