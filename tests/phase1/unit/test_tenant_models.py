# Phase 1 Unit Tests - Tenant Models
# Test specifications for multi-tenant infrastructure

"""
Test specifications for tenant model functionality including:
- Tenant creation and validation
- Schema isolation and data separation  
- Tenant configuration and customization
- Tenant lifecycle management
"""

import pytest
from django.test import TestCase
from django.db import IntegrityError, transaction
from django.core.exceptions import ValidationError
from unittest.mock import patch, Mock

class TestTenantModel(TestCase):
    """Test tenant creation, validation, and business logic"""
    
    def test_tenant_creation_with_valid_data(self):
        """
        GIVEN: Valid tenant data with required fields
        WHEN: Creating a new tenant
        THEN: Tenant is created successfully with auto-generated schema name
        
        Acceptance Criteria:
        - Tenant ID is auto-generated
        - Schema name follows naming convention (tenant_<clean_name>)
        - Default values are set correctly
        - Tenant is active by default
        - Created timestamp is set
        """
        tenant_data = {
            'name': 'Test Company Ltd',
            'domain': 'testcompany.leasemax.com',
            'subscription_tier': 'professional',
            'primary_contact_email': 'admin@testcompany.com'
        }
        
        tenant = Tenant.objects.create(**tenant_data)
        
        assert tenant.id is not None
        assert tenant.schema_name == 'tenant_test_company_ltd'
        assert tenant.is_active is True
        assert tenant.created_at is not None
        assert tenant.subscription_tier == 'professional'
    
    def test_tenant_schema_name_generation(self):
        """
        GIVEN: Tenant names with various special characters and spaces
        WHEN: Creating tenants
        THEN: Schema names are generated with safe database naming
        
        Test Cases:
        - Spaces converted to underscores
        - Special characters removed
        - Name truncated if too long
        - Duplicate names get unique suffixes
        """
        test_cases = [
            ('ABC Company', 'tenant_abc_company'),
            ('Test & Co.', 'tenant_test_co'),
            ('Very Long Company Name That Exceeds Normal Length', 'tenant_very_long_company_name_that_exc'),
            ('123 Numbers First', 'tenant_123_numbers_first'),
            ('Special!@#$%^&*()Chars', 'tenant_specialchars')
        ]
        
        for company_name, expected_schema in test_cases:
            tenant = Tenant.objects.create(
                name=company_name,
                domain=f'{company_name.lower().replace(" ", "")}.com',
                subscription_tier='starter'
            )
            assert tenant.schema_name == expected_schema
    
    def test_tenant_domain_uniqueness(self):
        """
        GIVEN: An existing tenant with a domain
        WHEN: Creating another tenant with the same domain
        THEN: IntegrityError is raised
        
        Acceptance Criteria:
        - Domain uniqueness enforced at database level
        - Clear error message provided
        - Original tenant remains unchanged
        """
        # Create first tenant
        Tenant.objects.create(
            name='First Company',
            domain='shared-domain.com',
            subscription_tier='professional'
        )
        
        # Attempt to create second tenant with same domain
        with pytest.raises(IntegrityError):
            Tenant.objects.create(
                name='Second Company',
                domain='shared-domain.com',
                subscription_tier='starter'
            )
    
    def test_tenant_deactivation_preserves_data(self):
        """
        GIVEN: An active tenant with associated data
        WHEN: Deactivating the tenant
        THEN: Tenant is marked inactive but data is preserved
        
        Acceptance Criteria:
        - is_active set to False
        - deactivated_at timestamp set
        - Associated data remains accessible
        - Reactivation possible within 30 days
        """
        tenant = Tenant.objects.create(
            name='Test Company',
            domain='test.com',
            subscription_tier='professional'
        )
        
        # Add some associated data
        user = User.objects.create(
            tenant=tenant,
            email='user@test.com',
            username='testuser'
        )
        
        # Deactivate tenant
        tenant.deactivate()
        
        assert tenant.is_active is False
        assert tenant.deactivated_at is not None
        # User should still exist and be associated
        assert User.objects.filter(tenant=tenant).exists()
        assert user.tenant == tenant
    
    def test_tenant_subscription_tier_validation(self):
        """
        GIVEN: Various subscription tier values
        WHEN: Creating or updating tenants
        THEN: Only valid subscription tiers are accepted
        
        Valid Tiers: starter, professional, enterprise
        """
        valid_tiers = ['starter', 'professional', 'enterprise']
        
        for tier in valid_tiers:
            tenant = Tenant.objects.create(
                name=f'Company {tier}',
                domain=f'{tier}.com',
                subscription_tier=tier
            )
            assert tenant.subscription_tier == tier
        
        # Test invalid tier
        with pytest.raises(ValidationError):
            Tenant.objects.create(
                name='Invalid Tier Company',
                domain='invalid.com',
                subscription_tier='premium'  # Invalid tier
            )
    
    def test_tenant_configuration_defaults(self):
        """
        GIVEN: A new tenant without explicit configuration
        WHEN: Tenant is created
        THEN: Default configuration values are applied
        
        Default Configuration:
        - Max users based on subscription tier
        - Default theme settings
        - Basic feature flags
        - Default data retention policies
        """
        tenant = Tenant.objects.create(
            name='Default Config Company',
            domain='defaults.com',
            subscription_tier='professional'
        )
        
        config = tenant.configuration
        
        # Professional tier defaults
        assert config['max_users'] == 25
        assert config['storage_limit_gb'] == 100
        assert config['api_rate_limit'] == 1000
        assert config['features']['advanced_reporting'] is True
        assert config['features']['white_labeling'] is True
        assert config['theme']['primary_color'] == '#1976d2'
    
    @patch('core.services.aws.create_s3_bucket')
    @patch('core.services.database.create_tenant_schema')
    def test_tenant_provisioning_creates_infrastructure(self, mock_schema, mock_s3):
        """
        GIVEN: A new tenant being created
        WHEN: Tenant provisioning is triggered
        THEN: Required infrastructure is created
        
        Infrastructure Components:
        - Database schema
        - S3 storage bucket
        - Redis namespace
        - Initial admin user
        """
        mock_schema.return_value = True
        mock_s3.return_value = {'bucket_name': 'tenant-test-company'}
        
        tenant = Tenant.objects.create(
            name='Test Company',
            domain='test.com',
            subscription_tier='professional'
        )
        
        # Trigger provisioning
        tenant.provision()
        
        # Verify infrastructure creation calls
        mock_schema.assert_called_once_with('tenant_test_company')
        mock_s3.assert_called_once_with(f'leasemax-tenant-{tenant.id}')
        
        # Verify tenant status
        tenant.refresh_from_db()
        assert tenant.provisioning_status == 'completed'
        assert tenant.infrastructure_created is True

