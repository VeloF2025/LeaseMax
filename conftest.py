"""
Global pytest configuration and fixtures for LeaseMax TDD test suite.
"""

import os
import django

# Configure Django settings for testing FIRST
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'leasemax.settings.testing')
django.setup()

# Now import everything else
import pytest
from decimal import Decimal
from datetime import date, datetime, timedelta
from django.conf import settings
from django.test import override_settings
from django.contrib.auth import get_user_model
from django.core.management import call_command
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken
import factory
from factory import django as django_factory
from factory import Faker, SubFactory, LazyAttribute

User = get_user_model()

# ============================================================================
# DATABASE FIXTURES
# ============================================================================

@pytest.fixture(scope='session')
def django_db_setup():
    """Set up the test database."""
    settings.DATABASES['default'] = {
        'ENGINE': 'django.db.backends.sqlite3',
        'NAME': ':memory:',
    }

@pytest.fixture
def db_setup(transactional_db):
    """Set up database with required tables."""
    call_command('migrate', verbosity=0, interactive=False, run_syncdb=True)
    yield
    call_command('flush', verbosity=0, interactive=False)

# ============================================================================
# USER FIXTURES
# ============================================================================

@pytest.fixture
def api_client():
    """Return a Django REST framework API client."""
    return APIClient()

@pytest.fixture
def superuser(db):
    """Create a superuser."""
    return User.objects.create_superuser(
        username='admin',
        email='admin@example.com',
        password='testpass123'
    )

@pytest.fixture
def regular_user(db):
    """Create a regular user."""
    return User.objects.create_user(
        username='testuser',
        email='test@example.com',
        password='testpass123'
    )

@pytest.fixture
def authenticated_client(api_client, regular_user):
    """Return an authenticated API client."""
    refresh = RefreshToken.for_user(regular_user)
    api_client.credentials(HTTP_AUTHORIZATION=f'Bearer {refresh.access_token}')
    return api_client

# ============================================================================
# TENANT FIXTURES
# ============================================================================

@pytest.fixture
def sample_tenant(db):
    """Create a sample tenant for testing."""
    # This will fail initially as Tenant model doesn't exist
    try:
        from apps.tenants.models import Tenant
        return Tenant.objects.create(
            name='Test Tenant',
            slug='test-tenant',
            schema_name='test_tenant',
            domain='test-tenant.localhost'
        )
    except ImportError:
        pytest.fail("Tenant model not implemented - TDD failing test")

@pytest.fixture
def tenant_user(db, sample_tenant):
    """Create a user associated with a tenant."""
    try:
        user = User.objects.create_user(
            username='tenant_user',
            email='tenant@test.com',
            password='testpass123',
            tenant=sample_tenant
        )
        return user
    except Exception:
        pytest.fail("Tenant user creation not implemented - TDD failing test")

# ============================================================================
# CRM FIXTURES
# ============================================================================

@pytest.fixture
def lead_data():
    """Sample lead data for testing."""
    return {
        'name': 'John Doe',
        'email': 'john.doe@example.com',
        'phone': '+1234567890',
        'property_type': 'apartment',
        'location': 'New York',
        'budget_min': 1000,
        'budget_max': 2000,
        'status': 'new',
    }

@pytest.fixture
def sample_lead(db, sample_tenant, lead_data):
    """Create a sample lead for testing."""
    try:
        from apps.crm.models import Lead
        lead = Lead.objects.create(tenant=sample_tenant, **lead_data)
        return lead
    except ImportError:
        pytest.fail("Lead model not implemented - TDD failing test")

# ============================================================================
# DEAL PIPELINE FIXTURES
# ============================================================================

@pytest.fixture
def deal_data():
    """Sample deal data for testing."""
    return {
        'title': 'Luxury Apartment Deal',
        'value': 100000,
        'stage': 'qualification',
        'probability': 25,
        'expected_close_date': '2025-12-31',
    }

@pytest.fixture
def sample_deal(db, sample_tenant, sample_lead, deal_data):
    """Create a sample deal for testing."""
    try:
        from apps.deals.models import Deal
        deal = Deal.objects.create(
            tenant=sample_tenant,
            lead=sample_lead,
            **deal_data
        )
        return deal
    except ImportError:
        pytest.fail("Deal model not implemented - TDD failing test")

# ============================================================================
# MIGRATION FIXTURES
# ============================================================================

