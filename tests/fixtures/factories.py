"""
Test Factories for LeaseMax TDD Test Suite
Provides comprehensive factory classes for creating test data.
"""

import factory
from factory import django as django_factory
from factory.faker import Faker
from django.contrib.auth import get_user_model
from datetime import datetime, timedelta
from decimal import Decimal
import random

User = get_user_model()

# ============================================================================
# BASE FACTORIES
# ============================================================================

class TenantFactory(django_factory.DjangoModelFactory):
    """Factory for creating Tenant objects."""
    
    class Meta:
        try:
            from apps.tenants.models import Tenant
            model = Tenant
        except ImportError:
            # Model doesn't exist yet - TDD failing test
            model = None
    
    name = factory.Sequence(lambda n: f'Test Tenant {n}')
    slug = factory.LazyAttribute(lambda obj: obj.name.lower().replace(' ', '-'))
    schema_name = factory.LazyAttribute(lambda obj: obj.slug.replace('-', '_'))
    domain = factory.LazyAttribute(lambda obj: f'{obj.slug}.localhost')
    is_active = True
    created_at = factory.LazyFunction(datetime.now)


class TenantDomainFactory(django_factory.DjangoModelFactory):
    """Factory for creating TenantDomain objects."""
    
    class Meta:
        try:
            from apps.tenants.models import TenantDomain
            model = TenantDomain
        except ImportError:
            model = None
    
    tenant = factory.SubFactory(TenantFactory)
    domain = factory.LazyAttribute(lambda obj: f'{obj.tenant.slug}.localhost')
    is_primary = True
    is_https = False


class UserFactory(django_factory.DjangoModelFactory):
    """Factory for creating User objects."""
    
    class Meta:
        model = User
    
    username = factory.Sequence(lambda n: f'user{n}')
    email = factory.LazyAttribute(lambda obj: f'{obj.username}@example.com')
    first_name = factory.Faker('first_name')
    last_name = factory.Faker('last_name')
    is_active = True
    is_staff = False
    is_superuser = False
    date_joined = factory.LazyFunction(datetime.now)
    tenant = factory.SubFactory(TenantFactory)


class AdminUserFactory(UserFactory):
    """Factory for creating admin users."""
    
    is_staff = True
    is_superuser = True
    username = factory.Sequence(lambda n: f'admin{n}')
    email = factory.LazyAttribute(lambda obj: f'{obj.username}@admin.com')


# ============================================================================
# CRM FACTORIES
# ============================================================================

class LeadSourceFactory(django_factory.DjangoModelFactory):
    """Factory for creating LeadSource objects."""
    
    class Meta:
        try:
            from apps.crm.models import LeadSource
            model = LeadSource
        except ImportError:
            model = None
    
    name = factory.Iterator([
        'Website', 'Referral', 'Email Campaign', 'Cold Call', 
        'Social Media', 'Trade Show', 'Partner'
    ])
    description = factory.LazyAttribute(lambda obj: f'Leads from {obj.name}')
    is_active = True
    tenant = factory.SubFactory(TenantFactory)


class LeadFactory(django_factory.DjangoModelFactory):
    """Factory for creating Lead objects."""
    
    class Meta:
        try:
            from apps.crm.models import Lead
            model = Lead
        except ImportError:
            model = None
    
    tenant = factory.SubFactory(TenantFactory)
    name = factory.Faker('name')
    email = factory.Faker('email')
    phone = factory.Faker('phone_number')
    company = factory.Faker('company')
    status = factory.Iterator([
        'new', 'attempted_contact', 'contacted', 
        'pre_qualified', 'not_qualified', 'junk', 'lost'
    ])
    source = factory.SubFactory(LeadSourceFactory)
    property_type = factory.Iterator([
        'apartment', 'house', 'condo', 'townhouse', 'studio'
    ])
    location = factory.Faker('city')
    budget_min = factory.LazyFunction(lambda: random.randint(500, 2000))
    budget_max = factory.LazyAttribute(lambda obj: obj.budget_min + random.randint(500, 2000))
    notes = factory.Faker('text')
    score = factory.LazyFunction(lambda: random.randint(0, 100))
    created_at = factory.LazyFunction(datetime.now)
    updated_at = factory.LazyFunction(datetime.now)


