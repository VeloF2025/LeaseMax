# Phase 2 Quick Start Guide
*Get Started in 30 Minutes | Version 1.0 | September 3, 2025*

## IMMEDIATE SETUP (10 minutes)

### Step 1: Fix Python Environment
```bash
# Check your Python version
python --version

# If Python 3.13, consider downgrading to 3.12
# Or proceed with caution and update packages:
pip install --upgrade pip
pip install --upgrade django djangorestframework
pip install -r requirements.txt
```

### Step 2: Database Setup
```bash
# Clean database start
rm leasemax_dev  # Windows: del leasemax_dev

# Run migrations
python manage.py makemigrations
python manage.py migrate

# Create superuser
python manage.py createsuperuser
# Username: admin
# Email: admin@leasemax.com
# Password: [secure password]
```

### Step 3: Verify Phase 1 Components
```bash
# Start development server
python manage.py runserver

# In another terminal, test endpoints:
# 1. Get auth token
curl -X POST http://localhost:8000/api/v1/auth/login/ \
  -H "Content-Type: application/json" \
  -d '{"username": "admin", "password": "[your-password]"}'

# 2. Test authenticated endpoint
curl -X GET http://localhost:8000/api/v1/users/me/ \
  -H "Authorization: Bearer [your-access-token]"
```

---

## FIX CRITICAL ISSUES (20 minutes)

### Fix 1: Update Property Model
```python
# File: apps/properties/models.py
# Already fixed - verify it works:

from apps.core.models import TenantAwareModel

class Property(TenantAwareModel):
    # Model is ready, just needs migrations
    pass

class Unit(models.Model):
    # Relationships are set up
    property = models.ForeignKey(Property, on_delete=models.CASCADE)
```

### Fix 2: Create Missing Migrations
```bash
# Generate migrations for all apps
python manage.py makemigrations properties
python manage.py makemigrations leases
python manage.py makemigrations tenants
python manage.py makemigrations users
python manage.py makemigrations crm

# Apply migrations
python manage.py migrate
```

### Fix 3: Run Basic Tests
```bash
# Install pytest if not installed
pip install pytest pytest-django pytest-cov

# Run a simple test to verify setup
python manage.py test apps.properties.tests -v 2

# Or use pytest
pytest apps/properties/tests.py -v
```

---

## START PHASE 2 DEVELOPMENT

### Task 1: Implement Property API Views
Create file: `apps/properties/views.py`

```python
from rest_framework import viewsets, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django_filters.rest_framework import DjangoFilterBackend
from .models import Property, Unit
from .serializers import PropertySerializer, UnitSerializer
from apps.core.permissions import IsTenantUser

class PropertyViewSet(viewsets.ModelViewSet):
    """
    ViewSet for Property CRUD operations.
    Automatically filters by tenant.
    """
    serializer_class = PropertySerializer
    permission_classes = [IsAuthenticated, IsTenantUser]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['status', 'property_type', 'city', 'state']
    search_fields = ['name', 'street_address', 'city', 'zip_code']
    ordering_fields = ['name', 'created_at', 'total_units']
    ordering = ['-created_at']
    
    def get_queryset(self):
        """Filter properties by current tenant."""
        return Property.objects.filter(
            tenant=self.request.user.tenant
        ).select_related('property_manager').prefetch_related('units')
    
    def perform_create(self, serializer):
        """Set tenant on creation."""
        serializer.save(tenant=self.request.user.tenant)
    
    @action(detail=True, methods=['get'])
    def units(self, request, pk=None):
        """Get all units for a property."""
        property_obj = self.get_object()
        units = property_obj.units.all()
        serializer = UnitSerializer(units, many=True)
        return Response(serializer.data)
    
    @action(detail=True, methods=['get'])
    def statistics(self, request, pk=None):
        """Get property statistics."""
        property_obj = self.get_object()
        stats = {
            'total_units': property_obj.total_units,
            'vacant_units': property_obj.get_vacant_units(),
            'occupied_units': property_obj.get_occupied_units(),
            'occupancy_rate': property_obj.get_occupancy_rate(),
        }
        return Response(stats)

class UnitViewSet(viewsets.ModelViewSet):
    """
    ViewSet for Unit CRUD operations.
    """
    serializer_class = UnitSerializer
    permission_classes = [IsAuthenticated, IsTenantUser]
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_fields = ['status', 'unit_type', 'bedrooms', 'bathrooms']
    ordering_fields = ['unit_number', 'base_rent', 'square_feet']
    ordering = ['unit_number']
    
    def get_queryset(self):
        """Filter units by tenant's properties."""
        return Unit.objects.filter(
            property__tenant=self.request.user.tenant
        ).select_related('property')
    
    @action(detail=False, methods=['get'])
    def available(self, request):
        """Get all available units."""
        units = self.get_queryset().filter(status__in=['vacant', 'pending_lease'])
        serializer = self.get_serializer(units, many=True)
        return Response(serializer.data)
```

