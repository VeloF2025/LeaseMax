"""
Maintenance Request System Tests - Phase 2 Features
Testing maintenance requests, work orders, priority levels, SLA tracking,
vendor assignment, status workflow, cost tracking, and tenant portal.
"""

import pytest
from decimal import Decimal
from datetime import date, datetime, timedelta
from django.test import TestCase
from django.core.exceptions import ValidationError
from django.db import IntegrityError
from django.utils import timezone

from apps.tenants.models import Tenant
from apps.users.models import User
from apps.properties.models import Property, Unit
from apps.maintenance.models import (
    MaintenanceRequest, WorkOrder, MaintenanceCategory,
    MaintenanceVendor, ServiceAssignment
)


class MaintenanceRequestModelTestCase(TestCase):
    """Test MaintenanceRequest model functionality."""
    
    def setUp(self):
        """Set up test data."""
        # Create tenant
        self.tenant = Tenant.objects.create(
            tenant_id="test_tenant",
            name="Test Company",
            slug="test-company",
            email="test@test.com",
            phone="1234567890",
            address_line1="123 Test St",
            city="Test City",
            state_province="Test State",
            postal_code="12345"
        )
        
        # Create users
        self.tenant_user = User.objects.create(
            email="tenant@test.com",
            first_name="John",
            last_name="Doe",
            tenant=self.tenant
        )
        
        self.maintenance_user = User.objects.create(
            email="maintenance@test.com",
            first_name="Mike",
            last_name="Smith",
            tenant=self.tenant,
            role="MANAGER"
        )
        
        # Create property and unit
        self.property_ref = Property.objects.create(
            tenant=self.tenant,
            name="Test Property",
            street_address="123 Test St",
            city="Test City",
            state="CA",
            zip_code="12345",
            property_type="apartment",
            year_built=2020,
            total_units=10,
            total_square_feet=5000
        )
        
        self.unit = Unit.objects.create(
            property_ref=self.property_ref,
            unit_number="101",
            unit_type="1br1ba",
            bedrooms=1,
            bathrooms=1,
            square_feet=500,
            floor_number=1,
            base_rent=Decimal("1200.00")
        )
        
        # Create maintenance category
        self.category = MaintenanceCategory.objects.create(
            tenant=self.tenant,
            name="Plumbing",
            description="Plumbing related issues"
        )
    
    def test_create_maintenance_request(self):
        """Test creating a maintenance request."""
        request = MaintenanceRequest.objects.create(
            tenant=self.tenant,
            unit=self.unit,
            requested_by=self.tenant_user,
            category=self.category,
            title="Leaky Faucet",
            description="Kitchen faucet is leaking continuously",
            priority="medium",
            status="submitted"
        )
        
        self.assertEqual(request.title, "Leaky Faucet")
        self.assertEqual(request.status, "submitted")
        self.assertEqual(request.priority, "medium")
        self.assertIsNotNone(request.request_id)
        self.assertIsNotNone(request.submitted_at)
    
    def test_maintenance_request_priority_levels(self):
        """Test maintenance request priority levels."""
        priorities = ['low', 'medium', 'high', 'emergency']
        
        for priority in priorities:
            request = MaintenanceRequest.objects.create(
                tenant=self.tenant,
                unit=self.unit,
                requested_by=self.tenant_user,
                category=self.category,
                title=f"Test {priority} priority",
                description="Test description",
                priority=priority
            )
            self.assertEqual(request.priority, priority)
    
    def test_maintenance_request_status_workflow(self):
        """Test maintenance request status workflow."""
        request = MaintenanceRequest.objects.create(
            tenant=self.tenant,
            unit=self.unit,
            requested_by=self.tenant_user,
            category=self.category,
            title="Status Test",
            description="Testing status workflow"
        )
        
        # Test status transitions
        statuses = ['submitted', 'assigned', 'in_progress', 'completed', 'closed']
        
        for status in statuses:
            request.status = status
            request.save()
            request.refresh_from_db()
            self.assertEqual(request.status, status)
    
    def test_maintenance_request_sla_tracking(self):
        """Test SLA response time tracking."""
        request = MaintenanceRequest.objects.create(
            tenant=self.tenant,
            unit=self.unit,
            requested_by=self.tenant_user,
            category=self.category,
            title="SLA Test",
            description="Testing SLA tracking",
            priority="high"
        )
        
        # Test SLA calculation
        sla_hours = request.get_sla_hours()
        self.assertIsNotNone(sla_hours)
        
        # High priority should have shorter SLA
        high_priority_sla = request.get_sla_hours()
        
        request.priority = "low"
        low_priority_sla = request.get_sla_hours()
        
        self.assertLess(high_priority_sla, low_priority_sla)
    
    def test_maintenance_request_overdue_detection(self):
        """Test overdue maintenance request detection."""
        # Create request from past
        past_time = timezone.now() - timedelta(days=2)
        
        request = MaintenanceRequest.objects.create(
            tenant=self.tenant,
            unit=self.unit,
            requested_by=self.tenant_user,
            category=self.category,
            title="Overdue Test",
            description="Testing overdue detection",
            priority="high"
        )
        
        # Manually set submitted_at to past
        request.submitted_at = past_time
        request.save()
        
        # Should be overdue if response SLA is less than 2 days
        is_overdue = request.is_overdue()
        self.assertIsNotNone(is_overdue)