class TestTenantIsolation(TestCase):
    """Test data isolation between tenants"""
    
    def setUp(self):
        """Create test tenants for isolation testing"""
        self.tenant_a = Tenant.objects.create(
            name='Company A',
            domain='companya.com',
            subscription_tier='professional'
        )
        self.tenant_b = Tenant.objects.create(
            name='Company B',
            domain='companyb.com',
            subscription_tier='professional'
        )
    
    def test_tenant_data_isolation(self):
        """
        GIVEN: Data created for tenant A
        WHEN: Querying from tenant B context
        THEN: Tenant A data is not accessible
        
        Critical Security Test:
        - Database queries filtered by tenant_id
        - No data leakage between tenants
        - All model operations respect tenant context
        """
        # Create data for tenant A
        with tenant_context(self.tenant_a):
            lead_a = Lead.objects.create(
                name='Lead for Company A',
                email='lead@companya.com',
                tenant=self.tenant_a
            )
        
        # Query from tenant B context
        with tenant_context(self.tenant_b):
            leads = Lead.objects.all()
            assert lead_a not in leads
            assert leads.count() == 0
            
            # Explicit search should also return nothing
            search_results = Lead.objects.filter(email='lead@companya.com')
            assert search_results.count() == 0
    
    def test_tenant_cache_isolation(self):
        """
        GIVEN: Cached data for tenant A
        WHEN: Accessing cache from tenant B context
        THEN: Tenant A cached data is not accessible
        
        Cache Isolation Requirements:
        - Cache keys include tenant namespace
        - Cache operations filtered by tenant
        - No cache pollution between tenants
        """
        # Cache data for tenant A
        with tenant_context(self.tenant_a):
            cache.set('user_preferences', {'theme': 'dark'})
            cached_value_a = cache.get('user_preferences')
        
        # Access cache from tenant B context
        with tenant_context(self.tenant_b):
            cached_value_b = cache.get('user_preferences')
            assert cached_value_b is None
        
        # Verify tenant A data still accessible
        with tenant_context(self.tenant_a):
            cached_value_a_again = cache.get('user_preferences')
            assert cached_value_a_again == {'theme': 'dark'}
    
    def test_file_storage_isolation(self):
        """
        GIVEN: Files uploaded for tenant A
        WHEN: Accessing files from tenant B context
        THEN: Tenant A files are not accessible
        
        File Storage Isolation:
        - Files stored in tenant-specific paths/buckets
        - File access URLs include tenant validation
        - Cross-tenant file access prevented
        """
        # Upload file for tenant A
        with tenant_context(self.tenant_a):
            file_url_a = upload_file('test.pdf', 'Test document content')
        
        # Attempt to access from tenant B context
        with tenant_context(self.tenant_b):
            with pytest.raises(PermissionDenied):
                access_file(file_url_a)

