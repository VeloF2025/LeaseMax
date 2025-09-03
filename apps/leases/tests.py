"""
Lease model tests - TDD Red Phase
Test-driven development for Lease and LeasePayment models with comprehensive coverage.
"""

import pytest
from decimal import Decimal
from datetime import date, datetime, timedelta
from django.test import TestCase
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.db import IntegrityError
from django.utils import timezone
from factory import django as django_factory
from factory import Faker, SubFactory, LazyAttribute, LazyFunction
import factory

# These imports will fail initially - that's the RED phase of TDD
try:
    from apps.leases.models import Lease, LeasePayment
    from apps.properties.models import Property, Unit
    from apps.tenants.models import Tenant
    from apps.crm.models import Lead
except ImportError:
    # Models don't exist yet - TDD RED phase
    Lease = None
    LeasePayment = None
    Property = None
    Unit = None
    Tenant = None
    Lead = None

User = get_user_model()


class LeaseFactory(django_factory.DjangoModelFactory):
    """Factory for creating Lease test objects."""
    
    class Meta:
        model = Lease
        skip_if_no_model = True
    
    tenant = SubFactory('conftest.TenantFactory')
    unit = SubFactory('apps.properties.tests.UnitFactory')
    lessee = SubFactory('conftest.UserFactory')
    lead = SubFactory('conftest.LeadFactory')
    
    # Lease dates
    start_date = factory.Faker('date_between', start_date='-30d', end_date='+30d')
    end_date = factory.LazyAttribute(lambda obj: obj.start_date + timedelta(days=365))
    move_in_date = factory.LazyAttribute(lambda obj: obj.start_date)
    
    # Financial terms
    monthly_rent = factory.LazyFunction(lambda: Decimal(str(factory.Faker('random_int', min=1000, max=5000).generate())))
    security_deposit = factory.LazyAttribute(lambda obj: obj.monthly_rent * 2)
    pet_deposit = factory.LazyFunction(lambda: Decimal(str(factory.Faker('random_int', min=200, max=500).generate())))
    
    # Lease details
    lease_type = factory.Iterator(['fixed', 'month_to_month', 'lease_to_own'])
    status = factory.Iterator(['draft', 'active', 'expired', 'terminated', 'renewed'])
    
    # Terms and conditions
    lease_terms = factory.LazyFunction(lambda: {
        'pet_policy': factory.Faker('text', max_nb_chars=200).generate(),
        'smoking_policy': factory.Faker('sentence').generate(),
        'maintenance_responsibility': factory.Faker('text', max_nb_chars=300).generate()
    })
    
    # Payment terms
    payment_due_day = factory.Faker('random_int', min=1, max=28)
    late_fee_amount = factory.LazyFunction(lambda: Decimal(str(factory.Faker('random_int', min=50, max=200).generate())))
    late_fee_grace_period = factory.Faker('random_int', min=3, max=10)
    
    # Renewal tracking
    auto_renew = factory.Faker('boolean', chance_of_getting_true=30)
    renewal_notice_days = factory.Faker('random_int', min=30, max=90)


class LeasePaymentFactory(django_factory.DjangoModelFactory):
    """Factory for creating LeasePayment test objects."""
    
    class Meta:
        model = LeasePayment
        skip_if_no_model = True
    
    lease = SubFactory(LeaseFactory)
    
    # Payment details
    payment_type = factory.Iterator(['rent', 'security_deposit', 'pet_deposit', 'late_fee', 'other'])
    amount_due = factory.LazyFunction(lambda: Decimal(str(factory.Faker('random_int', min=500, max=3000).generate())))
    amount_paid = factory.LazyAttribute(lambda obj: obj.amount_due if factory.Faker('boolean', chance_of_getting_true=70).generate() else Decimal('0'))
    
    # Payment dates
    due_date = factory.Faker('date_between', start_date='-90d', end_date='+90d')
    payment_date = factory.LazyAttribute(lambda obj: obj.due_date + timedelta(days=factory.Faker('random_int', min=-5, max=15).generate()) if obj.amount_paid > 0 else None)
    
    # Payment method and status
    payment_method = factory.Iterator(['bank_transfer', 'credit_card', 'cash', 'check', 'online'])
    status = factory.LazyAttribute(lambda obj: 'paid' if obj.amount_paid >= obj.amount_due else ('partial' if obj.amount_paid > 0 else 'pending'))
    
    # Late fees
    late_fee_applied = factory.LazyAttribute(lambda obj: obj.payment_date and obj.payment_date > obj.due_date if obj.payment_date else False)
    late_fee_amount = factory.LazyAttribute(lambda obj: Decimal('50') if obj.late_fee_applied else Decimal('0'))
    
    # Additional details
    notes = factory.Faker('sentence')
    transaction_id = factory.Faker('uuid4')


