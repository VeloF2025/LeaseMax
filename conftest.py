"""
Global pytest configuration and fixtures for LeaseMax TDD test suite.
"""

import os
import django
import pytest
from django.conf import settings
from django.test import override_settings
from django.contrib.auth import get_user_model
from django.core.management import call_command
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken
import factory
from factory import django as django_factory

# Configure Django settings for testing
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'leasemax.settings.testing')
django.setup()

User = get_user_model()

# ============================================================================
# DATABASE FIXTURES
# ============================================================================

@pytest.fixture(scope='session')
def django_db_setup():
    """Set up the test database."""
    settings.DATABASES['default'] = {
        'ENGINE': 'django.contrib.gis.db.backends.spatialite',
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

class UserFactory(django_factory.DjangoModelFactory):
    """Factory for creating User objects."""
    class Meta:
        model = User
    
    username = factory.Sequence(lambda n: f'user{n}')
    email = factory.LazyAttribute(lambda obj: f'{obj.username}@example.com')
    first_name = factory.Faker('first_name')
    last_name = factory.Faker('last_name')
    is_active = True

@pytest.fixture
def user_factory():
    """Return user factory."""
    return UserFactory