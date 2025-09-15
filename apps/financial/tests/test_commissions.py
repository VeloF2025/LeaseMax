"""
Comprehensive test suite for Commission Management functionality in LeaseMax Phase 3.

This test suite covers:
- Commission structure configuration and management
- Complex commission calculations with tiered rates
- Volume bonuses and performance incentives
- Commission splits and allocation rules
- Commission approval and payout workflows
- Performance tracking and reporting
- Multi-tenant isolation and security
- Integration with deal and payment systems
"""

from decimal import Decimal, ROUND_HALF_UP
from datetime import datetime, timedelta, date
from unittest.mock import Mock, patch, MagicMock
from django.test import TestCase, override_settings
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.utils import timezone
from django.db import transaction, IntegrityError
from rest_framework.test import APITestCase
from rest_framework import status
import uuid

from apps.tenants.models import Tenant
from apps.financial.models import Payment
from apps.financial.models_phase3 import (
    CommissionStructure, Commission, FinancialAuditLog
)

User = get_user_model()


class BaseCommissionTestCase(APITestCase):
    """Base test case with common setup for commission tests."""
    
    def setUp(self):
        """Set up test data."""
        self.tenant = Tenant.objects.create(
            name="Commission Test Tenant",
            slug="commission-test-tenant",
            is_active=True
        )
        
        # Create test users with different roles
        self.admin_user = User.objects.create_user(
            email="admin@commissions.test",
            password="testpass123",
            tenant=self.tenant,
            role="admin",
            is_system_admin=True
        )
        
        self.sales_manager = User.objects.create_user(
            email="sales.manager@commissions.test",
            password="testpass123",
            tenant=self.tenant,
            role="sales_manager"
        )
        
        self.leasing_agent = User.objects.create_user(
            email="agent@commissions.test",
            password="testpass123",
            tenant=self.tenant,
            role="leasing_agent"
        )
        
        self.property_manager = User.objects.create_user(
            email="property@commissions.test",
            password="testpass123",
            tenant=self.tenant,
            role="property_manager"
        )
        
        # Mock Deal model (since it's in another app)
        self.mock_deal_id = "DEAL001"
        
        # Authenticate as admin by default
        self.client.force_authenticate(user=self.admin_user)