### Task 2: Create Serializers
Create file: `apps/properties/serializers.py`

```python
from rest_framework import serializers
from .models import Property, Unit

class UnitSerializer(serializers.ModelSerializer):
    """Serializer for Unit model."""
    
    class Meta:
        model = Unit
        fields = [
            'id', 'unit_id', 'property', 'unit_number',
            'unit_type', 'status', 'bedrooms', 'bathrooms',
            'square_feet', 'floor_number', 'base_rent',
            'security_deposit', 'pet_deposit', 'available_date',
            'has_balcony', 'has_parking', 'parking_spaces',
            'has_storage', 'pets_allowed', 'amenities',
            'description', 'is_available', 'monthly_total'
        ]
        read_only_fields = ['unit_id', 'is_available', 'monthly_total']

class PropertySerializer(serializers.ModelSerializer):
    """Serializer for Property model."""
    units_count = serializers.IntegerField(source='units.count', read_only=True)
    occupancy_rate = serializers.FloatField(source='get_occupancy_rate', read_only=True)
    full_address = serializers.CharField(read_only=True)
    
    class Meta:
        model = Property
        fields = [
            'id', 'property_id', 'name', 'property_type', 'status',
            'street_address', 'city', 'state', 'zip_code', 'country',
            'latitude', 'longitude', 'purchase_price', 'market_value',
            'year_built', 'total_units', 'total_square_feet', 'lot_size',
            'property_manager', 'amenities', 'description', 'notes',
            'units_count', 'occupancy_rate', 'full_address',
            'created_at', 'updated_at'
        ]
        read_only_fields = ['property_id', 'created_at', 'updated_at']

class PropertyDetailSerializer(PropertySerializer):
    """Detailed serializer including units."""
    units = UnitSerializer(many=True, read_only=True)
    
    class Meta(PropertySerializer.Meta):
        fields = PropertySerializer.Meta.fields + ['units']
```

### Task 3: Update URLs
Update file: `apps/properties/urls.py`

```python
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import PropertyViewSet, UnitViewSet

router = DefaultRouter()
router.register(r'properties', PropertyViewSet, basename='property')
router.register(r'units', UnitViewSet, basename='unit')

app_name = 'properties'

urlpatterns = [
    path('', include(router.urls)),
]
```

### Task 4: Add to Main URLs
Update file: `leasemax/urls.py`

```python
from django.contrib import admin
from django.urls import path, include
from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularSwaggerView,
    SpectacularRedocView
)

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/v1/auth/', include('apps.authentication.urls')),
    path('api/v1/users/', include('apps.users.urls')),
    path('api/v1/tenants/', include('apps.tenants.urls')),
    path('api/v1/crm/', include('apps.crm.urls')),
    path('api/v1/', include('apps.properties.urls')),  # Add this line
    path('api/v1/', include('apps.leases.urls')),     # Add this line
    
    # API Documentation
    path('api/schema/', SpectacularAPIView.as_view(), name='schema'),
    path('api/docs/', SpectacularSwaggerView.as_view(url_name='schema'), name='swagger-ui'),
    path('api/redoc/', SpectacularRedocView.as_view(url_name='schema'), name='redoc'),
]
```

### Task 5: Test Your Implementation
```bash
# Start server
python manage.py runserver

# Test property endpoints
# 1. Create a property
curl -X POST http://localhost:8000/api/v1/properties/ \
  -H "Authorization: Bearer [token]" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Sunset Apartments",
    "property_type": "apartment",
    "street_address": "123 Main St",
    "city": "New York",
    "state": "NY",
    "zip_code": "10001",
    "year_built": 2020,
    "total_units": 10,
    "total_square_feet": 10000
  }'

# 2. List properties
curl -X GET http://localhost:8000/api/v1/properties/ \
  -H "Authorization: Bearer [token]"

# 3. View API documentation
# Open browser: http://localhost:8000/api/docs/
```

---

## DAILY DEVELOPMENT WORKFLOW