class HighValueLeadFactory(LeadFactory):
    """Factory for creating high-value leads."""
    
    budget_min = factory.LazyFunction(lambda: random.randint(3000, 5000))
    budget_max = factory.LazyAttribute(lambda obj: obj.budget_min + random.randint(2000, 5000))
    property_type = factory.Iterator(['luxury_apartment', 'penthouse', 'mansion'])
    company = factory.Faker('company')
    score = factory.LazyFunction(lambda: random.randint(70, 100))


class LeadBucketFactory(django_factory.DjangoModelFactory):
    """Factory for creating LeadBucket objects."""
    
    class Meta:
        try:
            from apps.crm.models import LeadBucket
            model = LeadBucket
        except ImportError:
            model = None
    
    name = factory.Iterator([
        'New Lead', 'Attempted Contact', 'Contacted', 
        'Pre-Qualified', 'Not Qualified', 'Junk', 'Lost'
    ])
    description = factory.LazyAttribute(lambda obj: f'Bucket for {obj.name} leads')
    order = factory.Sequence(lambda n: n)
    tenant = factory.SubFactory(TenantFactory)
    is_system_bucket = True
    sla_hours = factory.LazyFunction(lambda: random.choice([24, 48, 72]))


# ============================================================================
# DEAL FACTORIES
# ============================================================================

class DealStageFactory(django_factory.DjangoModelFactory):
    """Factory for creating DealStage objects."""
    
    class Meta:
        try:
            from apps.deals.models import DealStage
            model = DealStage
        except ImportError:
            model = None
    
    name = factory.Iterator([
        'Qualification', 'Verification', 'Offer Calculation', 
        'Approvals', 'Offer Sent', 'Negotiation', 'Legal Review',
        'Town Planning', 'Payment Approval', 'Closed Won', 'Closed Lost'
    ])
    description = factory.LazyAttribute(lambda obj: f'Deal stage: {obj.name}')
    order = factory.Sequence(lambda n: n)
    probability = factory.LazyFunction(lambda: random.randint(10, 90))
    tenant = factory.SubFactory(TenantFactory)
    is_system_stage = True


class DealFactory(django_factory.DjangoModelFactory):
    """Factory for creating Deal objects."""
    
    class Meta:
        try:
            from apps.deals.models import Deal
            model = Deal
        except ImportError:
            model = None
    
    tenant = factory.SubFactory(TenantFactory)
    lead = factory.SubFactory(LeadFactory)
    title = factory.LazyAttribute(lambda obj: f'Deal for {obj.lead.name}')
    value = factory.LazyFunction(lambda: Decimal(str(random.randint(50000, 500000))))
    stage = factory.SubFactory(DealStageFactory)
    probability = factory.LazyAttribute(lambda obj: obj.stage.probability)
    expected_close_date = factory.LazyFunction(lambda: datetime.now() + timedelta(days=random.randint(30, 180)))
    assigned_to = factory.SubFactory(UserFactory)
    notes = factory.Faker('text')
    created_at = factory.LazyFunction(datetime.now)
    updated_at = factory.LazyFunction(datetime.now)


# ============================================================================
# VENDOR FACTORIES
# ============================================================================

class VendorFactory(django_factory.DjangoModelFactory):
    """Factory for creating Vendor objects."""
    
    class Meta:
        try:
            from apps.vendors.models import Vendor
            model = Vendor
        except ImportError:
            model = None
    
    tenant = factory.SubFactory(TenantFactory)
    company_name = factory.Faker('company')
    contact_name = factory.Faker('name')
    contact_email = factory.Faker('email')
    contact_phone = factory.Faker('phone_number')
    address = factory.Faker('address')
    service_categories = factory.List([
        factory.Iterator(['maintenance', 'cleaning', 'landscaping', 'security'])
        for _ in range(2)
    ])
    geographic_coverage = factory.Faker('city')
    rating = factory.LazyFunction(lambda: round(random.uniform(1.0, 5.0), 1))
    is_active = True
    created_at = factory.LazyFunction(datetime.now)


