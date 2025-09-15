"""
Property model tests - TDD Red Phase
Test-driven development for Property and Unit models with comprehensive coverage.
"""

import pytest
from decimal import Decimal
from django.test import TestCase
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.db import IntegrityError
# GIS support disabled for Windows development
# from django.contrib.gis.geos import Point
from factory import django as django_factory
from factory import Faker, SubFactory, LazyAttribute
import factory

# These imports will fail initially - that's the RED phase of TDD
try:
    from apps.properties.models import Property, Unit
    from apps.tenants.models import Tenant
except ImportError:
    # Models don't exist yet - TDD RED phase
    Property = None
    Unit = None
    Tenant = None

User = get_user_model()


class PropertyFactory(django_factory.DjangoModelFactory):
    """Factory for creating Property test objects."""
    
    class Meta:
        model = Property
        skip_if_no_model = True
    
    tenant = SubFactory('conftest.TenantFactory')
    name = factory.Faker('company')
    property_type = factory.Iterator(['apartment', 'house', 'condo', 'townhouse', 'commercial'])
    status = factory.Iterator(['active', 'inactive', 'under_construction', 'sold'])
    
    # Address fields
    street_address = factory.Faker('street_address')
    city = factory.Faker('city')
    state = factory.Faker('state_abbr')
    zip_code = factory.Faker('zipcode')
    country = 'USA'
    
    # Financial fields
    purchase_price = factory.LazyFunction(lambda: Decimal(str(factory.Faker('random_int', min=100000, max=2000000).generate())))
    market_value = factory.LazyAttribute(lambda obj: obj.purchase_price * Decimal('1.1'))
    
    # Property details
    year_built = factory.Faker('random_int', min=1950, max=2023)
    total_units = factory.Faker('random_int', min=1, max=100)
    total_square_feet = factory.Faker('random_int', min=500, max=10000)
    lot_size = factory.LazyAttribute(lambda obj: obj.total_square_feet * Decimal('0.5'))
    
    # Location
    latitude = factory.Faker('latitude')
    longitude = factory.Faker('longitude')
    
    # Property manager
    property_manager = SubFactory('conftest.UserFactory')


class UnitFactory(django_factory.DjangoModelFactory):
    """Factory for creating Unit test objects."""
    
    class Meta:
        model = Unit
        skip_if_no_model = True
    
    property = SubFactory(PropertyFactory)
    unit_number = factory.Sequence(lambda n: f"Unit {n}")
    unit_type = factory.Iterator(['studio', '1br1ba', '2br1ba', '2br2ba', '3br2ba', '3br3ba', '4br3ba'])
    
    # Unit details
    bedrooms = factory.LazyAttribute(lambda obj: int(obj.unit_type[0]) if obj.unit_type[0].isdigit() else 0)
    bathrooms = factory.LazyAttribute(lambda obj: int(obj.unit_type[3]) if len(obj.unit_type) > 3 and obj.unit_type[3].isdigit() else 1)
    square_feet = factory.Faker('random_int', min=400, max=2000)
    floor_number = factory.Faker('random_int', min=1, max=20)
    
    # Rental information
    base_rent = factory.LazyFunction(lambda: Decimal(str(factory.Faker('random_int', min=800, max=5000).generate())))
    security_deposit = factory.LazyAttribute(lambda obj: obj.base_rent)
    pet_deposit = factory.LazyFunction(lambda: Decimal(str(factory.Faker('random_int', min=200, max=500).generate())))
    
    # Status
    status = factory.Iterator(['vacant', 'occupied', 'maintenance', 'pending_lease'])
    available_date = factory.Faker('future_date', end_date='+30d')
    
    # Features
    has_balcony = factory.Faker('boolean', chance_of_getting_true=40)
    has_parking = factory.Faker('boolean', chance_of_getting_true=60)
    parking_spaces = factory.LazyAttribute(lambda obj: factory.Faker('random_int', min=1, max=2).generate() if obj.has_parking else 0)
    has_storage = factory.Faker('boolean', chance_of_getting_true=30)
    pets_allowed = factory.Faker('boolean', chance_of_getting_true=50)