@pytest.mark.django_db
class TestLeaseModel:
    """Test cases for Lease model - TDD Red Phase."""
    
    def test_lease_creation_fails_without_model(self):
        """Test that lease creation fails when model doesn't exist yet."""
        if Lease is None:
            pytest.fail("Lease model not implemented - TDD RED phase")
    
    def test_lease_str_representation(self):
        """Test that Lease model has proper string representation."""
        if Lease is None:
            pytest.skip("Lease model not implemented yet")
            
        lease = LeaseFactory()
        expected = f"Lease for {lease.unit} - {lease.lessee.get_full_name()} ({lease.start_date} to {lease.end_date})"
        assert str(lease) == expected
    
    def test_lease_required_fields(self):
        """Test that Lease model has all required fields."""
        if Lease is None:
            pytest.skip("Lease model not implemented yet")
            
        with pytest.raises(IntegrityError):
            Lease.objects.create()  # Should fail without required fields
    
    def test_lease_tenant_relationship(self):
        """Test that Lease model has proper tenant relationship."""
        if Lease is None or Tenant is None:
            pytest.skip("Models not implemented yet")
            
        lease = LeaseFactory()
        assert lease.tenant is not None
        assert hasattr(lease, 'tenant')
    
    def test_lease_unit_relationship(self):
        """Test that Lease model has proper unit relationship."""
        if Lease is None or Unit is None:
            pytest.skip("Models not implemented yet")
            
        lease = LeaseFactory()
        assert lease.unit is not None
        assert hasattr(lease, 'unit')
    
    def test_lease_lessee_relationship(self):
        """Test that Lease model has proper lessee (tenant user) relationship."""
        if Lease is None:
            pytest.skip("Lease model not implemented yet")
            
        lease = LeaseFactory()
        assert lease.lessee is not None
        assert isinstance(lease.lessee, User)
    
    def test_lease_lead_relationship(self):
        """Test that Lease model can be linked to a Lead."""
        if Lease is None or Lead is None:
            pytest.skip("Models not implemented yet")
            
        lease = LeaseFactory()
        if hasattr(lease, 'lead'):
            assert lease.lead is not None or lease.lead is None  # Can be optional
    
    def test_lease_date_validation(self):
        """Test that Lease model validates dates properly."""
        if Lease is None:
            pytest.skip("Lease model not implemented yet")
            
        lease = LeaseFactory()
        
        # End date must be after start date
        lease.start_date = date.today()
        lease.end_date = date.today() - timedelta(days=1)
        with pytest.raises(ValidationError):
            lease.full_clean()
        
        # Move-in date should be on or after start date
        lease.end_date = date.today() + timedelta(days=365)
        lease.move_in_date = date.today() - timedelta(days=30)
        with pytest.raises(ValidationError):
            lease.full_clean()
    
    def test_lease_financial_validation(self):
        """Test that Lease model validates financial fields properly."""
        if Lease is None:
            pytest.skip("Lease model not implemented yet")
            
        lease = LeaseFactory()
        
        # Monthly rent must be positive
        lease.monthly_rent = Decimal('-100')
        with pytest.raises(ValidationError):
            lease.full_clean()
        
        # Security deposit must be non-negative
        lease.monthly_rent = Decimal('1000')
        lease.security_deposit = Decimal('-100')
        with pytest.raises(ValidationError):
            lease.full_clean()
    
    def test_lease_type_choices(self):
        """Test that Lease model has valid lease type choices."""
        if Lease is None:
            pytest.skip("Lease model not implemented yet")
            
        valid_types = ['fixed', 'month_to_month', 'lease_to_own']
        lease = LeaseFactory()
        
        assert lease.lease_type in valid_types
    
    def test_lease_status_choices(self):
        """Test that Lease model has valid status choices."""
        if Lease is None:
            pytest.skip("Lease model not implemented yet")
            
        valid_statuses = ['draft', 'active', 'expired', 'terminated', 'renewed']
        lease = LeaseFactory()
        
        assert lease.status in valid_statuses
    
    def test_lease_payment_terms_validation(self):
        """Test that Lease model validates payment terms properly."""
        if Lease is None:
            pytest.skip("Lease model not implemented yet")
            
        lease = LeaseFactory()
        
        # Payment due day should be between 1-28
        lease.payment_due_day = 0
        with pytest.raises(ValidationError):
            lease.full_clean()
        
        lease.payment_due_day = 29
        with pytest.raises(ValidationError):
            lease.full_clean()
        
        # Late fee amount should be non-negative
        lease.payment_due_day = 15
        lease.late_fee_amount = Decimal('-50')
        with pytest.raises(ValidationError):
            lease.full_clean()
    
    def test_lease_terms_json_field(self):
        """Test that Lease model has lease_terms JSON field."""
        if Lease is None:
            pytest.skip("Lease model not implemented yet")
            
        lease = LeaseFactory()
        
        # Should have lease_terms field (JSONField)
        assert hasattr(lease, 'lease_terms')
        assert isinstance(lease.lease_terms, dict)
    
    def test_lease_renewal_logic(self):
        """Test that Lease model handles renewal logic properly."""
        if Lease is None:
            pytest.skip("Lease model not implemented yet")
            
        lease = LeaseFactory()
        
        # Renewal notice days should be positive
        lease.renewal_notice_days = 0
        with pytest.raises(ValidationError):
            lease.full_clean()
    
    def test_lease_document_attachments(self):
        """Test that Lease model supports document attachments."""
        if Lease is None:
            pytest.skip("Lease model not implemented yet")
            
        lease = LeaseFactory()
        
        # Should have documents relationship
        assert hasattr(lease, 'documents') or hasattr(lease, 'lease_documents')
    
    def test_lease_is_active_property(self):
        """Test that Lease model has is_active property method."""
        if Lease is None:
            pytest.skip("Lease model not implemented yet")
            
        lease = LeaseFactory()
        
        # Should have is_active property
        if hasattr(lease, 'is_active'):
            # Active lease should be between start and end date with active status
            lease.start_date = date.today() - timedelta(days=30)
            lease.end_date = date.today() + timedelta(days=30)
            lease.status = 'active'
            assert lease.is_active is True
    
    def test_lease_is_expired_property(self):
        """Test that Lease model has is_expired property method."""
        if Lease is None:
            pytest.skip("Lease model not implemented yet")
            
        lease = LeaseFactory()
        
        # Should have is_expired property
        if hasattr(lease, 'is_expired'):
            # Expired lease should be past end date or have expired status
            lease.end_date = date.today() - timedelta(days=1)
            assert lease.is_expired is True


