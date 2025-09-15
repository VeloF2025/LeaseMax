"""
LeaseMax Workflow Integration Tests
End-to-end business workflow testing covering complete processes
from property creation to maintenance completion and financial reconciliation.
"""

import pytest
from decimal import Decimal
from datetime import datetime, date, timedelta
from django.test import TransactionTestCase
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from rest_framework import status

# Import all models for workflow testing
from apps.tenants.models import Tenant
from apps.users.models import User


@pytest.mark.integration
class PropertyLeaseWorkflowTestCase(TransactionTestCase):
    """
    Complete Property to Lease Workflow Integration Tests
    Tests the full journey from property creation to active lease
    """
    
    def setUp(self):
        """Set up workflow test environment."""
        self.client = APIClient()
        
        # Create tenant
        self.tenant = Tenant.objects.create(
            name="Workflow Test Properties",
            slug="workflow",
            email="test@workflow.com",
            phone="+1555123456",
            address_line1="123 Test St",
            city="Test City",
            state_province="Test State",
            postal_code="12345",
            is_active=True
        )
        
        # Create users with different roles
        User = get_user_model()
        self.admin_user = User.objects.create_user(
            email='admin@workflow.com',
            password='WorkflowPass123!',
            tenant=self.tenant,
            role='ADMIN',
            first_name='Admin',
            last_name='User'
        )
        
        self.property_manager = User.objects.create_user(
            email='manager@workflow.com',
            password='WorkflowPass123!',
            tenant=self.tenant,
            role='MANAGER',
            first_name='Property',
            last_name='Manager'
        )
        
        self.leasing_agent = User.objects.create_user(
            email='leasing@workflow.com',
            password='WorkflowPass123!',
            tenant=self.tenant,
            role='AGENT',
            first_name='Leasing',
            last_name='Agent'
        )
        
        self.tenant_user = User.objects.create_user(
            email='tenant@workflow.com',
            password='WorkflowPass123!',
            tenant=self.tenant,
            role='VIEWER',
            first_name='Tenant',
            last_name='User'
        )
        
        # Update tenant user details
        self.tenant_user.first_name = 'John'
        self.tenant_user.last_name = 'Doe'
        self.tenant_user.phone = '555-0123'
        self.tenant_user.save()

    def authenticate_user(self, user):
        """Authenticate and set tenant context."""
        self.client.force_authenticate(user=user)
        self.client.defaults['HTTP_X_TENANT'] = user.tenant.subdomain

    @pytest.mark.skip(reason="Property and lease models not yet implemented")
    def test_complete_property_to_lease_workflow(self):
        """Test complete workflow from property creation to active lease."""
        
        # Step 1: Admin creates property
        self.authenticate_user(self.admin_user)
        
        property_data = {
            'name': 'Sunset Gardens Apartments',
            'property_type': 'apartment',
            'street_address': '1234 Sunset Boulevard',
            'city': 'Los Angeles',
            'state': 'CA',
            'zip_code': '90028',
            'year_built': 2020,
            'total_units': 120,
            'total_square_feet': 180000,
            'purchase_price': '15000000.00',
            'market_value': '18000000.00',
            'property_manager': self.property_manager.id,
            'amenities': ['pool', 'gym', 'parking', 'laundry']
        }
        
        response = self.client.post('/api/v1/properties/properties/', property_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        property_id = response.data['id']
        
        # Verify property was created correctly
        self.assertEqual(response.data['name'], 'Sunset Gardens Apartments')
        self.assertEqual(response.data['total_units'], 120)
        
        # Step 2: Property manager creates units
        self.authenticate_user(self.property_manager)
        
        unit_data = {
            'property_ref': property_id,
            'unit_number': '101',
            'unit_type': '2br2ba',
            'bedrooms': 2,
            'bathrooms': 2,
            'square_feet': 1200,
            'floor_number': 1,
            'base_rent': '2500.00',
            'security_deposit': '2500.00',
            'pet_deposit': '500.00',
            'has_balcony': True,
            'has_parking': True,
            'parking_spaces': 1,
            'pets_allowed': True,
            'amenities': ['dishwasher', 'air_conditioning', 'hardwood_floors']
        }
        
        response = self.client.post('/api/v1/properties/units/', unit_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        unit_id = response.data['id']
        
        # Step 3: Create property amenities
        amenity_data = {
            'name': 'Swimming Pool',
            'category': 'recreation',
            'description': 'Olympic-sized swimming pool with spa',
            'cost_impact': '50.00'
        }
        
        response = self.client.post('/api/v1/properties/amenities/', amenity_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        amenity_id = response.data['id']
        
        # Step 4: Leasing agent creates lease application
        self.authenticate_user(self.leasing_agent)
        
        # First verify unit is available
        response = self.client.get(f'/api/v1/properties/units/{unit_id}/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['status'], 'vacant')
        
        # Create lease
        lease_data = {
            'unit': unit_id,
            'tenant': self.tenant_user.id,
            'start_date': str(date.today() + timedelta(days=7)),
            'end_date': str(date.today() + timedelta(days=372)),  # 1 year + 1 week
            'monthly_rent': '2500.00',
            'security_deposit': '2500.00',
            'pet_deposit': '500.00',
            'lease_type': 'fixed_term',
            'lease_terms': {
                'utilities_included': ['water', 'trash'],
                'utilities_tenant_pays': ['electricity', 'gas', 'internet'],
                'maintenance_responsibilities': {
                    'tenant': ['light_bulbs', 'batteries'],
                    'landlord': ['appliances', 'hvac', 'plumbing']
                }
            }
        }
        
        response = self.client.post('/api/v1/leases/leases/', lease_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        lease_id = response.data['id']
        
        # Step 5: Activate lease
        response = self.client.patch(f'/api/v1/leases/leases/{lease_id}/activate/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Verify unit status changed to occupied
        response = self.client.get(f'/api/v1/properties/units/{unit_id}/')
        self.assertEqual(response.data['status'], 'occupied')
        
        # Step 6: Generate payment schedules
        response = self.client.post(f'/api/v1/leases/leases/{lease_id}/generate_payment_schedule/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Verify payment schedules were created
        response = self.client.get(f'/api/v1/leases/payments/?lease={lease_id}')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertGreater(len(response.data['results']), 0)
        
        # Step 7: Verify occupancy tracking
        response = self.client.get(f'/api/v1/properties/properties/{property_id}/occupancy_summary/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['occupied_units'], 1)
        self.assertGreater(response.data['occupancy_rate'], 0)
        
        return property_id, unit_id, lease_id

    @pytest.mark.skip(reason="Maintenance models not yet implemented")
    def test_maintenance_request_to_completion_workflow(self):
        """Test complete maintenance workflow from request to completion."""
        
        # First create property and lease
        property_id, unit_id, lease_id = self.test_complete_property_to_lease_workflow()
        
        # Step 1: Tenant submits maintenance request
        self.authenticate_user(self.tenant_user)
        
        request_data = {
            'property_ref': property_id,
            'unit': unit_id,
            'title': 'Air conditioning not working',
            'description': 'AC unit in bedroom is not cooling properly. Temperature stays high even when set to 65F.',
            'priority': 'high',
            'category': 'hvac',
            'requested_by': self.tenant_user.id,
            'tenant_available_times': [
                '2024-09-06T09:00:00Z',
                '2024-09-06T14:00:00Z',
                '2024-09-07T10:00:00Z'
            ]
        }
        
        response = self.client.post('/api/v1/maintenance/api/requests/', request_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        maintenance_request_id = response.data['id']
        
        # Step 2: Property manager reviews and assigns priority
        self.authenticate_user(self.property_manager)
        
        response = self.client.patch(
            f'/api/v1/maintenance/api/requests/{maintenance_request_id}/assign_priority/',
            {'priority': 'urgent', 'estimated_cost': '300.00'}
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Step 3: Create maintenance category if not exists
        category_data = {
            'name': 'HVAC Systems',
            'description': 'Heating, ventilation, and air conditioning',
            'average_cost': '250.00',
            'average_duration': 2.0
        }
        
        response = self.client.post('/api/v1/maintenance/api/categories/', category_data)
        if response.status_code == status.HTTP_400_BAD_REQUEST:
            # Category might already exist, that's okay
            pass
        else:
            self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        
        # Step 4: Create vendor
        vendor_data = {
            'name': 'CoolAir HVAC Services',
            'company_name': 'CoolAir HVAC Services Inc.',
            'email': 'service@coolair.com',
            'phone': '555-COOL-AIR',
            'address': '456 Service Drive, Los Angeles, CA 90028',
            'specialties': ['hvac', 'cooling', 'heating'],
            'hourly_rate': '125.00',
            'is_emergency_available': True,
            'rating': 4.8,
            'insurance_expiry': str(date.today() + timedelta(days=365)),
            'license_number': 'HVAC12345'
        }
        
        response = self.client.post('/api/v1/maintenance/api/vendors/', vendor_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        vendor_id = response.data['id']
        
        # Step 5: Create work order from maintenance request
        work_order_data = {
            'maintenance_request': maintenance_request_id,
            'vendor': vendor_id,
            'title': 'AC Repair - Unit 101',
            'description': 'Diagnose and repair AC cooling issue',
            'scheduled_date': str(date.today() + timedelta(days=1)),
            'estimated_hours': 3.0,
            'estimated_cost': '375.00',
            'priority': 'urgent'
        }
        
        response = self.client.post('/api/v1/maintenance/api/work-orders/', work_order_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        work_order_id = response.data['id']
        
        # Step 6: Assign vendor and schedule work
        response = self.client.post(
            f'/api/v1/maintenance/api/work-orders/{work_order_id}/assign_vendor/',
            {
                'vendor': vendor_id,
                'scheduled_datetime': f'{date.today() + timedelta(days=1)}T10:00:00Z'
            }
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Step 7: Track work order progress
        time_entry_data = {
            'hours': 2.5,
            'description': 'Diagnosed refrigerant leak, replaced faulty valve'
        }
        
        response = self.client.post(
            f'/api/v1/maintenance/api/work-orders/{work_order_id}/track_time/',
            time_entry_data
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Step 8: Add costs
        cost_data = {
            'amount': '150.00',
            'description': 'Replacement valve and refrigerant',
            'cost_type': 'materials'
        }
        
        response = self.client.post(
            f'/api/v1/maintenance/api/work-orders/{work_order_id}/add_cost/',
            cost_data
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Step 9: Complete work order
        completion_data = {
            'actual_hours': 2.5,
            'actual_cost': '462.50',  # 2.5 hours * $125 + $150 materials
            'completion_notes': 'Replaced faulty expansion valve and recharged refrigerant. AC now cooling properly. Tested for 30 minutes.',
            'work_performed': [
                'Diagnosed refrigerant leak',
                'Replaced expansion valve',
                'Recharged refrigerant system',
                'Tested system operation'
            ],
            'parts_used': [
                {'name': 'Expansion Valve', 'quantity': 1, 'cost': '75.00'},
                {'name': 'R410A Refrigerant', 'quantity': 2, 'cost': '75.00'}
            ]
        }
        
        response = self.client.patch(
            f'/api/v1/maintenance/api/work-orders/{work_order_id}/complete/',
            completion_data
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Step 10: Verify maintenance request is resolved
        response = self.client.get(f'/api/v1/maintenance/api/requests/{maintenance_request_id}/')
        self.assertEqual(response.data['status'], 'resolved')
        
        # Step 11: Generate maintenance report
        response = self.client.get(f'/api/v1/maintenance/api/requests/statistics/?property={property_id}')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        return work_order_id, vendor_id

    @pytest.mark.skip(reason="Financial models not yet implemented")
    def test_financial_transaction_workflow(self):
        """Test complete financial transaction workflow with dual-control."""
        
        # Setup property and lease
        property_id, unit_id, lease_id = self.test_complete_property_to_lease_workflow()
        
        # Step 1: Admin creates financial accounts
        self.authenticate_user(self.admin_user)
        
        # Create operating account
        operating_account_data = {
            'name': 'Operating Account - Sunset Gardens',
            'account_type': 'asset',
            'account_number': 'OPR-001',
            'description': 'Main operating account for Sunset Gardens',
            'parent_account': None
        }
        
        response = self.client.post('/api/v1/financial/accounts/', operating_account_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        operating_account_id = response.data['id']
        
        # Create rent revenue account
        revenue_account_data = {
            'name': 'Rent Revenue - Sunset Gardens',
            'account_type': 'revenue',
            'account_number': 'REV-001',
            'description': 'Rental income revenue account'
        }
        
        response = self.client.post('/api/v1/financial/accounts/', revenue_account_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        revenue_account_id = response.data['id']
        
        # Step 2: Create rent payment transaction (requires dual-control)
        transaction_data = {
            'account': operating_account_id,
            'amount': '2500.00',
            'transaction_type': 'credit',
            'description': 'Rent payment received - Unit 101',
            'reference_type': 'lease',
            'reference_id': lease_id,
            'counterparty_account': revenue_account_id,
            'requires_approval': True,
            'transaction_date': str(date.today())
        }
        
        response = self.client.post('/api/v1/financial/transactions/', transaction_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        transaction_id = response.data['id']
        
        # Verify transaction is pending approval
        self.assertEqual(response.data['status'], 'pending_approval')
        
        # Step 3: Property manager attempts approval (should fail - same user)
        self.authenticate_user(self.property_manager)
        
        response = self.client.patch(f'/api/v1/financial/transactions/{transaction_id}/approve/')
        # Should succeed since property manager is different user
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Step 4: Create invoice for rent
        self.authenticate_user(self.admin_user)
        
        invoice_data = {
            'lease': lease_id,
            'amount': '2500.00',
            'due_date': str(date.today() + timedelta(days=30)),
            'invoice_type': 'rent',
            'description': 'Monthly rent - September 2024',
            'line_items': [
                {
                    'description': 'Base rent',
                    'amount': '2500.00',
                    'quantity': 1
                }
            ]
        }
        
        response = self.client.post('/api/v1/financial/invoices/', invoice_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        invoice_id = response.data['id']
        
        # Step 5: Record payment against invoice
        payment_data = {
            'invoice': invoice_id,
            'amount': '2500.00',
            'payment_method': 'bank_transfer',
            'payment_date': str(date.today()),
            'reference_number': 'TXN123456'
        }
        
        response = self.client.post(f'/api/v1/financial/invoices/{invoice_id}/record_payment/', payment_data)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Step 6: Generate financial reports
        response = self.client.get(f'/api/v1/financial/reports/income_statement/?property={property_id}')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        response = self.client.get(f'/api/v1/financial/reports/cash_flow/?property={property_id}')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        return transaction_id, invoice_id

    @pytest.mark.skip(reason="Field service models not yet implemented")
    def test_field_service_emergency_workflow(self):
        """Test emergency field service dispatch workflow."""
        
        # Setup property and maintenance
        property_id, unit_id, lease_id = self.test_complete_property_to_lease_workflow()
        
        # Step 1: Create service territory
        self.authenticate_user(self.admin_user)
        
        territory_data = {
            'name': 'West LA Territory',
            'description': 'West Los Angeles service area',
            'boundary_coordinates': {
                'type': 'Polygon',
                'coordinates': [[[-118.5, 34.0], [-118.3, 34.0], [-118.3, 34.2], [-118.5, 34.2], [-118.5, 34.0]]]
            }
        }
        
        response = self.client.post('/api/v1/fieldservice/api/territories/', territory_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        territory_id = response.data['id']
        
        # Step 2: Create field service technician
        tech_data = {
            'user': self.property_manager.id,
            'employee_id': 'TECH001',
            'territories': [territory_id],
            'specialties': ['emergency', 'plumbing', 'electrical'],
            'is_emergency_responder': True,
            'phone': '555-EMERGENCY',
            'current_status': 'available'
        }
        
        response = self.client.post('/api/v1/fieldservice/api/technicians/', tech_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        technician_id = response.data['id']
        
        # Step 3: Tenant reports emergency
        self.authenticate_user(self.tenant_user)
        
        emergency_data = {
            'property_ref': property_id,
            'unit': unit_id,
            'emergency_type': 'water_leak',
            'description': 'Major water leak in bathroom, water flooding apartment',
            'severity': 'critical',
            'tenant_contact': '555-TENANT',
            'location_details': 'Unit 101, master bathroom',
            'reported_by': self.tenant_user.id
        }
        
        response = self.client.post('/api/v1/fieldservice/api/emergencies/', emergency_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        emergency_id = response.data['id']
        
        # Step 4: System auto-dispatches to nearest available technician
        self.authenticate_user(self.property_manager)
        
        dispatch_data = {
            'technician': technician_id,
            'estimated_arrival': str(datetime.now() + timedelta(minutes=30)),
            'dispatch_notes': 'Bring water extraction equipment and emergency supplies'
        }
        
        response = self.client.patch(f'/api/v1/fieldservice/api/emergencies/{emergency_id}/dispatch/', dispatch_data)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Step 5: Technician checks in at site
        checkin_data = {
            'technician': technician_id,
            'location': {
                'latitude': 34.0522,
                'longitude': -118.2437
            },
            'property_ref': property_id,
            'check_in_type': 'emergency_response'
        }
        
        response = self.client.post('/api/v1/fieldservice/api/checkins/', checkin_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        checkin_id = response.data['id']
        
        # Step 6: Technician updates emergency status
        status_data = {
            'status': 'in_progress',
            'progress_notes': 'On site, shutting off water main, beginning damage assessment'
        }
        
        response = self.client.patch(f'/api/v1/fieldservice/api/emergencies/{emergency_id}/', status_data)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Step 7: Complete emergency response
        completion_data = {
            'status': 'resolved',
            'resolution_notes': 'Water main shut off, leak source identified and temporarily sealed. Professional plumber dispatched for permanent repair.',
            'completion_time': datetime.now().isoformat(),
            'follow_up_required': True,
            'follow_up_notes': 'Schedule permanent pipe repair within 24 hours'
        }
        
        response = self.client.patch(f'/api/v1/fieldservice/api/emergencies/{emergency_id}/', completion_data)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        return emergency_id, technician_id


@pytest.mark.integration
class VendorManagementWorkflowTestCase(TransactionTestCase):
    """
    Vendor Management Workflow Integration Tests
    Tests complete vendor lifecycle from onboarding to payment
    """
    
    def setUp(self):
        """Set up vendor workflow test environment."""
        self.client = APIClient()
        
        self.tenant = Tenant.objects.create(
            name="Vendor Test Properties",
            slug="vendor",
            email="test@vendor.com",
            phone="+1555123456",
            address_line1="123 Vendor St",
            city="Vendor City",
            state_province="Vendor State",
            postal_code="12345",
            is_active=True
        )
        
        User = get_user_model()
        self.admin_user = User.objects.create_user(
            email='admin@vendor.com',
            password='VendorPass123!',
            tenant=self.tenant,
            role='ADMIN',
            first_name='Vendor',
            last_name='Admin'
        )

    def authenticate_user(self, user):
        """Authenticate and set tenant context."""
        self.client.force_authenticate(user=user)
        self.client.defaults['HTTP_X_TENANT'] = user.tenant.subdomain

    @pytest.mark.skip(reason="Vendor management models not yet implemented")
    def test_vendor_onboarding_to_payment_workflow(self):
        """Test complete vendor workflow from onboarding to payment."""
        
        self.authenticate_user(self.admin_user)
        
        # Step 1: Create vendor
        vendor_data = {
            'name': 'Elite Maintenance Solutions',
            'company_name': 'Elite Maintenance Solutions LLC',
            'email': 'contact@elitemaintenance.com',
            'phone': '555-ELITE-1',
            'address': '789 Industrial Blvd, Los Angeles, CA 90021',
            'specialties': ['electrical', 'plumbing', 'hvac', 'appliance_repair'],
            'hourly_rate': '85.00',
            'is_emergency_available': True,
            'rating': 0.0,  # New vendor
            'insurance_expiry': str(date.today() + timedelta(days=365)),
            'license_number': 'CNTRCT54321',
            'tax_id': '12-3456789',
            'website': 'https://elitemaintenance.com'
        }
        
        response = self.client.post('/api/v1/maintenance/api/vendors/', vendor_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        vendor_id = response.data['id']
        
        # Step 2: Create vendor contract
        contract_data = {
            'vendor': vendor_id,
            'contract_type': 'service_agreement',
            'start_date': str(date.today()),
            'end_date': str(date.today() + timedelta(days=365)),
            'hourly_rate': '85.00',
            'terms_and_conditions': 'Standard service agreement terms',
            'payment_terms': 'Net 30',
            'insurance_requirements': {
                'general_liability': '1000000',
                'workers_compensation': '500000',
                'bonding': '100000'
            }
        }
        
        response = self.client.post('/api/v1/vendors/contracts/', contract_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        contract_id = response.data['id']
        
        # Step 3: Create work order for vendor
        # First need a property and maintenance request
        property_data = {
            'name': 'Vendor Test Property',
            'property_type': 'apartment',
            'street_address': '123 Vendor Test St',
            'city': 'Los Angeles',
            'state': 'CA',
            'zip_code': '90028',
            'year_built': 2015,
            'total_units': 10,
            'total_square_feet': 15000
        }
        
        response = self.client.post('/api/v1/properties/properties/', property_data)
        property_id = response.data['id']
        
        # Create unit
        unit_data = {
            'property_ref': property_id,
            'unit_number': '201',
            'unit_type': '1br1ba',
            'bedrooms': 1,
            'bathrooms': 1,
            'square_feet': 800,
            'floor_number': 2,
            'base_rent': '1800.00'
        }
        
        response = self.client.post('/api/v1/properties/units/', unit_data)
        unit_id = response.data['id']
        
        # Create maintenance request
        request_data = {
            'property_ref': property_id,
            'unit': unit_id,
            'title': 'Electrical outlet not working',
            'description': 'Kitchen outlet has no power',
            'priority': 'medium',
            'category': 'electrical'
        }
        
        response = self.client.post('/api/v1/maintenance/api/requests/', request_data)
        request_id = response.data['id']
        
        # Create work order
        work_order_data = {
            'maintenance_request': request_id,
            'vendor': vendor_id,
            'title': 'Electrical Repair - Unit 201',
            'description': 'Diagnose and repair non-functioning kitchen outlet',
            'scheduled_date': str(date.today() + timedelta(days=2)),
            'estimated_hours': 2.0,
            'estimated_cost': '170.00'
        }
        
        response = self.client.post('/api/v1/maintenance/api/work-orders/', work_order_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        work_order_id = response.data['id']
        
        # Step 4: Complete work order with costs
        completion_data = {
            'actual_hours': 1.5,
            'actual_cost': '147.50',  # 1.5 * $85 + $20 materials
            'completion_notes': 'Replaced faulty GFCI outlet',
            'work_performed': ['Diagnosed outlet issue', 'Replaced GFCI outlet', 'Tested electrical circuit'],
            'parts_used': [{'name': 'GFCI Outlet', 'quantity': 1, 'cost': '20.00'}]
        }
        
        response = self.client.patch(f'/api/v1/maintenance/api/work-orders/{work_order_id}/complete/', completion_data)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Step 5: Generate vendor invoice
        invoice_data = {
            'work_order': work_order_id,
            'vendor': vendor_id,
            'invoice_number': 'INV-001',
            'invoice_date': str(date.today()),
            'amount': '147.50',
            'line_items': [
                {
                    'description': 'Electrical repair labor',
                    'hours': 1.5,
                    'rate': '85.00',
                    'amount': '127.50'
                },
                {
                    'description': 'GFCI Outlet',
                    'quantity': 1,
                    'rate': '20.00',
                    'amount': '20.00'
                }
            ]
        }
        
        response = self.client.post('/api/v1/vendors/invoices/', invoice_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        vendor_invoice_id = response.data['id']
        
        # Step 6: Approve vendor payment
        approval_data = {
            'approved_by': self.admin_user.id,
            'approval_notes': 'Work completed satisfactorily, invoice approved for payment'
        }
        
        response = self.client.patch(f'/api/v1/vendors/invoices/{vendor_invoice_id}/approve/', approval_data)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Step 7: Process vendor payment
        payment_data = {
            'vendor_invoice': vendor_invoice_id,
            'payment_method': 'check',
            'payment_date': str(date.today()),
            'check_number': 'CHK1001',
            'amount': '147.50'
        }
        
        response = self.client.post('/api/v1/vendors/payments/', payment_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        payment_id = response.data['id']
        
        # Step 8: Update vendor performance metrics
        performance_data = {
            'work_order': work_order_id,
            'quality_rating': 5,
            'timeliness_rating': 5,
            'communication_rating': 4,
            'overall_satisfaction': 5,
            'feedback': 'Excellent work, professional service'
        }
        
        response = self.client.post(f'/api/v1/vendors/performance/', performance_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        
        # Step 9: Verify vendor rating updated
        response = self.client.get(f'/api/v1/maintenance/api/vendors/{vendor_id}/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertGreater(response.data['rating'], 0.0)
        
        return vendor_id, work_order_id, payment_id


@pytest.mark.integration
class DataConsistencyWorkflowTestCase(TransactionTestCase):
    """
    Data Consistency and Integrity Workflow Tests
    Tests data consistency across related models and transactions
    """
    
    def setUp(self):
        """Set up data consistency test environment."""
        self.client = APIClient()
        
        self.tenant = Tenant.objects.create(
            name="Consistency Test Tenant",
            slug="consistency",
            email="test@consistency.com",
            phone="+1555123456",
            address_line1="123 Consistency St",
            city="Test City",
            state_province="Test State",
            postal_code="12345",
            is_active=True
        )
        
        User = get_user_model()
        self.admin_user = User.objects.create_user(
            email='admin@consistency.com',
            password='ConsistencyPass123!',
            tenant=self.tenant,
            role='ADMIN',
            first_name='Consistency',
            last_name='Admin'
        )

    def authenticate_user(self, user):
        """Authenticate and set tenant context."""
        self.client.force_authenticate(user=user)
        self.client.defaults['HTTP_X_TENANT'] = user.tenant.subdomain

    @pytest.mark.skip(reason="Property and lease models not yet implemented")
    def test_cascading_delete_consistency(self):
        """Test cascading deletes maintain data consistency."""
        
        self.authenticate_user(self.admin_user)
        
        # Create property with units and leases
        property_data = {
            'name': 'Cascade Test Property',
            'property_type': 'apartment',
            'street_address': '123 Cascade St',
            'city': 'Test City',
            'state': 'CA',
            'zip_code': '90210',
            'year_built': 2020,
            'total_units': 5,
            'total_square_feet': 7500
        }
        
        response = self.client.post('/api/v1/properties/properties/', property_data)
        property_id = response.data['id']
        
        # Create multiple units
        unit_ids = []
        for i in range(3):
            unit_data = {
                'property_ref': property_id,
                'unit_number': f'{100+i}',
                'unit_type': '1br1ba',
                'bedrooms': 1,
                'bathrooms': 1,
                'square_feet': 1000,
                'floor_number': 1,
                'base_rent': '1500.00'
            }
            
            response = self.client.post('/api/v1/properties/units/', unit_data)
            unit_ids.append(response.data['id'])
        
        # Create tenant and lease for one unit
        User = get_user_model()
        tenant_user = User.objects.create_user(
            username='cascade_tenant',
            email='tenant@cascade.com',
            password='testpass123',
            tenant=self.tenant,
            role='tenant'
        )
        
        lease_data = {
            'unit': unit_ids[0],
            'tenant': tenant_user.id,
            'start_date': str(date.today()),
            'end_date': str(date.today() + timedelta(days=365)),
            'monthly_rent': '1500.00',
            'lease_type': 'fixed_term'
        }
        
        response = self.client.post('/api/v1/leases/leases/', lease_data)
        lease_id = response.data['id']
        
        # Create maintenance request for unit
        request_data = {
            'property_ref': property_id,
            'unit': unit_ids[0],
            'title': 'Test maintenance request',
            'description': 'Test description',
            'priority': 'low',
            'category': 'general'
        }
        
        response = self.client.post('/api/v1/maintenance/api/requests/', request_data)
        request_id = response.data['id']
        
        # Verify all objects exist
        response = self.client.get(f'/api/v1/properties/properties/{property_id}/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        response = self.client.get(f'/api/v1/properties/units/{unit_ids[0]}/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        response = self.client.get(f'/api/v1/leases/leases/{lease_id}/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Delete property (should cascade to units, leases, maintenance requests)
        response = self.client.delete(f'/api/v1/properties/properties/{property_id}/')
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        
        # Verify cascaded deletes
        response = self.client.get(f'/api/v1/properties/units/{unit_ids[0]}/')
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
        
        response = self.client.get(f'/api/v1/leases/leases/{lease_id}/')
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
        
        response = self.client.get(f'/api/v1/maintenance/api/requests/{request_id}/')
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    @pytest.mark.skip(reason="Financial models not yet implemented")
    def test_financial_reconciliation_consistency(self):
        """Test financial data consistency across transactions."""
        
        self.authenticate_user(self.admin_user)
        
        # Create accounts
        asset_account_data = {
            'name': 'Test Asset Account',
            'account_type': 'asset',
            'account_number': 'AST-001'
        }
        
        response = self.client.post('/api/v1/financial/accounts/', asset_account_data)
        asset_account_id = response.data['id']
        
        revenue_account_data = {
            'name': 'Test Revenue Account',
            'account_type': 'revenue',
            'account_number': 'REV-001'
        }
        
        response = self.client.post('/api/v1/financial/accounts/', revenue_account_data)
        revenue_account_id = response.data['id']
        
        # Create balanced transactions
        debit_transaction_data = {
            'account': asset_account_id,
            'amount': '1000.00',
            'transaction_type': 'debit',
            'description': 'Test debit transaction'
        }
        
        response = self.client.post('/api/v1/financial/transactions/', debit_transaction_data)
        debit_txn_id = response.data['id']
        
        credit_transaction_data = {
            'account': revenue_account_id,
            'amount': '1000.00',
            'transaction_type': 'credit',
            'description': 'Test credit transaction',
            'related_transaction': debit_txn_id
        }
        
        response = self.client.post('/api/v1/financial/transactions/', credit_transaction_data)
        credit_txn_id = response.data['id']
        
        # Verify account balances
        response = self.client.get(f'/api/v1/financial/accounts/{asset_account_id}/balance/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        asset_balance = Decimal(response.data['balance'])
        
        response = self.client.get(f'/api/v1/financial/accounts/{revenue_account_id}/balance/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        revenue_balance = Decimal(response.data['balance'])
        
        # Asset accounts increase with debits, revenue accounts increase with credits
        self.assertEqual(asset_balance, Decimal('1000.00'))
        self.assertEqual(revenue_balance, Decimal('1000.00'))


if __name__ == '__main__':
    pytest.main([__file__, '-v'])