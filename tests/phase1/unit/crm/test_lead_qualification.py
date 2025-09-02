"""
TDD Tests for CRM Lead Qualification Workflow
These tests will FAIL initially as per TDD methodology.
"""

import pytest
from django.test import TestCase
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from rest_framework import status
from rest_framework.test import APIClient
from unittest.mock import patch, Mock
from datetime import datetime, timedelta

User = get_user_model()

@pytest.mark.crm
@pytest.mark.unit
class TestLeadBucketSystem:
    """Test lead bucket/stage system."""
    
    def test_lead_bucket_model_exists(self, db):
        """Test that LeadBucket model is properly defined."""
        try:
            from apps.crm.models import LeadBucket
            assert hasattr(LeadBucket, 'name')
            assert hasattr(LeadBucket, 'description')
            assert hasattr(LeadBucket, 'order')
            assert hasattr(LeadBucket, 'tenant')
            assert hasattr(LeadBucket, 'is_system_bucket')
            assert hasattr(LeadBucket, 'next_buckets')
        except ImportError:
            pytest.fail("LeadBucket model not implemented - TDD test should fail")
    
    def test_default_lead_buckets_creation(self, db, sample_tenant):
        """Test that default lead buckets are created for new tenants."""
        try:
            from apps.crm.services import LeadBucketService
            
            service = LeadBucketService()
            service.create_default_buckets(sample_tenant)
            
            from apps.crm.models import LeadBucket
            buckets = LeadBucket.objects.filter(tenant=sample_tenant, is_system_bucket=True)
            
            expected_buckets = [
                'New Lead',
                'Attempted Contact', 
                'Contact in Future',
                'Contacted',
                'Pre-Qualified',
                'Not Qualified',
                'Junk',
                'Lost'
            ]
            
            assert buckets.count() >= len(expected_buckets)
            bucket_names = [bucket.name for bucket in buckets]
            
            for expected in expected_buckets:
                assert expected in bucket_names
                
        except ImportError:
            pytest.fail("Default lead buckets creation not implemented - TDD test should fail")
    
    def test_lead_bucket_progression_rules(self, db, sample_tenant):
        """Test lead bucket progression rules."""
        try:
            from apps.crm.models import LeadBucket
            from apps.crm.services import LeadBucketService
            
            service = LeadBucketService()
            service.create_default_buckets(sample_tenant)
            
            new_lead_bucket = LeadBucket.objects.get(name='New Lead', tenant=sample_tenant)
            attempted_contact_bucket = LeadBucket.objects.get(name='Attempted Contact', tenant=sample_tenant)
            contacted_bucket = LeadBucket.objects.get(name='Contacted', tenant=sample_tenant)
            
            # Test valid progressions
            valid_next_buckets = service.get_valid_next_buckets(new_lead_bucket)
            assert attempted_contact_bucket in valid_next_buckets
            
            # Test progression from attempted contact
            attempted_next = service.get_valid_next_buckets(attempted_contact_bucket)
            expected_next = ['Contact in Future', 'Contacted', 'Junk', 'Lost']
            
            for expected in expected_next:
                bucket_exists = any(b.name == expected for b in attempted_next)
                assert bucket_exists, f"Expected bucket {expected} not in valid next buckets"
                
        except ImportError:
            pytest.fail("Lead bucket progression rules not implemented - TDD test should fail")
    
    def test_lead_status_tracking(self, db, sample_tenant, sample_lead):
        """Test lead status tracking through buckets."""
        try:
            from apps.crm.models import LeadStatusHistory
            from apps.crm.services import LeadQualificationService
            
            service = LeadQualificationService()
            
            # Move lead through qualification stages
            result = service.move_lead_to_bucket(
                lead=sample_lead,
                new_bucket_name='Attempted Contact',
                user=None,
                notes='First contact attempt'
            )
            
            assert result['success'] is True
            
            # Check status history
            history = LeadStatusHistory.objects.filter(lead=sample_lead)
            assert history.count() >= 1
            
            latest_history = history.latest('created_at')
            assert latest_history.new_status == 'Attempted Contact'
            assert latest_history.notes == 'First contact attempt'
            
        except ImportError:
            pytest.fail("Lead status tracking not implemented - TDD test should fail")
    
    def test_lead_bucket_sla_tracking(self, db, sample_tenant, sample_lead):
        """Test SLA tracking for leads in buckets."""
        try:
            from apps.crm.models import LeadBucket
            from apps.crm.services import LeadSLAService
            
            # Set up bucket with SLA
            new_lead_bucket = LeadBucket.objects.get(name='New Lead', tenant=sample_tenant)
            new_lead_bucket.sla_hours = 24  # 24 hours to respond
            new_lead_bucket.save()
            
            sla_service = LeadSLAService()
            
            # Check SLA status for new lead
            sla_status = sla_service.get_lead_sla_status(sample_lead)
            
            assert 'time_remaining' in sla_status
            assert 'is_overdue' in sla_status
            assert 'sla_hours' in sla_status
            
            # For new lead, should not be overdue yet
            assert sla_status['is_overdue'] is False
            
        except ImportError:
            pytest.fail("Lead bucket SLA tracking not implemented - TDD test should fail")


