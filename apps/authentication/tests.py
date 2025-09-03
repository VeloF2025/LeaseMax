"""
Tests for authentication functionality.
"""
import json
from datetime import timedelta
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase, APIClient
from rest_framework import status
from rest_framework_simplejwt.tokens import RefreshToken

from apps.tenants.models import Tenant, TenantInvitation
from apps.authentication.models import PasswordResetToken

User = get_user_model()


class AuthenticationTestCase(APITestCase):
    """Base test case for authentication tests."""
    
    def setUp(self):
        """Set up test data."""
        self.client = APIClient()
        
        # Create test tenant
        self.tenant = Tenant.objects.create(
            name="Test Company",
            slug="test-company",
            email="admin@test.com",
            phone="+27123456789",
            address_line1="123 Test St",
            city="Cape Town",
            state_province="Western Cape",
            postal_code="8000",
            country="ZA"
        )
        
        # Create test users
        self.owner_user = User.objects.create_user(
            email="owner@test.com",
            password="testpass123",
            first_name="Owner",
            last_name="User",
            tenant=self.tenant,
            role="OWNER",
            is_tenant_admin=True
        )
        
        self.admin_user = User.objects.create_user(
            email="admin@test.com",
            password="testpass123",
            first_name="Admin",
            last_name="User",
            tenant=self.tenant,
            role="ADMIN",
            is_tenant_admin=True
        )
        
        self.agent_user = User.objects.create_user(
            email="agent@test.com",
            password="testpass123",
            first_name="Agent",
            last_name="User",
            tenant=self.tenant,
            role="AGENT"
        )
        
        self.system_admin = User.objects.create_user(
            email="system@test.com",
            password="testpass123",
            first_name="System",
            last_name="Admin",
            is_system_admin=True
        )


class JWTAuthenticationTests(AuthenticationTestCase):
    """Test JWT authentication functionality."""
    
    def test_login_success(self):
        """Test successful login returns JWT tokens."""
        url = reverse('authentication:login')
        data = {
            'email': 'owner@test.com',
            'password': 'testpass123'
        }
        
        response = self.client.post(url, data)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('access', response.data)
        self.assertIn('refresh', response.data)
        self.assertIn('user', response.data)
        self.assertEqual(response.data['user']['email'], 'owner@test.com')
    
    def test_login_invalid_credentials(self):
        """Test login with invalid credentials."""
        url = reverse('authentication:login')
        data = {
            'email': 'owner@test.com',
            'password': 'wrongpassword'
        }
        
        response = self.client.post(url, data)
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertNotIn('access', response.data)
    
    def test_login_inactive_user(self):
        """Test login with inactive user account."""
        self.owner_user.is_active = False
        self.owner_user.save()
        
        url = reverse('authentication:login')
        data = {
            'email': 'owner@test.com',
            'password': 'testpass123'
        }
        
        response = self.client.post(url, data)
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
    
    def test_token_refresh(self):
        """Test JWT token refresh functionality."""
        refresh = RefreshToken.for_user(self.owner_user)
        
        url = reverse('authentication:token_refresh')
        data = {'refresh': str(refresh)}
        
        response = self.client.post(url, data)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('access', response.data)
    
    def test_logout(self):
        """Test logout functionality."""
        refresh = RefreshToken.for_user(self.owner_user)
        
        url = reverse('authentication:logout')
        data = {'refresh': str(refresh)}
        
        response = self.client.post(url, data)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
    
    def test_protected_endpoint_without_token(self):
        """Test accessing protected endpoint without authentication."""
        url = reverse('authentication:current_user')
        
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
    
    def test_protected_endpoint_with_token(self):
        """Test accessing protected endpoint with valid token."""
        refresh = RefreshToken.for_user(self.owner_user)
        access_token = refresh.access_token
        
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access_token}')
        
        url = reverse('authentication:current_user')
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['email'], 'owner@test.com')