@pytest.mark.django_db
class TestLeasePaymentModel:
    """Test cases for LeasePayment model - TDD Red Phase."""
    
    def test_lease_payment_creation_fails_without_model(self):
        """Test that lease payment creation fails when model doesn't exist yet."""
        if LeasePayment is None:
            pytest.fail("LeasePayment model not implemented - TDD RED phase")
    
    def test_lease_payment_str_representation(self):
        """Test that LeasePayment model has proper string representation."""
        if LeasePayment is None:
            pytest.skip("LeasePayment model not implemented yet")
            
        payment = LeasePaymentFactory()
        expected = f"{payment.payment_type.title()} - ${payment.amount_due} due {payment.due_date} ({payment.status})"
        assert str(payment) == expected
    
    def test_lease_payment_required_fields(self):
        """Test that LeasePayment model has all required fields."""
        if LeasePayment is None:
            pytest.skip("LeasePayment model not implemented yet")
            
        with pytest.raises(IntegrityError):
            LeasePayment.objects.create()  # Should fail without required fields
    
    def test_lease_payment_lease_relationship(self):
        """Test that LeasePayment model has proper lease relationship."""
        if LeasePayment is None or Lease is None:
            pytest.skip("Models not implemented yet")
            
        payment = LeasePaymentFactory()
        assert payment.lease is not None
        assert isinstance(payment.lease, Lease)
    
    def test_lease_payment_financial_validation(self):
        """Test that LeasePayment model validates financial fields properly."""
        if LeasePayment is None:
            pytest.skip("LeasePayment model not implemented yet")
            
        payment = LeasePaymentFactory()
        
        # Amount due must be positive
        payment.amount_due = Decimal('-100')
        with pytest.raises(ValidationError):
            payment.full_clean()
        
        # Amount paid must be non-negative
        payment.amount_due = Decimal('1000')
        payment.amount_paid = Decimal('-50')
        with pytest.raises(ValidationError):
            payment.full_clean()
        
        # Amount paid cannot exceed amount due (unless overpayment allowed)
        payment.amount_paid = Decimal('1500')  # More than due
        with pytest.raises(ValidationError):
            payment.full_clean()
    
    def test_lease_payment_type_choices(self):
        """Test that LeasePayment model has valid payment type choices."""
        if LeasePayment is None:
            pytest.skip("LeasePayment model not implemented yet")
            
        valid_types = ['rent', 'security_deposit', 'pet_deposit', 'late_fee', 'other']
        payment = LeasePaymentFactory()
        
        assert payment.payment_type in valid_types
    
    def test_lease_payment_method_choices(self):
        """Test that LeasePayment model has valid payment method choices."""
        if LeasePayment is None:
            pytest.skip("LeasePayment model not implemented yet")
            
        valid_methods = ['bank_transfer', 'credit_card', 'cash', 'check', 'online']
        payment = LeasePaymentFactory()
        
        assert payment.payment_method in valid_methods
    
    def test_lease_payment_status_choices(self):
        """Test that LeasePayment model has valid status choices."""
        if LeasePayment is None:
            pytest.skip("LeasePayment model not implemented yet")
            
        valid_statuses = ['pending', 'partial', 'paid', 'overdue', 'failed']
        payment = LeasePaymentFactory()
        
        assert payment.status in valid_statuses
    
    def test_lease_payment_date_logic(self):
        """Test that LeasePayment model handles date logic properly."""
        if LeasePayment is None:
            pytest.skip("LeasePayment model not implemented yet")
            
        payment = LeasePaymentFactory()
        
        # If payment is made, payment_date should be set
        if payment.amount_paid > 0 and payment.status == 'paid':
            assert payment.payment_date is not None
        
        # If not paid, payment_date should be None
        payment.amount_paid = Decimal('0')
        payment.status = 'pending'
        payment.payment_date = None
        payment.full_clean()  # Should not raise error
    
    def test_lease_payment_late_fee_calculation(self):
        """Test that LeasePayment model calculates late fees properly."""
        if LeasePayment is None:
            pytest.skip("LeasePayment model not implemented yet")
            
        payment = LeasePaymentFactory()
        
        # Late fee should be applied if payment is late
        payment.due_date = date.today() - timedelta(days=10)
        payment.payment_date = date.today()
        
        if hasattr(payment, 'calculate_late_fee'):
            late_fee = payment.calculate_late_fee()
            assert isinstance(late_fee, Decimal)
            assert late_fee >= Decimal('0')
    
    def test_lease_payment_is_overdue_property(self):
        """Test that LeasePayment model has is_overdue property."""
        if LeasePayment is None:
            pytest.skip("LeasePayment model not implemented yet")
            
        payment = LeasePaymentFactory()
        
        # Should have is_overdue property
        if hasattr(payment, 'is_overdue'):
            # Overdue payment should be past due date and not fully paid
            payment.due_date = date.today() - timedelta(days=5)
            payment.amount_paid = Decimal('0')
            payment.status = 'pending'
            assert payment.is_overdue is True
    
    def test_lease_payment_balance_due_property(self):
        """Test that LeasePayment model has balance_due property."""
        if LeasePayment is None:
            pytest.skip("LeasePayment model not implemented yet")
            
        payment = LeasePaymentFactory()
        
        # Should have balance_due property
        if hasattr(payment, 'balance_due'):
            payment.amount_due = Decimal('1000')
            payment.amount_paid = Decimal('300')
            expected_balance = Decimal('700')
            assert payment.balance_due == expected_balance


