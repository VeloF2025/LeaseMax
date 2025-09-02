# Phase 1 Integration Tests - API Integration
# Test specifications for API endpoints and workflows

"""
Integration test specifications for API endpoints including:
- Authentication and authorization flows
- CRUD operations with tenant isolation
- API performance and rate limiting
- Error handling and validation
"""

import pytest
from rest_framework.test import APITestCase
from rest_framework import status
from django.urls import reverse
from django.test import override_settings
from unittest.mock import patch, Mock
import json
from datetime import datetime, timedelta

class TestLeadManagementAPI(APITestCase):
    """Test API endpoints for lead management workflows"""
    
    def setUp(self):
        """Setup test data for API integration tests"""
        self.tenant_a = Tenant.objects.create(
            name='Test Company A',
            domain='testcompanya.leasemax.com',
            subscription_tier='professional'
        )
        
        self.tenant_b = Tenant.objects.create(
            name='Test Company B',
            domain='testcompanyb.leasemax.com',
            subscription_tier='professional'
        )
        
        # Create users for each tenant
        self.user_a = User.objects.create_user(
            username='usera',
            email='usera@testcompanya.com',
            tenant=self.tenant_a,
            role='sales_manager'
        )
        
        self.user_b = User.objects.create_user(
            username='userb',
            email='userb@testcompanyb.com',
            tenant=self.tenant_b,
            role='sales_rep'
        )
    
    def test_lead_creation_via_api(self):
        """
        GIVEN: Authenticated user with lead creation permissions
        WHEN: POST request made to leads endpoint with valid data
        THEN: Lead is created with proper validation and tenant isolation
        
        Acceptance Criteria:
        - Lead created with 201 status code
        - Lead automatically associated with user's tenant
        - All required fields validated
        - Response includes generated lead ID
        - Lead searchable immediately after creation
        """
        self.client.force_authenticate(user=self.user_a)
        
        lead_data = {
            'name': 'John Doe',
            'email': 'john.doe@example.com',
            'phone': '+1-555-0123',
            'company': 'Example Corp',
            'source': 'website',
            'status': 'new',
            'notes': 'Interested in commercial lease'
        }
        
        url = reverse('api:leads-list')
        response = self.client.post(url, lead_data, format='json')
        
        # Verify response
        assert response.status_code == status.HTTP_201_CREATED
        assert 'id' in response.data
        assert response.data['name'] == lead_data['name']
        assert response.data['email'] == lead_data['email']
        
        # Verify database state
        lead = Lead.objects.get(id=response.data['id'])
        assert lead.tenant_id == self.tenant_a.id
        assert lead.created_by == self.user_a
        assert lead.status == 'new'
        
        # Verify immediate searchability
        search_response = self.client.get(f'{url}?search=John Doe')
        assert search_response.status_code == status.HTTP_200_OK
        assert len(search_response.data['results']) == 1
    
    def test_lead_creation_with_invalid_data(self):
        """
        GIVEN: Authenticated user attempting to create lead
        WHEN: POST request made with invalid/missing data
        THEN: Appropriate validation errors returned
        
        Validation Test Cases:
        - Missing required fields (name, email)
        - Invalid email format
        - Duplicate email within tenant
        - Invalid phone number format
        - Invalid lead source
        """
        self.client.force_authenticate(user=self.user_a)
        url = reverse('api:leads-list')
        
        # Test missing required fields
        incomplete_data = {'phone': '+1-555-0123'}
        response = self.client.post(url, incomplete_data, format='json')
        
        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert 'name' in response.data['errors']
        assert 'email' in response.data['errors']
        
        # Test invalid email format
        invalid_email_data = {
            'name': 'Test Lead',
            'email': 'invalid-email-format',
            'source': 'website'
        }
        response = self.client.post(url, invalid_email_data, format='json')
        
        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert 'email' in response.data['errors']
        
        # Test duplicate email within tenant
        Lead.objects.create(
            name='Existing Lead',
            email='duplicate@example.com',
            tenant=self.tenant_a
        )
        
        duplicate_data = {
            'name': 'New Lead',
            'email': 'duplicate@example.com',
            'source': 'website'
        }
        response = self.client.post(url, duplicate_data, format='json')
        
        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert 'email' in response.data['errors']
    
    def test_lead_update_authorization(self):
        """
        GIVEN: Leads belonging to different tenants
        WHEN: User attempts to update leads
        THEN: Only authorized users can update leads within their tenant
        
        Authorization Test Cases:
        - User can update own tenant's leads
        - User cannot access other tenant's leads
        - Role-based permissions enforced
        - Update history tracked with user information
        """
        # Create lead for tenant A
        lead_a = Lead.objects.create(
            name='Lead A',
            email='leada@example.com',
            tenant=self.tenant_a,
            created_by=self.user_a
        )
        
        # Create lead for tenant B
        lead_b = Lead.objects.create(
            name='Lead B',
            email='leadb@example.com',
            tenant=self.tenant_b,
            created_by=self.user_b
        )
        
        # Test user A can update their tenant's lead
        self.client.force_authenticate(user=self.user_a)
        url_a = reverse('api:leads-detail', kwargs={'pk': lead_a.id})
        update_data = {'notes': 'Updated by user A'}
        
        response = self.client.patch(url_a, update_data, format='json')
        
        assert response.status_code == status.HTTP_200_OK
        assert response.data['notes'] == 'Updated by user A'
        
        # Verify update history
        lead_a.refresh_from_db()
        assert lead_a.last_modified_by == self.user_a
        
        # Test user A cannot access tenant B's lead
        url_b = reverse('api:leads-detail', kwargs={'pk': lead_b.id})
        response = self.client.get(url_b)
        
        assert response.status_code == status.HTTP_404_NOT_FOUND
        
        # Test user A cannot update tenant B's lead
        response = self.client.patch(url_b, update_data, format='json')
        assert response.status_code == status.HTTP_404_NOT_FOUND
    
    def test_lead_bulk_operations(self):
        """
        GIVEN: Multiple leads in the system
        WHEN: Bulk operations are performed
        THEN: Operations maintain data integrity and tenant isolation
        
        Bulk Operations:
        - Bulk status updates
        - Bulk assignment changes
        - Bulk delete operations
        - Bulk export functionality
        """
        self.client.force_authenticate(user=self.user_a)
        
        # Create multiple leads for testing
        leads = []
        for i in range(5):
            lead = Lead.objects.create(
                name=f'Bulk Lead {i}',
                email=f'bulk{i}@example.com',
                tenant=self.tenant_a,
                status='new'
            )
            leads.append(lead.id)
        
        # Test bulk status update
        bulk_update_data = {
            'action': 'update_status',
            'lead_ids': leads[:3],
            'status': 'contacted'
        }
        
        url = reverse('api:leads-bulk-action')
        response = self.client.post(url, bulk_update_data, format='json')
        
        assert response.status_code == status.HTTP_200_OK
        assert response.data['updated_count'] == 3
        
        # Verify updates applied correctly
        updated_leads = Lead.objects.filter(id__in=leads[:3])
        for lead in updated_leads:
            assert lead.status == 'contacted'
            assert lead.last_modified_by == self.user_a
        
        # Verify untouched leads remain unchanged
        untouched_leads = Lead.objects.filter(id__in=leads[3:])
        for lead in untouched_leads:
            assert lead.status == 'new'
    
    def test_api_rate_limiting(self):
        """
        GIVEN: API rate limiting configured for tenant
        WHEN: User exceeds rate limit within time window
        THEN: Appropriate rate limiting response returned
        
        Rate Limiting Requirements:
        - Per-tenant rate limits enforced
        - Rate limit headers included in responses
        - Graceful degradation when limits exceeded
        - Rate limits configurable per subscription tier
        """
        self.client.force_authenticate(user=self.user_a)
        
        # Configure rate limit for testing (10 requests per minute for professional)
        with override_settings(API_THROTTLE_RATES={'tenant': '10/min'}):
            url = reverse('api:leads-list')
            
            # Make requests up to the limit
            responses = []
            for i in range(12):  # Exceed the limit
                response = self.client.get(url)
                responses.append(response)
            
            # First 10 requests should succeed
            for response in responses[:10]:
                assert response.status_code == status.HTTP_200_OK
                assert 'X-RateLimit-Limit' in response
                assert 'X-RateLimit-Remaining' in response
            
            # Requests beyond limit should be throttled
            throttled_responses = responses[10:]
            for response in throttled_responses:
                assert response.status_code == status.HTTP_429_TOO_MANY_REQUESTS
                assert 'Retry-After' in response