@pytest.mark.crm
@pytest.mark.unit
class TestLeadQualification:
    """Test lead qualification functionality."""
    
    def test_lead_qualification_service_exists(self):
        """Test that lead qualification service is implemented."""
        try:
            from apps.crm.services import LeadQualificationService
            service = LeadQualificationService()
            assert hasattr(service, 'qualify_lead')
            assert hasattr(service, 'score_lead')
            assert hasattr(service, 'move_lead_to_bucket')
            assert hasattr(service, 'assign_lead_to_user')
        except ImportError:
            pytest.fail("LeadQualificationService not implemented - TDD test should fail")
    
    def test_lead_scoring_algorithm(self, db, sample_tenant):
        """Test lead scoring algorithm."""
        try:
            from apps.crm.services import LeadQualificationService
            from apps.crm.models import Lead
            
            service = LeadQualificationService()
            
            # High-value lead
            high_value_lead = Lead.objects.create(
                tenant=sample_tenant,
                name='High Value Lead',
                email='highvalue@enterprise.com',
                phone='+1234567890',
                property_type='luxury_apartment',
                budget_min=5000,
                budget_max=10000,
                company='Enterprise Corp',
                source='referral'
            )
            
            # Low-value lead
            low_value_lead = Lead.objects.create(
                tenant=sample_tenant,
                name='Low Value Lead',
                email='lowvalue@personal.com',
                property_type='studio',
                budget_min=500,
                budget_max=800,
                source='cold_call'
            )
            
            high_score = service.score_lead(high_value_lead)
            low_score = service.score_lead(low_value_lead)
            
            assert high_score > low_score
            assert high_score >= 70  # High-value leads should score high
            assert low_score <= 40   # Low-value leads should score low
            
        except ImportError:
            pytest.fail("Lead scoring algorithm not implemented - TDD test should fail")
    
    def test_lead_qualification_criteria(self, db, sample_tenant, sample_lead):
        """Test lead qualification criteria evaluation."""
        try:
            from apps.crm.services import LeadQualificationService
            
            service = LeadQualificationService()
            
            # Set up qualification criteria
            qualification_data = {
                'has_budget': True,
                'has_timeline': True,
                'has_authority': False,
                'fits_ideal_profile': True,
                'contact_responsive': True
            }
            
            qualification_result = service.qualify_lead(sample_lead, qualification_data)
            
            assert 'qualified' in qualification_result
            assert 'score' in qualification_result
            assert 'criteria_met' in qualification_result
            assert 'next_actions' in qualification_result
            
            # With 4/5 criteria met, should be qualified
            assert qualification_result['qualified'] is True
            
        except ImportError:
            pytest.fail("Lead qualification criteria not implemented - TDD test should fail")
    
    def test_automatic_lead_routing(self, db, sample_tenant):
        """Test automatic lead routing based on criteria."""
        try:
            from apps.crm.services import LeadQualificationService
            from apps.crm.models import Lead
            
            service = LeadQualificationService()
            
            # Create sales reps with different territories/specialties
            rep_ny = User.objects.create_user(
                username='rep_ny',
                email='repny@test.com',
                password='testpass123',
                tenant=sample_tenant
            )
            rep_ny.profile.territory = 'New York'
            rep_ny.profile.specialties = ['apartments']
            rep_ny.profile.save()
            
            rep_ca = User.objects.create_user(
                username='rep_ca',
                email='repca@test.com', 
                password='testpass123',
                tenant=sample_tenant
            )
            rep_ca.profile.territory = 'California'
            rep_ca.profile.specialties = ['houses']
            rep_ca.profile.save()
            
            # Lead that should go to NY rep
            ny_lead = Lead.objects.create(
                tenant=sample_tenant,
                name='NY Lead',
                email='nylead@example.com',
                location='New York',
                property_type='apartment'
            )
            
            assigned_rep = service.auto_assign_lead(ny_lead)
            assert assigned_rep == rep_ny
            
        except ImportError:
            pytest.fail("Automatic lead routing not implemented - TDD test should fail")
    
    def test_lead_nurturing_workflow(self, db, sample_tenant, sample_lead):
        """Test lead nurturing workflow automation."""
        try:
            from apps.crm.services import LeadNurturingService
            
            service = LeadNurturingService()
            
            # Set up nurturing campaign
            nurturing_result = service.enroll_in_nurturing(
                lead=sample_lead,
                campaign_type='new_lead_welcome',
                trigger='lead_created'
            )
            
            assert nurturing_result['success'] is True
            assert nurturing_result['campaign_id'] is not None
            
            # Check that nurturing tasks were created
            from apps.crm.models import NurturingTask
            tasks = NurturingTask.objects.filter(lead=sample_lead)
            assert tasks.count() > 0
            
            # Should have immediate welcome task
            immediate_tasks = tasks.filter(execute_at__lte=datetime.now())
            assert immediate_tasks.count() >= 1
            
        except ImportError:
            pytest.fail("Lead nurturing workflow not implemented - TDD test should fail")