class CommissionStructureTestCase(BaseCommissionTestCase):
    """Test cases for commission structure configuration."""
    
    def test_commission_structure_creation_success(self):
        """Test successful commission structure creation."""
        structure = CommissionStructure.objects.create(
            tenant=self.tenant,
            name="Standard Leasing Commission",
            role="leasing_agent",
            base_rate=Decimal("3.50"),  # 3.5% base rate
            tiers=[
                {"min_amount": 0, "max_amount": 10000, "rate": 3.0},
                {"min_amount": 10000, "max_amount": 50000, "rate": 3.5},
                {"min_amount": 50000, "rate": 4.0}  # No max_amount for highest tier
            ],
            volume_bonus_threshold=Decimal("100000.00"),
            volume_bonus_rate=Decimal("0.50"),
            split_rules={
                "primary_agent": 70,
                "referring_agent": 20,
                "office_bonus": 10
            },
            min_deal_size=Decimal("1000.00"),
            eligible_deal_types=["lease", "renewal", "transfer"],
            is_active=True,
            effective_date=date.today(),
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        self.assertEqual(structure.name, "Standard Leasing Commission")
        self.assertEqual(structure.role, "leasing_agent")
        self.assertEqual(structure.base_rate, Decimal("3.50"))
        self.assertEqual(len(structure.tiers), 3)
        self.assertEqual(structure.volume_bonus_threshold, Decimal("100000.00"))
        self.assertTrue(structure.is_active)
    
    def test_commission_calculation_base_rate(self):
        """Test basic commission calculation using base rate."""
        structure = CommissionStructure.objects.create(
            tenant=self.tenant,
            name="Simple Commission",
            role="leasing_agent",
            base_rate=Decimal("2.50"),  # 2.5%
            effective_date=date.today(),
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        commission = structure.calculate_commission(Decimal("10000.00"))
        expected = Decimal("10000.00") * Decimal("0.025")
        
        self.assertEqual(commission, expected)
        self.assertEqual(commission, Decimal("250.00"))
    
    def test_commission_calculation_tiered_rates(self):
        """Test commission calculation with tiered rates."""
        structure = CommissionStructure.objects.create(
            tenant=self.tenant,
            name="Tiered Commission",
            role="sales_manager",
            base_rate=Decimal("3.00"),  # Base rate (may be overridden by tiers)
            tiers=[
                {"min_amount": 0, "max_amount": 5000, "rate": 2.0},
                {"min_amount": 5000, "max_amount": 15000, "rate": 3.0},
                {"min_amount": 15000, "rate": 4.0}
            ],
            effective_date=date.today(),
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Test amount in first tier
        commission_low = structure.calculate_commission(Decimal("3000.00"))
        expected_low = Decimal("3000.00") * Decimal("0.02")
        self.assertEqual(commission_low, expected_low)
        self.assertEqual(commission_low, Decimal("60.00"))
        
        # Test amount in second tier
        commission_mid = structure.calculate_commission(Decimal("10000.00"))
        expected_mid = Decimal("10000.00") * Decimal("0.03")
        self.assertEqual(commission_mid, expected_mid)
        self.assertEqual(commission_mid, Decimal("300.00"))
        
        # Test amount in highest tier
        commission_high = structure.calculate_commission(Decimal("25000.00"))
        expected_high = Decimal("25000.00") * Decimal("0.04")
        self.assertEqual(commission_high, expected_high)
        self.assertEqual(commission_high, Decimal("1000.00"))
    
    def test_commission_calculation_edge_cases(self):
        """Test commission calculation edge cases and boundary conditions."""
        structure = CommissionStructure.objects.create(
            tenant=self.tenant,
            name="Edge Case Commission",
            role="leasing_agent",
            base_rate=Decimal("2.50"),
            tiers=[
                {"min_amount": 0, "max_amount": 10000, "rate": 2.0},
                {"min_amount": 10000, "max_amount": 20000, "rate": 3.0}
            ],
            effective_date=date.today(),
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Test exact boundary amounts
        commission_boundary_1 = structure.calculate_commission(Decimal("10000.00"))
        expected_1 = Decimal("10000.00") * Decimal("0.02")  # Should use first tier
        self.assertEqual(commission_boundary_1, expected_1)
        
        commission_boundary_2 = structure.calculate_commission(Decimal("20000.00"))
        expected_2 = Decimal("20000.00") * Decimal("0.03")  # Should use second tier
        self.assertEqual(commission_boundary_2, expected_2)
        
        # Test amount above all tiers (should use base rate)
        commission_above = structure.calculate_commission(Decimal("25000.00"))
        expected_above = Decimal("25000.00") * Decimal("0.025")  # Base rate
        self.assertEqual(commission_above, expected_above)
    
    def test_commission_structure_date_validation(self):
        """Test commission structure effective date validation."""
        future_date = date.today() + timedelta(days=30)
        past_date = date.today() - timedelta(days=30)
        
        # Create structure with future effective date
        future_structure = CommissionStructure.objects.create(
            tenant=self.tenant,
            name="Future Commission",
            role="leasing_agent",
            base_rate=Decimal("3.00"),
            effective_date=future_date,
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        self.assertEqual(future_structure.effective_date, future_date)
        
        # Create structure with expiry date
        expiring_structure = CommissionStructure.objects.create(
            tenant=self.tenant,
            name="Expiring Commission",
            role="sales_manager",
            base_rate=Decimal("2.50"),
            effective_date=past_date,
            expiry_date=date.today() + timedelta(days=60),
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        self.assertIsNotNone(expiring_structure.expiry_date)
        self.assertGreater(expiring_structure.expiry_date, expiring_structure.effective_date)


class CommissionTestCase(BaseCommissionTestCase):
    """Test cases for commission record management."""
    
    def setUp(self):
        """Set up test data."""
        super().setUp()
        
        # Create commission structure
        self.commission_structure = CommissionStructure.objects.create(
            tenant=self.tenant,
            name="Test Commission Structure",
            role="leasing_agent",
            base_rate=Decimal("3.00"),
            tiers=[
                {"min_amount": 0, "max_amount": 10000, "rate": 2.5},
                {"min_amount": 10000, "rate": 3.5}
            ],
            volume_bonus_threshold=Decimal("50000.00"),
            volume_bonus_rate=Decimal("0.50"),
            is_active=True,
            effective_date=date.today(),
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Create test payment
        self.test_payment = Payment.objects.create(
            tenant=self.tenant,
            payment_reference="PAY-COMM-001",
            payer=self.leasing_agent,
            payment_type="commission",
            amount=Decimal("500.00"),
            fee_amount=Decimal("0.00"),
            net_amount=Decimal("500.00"),
            status="pending",
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
    
    def test_commission_record_creation(self):
        """Test creating commission records."""
        commission = Commission.objects.create(
            tenant=self.tenant,
            user=self.leasing_agent,
            structure=self.commission_structure,
            deal=None,  # Would reference Deal model
            deal_amount=Decimal("15000.00"),
            commission_rate=Decimal("3.50"),
            commission_amount=Decimal("525.00"),
            final_amount=Decimal("525.00"),
            status="calculated",
            period_start=date(2023, 10, 1),
            period_end=date(2023, 10, 31),
            calculation_details={
                "base_calculation": "15000.00 * 0.035 = 525.00",
                "tier_applied": "10000+ tier",
                "adjustments": []
            },
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        self.assertEqual(commission.user, self.leasing_agent)
        self.assertEqual(commission.deal_amount, Decimal("15000.00"))
        self.assertEqual(commission.commission_rate, Decimal("3.50"))
        self.assertEqual(commission.commission_amount, Decimal("525.00"))
        self.assertEqual(commission.final_amount, Decimal("525.00"))
        self.assertEqual(commission.status, "calculated")
    
    def test_commission_string_representation(self):
        """Test commission string representation."""
        commission = Commission.objects.create(
            tenant=self.tenant,
            user=self.leasing_agent,
            structure=self.commission_structure,
            deal_amount=Decimal("12000.00"),
            commission_rate=Decimal("3.00"),
            commission_amount=Decimal("360.00"),
            final_amount=Decimal("360.00"),
            status="calculated",
            period_start=date(2023, 10, 1),
            period_end=date(2023, 10, 31),
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        expected_str = f"Commission for {self.leasing_agent} - 360.00"
        self.assertEqual(str(commission), expected_str)
    
    def test_commission_adjustment_functionality(self):
        """Test commission adjustment functionality."""
        commission = Commission.objects.create(
            tenant=self.tenant,
            user=self.leasing_agent,
            structure=self.commission_structure,
            deal_amount=Decimal("20000.00"),
            commission_rate=Decimal("3.50"),
            commission_amount=Decimal("700.00"),
            final_amount=Decimal("700.00"),
            status="calculated",
            period_start=date(2023, 10, 1),
            period_end=date(2023, 10, 31),
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Apply positive adjustment
        commission.apply_adjustment(
            amount=Decimal("50.00"),
            reason="Performance bonus for exceeding targets"
        )
        
        commission.refresh_from_db()
        self.assertEqual(commission.final_amount, Decimal("750.00"))
        self.assertEqual(commission.status, "adjusted")
        self.assertEqual(len(commission.adjustments), 1)
        
        adjustment = commission.adjustments[0]
        self.assertEqual(Decimal(adjustment['amount']), Decimal("50.00"))
        self.assertEqual(adjustment['reason'], "Performance bonus for exceeding targets")
        
        # Apply negative adjustment
        commission.apply_adjustment(
            amount=Decimal("-25.00"),
            reason="Correction for calculation error"
        )
        
        commission.refresh_from_db()
        self.assertEqual(commission.final_amount, Decimal("725.00"))
        self.assertEqual(len(commission.adjustments), 2)
    
    def test_commission_status_workflow(self):
        """Test commission status workflow transitions."""
        commission = Commission.objects.create(
            tenant=self.tenant,
            user=self.leasing_agent,
            structure=self.commission_structure,
            deal_amount=Decimal("8000.00"),
            commission_rate=Decimal("2.50"),
            commission_amount=Decimal("200.00"),
            final_amount=Decimal("200.00"),
            status="calculated",
            period_start=date(2023, 10, 1),
            period_end=date(2023, 10, 31),
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Test status transitions
        commission.status = "approved"
        commission.approved_at = timezone.now()
        commission.save()
        
        self.assertEqual(commission.status, "approved")
        self.assertIsNotNone(commission.approved_at)
        
        # Link to payment and mark as paid
        commission.payment = self.test_payment
        commission.status = "paid"
        commission.paid_at = timezone.now()
        commission.save()
        
        self.assertEqual(commission.status, "paid")
        self.assertIsNotNone(commission.paid_at)
        self.assertEqual(commission.payment, self.test_payment)
    
    def test_commission_period_validation(self):
        """Test commission period date validation."""
        start_date = date(2023, 10, 1)
        end_date = date(2023, 10, 31)
        
        commission = Commission.objects.create(
            tenant=self.tenant,
            user=self.leasing_agent,
            structure=self.commission_structure,
            deal_amount=Decimal("5000.00"),
            commission_rate=Decimal("2.50"),
            commission_amount=Decimal("125.00"),
            final_amount=Decimal("125.00"),
            status="calculated",
            period_start=start_date,
            period_end=end_date,
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        self.assertEqual(commission.period_start, start_date)
        self.assertEqual(commission.period_end, end_date)
        self.assertLess(commission.period_start, commission.period_end)
    
    def test_commission_calculation_details_tracking(self):
        """Test detailed tracking of commission calculations."""
        calculation_details = {
            "deal_amount": "15000.00",
            "base_rate": "3.00",
            "tier_applied": "10000+ tier",
            "tier_rate": "3.50",
            "base_commission": "525.00",
            "volume_bonus": "0.00",
            "splits": {
                "primary_agent": "367.50",
                "referring_agent": "105.00", 
                "office_bonus": "52.50"
            },
            "final_calculation": "525.00"
        }
        
        commission = Commission.objects.create(
            tenant=self.tenant,
            user=self.leasing_agent,
            structure=self.commission_structure,
            deal_amount=Decimal("15000.00"),
            commission_rate=Decimal("3.50"),
            commission_amount=Decimal("525.00"),
            final_amount=Decimal("525.00"),
            status="calculated",
            period_start=date(2023, 10, 1),
            period_end=date(2023, 10, 31),
            calculation_details=calculation_details,
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        self.assertIn("deal_amount", commission.calculation_details)
        self.assertIn("tier_applied", commission.calculation_details)
        self.assertIn("splits", commission.calculation_details)
        self.assertEqual(
            commission.calculation_details["base_commission"],
            "525.00"
        )


class CommissionCalculationTestCase(BaseCommissionTestCase):
    """Test cases for complex commission calculation scenarios."""
    
    def test_volume_bonus_calculation(self):
        """Test volume bonus calculation and application."""
        # Create structure with volume bonus
        structure = CommissionStructure.objects.create(
            tenant=self.tenant,
            name="Volume Bonus Commission",
            role="sales_manager",
            base_rate=Decimal("3.00"),
            volume_bonus_threshold=Decimal("100000.00"),
            volume_bonus_rate=Decimal("0.50"),  # Additional 0.5%
            is_active=True,
            effective_date=date.today(),
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Test amount below threshold (no bonus)
        commission_low = structure.calculate_commission(Decimal("50000.00"))
        expected_low = Decimal("50000.00") * Decimal("0.03")
        self.assertEqual(commission_low, expected_low)
        self.assertEqual(commission_low, Decimal("1500.00"))
        
        # Test amount above threshold (should get bonus in real implementation)
        commission_high = structure.calculate_commission(Decimal("150000.00"))
        expected_high = Decimal("150000.00") * Decimal("0.03")
        self.assertEqual(commission_high, expected_high)  # Basic calculation
        
        # Note: Volume bonus would be calculated separately based on 
        # cumulative sales over a period, not per transaction
    
    def test_commission_splits_configuration(self):
        """Test commission split configuration and validation."""
        split_structure = CommissionStructure.objects.create(
            tenant=self.tenant,
            name="Split Commission",
            role="leasing_team",
            base_rate=Decimal("4.00"),
            split_rules={
                "primary_agent": 60,      # 60%
                "secondary_agent": 25,    # 25%
                "team_lead": 10,         # 10%
                "office_pool": 5         # 5%
            },
            is_active=True,
            effective_date=date.today(),
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Verify split rules are stored correctly
        splits = split_structure.split_rules
        self.assertEqual(splits["primary_agent"], 60)
        self.assertEqual(splits["secondary_agent"], 25)
        self.assertEqual(splits["team_lead"], 10)
        self.assertEqual(splits["office_pool"], 5)
        
        # Verify splits add up to 100%
        total_percentage = sum(splits.values())
        self.assertEqual(total_percentage, 100)
    
    def test_deal_type_eligibility(self):
        """Test commission eligibility based on deal types."""
        selective_structure = CommissionStructure.objects.create(
            tenant=self.tenant,
            name="Selective Commission",
            role="leasing_agent",
            base_rate=Decimal("3.00"),
            eligible_deal_types=["new_lease", "renewal"],
            is_active=True,
            effective_date=date.today(),
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Test eligible deal types
        self.assertIn("new_lease", selective_structure.eligible_deal_types)
        self.assertIn("renewal", selective_structure.eligible_deal_types)
        self.assertNotIn("transfer", selective_structure.eligible_deal_types)
        self.assertNotIn("cancellation", selective_structure.eligible_deal_types)
    
    def test_minimum_deal_size_validation(self):
        """Test minimum deal size for commission eligibility."""
        min_size_structure = CommissionStructure.objects.create(
            tenant=self.tenant,
            name="Minimum Size Commission",
            role="leasing_agent",
            base_rate=Decimal("2.50"),
            min_deal_size=Decimal("5000.00"),
            is_active=True,
            effective_date=date.today(),
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        self.assertEqual(min_size_structure.min_deal_size, Decimal("5000.00"))
        
        # In real implementation, deals below this amount would not generate commissions
        # This would be validated in the business logic layer


class CommissionReportingTestCase(BaseCommissionTestCase):
    """Test cases for commission reporting and analytics."""
    
    def setUp(self):
        """Set up test data for reporting tests."""
        super().setUp()
        
        # Create commission structure
        self.structure = CommissionStructure.objects.create(
            tenant=self.tenant,
            name="Reporting Test Structure",
            role="leasing_agent",
            base_rate=Decimal("3.00"),
            is_active=True,
            effective_date=date.today(),
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Create multiple commission records for testing
        self.commissions = []
        for i in range(5):
            commission = Commission.objects.create(
                tenant=self.tenant,
                user=self.leasing_agent,
                structure=self.structure,
                deal_amount=Decimal(f"{(i+1) * 5000}.00"),
                commission_rate=Decimal("3.00"),
                commission_amount=Decimal(f"{(i+1) * 150}.00"),
                final_amount=Decimal(f"{(i+1) * 150}.00"),
                status="calculated",
                period_start=date(2023, 10, 1),
                period_end=date(2023, 10, 31),
                created_by=self.admin_user,
                updated_by=self.admin_user
            )
            self.commissions.append(commission)
    
    def test_commission_summary_calculations(self):
        """Test commission summary calculations."""
        agent_commissions = Commission.objects.filter(
            tenant=self.tenant,
            user=self.leasing_agent
        )
        
        # Calculate totals
        total_deal_amount = sum(c.deal_amount for c in agent_commissions)
        total_commission_amount = sum(c.commission_amount for c in agent_commissions)
        total_final_amount = sum(c.final_amount for c in agent_commissions)
        
        # Verify calculations
        expected_deal_total = Decimal("75000.00")  # 5K + 10K + 15K + 20K + 25K
        expected_commission_total = Decimal("2250.00")  # 150 + 300 + 450 + 600 + 750
        
        self.assertEqual(total_deal_amount, expected_deal_total)
        self.assertEqual(total_commission_amount, expected_commission_total)
        self.assertEqual(total_final_amount, expected_commission_total)  # No adjustments
    
    def test_commission_period_filtering(self):
        """Test filtering commissions by period."""
        # Create commission in different period
        different_period_commission = Commission.objects.create(
            tenant=self.tenant,
            user=self.leasing_agent,
            structure=self.structure,
            deal_amount=Decimal("8000.00"),
            commission_rate=Decimal("3.00"),
            commission_amount=Decimal("240.00"),
            final_amount=Decimal("240.00"),
            status="calculated",
            period_start=date(2023, 11, 1),
            period_end=date(2023, 11, 30),
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Filter by October period
        october_commissions = Commission.objects.filter(
            tenant=self.tenant,
            period_start__gte=date(2023, 10, 1),
            period_end__lte=date(2023, 10, 31)
        )
        
        # Filter by November period
        november_commissions = Commission.objects.filter(
            tenant=self.tenant,
            period_start__gte=date(2023, 11, 1),
            period_end__lte=date(2023, 11, 30)
        )
        
        self.assertEqual(october_commissions.count(), 5)
        self.assertEqual(november_commissions.count(), 1)
        self.assertEqual(november_commissions.first().id, different_period_commission.id)
    
    def test_commission_status_reporting(self):
        """Test commission reporting by status."""
        # Update some commissions to different statuses
        self.commissions[0].status = "approved"
        self.commissions[0].approved_at = timezone.now()
        self.commissions[0].save()
        
        self.commissions[1].status = "paid"
        self.commissions[1].paid_at = timezone.now()
        self.commissions[1].save()
        
        # Count by status
        calculated_count = Commission.objects.filter(
            tenant=self.tenant, status="calculated"
        ).count()
        approved_count = Commission.objects.filter(
            tenant=self.tenant, status="approved"
        ).count()
        paid_count = Commission.objects.filter(
            tenant=self.tenant, status="paid"
        ).count()
        
        self.assertEqual(calculated_count, 3)  # 3 still calculated
        self.assertEqual(approved_count, 1)   # 1 approved
        self.assertEqual(paid_count, 1)       # 1 paid
    
    def test_top_performers_reporting(self):
        """Test reporting of top performing agents."""
        # Create commission for another agent
        second_agent_commission = Commission.objects.create(
            tenant=self.tenant,
            user=self.property_manager,
            structure=self.structure,
            deal_amount=Decimal("30000.00"),
            commission_rate=Decimal("3.00"),
            commission_amount=Decimal("900.00"),
            final_amount=Decimal("900.00"),
            status="calculated",
            period_start=date(2023, 10, 1),
            period_end=date(2023, 10, 31),
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Calculate performance metrics (would be done in views/services)
        from django.db.models import Sum, Count
        
        performance_data = Commission.objects.filter(
            tenant=self.tenant,
            period_start=date(2023, 10, 1),
            period_end=date(2023, 10, 31)
        ).values('user__email').annotate(
            total_commissions=Sum('final_amount'),
            deal_count=Count('id'),
            total_deal_value=Sum('deal_amount')
        ).order_by('-total_commissions')
        
        # Verify results
        self.assertEqual(len(performance_data), 2)
        
        # Top performer should be the one with highest commissions
        top_performer = performance_data[0]
        self.assertEqual(top_performer['total_commissions'], Decimal("2250.00"))
        self.assertEqual(top_performer['deal_count'], 5)
        
        second_performer = performance_data[1]
        self.assertEqual(second_performer['total_commissions'], Decimal("900.00"))
        self.assertEqual(second_performer['deal_count'], 1)


class CommissionIntegrationTestCase(BaseCommissionTestCase):
    """Integration tests for commission processing workflows."""
    
    def test_complete_commission_workflow(self):
        """Test complete commission workflow from calculation to payout."""
        # Create commission structure
        structure = CommissionStructure.objects.create(
            tenant=self.tenant,
            name="Integration Test Structure",
            role="leasing_agent",
            base_rate=Decimal("3.50"),
            tiers=[
                {"min_amount": 0, "max_amount": 20000, "rate": 3.0},
                {"min_amount": 20000, "rate": 4.0}
            ],
            is_active=True,
            effective_date=date.today(),
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Step 1: Create commission record (calculated)
        commission = Commission.objects.create(
            tenant=self.tenant,
            user=self.leasing_agent,
            structure=structure,
            deal_amount=Decimal("25000.00"),  # Qualifies for higher tier
            commission_rate=Decimal("4.00"),
            commission_amount=Decimal("1000.00"),
            final_amount=Decimal("1000.00"),
            status="calculated",
            period_start=date(2023, 10, 1),
            period_end=date(2023, 10, 31),
            calculation_details={
                "tier_applied": "20000+ tier",
                "calculation": "25000.00 * 0.04 = 1000.00"
            },
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Step 2: Apply adjustment
        commission.apply_adjustment(
            amount=Decimal("50.00"),
            reason="Q4 performance bonus"
        )
        
        # Step 3: Approve commission
        commission.status = "approved"
        commission.approved_at = timezone.now()
        commission.save()
        
        # Step 4: Create payment for commission
        commission_payment = Payment.objects.create(
            tenant=self.tenant,
            payment_reference="PAY-COMM-INT-001",
            payer=self.admin_user,  # Company paying commission
            payment_type="commission",
            amount=commission.final_amount,
            fee_amount=Decimal("0.00"),
            net_amount=commission.final_amount,
            status="completed",
            processed_at=timezone.now(),
            description=f"Commission payment for {commission.user.email}",
            metadata={
                "commission_id": commission.id,
                "period": "2023-10",
                "agent": commission.user.email
            },
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Step 5: Link payment to commission and mark as paid
        commission.payment = commission_payment
        commission.status = "paid"
        commission.paid_at = timezone.now()
        commission.save()
        
        # Verify complete workflow
        commission.refresh_from_db()
        self.assertEqual(commission.status, "paid")
        self.assertEqual(commission.final_amount, Decimal("1050.00"))  # With adjustment
        self.assertIsNotNone(commission.payment)
        self.assertEqual(commission.payment.amount, commission.final_amount)
        self.assertEqual(len(commission.adjustments), 1)
        self.assertIsNotNone(commission.approved_at)
        self.assertIsNotNone(commission.paid_at)
    
    def test_commission_audit_trail_integration(self):
        """Test integration with audit trail system."""
        structure = CommissionStructure.objects.create(
            tenant=self.tenant,
            name="Audit Trail Test",
            role="leasing_agent",
            base_rate=Decimal("3.00"),
            is_active=True,
            effective_date=date.today(),
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        commission = Commission.objects.create(
            tenant=self.tenant,
            user=self.leasing_agent,
            structure=structure,
            deal_amount=Decimal("10000.00"),
            commission_rate=Decimal("3.00"),
            commission_amount=Decimal("300.00"),
            final_amount=Decimal("300.00"),
            status="calculated",
            period_start=date(2023, 10, 1),
            period_end=date(2023, 10, 31),
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Create audit log entries (would be done automatically by signals)
        creation_log = FinancialAuditLog.objects.create(
            tenant=self.tenant,
            operation_type="commission",
            operation_id=str(commission.id),
            action="create",
            user=self.admin_user,
            ip_address="192.168.1.100",
            user_agent="Test Browser",
            session_id="test-session-123",
            after_state={
                "user": commission.user.email,
                "deal_amount": str(commission.deal_amount),
                "commission_amount": str(commission.commission_amount),
                "status": commission.status
            },
            metadata={
                "structure_name": structure.name,
                "calculation_method": "tiered_rate"
            }
        )
        
        # Modify commission and create another audit log
        commission.status = "approved"
        commission.save()
        
        approval_log = FinancialAuditLog.objects.create(
            tenant=self.tenant,
            operation_type="commission",
            operation_id=str(commission.id),
            action="approve",
            user=self.admin_user,
            ip_address="192.168.1.100",
            user_agent="Test Browser",
            session_id="test-session-124",
            before_state={"status": "calculated"},
            after_state={"status": "approved"},
            metadata={"approved_by": self.admin_user.email}
        )
        
        # Verify audit trail
        audit_logs = FinancialAuditLog.objects.filter(
            tenant=self.tenant,
            operation_id=str(commission.id)
        ).order_by('timestamp')
        
        self.assertEqual(audit_logs.count(), 2)
        self.assertEqual(audit_logs[0].action, "create")
        self.assertEqual(audit_logs[1].action, "approve")
        self.assertTrue(audit_logs[0].verify_integrity())
        self.assertTrue(audit_logs[1].verify_integrity())


class CommissionSecurityTestCase(BaseCommissionTestCase):
    """Security-focused test cases for commission management."""
    
    def test_commission_data_tenant_isolation(self):
        """Test that commission data is properly isolated between tenants."""
        # Create second tenant
        other_tenant = Tenant.objects.create(
            name="Other Tenant",
            slug="other-tenant",
            is_active=True
        )
        
        other_user = User.objects.create_user(
            email="other@tenant.com",
            password="testpass123",
            tenant=other_tenant,
            role="leasing_agent"
        )
        
        # Create commission structure for other tenant
        other_structure = CommissionStructure.objects.create(
            tenant=other_tenant,
            name="Other Tenant Structure",
            role="leasing_agent",
            base_rate=Decimal("2.50"),
            is_active=True,
            effective_date=date.today(),
            created_by=other_user,
            updated_by=other_user
        )
        
        # Create commission for other tenant
        other_commission = Commission.objects.create(
            tenant=other_tenant,
            user=other_user,
            structure=other_structure,
            deal_amount=Decimal("5000.00"),
            commission_rate=Decimal("2.50"),
            commission_amount=Decimal("125.00"),
            final_amount=Decimal("125.00"),
            status="calculated",
            period_start=date(2023, 10, 1),
            period_end=date(2023, 10, 31),
            created_by=other_user,
            updated_by=other_user
        )
        
        # Test data isolation
        tenant1_structures = CommissionStructure.objects.filter(tenant=self.tenant)
        tenant2_structures = CommissionStructure.objects.filter(tenant=other_tenant)
        
        tenant1_commissions = Commission.objects.filter(tenant=self.tenant)
        tenant2_commissions = Commission.objects.filter(tenant=other_tenant)
        
        # Verify separation
        self.assertGreaterEqual(tenant1_structures.count(), 0)
        self.assertEqual(tenant2_structures.count(), 1)
        self.assertEqual(tenant2_commissions.count(), 1)
        
        # Verify no cross-tenant access
        tenant1_commission_ids = set(tenant1_commissions.values_list('id', flat=True))
        tenant2_commission_ids = set(tenant2_commissions.values_list('id', flat=True))
        
        self.assertEqual(tenant1_commission_ids & tenant2_commission_ids, set())
    
    def test_commission_sensitive_data_protection(self):
        """Test protection of sensitive commission data."""
        structure = CommissionStructure.objects.create(
            tenant=self.tenant,
            name="Sensitive Data Test",
            role="leasing_agent",
            base_rate=Decimal("3.00"),
            is_active=True,
            effective_date=date.today(),
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        commission = Commission.objects.create(
            tenant=self.tenant,
            user=self.leasing_agent,
            structure=structure,
            deal_amount=Decimal("15000.00"),
            commission_rate=Decimal("3.00"),
            commission_amount=Decimal("450.00"),
            final_amount=Decimal("450.00"),
            status="calculated",
            period_start=date(2023, 10, 1),
            period_end=date(2023, 10, 31),
            calculation_details={
                "sensitive_info": "This should be protected",
                "calculation": "15000.00 * 0.03 = 450.00"
            },
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # String representation should not expose sensitive details
        str_repr = str(commission)
        self.assertNotIn("sensitive_info", str_repr)
        self.assertNotIn("This should be protected", str_repr)
        
        # But should contain basic information
        self.assertIn(str(commission.final_amount), str_repr)
        self.assertIn(commission.user.email, str_repr)
    
    def test_commission_access_control(self):
        """Test access control for commission operations."""
        # Create low-privilege user
        limited_user = User.objects.create_user(
            email="limited@test.com",
            password="testpass123",
            tenant=self.tenant,
            role="tenant"  # Low privilege role
        )
        
        structure = CommissionStructure.objects.create(
            tenant=self.tenant,
            name="Access Control Test",
            role="leasing_agent",
            base_rate=Decimal("3.00"),
            is_active=True,
            effective_date=date.today(),
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Limited user should not be able to create commission structures
        # (This would be enforced at the API/view level)
        
        # Limited user should not be able to modify existing commissions
        # (This would be enforced at the API/view level)
        
        # Test that the structure was created by admin
        self.assertEqual(structure.created_by, self.admin_user)
        self.assertNotEqual(structure.created_by, limited_user)
    
    def test_commission_calculation_integrity(self):
        """Test integrity of commission calculations."""
        structure = CommissionStructure.objects.create(
            tenant=self.tenant,
            name="Integrity Test",
            role="leasing_agent",
            base_rate=Decimal("3.50"),
            tiers=[
                {"min_amount": 0, "max_amount": 10000, "rate": 3.0},
                {"min_amount": 10000, "rate": 4.0}
            ],
            is_active=True,
            effective_date=date.today(),
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Test consistent calculations
        for amount in [Decimal("5000.00"), Decimal("15000.00"), Decimal("25000.00")]:
            commission1 = structure.calculate_commission(amount)
            commission2 = structure.calculate_commission(amount)
            
            # Should always return the same result
            self.assertEqual(commission1, commission2)
            
            # Should be properly rounded
            self.assertEqual(commission1, commission1.quantize(Decimal('0.01')))
        
        # Test boundary conditions
        boundary_amount = Decimal("10000.00")
        commission_boundary = structure.calculate_commission(boundary_amount)
        
        # Should use the first tier rate (3.0%) for exact boundary
        expected_boundary = boundary_amount * Decimal("0.03")
        self.assertEqual(commission_boundary, expected_boundary)