@pytest.fixture
def csv_data():
    """Sample CSV data for migration testing."""
    return [
        ['Name', 'Email', 'Phone', 'Property Type'],
        ['Alice Johnson', 'alice@example.com', '555-0001', 'house'],
        ['Bob Smith', 'bob@example.com', '555-0002', 'apartment'],
        ['Carol Brown', 'carol@example.com', '555-0003', 'condo'],
    ]

@pytest.fixture
def migration_job_data():
    """Sample migration job data."""
    return {
        'source_type': 'csv',
        'tenant_id': 1,
        'mapping_config': {
            'name': 'Name',
            'email': 'Email',
            'phone': 'Phone',
            'property_type': 'Property Type',
        },
        'status': 'pending',
    }

# ============================================================================
# AUTHENTICATION FIXTURES
# ============================================================================

@pytest.fixture
def jwt_token(regular_user):
    """Generate JWT token for user."""
    refresh = RefreshToken.for_user(regular_user)
    return {
        'refresh': str(refresh),
        'access': str(refresh.access_token),
    }

@pytest.fixture
def admin_client(api_client, superuser):
    """Return an admin authenticated API client."""
    refresh = RefreshToken.for_user(superuser)
    api_client.credentials(HTTP_AUTHORIZATION=f'Bearer {refresh.access_token}')
    return api_client

# ============================================================================
# VENDOR FIXTURES
# ============================================================================

@pytest.fixture
def vendor_data():
    """Sample vendor data for testing."""
    return {
        'company_name': 'Test Vendor LLC',
        'contact_email': 'vendor@test.com',
        'contact_phone': '+1234567890',
        'service_categories': ['maintenance', 'cleaning'],
        'geographic_coverage': 'New York',
        'rating': 4.5,
    }

@pytest.fixture
def sample_vendor(db, sample_tenant, vendor_data):
    """Create a sample vendor for testing."""
    try:
        from apps.vendors.models import Vendor
        vendor = Vendor.objects.create(tenant=sample_tenant, **vendor_data)
        return vendor
    except ImportError:
        pytest.fail("Vendor model not implemented - TDD failing test")

# ============================================================================
# FIELD SERVICE FIXTURES
# ============================================================================

@pytest.fixture
def work_order_data():
    """Sample work order data for testing."""
    return {
        'title': 'Fix Broken Window',
        'description': 'Window in apartment 3A needs repair',
        'priority': 'high',
        'status': 'open',
        'estimated_hours': 2.5,
    }

@pytest.fixture
def sample_work_order(db, sample_tenant, sample_vendor, work_order_data):
    """Create a sample work order for testing."""
    try:
        from apps.fieldservice.models import WorkOrder
        work_order = WorkOrder.objects.create(
            tenant=sample_tenant,
            vendor=sample_vendor,
            **work_order_data
        )
        return work_order
    except ImportError:
        pytest.fail("WorkOrder model not implemented - TDD failing test")

# ============================================================================
# DOCUMENT FIXTURES
# ============================================================================

@pytest.fixture
def document_data():
    """Sample document data for testing."""
    return {
        'name': 'Test Contract',
        'document_type': 'contract',
        'content': 'Sample contract content',
        'template_used': 'standard_lease_agreement',
    }

@pytest.fixture
def sample_document(db, sample_tenant, document_data):
    """Create a sample document for testing."""
    try:
        from apps.documents.models import Document
        document = Document.objects.create(tenant=sample_tenant, **document_data)
        return document
    except ImportError:
        pytest.fail("Document model not implemented - TDD failing test")

# ============================================================================
# PERFORMANCE FIXTURES
# ============================================================================

@pytest.fixture
def large_dataset(db, sample_tenant):
    """Create a large dataset for performance testing."""
    try:
        from apps.crm.models import Lead
        leads = []
        for i in range(1000):
            leads.append(Lead(
                tenant=sample_tenant,
                name=f'Test Lead {i}',
                email=f'lead{i}@test.com',
                phone=f'555-{i:04d}',
                status='new'
            ))
        Lead.objects.bulk_create(leads)
        return leads
    except ImportError:
        pytest.fail("Large dataset creation failed - models not implemented")

# ============================================================================
# FACTORY FIXTURES
# ============================================================================

