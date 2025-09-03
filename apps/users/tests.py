"""
Tests for users functionality.
"""
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase, APIClient
from rest_framework import status
from rest_framework_simplejwt.tokens import RefreshToken

from apps.tenants.models import Tenant
from apps.users.models import UserSession

User = get_user_model()


class UserModelTests(TestCase):
    """Test User model functionality."""
    
    def setUp(self):
        """Set up test data."""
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
    
    def test_create_user_with_tenant(self):
        """Test creating user with tenant."""
        user = User.objects.create_user(
            email="test@example.com",
            password="testpass123",
            tenant=self.tenant,
            first_name="Test",
            last_name="User"
        )
        
        self.assertEqual(user.email, "test@example.com")
        self.assertEqual(user.tenant, self.tenant)
        self.assertTrue(user.check_password("testpass123"))
        self.assertEqual(user.role, "AGENT")  # Default role
        self.assertFalse(user.is_tenant_admin)
    
    def test_create_superuser(self):
        """Test creating superuser."""
        user = User.objects.create_superuser(
            email="admin@example.com",
            password="adminpass123"
        )
        
        self.assertTrue(user.is_superuser)
        self.assertTrue(user.is_staff)
        self.assertTrue(user.is_system_admin)
        self.assertIsNone(user.tenant)
    
    def test_user_permissions(self):
        """Test user permission methods."""
        user = User.objects.create_user(
            email="agent@example.com",
            password="testpass123",
            tenant=self.tenant,
            role="AGENT"
        )
        
        self.assertTrue(user.has_tenant_permission("view"))
        self.assertTrue(user.has_tenant_permission("create"))
        self.assertFalse(user.has_tenant_permission("manage_users"))


class UserAPITests(APITestCase):
    """Test User API endpoints."""
    
    def setUp(self):
        """Set up test data."""
        self.client = APIClient()
        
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
        
        self.owner = User.objects.create_user(
            email="owner@test.com",
            password="testpass123",
            first_name="Owner",
            last_name="User",
            tenant=self.tenant,
            role="OWNER",
            is_tenant_admin=True
        )
        
        self.admin = User.objects.create_user(
            email="admin@test.com",
            password="testpass123",
            first_name="Admin",
            last_name="User",
            tenant=self.tenant,
            role="ADMIN",
            is_tenant_admin=True
        )
        
        self.agent = User.objects.create_user(
            email="agent@test.com",
            password="testpass123",
            first_name="Agent",
            last_name="User",
            tenant=self.tenant,
            role="AGENT"
        )
    
    def authenticate_user(self, user):
        """Helper method to authenticate user."""
        refresh = RefreshToken.for_user(user)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {refresh.access_token}')
    
    def test_get_user_profile(self):
        """Test getting current user profile."""
        self.authenticate_user(self.agent)
        
        url = reverse('users:user-profile')
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['email'], self.agent.email)
    
    def test_change_password(self):
        """Test changing user password."""
        self.authenticate_user(self.agent)
        
        url = reverse('users:user-change-password')
        data = {
            'current_password': 'testpass123',
            'new_password': 'newpass123!',
            'new_password_confirm': 'newpass123!'
        }
        
        response = self.client.post(url, data)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        self.agent.refresh_from_db()
        self.assertTrue(self.agent.check_password('newpass123!'))