@pytest.mark.crm
@pytest.mark.unit
class TestShotgunOwnership:
    """Test shotgun ownership system."""
    
    def test_shotgun_ownership_model_exists(self, db):
        """Test that ShotgunOwnership model is properly defined."""
        try:
            from apps.crm.models import ShotgunOwnership
            assert hasattr(ShotgunOwnership, 'lead')
            assert hasattr(ShotgunOwnership, 'owner')
            assert hasattr(ShotgunOwnership, 'claimed_at')
            assert hasattr(ShotgunOwnership, 'expires_at')
            assert hasattr(ShotgunOwnership, 'is_active')
            assert hasattr(ShotgunOwnership, 'tenant')
        except ImportError:
            pytest.fail("ShotgunOwnership model not implemented - TDD test should fail")
    
    def test_lead_claiming_functionality(self, db, sample_tenant, sample_lead):
        """Test one-click lead claiming functionality."""
        try:
            from apps.crm.services import ShotgunService
            
            service = ShotgunService()
            
            # Create sales rep
            sales_rep = User.objects.create_user(
                username='salesrep',
                email='rep@test.com',
                password='testpass123',
                tenant=sample_tenant
            )
            
            # Claim lead
            claim_result = service.claim_lead(sample_lead, sales_rep)
            
            assert claim_result['success'] is True
            assert claim_result['ownership_id'] is not None
            assert claim_result['expires_at'] is not None
            
            # Verify ownership
            from apps.crm.models import ShotgunOwnership
            ownership = ShotgunOwnership.objects.get(lead=sample_lead, is_active=True)
            assert ownership.owner == sales_rep
            assert ownership.lead == sample_lead
            
        except ImportError:
            pytest.fail("Lead claiming functionality not implemented - TDD test should fail")
    
    def test_ownership_expiry(self, db, sample_tenant, sample_lead):
        """Test automatic ownership expiry."""
        try:
            from apps.crm.services import ShotgunService
            from apps.crm.models import ShotgunOwnership
            
            service = ShotgunService()
            
            sales_rep = User.objects.create_user(
                username='temp_rep',
                email='temprep@test.com',
                password='testpass123',
                tenant=sample_tenant
            )
            
            # Claim lead with short expiry
            claim_result = service.claim_lead(
                lead=sample_lead,
                owner=sales_rep,
                expiry_hours=1  # 1 hour expiry
            )
            
            ownership = ShotgunOwnership.objects.get(id=claim_result['ownership_id'])
            
            # Mock time passing
            with patch('django.utils.timezone.now') as mock_now:
                mock_now.return_value = datetime.now() + timedelta(hours=2)
                
                # Check if ownership expired
                is_expired = service.check_ownership_expiry(ownership)
                assert is_expired is True
                
                # Expired ownership should be inactive
                ownership.refresh_from_db()
                assert ownership.is_active is False
                
        except ImportError:
            pytest.fail("Ownership expiry not implemented - TDD test should fail")
    
    def test_ownership_conflict_resolution(self, db, sample_tenant, sample_lead):
        """Test conflict resolution when multiple reps claim same lead."""
        try:
            from apps.crm.services import ShotgunService
            
            service = ShotgunService()
            
            rep1 = User.objects.create_user(
                username='rep1',
                email='rep1@test.com',
                password='testpass123',
                tenant=sample_tenant
            )
            
            rep2 = User.objects.create_user(
                username='rep2',
                email='rep2@test.com',
                password='testpass123',
                tenant=sample_tenant
            )
            
            # First rep claims lead
            claim1 = service.claim_lead(sample_lead, rep1)
            assert claim1['success'] is True
            
            # Second rep tries to claim same lead
            claim2 = service.claim_lead(sample_lead, rep2)
            
            # Should fail or handle conflict appropriately
            if claim2['success'] is False:
                assert 'already_claimed' in claim2.get('error', '').lower()
            else:
                # If it allows override, should document the conflict
                assert 'conflict_resolved' in claim2
                
        except ImportError:
            pytest.fail("Ownership conflict resolution not implemented - TDD test should fail")
    
    def test_ownership_transfer(self, db, sample_tenant, sample_lead):
        """Test ownership transfer functionality."""
        try:
            from apps.crm.services import ShotgunService
            
            service = ShotgunService()
            
            original_owner = User.objects.create_user(
                username='original',
                email='original@test.com',
                password='testpass123',
                tenant=sample_tenant
            )
            
            new_owner = User.objects.create_user(
                username='newowner',
                email='newowner@test.com',
                password='testpass123',
                tenant=sample_tenant
            )
            
            # Original owner claims lead
            service.claim_lead(sample_lead, original_owner)
            
            # Transfer ownership
            transfer_result = service.transfer_ownership(
                lead=sample_lead,
                from_user=original_owner,
                to_user=new_owner,
                reason='Workload redistribution'
            )
            
            assert transfer_result['success'] is True
            
            # Verify transfer
            from apps.crm.models import ShotgunOwnership
            current_ownership = ShotgunOwnership.objects.filter(
                lead=sample_lead,
                is_active=True
            ).first()
            
            assert current_ownership.owner == new_owner
            
        except ImportError:
            pytest.fail("Ownership transfer not implemented - TDD test should fail")
    
    def test_ownership_performance_tracking(self, db, sample_tenant):
        """Test performance tracking for shotgun ownership."""
        try:
            from apps.crm.services import ShotgunService, PerformanceTrackingService
            from apps.crm.models import Lead
            
            shotgun_service = ShotgunService()
            perf_service = PerformanceTrackingService()
            
            sales_rep = User.objects.create_user(
                username='perf_rep',
                email='perfrep@test.com',
                password='testpass123',
                tenant=sample_tenant
            )
            
            # Create multiple leads and have rep claim them
            leads = []
            for i in range(3):
                lead = Lead.objects.create(
                    tenant=sample_tenant,
                    name=f'Performance Lead {i}',
                    email=f'perf{i}@example.com',
                    status='new'
                )
                leads.append(lead)
                shotgun_service.claim_lead(lead, sales_rep)
            
            # Get performance metrics
            metrics = perf_service.get_ownership_metrics(sales_rep)
            
            assert 'total_claims' in metrics
            assert 'active_claims' in metrics
            assert 'claim_success_rate' in metrics
            assert 'average_claim_duration' in metrics
            
            assert metrics['total_claims'] >= 3
            assert metrics['active_claims'] >= 3
            
        except ImportError:
            pytest.fail("Ownership performance tracking not implemented - TDD test should fail")