class TenantFactory(django_factory.DjangoModelFactory):
    """Factory for creating Tenant objects."""
    class Meta:
        model = 'tenants.Tenant'
    
    name = factory.Faker('company')
    legal_name = factory.LazyAttribute(lambda obj: f"{obj.name} LLC")
    slug = factory.LazyAttribute(lambda obj: obj.name.lower().replace(' ', '-'))
    email = factory.Faker('company_email')
    phone = factory.Faker('phone_number')
    
    # Address
    address_line1 = factory.Faker('street_address')
    city = factory.Faker('city')
    state_province = factory.Faker('state')
    postal_code = factory.Faker('zipcode')
    country = 'US'
    
    # Subscription
    subscription_tier = factory.Iterator(['TRIAL', 'BASIC', 'PROFESSIONAL', 'ENTERPRISE'])
    is_active = True
    is_verified = True


class UserFactory(django_factory.DjangoModelFactory):
    """Factory for creating User objects."""
    class Meta:
        model = User
    
    email = factory.Faker('email')
    first_name = factory.Faker('first_name')
    last_name = factory.Faker('last_name')
    tenant = SubFactory(TenantFactory)
    role = factory.Iterator(['AGENT', 'MANAGER', 'ADMIN'])
    is_active = True
    is_verified = True


# Temporarily disabled - properties app is disabled
# class PropertyFactory(django_factory.DjangoModelFactory):
#     """Factory for creating Property test objects."""
#     
#     class Meta:
#         model = 'properties.Property'
    
#     tenant = SubFactory(TenantFactory)
#     name = factory.Faker('company')
#     property_type = factory.Iterator(['apartment', 'house', 'condo', 'townhouse', 'commercial'])
#     status = factory.Iterator(['active', 'inactive', 'under_construction', 'sold'])
#     
#     # Address fields
#     street_address = factory.Faker('street_address')
#     city = factory.Faker('city')
#     state = factory.Faker('state_abbr')
#     zip_code = factory.Faker('zipcode')
#     country = 'USA'
#     
#     # Financial fields
#     purchase_price = factory.LazyFunction(lambda: Decimal(str(factory.Faker('random_int', min=100000, max=2000000).generate())))
#     market_value = factory.LazyAttribute(lambda obj: obj.purchase_price * Decimal('1.1'))
#     
#     # Property details
#     year_built = factory.Faker('random_int', min=1950, max=2023)
#     total_units = factory.Faker('random_int', min=1, max=100)
#     total_square_feet = factory.Faker('random_int', min=500, max=10000)
#     lot_size = factory.LazyAttribute(lambda obj: obj.total_square_feet * Decimal('0.5'))
#     
#     # Location
#     latitude = factory.Faker('latitude')
#     longitude = factory.Faker('longitude')
#     
#     # Property manager
#     property_manager = SubFactory(UserFactory)


# Temporarily disabled - properties app is disabled
# class UnitFactory(django_factory.DjangoModelFactory):
#     """Factory for creating Unit test objects."""
#     
#     class Meta:
#         model = 'properties.Unit'
#     
#     property = SubFactory(PropertyFactory)
#     unit_number = factory.Sequence(lambda n: f"Unit {n}")
#     unit_type = factory.Iterator(['studio', '1br1ba', '2br1ba', '2br2ba', '3br2ba', '3br3ba', '4br3ba'])
#     
#     # Unit details
#     bedrooms = factory.LazyAttribute(lambda obj: int(obj.unit_type[0]) if obj.unit_type[0].isdigit() else 0)
#     bathrooms = factory.LazyAttribute(lambda obj: int(obj.unit_type[3]) if len(obj.unit_type) > 3 and obj.unit_type[3].isdigit() else 1)
#     square_feet = factory.Faker('random_int', min=400, max=2000)
#     floor_number = factory.Faker('random_int', min=1, max=20)
#     
#     # Rental information
#     base_rent = factory.LazyFunction(lambda: Decimal(str(factory.Faker('random_int', min=800, max=5000).generate())))
#     security_deposit = factory.LazyAttribute(lambda obj: obj.base_rent)
#     pet_deposit = factory.LazyFunction(lambda: Decimal(str(factory.Faker('random_int', min=200, max=500).generate())))
#     
#     # Status
#     status = factory.Iterator(['vacant', 'occupied', 'maintenance', 'pending_lease'])
#     available_date = factory.Faker('future_date', end_date='+30d')
#     
#     # Features
#     has_balcony = factory.Faker('boolean', chance_of_getting_true=40)
#     has_parking = factory.Faker('boolean', chance_of_getting_true=60)
#     parking_spaces = factory.LazyAttribute(lambda obj: factory.Faker('random_int', min=1, max=2).generate() if obj.has_parking else 0)
#     has_storage = factory.Faker('boolean', chance_of_getting_true=30)
#     pets_allowed = factory.Faker('boolean', chance_of_getting_true=50)