class UserRegistrationTests(AuthenticationTestCase):
    """Test user registration functionality."""
    
    def test_user_registration_success(self):
        """Test successful user registration."""
        url = reverse('authentication:register')
        data = {
            'email': 'newuser@test.com',
            'password': 'newpass123!',
            'password_confirm': 'newpass123!',
            'first_name': 'New',
            'last_name': 'User'
        }
        
        response = self.client.post(url, data)
        
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIn('access', response.data)
        self.assertIn('refresh', response.data)
        self.assertTrue(User.objects.filter(email='newuser@test.com').exists())
    
    def test_user_registration_password_mismatch(self):
        """Test registration with password mismatch."""
        url = reverse('authentication:register')
        data = {
            'email': 'newuser@test.com',
            'password': 'newpass123!',
            'password_confirm': 'differentpass',
            'first_name': 'New',
            'last_name': 'User'
        }
        
        response = self.client.post(url, data)
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(User.objects.filter(email='newuser@test.com').exists())
    
    def test_user_registration_with_invitation(self):
        """Test user registration with invitation token."""
        # Create invitation
        invitation = TenantInvitation.objects.create(
            tenant=self.tenant,
            email='invited@test.com',
            role='AGENT',
            invited_by=self.owner_user,
            expires_at=timezone.now() + timedelta(days=7)
        )
        
        url = reverse('authentication:register')
        data = {
            'email': 'invited@test.com',
            'password': 'newpass123!',
            'password_confirm': 'newpass123!',
            'first_name': 'Invited',
            'last_name': 'User',
            'invitation_token': str(invitation.token)
        }
        
        response = self.client.post(url, data)
        
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        
        # Check user was created with correct tenant and role
        user = User.objects.get(email='invited@test.com')
        self.assertEqual(user.tenant, self.tenant)
        self.assertEqual(user.role, 'AGENT')
        
        # Check invitation was marked as accepted
        invitation.refresh_from_db()
        self.assertIsNotNone(invitation.accepted_at)
    
    def test_tenant_registration_success(self):
        """Test successful tenant registration with owner user."""
        url = reverse('authentication:register_tenant')
        data = {
            'name': 'New Company',
            'slug': 'new-company',
            'email': 'contact@newcompany.com',
            'phone': '+27987654321',
            'address_line1': '456 New St',
            'city': 'Johannesburg',
            'state_province': 'Gauteng',
            'postal_code': '2000',
            'country': 'ZA',
            'owner_email': 'owner@newcompany.com',
            'owner_password': 'ownerpass123!',
            'owner_first_name': 'New',
            'owner_last_name': 'Owner'
        }
        
        response = self.client.post(url, data)
        
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIn('tenant', response.data)
        self.assertIn('user', response.data)
        self.assertIn('access', response.data)
        
        # Check tenant was created
        self.assertTrue(Tenant.objects.filter(slug='new-company').exists())
        
        # Check owner user was created
        owner = User.objects.get(email='owner@newcompany.com')
        self.assertEqual(owner.role, 'OWNER')
        self.assertTrue(owner.is_tenant_admin)


class PasswordResetTests(AuthenticationTestCase):
    """Test password reset functionality."""
    
    def test_password_reset_request(self):
        """Test password reset request."""
        url = reverse('authentication:password_reset_request')
        data = {'email': 'owner@test.com'}
        
        response = self.client.post(url, data)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(
            PasswordResetToken.objects.filter(user=self.owner_user).exists()
        )
    
    def test_password_reset_request_nonexistent_user(self):
        """Test password reset request for non-existent user."""
        url = reverse('authentication:password_reset_request')
        data = {'email': 'nonexistent@test.com'}
        
        response = self.client.post(url, data)
        
        # Should return success to not reveal if email exists
        self.assertEqual(response.status_code, status.HTTP_200_OK)
    
    def test_password_reset_confirm_success(self):
        """Test successful password reset confirmation."""
        # Create reset token
        reset_token = PasswordResetToken.objects.create(
            user=self.owner_user,
            expires_at=timezone.now() + timedelta(hours=24)
        )
        
        url = reverse('authentication:password_reset_confirm')
        data = {
            'token': str(reset_token.token),
            'new_password': 'newpass123!',
            'new_password_confirm': 'newpass123!'
        }
        
        response = self.client.post(url, data)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Check password was changed
        self.owner_user.refresh_from_db()
        self.assertTrue(self.owner_user.check_password('newpass123!'))
        
        # Check token was marked as used
        reset_token.refresh_from_db()
        self.assertIsNotNone(reset_token.used_at)
    
    def test_password_reset_confirm_expired_token(self):
        """Test password reset with expired token."""
        # Create expired reset token
        reset_token = PasswordResetToken.objects.create(
            user=self.owner_user,
            expires_at=timezone.now() - timedelta(hours=1)
        )
        
        url = reverse('authentication:password_reset_confirm')
        data = {
            'token': str(reset_token.token),
            'new_password': 'newpass123!',
            'new_password_confirm': 'newpass123!'
        }
        
        response = self.client.post(url, data)
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        
        # Check password was not changed
        self.owner_user.refresh_from_db()
        self.assertTrue(self.owner_user.check_password('testpass123'))


