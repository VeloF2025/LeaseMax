"""
Basic test to verify models are working.
"""
import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'leasemax.settings.development')
django.setup()

import pytest
from apps.tenants.models import Tenant
from apps.users.models import User
from apps.crm.models import Lead

@pytest.mark.django_db
def test_tenant_creation():
    """Test that we can create a tenant."""
    # Try to get existing tenant first
    existing_tenant = Tenant.objects.filter(slug="test-company").first()
    if existing_tenant:
        print(f"[OK] Using existing tenant: {existing_tenant}")
        return existing_tenant
    
    tenant = Tenant.objects.create(
        name="Test Company",
        slug="test-company",
        email="test@example.com",
        phone="+1234567890",
        address_line1="123 Test St",
        city="Test City",
        state_province="Test State",
        postal_code="12345",
        country="US"
    )
    assert tenant.id is not None
    assert tenant.tenant_id is not None
    assert tenant.name == "Test Company"
    print(f"[OK] Tenant created: {tenant}")
    return tenant

@pytest.mark.django_db
def test_user_creation():
    """Test that we can create a user."""
    # Try to get existing user first
    existing_user = User.objects.filter(email="user@example.com").first()
    if existing_user:
        print(f"[OK] Using existing user: {existing_user}")
        return existing_user
        
    user = User.objects.create_user(
        email="user@example.com",
        password="testpass123",
        first_name="Test",
        last_name="User"
    )
    assert user.id is not None
    assert user.email == "user@example.com"
    print(f"[OK] User created: {user}")
    return user

@pytest.mark.django_db
def test_lead_creation():
    """Test that we can create a lead."""
    tenant = Tenant.objects.first()
    if not tenant:
        tenant = test_tenant_creation()
    
    lead = Lead.objects.create(
        tenant=tenant,
        first_name="John",
        last_name="Doe",
        email="john@example.com",
        phone="+1234567890",
        source="WEBSITE",
        status="NEW"
    )
    assert lead.id is not None
    assert lead.lead_id is not None
    assert lead.first_name == "John"
    print(f"[OK] Lead created: {lead}")
    return lead

if __name__ == "__main__":
    print("\n== Running basic model tests ==\n")
    
    try:
        tenant = test_tenant_creation()
        user = test_user_creation()
        lead = test_lead_creation()
        
        print("\n[SUCCESS] All basic tests passed!")
        print(f"\nCreated objects:")
        print(f"  - Tenant: {tenant.name} (ID: {tenant.tenant_id})")
        print(f"  - User: {user.email}")
        print(f"  - Lead: {lead.first_name} {lead.last_name} (ID: {lead.lead_id})")
        
    except Exception as e:
        print(f"\n[ERROR] Test failed: {e}")
        import traceback
        traceback.print_exc()