@pytest.mark.django_db
class TestPropertyModel:
    """Test cases for Property model - TDD Red Phase."""
    
    def test_property_creation_fails_without_model(self):
        """Test that property creation fails when model doesn't exist yet."""
        if Property is None:
            pytest.fail("Property model not implemented - TDD RED phase")
    
    def test_property_str_representation(self):
        """Test that Property model has proper string representation."""
        if Property is None:
            pytest.skip("Property model not implemented yet")
            
        property_instance = PropertyFactory()
        assert str(property_instance) == f"{property_instance.name} - {property_instance.city}, {property_instance.state}"
    
    def test_property_required_fields(self):
        """Test that Property model has all required fields."""
        if Property is None:
            pytest.skip("Property model not implemented yet")
            
        with pytest.raises(IntegrityError):
            Property.objects.create()  # Should fail without required fields
    
    def test_property_tenant_relationship(self):
        """Test that Property model has proper tenant relationship."""
        if Property is None or Tenant is None:
            pytest.skip("Models not implemented yet")
            
        property_instance = PropertyFactory()
        assert property_instance.tenant is not None
        assert hasattr(property_instance, 'tenant')
    
    def test_property_address_validation(self):
        """Test that Property model validates address fields properly."""
        if Property is None:
            pytest.skip("Property model not implemented yet")
            
        property_instance = PropertyFactory()
        
        # Test required address fields
        assert property_instance.street_address
        assert property_instance.city
        assert property_instance.state
        assert property_instance.zip_code
        
        # Test invalid zip code
        property_instance.zip_code = "invalid"
        with pytest.raises(ValidationError):
            property_instance.full_clean()
    
    def test_property_financial_validation(self):
        """Test that Property model validates financial fields properly."""
        if Property is None:
            pytest.skip("Property model not implemented yet")
            
        property_instance = PropertyFactory()
        
        # Test positive values required
        property_instance.purchase_price = Decimal('-1000')
        with pytest.raises(ValidationError):
            property_instance.full_clean()
        
        property_instance.purchase_price = Decimal('100000')
        property_instance.market_value = Decimal('-1000')
        with pytest.raises(ValidationError):
            property_instance.full_clean()
    
    def test_property_location_field(self):
        """Test that Property model has proper location field."""
        if Property is None:
            pytest.skip("Property model not implemented yet")
            
        property_instance = PropertyFactory()
        
        # Test that location is set based on lat/lng
        if hasattr(property_instance, 'location') and property_instance.latitude and property_instance.longitude:
            expected_location = Point(float(property_instance.longitude), float(property_instance.latitude))
            assert property_instance.location.equals_exact(expected_location, tolerance=0.000001)
    
    def test_property_manager_assignment(self):
        """Test that Property model allows property manager assignment."""
        if Property is None:
            pytest.skip("Property model not implemented yet")
            
        property_instance = PropertyFactory()
        manager = property_instance.property_manager
        
        assert manager is not None
        assert isinstance(manager, User)
    
    def test_property_amenities_field(self):
        """Test that Property model has amenities field."""
        if Property is None:
            pytest.skip("Property model not implemented yet")
            
        property_instance = PropertyFactory()
        
        # Should have amenities field (JSONField)
        assert hasattr(property_instance, 'amenities')
    
    def test_property_type_choices(self):
        """Test that Property model has valid property type choices."""
        if Property is None:
            pytest.skip("Property model not implemented yet")
            
        valid_types = ['apartment', 'house', 'condo', 'townhouse', 'commercial']
        property_instance = PropertyFactory()
        
        assert property_instance.property_type in valid_types
    
    def test_property_status_choices(self):
        """Test that Property model has valid status choices."""
        if Property is None:
            pytest.skip("Property model not implemented yet")
            
        valid_statuses = ['active', 'inactive', 'under_construction', 'sold']
        property_instance = PropertyFactory()
        
        assert property_instance.status in valid_statuses
    
    def test_property_year_built_validation(self):
        """Test that Property model validates year_built properly."""
        if Property is None:
            pytest.skip("Property model not implemented yet")
            
        property_instance = PropertyFactory()
        
        # Test future year is invalid
        property_instance.year_built = 2030
        with pytest.raises(ValidationError):
            property_instance.full_clean()
        
        # Test very old year is invalid
        property_instance.year_built = 1800
        with pytest.raises(ValidationError):
            property_instance.full_clean()


