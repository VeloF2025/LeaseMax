"""
Test lead capture API.
"""
import os
import sys
import django
import json

# Setup Django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'leasemax.settings.development')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
django.setup()

from rest_framework.test import APIClient
from apps.tenants.models import Tenant
from apps.users.models import User
from apps.crm.models import Lead


def create_test_tenant():
    """Create a test tenant."""
    print("[TEST] Creating test tenant...")
    
    # Check if already exists
    try:
        tenant = Tenant.objects.get(slug='demo-realty')
        print(f"[OK] Using existing tenant: {tenant.name}")
        return tenant
    except Tenant.DoesNotExist:
        pass
    
    tenant = Tenant.objects.create(
        name="Demo Realty",
        slug="demo-realty",
        email="info@demorealty.com",
        phone="+1234567890",
        address_line1="456 Demo Street",
        city="Demo City",
        state_province="DC",
        postal_code="54321",
        country="US"
    )
    print(f"[OK] Tenant created: {tenant.name} (ID: {tenant.tenant_id})")
    return tenant


def test_public_lead_capture():
    """Test public lead capture endpoint."""
    client = APIClient()
    tenant = create_test_tenant()
    
    print("\n[TEST] Testing public lead capture with tenant_id...")
    
    data = {
        'tenant_id': tenant.tenant_id,
        'first_name': 'John',
        'last_name': 'Prospect',
        'email': 'john.prospect@example.com',
        'phone': '+9876543210',
        'source': 'WEBSITE',
        'property_interest': '2BR Apartment in Downtown',
        'message': 'I am interested in viewing this property next week.'
    }
    
    response = client.post('/api/v1/crm/public/capture/', data, format='json')
    
    if response.status_code == 201:
        print(f"[OK] Lead captured successfully")
        result = response.json()
        print(f"  - Message: {result['detail']}")
        print(f"  - Lead ID: {result['lead_id']}")
        return result
    else:
        print(f"[ERROR] Lead capture failed: {response.status_code}")
        print(f"  Response: {response.content}")
        return None


def test_public_lead_capture_with_slug():
    """Test public lead capture with tenant slug."""
    client = APIClient()
    tenant = create_test_tenant()
    
    print("\n[TEST] Testing public lead capture with tenant_slug...")
    
    data = {
        'tenant_slug': tenant.slug,
        'first_name': 'Jane',
        'last_name': 'Customer',
        'email': 'jane.customer@example.com',
        'phone': '+1122334455',
        'source': 'REFERRAL',
        'message': 'Referred by a friend.'
    }
    
    response = client.post('/api/v1/crm/public/capture/', data, format='json')
    
    if response.status_code == 201:
        print(f"[OK] Lead captured successfully with slug")
        result = response.json()
        print(f"  - Lead ID: {result['lead_id']}")
        return result
    else:
        print(f"[ERROR] Lead capture failed: {response.status_code}")
        print(f"  Response: {response.content}")
        return None


def test_authenticated_lead_access():
    """Test authenticated access to leads."""
    client = APIClient()
    tenant = create_test_tenant()
    
    print("\n[TEST] Testing authenticated lead access...")
    
    # Create a user for the tenant
    user = User.objects.create_user(
        email='agent@demorealty.com',
        password='AgentPass123!',
        first_name='Agent',
        last_name='Smith',
        tenant=tenant,
        role='AGENT'
    )
    
    # Login
    login_response = client.post('/api/v1/auth/login/', {
        'email': 'agent@demorealty.com',
        'password': 'AgentPass123!'
    })
    
    if login_response.status_code != 200:
        print(f"[ERROR] Login failed: {login_response.status_code}")
        return None
    
    access_token = login_response.json()['access']
    print("[OK] Logged in successfully")
    
    # Set authorization header
    client.credentials(HTTP_AUTHORIZATION=f'Bearer {access_token}')
    
    # Get leads
    response = client.get('/api/v1/crm/leads/')
    
    if response.status_code == 200:
        print(f"[OK] Retrieved leads successfully")
        leads = response.json()
        if 'results' in leads:
            print(f"  - Total leads: {leads['count']}")
            for lead in leads['results'][:3]:  # Show first 3
                print(f"    - {lead['first_name']} {lead['last_name']} ({lead['email']})")
        return leads
    else:
        print(f"[ERROR] Failed to retrieve leads: {response.status_code}")
        print(f"  Response: {response.content}")
        return None


def test_lead_stats():
    """Test lead statistics endpoint."""
    client = APIClient()
    tenant = create_test_tenant()
    
    print("\n[TEST] Testing lead statistics endpoint...")
    
    # Get or create user
    try:
        user = User.objects.get(email='agent@demorealty.com')
    except User.DoesNotExist:
        user = User.objects.create_user(
            email='agent@demorealty.com',
            password='AgentPass123!',
            first_name='Agent',
            last_name='Smith',
            tenant=tenant,
            role='AGENT'
        )
    
    # Login
    login_response = client.post('/api/v1/auth/login/', {
        'email': 'agent@demorealty.com',
        'password': 'AgentPass123!'
    })
    
    access_token = login_response.json()['access']
    client.credentials(HTTP_AUTHORIZATION=f'Bearer {access_token}')
    
    # Get stats
    response = client.get('/api/v1/crm/leads/stats/')
    
    if response.status_code == 200:
        print(f"[OK] Retrieved lead statistics")
        stats = response.json()
        print(f"  - Total leads: {stats['total']}")
        print(f"  - By status: {stats['by_status']}")
        print(f"  - By source: {stats['by_source']}")
        return stats
    else:
        print(f"[ERROR] Failed to retrieve stats: {response.status_code}")
        return None


def cleanup_test_data():
    """Clean up test data."""
    print("\n[CLEANUP] Removing test data...")
    User.objects.filter(email='agent@demorealty.com').delete()
    Lead.objects.filter(email__in=[
        'john.prospect@example.com',
        'jane.customer@example.com'
    ]).delete()
    # Keep the tenant for future tests
    print("[OK] Test data cleaned up (tenant kept)")


if __name__ == "__main__":
    print("\n== Testing Lead Capture API ==\n")
    
    # Clean up any existing test data first
    cleanup_test_data()
    
    try:
        # Test public lead capture
        lead1 = test_public_lead_capture()
        lead2 = test_public_lead_capture_with_slug()
        
        # Test authenticated access
        leads = test_authenticated_lead_access()
        
        # Test statistics
        stats = test_lead_stats()
        
        # Clean up
        cleanup_test_data()
        
        print("\n[SUCCESS] All lead capture tests completed!")
        
    except Exception as e:
        print(f"\n[ERROR] Test failed: {e}")
        import traceback
        traceback.print_exc()