class TestLeadSearchAPI(APITestCase):
    """Test lead search and filtering API functionality"""
    
    def setUp(self):
        """Setup test data for search testing"""
        self.tenant = Tenant.objects.create(
            name='Search Test Company',
            domain='searchtest.leasemax.com',
            subscription_tier='professional'
        )
        
        self.user = User.objects.create_user(
            username='searchuser',
            email='search@testcompany.com',
            tenant=self.tenant,
            role='sales_manager'
        )
        
        # Create diverse test data for search testing
        self.leads_data = [
            {'name': 'John Smith', 'email': 'john@example.com', 'company': 'Tech Corp', 'status': 'new'},
            {'name': 'Jane Doe', 'email': 'jane@startup.io', 'company': 'Startup Inc', 'status': 'contacted'},
            {'name': 'Mike Johnson', 'email': 'mike@techcorp.com', 'company': 'Tech Corp', 'status': 'qualified'},
            {'name': 'Sarah Wilson', 'email': 'sarah@realestate.com', 'company': 'Real Estate Ltd', 'status': 'new'},
            {'name': 'David Brown', 'email': 'david@construction.co', 'company': 'Construction Co', 'status': 'lost'}
        ]
        
        for lead_data in self.leads_data:
            Lead.objects.create(tenant=self.tenant, **lead_data)
    
    def test_lead_search_functionality(self):
        """
        GIVEN: Leads with various attributes in the system
        WHEN: Search requests made with different query parameters
        THEN: Relevant results returned within performance requirements
        
        Search Capabilities:
        - Full-text search across name, email, company
        - Partial matches and fuzzy search
        - Search result ranking and relevance
        - Search performance <500ms for 10,000 records
        """
        self.client.force_authenticate(user=self.user)
        url = reverse('api:leads-list')
        
        # Test name search
        response = self.client.get(f'{url}?search=John')
        assert response.status_code == status.HTTP_200_OK
        results = response.data['results']
        assert len(results) == 2  # John Smith and Mike Johnson
        
        # Test email search
        response = self.client.get(f'{url}?search=startup.io')
        assert response.status_code == status.HTTP_200_OK
        results = response.data['results']
        assert len(results) == 1
        assert results[0]['email'] == 'jane@startup.io'
        
        # Test company search
        response = self.client.get(f'{url}?search=Tech Corp')
        assert response.status_code == status.HTTP_200_OK
        results = response.data['results']
        assert len(results) == 2
        
        # Test partial matches
        response = self.client.get(f'{url}?search=tech')
        assert response.status_code == status.HTTP_200_OK
        results = response.data['results']
        assert len(results) >= 2  # Should match Tech Corp leads
    
    def test_lead_filtering_functionality(self):
        """
        GIVEN: Leads with various statuses and attributes
        WHEN: Filter requests made with different parameters
        THEN: Correctly filtered results returned
        
        Filter Capabilities:
        - Status filtering (new, contacted, qualified, lost)
        - Date range filtering (created, modified)
        - Company filtering
        - Combined filters with AND logic
        """
        self.client.force_authenticate(user=self.user)
        url = reverse('api:leads-list')
        
        # Test status filtering
        response = self.client.get(f'{url}?status=new')
        assert response.status_code == status.HTTP_200_OK
        results = response.data['results']
        assert len(results) == 2  # John Smith and Sarah Wilson
        for result in results:
            assert result['status'] == 'new'
        
        # Test company filtering
        response = self.client.get(f'{url}?company=Tech Corp')
        assert response.status_code == status.HTTP_200_OK
        results = response.data['results']
        assert len(results) == 2
        for result in results:
            assert result['company'] == 'Tech Corp'
        
        # Test combined filtering
        response = self.client.get(f'{url}?status=new&company=Real Estate Ltd')
        assert response.status_code == status.HTTP_200_OK
        results = response.data['results']
        assert len(results) == 1
        assert results[0]['name'] == 'Sarah Wilson'

