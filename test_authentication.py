"""
Test authentication endpoints.
"""
import os
import sys
import django
import json
from datetime import datetime

# Setup Django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'leasemax.settings.development')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
django.setup()

from django.test import TestCase
from rest_framework.test import APIClient
from apps.users.models import User
from apps.tenants.models import Tenant

def test_tenant_registration():
    """Test tenant registration with owner user."""
    client = APIClient()
    
    print("[TEST] Testing tenant registration...")
    
    data = {
        'name': 'Test Company',
        'slug': 'test-company',
        'email': 'company@example.com',
        'phone': '+1234567890',
        'address_line1': '123 Test Street',
        'city': 'Test City',
        'state_province': 'TS',
        'postal_code': '12345',
        'country': 'US',
        'owner_email': 'owner@example.com',
        'owner_password': 'TestPass123!',
        'owner_first_name': 'John',
        'owner_last_name': 'Owner'
    }
    
    response = client.post('/api/v1/auth/register/tenant/', data, format='json')
    
    if response.status_code == 201:
        print(f"[OK] Tenant registration successful")
        result = response.json()
        print(f"  - Tenant: {result['tenant']['name']} (ID: {result['tenant']['tenant_id']})")
        print(f"  - Owner: {result['user']['email']}")
        print(f"  - Access token received: {'access' in result}")
        return result
    else:
        print(f"[ERROR] Tenant registration failed: {response.status_code}")
        print(f"  Response: {response.content}")
        return None

def test_user_login(email, password):
    """Test user login."""
    client = APIClient()
    
    print(f"[TEST] Testing login for {email}...")
    
    data = {
        'email': email,
        'password': password
    }
    
    response = client.post('/api/v1/auth/login/', data, format='json')
    
    if response.status_code == 200:
        print(f"[OK] Login successful")
        result = response.json()
        print(f"  - User: {result['user']['email']}")
        print(f"  - Role: {result['user']['role']}")
        print(f"  - Access token received: {'access' in result}")
        return result
    else:
        print(f"[ERROR] Login failed: {response.status_code}")
        print(f"  Response: {response.content}")
        return None

def test_user_registration():
    """Test regular user registration."""
    client = APIClient()
    
    print("[TEST] Testing user registration...")
    
    data = {
        'email': 'newuser@example.com',
        'password': 'UserPass123!',
        'password_confirm': 'UserPass123!',
        'first_name': 'New',
        'last_name': 'User',
        'phone': '+9876543210'
    }
    
    response = client.post('/api/v1/auth/register/', data, format='json')
    
    if response.status_code == 201:
        print(f"[OK] User registration successful")
        result = response.json()
        print(f"  - User: {result['user']['email']}")
        print(f"  - Name: {result['user']['full_name']}")
        return result
    else:
        print(f"[ERROR] User registration failed: {response.status_code}")
        print(f"  Response: {response.content}")
        return None

def test_jwt_token():
    """Test JWT token obtain."""
    client = APIClient()
    
    print("[TEST] Testing JWT token obtain...")
    
    # First create a user
    user = User.objects.create_user(
        email='jwt_test@example.com',
        password='JWTPass123!',
        first_name='JWT',
        last_name='Test'
    )
    
    data = {
        'email': 'jwt_test@example.com',
        'password': 'JWTPass123!'
    }
    
    response = client.post('/api/v1/auth/token/', data, format='json')
    
    if response.status_code == 200:
        print(f"[OK] JWT token obtain successful")
        result = response.json()
        print(f"  - Access token received: {'access' in result}")
        print(f"  - Refresh token received: {'refresh' in result}")
        
        # Test token refresh
        refresh_response = client.post(
            '/api/v1/auth/token/refresh/', 
            {'refresh': result['refresh']}, 
            format='json'
        )
        
        if refresh_response.status_code == 200:
            print(f"[OK] Token refresh successful")
        else:
            print(f"[ERROR] Token refresh failed: {refresh_response.status_code}")
        
        return result
    else:
        print(f"[ERROR] JWT token obtain failed: {response.status_code}")
        print(f"  Response: {response.content}")
        return None

def test_authenticated_endpoint(access_token):
    """Test authenticated endpoint."""
    client = APIClient()
    
    print("[TEST] Testing authenticated endpoint...")
    
    # Set authorization header
    client.credentials(HTTP_AUTHORIZATION=f'Bearer {access_token}')
    
    response = client.get('/api/v1/auth/me/')
    
    if response.status_code == 200:
        print(f"[OK] Authenticated request successful")
        result = response.json()
        print(f"  - User: {result['email']}")
        print(f"  - Name: {result['full_name']}")
        return result
    else:
        print(f"[ERROR] Authenticated request failed: {response.status_code}")
        print(f"  Response: {response.content}")
        return None

def cleanup_test_data():
    """Clean up test data."""
    print("[CLEANUP] Removing test data...")
    User.objects.filter(email__in=[
        'owner@example.com',
        'newuser@example.com', 
        'jwt_test@example.com'
    ]).delete()
    Tenant.objects.filter(slug='test-company').delete()
    print("[OK] Test data cleaned up")

if __name__ == "__main__":
    print("\n== Testing Authentication Endpoints ==\n")
    
    # Clean up any existing test data first
    cleanup_test_data()
    
    try:
        # Test tenant registration
        tenant_result = test_tenant_registration()
        print()
        
        # Test user login
        if tenant_result:
            login_result = test_user_login('owner@example.com', 'TestPass123!')
            print()
        
        # Test user registration
        user_result = test_user_registration()
        print()
        
        # Test JWT token
        jwt_result = test_jwt_token()
        print()
        
        # Test authenticated endpoint
        if jwt_result and 'access' in jwt_result:
            test_authenticated_endpoint(jwt_result['access'])
            print()
        
        # Clean up
        cleanup_test_data()
        
        print("\n[SUCCESS] All authentication tests completed!")
        
    except Exception as e:
        print(f"\n[ERROR] Test failed: {e}")
        import traceback
        traceback.print_exc()