class TestTenantConfiguration(TestCase):
    """Test tenant-specific configuration management"""
    
    def test_subscription_tier_feature_access(self):
        """
        GIVEN: Tenants with different subscription tiers
        WHEN: Accessing tier-specific features
        THEN: Access is granted/denied based on subscription
        
        Feature Access Matrix:
        - Starter: Basic CRM, limited users
        - Professional: Advanced features, API access
        - Enterprise: All features, unlimited users
        """
        starter_tenant = Tenant.objects.create(
            name='Starter Company',
            domain='starter.com',
            subscription_tier='starter'
        )
        
        enterprise_tenant = Tenant.objects.create(
            name='Enterprise Company',
            domain='enterprise.com',
            subscription_tier='enterprise'
        )
        
        # Test feature access
        assert starter_tenant.has_feature('basic_crm') is True
        assert starter_tenant.has_feature('advanced_reporting') is False
        assert starter_tenant.has_feature('white_labeling') is False
        
        assert enterprise_tenant.has_feature('basic_crm') is True
        assert enterprise_tenant.has_feature('advanced_reporting') is True
        assert enterprise_tenant.has_feature('white_labeling') is True
    
    def test_tenant_customization_persistence(self):
        """
        GIVEN: Customized tenant configuration
        WHEN: Configuration is updated and saved
        THEN: Changes persist across sessions
        
        Customization Areas:
        - Branding (colors, logo, fonts)
        - Workflow settings
        - Email templates
        - User preferences
        """
        tenant = Tenant.objects.create(
            name='Custom Company',
            domain='custom.com',
            subscription_tier='professional'
        )
        
        # Update customization
        customization = {
            'branding': {
                'primary_color': '#ff5722',
                'logo_url': 'https://custom.com/logo.png',
                'company_name': 'Custom Company Ltd'
            },
            'workflows': {
                'lead_auto_assignment': True,
                'deal_approval_threshold': 50000
            }
        }
        
        tenant.update_customization(customization)
        
        # Verify persistence
        tenant.refresh_from_db()
        stored_customization = tenant.get_customization()
        
        assert stored_customization['branding']['primary_color'] == '#ff5722'
        assert stored_customization['workflows']['deal_approval_threshold'] == 50000