class TestAPIPerformance(APITestCase):
    """Test API performance requirements"""
    
    def setUp(self):
        """Setup performance test environment"""
        self.tenant = Tenant.objects.create(
            name='Performance Test Company',
            domain='perftest.leasemax.com',
            subscription_tier='enterprise'
        )
        
        self.user = User.objects.create_user(
            username='perfuser',
            email='perf@testcompany.com',
            tenant=self.tenant,
            role='admin'
        )
        
        self.client.force_authenticate(user=self.user)
    
    @pytest.mark.performance
    def test_lead_list_api_performance(self):
        """
        GIVEN: Large dataset of leads (10,000+)
        WHEN: API requests made to list endpoints
        THEN: Response time meets SLA requirements (<500ms)
        
        Performance Requirements:
        - List API responds in <500ms for 10,000 records
        - Pagination implemented for large datasets
        - Database queries optimized with proper indexing
        - Response size limited with pagination
        """
        # Create large dataset for testing
        leads = []
        for i in range(1000):  # Reduced for test environment
            leads.append(Lead(
                name=f'Performance Lead {i}',
                email=f'perf{i}@example.com',
                company=f'Company {i % 100}',
                tenant=self.tenant,
                status='new'
            ))
        Lead.objects.bulk_create(leads)
        
        url = reverse('api:leads-list')
        
        # Measure response time
        start_time = datetime.now()
        response = self.client.get(url)
        end_time = datetime.now()
        
        response_time = (end_time - start_time).total_seconds()
        
        assert response.status_code == status.HTTP_200_OK
        assert response_time < 0.5  # 500ms requirement
        assert 'count' in response.data
        assert 'next' in response.data  # Pagination implemented
        assert len(response.data['results']) <= 50  # Page size limit
    
    @pytest.mark.performance
    def test_search_api_performance(self):
        """
        GIVEN: Large dataset with search index
        WHEN: Search API requests made
        THEN: Search responds within performance requirements
        
        Search Performance:
        - Search results in <200ms for full-text search
        - Search index properly configured
        - Search relevance ranking functional
        - Faceted search capabilities
        """
        # Create searchable dataset
        companies = ['Tech Corp', 'Startup Inc', 'Real Estate Ltd', 'Construction Co', 'Finance Group']
        leads = []
        
        for i in range(500):  # Reduced for test environment
            leads.append(Lead(
                name=f'Search Lead {i}',
                email=f'search{i}@{companies[i % len(companies)].lower().replace(" ", "")}.com',
                company=companies[i % len(companies)],
                tenant=self.tenant,
                status=['new', 'contacted', 'qualified'][i % 3]
            ))
        Lead.objects.bulk_create(leads)
        
        url = reverse('api:leads-list')
        
        # Measure search response time
        start_time = datetime.now()
        response = self.client.get(f'{url}?search=Tech Corp')
        end_time = datetime.now()
        
        search_time = (end_time - start_time).total_seconds()
        
        assert response.status_code == status.HTTP_200_OK
        assert search_time < 0.2  # 200ms search requirement
        assert len(response.data['results']) > 0
        
        # Verify search relevance
        for result in response.data['results']:
            assert 'Tech Corp' in result['company'] or 'tech' in result['name'].lower()