# Temporarily disabled - leases app depends on properties app which is disabled
# class LeaseFactory(django_factory.DjangoModelFactory):
#     """Factory for creating Lease test objects."""
#     
#     class Meta:
#         model = 'leases.Lease'
#     
#     tenant = SubFactory(TenantFactory)
#     unit = SubFactory(UnitFactory)
#     lessee = SubFactory(UserFactory)
#     
#     # Lease dates
#     start_date = factory.Faker('date_between', start_date='-30d', end_date='+30d')
#     end_date = factory.LazyAttribute(lambda obj: obj.start_date + timedelta(days=365))
#     move_in_date = factory.LazyAttribute(lambda obj: obj.start_date)
#     
#     # Financial terms
#     monthly_rent = factory.LazyFunction(lambda: Decimal(str(factory.Faker('random_int', min=1000, max=5000).generate())))
#     security_deposit = factory.LazyAttribute(lambda obj: obj.monthly_rent * 2)
#     pet_deposit = factory.LazyFunction(lambda: Decimal(str(factory.Faker('random_int', min=200, max=500).generate())))
#     
#     # Lease details
#     lease_type = factory.Iterator(['fixed', 'month_to_month', 'lease_to_own'])
#     status = factory.Iterator(['draft', 'active', 'expired', 'terminated', 'renewed'])
#     
#     # Payment terms
#     payment_due_day = factory.Faker('random_int', min=1, max=28)
#     late_fee_amount = factory.LazyFunction(lambda: Decimal(str(factory.Faker('random_int', min=200, max=500).generate())))
#     late_fee_grace_period = factory.Faker('random_int', min=3, max=10)
#     
#     # Renewal tracking
#     auto_renew = factory.Faker('boolean', chance_of_getting_true=30)
#     renewal_notice_days = factory.Faker('random_int', min=30, max=90)


# Temporarily disabled - leases app depends on properties app which is disabled
# class LeasePaymentFactory(django_factory.DjangoModelFactory):
#     """Factory for creating LeasePayment test objects."""
#     
#     class Meta:
#         model = 'leases.LeasePayment'
#     
#     lease = SubFactory(LeaseFactory)
#     
#     # Payment details
#     payment_type = factory.Iterator(['rent', 'security_deposit', 'pet_deposit', 'late_fee', 'other'])
#     amount_due = factory.LazyFunction(lambda: Decimal(str(factory.Faker('random_int', min=500, max=3000).generate())))
#     amount_paid = factory.LazyAttribute(lambda obj: obj.amount_due if factory.Faker('boolean', chance_of_getting_true=70).generate() else Decimal('0'))
#     
#     # Payment dates
#     due_date = factory.Faker('date_between', start_date='-90d', end_date='+90d')
#     payment_date = factory.LazyAttribute(lambda obj: obj.due_date + timedelta(days=factory.Faker('random_int', min=-5, max=15).generate()) if obj.amount_paid > 0 else None)
#     
#     # Payment method and status
#     payment_method = factory.Iterator(['bank_transfer', 'credit_card', 'cash', 'check', 'online'])
#     status = factory.LazyAttribute(lambda obj: 'paid' if obj.amount_paid >= obj.amount_due else ('partial' if obj.amount_paid > 0 else 'pending'))
#     
#     # Additional details
#     notes = factory.Faker('sentence')
#     transaction_id = factory.Faker('uuid4')


@pytest.fixture
def user_factory():
    """Return user factory."""
    return UserFactory

@pytest.fixture
def tenant_factory():
    """Return tenant factory."""
    return TenantFactory

# Temporarily disabled - properties and leases apps are disabled
# @pytest.fixture
# def property_factory():
#     """Return property factory."""
#     return PropertyFactory
# 
# @pytest.fixture
# def unit_factory():
#     """Return unit factory."""
#     return UnitFactory
# 
# @pytest.fixture
# def lease_factory():
#     """Return lease factory."""
#     return LeaseFactory

# Temporarily disabled - leases app is disabled
# @pytest.fixture
# def lease_payment_factory():
#     """Return lease payment factory."""
#     return LeasePaymentFactory