class WorkOrderFactory(django_factory.DjangoModelFactory):
    """Factory for creating WorkOrder objects."""
    
    class Meta:
        try:
            from apps.fieldservice.models import WorkOrder
            model = WorkOrder
        except ImportError:
            model = None
    
    tenant = factory.SubFactory(TenantFactory)
    vendor = factory.SubFactory(VendorFactory)
    title = factory.Faker('sentence')
    description = factory.Faker('text')
    priority = factory.Iterator(['low', 'medium', 'high', 'urgent'])
    status = factory.Iterator(['open', 'assigned', 'in_progress', 'completed', 'cancelled'])
    property_address = factory.Faker('address')
    estimated_hours = factory.LazyFunction(lambda: round(random.uniform(1.0, 8.0), 1))
    actual_hours = factory.LazyAttribute(lambda obj: obj.estimated_hours + random.uniform(-0.5, 1.0))
    created_at = factory.LazyFunction(datetime.now)
    scheduled_date = factory.LazyFunction(lambda: datetime.now() + timedelta(days=random.randint(1, 7)))


# ============================================================================
# AUTHENTICATION FACTORIES
# ============================================================================

class RoleFactory(django_factory.DjangoModelFactory):
    """Factory for creating Role objects."""
    
    class Meta:
        try:
            from apps.authentication.models import Role
            model = Role
        except ImportError:
            model = None
    
    name = factory.Iterator([
        'Super Admin', 'Admin', 'Manager', 'Sales Rep', 'Viewer'
    ])
    description = factory.LazyAttribute(lambda obj: f'{obj.name} role')
    tenant = factory.SubFactory(TenantFactory)
    is_system_role = True
    created_at = factory.LazyFunction(datetime.now)


class CustomPermissionFactory(django_factory.DjangoModelFactory):
    """Factory for creating CustomPermission objects."""
    
    class Meta:
        try:
            from apps.authentication.models import CustomPermission
            model = CustomPermission
        except ImportError:
            model = None
    
    name = factory.Faker('sentence')
    codename = factory.Sequence(lambda n: f'perm_{n}')
    description = factory.LazyAttribute(lambda obj: f'Permission: {obj.name}')
    module = factory.Iterator(['crm', 'deals', 'vendors', 'users', 'tenants'])
    is_system_permission = True


class UserRoleFactory(django_factory.DjangoModelFactory):
    """Factory for creating UserRole objects."""
    
    class Meta:
        try:
            from apps.authentication.models import UserRole
            model = UserRole
        except ImportError:
            model = None
    
    user = factory.SubFactory(UserFactory)
    role = factory.SubFactory(RoleFactory)
    tenant = factory.SubFactory(TenantFactory)
    assigned_by = factory.SubFactory(UserFactory)
    assigned_at = factory.LazyFunction(datetime.now)
    expires_at = factory.LazyFunction(lambda: datetime.now() + timedelta(days=365))
    is_active = True


# ============================================================================
# MIGRATION FACTORIES
# ============================================================================

class MigrationJobFactory(django_factory.DjangoModelFactory):
    """Factory for creating MigrationJob objects."""
    
    class Meta:
        try:
            from apps.migration.models import MigrationJob
            model = MigrationJob
        except ImportError:
            model = None
    
    tenant = factory.SubFactory(TenantFactory)
    source_type = factory.Iterator(['zoho_crm', 'csv', 'salesforce', 'excel'])
    status = factory.Iterator(['pending', 'in_progress', 'completed', 'failed'])
    total_records = factory.LazyFunction(lambda: random.randint(100, 10000))
    processed_records = factory.LazyAttribute(lambda obj: random.randint(0, obj.total_records))
    successful_records = factory.LazyAttribute(lambda obj: random.randint(0, obj.processed_records))
    failed_records = factory.LazyAttribute(lambda obj: obj.processed_records - obj.successful_records)
    accuracy_percentage = factory.LazyAttribute(
        lambda obj: round((obj.successful_records / obj.total_records) * 100, 2) if obj.total_records > 0 else 0
    )
    mapping_config = factory.Dict({
        'name': 'Name',
        'email': 'Email',
        'phone': 'Phone'
    })
    created_at = factory.LazyFunction(datetime.now)