class TestAPIErrorHandling(APITestCase):
    """Test API error handling and edge cases"""
    
    def setUp(self):
        """Setup error handling test environment"""
        self.tenant = Tenant.objects.create(
            name='Error Test Company',
            domain='errortest.leasemax.com',
            subscription_tier='professional'
        )
        
        self.user = User.objects.create_user(
            username='erroruser',
            email='error@testcompany.com',
            tenant=self.tenant,
            role='sales_rep'
        )
    
    def test_unauthenticated_requests(self):
        """
        GIVEN: API endpoints requiring authentication
        WHEN: Requests made without authentication
        THEN: 401 Unauthorized response returned with clear message
        """
        url = reverse('api:leads-list')
        response = self.client.get(url)
        
        assert response.status_code == status.HTTP_401_UNAUTHORIZED
        assert 'detail' in response.data
        assert 'authentication' in response.data['detail'].lower()
    
    def test_insufficient_permissions(self):
        """
        GIVEN: User with limited permissions
        WHEN: Attempting to access restricted endpoints
        THEN: 403 Forbidden response returned
        """
        # Create user with read-only permissions
        readonly_user = User.objects.create_user(
            username='readonly',
            email='readonly@testcompany.com',
            tenant=self.tenant,
            role='viewer'
        )
        
        self.client.force_authenticate(user=readonly_user)
        
        # Attempt to create lead (should fail)
        url = reverse('api:leads-list')
        lead_data = {'name': 'Test Lead', 'email': 'test@example.com'}
        response = self.client.post(url, lead_data, format='json')
        
        assert response.status_code == status.HTTP_403_FORBIDDEN
        assert 'permission' in response.data['detail'].lower()
    
    def test_invalid_resource_requests(self):
        """
        GIVEN: API endpoints for specific resources
        WHEN: Requests made for non-existent resources
        THEN: 404 Not Found response returned
        """
        self.client.force_authenticate(user=self.user)
        
        # Request non-existent lead
        url = reverse('api:leads-detail', kwargs={'pk': 99999})
        response = self.client.get(url)
        
        assert response.status_code == status.HTTP_404_NOT_FOUND
        assert 'not found' in response.data['detail'].lower()
    
    @patch('core.models.Lead.objects.create')
    def test_server_error_handling(self, mock_create):
        """
        GIVEN: API operation that encounters server error
        WHEN: Internal server error occurs
        THEN: 500 response returned with appropriate error handling
        """
        # Mock database error
        mock_create.side_effect = Exception('Database connection failed')
        
        self.client.force_authenticate(user=self.user)
        
        url = reverse('api:leads-list')
        lead_data = {'name': 'Test Lead', 'email': 'test@example.com'}
        response = self.client.post(url, lead_data, format='json')
        
        assert response.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR
        assert 'error' in response.data
        # Should not expose internal error details in production
        assert 'Database connection failed' not in str(response.data)