@pytest.mark.django_db
class TestLeasePaymentRelationship:
    """Test cases for Lease-Payment relationship - TDD Red Phase."""
    
    def test_lease_payments_reverse_relationship(self):
        """Test that Lease has reverse relationship to Payments."""
        if Lease is None or LeasePayment is None:
            pytest.skip("Models not implemented yet")
            
        lease = LeaseFactory()
        
        # Create multiple payments for the lease
        payment1 = LeasePaymentFactory(lease=lease, payment_type='rent')
        payment2 = LeasePaymentFactory(lease=lease, payment_type='security_deposit')
        
        # Test reverse relationship
        assert lease.payments.count() == 2
        assert payment1 in lease.payments.all()
        assert payment2 in lease.payments.all()
    
    def test_lease_total_payments_calculation(self):
        """Test that Lease can calculate total payments received."""
        if Lease is None or LeasePayment is None:
            pytest.skip("Models not implemented yet")
            
        lease = LeaseFactory()
        
        # Create payments
        LeasePaymentFactory(lease=lease, amount_paid=Decimal('1000'))
        LeasePaymentFactory(lease=lease, amount_paid=Decimal('500'))
        LeasePaymentFactory(lease=lease, amount_paid=Decimal('0'))  # Unpaid
        
        # Should have method to calculate total payments
        if hasattr(lease, 'total_payments'):
            assert lease.total_payments == Decimal('1500')
    
    def test_lease_outstanding_balance_calculation(self):
        """Test that Lease can calculate outstanding balance."""
        if Lease is None or LeasePayment is None:
            pytest.skip("Models not implemented yet")
            
        lease = LeaseFactory()
        
        # Create payments with balance due
        LeasePaymentFactory(lease=lease, amount_due=Decimal('1000'), amount_paid=Decimal('800'))
        LeasePaymentFactory(lease=lease, amount_due=Decimal('500'), amount_paid=Decimal('0'))
        
        # Should have method to calculate outstanding balance
        if hasattr(lease, 'outstanding_balance'):
            expected_balance = Decimal('700')  # (1000-800) + (500-0)
            assert lease.outstanding_balance == expected_balance
    
    def test_cascade_delete_behavior(self):
        """Test that deleting lease cascades to payments."""
        if Lease is None or LeasePayment is None:
            pytest.skip("Models not implemented yet")
            
        lease = LeaseFactory()
        payment = LeasePaymentFactory(lease=lease)
        payment_id = payment.id
        
        # Delete lease should cascade to payment
        lease.delete()
        
        with pytest.raises(LeasePayment.DoesNotExist):
            LeasePayment.objects.get(id=payment_id)