class MigrationRecordFactory(django_factory.DjangoModelFactory):
    """Factory for creating MigrationRecord objects."""
    
    class Meta:
        try:
            from apps.migration.models import MigrationRecord
            model = MigrationRecord
        except ImportError:
            model = None
    
    migration_job = factory.SubFactory(MigrationJobFactory)
    source_data = factory.Dict({
        'Name': factory.Faker('name'),
        'Email': factory.Faker('email'),
        'Phone': factory.Faker('phone_number')
    })
    transformed_data = factory.Dict({
        'name': factory.Faker('name'),
        'email': factory.Faker('email'),
        'phone': factory.Faker('phone_number')
    })
    target_model = factory.Iterator(['Lead', 'Contact', 'Deal'])
    target_id = factory.LazyFunction(lambda: random.randint(1, 1000))
    status = factory.Iterator(['success', 'failed', 'skipped'])
    errors = factory.List([])
    warnings = factory.List([])


# ============================================================================
# DOCUMENT FACTORIES
# ============================================================================

class DocumentFactory(django_factory.DjangoModelFactory):
    """Factory for creating Document objects."""
    
    class Meta:
        try:
            from apps.documents.models import Document
            model = Document
        except ImportError:
            model = None
    
    tenant = factory.SubFactory(TenantFactory)
    name = factory.Faker('file_name')
    document_type = factory.Iterator(['contract', 'proposal', 'invoice', 'receipt'])
    content = factory.Faker('text')
    template_used = factory.Iterator(['standard_lease', 'premium_contract', 'basic_proposal'])
    created_by = factory.SubFactory(UserFactory)
    created_at = factory.LazyFunction(datetime.now)
    updated_at = factory.LazyFunction(datetime.now)


class DocumentTemplateFactory(django_factory.DjangoModelFactory):
    """Factory for creating DocumentTemplate objects."""
    
    class Meta:
        try:
            from apps.documents.models import DocumentTemplate
            model = DocumentTemplate
        except ImportError:
            model = None
    
    tenant = factory.SubFactory(TenantFactory)
    name = factory.Faker('catch_phrase')
    description = factory.Faker('sentence')
    template_type = factory.Iterator(['contract', 'proposal', 'email', 'sms'])
    content = factory.Faker('text')
    variables = factory.List(['{{name}}', '{{email}}', '{{property_address}}'])
    is_active = True
    created_by = factory.SubFactory(UserFactory)
    created_at = factory.LazyFunction(datetime.now)


# ============================================================================
# ANALYTICS FACTORIES
# ============================================================================

class ReportFactory(django_factory.DjangoModelFactory):
    """Factory for creating Report objects."""
    
    class Meta:
        try:
            from apps.analytics.models import Report
            model = Report
        except ImportError:
            model = None
    
    tenant = factory.SubFactory(TenantFactory)
    name = factory.Faker('catch_phrase')
    description = factory.Faker('sentence')
    report_type = factory.Iterator(['leads', 'deals', 'vendors', 'performance'])
    config = factory.Dict({
        'filters': {},
        'columns': ['name', 'email', 'status'],
        'sort_by': 'created_at'
    })
    created_by = factory.SubFactory(UserFactory)
    is_shared = False
    created_at = factory.LazyFunction(datetime.now)


# ============================================================================
# UTILITY FUNCTIONS
# ============================================================================

