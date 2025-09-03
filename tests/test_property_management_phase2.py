"""
Advanced Property Management Tests - Phase 2 Features
Testing property search, filtering, unit availability tracking, amenity management,
occupancy reporting, and bulk unit operations.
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
from apps.properties.models import Property, Unit, PropertyAmenity, UnitAmenityAssignment
from apps.leases.models import Lease


class PropertySearchAndFilteringTestCase(TestCase):
    """Test property search and filtering functionality."""
    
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
        
        # Create properties for testing
        self.property1 = Property.objects.create(
            tenant=self.tenant,
            name="Sunset Apartments",
            street_address="123 Sunset Blvd",
            city="Los Angeles",
            state="CA",
            zip_code="90210",
            property_type="apartment",
            year_built=2020,
            total_units=50,
            total_square_feet=25000
        )
        
        self.property2 = Property.objects.create(
            tenant=self.tenant,
            name="Downtown Condos",
            street_address="456 Main St",
            city="San Francisco",
            state="CA",
            zip_code="94102",
            property_type="condo",
            year_built=2015,
            total_units=30,
            total_square_feet=18000
        )
        
        self.property3 = Property.objects.create(
            tenant=self.tenant,
            name="Ocean View Houses",
            street_address="789 Ocean Ave",
            city="Santa Monica",
            state="CA",
            zip_code="90401",
            property_type="house",
            year_built=2018,
            total_units=10,
            total_square_feet=35000
        )
    
    def test_search_properties_by_name(self):
        """Test searching properties by name."""
        # This test will pass once we implement the search functionality
        results = Property.objects.search("Sunset")
        self.assertEqual(len(results), 1)
        self.assertEqual(results[0].name, "Sunset Apartments")
    
    def test_filter_properties_by_type(self):
        """Test filtering properties by type."""
        apartments = Property.objects.filter_by_type("apartment")
        condos = Property.objects.filter_by_type("condo")
        houses = Property.objects.filter_by_type("house")
        
        self.assertEqual(len(apartments), 1)
        self.assertEqual(len(condos), 1)
        self.assertEqual(len(houses), 1)
    
    def test_filter_properties_by_location(self):
        """Test filtering properties by city and state."""
        la_properties = Property.objects.filter_by_location(city="Los Angeles")
        sf_properties = Property.objects.filter_by_location(city="San Francisco")
        ca_properties = Property.objects.filter_by_location(state="CA")
        
        self.assertEqual(len(la_properties), 1)
        self.assertEqual(len(sf_properties), 1)
        self.assertEqual(len(ca_properties), 3)
    
    def test_filter_properties_by_year_range(self):
        """Test filtering properties by year built range."""
        recent_properties = Property.objects.filter_by_year_range(2018, 2023)
        older_properties = Property.objects.filter_by_year_range(2010, 2017)
        
        self.assertEqual(len(recent_properties), 2)  # 2020 and 2018
        self.assertEqual(len(older_properties), 1)   # 2015
    
    def test_filter_properties_by_unit_count_range(self):
        """Test filtering properties by unit count range."""
        small_properties = Property.objects.filter_by_unit_count_range(1, 20)
        medium_properties = Property.objects.filter_by_unit_count_range(21, 40)
        large_properties = Property.objects.filter_by_unit_count_range(41, 100)
        
        self.assertEqual(len(small_properties), 1)   # 10 units
        self.assertEqual(len(medium_properties), 1)  # 30 units
        self.assertEqual(len(large_properties), 1)   # 50 units


class UnitAvailabilityTrackingTestCase(TestCase):
    """Test unit availability tracking functionality."""
    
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
            email="tenant@test.com",
            first_name="John",
            last_name="Doe",
            tenant=self.tenant
        )
        
        # Create property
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
        
        # Create units
        self.unit1 = Unit.objects.create(
            property_ref=self.property_ref,
            unit_number="101",
            unit_type="1br1ba",
            bedrooms=1,
            bathrooms=1,
            square_feet=500,
            floor_number=1,
            base_rent=Decimal("1200.00"),
            status="vacant"
        )
        
        self.unit2 = Unit.objects.create(
            property_ref=self.property_ref,
            unit_number="102",
            unit_type="2br1ba",
            bedrooms=2,
            bathrooms=1,
            square_feet=750,
            floor_number=1,
            base_rent=Decimal("1500.00"),
            status="occupied"
        )
        
        self.unit3 = Unit.objects.create(
            property_ref=self.property_ref,
            unit_number="201",
            unit_type="1br1ba",
            bedrooms=1,
            bathrooms=1,
            square_feet=500,
            floor_number=2,
            base_rent=Decimal("1250.00"),
            status="maintenance"
        )
    
    def test_get_available_units(self):
        """Test getting available units for lease."""
        available_units = self.property_ref.get_available_units()
        self.assertEqual(len(available_units), 1)
        self.assertEqual(available_units[0].unit_number, "101")
    
    def test_get_occupied_units(self):
        """Test getting occupied units."""
        occupied_units = self.property_ref.get_occupied_units()
        self.assertEqual(occupied_units, 1)
    
    def test_get_maintenance_units(self):
        """Test getting units under maintenance."""
        maintenance_units = self.property_ref.get_maintenance_units()
        self.assertEqual(len(maintenance_units), 1)
        self.assertEqual(maintenance_units[0].unit_number, "201")
    
    def test_calculate_occupancy_rate(self):
        """Test occupancy rate calculation."""
        occupancy_rate = self.property_ref.get_occupancy_rate()
        # 1 occupied out of 3 total units = 33.33%
        expected_rate = round((1 / 3) * 100, 2)
        self.assertEqual(occupancy_rate, expected_rate)
    
    def test_unit_availability_date_tracking(self):
        """Test tracking unit availability dates."""
        # Set unit as available from specific date
        future_date = date.today() + timedelta(days=30)
        self.unit3.status = "vacant"
        self.unit3.available_date = future_date
        self.unit3.save()
        
        available_now = self.property_ref.get_units_available_now()
        available_future = self.property_ref.get_units_available_on(future_date)
        
        self.assertEqual(len(available_now), 1)  # Only unit1
        self.assertEqual(len(available_future), 2)  # unit1 and unit3
    
    def test_bulk_unit_status_update(self):
        """Test bulk updating unit statuses."""
        unit_ids = [self.unit1.id, self.unit3.id]
        updated_count = Unit.objects.bulk_update_status(unit_ids, "vacant")
        
        self.assertEqual(updated_count, 2)
        
        # Refresh from database
        self.unit1.refresh_from_db()
        self.unit3.refresh_from_db()
        
        self.assertEqual(self.unit1.status, "vacant")
        self.assertEqual(self.unit3.status, "vacant")


class PropertyAmenityManagementTestCase(TestCase):
    """Test property and unit amenity management functionality."""
    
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
        
        # Create property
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
        
        # Create unit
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
    
    def test_create_property_amenity(self):
        """Test creating property amenities."""
        amenity = PropertyAmenity.objects.create(
            tenant=self.tenant,
            name="Swimming Pool",
            category="recreation",
            description="Heated outdoor swimming pool",
            is_active=True
        )
        
        self.assertEqual(amenity.name, "Swimming Pool")
        self.assertEqual(amenity.category, "recreation")
        self.assertTrue(amenity.is_active)
    
    def test_assign_amenity_to_property(self):
        """Test assigning amenities to properties."""
        # Create amenities
        pool = PropertyAmenity.objects.create(
            tenant=self.tenant,
            name="Swimming Pool",
            category="recreation"
        )
        
        gym = PropertyAmenity.objects.create(
            tenant=self.tenant,
            name="Fitness Center",
            category="fitness"
        )
        
        # Assign to property
        self.property_ref.assign_amenity(pool)
        self.property_ref.assign_amenity(gym)
        
        amenities = self.property_ref.get_amenities()
        self.assertEqual(len(amenities), 2)
        self.assertIn(pool, amenities)
        self.assertIn(gym, amenities)
    
    def test_assign_amenity_to_unit(self):
        """Test assigning amenities to specific units."""
        # Create unit-specific amenity
        balcony = PropertyAmenity.objects.create(
            tenant=self.tenant,
            name="Private Balcony",
            category="outdoor"
        )
        
        # Assign to unit
        UnitAmenityAssignment.objects.create(
            unit=self.unit,
            amenity=balcony,
            notes="East-facing balcony with city view"
        )
        
        unit_amenities = self.unit.get_amenities()
        self.assertEqual(len(unit_amenities), 1)
        self.assertEqual(unit_amenities[0].name, "Private Balcony")
    
    def test_amenity_categories(self):
        """Test amenity categorization."""
        categories = [
            ("recreation", "Swimming Pool"),
            ("fitness", "Gym"),
            ("parking", "Covered Parking"),
            ("storage", "Storage Unit"),
            ("outdoor", "Garden Area"),
            ("security", "24/7 Security"),
            ("utilities", "High-Speed Internet"),
            ("convenience", "Concierge Service")
        ]
        
        for category, name in categories:
            amenity = PropertyAmenity.objects.create(
                tenant=self.tenant,
                name=name,
                category=category
            )
            self.assertEqual(amenity.category, category)
        
        # Test filtering by category
        recreation_amenities = PropertyAmenity.objects.filter_by_category("recreation")
        self.assertEqual(len(recreation_amenities), 1)


class OccupancyReportingTestCase(TestCase):
    """Test occupancy reporting functionality."""
    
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
            email="tenant@test.com",
            first_name="John",
            last_name="Doe",
            tenant=self.tenant
        )
        
        # Create property
        self.property_ref = Property.objects.create(
            tenant=self.tenant,
            name="Test Property",
            street_address="123 Test St",
            city="Test City",
            state="CA",
            zip_code="12345",
            property_type="apartment",
            year_built=2020,
            total_units=5,
            total_square_feet=2500
        )
        
        # Create units with different statuses
        for i in range(1, 6):
            status = "occupied" if i <= 3 else "vacant"
            Unit.objects.create(
                property_ref=self.property_ref,
                unit_number=f"10{i}",
                unit_type="1br1ba",
                bedrooms=1,
                bathrooms=1,
                square_feet=500,
                floor_number=1,
                base_rent=Decimal("1200.00"),
                status=status
            )
    
    def test_property_occupancy_summary(self):
        """Test property occupancy summary generation."""
        summary = self.property_ref.get_occupancy_summary()
        
        expected = {
            'total_units': 5,
            'occupied_units': 3,
            'vacant_units': 2,
            'maintenance_units': 0,
            'occupancy_rate': 60.0,
            'vacancy_rate': 40.0
        }
        
        self.assertEqual(summary, expected)
    
    def test_tenant_wide_occupancy_report(self):
        """Test tenant-wide occupancy reporting."""
        # Create another property
        property2 = Property.objects.create(
            tenant=self.tenant,
            name="Second Property",
            street_address="456 Test Ave",
            city="Test City",
            state="CA",
            zip_code="12345",
            property_type="apartment",
            year_built=2019,
            total_units=3,
            total_square_feet=1500
        )
        
        # Add units to second property (all occupied)
        for i in range(1, 4):
            Unit.objects.create(
                property_ref=property2,
                unit_number=f"20{i}",
                unit_type="1br1ba",
                bedrooms=1,
                bathrooms=1,
                square_feet=500,
                floor_number=2,
                base_rent=Decimal("1300.00"),
                status="occupied"
            )
        
        # Test tenant-wide report
        report = Property.objects.get_tenant_occupancy_report(self.tenant)
        
        expected = {
            'total_properties': 2,
            'total_units': 8,
            'occupied_units': 6,
            'vacant_units': 2,
            'overall_occupancy_rate': 75.0,
            'properties': [
                {
                    'property_name': 'Test Property',
                    'occupancy_rate': 60.0,
                    'units': 5
                },
                {
                    'property_name': 'Second Property',
                    'occupancy_rate': 100.0,
                    'units': 3
                }
            ]
        }
        
        self.assertEqual(report['total_properties'], expected['total_properties'])
        self.assertEqual(report['total_units'], expected['total_units'])
        self.assertEqual(report['overall_occupancy_rate'], expected['overall_occupancy_rate'])
    
    def test_historical_occupancy_tracking(self):
        """Test historical occupancy data tracking."""
        # This test will verify that we can track occupancy over time
        # We'll implement this when we create the OccupancySnapshot model
        
        # Create snapshot for today
        snapshot = self.property_ref.create_occupancy_snapshot()
        
        self.assertEqual(snapshot.property_ref, self.property_ref)
        self.assertEqual(snapshot.total_units, 5)
        self.assertEqual(snapshot.occupied_units, 3)
        self.assertEqual(snapshot.occupancy_rate, 60.0)
        self.assertEqual(snapshot.snapshot_date, date.today())


class BulkUnitOperationsTestCase(TestCase):
    """Test bulk unit operations functionality."""
    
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
        
        # Create property
        self.property_ref = Property.objects.create(
            tenant=self.tenant,
            name="Test Property",
            street_address="123 Test St",
            city="Test City",
            state="CA",
            zip_code="12345",
            property_type="apartment",
            year_built=2020,
            total_units=5,
            total_square_feet=2500
        )
        
        # Create multiple units
        self.units = []
        for i in range(1, 6):
            unit = Unit.objects.create(
                property_ref=self.property_ref,
                unit_number=f"10{i}",
                unit_type="1br1ba",
                bedrooms=1,
                bathrooms=1,
                square_feet=500,
                floor_number=1,
                base_rent=Decimal("1200.00"),
                status="vacant"
            )
            self.units.append(unit)
    
    def test_bulk_rent_increase(self):
        """Test bulk rent increase operation."""
        unit_ids = [unit.id for unit in self.units[:3]]
        increase_amount = Decimal("100.00")
        
        updated_count = Unit.objects.bulk_rent_increase(unit_ids, increase_amount)
        self.assertEqual(updated_count, 3)
        
        # Verify rent increase
        for unit in Unit.objects.filter(id__in=unit_ids):
            self.assertEqual(unit.base_rent, Decimal("1300.00"))
    
    def test_bulk_rent_increase_percentage(self):
        """Test bulk rent increase by percentage."""
        unit_ids = [unit.id for unit in self.units]
        increase_percentage = Decimal("10.0")  # 10% increase
        
        updated_count = Unit.objects.bulk_rent_increase_percentage(unit_ids, increase_percentage)
        self.assertEqual(updated_count, 5)
        
        # Verify rent increase (1200 * 1.10 = 1320)
        for unit in Unit.objects.filter(id__in=unit_ids):
            self.assertEqual(unit.base_rent, Decimal("1320.00"))
    
    def test_bulk_status_update(self):
        """Test bulk status update operation."""
        unit_ids = [unit.id for unit in self.units[:2]]
        
        updated_count = Unit.objects.bulk_update_status(unit_ids, "maintenance")
        self.assertEqual(updated_count, 2)
        
        # Verify status update
        for unit in Unit.objects.filter(id__in=unit_ids):
            self.assertEqual(unit.status, "maintenance")
    
    def test_bulk_amenity_assignment(self):
        """Test bulk amenity assignment to multiple units."""
        # Create amenity
        amenity = PropertyAmenity.objects.create(
            tenant=self.tenant,
            name="Air Conditioning",
            category="utilities"
        )
        
        unit_ids = [unit.id for unit in self.units]
        
        assigned_count = Unit.objects.bulk_assign_amenity(unit_ids, amenity)
        self.assertEqual(assigned_count, 5)
        
        # Verify amenity assignment
        for unit in self.units:
            unit_amenities = unit.get_amenities()
            self.assertIn(amenity, unit_amenities)
    
    def test_bulk_available_date_update(self):
        """Test bulk available date update."""
        future_date = date.today() + timedelta(days=30)
        unit_ids = [unit.id for unit in self.units[:3]]
        
        updated_count = Unit.objects.bulk_update_available_date(unit_ids, future_date)
        self.assertEqual(updated_count, 3)
        
        # Verify available date update
        for unit in Unit.objects.filter(id__in=unit_ids):
            self.assertEqual(unit.available_date, future_date)
    
    def test_bulk_operation_validation(self):
        """Test validation in bulk operations."""
        # Test with invalid unit IDs
        invalid_ids = [999999, 888888]
        
        updated_count = Unit.objects.bulk_update_status(invalid_ids, "occupied")
        self.assertEqual(updated_count, 0)
        
        # Test with empty list
        updated_count = Unit.objects.bulk_update_status([], "occupied")
        self.assertEqual(updated_count, 0)