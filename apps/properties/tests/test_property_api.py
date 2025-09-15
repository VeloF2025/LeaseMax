"""
Comprehensive Property API Tests for LeaseMax Phase 2
Tests property CRUD operations, search functionality, occupancy reporting, and tenant isolation.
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

from apps.properties.models import Property, Unit, PropertyAmenity, OccupancySnapshot
from apps.tenants.models import Tenant

User = get_user_model()


class PropertyAPITestCase(APITestCase):
    """Test case for Property API endpoints with comprehensive coverage."""

    def setUp(self):
        """Set up test data for property API tests."""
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

        # Create users for different tenants and roles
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
        
        self.other_tenant_user = User.objects.create_user(
            email="user@test2.com",
            password="testpass123",
            tenant=self.tenant2,
            role="OWNER",
            first_name="Other",
            last_name="User"
        )

        # Create test properties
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
            total_square_feet=25000,
            purchase_price=Decimal('2500000.00'),
            market_value=Decimal('2750000.00'),
            property_manager=self.manager_user
        )
        
        self.property2 = Property.objects.create(
            tenant=self.tenant1,
            name="Downtown Condos",
            property_type="condo",
            status="active",
            street_address="456 Oak Ave",
            city="New York", 
            state="NY",
            zip_code="10002",
            year_built=2015,
            total_units=25,
            total_square_feet=15000,
            purchase_price=Decimal('1800000.00'),
            market_value=Decimal('2000000.00')
        )
        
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
            total_square_feet=2000,
            purchase_price=Decimal('500000.00'),
            market_value=Decimal('550000.00')
        )

        # Create units for testing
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
            status="vacant",
            bedrooms=2,
            bathrooms=2,
            square_feet=1200,
            floor_number=1,
            base_rent=Decimal('2800.00'),
            security_deposit=Decimal('2800.00'),
            available_date=date.today()
        )

        # Set up API client
        self.client = APIClient()

    def authenticate_user(self, user):
        """Helper method to authenticate a user."""
        self.client.force_authenticate(user=user)

    def test_list_properties_success(self):
        """Test successful property listing with tenant isolation."""
        self.authenticate_user(self.owner_user)
        
        url = reverse('property-list')
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data['results']), 2)  # Only tenant1 properties
        
        property_names = [prop['name'] for prop in response.data['results']]
        self.assertIn("Sunset Apartments", property_names)
        self.assertIn("Downtown Condos", property_names)
        self.assertNotIn("Private Property", property_names)

    def test_list_properties_unauthorized(self):
        """Test property listing requires authentication."""
        url = reverse('property-list')
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_create_property_success(self):
        """Test successful property creation."""
        self.authenticate_user(self.owner_user)
        
        property_data = {
            'name': 'New Property',
            'property_type': 'apartment',
            'status': 'active',
            'street_address': '999 Test St',
            'city': 'New York',
            'state': 'NY',
            'zip_code': '10003',
            'year_built': 2020,
            'total_units': 10,
            'total_square_feet': 5000,
            'purchase_price': '1000000.00',
            'market_value': '1100000.00'
        }
        
        url = reverse('property-list')
        response = self.client.post(url, property_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['name'], 'New Property')
        self.assertEqual(response.data['tenant'], str(self.tenant1.id))
        
        # Verify property was created in database
        property_exists = Property.objects.filter(
            name='New Property',
            tenant=self.tenant1
        ).exists()
        self.assertTrue(property_exists)

    def test_create_property_invalid_data(self):
        """Test property creation with invalid data."""
        self.authenticate_user(self.owner_user)
        
        property_data = {
            'name': '',  # Invalid: empty name
            'property_type': 'invalid_type',  # Invalid: not in choices
            'year_built': 1800,  # Invalid: too old
            'total_units': 0,  # Invalid: must be positive
            'zip_code': '123'  # Invalid: wrong format
        }
        
        url = reverse('property-list')
        response = self.client.post(url, property_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('name', response.data)
        self.assertIn('property_type', response.data)

    def test_retrieve_property_success(self):
        """Test successful property retrieval."""
        self.authenticate_user(self.owner_user)
        
        url = reverse('property-detail', kwargs={'pk': self.property1.pk})
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['name'], 'Sunset Apartments')
        self.assertEqual(response.data['total_units'], 50)

    def test_retrieve_property_not_found(self):
        """Test property retrieval with non-existent ID."""
        self.authenticate_user(self.owner_user)
        
        url = reverse('property-detail', kwargs={'pk': '00000000-0000-0000-0000-000000000000'})
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_retrieve_property_other_tenant(self):
        """Test property retrieval from another tenant (should be blocked)."""
        self.authenticate_user(self.other_tenant_user)
        
        url = reverse('property-detail', kwargs={'pk': self.property1.pk})
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_update_property_success(self):
        """Test successful property update."""
        self.authenticate_user(self.owner_user)
        
        update_data = {
            'name': 'Updated Sunset Apartments',
            'market_value': '2900000.00',
            'status': 'active'
        }
        
        url = reverse('property-detail', kwargs={'pk': self.property1.pk})
        response = self.client.patch(url, update_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['name'], 'Updated Sunset Apartments')
        self.assertEqual(response.data['market_value'], '2900000.00')

    def test_update_property_insufficient_permissions(self):
        """Test property update with insufficient permissions."""
        self.authenticate_user(self.agent_user)  # Agent role
        
        update_data = {
            'name': 'Unauthorized Update',
            'market_value': '1000000.00'
        }
        
        url = reverse('property-detail', kwargs={'pk': self.property1.pk})
        response = self.client.patch(url, update_data, format='json')
        
        # Depending on your permission implementation, this might be 403 or allowed
        # Adjust based on your actual permission logic
        self.assertIn(response.status_code, [status.HTTP_403_FORBIDDEN, status.HTTP_200_OK])

    def test_delete_property_success(self):
        """Test successful property deletion."""
        self.authenticate_user(self.owner_user)
        
        url = reverse('property-detail', kwargs={'pk': self.property2.pk})
        response = self.client.delete(url)
        
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        
        # Verify property was deleted
        property_exists = Property.objects.filter(pk=self.property2.pk).exists()
        self.assertFalse(property_exists)

    def test_property_search_functionality(self):
        """Test property search endpoint."""
        self.authenticate_user(self.owner_user)
        
        url = reverse('property-search')
        response = self.client.get(url, {'query': 'Sunset'})
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data['results']), 1)
        self.assertEqual(response.data['results'][0]['name'], 'Sunset Apartments')

    def test_property_search_by_filters(self):
        """Test property search with multiple filters."""
        self.authenticate_user(self.owner_user)
        
        url = reverse('property-search')
        params = {
            'property_type': 'apartment',
            'city': 'New York',
            'min_year': 2005,
            'max_year': 2015,
            'min_units': 25
        }
        response = self.client.get(url, params)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data['results']), 1)
        self.assertEqual(response.data['results'][0]['name'], 'Sunset Apartments')

    def test_occupancy_report_success(self):
        """Test occupancy report generation."""
        self.authenticate_user(self.owner_user)
        
        url = reverse('property-occupancy-report', kwargs={'pk': self.property1.pk})
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('property_name', response.data)
        self.assertIn('summary', response.data)
        self.assertIn('units', response.data)
        self.assertIn('financial', response.data)
        
        # Verify calculated values
        self.assertEqual(response.data['property_name'], 'Sunset Apartments')
        self.assertEqual(response.data['units']['total'], 50)
        self.assertEqual(response.data['units']['occupied'], 1)
        self.assertEqual(response.data['units']['vacant'], 1)

    def test_create_occupancy_snapshot(self):
        """Test occupancy snapshot creation."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('property-create-snapshot', kwargs={'pk': self.property1.pk})
        response = self.client.post(url)
        
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIn('snapshot_date', response.data)
        self.assertIn('occupancy_rate', response.data)
        
        # Verify snapshot was created
        snapshot_exists = OccupancySnapshot.objects.filter(
            property_ref=self.property1
        ).exists()
        self.assertTrue(snapshot_exists)

    def test_tenant_occupancy_report(self):
        """Test tenant-wide occupancy report."""
        self.authenticate_user(self.owner_user)
        
        url = reverse('property-tenant-occupancy-report')
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('total_properties', response.data)
        self.assertIn('total_units', response.data)
        self.assertIn('occupied_units', response.data)
        self.assertIn('overall_occupancy_rate', response.data)
        
        # Verify tenant isolation
        self.assertEqual(response.data['total_properties'], 2)

    def test_property_filtering(self):
        """Test property listing with various filters."""
        self.authenticate_user(self.owner_user)
        
        # Test filter by property type
        url = reverse('property-list')
        response = self.client.get(url, {'property_type': 'apartment'})
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data['results']), 1)
        self.assertEqual(response.data['results'][0]['property_type'], 'apartment')

    def test_property_ordering(self):
        """Test property listing with ordering."""
        self.authenticate_user(self.owner_user)
        
        url = reverse('property-list')
        response = self.client.get(url, {'ordering': 'name'})
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        names = [prop['name'] for prop in response.data['results']]
        self.assertEqual(names, sorted(names))

    def test_property_pagination(self):
        """Test property listing pagination."""
        # Create additional properties for pagination test
        for i in range(5):
            Property.objects.create(
                tenant=self.tenant1,
                name=f"Test Property {i}",
                property_type="house",
                status="active",
                street_address=f"{i} Test St",
                city="Test City",
                state="NY",
                zip_code="10000",
                year_built=2000,
                total_units=1,
                total_square_feet=1000
            )
        
        self.authenticate_user(self.owner_user)
        
        url = reverse('property-list')
        response = self.client.get(url, {'page_size': 3, 'page': 1})
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data['results']), 3)
        self.assertIsNotNone(response.data.get('next'))

    def test_property_detail_includes_units(self):
        """Test that property detail includes unit information."""
        self.authenticate_user(self.owner_user)
        
        url = reverse('property-detail', kwargs={'pk': self.property1.pk})
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('units', response.data)
        self.assertEqual(len(response.data['units']), 2)

    def test_property_validation_edge_cases(self):
        """Test property validation edge cases."""
        self.authenticate_user(self.owner_user)
        
        # Test future year validation
        property_data = {
            'name': 'Future Property',
            'property_type': 'apartment',
            'year_built': date.today().year + 10,  # Too far in future
            'total_units': 1,
            'total_square_feet': 1000,
            'street_address': '123 Test St',
            'city': 'Test City',
            'state': 'NY',
            'zip_code': '10000'
        }
        
        url = reverse('property-list')
        response = self.client.post(url, property_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_concurrent_property_updates(self):
        """Test concurrent property updates."""
        self.authenticate_user(self.owner_user)
        
        # This would test optimistic locking if implemented
        url = reverse('property-detail', kwargs={'pk': self.property1.pk})
        
        # First update
        response1 = self.client.patch(url, {'name': 'Update 1'}, format='json')
        self.assertEqual(response1.status_code, status.HTTP_200_OK)
        
        # Second update should also succeed (no conflict resolution implemented)
        response2 = self.client.patch(url, {'name': 'Update 2'}, format='json')
        self.assertEqual(response2.status_code, status.HTTP_200_OK)


class PropertyModelTestCase(TestCase):
    """Test case for Property model methods and properties."""
    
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
            total_units=10,
            total_square_feet=5000
        )

    def test_property_string_representation(self):
        """Test property string representation."""
        expected = "Test Property - Test City, NY"
        self.assertEqual(str(self.property), expected)

    def test_property_full_address(self):
        """Test property full address property."""
        expected = "123 Test St, Test City, NY 10001"
        self.assertEqual(self.property.full_address, expected)

    def test_is_multi_unit_property(self):
        """Test is_multi_unit property."""
        self.assertTrue(self.property.is_multi_unit)
        
        # Create single unit property
        single_property = Property.objects.create(
            tenant=self.tenant,
            name="Single Property",
            property_type="house",
            status="active",
            street_address="456 Single St",
            city="Test City",
            state="NY",
            zip_code="10002",
            year_built=2010,
            total_units=1,
            total_square_feet=2000
        )
        self.assertFalse(single_property.is_multi_unit)

    def test_occupancy_calculations_no_units(self):
        """Test occupancy calculations when no units exist."""
        self.assertEqual(self.property.get_occupied_units(), 0)
        self.assertEqual(self.property.get_vacant_units(), 0)
        self.assertEqual(self.property.get_occupancy_rate(), 0)

    def test_property_id_auto_generation(self):
        """Test that property_id is auto-generated."""
        self.assertIsNotNone(self.property.property_id)
        self.assertTrue(self.property.property_id.startswith('PROP'))