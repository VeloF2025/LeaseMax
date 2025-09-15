"""
Comprehensive Maintenance Request API Tests for LeaseMax Phase 2
Tests maintenance request CRUD operations, priority management, SLA tracking, and tenant isolation.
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


class MaintenanceRequestAPITestCase(APITestCase):
    """Test case for Maintenance Request API endpoints with comprehensive coverage."""

    def setUp(self):
        """Set up test data for maintenance request API tests."""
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

        # Create users with different roles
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
        
        self.unit2 = Unit.objects.create(
            property_ref=self.property1,
            unit_number="102",
            unit_type="2br2ba",
            status="occupied",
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
            low_priority_sla=72,
            medium_priority_sla=24,
            high_priority_sla=4,
            emergency_sla=1,
            tenant_accessible=True
        )
        
        self.category2 = MaintenanceCategory.objects.create(
            tenant=self.tenant1,
            name="HVAC",
            description="Heating, ventilation, and air conditioning",
            low_priority_sla=48,
            medium_priority_sla=12,
            high_priority_sla=2,
            emergency_sla=1,
            tenant_accessible=True
        )
        
        self.category3 = MaintenanceCategory.objects.create(
            tenant=self.tenant1,
            name="Electrical",
            description="Electrical systems and fixtures",
            low_priority_sla=24,
            medium_priority_sla=8,
            high_priority_sla=2,
            emergency_sla=1,
            tenant_accessible=False  # Manager only
        )
        
        self.other_tenant_category = MaintenanceCategory.objects.create(
            tenant=self.tenant2,
            name="Private Category",
            description="Other tenant category",
            tenant_accessible=True
        )

        # Create maintenance requests
        self.request1 = MaintenanceRequest.objects.create(
            tenant=self.tenant1,
            unit=self.unit1,
            category=self.category1,
            requested_by=self.tenant_user,
            assigned_to=self.agent_user,
            title="Leaky Faucet",
            description="Kitchen faucet is leaking and needs repair",
            priority="medium",
            status="submitted",
            contact_phone="555-0001",
            contact_email="john.doe@example.com"
        )
        
        self.request2 = MaintenanceRequest.objects.create(
            tenant=self.tenant1,
            unit=self.unit2,
            category=self.category2,
            requested_by=self.tenant_user,
            assigned_to=self.manager_user,
            title="AC Not Working",
            description="Air conditioning unit not cooling properly",
            priority="high",
            status="assigned",
            contact_phone="555-0002",
            assigned_at=timezone.now() - timedelta(hours=1)
        )
        
        self.request3 = MaintenanceRequest.objects.create(
            tenant=self.tenant1,
            unit=self.unit1,
            category=self.category1,
            requested_by=self.manager_user,
            title="Emergency Pipe Burst",
            description="Water pipe burst in unit, flooding",
            priority="emergency",
            status="in_progress",
            contact_phone="555-0003",
            assigned_at=timezone.now() - timedelta(hours=2),
            started_at=timezone.now() - timedelta(hours=1)
        )
        
        self.request4 = MaintenanceRequest.objects.create(
            tenant=self.tenant1,
            unit=self.unit2,
            category=self.category2,
            requested_by=self.agent_user,
            title="Completed Repair",
            description="Fixed broken window",
            priority="low",
            status="completed",
            assigned_at=timezone.now() - timedelta(days=2),
            started_at=timezone.now() - timedelta(days=1),
            completed_at=timezone.now() - timedelta(hours=6)
        )
        
        # Create overdue request (submitted more than SLA time ago)
        self.overdue_request = MaintenanceRequest.objects.create(
            tenant=self.tenant1,
            unit=self.unit1,
            category=self.category1,  # Medium priority SLA = 24 hours
            requested_by=self.tenant_user,
            title="Overdue Request",
            description="This request is overdue",
            priority="medium",
            status="submitted",
            submitted_at=timezone.now() - timedelta(hours=30)  # 30 hours ago, SLA is 24
        )
        
        self.other_tenant_request = MaintenanceRequest.objects.create(
            tenant=self.tenant2,
            unit=self.other_tenant_unit,
            category=self.other_tenant_category,
            requested_by=self.other_tenant_user,
            title="Private Request",
            description="Other tenant's maintenance request",
            priority="low",
            status="submitted"
        )

        # Set up API client
        self.client = APIClient()

    def authenticate_user(self, user):
        """Helper method to authenticate a user."""
        self.client.force_authenticate(user=user)

    def test_list_maintenance_requests_success(self):
        """Test successful maintenance request listing with tenant isolation."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('maintenancerequest-list')
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data['results']), 5)  # Only tenant1 requests
        
        request_ids = [req['request_id'] for req in response.data['results']]
        self.assertIn(self.request1.request_id, request_ids)
        self.assertIn(self.request2.request_id, request_ids)
        self.assertIn(self.request3.request_id, request_ids)
        self.assertIn(self.request4.request_id, request_ids)
        self.assertIn(self.overdue_request.request_id, request_ids)
        self.assertNotIn(self.other_tenant_request.request_id, request_ids)

    def test_list_maintenance_requests_tenant_user_filtering(self):
        """Test that regular tenant users only see their own requests."""
        self.authenticate_user(self.tenant_user)
        
        url = reverse('maintenancerequest-list')
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Should only see requests they created
        for request in response.data['results']:
            self.assertEqual(request['requested_by'], str(self.tenant_user.pk))

    def test_list_maintenance_requests_unauthorized(self):
        """Test maintenance request listing requires authentication."""
        url = reverse('maintenancerequest-list')
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_create_maintenance_request_success(self):
        """Test successful maintenance request creation."""
        self.authenticate_user(self.tenant_user)
        
        request_data = {
            'unit': str(self.unit1.pk),
            'category': str(self.category1.pk),
            'title': 'New Maintenance Issue',
            'description': 'Detailed description of the maintenance issue',
            'priority': 'medium',
            'contact_phone': '555-1234',
            'contact_email': 'test@example.com',
            'requested_completion_date': str(date.today() + timedelta(days=7))
        }
        
        url = reverse('maintenancerequest-list')
        response = self.client.post(url, request_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['title'], 'New Maintenance Issue')
        self.assertEqual(response.data['tenant'], str(self.tenant1.id))
        self.assertEqual(response.data['requested_by'], str(self.tenant_user.pk))
        
        # Verify request was created
        request_exists = MaintenanceRequest.objects.filter(
            title='New Maintenance Issue',
            tenant=self.tenant1
        ).exists()
        self.assertTrue(request_exists)

    def test_create_maintenance_request_invalid_data(self):
        """Test maintenance request creation with invalid data."""
        self.authenticate_user(self.tenant_user)
        
        request_data = {
            'unit': str(self.unit1.pk),
            'category': str(self.category1.pk),
            'title': '',  # Invalid: empty title
            'description': '',  # Invalid: empty description
            'priority': 'invalid_priority',  # Invalid: not in choices
            'contact_phone': 'invalid_phone'  # Invalid: bad format
        }
        
        url = reverse('maintenancerequest-list')
        response = self.client.post(url, request_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_retrieve_maintenance_request_success(self):
        """Test successful maintenance request retrieval."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('maintenancerequest-detail', kwargs={'pk': self.request1.pk})
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['request_id'], self.request1.request_id)
        self.assertEqual(response.data['title'], 'Leaky Faucet')

    def test_retrieve_maintenance_request_other_tenant(self):
        """Test maintenance request retrieval from another tenant (should be blocked)."""
        self.authenticate_user(self.other_tenant_user)
        
        url = reverse('maintenancerequest-detail', kwargs={'pk': self.request1.pk})
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_update_maintenance_request_success(self):
        """Test successful maintenance request update."""
        self.authenticate_user(self.manager_user)
        
        update_data = {
            'priority': 'high',
            'notes': 'Updated priority due to tenant complaints',
            'assigned_to': str(self.agent_user.pk)
        }
        
        url = reverse('maintenancerequest-detail', kwargs={'pk': self.request1.pk})
        response = self.client.patch(url, update_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['priority'], 'high')
        self.assertEqual(response.data['assigned_to'], str(self.agent_user.pk))

    def test_delete_maintenance_request_success(self):
        """Test successful maintenance request deletion."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('maintenancerequest-detail', kwargs={'pk': self.request4.pk})
        response = self.client.delete(url)
        
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        
        # Verify request was deleted
        request_exists = MaintenanceRequest.objects.filter(pk=self.request4.pk).exists()
        self.assertFalse(request_exists)

    def test_assign_priority_success(self):
        """Test successful priority assignment."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('maintenancerequest-assign-priority', kwargs={'pk': self.request1.pk})
        response = self.client.patch(url, {'priority': 'emergency'}, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['priority'], 'emergency')
        
        # Verify priority was updated and notes added
        self.request1.refresh_from_db()
        self.assertEqual(self.request1.priority, 'emergency')
        self.assertIn('Priority changed from medium to emergency', self.request1.notes)

    def test_assign_priority_invalid_priority(self):
        """Test priority assignment with invalid priority."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('maintenancerequest-assign-priority', kwargs={'pk': self.request1.pk})
        response = self.client.patch(url, {'priority': 'invalid_priority'}, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('Invalid priority level', response.data['error'])

    def test_assign_priority_insufficient_permissions(self):
        """Test priority assignment with insufficient permissions (agent role)."""
        self.authenticate_user(self.agent_user)
        
        url = reverse('maintenancerequest-assign-priority', kwargs={'pk': self.request1.pk})
        response = self.client.patch(url, {'priority': 'high'}, format='json')
        
        # Should be forbidden for non-manager roles
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_create_work_order_success(self):
        """Test successful work order creation from maintenance request."""
        self.authenticate_user(self.manager_user)
        
        work_order_data = {
            'title': 'Fix Leaky Faucet - Work Order',
            'description': 'Replace faucet cartridge and check for other leaks',
            'assigned_to': str(self.agent_user.pk),
            'due_date': str(date.today() + timedelta(days=3)),
            'estimated_cost': '150.00',
            'estimated_hours': '2.5',
            'notes': 'Customer will be home after 2 PM'
        }
        
        url = reverse('maintenancerequest-create-work-order', kwargs={'pk': self.request1.pk})
        response = self.client.post(url, work_order_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['title'], 'Fix Leaky Faucet - Work Order')
        
        # Verify work order was created and request status updated
        work_order_exists = WorkOrder.objects.filter(
            maintenance_request=self.request1
        ).exists()
        self.assertTrue(work_order_exists)
        
        self.request1.refresh_from_db()
        self.assertEqual(self.request1.status, 'assigned')

    def test_create_work_order_invalid_status(self):
        """Test work order creation with invalid request status."""
        self.authenticate_user(self.manager_user)
        
        # Try to create work order for completed request
        url = reverse('maintenancerequest-create-work-order', kwargs={'pk': self.request4.pk})
        response = self.client.post(url, {'title': 'Test Work Order'}, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('can only be created for submitted or assigned requests', 
                     response.data['error'])

    def test_create_work_order_already_exists(self):
        """Test work order creation when work order already exists."""
        # Create a work order first
        WorkOrder.objects.create(
            maintenance_request=self.request1,
            assigned_to=self.agent_user,
            title="Existing Work Order",
            description="Already exists"
        )
        
        self.authenticate_user(self.manager_user)
        
        url = reverse('maintenancerequest-create-work-order', kwargs={'pk': self.request1.pk})
        response = self.client.post(url, {'title': 'New Work Order'}, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('Work order already exists', response.data['error'])

    def test_tenant_requests_filtering(self):
        """Test maintenance requests filtering for tenant."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('maintenancerequest-tenant-requests')
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data['results']), 5)  # All tenant1 requests

    def test_tenant_requests_filtering_by_status(self):
        """Test maintenance requests filtering by status."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('maintenancerequest-tenant-requests')
        response = self.client.get(url, {'status': 'submitted'})
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Should only return submitted requests
        for request in response.data['results']:
            self.assertEqual(request['status'], 'submitted')

    def test_tenant_requests_filtering_by_priority(self):
        """Test maintenance requests filtering by priority."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('maintenancerequest-tenant-requests')
        response = self.client.get(url, {'priority': 'emergency'})
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Should only return emergency requests
        for request in response.data['results']:
            self.assertEqual(request['priority'], 'emergency')

    def test_tenant_requests_filtering_by_date_range(self):
        """Test maintenance requests filtering by date range."""
        self.authenticate_user(self.manager_user)
        
        today = date.today()
        yesterday = today - timedelta(days=1)
        
        url = reverse('maintenancerequest-tenant-requests')
        response = self.client.get(url, {
            'date_from': str(yesterday),
            'date_to': str(today)
        })
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Should return requests within date range
        for request in response.data['results']:
            request_date = datetime.fromisoformat(
                request['submitted_at'].replace('Z', '+00:00')
            ).date()
            self.assertGreaterEqual(request_date, yesterday)
            self.assertLessEqual(request_date, today)

    def test_overdue_requests(self):
        """Test getting overdue maintenance requests."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('maintenancerequest-overdue-requests')
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Should include the overdue request
        request_ids = [req['request_id'] for req in response.data['results']]
        self.assertIn(self.overdue_request.request_id, request_ids)
        
        # Check that SLA violation data is included
        overdue_data = next(
            req for req in response.data['results'] 
            if req['request_id'] == self.overdue_request.request_id
        )
        self.assertIn('hours_overdue', overdue_data)
        self.assertGreater(overdue_data['hours_overdue'], 0)

    def test_maintenance_statistics(self):
        """Test maintenance statistics endpoint."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('maintenancerequest-statistics')
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Verify statistics structure
        self.assertIn('summary', response.data)
        self.assertIn('status_distribution', response.data)
        self.assertIn('priority_distribution', response.data)
        self.assertIn('category_breakdown', response.data)
        self.assertIn('daily_trends', response.data)
        
        # Verify basic counts
        self.assertEqual(response.data['summary']['total_requests'], 5)
        self.assertEqual(response.data['status_distribution']['submitted'], 2)
        self.assertEqual(response.data['status_distribution']['assigned'], 1)
        self.assertEqual(response.data['status_distribution']['in_progress'], 1)
        self.assertEqual(response.data['status_distribution']['completed'], 1)

    def test_maintenance_filtering_by_category(self):
        """Test maintenance request filtering by category."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('maintenancerequest-list')
        response = self.client.get(url, {'category': str(self.category1.pk)})
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # All requests should belong to category1
        for request in response.data['results']:
            self.assertEqual(request['category'], str(self.category1.pk))

    def test_maintenance_search_functionality(self):
        """Test maintenance request search functionality."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('maintenancerequest-list')
        response = self.client.get(url, {'search': 'Leaky'})
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Should find requests with "Leaky" in title
        self.assertGreater(len(response.data['results']), 0)
        
        # Verify search results contain the search term
        found_leaky = False
        for request in response.data['results']:
            if 'Leaky' in request['title']:
                found_leaky = True
                break
        self.assertTrue(found_leaky)

    def test_maintenance_ordering(self):
        """Test maintenance request ordering."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('maintenancerequest-list')
        response = self.client.get(url, {'ordering': 'submitted_at'})
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Verify requests are ordered by submitted_at
        submitted_dates = [req['submitted_at'] for req in response.data['results']]
        self.assertEqual(submitted_dates, sorted(submitted_dates))

    def test_maintenance_request_sla_calculations(self):
        """Test SLA calculations for maintenance requests."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('maintenancerequest-detail', kwargs={'pk': self.request2.pk})
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Verify SLA information is included (if exposed by serializer)
        # This would depend on your serializer implementation
        request_data = response.data
        self.assertEqual(request_data['priority'], 'high')
        self.assertEqual(request_data['category'], str(self.category2.pk))


class MaintenanceModelTestCase(TestCase):
    """Test case for Maintenance model methods and properties."""
    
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
        
        self.category = MaintenanceCategory.objects.create(
            tenant=self.tenant,
            name="Plumbing",
            description="Plumbing issues",
            medium_priority_sla=24,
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
            status="submitted"
        )

    def test_maintenance_request_string_representation(self):
        """Test maintenance request string representation."""
        expected = f"{self.maintenance_request.request_id} - Test Request (Medium)"
        self.assertEqual(str(self.maintenance_request), expected)

    def test_maintenance_request_id_auto_generation(self):
        """Test that request_id is auto-generated."""
        self.assertIsNotNone(self.maintenance_request.request_id)
        self.assertTrue(self.maintenance_request.request_id.startswith('MNT'))

    def test_get_sla_hours(self):
        """Test SLA hours calculation."""
        sla_hours = self.maintenance_request.get_sla_hours()
        self.assertEqual(sla_hours, 24)  # Medium priority SLA

    def test_get_sla_deadline(self):
        """Test SLA deadline calculation."""
        deadline = self.maintenance_request.get_sla_deadline()
        expected_deadline = self.maintenance_request.submitted_at + timedelta(hours=24)
        
        # Allow small time difference due to test execution time
        time_diff = abs((deadline - expected_deadline).total_seconds())
        self.assertLess(time_diff, 1)  # Less than 1 second difference

    def test_is_overdue_false(self):
        """Test is_overdue method for non-overdue request."""
        # Fresh request should not be overdue
        self.assertFalse(self.maintenance_request.is_overdue())

    def test_is_overdue_true(self):
        """Test is_overdue method for overdue request."""
        # Set submitted time to past SLA deadline
        self.maintenance_request.submitted_at = timezone.now() - timedelta(hours=30)
        self.maintenance_request.save()
        
        self.assertTrue(self.maintenance_request.is_overdue())

    def test_is_overdue_completed_request(self):
        """Test is_overdue method for completed request."""
        # Completed requests should not be overdue
        self.maintenance_request.status = 'completed'
        self.maintenance_request.submitted_at = timezone.now() - timedelta(hours=30)
        
        self.assertFalse(self.maintenance_request.is_overdue())

    def test_get_response_time_no_assignment(self):
        """Test response time calculation with no assignment."""
        response_time = self.maintenance_request.get_response_time()
        self.assertIsNone(response_time)

    def test_get_response_time_with_assignment(self):
        """Test response time calculation with assignment."""
        # Set assigned time
        self.maintenance_request.assigned_at = (
            self.maintenance_request.submitted_at + timedelta(hours=2)
        )
        
        response_time = self.maintenance_request.get_response_time()
        self.assertEqual(response_time, 2.0)  # 2 hours

    def test_get_completion_time_no_completion(self):
        """Test completion time calculation with no completion."""
        completion_time = self.maintenance_request.get_completion_time()
        self.assertIsNone(completion_time)

    def test_get_completion_time_with_completion(self):
        """Test completion time calculation with completion."""
        # Set completion time
        self.maintenance_request.completed_at = (
            self.maintenance_request.submitted_at + timedelta(hours=8)
        )
        
        completion_time = self.maintenance_request.get_completion_time()
        self.assertEqual(completion_time, 8.0)  # 8 hours

    def test_maintenance_category_sla_methods(self):
        """Test maintenance category SLA methods."""
        # Test SLA hours for different priorities
        self.assertEqual(self.category.get_sla_hours('low'), 72)
        self.assertEqual(self.category.get_sla_hours('medium'), 24)
        self.assertEqual(self.category.get_sla_hours('high'), 4)
        self.assertEqual(self.category.get_sla_hours('emergency'), 1)
        
        # Test invalid priority returns medium as default
        self.assertEqual(self.category.get_sla_hours('invalid'), 24)

    def test_automatic_status_timestamps(self):
        """Test automatic timestamp updates on status changes."""
        # Test assigned status
        self.maintenance_request.status = 'assigned'
        self.maintenance_request.save()
        
        self.assertIsNotNone(self.maintenance_request.assigned_at)
        
        # Test in_progress status
        self.maintenance_request.status = 'in_progress'
        self.maintenance_request.save()
        
        self.assertIsNotNone(self.maintenance_request.started_at)
        
        # Test completed status
        self.maintenance_request.status = 'completed'
        self.maintenance_request.save()
        
        self.assertIsNotNone(self.maintenance_request.completed_at)
        
        # Test closed status
        self.maintenance_request.status = 'closed'
        self.maintenance_request.save()
        
        self.assertIsNotNone(self.maintenance_request.closed_at)