@pytest.mark.django_db
class TestUnitModel:
    """Test cases for Unit model - TDD Red Phase."""
    
    def test_unit_creation_fails_without_model(self):
        """Test that unit creation fails when model doesn't exist yet."""
        if Unit is None:
            pytest.fail("Unit model not implemented - TDD RED phase")
    
    def test_unit_str_representation(self):
        """Test that Unit model has proper string representation."""
        if Unit is None:
            pytest.skip("Unit model not implemented yet")
            
        unit = UnitFactory()
        expected = f"{unit.property.name} - {unit.unit_number}"
        assert str(unit) == expected
    
    def test_unit_property_relationship(self):
        """Test that Unit model has proper property relationship."""
        if Unit is None or Property is None:
            pytest.skip("Models not implemented yet")
            
        unit = UnitFactory()
        assert unit.property is not None
        assert isinstance(unit.property, Property)
    
    def test_unit_required_fields(self):
        """Test that Unit model has all required fields."""
        if Unit is None:
            pytest.skip("Unit model not implemented yet")
            
        with pytest.raises(IntegrityError):
            Unit.objects.create()  # Should fail without required fields
    
    def test_unit_number_unique_per_property(self):
        """Test that unit numbers are unique within a property."""
        if Unit is None:
            pytest.skip("Unit model not implemented yet")
            
        property_instance = PropertyFactory()
        
        # Create first unit
        UnitFactory(property=property_instance, unit_number="101")
        
        # Creating another unit with same number should fail
        with pytest.raises(IntegrityError):
            UnitFactory(property=property_instance, unit_number="101")
    
    def test_unit_financial_validation(self):
        """Test that Unit model validates financial fields properly."""
        if Unit is None:
            pytest.skip("Unit model not implemented yet")
            
        unit = UnitFactory()
        
        # Test positive rent required
        unit.base_rent = Decimal('-100')
        with pytest.raises(ValidationError):
            unit.full_clean()
        
        # Test positive security deposit required
        unit.base_rent = Decimal('1000')
        unit.security_deposit = Decimal('-100')
        with pytest.raises(ValidationError):
            unit.full_clean()
    
    def test_unit_type_choices(self):
        """Test that Unit model has valid unit type choices."""
        if Unit is None:
            pytest.skip("Unit model not implemented yet")
            
        valid_types = ['studio', '1br1ba', '2br1ba', '2br2ba', '3br2ba', '3br3ba', '4br3ba']
        unit = UnitFactory()
        
        assert unit.unit_type in valid_types
    
    def test_unit_status_choices(self):
        """Test that Unit model has valid status choices."""
        if Unit is None:
            pytest.skip("Unit model not implemented yet")
            
        valid_statuses = ['vacant', 'occupied', 'maintenance', 'pending_lease']
        unit = UnitFactory()
        
        assert unit.status in valid_statuses
    
    def test_unit_bedroom_bathroom_validation(self):
        """Test that Unit model validates bedroom/bathroom counts."""
        if Unit is None:
            pytest.skip("Unit model not implemented yet")
            
        unit = UnitFactory()
        
        # Test negative bedrooms invalid
        unit.bedrooms = -1
        with pytest.raises(ValidationError):
            unit.full_clean()
        
        # Test negative bathrooms invalid
        unit.bedrooms = 2
        unit.bathrooms = -1
        with pytest.raises(ValidationError):
            unit.full_clean()
    
    def test_unit_square_feet_validation(self):
        """Test that Unit model validates square feet properly."""
        if Unit is None:
            pytest.skip("Unit model not implemented yet")
            
        unit = UnitFactory()
        
        # Test minimum square feet
        unit.square_feet = 50  # Too small
        with pytest.raises(ValidationError):
            unit.full_clean()
    
    def test_unit_floor_number_validation(self):
        """Test that Unit model validates floor number properly."""
        if Unit is None:
            pytest.skip("Unit model not implemented yet")
            
        unit = UnitFactory()
        
        # Test floor number must be positive
        unit.floor_number = 0
        with pytest.raises(ValidationError):
            unit.full_clean()
    
    def test_unit_parking_logic(self):
        """Test that Unit model handles parking logic properly."""
        if Unit is None:
            pytest.skip("Unit model not implemented yet")
            
        unit = UnitFactory()
        
        # If has_parking is False, parking_spaces should be 0
        unit.has_parking = False
        unit.parking_spaces = 2
        with pytest.raises(ValidationError):
            unit.full_clean()
    
    def test_unit_pet_deposit_logic(self):
        """Test that Unit model handles pet deposit logic properly."""
        if Unit is None:
            pytest.skip("Unit model not implemented yet")
            
        unit = UnitFactory()
        
        # If pets not allowed, pet deposit should be 0
        unit.pets_allowed = False
        unit.pet_deposit = Decimal('300')
        with pytest.raises(ValidationError):
            unit.full_clean()
    
    def test_unit_amenities_field(self):
        """Test that Unit model has amenities field."""
        if Unit is None:
            pytest.skip("Unit model not implemented yet")
            
        unit = UnitFactory()
        
        # Should have amenities field (JSONField)
        assert hasattr(unit, 'amenities')