class TenantScopedAuthenticationTests(AuthenticationTestCase):
    """Test tenant-scoped authentication."""
    
    def setUp(self):
        """Set up additional test data."""
        super().setUp()
        
        # Create another tenant with users
        self.tenant2 = Tenant.objects.create(
            name="Another Company",
            slug="another-company",
            email="admin@another.com",
            phone="+27111111111",
            address_line1="789 Another St",
            city="Durban",
            state_province="KwaZulu-Natal",
            postal_code="4000",
            country="ZA"
        )
        
        self.tenant2_user = User.objects.create_user(
            email="user@another.com",
            password="testpass123",
            first_name="Another",
            last_name="User",
            tenant=self.tenant2,
            role="AGENT"
        )
    
    def test_login_with_tenant_context(self):
        """Test login with tenant ID specified."""
        url = reverse('authentication:login')
        data = {
            'email': 'owner@test.com',
            'password': 'testpass123',
            'tenant_id': self.tenant.tenant_id
        }
        
        response = self.client.post(url, data)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['user']['tenant'], str(self.tenant.id))
    
    def test_login_with_wrong_tenant(self):
        """Test login with wrong tenant ID."""
        url = reverse('authentication:login')
        data = {
            'email': 'owner@test.com',
            'password': 'testpass123',
            'tenant_id': self.tenant2.tenant_id
        }
        
        response = self.client.post(url, data)
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
    
    def test_jwt_token_contains_tenant_info(self):
        """Test JWT token contains tenant information."""
        refresh = RefreshToken.for_user(self.owner_user)
        
        # Decode the token payload
        from rest_framework_simplejwt.tokens import AccessToken
        access_token = refresh.access_token
        
        self.assertIn('tenant_id', access_token.payload)
        self.assertIn('tenant_name', access_token.payload)
        self.assertEqual(access_token.payload['tenant_id'], self.tenant.tenant_id)
        self.assertEqual(access_token.payload['tenant_name'], self.tenant.name)


class PermissionTests(AuthenticationTestCase):
    """Test permission classes."""
    
    def setUp(self):
        """Set up test data."""
        super().setUp()
        
        # Create test API endpoints (using CRM as example)
        from apps.crm.models import Lead
        self.lead = Lead.objects.create(
            tenant=self.tenant,
            first_name="Test",
            last_name="Lead",
            email="lead@test.com",
            source="WEBSITE",
            assigned_to=self.agent_user
        )
    
    def test_tenant_user_permission(self):
        """Test IsTenantUser permission."""
        # Authenticate as tenant user
        refresh = RefreshToken.for_user(self.agent_user)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {refresh.access_token}')
        
        # Should be able to access tenant-scoped endpoints
        response = self.client.get('/api/v1/crm/leads/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # System admin without tenant should still have access
        refresh = RefreshToken.for_user(self.system_admin)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {refresh.access_token}')
        
        response = self.client.get('/api/v1/crm/leads/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
    
    def test_tenant_isolation(self):
        """Test that users can only see their tenant's data."""
        # Authenticate as tenant1 user
        refresh = RefreshToken.for_user(self.agent_user)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {refresh.access_token}')
        
        response = self.client.get('/api/v1/crm/leads/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Should only see leads from their tenant
        lead_ids = [lead['id'] for lead in response.data['results']]
        self.assertIn(self.lead.id, lead_ids)
        
        # Create lead in another tenant
        from apps.crm.models import Lead
        tenant2_lead = Lead.objects.create(
            tenant=self.tenant2,
            first_name="Another",
            last_name="Lead",
            email="another@test.com",
            source="WEBSITE"
        )
        
        response = self.client.get('/api/v1/crm/leads/')
        lead_ids = [lead['id'] for lead in response.data['results']]
        self.assertNotIn(tenant2_lead.id, lead_ids)
    
    def test_role_based_permissions(self):
        """Test role-based access control."""
        # Test that only owners/admins can access certain endpoints
        refresh = RefreshToken.for_user(self.agent_user)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {refresh.access_token}')
        
        # Agent should not be able to access user management
        response = self.client.get('/api/v1/users/')
        self.assertIn(response.status_code, [status.HTTP_403_FORBIDDEN, status.HTTP_401_UNAUTHORIZED])
        
        # Admin should be able to access user management
        refresh = RefreshToken.for_user(self.admin_user)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {refresh.access_token}')
        
        response = self.client.get('/api/v1/users/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)