### Morning Routine (15 mins)
```bash
# 1. Pull latest changes
git pull origin develop

# 2. Install any new dependencies
pip install -r requirements.txt

# 3. Run migrations
python manage.py migrate

# 4. Run tests
pytest apps/properties/tests.py -v

# 5. Start development server
python manage.py runserver
```

### Before Committing (10 mins)
```bash
# 1. Format code
black apps/properties/

# 2. Run linter
flake8 apps/properties/

# 3. Run tests
pytest apps/properties/ --cov=apps/properties

# 4. Check for migrations
python manage.py makemigrations --check

# 5. Commit with descriptive message
git add .
git commit -m "feat(properties): implement property CRUD API endpoints"
git push origin feature/property-api
```

---

## TROUBLESHOOTING COMMON ISSUES

### Issue 1: Import Errors
```bash
# Solution: Add apps to Python path
export PYTHONPATH="${PYTHONPATH}:${PWD}"
# Or in Windows:
set PYTHONPATH=%PYTHONPATH%;%CD%
```

### Issue 2: Migration Conflicts
```bash
# Solution: Reset migrations (development only!)
python manage.py migrate properties zero
rm apps/properties/migrations/0*.py
python manage.py makemigrations properties
python manage.py migrate properties
```

### Issue 3: Test Database Errors
```bash
# Solution: Use separate test database
# In settings/testing.py:
DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.sqlite3',
        'NAME': 'test_leasemax_dev',
    }
}
```

### Issue 4: Tenant Isolation Not Working
```python
# Solution: Ensure middleware order in settings
MIDDLEWARE = [
    'apps.tenants.middleware.TenantMiddleware',  # Must be first!
    # ... other middleware
]
```

---

## RESOURCES & DOCUMENTATION

### Key Files to Review
1. `apps/core/models.py` - Base models and mixins
2. `apps/tenants/middleware.py` - Tenant isolation logic
3. `apps/authentication/views.py` - Auth implementation
4. `docs/PHASE2-4_STRATEGIC_PLAN.md` - Detailed plan
5. `docs/TECHNICAL_DEBT_ANALYSIS.md` - Known issues

### API Documentation
- Swagger UI: http://localhost:8000/api/docs/
- ReDoc: http://localhost:8000/api/redoc/
- Schema: http://localhost:8000/api/schema/

### Testing Commands
```bash
# Run all tests
pytest

# Run with coverage
pytest --cov=apps --cov-report=html

# Run specific app tests
pytest apps/properties/ -v

# Run only failing tests
pytest --lf

# Run tests in parallel
pytest -n 4
```

### Git Workflow
```bash
# Create feature branch
git checkout -b feature/phase2-properties

# Daily commits
git add -A
git commit -m "type(scope): description"
# Types: feat, fix, docs, style, refactor, test, chore

# Push to remote
git push origin feature/phase2-properties

# Create pull request
gh pr create --title "Phase 2: Property Management" --body "..."
```

---

## PHASE 2 WEEK 1 TARGETS

### By End of Day 1
- [ ] Environment setup complete
- [ ] Property API endpoints working
- [ ] Basic tests passing

### By End of Day 3
- [ ] Unit management complete
- [ ] Search and filtering working
- [ ] API documentation updated

### By End of Day 5
- [ ] Frontend components created
- [ ] Dashboard view functional
- [ ] Integration tests passing

### By End of Week 1
- [ ] All property features complete
- [ ] 95% test coverage achieved
- [ ] Performance benchmarks met
- [ ] Ready for sprint review

---

## GET HELP

### Team Contacts
- Technical Lead: [Slack: @tech-lead]
- DevOps: [Slack: @devops]
- QA Team: [Slack: @qa-team]
- Product Owner: [Slack: @product]

### Documentation Links
- [Django Docs](https://docs.djangoproject.com/)
- [DRF Docs](https://www.django-rest-framework.org/)
- [Project Wiki](https://github.com/VeloF2025/LeaseMax/wiki)
- [API Patterns](https://github.com/VeloF2025/LeaseMax/docs/API_PATTERNS.md)

### Emergency Procedures
```bash
# Rollback migrations
python manage.py migrate properties 0001

# Restore database
python manage.py loaddata backup.json

# Reset to last known good
git reset --hard HEAD~1
```

---

**Ready to Start!** Follow these steps and you'll have Phase 2 Property Management up and running quickly. Remember: commit early, commit often, and always write tests first!

*Quick Start prepared by: Strategic Planning Agent*
*Last updated: September 3, 2025*