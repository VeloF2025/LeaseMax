"""
Comprehensive Payment Schedule Tests for LeaseMax Phase 2
Tests payment schedule management, late fees, payment processing, and financial calculations.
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

User = get_user_model()


class PaymentScheduleAPITestCase(APITestCase):
    """Test case for Payment Schedule API endpoints with comprehensive coverage."""

    def setUp(self):
        """Set up test data for payment schedule API tests."""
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
            role="MANAGER",
            first_name="Other",
            last_name="User"
        )

        # Create property and unit
        self.property1 = Property.objects.create(
            tenant=self.tenant1,
            name="Test Property",
            property_type="apartment",
            status="active",
            street_address="123 Main St",
            city="New York",
            state="NY",
            zip_code="10001",
            year_built=2010,
            total_units=10,
            total_square_feet=8000
        )
        
        self.unit1 = Unit.objects.create(
            property_ref=self.property1,
            unit_number="101",
            unit_type="1br1ba",
            status="occupied",
            bedrooms=1,
            bathrooms=1,
            square_feet=800,
            floor_number=1,
            base_rent=Decimal('2000.00'),
            security_deposit=Decimal('2000.00')
        )

        # Create other tenant property and unit
        self.other_property = Property.objects.create(
            tenant=self.tenant2,
            name="Other Property",
            property_type="house",
            status="active",
            street_address="456 Oak St",
            city="Boston",
            state="MA",
            zip_code="02101",
            year_built=2000,
            total_units=1,
            total_square_feet=2000
        )
        
        self.other_unit = Unit.objects.create(
            property_ref=self.other_property,
            unit_number="1",
            unit_type="3br2ba",
            status="occupied",
            bedrooms=3,
            bathrooms=2,
            square_feet=1500,
            floor_number=1,
            base_rent=Decimal('2500.00'),
            security_deposit=Decimal('2500.00')
        )

        # Create leases
        self.lease1 = Lease.objects.create(
            tenant=self.tenant1,
            unit=self.unit1,
            lessee=self.tenant_user,
            start_date=date.today() - timedelta(days=90),
            end_date=date.today() + timedelta(days=275),
            lease_type="fixed",
            status="active",
            monthly_rent=Decimal('2000.00'),
            security_deposit=Decimal('2000.00'),
            payment_due_day=1,
            late_fee_amount=Decimal('50.00'),
            late_fee_grace_period=5
        )
        
        self.other_tenant_lease = Lease.objects.create(
            tenant=self.tenant2,
            unit=self.other_unit,
            lessee=self.other_tenant_user,
            start_date=date.today() - timedelta(days=30),
            end_date=date.today() + timedelta(days=335),
            lease_type="fixed",
            status="active",
            monthly_rent=Decimal('2500.00'),
            security_deposit=Decimal('2500.00'),
            payment_due_day=15,
            late_fee_amount=Decimal('75.00'),
            late_fee_grace_period=3
        )

        # Create payment records
        self.payment1 = LeasePayment.objects.create(
            lease=self.lease1,
            payment_type='rent',
            amount_due=Decimal('2000.00'),
            amount_paid=Decimal('2000.00'),
            due_date=date.today() - timedelta(days=30),
            payment_date=date.today() - timedelta(days=30),
            status='paid',
            payment_method='bank_transfer',
            transaction_id='TXN123456'
        )
        
        self.payment2 = LeasePayment.objects.create(
            lease=self.lease1,
            payment_type='rent',
            amount_due=Decimal('2000.00'),
            amount_paid=Decimal('1500.00'),
            due_date=date.today(),
            status='partial',
            payment_method='credit_card'
        )
        
        self.payment3 = LeasePayment.objects.create(
            lease=self.lease1,
            payment_type='rent',
            amount_due=Decimal('2000.00'),
            amount_paid=Decimal('0.00'),
            due_date=date.today() - timedelta(days=10),  # Overdue
            status='overdue'
        )
        
        self.payment4 = LeasePayment.objects.create(
            lease=self.lease1,
            payment_type='rent',
            amount_due=Decimal('2000.00'),
            amount_paid=Decimal('0.00'),
            due_date=date.today() + timedelta(days=30),  # Future
            status='pending'
        )
        
        # Other tenant payment
        self.other_tenant_payment = LeasePayment.objects.create(
            lease=self.other_tenant_lease,
            payment_type='rent',
            amount_due=Decimal('2500.00'),
            amount_paid=Decimal('0.00'),
            due_date=date.today(),
            status='pending'
        )

        # Set up API client
        self.client = APIClient()

    def authenticate_user(self, user):
        """Helper method to authenticate a user."""
        self.client.force_authenticate(user=user)

    def test_list_payment_schedules_success(self):
        """Test successful payment schedule listing with tenant isolation."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('paymentschedule-list')
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data['results']), 4)  # Only tenant1 payments
        
        payment_ids = [payment['payment_id'] for payment in response.data['results']]
        self.assertIn(self.payment1.payment_id, payment_ids)
        self.assertIn(self.payment2.payment_id, payment_ids)
        self.assertIn(self.payment3.payment_id, payment_ids)
        self.assertIn(self.payment4.payment_id, payment_ids)
        self.assertNotIn(self.other_tenant_payment.payment_id, payment_ids)

    def test_list_payment_schedules_unauthorized(self):
        """Test payment schedule listing requires authentication."""
        url = reverse('paymentschedule-list')
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_create_payment_schedule_success(self):
        """Test successful payment schedule creation."""
        self.authenticate_user(self.manager_user)
        
        payment_data = {
            'lease': str(self.lease1.pk),
            'payment_type': 'late_fee',
            'amount_due': '50.00',
            'due_date': str(date.today() + timedelta(days=5)),
            'notes': 'Late fee for overdue rent payment'
        }
        
        url = reverse('paymentschedule-list')
        response = self.client.post(url, payment_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['payment_type'], 'late_fee')
        self.assertEqual(response.data['amount_due'], '50.00')
        
        # Verify payment was created
        payment_exists = LeasePayment.objects.filter(
            lease=self.lease1,
            payment_type='late_fee',
            amount_due=Decimal('50.00')
        ).exists()
        self.assertTrue(payment_exists)

    def test_create_payment_schedule_invalid_data(self):
        """Test payment schedule creation with invalid data."""
        self.authenticate_user(self.manager_user)
        
        payment_data = {
            'lease': str(self.lease1.pk),
            'payment_type': 'invalid_type',  # Invalid type
            'amount_due': '-100.00',  # Negative amount
            'due_date': 'invalid_date'  # Invalid date format
        }
        
        url = reverse('paymentschedule-list')
        response = self.client.post(url, payment_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_retrieve_payment_schedule_success(self):
        """Test successful payment schedule retrieval."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('paymentschedule-detail', kwargs={'pk': self.payment1.pk})
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['payment_id'], self.payment1.payment_id)
        self.assertEqual(response.data['status'], 'paid')

    def test_retrieve_payment_schedule_other_tenant(self):
        """Test payment schedule retrieval from another tenant (should be blocked)."""
        self.authenticate_user(self.other_tenant_user)
        
        url = reverse('paymentschedule-detail', kwargs={'pk': self.payment1.pk})
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_update_payment_schedule_success(self):
        """Test successful payment schedule update."""
        self.authenticate_user(self.manager_user)
        
        update_data = {
            'notes': 'Updated payment notes',
            'payment_method': 'online'
        }
        
        url = reverse('paymentschedule-detail', kwargs={'pk': self.payment4.pk})
        response = self.client.patch(url, update_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['notes'], 'Updated payment notes')
        self.assertEqual(response.data['payment_method'], 'online')

    def test_mark_payment_as_paid_success(self):
        """Test marking payment as paid."""
        self.authenticate_user(self.manager_user)
        
        payment_data = {
            'amount_paid': '500.00',  # Partial payment
            'payment_method': 'cash',
            'payment_date': str(date.today()),
            'transaction_id': 'CASH123',
            'notes': 'Partial cash payment received'
        }
        
        url = reverse('paymentschedule-mark-paid', kwargs={'pk': self.payment2.pk})
        response = self.client.post(url, payment_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Verify payment was updated
        self.payment2.refresh_from_db()
        self.assertEqual(self.payment2.amount_paid, Decimal('2000.00'))  # 1500 + 500
        self.assertEqual(self.payment2.payment_method, 'cash')
        self.assertEqual(self.payment2.transaction_id, 'CASH123')
        self.assertEqual(self.payment2.status, 'paid')

    def test_mark_payment_as_paid_full_amount(self):
        """Test marking payment as fully paid."""
        self.authenticate_user(self.manager_user)
        
        payment_data = {
            'amount_paid': '2000.00',
            'payment_method': 'bank_transfer',
            'payment_date': str(date.today()),
            'transaction_id': 'BANK789'
        }
        
        url = reverse('paymentschedule-mark-paid', kwargs={'pk': self.payment3.pk})
        response = self.client.post(url, payment_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Verify payment was updated
        self.payment3.refresh_from_db()
        self.assertEqual(self.payment3.amount_paid, Decimal('2000.00'))
        self.assertEqual(self.payment3.status, 'paid')
        self.assertIsNotNone(self.payment3.payment_date)

    def test_mark_payment_as_paid_already_paid(self):
        """Test marking already paid payment."""
        self.authenticate_user(self.manager_user)
        
        payment_data = {
            'amount_paid': '100.00',
            'payment_method': 'cash'
        }
        
        url = reverse('paymentschedule-mark-paid', kwargs={'pk': self.payment1.pk})
        response = self.client.post(url, payment_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('already fully paid', response.data['error'])

    def test_mark_payment_as_paid_overpayment(self):
        """Test marking payment with overpayment amount."""
        self.authenticate_user(self.manager_user)
        
        payment_data = {
            'amount_paid': '1000.00',  # More than remaining balance (500)
            'payment_method': 'cash'
        }
        
        url = reverse('paymentschedule-mark-paid', kwargs={'pk': self.payment2.pk})
        response = self.client.post(url, payment_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('cannot exceed amount due', response.data['error'])

    def test_mark_payment_as_paid_invalid_amount(self):
        """Test marking payment with invalid amount."""
        self.authenticate_user(self.manager_user)
        
        # Test negative amount
        payment_data = {
            'amount_paid': '-100.00',
            'payment_method': 'cash'
        }
        
        url = reverse('paymentschedule-mark-paid', kwargs={'pk': self.payment3.pk})
        response = self.client.post(url, payment_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('must be positive', response.data['error'])

    def test_get_overdue_payments(self):
        """Test getting overdue payments."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('paymentschedule-overdue')
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Should include payment3 (overdue)
        payment_ids = [payment['payment_id'] for payment in response.data['results']]
        self.assertIn(self.payment3.payment_id, payment_ids)
        
        # Should not include paid or future payments
        self.assertNotIn(self.payment1.payment_id, payment_ids)  # Paid
        self.assertNotIn(self.payment4.payment_id, payment_ids)  # Future

    def test_apply_late_fees_success(self):
        """Test applying late fees to overdue payments."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('paymentschedule-apply-late-fees')
        response = self.client.post(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('Applied late fees', response.data['message'])
        self.assertGreater(response.data['payments_processed'], 0)
        
        # Verify late fee was applied
        self.payment3.refresh_from_db()
        self.assertTrue(self.payment3.late_fee_applied)
        self.assertEqual(self.payment3.late_fee_amount, Decimal('50.00'))
        self.assertEqual(self.payment3.amount_due, Decimal('2050.00'))  # Original + late fee

    def test_apply_late_fees_already_applied(self):
        """Test applying late fees when already applied."""
        # Mark payment as having late fee already applied
        self.payment3.late_fee_applied = True
        self.payment3.late_fee_amount = Decimal('50.00')
        self.payment3.amount_due = Decimal('2050.00')
        self.payment3.save()
        
        self.authenticate_user(self.manager_user)
        
        url = reverse('paymentschedule-apply-late-fees')
        response = self.client.post(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['payments_processed'], 0)  # No new fees applied

    def test_payment_filtering_by_lease(self):
        """Test payment filtering by lease."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('paymentschedule-list')
        response = self.client.get(url, {'lease': str(self.lease1.pk)})
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # All payments should belong to lease1
        for payment in response.data['results']:
            self.assertEqual(payment['lease'], str(self.lease1.pk))

    def test_payment_filtering_by_status(self):
        """Test payment filtering by status."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('paymentschedule-list')
        response = self.client.get(url, {'status': 'paid'})
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # All payments should have paid status
        for payment in response.data['results']:
            self.assertEqual(payment['status'], 'paid')

    def test_payment_filtering_by_payment_type(self):
        """Test payment filtering by payment type."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('paymentschedule-list')
        response = self.client.get(url, {'payment_type': 'rent'})
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # All payments should be rent type
        for payment in response.data['results']:
            self.assertEqual(payment['payment_type'], 'rent')

    def test_payment_ordering_by_due_date(self):
        """Test payment ordering by due date."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('paymentschedule-list')
        response = self.client.get(url, {'ordering': 'due_date'})
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Verify payments are ordered by due_date
        due_dates = [payment['due_date'] for payment in response.data['results']]
        self.assertEqual(due_dates, sorted(due_dates))

    def test_payment_ordering_by_amount_due(self):
        """Test payment ordering by amount due."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('paymentschedule-list')
        response = self.client.get(url, {'ordering': 'amount_due'})
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Verify payments are ordered by amount_due
        amounts = [Decimal(payment['amount_due']) for payment in response.data['results']]
        self.assertEqual(amounts, sorted(amounts))

    def test_delete_payment_schedule_success(self):
        """Test successful payment schedule deletion."""
        self.authenticate_user(self.manager_user)
        
        # Delete a pending payment (should be allowed)
        url = reverse('paymentschedule-detail', kwargs={'pk': self.payment4.pk})
        response = self.client.delete(url)
        
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        
        # Verify payment was deleted
        payment_exists = LeasePayment.objects.filter(pk=self.payment4.pk).exists()
        self.assertFalse(payment_exists)

    def test_payment_aggregations(self):
        """Test payment aggregations and calculations."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('paymentschedule-list')
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Calculate expected totals
        total_due = sum(Decimal(p['amount_due']) for p in response.data['results'])
        total_paid = sum(Decimal(p['amount_paid']) for p in response.data['results'])
        
        # Should match our test data
        expected_due = Decimal('8000.00')  # 4 payments * 2000 each
        expected_paid = Decimal('3500.00')  # payment1: 2000, payment2: 1500
        
        self.assertEqual(total_due, expected_due)
        self.assertEqual(total_paid, expected_paid)


class LeasePaymentModelTestCase(TestCase):
    """Test case for LeasePayment model methods and properties."""
    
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
            unit_type="1br1ba",
            status="occupied",
            bedrooms=1,
            bathrooms=1,
            square_feet=800,
            floor_number=1,
            base_rent=Decimal('2000.00'),
            security_deposit=Decimal('2000.00')
        )
        
        self.lease = Lease.objects.create(
            tenant=self.tenant,
            unit=self.unit,
            lessee=self.user,
            start_date=date.today(),
            end_date=date.today() + timedelta(days=365),
            lease_type="fixed",
            status="active",
            monthly_rent=Decimal('2000.00'),
            security_deposit=Decimal('2000.00'),
            payment_due_day=1,
            late_fee_amount=Decimal('50.00'),
            late_fee_grace_period=5
        )
        
        self.payment = LeasePayment.objects.create(
            lease=self.lease,
            payment_type='rent',
            amount_due=Decimal('2000.00'),
            amount_paid=Decimal('0.00'),
            due_date=date.today() - timedelta(days=10),  # Overdue
            status='pending'
        )

    def test_payment_string_representation(self):
        """Test payment string representation."""
        expected = f"Rent - $2000.00 due {self.payment.due_date} (pending)"
        self.assertEqual(str(self.payment), expected)

    def test_payment_id_auto_generation(self):
        """Test that payment_id is auto-generated."""
        self.assertIsNotNone(self.payment.payment_id)
        self.assertTrue(self.payment.payment_id.startswith('PAY'))

    def test_is_overdue_property(self):
        """Test is_overdue property."""
        # Payment due in past should be overdue
        self.assertTrue(self.payment.is_overdue)
        
        # Paid payment should not be overdue
        self.payment.status = 'paid'
        self.assertFalse(self.payment.is_overdue)
        
        # Future payment should not be overdue
        self.payment.status = 'pending'
        self.payment.due_date = date.today() + timedelta(days=10)
        self.assertFalse(self.payment.is_overdue)

    def test_days_overdue_property(self):
        """Test days_overdue property."""
        # Payment due 10 days ago should be 10 days overdue
        self.assertEqual(self.payment.days_overdue, 10)
        
        # Future payment should be 0 days overdue
        self.payment.due_date = date.today() + timedelta(days=5)
        self.assertEqual(self.payment.days_overdue, 0)

    def test_balance_due_property(self):
        """Test balance_due property."""
        # No payment made
        self.assertEqual(self.payment.balance_due, Decimal('2000.00'))
        
        # Partial payment made
        self.payment.amount_paid = Decimal('1500.00')
        self.assertEqual(self.payment.balance_due, Decimal('500.00'))
        
        # Full payment made
        self.payment.amount_paid = Decimal('2000.00')
        self.assertEqual(self.payment.balance_due, Decimal('0.00'))

    def test_calculate_late_fee_within_grace_period(self):
        """Test late fee calculation within grace period."""
        # Set due date within grace period
        self.payment.due_date = date.today() - timedelta(days=3)  # 3 days overdue, grace is 5
        
        late_fee = self.payment.calculate_late_fee()
        self.assertEqual(late_fee, Decimal('0.00'))

    def test_calculate_late_fee_beyond_grace_period(self):
        """Test late fee calculation beyond grace period."""
        # Set due date beyond grace period
        self.payment.due_date = date.today() - timedelta(days=7)  # 7 days overdue, grace is 5
        
        late_fee = self.payment.calculate_late_fee()
        self.assertEqual(late_fee, Decimal('50.00'))

    def test_calculate_late_fee_paid_payment(self):
        """Test late fee calculation for paid payment."""
        self.payment.status = 'paid'
        
        late_fee = self.payment.calculate_late_fee()
        self.assertEqual(late_fee, Decimal('0.00'))

    def test_apply_late_fee_success(self):
        """Test successful late fee application."""
        original_amount = self.payment.amount_due
        
        result = self.payment.apply_late_fee()
        
        self.assertTrue(result)
        self.assertTrue(self.payment.late_fee_applied)
        self.assertEqual(self.payment.late_fee_amount, Decimal('50.00'))
        self.assertEqual(self.payment.amount_due, original_amount + Decimal('50.00'))

    def test_apply_late_fee_already_applied(self):
        """Test late fee application when already applied."""
        # Apply late fee first time
        self.payment.apply_late_fee()
        original_amount = self.payment.amount_due
        
        # Try to apply again
        result = self.payment.apply_late_fee()
        
        self.assertFalse(result)
        self.assertEqual(self.payment.amount_due, original_amount)  # No change

    def test_apply_late_fee_within_grace_period(self):
        """Test late fee application within grace period."""
        # Set due date within grace period
        self.payment.due_date = date.today() - timedelta(days=3)
        
        result = self.payment.apply_late_fee()
        
        self.assertFalse(result)
        self.assertFalse(self.payment.late_fee_applied)
        self.assertEqual(self.payment.late_fee_amount, Decimal('0.00'))

    def test_mark_as_paid_full_amount(self):
        """Test marking payment as paid with full amount."""
        self.payment.mark_as_paid(
            amount=Decimal('2000.00'),
            payment_date=date.today(),
            payment_method='bank_transfer',
            transaction_id='TXN123'
        )
        
        self.assertEqual(self.payment.amount_paid, Decimal('2000.00'))
        self.assertEqual(self.payment.status, 'paid')
        self.assertEqual(self.payment.payment_method, 'bank_transfer')
        self.assertEqual(self.payment.transaction_id, 'TXN123')
        self.assertIsNotNone(self.payment.payment_date)

    def test_mark_as_paid_partial_amount(self):
        """Test marking payment as paid with partial amount."""
        self.payment.mark_as_paid(amount=Decimal('1500.00'))
        
        self.assertEqual(self.payment.amount_paid, Decimal('1500.00'))
        self.assertEqual(self.payment.status, 'partial')

    def test_mark_as_paid_default_amount(self):
        """Test marking payment as paid with default amount (full amount due)."""
        self.payment.mark_as_paid()
        
        self.assertEqual(self.payment.amount_paid, self.payment.amount_due)
        self.assertEqual(self.payment.status, 'paid')

    def test_payment_status_auto_update_on_save(self):
        """Test automatic status update when payment is saved."""
        # Partial payment
        self.payment.amount_paid = Decimal('1500.00')
        self.payment.save()
        
        self.assertEqual(self.payment.status, 'partial')
        
        # Full payment
        self.payment.amount_paid = Decimal('2000.00')
        self.payment.save()
        
        self.assertEqual(self.payment.status, 'paid')
        self.assertIsNotNone(self.payment.payment_date)

    def test_payment_validation_positive_amounts(self):
        """Test payment validation for positive amounts."""
        # Test negative amount_due
        self.payment.amount_due = Decimal('-100.00')
        
        with self.assertRaises(Exception):  # ValidationError
            self.payment.clean()

    def test_payment_validation_overpayment(self):
        """Test payment validation for overpayment."""
        self.payment.amount_paid = Decimal('2500.00')  # More than amount_due
        
        with self.assertRaises(Exception):  # ValidationError
            self.payment.clean()

    def test_payment_validation_negative_fees(self):
        """Test payment validation for negative late fees."""
        self.payment.late_fee_amount = Decimal('-10.00')
        
        with self.assertRaises(Exception):  # ValidationError
            self.payment.clean()