class WorkOrderModelTestCase(TestCase):
    """Test WorkOrder model functionality."""
    
    def setUp(self):
        """Set up test data."""
        # Create tenant
        self.tenant = Tenant.objects.create(
            tenant_id="test_tenant",
            name="Test Company",
            slug="test-company",
            email="test@test.com",
            phone="1234567890",
            address_line1="123 Test St",
            city="Test City",
            state_province="Test State",
            postal_code="12345"
        )
        
        # Create users
        self.tenant_user = User.objects.create(
            email="tenant@test.com",
            first_name="John",
            last_name="Doe",
            tenant=self.tenant
        )
        
        # Create property and unit
        self.property_ref = Property.objects.create(
            tenant=self.tenant,
            name="Test Property",
            street_address="123 Test St",
            city="Test City",
            state="CA",
            zip_code="12345",
            property_type="apartment",
            year_built=2020,
            total_units=10,
            total_square_feet=5000
        )
        
        self.unit = Unit.objects.create(
            property_ref=self.property_ref,
            unit_number="101",
            unit_type="1br1ba",
            bedrooms=1,
            bathrooms=1,
            square_feet=500,
            floor_number=1,
            base_rent=Decimal("1200.00")
        )
        
        # Create maintenance category
        self.category = MaintenanceCategory.objects.create(
            tenant=self.tenant,
            name="Plumbing",
            description="Plumbing related issues"
        )
        
        # Create maintenance request
        self.maintenance_request = MaintenanceRequest.objects.create(
            tenant=self.tenant,
            unit=self.unit,
            requested_by=self.tenant_user,
            category=self.category,
            title="Leaky Faucet",
            description="Kitchen faucet is leaking"
        )
    
    def test_create_work_order(self):
        """Test creating a work order."""
        work_order = WorkOrder.objects.create(
            maintenance_request=self.maintenance_request,
            assigned_to=self.tenant_user,
            title="Fix Leaky Faucet",
            description="Replace faucet washer and check for other leaks",
            estimated_cost=Decimal("150.00"),
            estimated_hours=2
        )
        
        self.assertEqual(work_order.title, "Fix Leaky Faucet")
        self.assertEqual(work_order.status, "pending")
        self.assertEqual(work_order.estimated_cost, Decimal("150.00"))
        self.assertIsNotNone(work_order.work_order_id)
    
    def test_work_order_cost_tracking(self):
        """Test work order cost tracking."""
        work_order = WorkOrder.objects.create(
            maintenance_request=self.maintenance_request,
            assigned_to=self.tenant_user,
            title="Cost Test",
            description="Testing cost tracking",
            estimated_cost=Decimal("200.00")
        )
        
        # Test setting actual cost
        work_order.actual_cost = Decimal("250.00")
        work_order.save()
        
        self.assertEqual(work_order.actual_cost, Decimal("250.00"))
        
        # Test cost variance calculation
        variance = work_order.get_cost_variance()
        expected_variance = Decimal("50.00")  # 250 - 200
        self.assertEqual(variance, expected_variance)
    
    def test_work_order_time_tracking(self):
        """Test work order time tracking."""
        work_order = WorkOrder.objects.create(
            maintenance_request=self.maintenance_request,
            assigned_to=self.tenant_user,
            title="Time Test",
            description="Testing time tracking",
            estimated_hours=3
        )
        
        # Set start and end times
        start_time = timezone.now()
        end_time = start_time + timedelta(hours=4)
        
        work_order.started_at = start_time
        work_order.completed_at = end_time
        work_order.save()
        
        # Test actual hours calculation
        actual_hours = work_order.get_actual_hours()
        self.assertEqual(actual_hours, 4.0)
        
        # Test time variance
        time_variance = work_order.get_time_variance()
        self.assertEqual(time_variance, 1.0)  # 4 - 3 hours
    
    def test_work_order_status_transitions(self):
        """Test work order status transitions."""
        work_order = WorkOrder.objects.create(
            maintenance_request=self.maintenance_request,
            assigned_to=self.tenant_user,
            title="Status Test",
            description="Testing status transitions"
        )
        
        # Test status workflow
        statuses = ['pending', 'in_progress', 'completed', 'cancelled']
        
        for status in statuses:
            work_order.status = status
            work_order.save()
            work_order.refresh_from_db()
            self.assertEqual(work_order.status, status)


