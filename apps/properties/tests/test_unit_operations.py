"""
Comprehensive Unit Operations Tests for LeaseMax Phase 2
Tests unit management, bulk operations, availability tracking, and amenity assignments.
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

from apps.properties.models import Property, Unit, PropertyAmenity, UnitAmenityAssignment
from apps.tenants.models import Tenant

User = get_user_model()


class UnitAPITestCase(APITestCase):
    """Test case for Unit API endpoints with comprehensive coverage."""

    def setUp(self):
        """Set up test data for unit API tests."""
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
        
        self.other_tenant_user = User.objects.create_user(
            email="user@test2.com",
            password="testpass123",
            tenant=self.tenant2,
            role="MANAGER",
            first_name="Other",
            last_name="User"
        )

        # Create properties
        self.property1 = Property.objects.create(
            tenant=self.tenant1,
            name="Test Property 1",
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
        
        self.property2 = Property.objects.create(
            tenant=self.tenant1,
            name="Test Property 2",
            property_type="condo",
            status="active",
            street_address="456 Oak Ave",
            city="New York",
            state="NY", 
            zip_code="10002",
            year_built=2015,
            total_units=5,
            total_square_feet=4000
        )
        
        self.other_tenant_property = Property.objects.create(
            tenant=self.tenant2,
            name="Other Property",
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

        # Create units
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
            security_deposit=Decimal('2000.00'),
            has_parking=True,
            parking_spaces=1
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
            security_deposit=Decimal('2800.00'),
            available_date=date.today(),
            has_balcony=True,
            pets_allowed=True,
            pet_deposit=Decimal('500.00')
        )
        
        self.unit3 = Unit.objects.create(
            property_ref=self.property1,
            unit_number="201",
            unit_type="studio",
            status="maintenance",
            bedrooms=0,
            bathrooms=1,
            square_feet=600,
            floor_number=2,
            base_rent=Decimal('1500.00'),
            security_deposit=Decimal('1500.00')
        )
        
        self.unit4 = Unit.objects.create(
            property_ref=self.property2,
            unit_number="A",
            unit_type="3br2ba",
            status="pending_lease",
            bedrooms=3,
            bathrooms=2,
            square_feet=1500,
            floor_number=1,
            base_rent=Decimal('3500.00'),
            security_deposit=Decimal('3500.00'),
            available_date=date.today() + timedelta(days=30)
        )
        
        self.other_tenant_unit = Unit.objects.create(
            property_ref=self.other_tenant_property,
            unit_number="1",
            unit_type="4br3ba",
            status="occupied",
            bedrooms=4,
            bathrooms=3,
            square_feet=2000,
            floor_number=1,
            base_rent=Decimal('2500.00'),
            security_deposit=Decimal('2500.00')
        )

        # Create amenities for testing
        self.amenity1 = PropertyAmenity.objects.create(
            tenant=self.tenant1,
            name="In-unit Washer/Dryer",
            category="appliances",
            description="Full-size washer and dryer in unit",
            cost_impact=Decimal('100.00')
        )
        
        self.amenity2 = PropertyAmenity.objects.create(
            tenant=self.tenant1,
            name="Balcony View",
            category="outdoor",
            description="Private balcony with city view",
            cost_impact=Decimal('200.00')
        )

        # Set up API client
        self.client = APIClient()

    def authenticate_user(self, user):
        """Helper method to authenticate a user."""
        self.client.force_authenticate(user=user)

    def test_list_units_success(self):
        """Test successful unit listing with tenant isolation."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('unit-list')
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data['results']), 4)  # Only tenant1 units
        
        unit_numbers = [unit['unit_number'] for unit in response.data['results']]
        self.assertIn("101", unit_numbers)
        self.assertIn("102", unit_numbers)
        self.assertIn("201", unit_numbers)
        self.assertIn("A", unit_numbers)
        self.assertNotIn("1", unit_numbers)  # Other tenant's unit

    def test_list_units_unauthorized(self):
        """Test unit listing requires authentication."""
        url = reverse('unit-list')
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_create_unit_success(self):
        """Test successful unit creation."""
        self.authenticate_user(self.manager_user)
        
        unit_data = {
            'property_ref': str(self.property1.pk),
            'unit_number': '103',
            'unit_type': '1br1ba',
            'status': 'vacant',
            'bedrooms': 1,
            'bathrooms': 1,
            'square_feet': 850,
            'floor_number': 1,
            'base_rent': '2100.00',
            'security_deposit': '2100.00',
            'has_parking': False,
            'pets_allowed': True,
            'pet_deposit': '300.00'
        }
        
        url = reverse('unit-list')
        response = self.client.post(url, unit_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['unit_number'], '103')
        self.assertEqual(response.data['property_ref'], str(self.property1.pk))
        
        # Verify unit was created
        unit_exists = Unit.objects.filter(
            unit_number='103',
            property_ref=self.property1
        ).exists()
        self.assertTrue(unit_exists)

    def test_create_unit_invalid_data(self):
        """Test unit creation with invalid data."""
        self.authenticate_user(self.manager_user)
        
        unit_data = {
            'property_ref': str(self.property1.pk),
            'unit_number': '',  # Invalid: empty
            'unit_type': 'invalid_type',  # Invalid: not in choices
            'bedrooms': -1,  # Invalid: negative
            'bathrooms': 0,  # Invalid: must be at least 1
            'square_feet': 50,  # Invalid: too small
            'floor_number': 0,  # Invalid: must be positive
            'base_rent': '-100.00'  # Invalid: negative
        }
        
        url = reverse('unit-list')
        response = self.client.post(url, unit_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('unit_number', response.data)
        self.assertIn('unit_type', response.data)

    def test_retrieve_unit_success(self):
        """Test successful unit retrieval."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('unit-detail', kwargs={'pk': self.unit1.pk})
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['unit_number'], '101')
        self.assertEqual(response.data['status'], 'occupied')

    def test_retrieve_unit_other_tenant(self):
        """Test unit retrieval from another tenant (should be blocked)."""
        self.authenticate_user(self.other_tenant_user)
        
        url = reverse('unit-detail', kwargs={'pk': self.unit1.pk})
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_update_unit_success(self):
        """Test successful unit update."""
        self.authenticate_user(self.manager_user)
        
        update_data = {
            'base_rent': '2200.00',
            'status': 'vacant',
            'available_date': str(date.today())
        }
        
        url = reverse('unit-detail', kwargs={'pk': self.unit1.pk})
        response = self.client.patch(url, update_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['base_rent'], '2200.00')
        self.assertEqual(response.data['status'], 'vacant')

    def test_delete_unit_success(self):
        """Test successful unit deletion."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('unit-detail', kwargs={'pk': self.unit3.pk})
        response = self.client.delete(url)
        
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        
        # Verify unit was deleted
        unit_exists = Unit.objects.filter(pk=self.unit3.pk).exists()
        self.assertFalse(unit_exists)

    def test_get_available_units(self):
        """Test getting available units."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('unit-available')
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Should return units with status 'vacant' or 'pending_lease'
        available_statuses = [unit['status'] for unit in response.data['results']]
        expected_statuses = ['vacant', 'pending_lease']
        for status in available_statuses:
            self.assertIn(status, expected_statuses)

    def test_get_available_units_by_property(self):
        """Test getting available units filtered by property."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('unit-available')
        response = self.client.get(url, {'property_id': str(self.property1.pk)})
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # All returned units should belong to property1
        for unit in response.data['results']:
            self.assertEqual(unit['property_ref'], str(self.property1.pk))

    def test_get_available_units_by_date(self):
        """Test getting units available by specific date."""
        self.authenticate_user(self.manager_user)
        
        # Test with today's date
        url = reverse('unit-available')
        response = self.client.get(url, {'available_date': str(date.today())})
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Should include units available today or earlier
        for unit in response.data['results']:
            if unit['available_date']:
                available_date = date.fromisoformat(unit['available_date'])
                self.assertLessEqual(available_date, date.today())

    def test_bulk_update_status(self):
        """Test bulk status update operation."""
        self.authenticate_user(self.manager_user)
        
        bulk_data = {
            'unit_ids': [str(self.unit1.pk), str(self.unit2.pk)],
            'operation': 'update_status',
            'status': 'maintenance'
        }
        
        url = reverse('unit-bulk-update')
        response = self.client.post(url, bulk_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['updated'], 2)
        self.assertEqual(response.data['operation'], 'update_status')
        
        # Verify units were updated
        updated_units = Unit.objects.filter(
            pk__in=[self.unit1.pk, self.unit2.pk],
            status='maintenance'
        )
        self.assertEqual(updated_units.count(), 2)

    def test_bulk_rent_increase_amount(self):
        """Test bulk rent increase by fixed amount."""
        self.authenticate_user(self.manager_user)
        
        original_rent1 = self.unit1.base_rent
        original_rent2 = self.unit2.base_rent
        
        bulk_data = {
            'unit_ids': [str(self.unit1.pk), str(self.unit2.pk)],
            'operation': 'rent_increase_amount',
            'amount': '100.00'
        }
        
        url = reverse('unit-bulk-update')
        response = self.client.post(url, bulk_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['updated'], 2)
        
        # Verify rent increases
        self.unit1.refresh_from_db()
        self.unit2.refresh_from_db()
        
        self.assertEqual(self.unit1.base_rent, original_rent1 + Decimal('100.00'))
        self.assertEqual(self.unit2.base_rent, original_rent2 + Decimal('100.00'))

    def test_bulk_rent_increase_percentage(self):
        """Test bulk rent increase by percentage."""
        self.authenticate_user(self.manager_user)
        
        original_rent1 = self.unit1.base_rent
        original_rent2 = self.unit2.base_rent
        
        bulk_data = {
            'unit_ids': [str(self.unit1.pk), str(self.unit2.pk)],
            'operation': 'rent_increase_percentage',
            'percentage': '5.0'  # 5% increase
        }
        
        url = reverse('unit-bulk-update')
        response = self.client.post(url, bulk_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['updated'], 2)
        
        # Verify percentage increases
        self.unit1.refresh_from_db()
        self.unit2.refresh_from_db()
        
        expected_rent1 = original_rent1 * Decimal('1.05')
        expected_rent2 = original_rent2 * Decimal('1.05')
        
        self.assertEqual(self.unit1.base_rent, expected_rent1)
        self.assertEqual(self.unit2.base_rent, expected_rent2)

    def test_bulk_update_available_date(self):
        """Test bulk update of available dates."""
        self.authenticate_user(self.manager_user)
        
        new_date = date.today() + timedelta(days=15)
        
        bulk_data = {
            'unit_ids': [str(self.unit2.pk), str(self.unit3.pk)],
            'operation': 'update_available_date',
            'available_date': str(new_date)
        }
        
        url = reverse('unit-bulk-update')
        response = self.client.post(url, bulk_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['updated'], 2)
        
        # Verify available dates were updated
        self.unit2.refresh_from_db()
        self.unit3.refresh_from_db()
        
        self.assertEqual(self.unit2.available_date, new_date)
        self.assertEqual(self.unit3.available_date, new_date)

    def test_bulk_assign_amenity(self):
        """Test bulk amenity assignment."""
        self.authenticate_user(self.manager_user)
        
        bulk_data = {
            'unit_ids': [str(self.unit1.pk), str(self.unit2.pk)],
            'operation': 'assign_amenity',
            'amenity_id': str(self.amenity1.pk)
        }
        
        url = reverse('unit-bulk-update')
        response = self.client.post(url, bulk_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['updated'], 2)
        
        # Verify amenity assignments were created
        assignments = UnitAmenityAssignment.objects.filter(
            unit__in=[self.unit1, self.unit2],
            amenity=self.amenity1
        )
        self.assertEqual(assignments.count(), 2)

    def test_bulk_update_tenant_isolation(self):
        """Test that bulk operations respect tenant isolation."""
        self.authenticate_user(self.manager_user)
        
        # Try to bulk update units from different tenants
        bulk_data = {
            'unit_ids': [str(self.unit1.pk), str(self.other_tenant_unit.pk)],
            'operation': 'update_status',
            'status': 'maintenance'
        }
        
        url = reverse('unit-bulk-update')
        response = self.client.post(url, bulk_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('not found or not accessible', response.data['error'])

    def test_unit_status_update_endpoint(self):
        """Test quick unit status update."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('unit-update-status', kwargs={'pk': self.unit1.pk})
        response = self.client.patch(url, {'status': 'maintenance'}, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['status'], 'maintenance')
        
        # Verify in database
        self.unit1.refresh_from_db()
        self.assertEqual(self.unit1.status, 'maintenance')

    def test_unit_status_update_invalid_status(self):
        """Test unit status update with invalid status."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('unit-update-status', kwargs={'pk': self.unit1.pk})
        response = self.client.patch(url, {'status': 'invalid_status'}, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('Invalid status', response.data['error'])

    def test_unit_filtering_by_property(self):
        """Test unit filtering by property."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('unit-list')
        response = self.client.get(url, {'property_ref': str(self.property1.pk)})
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # All units should belong to property1
        for unit in response.data['results']:
            self.assertEqual(unit['property_ref'], str(self.property1.pk))
        
        # Should return 3 units for property1
        self.assertEqual(len(response.data['results']), 3)

    def test_unit_filtering_by_status(self):
        """Test unit filtering by status."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('unit-list')
        response = self.client.get(url, {'status': 'vacant'})
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # All units should have vacant status
        for unit in response.data['results']:
            self.assertEqual(unit['status'], 'vacant')

    def test_unit_filtering_by_unit_type(self):
        """Test unit filtering by unit type."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('unit-list')
        response = self.client.get(url, {'unit_type': '1br1ba'})
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # All units should be 1br1ba type
        for unit in response.data['results']:
            self.assertEqual(unit['unit_type'], '1br1ba')

    def test_unit_ordering(self):
        """Test unit listing with ordering."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('unit-list')
        response = self.client.get(url, {'ordering': 'base_rent'})
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Verify units are ordered by base_rent
        rents = [Decimal(unit['base_rent']) for unit in response.data['results']]
        self.assertEqual(rents, sorted(rents))


class UnitModelTestCase(TestCase):
    """Test case for Unit model methods and properties."""
    
    def setUp(self):
        """Set up test data."""
        self.tenant = Tenant.objects.create(
            name="Test Tenant",
            slug="test-tenant",
            domain="test.localhost"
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
            security_deposit=Decimal('2500.00'),
            has_parking=True,
            parking_spaces=1,
            pets_allowed=True,
            pet_deposit=Decimal('500.00')
        )

    def test_unit_string_representation(self):
        """Test unit string representation."""
        expected = "Test Property - 101"
        self.assertEqual(str(self.unit), expected)

    def test_unit_id_auto_generation(self):
        """Test that unit_id is auto-generated."""
        self.assertIsNotNone(self.unit.unit_id)
        self.assertTrue(self.unit.unit_id.startswith('UNIT'))

    def test_is_available_property(self):
        """Test is_available property."""
        # Vacant unit should be available
        self.assertTrue(self.unit.is_available)
        
        # Occupied unit should not be available
        self.unit.status = 'occupied'
        self.assertFalse(self.unit.is_available)
        
        # Pending lease unit should be available
        self.unit.status = 'pending_lease'
        self.assertTrue(self.unit.is_available)
        
        # Maintenance unit should not be available
        self.unit.status = 'maintenance'
        self.assertFalse(self.unit.is_available)

    def test_monthly_total_property(self):
        """Test monthly_total property."""
        # Basic calculation should return base_rent
        expected_total = self.unit.base_rent
        self.assertEqual(self.unit.monthly_total, expected_total)

    def test_is_occupied_method(self):
        """Test is_occupied method."""
        # Vacant unit should not be occupied
        self.assertFalse(self.unit.is_occupied())
        
        # Occupied unit should be occupied
        self.unit.status = 'occupied'
        self.assertTrue(self.unit.is_occupied())

    def test_unit_validation_parking_logic(self):
        """Test unit validation for parking logic."""
        # Unit without parking should have 0 parking spaces
        self.unit.has_parking = False
        self.unit.parking_spaces = 1  # This should cause validation error
        
        with self.assertRaises(Exception):  # ValidationError from clean()
            self.unit.clean()

    def test_unit_validation_pet_deposit_logic(self):
        """Test unit validation for pet deposit logic."""
        # Unit that doesn't allow pets should have 0 pet deposit
        self.unit.pets_allowed = False
        self.unit.pet_deposit = Decimal('500.00')  # This should cause validation error
        
        with self.assertRaises(Exception):  # ValidationError from clean()
            self.unit.clean()

    def test_unit_validation_positive_values(self):
        """Test unit validation for positive values."""
        # Test negative base rent
        self.unit.base_rent = Decimal('-100.00')
        
        with self.assertRaises(Exception):  # ValidationError
            self.unit.clean()

    def test_unit_validation_bedroom_bathroom_counts(self):
        """Test unit validation for bedroom/bathroom counts."""
        # Test negative bedrooms
        self.unit.bedrooms = -1
        
        with self.assertRaises(Exception):  # ValidationError
            self.unit.clean()
        
        # Test zero bathrooms
        self.unit.bedrooms = 1  # Reset bedrooms
        self.unit.bathrooms = 0
        
        with self.assertRaises(Exception):  # ValidationError
            self.unit.clean()

    def test_unit_validation_square_feet_minimum(self):
        """Test unit validation for minimum square feet."""
        self.unit.square_feet = 50  # Below minimum
        
        with self.assertRaises(Exception):  # ValidationError
            self.unit.clean()

    def test_unit_validation_floor_number(self):
        """Test unit validation for floor number."""
        self.unit.floor_number = 0  # Invalid floor number
        
        with self.assertRaises(Exception):  # ValidationError
            self.unit.clean()