@pytest.mark.django_db
class TestPropertyUnitRelationship:
    """Test cases for Property-Unit relationship - TDD Red Phase."""
    
    def test_property_units_reverse_relationship(self):
        """Test that Property has reverse relationship to Units."""
        if Property is None or Unit is None:
            pytest.skip("Models not implemented yet")
            
        property_instance = PropertyFactory()
        
        # Create multiple units for the property
        unit1 = UnitFactory(property=property_instance, unit_number="101")
        unit2 = UnitFactory(property=property_instance, unit_number="102")
        
        # Test reverse relationship
        assert property_instance.units.count() == 2
        assert unit1 in property_instance.units.all()
        assert unit2 in property_instance.units.all()
    
    def test_property_total_units_consistency(self):
        """Test that total_units field matches actual unit count."""
        if Property is None or Unit is None:
            pytest.skip("Models not implemented yet")
            
        property_instance = PropertyFactory(total_units=3)
        
        # Create units
        UnitFactory(property=property_instance, unit_number="101")
        UnitFactory(property=property_instance, unit_number="102")
        UnitFactory(property=property_instance, unit_number="103")
        
        # Should have method to validate this
        assert property_instance.units.count() == property_instance.total_units
    
    def test_cascade_delete_behavior(self):
        """Test that deleting property cascades to units."""
        if Property is None or Unit is None:
            pytest.skip("Models not implemented yet")
            
        property_instance = PropertyFactory()
        unit = UnitFactory(property=property_instance)
        unit_id = unit.id
        
        # Delete property should cascade to unit
        property_instance.delete()
        
        with pytest.raises(Unit.DoesNotExist):
            Unit.objects.get(id=unit_id)


# 🔴 BROKEN: These tests will fail until models are implemented
class TestModelImplementationStatus:
    """Tests that verify TDD RED phase - models should not exist yet."""
    
    def test_property_model_not_implemented(self):
        """Verify Property model is not implemented yet."""
        try:
            from apps.properties.models import Property
            pytest.fail("Property model should not be implemented yet - TDD RED phase violated")
        except ImportError:
            pass  # Expected in RED phase
    
    def test_unit_model_not_implemented(self):
        """Verify Unit model is not implemented yet."""
        try:
            from apps.properties.models import Unit
            pytest.fail("Unit model should not be implemented yet - TDD RED phase violated")
        except ImportError:
            pass  # Expected in RED phase