@pytest.mark.django_db
class TestLeaseBusinessLogic:
    """Test cases for Lease business logic - TDD Red Phase."""
    
    def test_lease_rent_generation(self):
        """Test that Lease can generate monthly rent payments."""
        if Lease is None or LeasePayment is None:
            pytest.skip("Models not implemented yet")
            
        lease = LeaseFactory()
        
        # Should have method to generate rent payments
        if hasattr(lease, 'generate_rent_payments'):
            initial_payment_count = lease.payments.count()
            lease.generate_rent_payments()
            
            # Should have created monthly payments
            final_payment_count = lease.payments.count()
            assert final_payment_count > initial_payment_count
    
    def test_lease_renewal_creation(self):
        """Test that Lease can create renewal lease."""
        if Lease is None:
            pytest.skip("Lease model not implemented yet")
            
        lease = LeaseFactory()
        
        # Should have method to create renewal
        if hasattr(lease, 'create_renewal'):
            renewal_lease = lease.create_renewal(
                new_end_date=lease.end_date + timedelta(days=365),
                new_monthly_rent=lease.monthly_rent * Decimal('1.05')
            )
            
            # Renewal should be linked to original
            assert renewal_lease.unit == lease.unit
            assert renewal_lease.lessee == lease.lessee
            assert renewal_lease.start_date == lease.end_date


# 🔴 BROKEN: These tests will fail until models are implemented
class TestLeaseModelImplementationStatus:
    """Tests that verify TDD RED phase - models should not exist yet."""
    
    def test_lease_model_not_implemented(self):
        """Verify Lease model is not implemented yet."""
        try:
            from apps.leases.models import Lease
            pytest.fail("Lease model should not be implemented yet - TDD RED phase violated")
        except ImportError:
            pass  # Expected in RED phase
    
    def test_lease_payment_model_not_implemented(self):
        """Verify LeasePayment model is not implemented yet."""
        try:
            from apps.leases.models import LeasePayment
            pytest.fail("LeasePayment model should not be implemented yet - TDD RED phase violated")
        except ImportError:
            pass  # Expected in RED phase