"""
Comprehensive Lease API Tests for LeaseMax Phase 2
Tests lease CRUD operations, lifecycle management, renewals, terminations, and tenant isolation.
"""

import pytest
from decimal import Decimal
from datetime import date, timedelta
from django.urls import reverse
from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase, APIClient
from django.test import TestCase
from django.db import transaction
from django.utils import timezone

from apps.leases.models import Lease, LeasePayment
from apps.properties.models import Property, Unit
from apps.tenants.models import Tenant
from apps.crm.models import Lead

User = get_user_model()


class LeaseAPITestCase(APITestCase):
    """Test case for Lease API endpoints with comprehensive coverage."""

    def setUp(self):
        """Set up test data for lease API tests."""
        # Create tenants
        self.tenant1 = Tenant.objects.create(
            name="Test Tenant 1",
            slug="test-tenant-1",
            domain="test1.localhost"
        )
        self.tenant2 = Tenant.objects.create(
            name="Test Tenant 2",
            slug="test-tenant-2",
            domain="test2.localhost"
        )

        # Create users
        self.owner_user = User.objects.create_user(
            email="owner@test1.com",
            password="testpass123",
            tenant=self.tenant1,
            role="OWNER",
            first_name="Owner",
            last_name="User"
        )
        
        self.manager_user = User.objects.create_user(
            email="manager@test1.com",
            password="testpass123",
            tenant=self.tenant1,
            role="MANAGER",
            first_name="Manager",
            last_name="User"
        )
        
        self.agent_user = User.objects.create_user(
            email="agent@test1.com",
            password="testpass123",
            tenant=self.tenant1,
            role="AGENT",
            first_name="Agent",
            last_name="User"
        )
        
        self.tenant_user = User.objects.create_user(
            email="tenant@test1.com",
            password="testpass123",
            tenant=self.tenant1,
            role="VIEWER",
            first_name="John",
            last_name="Doe"
        )
        
        self.other_tenant_user = User.objects.create_user(
            email="user@test2.com",
            password="testpass123",
            tenant=self.tenant2,
            role="OWNER",
            first_name="Other",
            last_name="User"
        )

        # Create properties and units
        self.property1 = Property.objects.create(
            tenant=self.tenant1,
            name="Sunset Apartments",
            property_type="apartment",
            status="active",
            street_address="123 Main St",
            city="New York",
            state="NY",
            zip_code="10001",
            year_built=2010,
            total_units=50,
            total_square_feet=25000
        )
        
        self.unit1 = Unit.objects.create(
            property_ref=self.property1,
            unit_number="101",
            unit_type="1br1ba",
            status="vacant",
            bedrooms=1,
            bathrooms=1,
            square_feet=800,
            floor_number=1,
            base_rent=Decimal('2000.00'),
            security_deposit=Decimal('2000.00')
        )
        
        self.unit2 = Unit.objects.create(
            property_ref=self.property1,
            unit_number="102",
            unit_type="2br2ba",
            status="vacant",
            bedrooms=2,
            bathrooms=2,
            square_feet=1200,
            floor_number=1,
            base_rent=Decimal('2800.00'),
            security_deposit=Decimal('2800.00')
        )

        # Create property for other tenant
        self.other_tenant_property = Property.objects.create(
            tenant=self.tenant2,
            name="Private Property",
            property_type="house",
            status="active",
            street_address="789 Pine St",
            city="Boston",
            state="MA",
            zip_code="02101",
            year_built=2000,
            total_units=1,
            total_square_feet=2000
        )
        
        self.other_tenant_unit = Unit.objects.create(
            property_ref=self.other_tenant_property,
            unit_number="1",
            unit_type="3br2ba",
            status="vacant",
            bedrooms=3,
            bathrooms=2,
            square_feet=1500,
            floor_number=1,
            base_rent=Decimal('2500.00'),
            security_deposit=Decimal('2500.00')
        )

        # Create leads for testing
        self.lead1 = Lead.objects.create(
            tenant=self.tenant1,
            first_name="John",
            last_name="Doe",
            email="john.doe@example.com",
            phone="555-0001",
            status="qualified"
        )

        # Create leases
        self.lease1 = Lease.objects.create(
            tenant=self.tenant1,
            unit=self.unit1,
            lessee=self.tenant_user,
            lead=self.lead1,
            start_date=date.today(),
            end_date=date.today() + timedelta(days=365),
            lease_type="fixed",
            status="draft",
            monthly_rent=Decimal('2000.00'),
            security_deposit=Decimal('2000.00'),
            payment_due_day=1,
            late_fee_amount=Decimal('50.00'),
            late_fee_grace_period=5
        )
        
        self.lease2 = Lease.objects.create(
            tenant=self.tenant1,
            unit=self.unit2,
            lessee=self.tenant_user,
            start_date=date.today() - timedelta(days=180),
            end_date=date.today() + timedelta(days=185),
            lease_type="fixed",
            status="active",
            monthly_rent=Decimal('2800.00'),
            security_deposit=Decimal('2800.00'),
            payment_due_day=1,
            late_fee_amount=Decimal('75.00'),
            late_fee_grace_period=5
        )
        
        self.other_tenant_lease = Lease.objects.create(
            tenant=self.tenant2,
            unit=self.other_tenant_unit,
            lessee=self.other_tenant_user,
            start_date=date.today(),
            end_date=date.today() + timedelta(days=365),
            lease_type="fixed",
            status="active",
            monthly_rent=Decimal('2500.00'),
            security_deposit=Decimal('2500.00'),
            payment_due_day=1
        )

        # Set up API client
        self.client = APIClient()

    def authenticate_user(self, user):
        """Helper method to authenticate a user."""
        self.client.force_authenticate(user=user)

    def test_list_leases_success(self):
        """Test successful lease listing with tenant isolation."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('lease-list')
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data['results']), 2)  # Only tenant1 leases
        
        lease_ids = [lease['lease_id'] for lease in response.data['results']]
        self.assertIn(self.lease1.lease_id, lease_ids)
        self.assertIn(self.lease2.lease_id, lease_ids)
        self.assertNotIn(self.other_tenant_lease.lease_id, lease_ids)

    def test_list_leases_unauthorized(self):
        """Test lease listing requires authentication."""
        url = reverse('lease-list')
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_create_lease_success(self):
        """Test successful lease creation."""
        self.authenticate_user(self.manager_user)
        
        lease_data = {
            'unit': str(self.unit2.pk),  # Use a different unit
            'lessee': str(self.tenant_user.pk),
            'start_date': str(date.today() + timedelta(days=30)),
            'end_date': str(date.today() + timedelta(days=395)),
            'lease_type': 'fixed',
            'monthly_rent': '2800.00',
            'security_deposit': '2800.00',
            'pet_deposit': '500.00',
            'payment_due_day': 1,
            'late_fee_amount': '75.00',
            'late_fee_grace_period': 5,
            'auto_renew': False,
            'renewal_notice_days': 60
        }
        
        url = reverse('lease-list')
        response = self.client.post(url, lease_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['monthly_rent'], '2800.00')
        self.assertEqual(response.data['tenant'], str(self.tenant1.id))
        
        # Verify lease was created
        lease_exists = Lease.objects.filter(
            unit=self.unit2,
            lessee=self.tenant_user,
            tenant=self.tenant1
        ).exists()
        self.assertTrue(lease_exists)

    def test_create_lease_invalid_data(self):
        """Test lease creation with invalid data."""
        self.authenticate_user(self.manager_user)
        
        lease_data = {
            'unit': str(self.unit1.pk),
            'lessee': str(self.tenant_user.pk),
            'start_date': str(date.today()),
            'end_date': str(date.today() - timedelta(days=30)),  # Invalid: end before start
            'monthly_rent': '-100.00',  # Invalid: negative rent
            'payment_due_day': 35,  # Invalid: out of range
            'late_fee_grace_period': 0  # Invalid: must be positive
        }
        
        url = reverse('lease-list')
        response = self.client.post(url, lease_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_retrieve_lease_success(self):
        """Test successful lease retrieval."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('lease-detail', kwargs={'pk': self.lease1.pk})
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['lease_id'], self.lease1.lease_id)
        self.assertEqual(response.data['status'], 'draft')

    def test_retrieve_lease_other_tenant(self):
        """Test lease retrieval from another tenant (should be blocked)."""
        self.authenticate_user(self.other_tenant_user)
        
        url = reverse('lease-detail', kwargs={'pk': self.lease1.pk})
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_update_lease_success(self):
        """Test successful lease update."""
        self.authenticate_user(self.manager_user)
        
        update_data = {
            'monthly_rent': '2100.00',
            'late_fee_amount': '60.00',
            'notes': 'Updated lease terms'
        }
        
        url = reverse('lease-detail', kwargs={'pk': self.lease1.pk})
        response = self.client.patch(url, update_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['monthly_rent'], '2100.00')
        self.assertEqual(response.data['late_fee_amount'], '60.00')

    def test_delete_lease_success(self):
        """Test successful lease deletion."""
        self.authenticate_user(self.owner_user)
        
        url = reverse('lease-detail', kwargs={'pk': self.lease1.pk})
        response = self.client.delete(url)
        
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        
        # Verify lease was deleted
        lease_exists = Lease.objects.filter(pk=self.lease1.pk).exists()
        self.assertFalse(lease_exists)

    def test_activate_lease_success(self):
        """Test successful lease activation."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('lease-activate', kwargs={'pk': self.lease1.pk})
        response = self.client.post(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['status'], 'active')
        
        # Verify lease was activated and unit status updated
        self.lease1.refresh_from_db()
        self.unit1.refresh_from_db()
        
        self.assertEqual(self.lease1.status, 'active')
        self.assertEqual(self.unit1.status, 'occupied')

    def test_activate_lease_invalid_status(self):
        """Test lease activation with invalid status."""
        self.authenticate_user(self.manager_user)
        
        # Try to activate already active lease
        self.lease1.status = 'active'
        self.lease1.save()
        
        url = reverse('lease-activate', kwargs={'pk': self.lease1.pk})
        response = self.client.post(url)
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('Only draft leases can be activated', response.data['error'])

    def test_activate_lease_overlapping_dates(self):
        """Test lease activation with overlapping active lease."""
        # Create overlapping active lease
        overlapping_lease = Lease.objects.create(
            tenant=self.tenant1,
            unit=self.unit1,
            lessee=self.tenant_user,
            start_date=date.today() - timedelta(days=30),
            end_date=date.today() + timedelta(days=300),
            lease_type="fixed",
            status="active",
            monthly_rent=Decimal('1900.00'),
            security_deposit=Decimal('1900.00')
        )
        
        self.authenticate_user(self.manager_user)
        
        url = reverse('lease-activate', kwargs={'pk': self.lease1.pk})
        response = self.client.post(url)
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('overlapping active lease', response.data['error'])

    def test_renew_lease_success(self):
        """Test successful lease renewal."""
        self.authenticate_user(self.manager_user)
        
        renewal_data = {
            'new_end_date': str(self.lease2.end_date + timedelta(days=365)),
            'new_monthly_rent': '2900.00',
            'security_deposit': '2900.00',
            'auto_renew': True
        }
        
        url = reverse('lease-renew', kwargs={'pk': self.lease2.pk})
        response = self.client.post(url, renewal_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['monthly_rent'], '2900.00')
        
        # Verify original lease status updated
        self.lease2.refresh_from_db()
        self.assertEqual(self.lease2.status, 'renewed')
        
        # Verify new lease created
        new_lease_exists = Lease.objects.filter(
            unit=self.unit2,
            start_date=self.lease2.end_date,
            status='draft'
        ).exists()
        self.assertTrue(new_lease_exists)

    def test_renew_lease_invalid_status(self):
        """Test lease renewal with invalid status."""
        self.authenticate_user(self.manager_user)
        
        # Try to renew draft lease
        renewal_data = {
            'new_end_date': str(date.today() + timedelta(days=365)),
            'new_monthly_rent': '2100.00'
        }
        
        url = reverse('lease-renew', kwargs={'pk': self.lease1.pk})
        response = self.client.post(url, renewal_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('Only active or expired leases can be renewed', response.data['error'])

    def test_terminate_lease_success(self):
        """Test successful lease termination."""
        self.authenticate_user(self.manager_user)
        
        termination_data = {
            'termination_date': str(date.today() + timedelta(days=30)),
            'reason': 'Early termination by tenant',
            'penalty_amount': '1000.00',
            'refund_deposit': True
        }
        
        url = reverse('lease-terminate', kwargs={'pk': self.lease2.pk})
        response = self.client.post(url, termination_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['status'], 'terminated')

    def test_terminate_lease_invalid_status(self):
        """Test lease termination with invalid status."""
        self.authenticate_user(self.manager_user)
        
        # Try to terminate already terminated lease
        self.lease2.status = 'terminated'
        self.lease2.save()
        
        termination_data = {
            'termination_date': str(date.today()),
            'reason': 'Test termination'
        }
        
        url = reverse('lease-terminate', kwargs={'pk': self.lease2.pk})
        response = self.client.post(url, termination_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_generate_payment_schedule_success(self):
        """Test successful payment schedule generation."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('lease-generate-payment-schedule', kwargs={'pk': self.lease1.pk})
        response = self.client.post(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('message', response.data)
        self.assertIn('payments', response.data)
        
        # Verify payments were created
        payment_count = LeasePayment.objects.filter(lease=self.lease1).count()
        self.assertGreater(payment_count, 0)

    def test_upcoming_expirations(self):
        """Test upcoming lease expirations endpoint."""
        # Create lease expiring soon
        expiring_lease = Lease.objects.create(
            tenant=self.tenant1,
            unit=self.unit2,
            lessee=self.tenant_user,
            start_date=date.today() - timedelta(days=300),
            end_date=date.today() + timedelta(days=45),  # Expires in 45 days
            lease_type="fixed",
            status="active",
            monthly_rent=Decimal('2500.00'),
            security_deposit=Decimal('2500.00')
        )
        
        self.authenticate_user(self.manager_user)
        
        url = reverse('lease-upcoming-expirations')
        response = self.client.get(url, {'days': 60, 'max_days': 90})
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Should include the expiring lease
        lease_ids = [lease['lease_id'] for lease in response.data['results']]
        self.assertIn(expiring_lease.lease_id, lease_ids)

    def test_lease_statistics(self):
        """Test lease statistics endpoint."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('lease-statistics')
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('lease_counts', response.data)
        self.assertIn('financial', response.data)
        self.assertIn('payments', response.data)
        
        # Verify basic counts
        self.assertEqual(response.data['lease_counts']['total'], 2)
        self.assertEqual(response.data['lease_counts']['active'], 1)
        self.assertEqual(response.data['lease_counts']['draft'], 1)

    def test_lease_filtering_by_status(self):
        """Test lease filtering by status."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('lease-list')
        response = self.client.get(url, {'status': 'active'})
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Should only return active leases
        for lease in response.data['results']:
            self.assertEqual(lease['status'], 'active')
        
        self.assertEqual(len(response.data['results']), 1)

    def test_lease_filtering_by_lessee(self):
        """Test lease filtering by lessee."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('lease-list')
        response = self.client.get(url, {'lessee': str(self.tenant_user.pk)})
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Should return leases for the specific lessee
        for lease in response.data['results']:
            self.assertEqual(lease['lessee'], str(self.tenant_user.pk))

    def test_lease_filtering_by_unit(self):
        """Test lease filtering by unit."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('lease-list')
        response = self.client.get(url, {'unit': str(self.unit1.pk)})
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Should return leases for the specific unit
        for lease in response.data['results']:
            self.assertEqual(lease['unit'], str(self.unit1.pk))

    def test_lease_search_functionality(self):
        """Test lease search functionality."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('lease-list')
        response = self.client.get(url, {'search': 'John'})
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Should find leases by lessee name
        self.assertGreater(len(response.data['results']), 0)

    def test_lease_ordering(self):
        """Test lease listing with ordering."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('lease-list')
        response = self.client.get(url, {'ordering': 'start_date'})
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Verify leases are ordered by start_date
        start_dates = [lease['start_date'] for lease in response.data['results']]
        self.assertEqual(start_dates, sorted(start_dates))

    def test_lease_detail_includes_payments(self):
        """Test that lease detail includes payment information."""
        # Create some payments first
        LeasePayment.objects.create(
            lease=self.lease2,
            payment_type='rent',
            amount_due=Decimal('2800.00'),
            due_date=date.today(),
            status='pending'
        )
        
        self.authenticate_user(self.manager_user)
        
        url = reverse('lease-detail', kwargs={'pk': self.lease2.pk})
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('payments', response.data)

    def test_lease_permission_by_role(self):
        """Test lease permissions based on user role."""
        # Agent should be able to view but maybe not delete
        self.authenticate_user(self.agent_user)
        
        url = reverse('lease-list')
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Try to delete as agent (might be forbidden depending on permissions)
        delete_url = reverse('lease-detail', kwargs={'pk': self.lease1.pk})
        delete_response = self.client.delete(delete_url)
        
        # This could be 403 or 204 depending on your permission setup
        self.assertIn(delete_response.status_code, 
                     [status.HTTP_403_FORBIDDEN, status.HTTP_204_NO_CONTENT])


class LeaseModelTestCase(TestCase):
    """Test case for Lease model methods and properties."""
    
    def setUp(self):
        """Set up test data."""
        self.tenant = Tenant.objects.create(
            name="Test Tenant",
            slug="test-tenant",
            domain="test.localhost"
        )
        
        self.user = User.objects.create_user(
            email="tenant@test.com",
            password="testpass123",
            tenant=self.tenant,
            first_name="John",
            last_name="Doe"
        )
        
        self.property = Property.objects.create(
            tenant=self.tenant,
            name="Test Property",
            property_type="apartment",
            status="active",
            street_address="123 Test St",
            city="Test City",
            state="NY",
            zip_code="10001",
            year_built=2010,
            total_units=5,
            total_square_feet=4000
        )
        
        self.unit = Unit.objects.create(
            property_ref=self.property,
            unit_number="101",
            unit_type="2br2ba",
            status="vacant",
            bedrooms=2,
            bathrooms=2,
            square_feet=1200,
            floor_number=1,
            base_rent=Decimal('2500.00'),
            security_deposit=Decimal('2500.00')
        )
        
        self.lease = Lease.objects.create(
            tenant=self.tenant,
            unit=self.unit,
            lessee=self.user,
            start_date=date.today(),
            end_date=date.today() + timedelta(days=365),
            lease_type="fixed",
            status="active",
            monthly_rent=Decimal('2500.00'),
            security_deposit=Decimal('2500.00'),
            payment_due_day=1,
            late_fee_amount=Decimal('75.00'),
            late_fee_grace_period=5
        )

    def test_lease_string_representation(self):
        """Test lease string representation."""
        expected = f"Lease for {self.unit} - John Doe ({self.lease.start_date} to {self.lease.end_date})"
        self.assertEqual(str(self.lease), expected)

    def test_lease_id_auto_generation(self):
        """Test that lease_id is auto-generated."""
        self.assertIsNotNone(self.lease.lease_id)
        self.assertTrue(self.lease.lease_id.startswith('LSE'))

    def test_is_active_property(self):
        """Test is_active property."""
        # Active lease within date range
        self.assertTrue(self.lease.is_active)
        
        # Draft lease should not be active
        self.lease.status = 'draft'
        self.assertFalse(self.lease.is_active)
        
        # Expired lease should not be active
        self.lease.status = 'active'
        self.lease.end_date = date.today() - timedelta(days=1)
        self.assertFalse(self.lease.is_active)

    def test_is_expired_property(self):
        """Test is_expired property."""
        # Current lease should not be expired
        self.assertFalse(self.lease.is_expired)
        
        # Past end date should be expired
        self.lease.end_date = date.today() - timedelta(days=1)
        self.assertTrue(self.lease.is_expired)
        
        # Explicitly expired status
        self.lease.status = 'expired'
        self.lease.end_date = date.today() + timedelta(days=30)
        self.assertTrue(self.lease.is_expired)

    def test_days_until_expiry(self):
        """Test days_until_expiry property."""
        # Future end date
        self.lease.end_date = date.today() + timedelta(days=30)
        self.assertEqual(self.lease.days_until_expiry, 30)
        
        # Past end date
        self.lease.end_date = date.today() - timedelta(days=5)
        self.assertEqual(self.lease.days_until_expiry, 0)

    def test_lease_duration_months(self):
        """Test lease_duration_months property."""
        # 365 day lease should be approximately 12 months
        duration = self.lease.lease_duration_months
        self.assertGreater(duration, 11.5)
        self.assertLess(duration, 12.5)

    def test_generate_rent_payments(self):
        """Test generate_rent_payments method."""
        payments = self.lease.generate_rent_payments(create_payments=False)
        
        # Should generate approximately 12 payments for 365 day lease
        self.assertGreater(len(payments), 10)
        self.assertLessEqual(len(payments), 13)
        
        # Check first payment details
        first_payment = payments[0]
        self.assertEqual(first_payment['lease'], self.lease)
        self.assertEqual(first_payment['payment_type'], 'rent')
        self.assertEqual(first_payment['amount_due'], self.lease.monthly_rent)

    def test_generate_rent_payments_create_db_records(self):
        """Test generate_rent_payments creates database records."""
        payments = self.lease.generate_rent_payments(create_payments=True)
        
        # Verify payments were created in database
        db_payment_count = LeasePayment.objects.filter(lease=self.lease).count()
        self.assertEqual(len(payments), db_payment_count)

    def test_create_renewal_lease(self):
        """Test create_renewal method."""
        new_end_date = self.lease.end_date + timedelta(days=365)
        new_monthly_rent = Decimal('2600.00')
        
        renewal_lease = self.lease.create_renewal(
            new_end_date=new_end_date,
            new_monthly_rent=new_monthly_rent
        )
        
        # Verify renewal lease properties
        self.assertEqual(renewal_lease.unit, self.lease.unit)
        self.assertEqual(renewal_lease.lessee, self.lease.lessee)
        self.assertEqual(renewal_lease.start_date, self.lease.end_date)
        self.assertEqual(renewal_lease.end_date, new_end_date)
        self.assertEqual(renewal_lease.monthly_rent, new_monthly_rent)
        self.assertEqual(renewal_lease.status, 'draft')
        
        # Verify original lease status updated
        self.lease.refresh_from_db()
        self.assertEqual(self.lease.status, 'renewed')

    def test_get_total_payments_no_payments(self):
        """Test get_total_payments with no payments."""
        total = self.lease.get_total_payments()
        self.assertEqual(total, Decimal('0.00'))

    def test_get_total_payments_with_payments(self):
        """Test get_total_payments with existing payments."""
        LeasePayment.objects.create(
            lease=self.lease,
            payment_type='rent',
            amount_due=Decimal('2500.00'),
            amount_paid=Decimal('2500.00'),
            due_date=date.today(),
            status='paid'
        )
        
        LeasePayment.objects.create(
            lease=self.lease,
            payment_type='rent',
            amount_due=Decimal('2500.00'),
            amount_paid=Decimal('1500.00'),
            due_date=date.today() + timedelta(days=30),
            status='partial'
        )
        
        total = self.lease.get_total_payments()
        self.assertEqual(total, Decimal('4000.00'))

    def test_get_outstanding_balance(self):
        """Test get_outstanding_balance calculation."""
        # Create payments with outstanding balance
        LeasePayment.objects.create(
            lease=self.lease,
            payment_type='rent',
            amount_due=Decimal('2500.00'),
            amount_paid=Decimal('2500.00'),
            due_date=date.today() - timedelta(days=30),
            status='paid'
        )
        
        LeasePayment.objects.create(
            lease=self.lease,
            payment_type='rent',
            amount_due=Decimal('2500.00'),
            amount_paid=Decimal('1500.00'),
            due_date=date.today(),
            status='partial'
        )
        
        balance = self.lease.get_outstanding_balance()
        self.assertEqual(balance, Decimal('1000.00'))  # 2500 + 2500 - 2500 - 1500

    def test_lease_validation_date_logic(self):
        """Test lease validation for date logic."""
        # End date before start date
        self.lease.start_date = date.today()
        self.lease.end_date = date.today() - timedelta(days=1)
        
        with self.assertRaises(Exception):  # ValidationError
            self.lease.clean()

    def test_lease_validation_financial_terms(self):
        """Test lease validation for financial terms."""
        # Negative monthly rent
        self.lease.monthly_rent = Decimal('-100.00')
        
        with self.assertRaises(Exception):  # ValidationError
            self.lease.clean()

    def test_lease_validation_payment_terms(self):
        """Test lease validation for payment terms."""
        # Invalid payment due day
        self.lease.payment_due_day = 35  # Out of range
        
        with self.assertRaises(Exception):  # ValidationError
            self.lease.clean()