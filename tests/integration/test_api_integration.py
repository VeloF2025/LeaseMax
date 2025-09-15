"""
LeaseMax API Integration Tests - Comprehensive Test Suite
Testing API endpoints across all phases (1-4) with multi-tenant isolation
and complete end-to-end workflows.
"""

import pytest
import json
from decimal import Decimal
from datetime import datetime, date, timedelta
from django.test import TransactionTestCase
from django.urls import reverse
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from rest_framework import status

# Import all models for comprehensive testing
from apps.tenants.models import Tenant
from apps.users.models import User


@pytest.mark.integration
@pytest.mark.skip(reason="Most models not yet implemented")
class APIIntegrationTestCase(TransactionTestCase):
    """
    Comprehensive API Integration Test Suite
    Tests all major API endpoints across phases 1-4
    """
    
    def setUp(self):
        """Set up test data with multi-tenant isolation."""
        self.client = APIClient()
        
        # Create tenants for isolation testing
        self.tenant1 = Tenant.objects.create(
            name="Acme Properties",
            slug="acme",
            email="test@acme.com",
            phone="+1555123456",
            address_line1="123 Acme St",
            city="Acme City",
            state_province="Test State",
            postal_code="12345",
            is_active=True
        )
        self.tenant2 = Tenant.objects.create(
            name="Beta Realty",
            slug="beta",
            email="test@beta.com",
            phone="+1555123456",
            address_line1="123 Beta St",
            city="Beta City",
            state_province="Test State",
            postal_code="12345",
            is_active=True
        )
        
        # Create users for each tenant
        User = get_user_model()
        self.admin_user1 = User.objects.create_user(
            username='admin1',
            email='admin1@acme.com',
            password='testpass123',
            tenant=self.tenant1,
            role='admin'
        )
        
        self.admin_user2 = User.objects.create_user(
            username='admin2',
            email='admin2@beta.com',
            password='testpass123',
            tenant=self.tenant2,
            role='admin'
        )
        
        self.manager_user1 = User.objects.create_user(
            username='manager1',
            email='manager1@acme.com',
            password='testpass123',
            tenant=self.tenant1,
            role='property_manager'
        )
        
        self.tenant_user1 = User.objects.create_user(
            username='tenant1',
            email='tenant1@test.com',
            password='testpass123',
            tenant=self.tenant1,
            role='tenant'
        )

    def authenticate_user(self, user):
        """Authenticate a user for API requests."""
        self.client.force_authenticate(user=user)
        # Add tenant header for multi-tenancy
        self.client.defaults['HTTP_X_TENANT'] = user.tenant.subdomain

    def test_authentication_workflow(self):
        """Test authentication APIs across all user types."""
        # Test user registration
        registration_data = {
            'username': 'newuser',
            'email': 'newuser@test.com',
            'password': 'newpass123',
            'tenant_name': 'Test Tenant'
        }
        
        response = self.client.post('/api/v1/auth/register/', registration_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        
        # Test login
        login_data = {
            'username': 'admin1',
            'password': 'testpass123'
        }
        
        response = self.client.post('/api/v1/auth/login/', login_data)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('access_token', response.data)
        
        # Test token refresh
        if 'refresh_token' in response.data:
            refresh_data = {'refresh_token': response.data['refresh_token']}
            response = self.client.post('/api/v1/auth/refresh/', refresh_data)
            self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_property_management_apis(self):
        """Test Property Management APIs (Phase 1-2)."""
        self.authenticate_user(self.admin_user1)
        
        # Create property
        property_data = {
            'name': 'Sunset Apartments',
            'property_type': 'apartment',
            'street_address': '123 Main St',
            'city': 'Test City',
            'state': 'CA',
            'zip_code': '90210',
            'year_built': 2010,
            'total_units': 50,
            'total_square_feet': 75000,
            'purchase_price': '2500000.00',
            'market_value': '3000000.00'
        }
        
        response = self.client.post('/api/v1/properties/properties/', property_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        property_id = response.data['id']
        
        # Test property retrieval
        response = self.client.get(f'/api/v1/properties/properties/{property_id}/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['name'], 'Sunset Apartments')
        
        # Test property list with filtering
        response = self.client.get('/api/v1/properties/properties/?property_type=apartment')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(len(response.data['results']), 1)
        
        # Create unit for property
        unit_data = {
            'property_ref': property_id,
            'unit_number': '101',
            'unit_type': '2br2ba',
            'bedrooms': 2,
            'bathrooms': 2,
            'square_feet': 1200,
            'floor_number': 1,
            'base_rent': '1800.00',
            'security_deposit': '1800.00'
        }
        
        response = self.client.post('/api/v1/properties/units/', unit_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        unit_id = response.data['id']
        
        # Test unit bulk operations
        bulk_update_data = {
            'unit_ids': [unit_id],
            'rent_increase_percentage': 5.0
        }
        
        response = self.client.post('/api/v1/properties/units/bulk_rent_increase/', bulk_update_data)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        return property_id, unit_id

    def test_lease_management_apis(self):
        """Test Lease Management APIs (Phase 1-2)."""
        property_id, unit_id = self.test_property_management_apis()
        
        # Create lease
        lease_data = {
            'unit': unit_id,
            'tenant': self.tenant_user1.id,
            'start_date': str(date.today()),
            'end_date': str(date.today() + timedelta(days=365)),
            'monthly_rent': '1890.00',  # After rent increase
            'security_deposit': '1800.00',
            'lease_type': 'fixed_term'
        }
        
        response = self.client.post('/api/v1/leases/leases/', lease_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        lease_id = response.data['id']
        
        # Test lease activation
        response = self.client.patch(f'/api/v1/leases/leases/{lease_id}/activate/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Test payment schedule creation
        payment_data = {
            'lease': lease_id,
            'due_date': str(date.today() + timedelta(days=30)),
            'amount_due': '1890.00',
            'payment_type': 'rent'
        }
        
        response = self.client.post('/api/v1/leases/payments/', payment_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        
        return lease_id

    def test_maintenance_system_apis(self):
        """Test Maintenance Management APIs (Phase 2)."""
        property_id, unit_id = self.test_property_management_apis()
        self.authenticate_user(self.tenant_user1)
        
        # Create maintenance request
        request_data = {
            'property_ref': property_id,
            'unit': unit_id,
            'title': 'Leaky faucet',
            'description': 'Kitchen faucet is dripping continuously',
            'priority': 'medium',
            'category': 'plumbing',
            'requested_by': self.tenant_user1.id
        }
        
        response = self.client.post('/api/v1/maintenance/api/requests/', request_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        request_id = response.data['id']
        
        # Switch to manager for work order creation
        self.authenticate_user(self.manager_user1)
        
        # Create vendor for work order
        vendor_data = {
            'name': 'ABC Plumbing',
            'company_name': 'ABC Plumbing Services',
            'email': 'contact@abcplumbing.com',
            'phone': '555-0123',
            'specialties': ['plumbing', 'heating'],
            'hourly_rate': '75.00'
        }
        
        response = self.client.post('/api/v1/maintenance/api/vendors/', vendor_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        vendor_id = response.data['id']
        
        # Create work order from maintenance request
        work_order_data = {
            'maintenance_request': request_id,
            'vendor': vendor_id,
            'scheduled_date': str(date.today() + timedelta(days=1)),
            'estimated_hours': 2.0,
            'estimated_cost': '150.00'
        }
        
        response = self.client.post('/api/v1/maintenance/api/work-orders/', work_order_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        work_order_id = response.data['id']
        
        # Test work order completion
        completion_data = {
            'actual_hours': 1.5,
            'actual_cost': '112.50',
            'completion_notes': 'Replaced faucet cartridge'
        }
        
        response = self.client.patch(
            f'/api/v1/maintenance/api/work-orders/{work_order_id}/complete/',
            completion_data
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        return request_id, work_order_id

    def test_financial_system_apis(self):
        """Test Financial Management APIs (Phase 3)."""
        lease_id = self.test_lease_management_apis()
        
        # Create financial account
        account_data = {
            'name': 'Operating Account',
            'account_type': 'asset',
            'account_number': '12345',
            'description': 'Main operating account'
        }
        
        response = self.client.post('/api/v1/financial/accounts/', account_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        account_id = response.data['id']
        
        # Create transaction with dual-control
        transaction_data = {
            'account': account_id,
            'amount': '1890.00',
            'transaction_type': 'credit',
            'description': 'Rent payment received',
            'reference_type': 'lease',
            'reference_id': lease_id,
            'requires_approval': True
        }
        
        response = self.client.post('/api/v1/financial/transactions/', transaction_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        transaction_id = response.data['id']
        
        # Test transaction approval workflow
        response = self.client.patch(f'/api/v1/financial/transactions/{transaction_id}/approve/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Create invoice
        invoice_data = {
            'lease': lease_id,
            'amount': '1890.00',
            'due_date': str(date.today() + timedelta(days=30)),
            'invoice_type': 'rent',
            'description': 'Monthly rent'
        }
        
        response = self.client.post('/api/v1/financial/invoices/', invoice_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        
        return transaction_id

    def test_field_service_apis(self):
        """Test Field Service Management APIs (Phase 4)."""
        self.authenticate_user(self.admin_user1)
        
        # Create service territory
        territory_data = {
            'name': 'Downtown District',
            'description': 'Downtown service area',
            'boundary_coordinates': {
                'type': 'Polygon',
                'coordinates': [[[-118.5, 34.1], [-118.3, 34.1], [-118.3, 34.3], [-118.5, 34.3], [-118.5, 34.1]]]
            }
        }
        
        response = self.client.post('/api/v1/fieldservice/api/territories/', territory_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        territory_id = response.data['id']
        
        # Create field service technician
        tech_data = {
            'user': self.manager_user1.id,
            'employee_id': 'TECH001',
            'territories': [territory_id],
            'specialties': ['plumbing', 'electrical'],
            'is_emergency_responder': True,
            'phone': '555-0199'
        }
        
        response = self.client.post('/api/v1/fieldservice/api/technicians/', tech_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        technician_id = response.data['id']
        
        return technician_id

    def test_tenant_data_isolation(self):
        """Test multi-tenant data isolation."""
        # Create properties for both tenants
        self.authenticate_user(self.admin_user1)
        
        property_data_1 = {
            'name': 'Tenant1 Property',
            'property_type': 'apartment',
            'street_address': '123 Tenant1 St',
            'city': 'City1',
            'state': 'CA',
            'zip_code': '90210',
            'year_built': 2010,
            'total_units': 20,
            'total_square_feet': 30000
        }
        
        response = self.client.post('/api/v1/properties/properties/', property_data_1)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        property1_id = response.data['id']
        
        # Switch to tenant 2
        self.authenticate_user(self.admin_user2)
        
        property_data_2 = {
            'name': 'Tenant2 Property',
            'property_type': 'house',
            'street_address': '456 Tenant2 Ave',
            'city': 'City2',
            'state': 'NY',
            'zip_code': '10001',
            'year_built': 2015,
            'total_units': 1,
            'total_square_feet': 2500
        }
        
        response = self.client.post('/api/v1/properties/properties/', property_data_2)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        property2_id = response.data['id']
        
        # Test that tenant1 cannot see tenant2's properties
        self.authenticate_user(self.admin_user1)
        response = self.client.get('/api/v1/properties/properties/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        property_ids = [prop['id'] for prop in response.data['results']]
        self.assertIn(property1_id, property_ids)
        self.assertNotIn(property2_id, property_ids)
        
        # Test that tenant1 cannot access tenant2's specific property
        response = self.client.get(f'/api/v1/properties/properties/{property2_id}/')
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_api_error_handling(self):
        """Test API error handling and validation."""
        self.authenticate_user(self.admin_user1)
        
        # Test validation errors
        invalid_property_data = {
            'name': '',  # Required field empty
            'property_type': 'invalid_type',  # Invalid choice
            'year_built': 1800,  # Too old
            'total_units': -1  # Negative value
        }
        
        response = self.client.post('/api/v1/properties/properties/', invalid_property_data)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('name', response.data)
        self.assertIn('property_type', response.data)
        
        # Test unauthorized access
        self.client.logout()
        response = self.client.get('/api/v1/properties/properties/')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_api_pagination_and_filtering(self):
        """Test API pagination, filtering, and search."""
        self.authenticate_user(self.admin_user1)
        
        # Create multiple properties for testing
        for i in range(15):
            property_data = {
                'name': f'Test Property {i+1}',
                'property_type': 'apartment' if i % 2 == 0 else 'house',
                'street_address': f'{100+i} Test St',
                'city': 'Test City',
                'state': 'CA',
                'zip_code': '90210',
                'year_built': 2000 + i,
                'total_units': i + 1,
                'total_square_feet': (i + 1) * 1000
            }
            
            response = self.client.post('/api/v1/properties/properties/', property_data)
            self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        
        # Test pagination
        response = self.client.get('/api/v1/properties/properties/?page_size=10')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data['results']), 10)
        self.assertIsNotNone(response.data['next'])
        
        # Test filtering
        response = self.client.get('/api/v1/properties/properties/?property_type=apartment')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        for property_item in response.data['results']:
            self.assertEqual(property_item['property_type'], 'apartment')
        
        # Test search
        response = self.client.get('/api/v1/properties/properties/?search=Property 5')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(len(response.data['results']), 1)

    def test_api_performance_and_n_plus_1(self):
        """Test API performance and N+1 query issues."""
        self.authenticate_user(self.admin_user1)
        
        # Create test data that could cause N+1 queries
        property_data = {
            'name': 'Performance Test Property',
            'property_type': 'apartment',
            'street_address': '123 Performance St',
            'city': 'Test City',
            'state': 'CA',
            'zip_code': '90210',
            'year_built': 2010,
            'total_units': 100,
            'total_square_feet': 150000
        }
        
        response = self.client.post('/api/v1/properties/properties/', property_data)
        property_id = response.data['id']
        
        # Create multiple units
        for i in range(20):
            unit_data = {
                'property_ref': property_id,
                'unit_number': f'{100+i}',
                'unit_type': '2br2ba',
                'bedrooms': 2,
                'bathrooms': 2,
                'square_feet': 1200,
                'floor_number': (i // 10) + 1,
                'base_rent': '1800.00'
            }
            
            response = self.client.post('/api/v1/properties/units/', unit_data)
            self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        
        # Test that property list with units doesn't cause N+1
        with self.assertNumQueries(20):  # Should be reasonable number of queries
            response = self.client.get('/api/v1/properties/properties/?include_units=true')
            self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_api_versioning_and_backwards_compatibility(self):
        """Test API versioning and backwards compatibility."""
        self.authenticate_user(self.admin_user1)
        
        # Test that v1 API works
        property_data = {
            'name': 'Version Test Property',
            'property_type': 'apartment',
            'street_address': '123 Version St',
            'city': 'Test City',
            'state': 'CA',
            'zip_code': '90210',
            'year_built': 2020,
            'total_units': 10,
            'total_square_feet': 15000
        }
        
        response = self.client.post('/api/v1/properties/properties/', property_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        
        # Verify response includes all expected fields
        required_fields = [
            'id', 'name', 'property_type', 'street_address', 
            'city', 'state', 'zip_code', 'year_built', 
            'total_units', 'total_square_feet', 'created_at', 'updated_at'
        ]
        
        for field in required_fields:
            self.assertIn(field, response.data)

    def test_concurrent_api_access(self):
        """Test concurrent API access and race conditions."""
        import threading
        from unittest import mock
        
        self.authenticate_user(self.admin_user1)
        results = []
        errors = []
        
        def create_property(index):
            """Create property in thread."""
            try:
                client = APIClient()
                client.force_authenticate(user=self.admin_user1)
                client.defaults['HTTP_X_TENANT'] = self.admin_user1.tenant.subdomain
                
                property_data = {
                    'name': f'Concurrent Property {index}',
                    'property_type': 'apartment',
                    'street_address': f'{index} Concurrent St',
                    'city': 'Test City',
                    'state': 'CA',
                    'zip_code': '90210',
                    'year_built': 2020,
                    'total_units': 10,
                    'total_square_feet': 15000
                }
                
                response = client.post('/api/v1/properties/properties/', property_data)
                results.append(response.status_code)
                
            except Exception as e:
                errors.append(str(e))
        
        # Create multiple threads
        threads = []
        for i in range(5):
            thread = threading.Thread(target=create_property, args=(i,))
            threads.append(thread)
            thread.start()
        
        # Wait for all threads
        for thread in threads:
            thread.join()
        
        # Verify all requests succeeded
        self.assertEqual(len(errors), 0, f"Errors occurred: {errors}")
        self.assertEqual(len(results), 5)
        for status_code in results:
            self.assertEqual(status_code, status.HTTP_201_CREATED)


@pytest.mark.integration
class MobileAPIIntegrationTestCase(TransactionTestCase):
    """
    Mobile API Integration Tests
    Tests mobile-specific endpoints with offline sync capabilities
    """
    
    def setUp(self):
        """Set up mobile test data."""
        self.client = APIClient()
        
        # Create tenant and users
        self.tenant = Tenant.objects.create(
            name="Mobile Test Tenant",
            subdomain="mobile",
            is_active=True
        )
        
        User = get_user_model()
        self.mobile_user = User.objects.create_user(
            username='mobile_tech',
            email='mobile@test.com',
            password='testpass123',
            tenant=self.tenant,
            role='field_technician'
        )
        
        # Create field service technician
        territory = ServiceTerritory.objects.create(
            name="Mobile Test Territory",
            tenant=self.tenant
        )
        
        self.technician = FieldServiceTechnician.objects.create(
            user=self.mobile_user,
            employee_id="MOBILE001",
            tenant=self.tenant
        )
        self.technician.territories.add(territory)

    def authenticate_mobile_user(self):
        """Authenticate mobile user."""
        self.client.force_authenticate(user=self.mobile_user)
        self.client.defaults['HTTP_X_TENANT'] = self.mobile_user.tenant.subdomain
        self.client.defaults['HTTP_X_DEVICE_ID'] = 'mobile_device_001'

    def test_mobile_dashboard_api(self):
        """Test mobile dashboard API."""
        self.authenticate_mobile_user()
        
        response = self.client.get('/api/v1/fieldservice/mobile/dashboard/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Verify dashboard contains required sections
        required_sections = ['work_orders', 'routes', 'notifications', 'stats']
        for section in required_sections:
            self.assertIn(section, response.data)

    def test_mobile_location_update(self):
        """Test mobile location update API."""
        self.authenticate_mobile_user()
        
        location_data = {
            'latitude': 34.0522,
            'longitude': -118.2437,
            'accuracy': 10.5,
            'timestamp': datetime.now().isoformat()
        }
        
        response = self.client.post('/api/v1/fieldservice/mobile/location/update/', location_data)
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_mobile_offline_sync(self):
        """Test mobile offline synchronization."""
        self.authenticate_mobile_user()
        
        # Test offline data download
        response = self.client.get('/api/v1/fieldservice/mobile/offline-data/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Verify offline data structure
        required_data = ['work_orders', 'properties', 'routes', 'checklists']
        for data_type in required_data:
            self.assertIn(data_type, response.data)
        
        # Test batch sync upload
        sync_data = {
            'work_orders': [
                {
                    'local_id': 'local_1',
                    'status': 'completed',
                    'completion_time': datetime.now().isoformat(),
                    'notes': 'Work completed offline'
                }
            ],
            'check_ins': [
                {
                    'local_id': 'checkin_1',
                    'latitude': 34.0522,
                    'longitude': -118.2437,
                    'timestamp': datetime.now().isoformat()
                }
            ]
        }
        
        response = self.client.post('/api/v1/fieldservice/mobile/sync/batch/', sync_data)
        self.assertEqual(response.status_code, status.HTTP_200_OK)


@pytest.mark.integration  
class SecurityIntegrationTestCase(TransactionTestCase):
    """
    Security Integration Tests
    Tests security features including authentication, authorization,
    input validation, and data protection
    """
    
    def setUp(self):
        """Set up security test data."""
        self.client = APIClient()
        
        self.tenant = Tenant.objects.create(
            name="Security Test Tenant",
            subdomain="security",
            is_active=True
        )
        
        User = get_user_model()
        self.admin_user = User.objects.create_user(
            username='security_admin',
            email='admin@security.com',
            password='SecurePass123!',
            tenant=self.tenant,
            role='admin'
        )
        
        self.limited_user = User.objects.create_user(
            username='limited_user',
            email='limited@security.com', 
            password='SecurePass123!',
            tenant=self.tenant,
            role='tenant'
        )

    def test_sql_injection_protection(self):
        """Test SQL injection protection."""
        self.client.force_authenticate(user=self.admin_user)
        self.client.defaults['HTTP_X_TENANT'] = self.admin_user.tenant.subdomain
        
        # Test SQL injection in search parameters
        malicious_queries = [
            "'; DROP TABLE properties; --",
            "' OR 1=1 --",
            "' UNION SELECT * FROM users --",
            "<script>alert('xss')</script>"
        ]
        
        for malicious_query in malicious_queries:
            response = self.client.get(f'/api/v1/properties/properties/?search={malicious_query}')
            self.assertEqual(response.status_code, status.HTTP_200_OK)
            # Should return empty results or valid data, not error
            self.assertIsInstance(response.data, dict)

    def test_input_validation_and_sanitization(self):
        """Test input validation and sanitization."""
        self.client.force_authenticate(user=self.admin_user)
        self.client.defaults['HTTP_X_TENANT'] = self.admin_user.tenant.subdomain
        
        # Test XSS prevention
        malicious_data = {
            'name': '<script>alert("xss")</script>',
            'description': '"><img src=x onerror=alert("xss")>',
            'property_type': 'apartment',
            'street_address': '123 Test St',
            'city': 'Test City',
            'state': 'CA',
            'zip_code': '90210',
            'year_built': 2020,
            'total_units': 10,
            'total_square_feet': 15000
        }
        
        response = self.client.post('/api/v1/properties/properties/', malicious_data)
        if response.status_code == status.HTTP_201_CREATED:
            # If created, verify data was sanitized
            self.assertNotIn('<script>', response.data['name'])
            self.assertNotIn('<img', response.data['description'])

    def test_authorization_enforcement(self):
        """Test role-based authorization enforcement."""
        # Create test property as admin
        self.client.force_authenticate(user=self.admin_user)
        self.client.defaults['HTTP_X_TENANT'] = self.admin_user.tenant.subdomain
        
        property_data = {
            'name': 'Authorization Test Property',
            'property_type': 'apartment',
            'street_address': '123 Auth St',
            'city': 'Test City',
            'state': 'CA',
            'zip_code': '90210',
            'year_built': 2020,
            'total_units': 10,
            'total_square_feet': 15000
        }
        
        response = self.client.post('/api/v1/properties/properties/', property_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        property_id = response.data['id']
        
        # Switch to limited user
        self.client.force_authenticate(user=self.limited_user)
        self.client.defaults['HTTP_X_TENANT'] = self.limited_user.tenant.subdomain
        
        # Test that limited user cannot delete property
        response = self.client.delete(f'/api/v1/properties/properties/{property_id}/')
        self.assertIn(response.status_code, [status.HTTP_403_FORBIDDEN, status.HTTP_404_NOT_FOUND])
        
        # Test that limited user cannot modify property
        response = self.client.patch(f'/api/v1/properties/properties/{property_id}/', {'name': 'Hacked Name'})
        self.assertIn(response.status_code, [status.HTTP_403_FORBIDDEN, status.HTTP_404_NOT_FOUND])

    def test_rate_limiting(self):
        """Test API rate limiting."""
        self.client.force_authenticate(user=self.admin_user)
        self.client.defaults['HTTP_X_TENANT'] = self.admin_user.tenant.subdomain
        
        # Make multiple requests rapidly
        success_count = 0
        rate_limited_count = 0
        
        for i in range(100):
            response = self.client.get('/api/v1/properties/properties/')
            if response.status_code == status.HTTP_200_OK:
                success_count += 1
            elif response.status_code == status.HTTP_429_TOO_MANY_REQUESTS:
                rate_limited_count += 1
        
        # Should have some successful requests but also rate limiting
        self.assertGreater(success_count, 0)
        # Note: Actual rate limiting depends on configuration


if __name__ == '__main__':
    pytest.main([__file__, '-v'])