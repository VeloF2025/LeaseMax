"""
Comprehensive Vendor Profile Tests for LeaseMax Phase 4
Tests vendor profile management, portal access, certification tracking, and compliance validation.
"""

import pytest
from decimal import Decimal
from datetime import date, timedelta
from django.urls import reverse
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.test import TestCase
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase, APIClient
from unittest.mock import patch, Mock

from apps.vendors.models import (
    VendorProfile, VendorCertification, VendorServiceCatalog, 
    VendorPerformanceMetrics, VendorAvailability, VendorTerritory
)
from apps.core.models import TenantAwareModel
from apps.tenants.models import Tenant

User = get_user_model()


class VendorProfileAPITestCase(APITestCase):
    """Test case for Vendor Profile API endpoints with comprehensive coverage."""

    def setUp(self):
        """Set up test data for vendor profile API tests."""
        # Create tenants
        self.tenant1 = Tenant.objects.create(
            name="Test Property Management",
            slug="test-pm-1",
            domain="testpm1.localhost"
        )
        self.tenant2 = Tenant.objects.create(
            name="Other Property Management",
            slug="test-pm-2", 
            domain="testpm2.localhost"
        )

        # Create users
        self.admin_user = User.objects.create_user(
            email="admin@testpm1.com",
            password="testpass123",
            tenant=self.tenant1,
            role="ADMIN",
            first_name="Admin",
            last_name="User"
        )
        
        self.manager_user = User.objects.create_user(
            email="manager@testpm1.com",
            password="testpass123",
            tenant=self.tenant1,
            role="MANAGER",
            first_name="Manager", 
            last_name="User"
        )
        
        self.agent_user = User.objects.create_user(
            email="agent@testpm1.com",
            password="testpass123",
            tenant=self.tenant1,
            role="AGENT",
            first_name="Agent",
            last_name="User"
        )
        
        self.other_tenant_user = User.objects.create_user(
            email="admin@testpm2.com",
            password="testpass123",
            tenant=self.tenant2,
            role="ADMIN",
            first_name="Other",
            last_name="Admin"
        )

        # Create vendor profiles
        self.vendor1 = VendorProfile.objects.create(
            tenant=self.tenant1,
            vendor_code="VEND001",
            business_name="ABC Plumbing Services",
            trade_name="ABC Plumbing",
            business_type="llc",
            tax_id="12-3456789",
            primary_contact_name="John Smith",
            primary_phone="555-0100",
            primary_email="john@abcplumbing.com",
            business_address_line1="123 Main St",
            business_city="New York",
            business_state="NY",
            business_zip_code="10001",
            business_country="USA",
            portal_access_enabled=True,
            portal_username="abc_plumbing_001",
            is_active=True,
            is_verified=True,
            is_preferred=True,
            verified_by=self.admin_user,
            verification_date=date.today(),
            website="https://www.abcplumbing.com",
            description="Professional plumbing services",
            established_year=2010,
            employee_count=15,
            internal_notes="Preferred vendor for emergency repairs"
        )
        
        self.vendor2 = VendorProfile.objects.create(
            tenant=self.tenant1,
            business_name="Cool Air HVAC",
            business_type="corporation",
            primary_contact_name="Sarah Johnson",
            primary_phone="555-0200",
            primary_email="sarah@coolair.com",
            business_address_line1="456 Oak St",
            business_city="New York",
            business_state="NY", 
            business_zip_code="10002",
            is_active=True,
            is_verified=False,
            established_year=2015,
            employee_count=8
        )
        
        self.inactive_vendor = VendorProfile.objects.create(
            tenant=self.tenant1,
            business_name="Old Services Inc",
            primary_contact_name="Bob Wilson",
            primary_phone="555-0300",
            primary_email="bob@oldservices.com",
            business_address_line1="789 Pine St",
            business_city="New York",
            business_state="NY",
            business_zip_code="10003",
            is_active=False
        )
        
        self.other_tenant_vendor = VendorProfile.objects.create(
            tenant=self.tenant2,
            business_name="Private Vendor",
            primary_contact_name="Alice Brown",
            primary_phone="555-0400", 
            primary_email="alice@privatevedor.com",
            business_address_line1="321 Elm St",
            business_city="Boston",
            business_state="MA",
            business_zip_code="02101"
        )

        # Set up API client
        self.client = APIClient()

    def authenticate_user(self, user):
        """Helper method to authenticate a user."""
        self.client.force_authenticate(user=user)

    # Happy Path Tests
    def test_list_vendor_profiles_success(self):
        """Test successful vendor profile listing with tenant isolation."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('vendorprofile-list')
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data['results']), 3)  # Only tenant1 vendors
        
        vendor_codes = [v['vendor_code'] for v in response.data['results']]
        self.assertIn(self.vendor1.vendor_code, vendor_codes)
        self.assertIn(self.vendor2.vendor_code, vendor_codes)
        self.assertNotIn(self.other_tenant_vendor.vendor_code, vendor_codes)

    def test_create_vendor_profile_success(self):
        """Test successful vendor profile creation."""
        self.authenticate_user(self.admin_user)
        
        vendor_data = {
            'business_name': 'Elite Electrical Services',
            'trade_name': 'Elite Electric',
            'business_type': 'llc',
            'primary_contact_name': 'Mike Rodriguez',
            'primary_phone': '555-0500',
            'primary_email': 'mike@eliteelectric.com',
            'business_address_line1': '100 Broadway',
            'business_city': 'New York',
            'business_state': 'NY',
            'business_zip_code': '10005',
            'portal_access_enabled': True,
            'website': 'https://eliteelectric.com',
            'description': 'Commercial and residential electrical services',
            'established_year': 2018,
            'employee_count': 12
        }
        
        url = reverse('vendorprofile-list')
        response = self.client.post(url, vendor_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['business_name'], 'Elite Electrical Services')
        self.assertTrue(response.data['portal_access_enabled'])
        self.assertIsNotNone(response.data['vendor_code'])
        
        # Verify vendor was created with correct tenant
        vendor = VendorProfile.objects.get(business_name='Elite Electrical Services')
        self.assertEqual(vendor.tenant, self.tenant1)

    def test_retrieve_vendor_profile_success(self):
        """Test successful vendor profile retrieval."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('vendorprofile-detail', kwargs={'pk': self.vendor1.pk})
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['business_name'], 'ABC Plumbing Services')
        self.assertEqual(response.data['vendor_code'], 'VEND001')
        self.assertTrue(response.data['is_verified'])

    # Edge Cases Tests
    def test_create_vendor_with_duplicate_email(self):
        """Test vendor creation with duplicate email address."""
        self.authenticate_user(self.admin_user)
        
        vendor_data = {
            'business_name': 'Duplicate Email Vendor',
            'primary_contact_name': 'Test Contact',
            'primary_phone': '555-0600',
            'primary_email': 'john@abcplumbing.com',  # Duplicate email
            'business_address_line1': '200 Test St',
            'business_city': 'New York',
            'business_state': 'NY',
            'business_zip_code': '10006'
        }
        
        url = reverse('vendorprofile-list')
        response = self.client.post(url, vendor_data, format='json')
        
        # Should still create (business rule: multiple vendors can share contacts)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

    def test_create_vendor_with_minimum_required_fields(self):
        """Test vendor creation with only minimum required fields."""
        self.authenticate_user(self.admin_user)
        
        vendor_data = {
            'business_name': 'Minimal Vendor',
            'primary_contact_name': 'Min Contact',
            'primary_phone': '555-0700',
            'primary_email': 'min@vendor.com',
            'business_address_line1': '300 Min St',
            'business_city': 'New York',
            'business_state': 'NY',
            'business_zip_code': '10007'
        }
        
        url = reverse('vendorprofile-list')
        response = self.client.post(url, vendor_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['business_name'], 'Minimal Vendor')
        self.assertFalse(response.data['portal_access_enabled'])

    def test_vendor_portal_username_auto_generation(self):
        """Test automatic portal username generation."""
        self.authenticate_user(self.admin_user)
        
        vendor_data = {
            'business_name': 'Auto Username Vendor',
            'primary_contact_name': 'Auto User',
            'primary_phone': '555-0800',
            'primary_email': 'auto@vendor.com',
            'business_address_line1': '400 Auto St',
            'business_city': 'New York',
            'business_state': 'NY',
            'business_zip_code': '10008',
            'portal_access_enabled': True
        }
        
        url = reverse('vendorprofile-list')
        response = self.client.post(url, vendor_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIsNotNone(response.data['portal_username'])
        self.assertIn('auto_username_vendor', response.data['portal_username'])

    # Error Handling Tests
    def test_create_vendor_unauthorized(self):
        """Test vendor creation requires authentication."""
        vendor_data = {
            'business_name': 'Unauthorized Vendor'
        }
        
        url = reverse('vendorprofile-list')
        response = self.client.post(url, vendor_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_create_vendor_insufficient_permissions(self):
        """Test vendor creation with insufficient permissions."""
        self.authenticate_user(self.agent_user)
        
        vendor_data = {
            'business_name': 'Agent Created Vendor',
            'primary_contact_name': 'Agent User',
            'primary_email': 'agent@vendor.com',
            'primary_phone': '555-0900'
        }
        
        url = reverse('vendorprofile-list')
        response = self.client.post(url, vendor_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_create_vendor_missing_required_fields(self):
        """Test vendor creation with missing required fields."""
        self.authenticate_user(self.admin_user)
        
        vendor_data = {
            'business_name': 'Incomplete Vendor'
            # Missing required fields: primary_contact_name, primary_email, etc.
        }
        
        url = reverse('vendorprofile-list')
        response = self.client.post(url, vendor_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_retrieve_vendor_other_tenant(self):
        """Test vendor retrieval from another tenant (should be blocked)."""
        self.authenticate_user(self.other_tenant_user)
        
        url = reverse('vendorprofile-detail', kwargs={'pk': self.vendor1.pk})
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_update_vendor_profile_success(self):
        """Test successful vendor profile update."""
        self.authenticate_user(self.admin_user)
        
        update_data = {
            'website': 'https://www.newabcplumbing.com',
            'employee_count': 18,
            'is_preferred': False,
            'internal_notes': 'Updated notes about vendor performance'
        }
        
        url = reverse('vendorprofile-detail', kwargs={'pk': self.vendor1.pk})
        response = self.client.patch(url, update_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['website'], 'https://www.newabcplumbing.com')
        self.assertEqual(response.data['employee_count'], 18)
        self.assertFalse(response.data['is_preferred'])

    def test_deactivate_vendor_profile(self):
        """Test vendor profile deactivation."""
        self.authenticate_user(self.admin_user)
        
        update_data = {'is_active': False}
        
        url = reverse('vendorprofile-detail', kwargs={'pk': self.vendor1.pk})
        response = self.client.patch(url, update_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertFalse(response.data['is_active'])
        
        # Verify vendor is no longer in active list
        list_url = reverse('vendorprofile-list')
        list_response = self.client.get(list_url, {'is_active': 'true'})
        
        vendor_codes = [v['vendor_code'] for v in list_response.data['results']]
        self.assertNotIn(self.vendor1.vendor_code, vendor_codes)

    def test_vendor_verification_workflow(self):
        """Test vendor verification workflow."""
        self.authenticate_user(self.admin_user)
        
        # Verify unverified vendor
        verification_data = {
            'is_verified': True,
            'verification_date': date.today().isoformat(),
            'verified_by': self.admin_user.pk
        }
        
        url = reverse('vendorprofile-detail', kwargs={'pk': self.vendor2.pk})
        response = self.client.patch(url, verification_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data['is_verified'])
        self.assertIsNotNone(response.data['verification_date'])

    def test_vendor_filtering_by_status(self):
        """Test vendor profile filtering by various status fields."""
        self.authenticate_user(self.manager_user)
        
        # Test active filter
        url = reverse('vendorprofile-list')
        response = self.client.get(url, {'is_active': 'true'})
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        for vendor in response.data['results']:
            self.assertTrue(vendor['is_active'])

        # Test verified filter
        response = self.client.get(url, {'is_verified': 'true'})
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        for vendor in response.data['results']:
            self.assertTrue(vendor['is_verified'])

        # Test preferred filter
        response = self.client.get(url, {'is_preferred': 'true'})
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        for vendor in response.data['results']:
            self.assertTrue(vendor['is_preferred'])

    def test_vendor_search_functionality(self):
        """Test vendor profile search functionality."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('vendorprofile-list')
        
        # Search by business name
        response = self.client.get(url, {'search': 'ABC Plumbing'})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data['results']), 1)
        self.assertEqual(response.data['results'][0]['business_name'], 'ABC Plumbing Services')
        
        # Search by contact name
        response = self.client.get(url, {'search': 'Sarah Johnson'})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data['results']), 1)
        self.assertEqual(response.data['results'][0]['primary_contact_name'], 'Sarah Johnson')

    def test_vendor_portal_access_management(self):
        """Test vendor portal access management."""
        self.authenticate_user(self.admin_user)
        
        # Enable portal access for vendor2
        portal_data = {
            'portal_access_enabled': True
        }
        
        url = reverse('vendorprofile-detail', kwargs={'pk': self.vendor2.pk})
        response = self.client.patch(url, portal_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data['portal_access_enabled'])
        self.assertIsNotNone(response.data['portal_username'])
        
        # Disable portal access
        portal_data = {'portal_access_enabled': False}
        response = self.client.patch(url, portal_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertFalse(response.data['portal_access_enabled'])

    def test_delete_vendor_profile_success(self):
        """Test successful vendor profile deletion."""
        self.authenticate_user(self.admin_user)
        
        url = reverse('vendorprofile-detail', kwargs={'pk': self.inactive_vendor.pk})
        response = self.client.delete(url)
        
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        
        # Verify vendor was deleted
        with self.assertRaises(VendorProfile.DoesNotExist):
            VendorProfile.objects.get(pk=self.inactive_vendor.pk)


class VendorProfileModelTestCase(TestCase):
    """Test case for VendorProfile model methods and properties."""
    
    def setUp(self):
        """Set up test data."""
        self.tenant = Tenant.objects.create(
            name="Test Tenant",
            slug="test-tenant",
            domain="test.localhost"
        )
        
        self.user = User.objects.create_user(
            email="admin@test.com",
            password="testpass123",
            tenant=self.tenant,
            role="ADMIN"
        )
        
        self.vendor = VendorProfile.objects.create(
            tenant=self.tenant,
            business_name="Test Plumbing Co",
            primary_contact_name="John Doe",
            primary_phone="555-0100",
            primary_email="john@testplumbing.com",
            business_address_line1="123 Test St",
            business_city="Test City",
            business_state="NY",
            business_zip_code="10001",
            mailing_address_same=False,
            mailing_address_line1="456 Mail St", 
            mailing_city="Mail City",
            mailing_state="NY",
            mailing_zip_code="10002",
            portal_access_enabled=True,
            is_verified=True,
            verified_by=self.user,
            verification_date=date.today()
        )

    def test_vendor_profile_string_representation(self):
        """Test vendor profile string representation."""
        expected = f"Test Plumbing Co ({self.vendor.vendor_code})"
        self.assertEqual(str(self.vendor), expected)

    def test_vendor_code_auto_generation(self):
        """Test that vendor_code is auto-generated."""
        self.assertIsNotNone(self.vendor.vendor_code)
        self.assertTrue(self.vendor.vendor_code.startswith('V'))

    def test_portal_username_auto_generation(self):
        """Test portal username auto-generation."""
        self.assertIsNotNone(self.vendor.portal_username)
        self.assertIn('test_plumbing_co', self.vendor.portal_username)

    def test_get_full_business_address(self):
        """Test get full business address method."""
        address = self.vendor.get_full_business_address()
        expected = "123 Test St, Test City, NY 10001, USA"
        self.assertEqual(address, expected)

    def test_custom_managers(self):
        """Test custom model managers."""
        # Test active manager
        active_vendors = VendorProfile.objects.active()
        self.assertIn(self.vendor, active_vendors)
        
        # Test verified manager
        verified_vendors = VendorProfile.objects.verified()
        self.assertIn(self.vendor, verified_vendors)
        
        # Test portal access manager
        portal_vendors = VendorProfile.objects.with_portal_access()
        self.assertIn(self.vendor, portal_vendors)

    def test_vendor_validation_rules(self):
        """Test vendor profile validation rules."""
        # Test with invalid data
        invalid_vendor = VendorProfile(
            tenant=self.tenant,
            business_name="",  # Empty name should fail
            primary_email="invalid-email"  # Invalid email format
        )
        
        with self.assertRaises(ValidationError):
            invalid_vendor.full_clean()


class VendorCertificationTestCase(TestCase):
    """Test case for VendorCertification model."""
    
    def setUp(self):
        """Set up test data."""
        self.tenant = Tenant.objects.create(
            name="Test Tenant",
            slug="test-tenant",
            domain="test.localhost"
        )
        
        self.user = User.objects.create_user(
            email="admin@test.com",
            password="testpass123",
            tenant=self.tenant,
            role="ADMIN"
        )
        
        self.vendor = VendorProfile.objects.create(
            tenant=self.tenant,
            business_name="Test Vendor",
            primary_contact_name="John Doe",
            primary_phone="555-0100",
            primary_email="john@vendor.com",
            business_address_line1="123 Test St",
            business_city="Test City",
            business_state="NY",
            business_zip_code="10001"
        )
        
        self.certification = VendorCertification.objects.create(
            tenant=self.tenant,
            vendor=self.vendor,
            certification_type="license",
            name="Plumbing License",
            description="State plumbing contractor license",
            issuing_authority="NY State Licensing Board",
            certificate_number="PL123456",
            issue_date=date.today() - timedelta(days=365),
            expiry_date=date.today() + timedelta(days=365),
            is_verified=True,
            verified_by=self.user
        )

    def test_certification_string_representation(self):
        """Test certification string representation."""
        expected = f"{self.vendor.business_name} - Plumbing License"
        self.assertEqual(str(self.certification), expected)

    def test_certification_id_auto_generation(self):
        """Test certification ID auto-generation."""
        self.assertIsNotNone(self.certification.certification_id)
        self.assertTrue(self.certification.certification_id.startswith('CERT'))

    def test_is_expired_method(self):
        """Test certification expiry check."""
        # Current certification should not be expired
        self.assertFalse(self.certification.is_expired())
        
        # Create expired certification
        expired_cert = VendorCertification.objects.create(
            tenant=self.tenant,
            vendor=self.vendor,
            certification_type="insurance",
            name="Expired Insurance",
            issuing_authority="Insurance Company",
            issue_date=date.today() - timedelta(days=400),
            expiry_date=date.today() - timedelta(days=10)
        )
        
        self.assertTrue(expired_cert.is_expired())

    def test_is_expiring_soon_method(self):
        """Test certification expiring soon check."""
        # Create certification expiring soon
        expiring_cert = VendorCertification.objects.create(
            tenant=self.tenant,
            vendor=self.vendor,
            certification_type="bond",
            name="Expiring Bond",
            issuing_authority="Bonding Company",
            issue_date=date.today() - timedelta(days=300),
            expiry_date=date.today() + timedelta(days=15)
        )
        
        self.assertTrue(expiring_cert.is_expiring_soon(30))
        self.assertFalse(expiring_cert.is_expiring_soon(10))

    def test_days_until_expiry(self):
        """Test days until expiry calculation."""
        days = self.certification.days_until_expiry()
        self.assertEqual(days, 365)

    def test_certification_validation(self):
        """Test certification validation rules."""
        # Test expiry date before issue date
        with self.assertRaises(ValidationError):
            invalid_cert = VendorCertification(
                tenant=self.tenant,
                vendor=self.vendor,
                certification_type="license",
                name="Invalid Cert",
                issuing_authority="Authority",
                issue_date=date.today(),
                expiry_date=date.today() - timedelta(days=1)
            )
            invalid_cert.full_clean()

    def test_certification_managers(self):
        """Test custom certification managers."""
        # Test active certifications
        active_certs = VendorCertification.objects.active()
        self.assertIn(self.certification, active_certs)
        
        # Test valid certifications
        valid_certs = VendorCertification.objects.valid()
        self.assertIn(self.certification, valid_certs)
        
        # Test expiring soon certifications
        expiring_certs = VendorCertification.objects.expiring_soon(days=400)
        self.assertIn(self.certification, expiring_certs)


class VendorPortalIntegrationTestCase(APITestCase):
    """Integration tests for vendor portal functionality."""
    
    def setUp(self):
        """Set up test data."""
        self.tenant = Tenant.objects.create(
            name="Test Tenant",
            slug="test-tenant",
            domain="test.localhost"
        )
        
        self.admin_user = User.objects.create_user(
            email="admin@test.com",
            password="testpass123",
            tenant=self.tenant,
            role="ADMIN"
        )
        
        self.vendor = VendorProfile.objects.create(
            tenant=self.tenant,
            business_name="Portal Test Vendor",
            primary_contact_name="Jane Smith",
            primary_phone="555-0200",
            primary_email="jane@portalvendor.com",
            business_address_line1="789 Portal St",
            business_city="Portal City",
            business_state="NY",
            business_zip_code="10003",
            portal_access_enabled=True,
            portal_username="portal_test_vendor"
        )
        
        self.client = APIClient()

    def authenticate_user(self, user):
        """Helper method to authenticate a user."""
        self.client.force_authenticate(user=user)

    @patch('apps.vendors.services.VendorPortalService.create_portal_account')
    def test_portal_account_creation(self, mock_create_account):
        """Test vendor portal account creation."""
        mock_create_account.return_value = {
            'success': True,
            'username': 'portal_test_vendor',
            'temporary_password': 'temp_pass_123'
        }
        
        self.authenticate_user(self.admin_user)
        
        url = reverse('vendorprofile-create-portal-account', kwargs={'pk': self.vendor.pk})
        response = self.client.post(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data['success'])
        
        # Verify portal account creation service was called
        mock_create_account.assert_called_once_with(self.vendor)

    @patch('apps.vendors.services.VendorPortalService.reset_portal_password')
    def test_portal_password_reset(self, mock_reset_password):
        """Test vendor portal password reset."""
        mock_reset_password.return_value = {
            'success': True,
            'temporary_password': 'new_temp_pass_456'
        }
        
        self.authenticate_user(self.admin_user)
        
        url = reverse('vendorprofile-reset-portal-password', kwargs={'pk': self.vendor.pk})
        response = self.client.post(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data['success'])
        
        # Verify password reset service was called
        mock_reset_password.assert_called_once_with(self.vendor)

    def test_portal_access_management(self):
        """Test portal access enable/disable functionality."""
        self.authenticate_user(self.admin_user)
        
        # Disable portal access
        url = reverse('vendorprofile-detail', kwargs={'pk': self.vendor.pk})
        response = self.client.patch(url, {'portal_access_enabled': False}, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertFalse(response.data['portal_access_enabled'])
        
        # Re-enable portal access
        response = self.client.patch(url, {'portal_access_enabled': True}, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data['portal_access_enabled'])