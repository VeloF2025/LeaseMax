"""
Comprehensive Work Order Tests for LeaseMax Phase 2
Tests work order management, vendor assignments, cost tracking, and SLA compliance.
"""

import pytest
from decimal import Decimal
from datetime import date, datetime, timedelta
from django.urls import reverse
from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase, APIClient
from django.test import TestCase
from django.db import transaction
from django.utils import timezone

from apps.maintenance.models import (
    MaintenanceRequest, MaintenanceCategory, MaintenanceVendor,
    WorkOrder, ServiceAssignment
)
from apps.properties.models import Property, Unit
from apps.tenants.models import Tenant

User = get_user_model()


class WorkOrderAPITestCase(APITestCase):
    """Test case for Work Order API endpoints with comprehensive coverage."""

    def setUp(self):
        """Set up test data for work order API tests."""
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
        
        self.technician_user = User.objects.create_user(
            email="tech@test1.com",
            password="testpass123",
            tenant=self.tenant1,
            role="AGENT",
            first_name="Tech",
            last_name="User"
        )
        
        self.other_tenant_user = User.objects.create_user(
            email="user@test2.com",
            password="testpass123",
            tenant=self.tenant2,
            role="MANAGER",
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

        # Create other tenant property
        self.other_property = Property.objects.create(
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

        # Create maintenance categories
        self.category1 = MaintenanceCategory.objects.create(
            tenant=self.tenant1,
            name="Plumbing",
            description="Plumbing related issues",
            medium_priority_sla=24,
            tenant_accessible=True
        )
        
        self.category2 = MaintenanceCategory.objects.create(
            tenant=self.tenant1,
            name="HVAC",
            description="Heating, ventilation, and air conditioning",
            high_priority_sla=4,
            tenant_accessible=True
        )

        # Create vendors
        self.vendor1 = MaintenanceVendor.objects.create(
            tenant=self.tenant1,
            name="ABC Plumbing Services",
            contact_name="John Smith",
            phone="555-0100",
            email="john@abcplumbing.com",
            hourly_rate=Decimal('85.00'),
            average_rating=Decimal('4.5'),
            total_jobs=25,
            is_active=True,
            is_preferred=True
        )
        self.vendor1.categories.add(self.category1)
        
        self.vendor2 = MaintenanceVendor.objects.create(
            tenant=self.tenant1,
            name="Cool Air HVAC",
            contact_name="Sarah Johnson",
            phone="555-0200",
            email="sarah@coolair.com",
            hourly_rate=Decimal('95.00'),
            average_rating=Decimal('4.2'),
            total_jobs=18,
            is_active=True
        )
        self.vendor2.categories.add(self.category2)

        # Create maintenance requests
        self.maintenance_request1 = MaintenanceRequest.objects.create(
            tenant=self.tenant1,
            unit=self.unit1,
            category=self.category1,
            requested_by=self.agent_user,
            title="Leaky Faucet Repair",
            description="Kitchen faucet is leaking and needs repair",
            priority="medium",
            status="assigned"
        )
        
        self.maintenance_request2 = MaintenanceRequest.objects.create(
            tenant=self.tenant1,
            unit=self.unit1,
            category=self.category2,
            requested_by=self.agent_user,
            title="AC Maintenance",
            description="Annual AC maintenance and filter replacement",
            priority="low",
            status="submitted"
        )
        
        self.other_tenant_maintenance_request = MaintenanceRequest.objects.create(
            tenant=self.tenant2,
            unit=self.other_unit,
            category=MaintenanceCategory.objects.create(
                tenant=self.tenant2,
                name="Other Category",
                tenant_accessible=True
            ),
            requested_by=self.other_tenant_user,
            title="Private Request",
            description="Other tenant request",
            priority="low",
            status="submitted"
        )

        # Create work orders
        self.work_order1 = WorkOrder.objects.create(
            maintenance_request=self.maintenance_request1,
            assigned_to=self.technician_user,
            title="Fix Kitchen Faucet",
            description="Replace faucet cartridge and check for additional leaks",
            status="pending",
            due_date=date.today() + timedelta(days=2),
            estimated_cost=Decimal('120.00'),
            estimated_hours=Decimal('1.5')
        )
        
        self.work_order2 = WorkOrder.objects.create(
            maintenance_request=self.maintenance_request2,
            assigned_to=self.agent_user,
            title="AC System Maintenance",
            description="Complete AC system maintenance and inspection",
            status="in_progress",
            due_date=date.today() + timedelta(days=5),
            estimated_cost=Decimal('200.00'),
            estimated_hours=Decimal('3.0'),
            started_at=timezone.now() - timedelta(hours=2)
        )
        
        self.work_order3 = WorkOrder.objects.create(
            maintenance_request=self.maintenance_request1,
            assigned_to=self.technician_user,
            title="Completed Work Order",
            description="Completed repair work",
            status="completed",
            due_date=date.today() - timedelta(days=1),
            estimated_cost=Decimal('80.00'),
            actual_cost=Decimal('85.00'),
            estimated_hours=Decimal('1.0'),
            started_at=timezone.now() - timedelta(hours=6),
            completed_at=timezone.now() - timedelta(hours=4),
            completion_notes="Successfully completed repair"
        )
        
        self.other_tenant_work_order = WorkOrder.objects.create(
            maintenance_request=self.other_tenant_maintenance_request,
            assigned_to=self.other_tenant_user,
            title="Private Work Order",
            description="Other tenant work order",
            status="pending"
        )

        # Create service assignments
        self.service_assignment1 = ServiceAssignment.objects.create(
            work_order=self.work_order1,
            vendor=self.vendor1,
            assigned_by=self.manager_user,
            scheduled_date=date.today() + timedelta(days=1),
            estimated_cost=Decimal('120.00'),
            status="assigned"
        )

        # Set up API client
        self.client = APIClient()

    def authenticate_user(self, user):
        """Helper method to authenticate a user."""
        self.client.force_authenticate(user=user)

    def test_list_work_orders_success(self):
        """Test successful work order listing with tenant isolation."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('workorder-list')
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data['results']), 3)  # Only tenant1 work orders
        
        work_order_ids = [wo['work_order_id'] for wo in response.data['results']]
        self.assertIn(self.work_order1.work_order_id, work_order_ids)
        self.assertIn(self.work_order2.work_order_id, work_order_ids)
        self.assertIn(self.work_order3.work_order_id, work_order_ids)
        self.assertNotIn(self.other_tenant_work_order.work_order_id, work_order_ids)

    def test_list_work_orders_unauthorized(self):
        """Test work order listing requires authentication."""
        url = reverse('workorder-list')
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_create_work_order_success(self):
        """Test successful work order creation."""
        self.authenticate_user(self.manager_user)
        
        work_order_data = {
            'maintenance_request': str(self.maintenance_request2.pk),
            'assigned_to': str(self.technician_user.pk),
            'title': 'New Work Order',
            'description': 'Detailed work order description',
            'due_date': str(date.today() + timedelta(days=3)),
            'estimated_cost': '150.00',
            'estimated_hours': '2.0',
            'notes': 'Special instructions for technician'
        }
        
        url = reverse('workorder-list')
        response = self.client.post(url, work_order_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['title'], 'New Work Order')
        self.assertEqual(response.data['assigned_to'], str(self.technician_user.pk))
        
        # Verify work order was created
        work_order_exists = WorkOrder.objects.filter(
            title='New Work Order',
            maintenance_request__tenant=self.tenant1
        ).exists()
        self.assertTrue(work_order_exists)

    def test_create_work_order_invalid_data(self):
        """Test work order creation with invalid data."""
        self.authenticate_user(self.manager_user)
        
        work_order_data = {
            'maintenance_request': str(self.maintenance_request1.pk),
            'assigned_to': str(self.technician_user.pk),
            'title': '',  # Invalid: empty title
            'description': '',  # Invalid: empty description
            'estimated_cost': '-50.00',  # Invalid: negative cost
            'estimated_hours': '-1.0'  # Invalid: negative hours
        }
        
        url = reverse('workorder-list')
        response = self.client.post(url, work_order_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_retrieve_work_order_success(self):
        """Test successful work order retrieval."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('workorder-detail', kwargs={'pk': self.work_order1.pk})
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['work_order_id'], self.work_order1.work_order_id)
        self.assertEqual(response.data['title'], 'Fix Kitchen Faucet')

    def test_retrieve_work_order_other_tenant(self):
        """Test work order retrieval from another tenant (should be blocked)."""
        self.authenticate_user(self.other_tenant_user)
        
        url = reverse('workorder-detail', kwargs={'pk': self.work_order1.pk})
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_update_work_order_success(self):
        """Test successful work order update."""
        self.authenticate_user(self.manager_user)
        
        update_data = {
            'estimated_cost': '140.00',
            'notes': 'Updated cost estimate based on inspection',
            'status': 'in_progress'
        }
        
        url = reverse('workorder-detail', kwargs={'pk': self.work_order1.pk})
        response = self.client.patch(url, update_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['estimated_cost'], '140.00')
        self.assertEqual(response.data['status'], 'in_progress')

    def test_delete_work_order_success(self):
        """Test successful work order deletion."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('workorder-detail', kwargs={'pk': self.work_order3.pk})
        response = self.client.delete(url)
        
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        
        # Verify work order was deleted
        work_order_exists = WorkOrder.objects.filter(pk=self.work_order3.pk).exists()
        self.assertFalse(work_order_exists)

    def test_assign_vendor_success(self):
        """Test successful vendor assignment to work order."""
        self.authenticate_user(self.manager_user)
        
        assignment_data = {
            'vendor': str(self.vendor2.pk),
            'scheduled_date': str(date.today() + timedelta(days=2)),
            'scheduled_time': '14:00:00',
            'estimated_cost': '180.00',
            'assignment_notes': 'Vendor has all necessary parts'
        }
        
        url = reverse('workorder-assign-vendor', kwargs={'pk': self.work_order2.pk})
        response = self.client.post(url, assignment_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['vendor'], str(self.vendor2.pk))
        
        # Verify service assignment was created
        assignment_exists = ServiceAssignment.objects.filter(
            work_order=self.work_order2,
            vendor=self.vendor2
        ).exists()
        self.assertTrue(assignment_exists)

    def test_assign_vendor_missing_data(self):
        """Test vendor assignment with missing required data."""
        self.authenticate_user(self.manager_user)
        
        assignment_data = {
            'vendor': str(self.vendor1.pk),
            # Missing scheduled_date
            'estimated_cost': '150.00'
        }
        
        url = reverse('workorder-assign-vendor', kwargs={'pk': self.work_order2.pk})
        response = self.client.post(url, assignment_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('Scheduled date is required', response.data['error'])

    def test_assign_vendor_invalid_vendor(self):
        """Test vendor assignment with invalid vendor."""
        self.authenticate_user(self.manager_user)
        
        assignment_data = {
            'vendor': '00000000-0000-0000-0000-000000000000',  # Non-existent vendor
            'scheduled_date': str(date.today() + timedelta(days=2))
        }
        
        url = reverse('workorder-assign-vendor', kwargs={'pk': self.work_order2.pk})
        response = self.client.post(url, assignment_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
        self.assertIn('Vendor not found or inactive', response.data['error'])

    def test_complete_work_order_success(self):
        """Test successful work order completion."""
        self.authenticate_user(self.technician_user)
        
        completion_data = {
            'completion_notes': 'Successfully repaired faucet. Tested for leaks.',
            'actual_cost': '125.00'
        }
        
        url = reverse('workorder-complete', kwargs={'pk': self.work_order1.pk})
        response = self.client.patch(url, completion_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['status'], 'completed')
        self.assertEqual(response.data['actual_cost'], '125.00')
        
        # Verify work order was updated
        self.work_order1.refresh_from_db()
        self.assertEqual(self.work_order1.status, 'completed')
        self.assertIsNotNone(self.work_order1.completed_at)
        
        # Verify related maintenance request was updated
        self.maintenance_request1.refresh_from_db()
        self.assertEqual(self.maintenance_request1.status, 'completed')

    def test_complete_work_order_already_completed(self):
        """Test completion of already completed work order."""
        self.authenticate_user(self.technician_user)
        
        completion_data = {
            'completion_notes': 'Trying to complete again'
        }
        
        url = reverse('workorder-complete', kwargs={'pk': self.work_order3.pk})
        response = self.client.patch(url, completion_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('already completed', response.data['error'])

    def test_schedule_work_order_success(self):
        """Test successful work order scheduling."""
        self.authenticate_user(self.manager_user)
        
        schedule_data = {
            'scheduled_start': timezone.now().isoformat(),
            'due_date': str(date.today() + timedelta(days=4))
        }
        
        url = reverse('workorder-schedule', kwargs={'pk': self.work_order1.pk})
        response = self.client.patch(url, schedule_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Verify scheduling was updated
        self.work_order1.refresh_from_db()
        self.assertIsNotNone(self.work_order1.scheduled_start)
        self.assertEqual(self.work_order1.due_date, date.today() + timedelta(days=4))

    def test_schedule_work_order_invalid_data(self):
        """Test work order scheduling with invalid data."""
        self.authenticate_user(self.manager_user)
        
        schedule_data = {
            'scheduled_start': 'invalid_datetime_format',
            'due_date': 'invalid_date_format'
        }
        
        url = reverse('workorder-schedule', kwargs={'pk': self.work_order1.pk})
        response = self.client.patch(url, schedule_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_track_time_start_success(self):
        """Test successful time tracking start."""
        self.authenticate_user(self.technician_user)
        
        time_data = {
            'action': 'start'
        }
        
        url = reverse('workorder-track-time', kwargs={'pk': self.work_order1.pk})
        response = self.client.post(url, time_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['message'], 'Work order timing started')
        
        # Verify work order was updated
        self.work_order1.refresh_from_db()
        self.assertEqual(self.work_order1.status, 'in_progress')
        self.assertIsNotNone(self.work_order1.started_at)

    def test_track_time_stop_success(self):
        """Test successful time tracking stop."""
        self.authenticate_user(self.technician_user)
        
        # First, start the timer
        self.work_order1.started_at = timezone.now() - timedelta(hours=2)
        self.work_order1.status = 'in_progress'
        self.work_order1.save()
        
        time_data = {
            'action': 'stop'
        }
        
        url = reverse('workorder-track-time', kwargs={'pk': self.work_order1.pk})
        response = self.client.post(url, time_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['message'], 'Work order timing stopped')
        self.assertIsNotNone(response.data['actual_hours'])
        
        # Verify work order was updated
        self.work_order1.refresh_from_db()
        self.assertIsNotNone(self.work_order1.completed_at)

    def test_track_time_invalid_action(self):
        """Test time tracking with invalid action."""
        self.authenticate_user(self.technician_user)
        
        time_data = {
            'action': 'pause'  # Invalid action
        }
        
        url = reverse('workorder-track-time', kwargs={'pk': self.work_order1.pk})
        response = self.client.post(url, time_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('Invalid action type', response.data['error'])

    def test_add_cost_success(self):
        """Test successful cost addition to work order."""
        self.authenticate_user(self.technician_user)
        
        cost_data = {
            'cost_type': 'material',
            'amount': '45.00',
            'description': 'New faucet cartridge and washers'
        }
        
        url = reverse('workorder-add-cost', kwargs={'pk': self.work_order1.pk})
        response = self.client.post(url, cost_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Verify cost was added
        self.work_order1.refresh_from_db()
        self.assertEqual(self.work_order1.actual_cost, Decimal('45.00'))
        self.assertIn('Material cost: $45.00', self.work_order1.notes)

    def test_add_cost_invalid_type(self):
        """Test cost addition with invalid cost type."""
        self.authenticate_user(self.technician_user)
        
        cost_data = {
            'cost_type': 'invalid_type',
            'amount': '50.00'
        }
        
        url = reverse('workorder-add-cost', kwargs={'pk': self.work_order1.pk})
        response = self.client.post(url, cost_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('Cost type must be material or labor', response.data['error'])

    def test_add_cost_negative_amount(self):
        """Test cost addition with negative amount."""
        self.authenticate_user(self.technician_user)
        
        cost_data = {
            'cost_type': 'labor',
            'amount': '-25.00'
        }
        
        url = reverse('workorder-add-cost', kwargs={'pk': self.work_order1.pk})
        response = self.client.post(url, cost_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('Invalid amount value', response.data['error'])

    def test_work_order_filtering_by_status(self):
        """Test work order filtering by status."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('workorder-list')
        response = self.client.get(url, {'status': 'pending'})
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Should only return pending work orders
        for work_order in response.data['results']:
            self.assertEqual(work_order['status'], 'pending')

    def test_work_order_filtering_by_assigned_user(self):
        """Test work order filtering by assigned user."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('workorder-list')
        response = self.client.get(url, {'assigned_to': str(self.technician_user.pk)})
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Should only return work orders assigned to technician
        for work_order in response.data['results']:
            self.assertEqual(work_order['assigned_to'], str(self.technician_user.pk))

    def test_work_order_ordering(self):
        """Test work order ordering."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('workorder-list')
        response = self.client.get(url, {'ordering': 'due_date'})
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Verify work orders are ordered by due_date
        due_dates = [wo['due_date'] for wo in response.data['results'] if wo['due_date']]
        if due_dates:
            self.assertEqual(due_dates, sorted(due_dates))


class WorkOrderModelTestCase(TestCase):
    """Test case for WorkOrder model methods and properties."""
    
    def setUp(self):
        """Set up test data."""
        self.tenant = Tenant.objects.create(
            name="Test Tenant",
            slug="test-tenant",
            domain="test.localhost"
        )
        
        self.user = User.objects.create_user(
            email="tech@test.com",
            password="testpass123",
            tenant=self.tenant,
            first_name="Tech",
            last_name="User"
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
        
        self.category = MaintenanceCategory.objects.create(
            tenant=self.tenant,
            name="Test Category",
            tenant_accessible=True
        )
        
        self.maintenance_request = MaintenanceRequest.objects.create(
            tenant=self.tenant,
            unit=self.unit,
            category=self.category,
            requested_by=self.user,
            title="Test Request",
            description="Test maintenance request",
            priority="medium",
            status="assigned"
        )
        
        self.work_order = WorkOrder.objects.create(
            maintenance_request=self.maintenance_request,
            assigned_to=self.user,
            title="Test Work Order",
            description="Test work order description",
            status="pending",
            estimated_cost=Decimal('100.00'),
            actual_cost=Decimal('85.00'),
            estimated_hours=Decimal('2.0'),
            started_at=timezone.now() - timedelta(hours=3),
            completed_at=timezone.now() - timedelta(hours=1)
        )

    def test_work_order_string_representation(self):
        """Test work order string representation."""
        expected = f"{self.work_order.work_order_id} - Test Work Order"
        self.assertEqual(str(self.work_order), expected)

    def test_work_order_id_auto_generation(self):
        """Test that work_order_id is auto-generated."""
        self.assertIsNotNone(self.work_order.work_order_id)
        self.assertTrue(self.work_order.work_order_id.startswith('WO'))

    def test_get_cost_variance(self):
        """Test cost variance calculation."""
        variance = self.work_order.get_cost_variance()
        self.assertEqual(variance, Decimal('-15.00'))  # 85 - 100

    def test_get_cost_variance_no_costs(self):
        """Test cost variance calculation with missing costs."""
        self.work_order.estimated_cost = None
        variance = self.work_order.get_cost_variance()
        self.assertIsNone(variance)

    def test_get_actual_hours(self):
        """Test actual hours calculation."""
        actual_hours = self.work_order.get_actual_hours()
        self.assertEqual(actual_hours, 2.0)  # 3 hours - 1 hour = 2 hours

    def test_get_actual_hours_no_times(self):
        """Test actual hours calculation with missing times."""
        self.work_order.started_at = None
        actual_hours = self.work_order.get_actual_hours()
        self.assertIsNone(actual_hours)

    def test_get_time_variance(self):
        """Test time variance calculation."""
        time_variance = self.work_order.get_time_variance()
        self.assertEqual(time_variance, 0.0)  # 2.0 actual - 2.0 estimated = 0.0

    def test_get_time_variance_no_data(self):
        """Test time variance calculation with missing data."""
        self.work_order.estimated_hours = None
        time_variance = self.work_order.get_time_variance()
        self.assertIsNone(time_variance)

    def test_automatic_status_timestamps(self):
        """Test automatic timestamp updates on status changes."""
        # Create new work order to test timestamp updates
        new_work_order = WorkOrder.objects.create(
            maintenance_request=self.maintenance_request,
            assigned_to=self.user,
            title="New Work Order",
            description="Test timestamps",
            status="pending"
        )
        
        # Test in_progress status
        new_work_order.status = 'in_progress'
        new_work_order.save()
        
        self.assertIsNotNone(new_work_order.started_at)
        
        # Test completed status
        new_work_order.status = 'completed'
        new_work_order.save()
        
        self.assertIsNotNone(new_work_order.completed_at)


class ServiceAssignmentModelTestCase(TestCase):
    """Test case for ServiceAssignment model methods and properties."""
    
    def setUp(self):
        """Set up test data."""
        self.tenant = Tenant.objects.create(
            name="Test Tenant",
            slug="test-tenant",
            domain="test.localhost"
        )
        
        self.user = User.objects.create_user(
            email="manager@test.com",
            password="testpass123",
            tenant=self.tenant,
            role="MANAGER"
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
        
        self.category = MaintenanceCategory.objects.create(
            tenant=self.tenant,
            name="Test Category",
            tenant_accessible=True
        )
        
        self.vendor = MaintenanceVendor.objects.create(
            tenant=self.tenant,
            name="Test Vendor",
            contact_name="John Doe",
            phone="555-0100",
            email="john@vendor.com",
            is_active=True
        )
        
        self.maintenance_request = MaintenanceRequest.objects.create(
            tenant=self.tenant,
            unit=self.unit,
            category=self.category,
            requested_by=self.user,
            title="Test Request",
            description="Test maintenance request",
            priority="medium",
            status="assigned"
        )
        
        self.work_order = WorkOrder.objects.create(
            maintenance_request=self.maintenance_request,
            assigned_to=self.user,
            title="Test Work Order",
            description="Test work order",
            status="pending"
        )
        
        self.service_assignment = ServiceAssignment.objects.create(
            work_order=self.work_order,
            vendor=self.vendor,
            assigned_by=self.user,
            scheduled_date=date.today() + timedelta(days=1),
            estimated_cost=Decimal('150.00'),
            actual_cost=Decimal('160.00'),
            status="completed"
        )

    def test_service_assignment_string_representation(self):
        """Test service assignment string representation."""
        expected = f"{self.service_assignment.assignment_id} - Test Vendor for Test Work Order"
        self.assertEqual(str(self.service_assignment), expected)

    def test_service_assignment_id_auto_generation(self):
        """Test that assignment_id is auto-generated."""
        self.assertIsNotNone(self.service_assignment.assignment_id)
        self.assertTrue(self.service_assignment.assignment_id.startswith('SA'))

    def test_get_cost_variance(self):
        """Test service assignment cost variance calculation."""
        variance = self.service_assignment.get_cost_variance()
        self.assertEqual(variance, Decimal('10.00'))  # 160 - 150

    def test_get_cost_variance_no_costs(self):
        """Test cost variance calculation with missing costs."""
        self.service_assignment.estimated_cost = None
        variance = self.service_assignment.get_cost_variance()
        self.assertEqual(variance, Decimal('0.00'))

    def test_automatic_assignment_timestamps(self):
        """Test automatic timestamp updates on status changes."""
        # Create new assignment to test timestamp updates
        new_assignment = ServiceAssignment.objects.create(
            work_order=self.work_order,
            vendor=self.vendor,
            assigned_by=self.user,
            scheduled_date=date.today() + timedelta(days=2),
            status="assigned"
        )
        
        # Test accepted status
        new_assignment.status = 'accepted'
        new_assignment.save()
        
        self.assertIsNotNone(new_assignment.accepted_at)
        
        # Test in_progress status
        new_assignment.status = 'in_progress'
        new_assignment.save()
        
        self.assertIsNotNone(new_assignment.started_at)
        
        # Test completed status
        new_assignment.status = 'completed'
        new_assignment.save()
        
        self.assertIsNotNone(new_assignment.completed_at)