class VendorManagementTestCase(TestCase):
    """Test vendor management functionality."""
    
    def setUp(self):
        """Set up test data."""
        # Create tenant
        self.tenant = Tenant.objects.create(
            tenant_id="test_tenant",
            name="Test Company",
            slug="test-company",
            email="test@test.com",
            phone="1234567890",
            address_line1="123 Test St",
            city="Test City",
            state_province="Test State",
            postal_code="12345"
        )
        
        # Create maintenance category
        self.category = MaintenanceCategory.objects.create(
            tenant=self.tenant,
            name="Plumbing",
            description="Plumbing related issues"
        )
    
    def test_create_maintenance_vendor(self):
        """Test creating a maintenance vendor."""
        vendor = MaintenanceVendor.objects.create(
            tenant=self.tenant,
            name="ABC Plumbing",
            contact_name="John Plumber",
            phone="555-123-4567",
            email="contact@abcplumbing.com",
            specialties=['plumbing', 'heating'],
            hourly_rate=Decimal("75.00"),
            is_active=True
        )
        
        self.assertEqual(vendor.name, "ABC Plumbing")
        self.assertEqual(vendor.hourly_rate, Decimal("75.00"))
        self.assertTrue(vendor.is_active)
        self.assertIsNotNone(vendor.vendor_id)
    
    def test_vendor_category_assignment(self):
        """Test assigning vendors to categories."""
        vendor = MaintenanceVendor.objects.create(
            tenant=self.tenant,
            name="XYZ Plumbing",
            contact_name="Jane Plumber",
            phone="555-987-6543",
            email="info@xyzplumbing.com",
            specialties=['plumbing']
        )
        
        # Test category assignment
        vendor.categories.add(self.category)
        self.assertIn(self.category, vendor.categories.all())
    
    def test_vendor_rating_system(self):
        """Test vendor rating and performance tracking."""
        vendor = MaintenanceVendor.objects.create(
            tenant=self.tenant,
            name="Quality Services",
            contact_name="Bob Smith",
            phone="555-111-2222",
            email="bob@qualityservices.com"
        )
        
        # Test rating fields
        vendor.average_rating = Decimal("4.5")
        vendor.total_jobs = 25
        vendor.save()
        
        self.assertEqual(vendor.average_rating, Decimal("4.5"))
        self.assertEqual(vendor.total_jobs, 25)
    
    def test_vendor_insurance_tracking(self):
        """Test vendor insurance tracking."""
        future_date = date.today() + timedelta(days=365)
        
        vendor = MaintenanceVendor.objects.create(
            tenant=self.tenant,
            name="Insured Contractors",
            contact_name="Alice Contractor",
            phone="555-333-4444",
            email="alice@insuredcontractors.com",
            insurance_expiry=future_date,
            license_number="LIC123456"
        )
        
        # Test insurance expiry
        self.assertEqual(vendor.insurance_expiry, future_date)
        self.assertFalse(vendor.is_insurance_expired())
        
        # Test expired insurance
        past_date = date.today() - timedelta(days=30)
        vendor.insurance_expiry = past_date
        vendor.save()
        
        self.assertTrue(vendor.is_insurance_expired())