def create_tenant_with_users(num_users=5):
    """Create a tenant with specified number of users."""
    tenant = TenantFactory()
    users = []
    
    # Create admin user
    admin = AdminUserFactory(tenant=tenant)
    users.append(admin)
    
    # Create regular users
    for _ in range(num_users - 1):
        user = UserFactory(tenant=tenant)
        users.append(user)
    
    return tenant, users


def create_crm_test_data(tenant):
    """Create comprehensive CRM test data for a tenant."""
    # Create lead sources
    sources = LeadSourceFactory.create_batch(5, tenant=tenant)
    
    # Create lead buckets
    buckets = LeadBucketFactory.create_batch(8, tenant=tenant)
    
    # Create leads
    leads = []
    for _ in range(20):
        lead = LeadFactory(tenant=tenant, source=random.choice(sources))
        leads.append(lead)
    
    # Create some high-value leads
    high_value_leads = HighValueLeadFactory.create_batch(5, tenant=tenant)
    leads.extend(high_value_leads)
    
    # Create deal stages
    stages = DealStageFactory.create_batch(10, tenant=tenant)
    
    # Create deals for some leads
    deals = []
    for lead in random.sample(leads, 10):
        deal = DealFactory(tenant=tenant, lead=lead, stage=random.choice(stages))
        deals.append(deal)
    
    return {
        'sources': sources,
        'buckets': buckets,
        'leads': leads,
        'stages': stages,
        'deals': deals
    }


def create_vendor_test_data(tenant, num_vendors=10, num_work_orders=20):
    """Create vendor and work order test data."""
    vendors = VendorFactory.create_batch(num_vendors, tenant=tenant)
    
    work_orders = []
    for _ in range(num_work_orders):
        work_order = WorkOrderFactory(tenant=tenant, vendor=random.choice(vendors))
        work_orders.append(work_order)
    
    return {
        'vendors': vendors,
        'work_orders': work_orders
    }


def create_migration_test_data(tenant):
    """Create migration test data."""
    jobs = MigrationJobFactory.create_batch(3, tenant=tenant)
    
    records = []
    for job in jobs:
        job_records = MigrationRecordFactory.create_batch(
            random.randint(5, 20), 
            migration_job=job
        )
        records.extend(job_records)
    
    return {
        'jobs': jobs,
        'records': records
    }


def create_auth_test_data(tenant):
    """Create authentication and authorization test data."""
    # Create roles
    roles = RoleFactory.create_batch(5, tenant=tenant)
    
    # Create permissions
    permissions = CustomPermissionFactory.create_batch(20)
    
    # Assign permissions to roles
    for role in roles:
        role_permissions = random.sample(permissions, random.randint(3, 8))
        role.permissions.set(role_permissions)
    
    # Create users with roles
    users = UserFactory.create_batch(10, tenant=tenant)
    user_roles = []
    
    for user in users:
        user_role = UserRoleFactory(user=user, role=random.choice(roles), tenant=tenant)
        user_roles.append(user_role)
    
    return {
        'roles': roles,
        'permissions': permissions,
        'users': users,
        'user_roles': user_roles
    }


# ============================================================================
# PERFORMANCE TEST DATA
# ============================================================================

def create_large_dataset(tenant, dataset_size='medium'):
    """Create large datasets for performance testing."""
    sizes = {
        'small': {'leads': 100, 'deals': 50, 'vendors': 20},
        'medium': {'leads': 1000, 'deals': 500, 'vendors': 100},
        'large': {'leads': 10000, 'deals': 5000, 'vendors': 500}
    }
    
    config = sizes.get(dataset_size, sizes['medium'])
    
    # Create leads in batches for performance
    leads = LeadFactory.create_batch(config['leads'], tenant=tenant)
    
    # Create deals
    deals = []
    for i in range(config['deals']):
        deal = DealFactory(tenant=tenant, lead=random.choice(leads))
        deals.append(deal)
    
    # Create vendors
    vendors = VendorFactory.create_batch(config['vendors'], tenant=tenant)
    
    return {
        'leads': leads,
        'deals': deals,
        'vendors': vendors,
        'total_records': sum(config.values())
    }