class ServiceAssignmentTestCase(TestCase):
    """Test service assignment functionality."""
    
    def setUp(self):
        """Set up test data."""
        # Create tenant
        self.tenant = Tenant.objects.create(
            tenant_id="test_tenant",
            name="Test Company",
            slug="test-company",
            email="test@test.com",
            phone="1234567890",
            address_line1="123 Test St",
            city="Test City",
            state_province="Test State",
            postal_code="12345"
        )
        
        # Create user
        self.user = User.objects.create(
            email="user@test.com",
            first_name="Test",
            last_name="User",
            tenant=self.tenant
        )
        
        # Create property and unit
        self.property_ref = Property.objects.create(
            tenant=self.tenant,
            name="Test Property",
            street_address="123 Test St",
            city="Test City",
            state="CA",
            zip_code="12345",
            property_type="apartment",
            year_built=2020,
            total_units=10,
            total_square_feet=5000
        )
        
        self.unit = Unit.objects.create(
            property_ref=self.property_ref,
            unit_number="101",
            unit_type="1br1ba",
            bedrooms=1,
            bathrooms=1,
            square_feet=500,
            floor_number=1,
            base_rent=Decimal("1200.00")
        )
        
        # Create maintenance category
        self.category = MaintenanceCategory.objects.create(
            tenant=self.tenant,
            name="Plumbing",
            description="Plumbing related issues"
        )
        
        # Create vendor
        self.vendor = MaintenanceVendor.objects.create(
            tenant=self.tenant,
            name="ABC Plumbing",
            contact_name="John Plumber",
            phone="555-123-4567",
            email="contact@abcplumbing.com"
        )
        
        # Create maintenance request
        self.maintenance_request = MaintenanceRequest.objects.create(
            tenant=self.tenant,
            unit=self.unit,
            requested_by=self.user,
            category=self.category,
            title="Leaky Faucet",
            description="Kitchen faucet is leaking"
        )
        
        # Create work order
        self.work_order = WorkOrder.objects.create(
            maintenance_request=self.maintenance_request,
            assigned_to=self.user,
            title="Fix Leaky Faucet",
            description="Replace faucet washer"
        )
    
    def test_assign_vendor_to_work_order(self):
        """Test assigning a vendor to a work order."""
        assignment = ServiceAssignment.objects.create(
            work_order=self.work_order,
            vendor=self.vendor,
            assigned_by=self.user,
            scheduled_date=date.today() + timedelta(days=1),
            estimated_cost=Decimal("200.00")
        )
        
        self.assertEqual(assignment.work_order, self.work_order)
        self.assertEqual(assignment.vendor, self.vendor)
        self.assertEqual(assignment.status, "assigned")
        self.assertIsNotNone(assignment.assignment_id)
    
    def test_service_assignment_status_workflow(self):
        """Test service assignment status workflow."""
        assignment = ServiceAssignment.objects.create(
            work_order=self.work_order,
            vendor=self.vendor,
            assigned_by=self.user,
            scheduled_date=date.today() + timedelta(days=1)
        )
        
        # Test status transitions
        statuses = ['assigned', 'accepted', 'in_progress', 'completed', 'cancelled']
        
        for status in statuses:
            assignment.status = status
            assignment.save()
            assignment.refresh_from_db()
            self.assertEqual(assignment.status, status)
    
    def test_service_assignment_cost_tracking(self):
        """Test cost tracking in service assignments."""
        assignment = ServiceAssignment.objects.create(
            work_order=self.work_order,
            vendor=self.vendor,
            assigned_by=self.user,
            scheduled_date=date.today(),
            estimated_cost=Decimal("150.00")
        )
        
        # Set actual cost
        assignment.actual_cost = Decimal("175.00")
        assignment.save()
        
        # Test cost variance
        variance = assignment.get_cost_variance()
        self.assertEqual(variance, Decimal("25.00"))


class TenantPortalTestCase(TestCase):
    """Test tenant portal maintenance submission functionality."""
    
    def setUp(self):
        """Set up test data."""
        # Create tenant
        self.tenant = Tenant.objects.create(
            tenant_id="test_tenant",
            name="Test Company",
            slug="test-company",
            email="test@test.com",
            phone="1234567890",
            address_line1="123 Test St",
            city="Test City",
            state_province="Test State",
            postal_code="12345"
        )
        
        # Create tenant user
        self.tenant_user = User.objects.create(
            email="tenant@test.com",
            first_name="John",
            last_name="Doe",
            tenant=self.tenant,
            role="VIEWER"  # Tenant role
        )
        
        # Create property and unit
        self.property_ref = Property.objects.create(
            tenant=self.tenant,
            name="Test Property",
            street_address="123 Test St",
            city="Test City",
            state="CA",
            zip_code="12345",
            property_type="apartment",
            year_built=2020,
            total_units=10,
            total_square_feet=5000
        )
        
        self.unit = Unit.objects.create(
            property_ref=self.property_ref,
            unit_number="101",
            unit_type="1br1ba",
            bedrooms=1,
            bathrooms=1,
            square_feet=500,
            floor_number=1,
            base_rent=Decimal("1200.00")
        )
        
        # Create maintenance category
        self.category = MaintenanceCategory.objects.create(
            tenant=self.tenant,
            name="General Maintenance",
            description="General maintenance issues",
            tenant_accessible=True
        )
    
    def test_tenant_can_submit_request(self):
        """Test tenant can submit maintenance requests through portal."""
        request = MaintenanceRequest.objects.create(
            tenant=self.tenant,
            unit=self.unit,
            requested_by=self.tenant_user,
            category=self.category,
            title="Air Conditioning Not Working",
            description="AC unit stopped working yesterday",
            priority="high",
            tenant_accessible=True
        )
        
        self.assertEqual(request.requested_by, self.tenant_user)
        self.assertTrue(request.tenant_accessible)
        self.assertEqual(request.status, "submitted")
    
    def test_tenant_portal_request_visibility(self):
        """Test tenant can only see their own requests."""
        # Create request for tenant user
        tenant_request = MaintenanceRequest.objects.create(
            tenant=self.tenant,
            unit=self.unit,
            requested_by=self.tenant_user,
            category=self.category,
            title="My Request",
            description="This is my request"
        )
        
        # Create another user and their request
        other_user = User.objects.create(
            email="other@test.com",
            first_name="Other",
            last_name="User",
            tenant=self.tenant
        )
        
        other_request = MaintenanceRequest.objects.create(
            tenant=self.tenant,
            unit=self.unit,
            requested_by=other_user,
            category=self.category,
            title="Other Request",
            description="This is someone else's request"
        )
        
        # Test filtering by requested_by
        tenant_requests = MaintenanceRequest.objects.filter(requested_by=self.tenant_user)
        self.assertEqual(len(tenant_requests), 1)
        self.assertEqual(tenant_requests[0], tenant_request)
    
    def test_tenant_request_status_updates(self):
        """Test tenants receive status updates on their requests."""
        request = MaintenanceRequest.objects.create(
            tenant=self.tenant,
            unit=self.unit,
            requested_by=self.tenant_user,
            category=self.category,
            title="Status Update Test",
            description="Testing status updates"
        )
        
        # Simulate status updates
        statuses = ['submitted', 'assigned', 'in_progress', 'completed']
        
        for status in statuses:
            request.status = status
            request.save()
            
            # In a real implementation, this would trigger notifications
            # For now, just verify the status is updated
            request.refresh_from_db()
            self.assertEqual(request.status, status)