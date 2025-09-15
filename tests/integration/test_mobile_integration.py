"""
LeaseMax Mobile API Integration Tests
Comprehensive testing of mobile API functionality including offline sync,
GPS verification, field service operations, and real-time synchronization.
"""

import pytest
import json
import uuid
from decimal import Decimal
from datetime import datetime, date, timedelta
from unittest.mock import patch, MagicMock
from django.test import TransactionTestCase
from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework.test import APIClient
from rest_framework import status

# Import all models for mobile testing
from apps.tenants.models import Tenant
from apps.users.models import User


@pytest.mark.integration
@pytest.mark.skip(reason="Field service and mobile models not yet implemented")
class MobileAPIIntegrationTestCase(TransactionTestCase):
    """
    Mobile API Integration Test Suite
    Tests mobile-specific endpoints for field service technicians
    """
    
    def setUp(self):
        """Set up mobile integration test environment."""
        self.client = APIClient()
        
        # Create tenant
        self.tenant = Tenant.objects.create(
            name="Mobile Test Properties",
            slug="mobile",
            email="test@mobile.com",
            phone="+1555123456",
            address_line1="123 Mobile St",
            city="Mobile City",
            state_province="Test State",
            postal_code="12345",
            is_active=True
        )
        
        # Create users
        User = get_user_model()
        self.admin_user = User.objects.create_user(
            username='mobile_admin',
            email='admin@mobile.com',
            password='MobilePass123!',
            tenant=self.tenant,
            role='admin'
        )
        
        self.technician_user = User.objects.create_user(
            username='tech_mobile',
            email='tech@mobile.com',
            password='MobilePass123!',
            tenant=self.tenant,
            role='field_technician'
        )
        
        # Create service territory
        self.territory = ServiceTerritory.objects.create(
            name="Mobile Test Territory",
            description="Territory for mobile testing",
            tenant=self.tenant,
            boundary_coordinates={
                'type': 'Polygon',
                'coordinates': [[[-118.5, 34.0], [-118.3, 34.0], [-118.3, 34.2], [-118.5, 34.2], [-118.5, 34.0]]]
            }
        )
        
        # Create field service technician
        self.technician = FieldServiceTechnician.objects.create(
            user=self.technician_user,
            employee_id="MOBILE001",
            tenant=self.tenant,
            phone="555-MOBILE-1",
            specialties=["plumbing", "electrical", "hvac"],
            is_emergency_responder=True,
            current_status="available"
        )
        self.technician.territories.add(self.territory)
        
        # Device ID for testing
        self.device_id = 'mobile_test_device_001'

    def authenticate_mobile_user(self):
        """Authenticate mobile technician with device info."""
        self.client.force_authenticate(user=self.technician_user)
        self.client.defaults['HTTP_X_TENANT'] = self.technician_user.tenant.subdomain
        self.client.defaults['HTTP_X_DEVICE_ID'] = self.device_id
        self.client.defaults['HTTP_X_APP_VERSION'] = '2.1.0'
        self.client.defaults['HTTP_X_PLATFORM'] = 'iOS'

    def authenticate_admin(self):
        """Authenticate admin user."""
        self.client.force_authenticate(user=self.admin_user)
        self.client.defaults['HTTP_X_TENANT'] = self.admin_user.tenant.subdomain

    def test_mobile_dashboard_api(self):
        """Test mobile dashboard API with real-time data."""
        self.authenticate_mobile_user()
        
        # Create test data for dashboard
        property_obj = Property.objects.create(
            name="Mobile Test Property",
            property_type="apartment",
            street_address="123 Mobile St",
            city="Test City",
            state="CA",
            zip_code="90210",
            year_built=2020,
            total_units=50,
            total_square_feet=75000,
            tenant=self.tenant
        )
        
        unit = Unit.objects.create(
            property_ref=property_obj,
            unit_number="101",
            unit_type="2br2ba",
            bedrooms=2,
            bathrooms=2,
            square_feet=1200,
            floor_number=1,
            base_rent=Decimal('2000.00')
        )
        
        # Create maintenance request
        maintenance_request = MaintenanceRequest.objects.create(
            property_ref=property_obj,
            unit=unit,
            title="Mobile Test Request",
            description="Test maintenance request for mobile",
            priority="medium",
            category="plumbing",
            tenant=self.tenant
        )
        
        # Create work order assigned to technician
        work_order = WorkOrder.objects.create(
            maintenance_request=maintenance_request,
            title="Mobile Work Order",
            description="Work order for mobile testing",
            assigned_technician=self.technician,
            scheduled_date=date.today(),
            estimated_hours=2.0,
            estimated_cost=Decimal('150.00'),
            tenant=self.tenant
        )
        
        # Test dashboard API
        response = self.client.get('/api/v1/fieldservice/mobile/dashboard/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Verify dashboard structure
        required_sections = ['work_orders', 'routes', 'notifications', 'stats', 'emergency_alerts']
        for section in required_sections:
            self.assertIn(section, response.data)
        
        # Verify work orders include our test work order
        work_order_ids = [wo['id'] for wo in response.data['work_orders']]
        self.assertIn(str(work_order.id), work_order_ids)
        
        # Verify stats are present
        self.assertIn('assigned_work_orders', response.data['stats'])
        self.assertIn('completed_today', response.data['stats'])
        self.assertIn('pending_emergencies', response.data['stats'])

    def test_mobile_work_orders_api(self):
        """Test mobile work orders API with filtering and status updates."""
        self.authenticate_mobile_user()
        
        # Create test property and units
        property_obj = Property.objects.create(
            name="Work Order Test Property",
            property_type="apartment",
            street_address="456 Work Order Ave",
            city="Test City",
            state="CA",
            zip_code="90211",
            year_built=2021,
            total_units=30,
            total_square_feet=45000,
            tenant=self.tenant
        )
        
        # Create multiple work orders
        work_orders = []
        for i in range(5):
            unit = Unit.objects.create(
                property_ref=property_obj,
                unit_number=f"{100+i}",
                unit_type="1br1ba",
                bedrooms=1,
                bathrooms=1,
                square_feet=900,
                floor_number=1,
                base_rent=Decimal('1500.00')
            )
            
            maintenance_request = MaintenanceRequest.objects.create(
                property_ref=property_obj,
                unit=unit,
                title=f"Mobile Test Request {i+1}",
                description=f"Test request {i+1}",
                priority="medium",
                category="general",
                tenant=self.tenant
            )
            
            work_order = WorkOrder.objects.create(
                maintenance_request=maintenance_request,
                title=f"Mobile Work Order {i+1}",
                description=f"Work order {i+1}",
                assigned_technician=self.technician,
                scheduled_date=date.today() + timedelta(days=i),
                status="assigned" if i < 3 else "in_progress",
                estimated_hours=2.0,
                estimated_cost=Decimal('120.00'),
                tenant=self.tenant
            )
            work_orders.append(work_order)
        
        # Test mobile work orders list
        response = self.client.get('/api/v1/fieldservice/mobile/work-orders/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(len(response.data['results']), 5)
        
        # Test filtering by status
        response = self.client.get('/api/v1/fieldservice/mobile/work-orders/?status=assigned')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        for wo in response.data['results']:
            self.assertEqual(wo['status'], 'assigned')
        
        # Test filtering by date
        today_str = date.today().isoformat()
        response = self.client.get(f'/api/v1/fieldservice/mobile/work-orders/?scheduled_date={today_str}')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Test work order status update
        work_order_id = work_orders[0].id
        update_data = {
            'status': 'in_progress',
            'progress_notes': 'Started work on mobile device'
        }
        
        response = self.client.patch(
            f'/api/v1/fieldservice/mobile/work-orders/{work_order_id}/',
            update_data
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['status'], 'in_progress')

    def test_mobile_location_tracking(self):
        """Test mobile location tracking and GPS verification."""
        self.authenticate_mobile_user()
        
        # Test location update
        location_data = {
            'latitude': 34.0522,
            'longitude': -118.2437,
            'accuracy': 10.5,
            'altitude': 100.0,
            'heading': 180.5,
            'speed': 25.3,
            'timestamp': timezone.now().isoformat()
        }
        
        response = self.client.post('/api/v1/fieldservice/mobile/location/update/', location_data)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Verify technician location was updated
        self.technician.refresh_from_db()
        self.assertIsNotNone(self.technician.last_known_location)
        self.assertIsNotNone(self.technician.last_location_update)
        
        # Test GPS-based check-in
        property_obj = Property.objects.create(
            name="GPS Test Property",
            property_type="house",
            street_address="789 GPS Test Rd",
            city="Test City",
            state="CA",
            zip_code="90212",
            year_built=2022,
            total_units=1,
            total_square_feet=2500,
            latitude=Decimal('34.0522'),
            longitude=Decimal('-118.2437'),
            tenant=self.tenant
        )
        
        checkin_data = {
            'technician': str(self.technician.id),
            'location': {
                'latitude': 34.0523,  # Very close to property
                'longitude': -118.2438,
                'accuracy': 5.0
            },
            'property_ref': str(property_obj.id),
            'check_in_type': 'work_order',
            'gps_verified': True,
            'verification_radius': 50.0  # meters
        }
        
        response = self.client.post('/api/v1/fieldservice/api/checkins/', checkin_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(response.data['gps_verified'])
        
        # Test check-in too far from property
        distant_checkin_data = {
            'technician': str(self.technician.id),
            'location': {
                'latitude': 34.1522,  # Too far from property
                'longitude': -118.3437,
                'accuracy': 5.0
            },
            'property_ref': str(property_obj.id),
            'check_in_type': 'work_order',
            'gps_verified': False,
            'verification_radius': 50.0
        }
        
        response = self.client.post('/api/v1/fieldservice/api/checkins/', distant_checkin_data)
        # Should still create but with GPS verification failed
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertFalse(response.data['gps_verified'])

    def test_mobile_offline_sync_capabilities(self):
        """Test mobile offline synchronization functionality."""
        self.authenticate_mobile_user()
        
        # Test offline data download
        response = self.client.get('/api/v1/fieldservice/mobile/offline-data/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Verify offline data structure
        required_data_types = [
            'work_orders', 'properties', 'routes', 'checklists',
            'maintenance_categories', 'emergency_contacts', 'vendor_info'
        ]
        
        for data_type in required_data_types:
            self.assertIn(data_type, response.data)
        
        # Verify data is appropriate for technician's territory
        work_orders = response.data['work_orders']
        for work_order in work_orders:
            if 'assigned_technician' in work_order:
                self.assertEqual(work_order['assigned_technician'], str(self.technician.id))
        
        # Test batch sync upload (simulating offline actions)
        sync_data = {
            'device_id': self.device_id,
            'sync_timestamp': timezone.now().isoformat(),
            'offline_actions': [
                {
                    'action_type': 'work_order_update',
                    'local_id': 'local_wo_1',
                    'server_id': None,
                    'data': {
                        'status': 'in_progress',
                        'progress_notes': 'Started work while offline',
                        'timestamp': (timezone.now() - timedelta(hours=2)).isoformat()
                    }
                },
                {
                    'action_type': 'location_update',
                    'local_id': 'local_loc_1',
                    'data': {
                        'latitude': 34.0525,
                        'longitude': -118.2440,
                        'accuracy': 8.0,
                        'timestamp': (timezone.now() - timedelta(hours=1)).isoformat()
                    }
                },
                {
                    'action_type': 'photo_capture',
                    'local_id': 'local_photo_1',
                    'data': {
                        'photo_type': 'before_work',
                        'description': 'Before starting repair',
                        'timestamp': (timezone.now() - timedelta(minutes=30)).isoformat(),
                        'base64_data': 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='  # 1x1 pixel PNG
                    }
                }
            ]
        }
        
        response = self.client.post('/api/v1/fieldservice/mobile/sync/batch/', sync_data)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Verify sync response
        self.assertIn('sync_results', response.data)
        self.assertIn('conflicts', response.data)
        self.assertIn('server_timestamp', response.data)
        
        # Test sync status check
        response = self.client.get('/api/v1/fieldservice/mobile/sync/status/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('last_sync', response.data)
        self.assertIn('pending_uploads', response.data)
        self.assertIn('sync_conflicts', response.data)

    def test_mobile_route_optimization(self):
        """Test mobile route optimization and management."""
        self.authenticate_mobile_user()
        
        # Create multiple properties for route testing
        properties = []
        for i in range(5):
            property_obj = Property.objects.create(
                name=f"Route Property {i+1}",
                property_type="apartment",
                street_address=f"{100+i*10} Route St",
                city="Test City",
                state="CA",
                zip_code="90213",
                year_built=2020,
                total_units=20,
                total_square_feet=30000,
                latitude=Decimal(f'34.{50+i}'),
                longitude=Decimal(f'-118.{20+i}'),
                tenant=self.tenant
            )
            properties.append(property_obj)
        
        # Create work orders at each property
        work_orders = []
        for i, property_obj in enumerate(properties):
            unit = Unit.objects.create(
                property_ref=property_obj,
                unit_number="101",
                unit_type="1br1ba",
                bedrooms=1,
                bathrooms=1,
                square_feet=1000,
                floor_number=1,
                base_rent=Decimal('1600.00')
            )
            
            maintenance_request = MaintenanceRequest.objects.create(
                property_ref=property_obj,
                unit=unit,
                title=f"Route Request {i+1}",
                description=f"Maintenance for route optimization test {i+1}",
                priority="medium",
                category="general",
                tenant=self.tenant
            )
            
            work_order = WorkOrder.objects.create(
                maintenance_request=maintenance_request,
                title=f"Route Work Order {i+1}",
                description=f"Work order for route test {i+1}",
                assigned_technician=self.technician,
                scheduled_date=date.today(),
                estimated_hours=1.5,
                estimated_cost=Decimal('100.00'),
                tenant=self.tenant
            )
            work_orders.append(work_order)
        
        # Test route optimization API
        optimization_data = {
            'technician': str(self.technician.id),
            'work_orders': [str(wo.id) for wo in work_orders],
            'start_location': {
                'latitude': 34.0522,
                'longitude': -118.2437
            },
            'optimization_criteria': 'shortest_time',
            'max_travel_time': 180,  # minutes
            'working_hours': {
                'start': '08:00',
                'end': '17:00'
            }
        }
        
        response = self.client.post('/api/v1/fieldservice/api/route-optimization/', optimization_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        
        # Verify optimized route
        self.assertIn('optimized_route', response.data)
        self.assertIn('total_distance', response.data)
        self.assertIn('total_travel_time', response.data)
        self.assertIn('route_stops', response.data)
        
        route_id = response.data['id']
        
        # Test mobile routes API
        response = self.client.get('/api/v1/fieldservice/mobile/routes/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Find our optimized route
        route_found = False
        for route in response.data['results']:
            if route['id'] == str(route_id):
                route_found = True
                self.assertIn('route_stops', route)
                self.assertEqual(len(route['route_stops']), len(work_orders))
                break
        
        self.assertTrue(route_found, "Optimized route not found in mobile routes API")

    def test_mobile_emergency_dispatch(self):
        """Test mobile emergency dispatch and response workflow."""
        self.authenticate_mobile_user()
        
        # Create emergency-capable property
        property_obj = Property.objects.create(
            name="Emergency Test Property",
            property_type="apartment",
            street_address="911 Emergency Blvd",
            city="Test City",
            state="CA",
            zip_code="90911",
            year_built=2023,
            total_units=100,
            total_square_feet=150000,
            latitude=Decimal('34.0522'),
            longitude=Decimal('-118.2437'),
            tenant=self.tenant
        )
        
        unit = Unit.objects.create(
            property_ref=property_obj,
            unit_number="911",
            unit_type="2br2ba",
            bedrooms=2,
            bathrooms=2,
            square_feet=1200,
            floor_number=9,
            base_rent=Decimal('2200.00')
        )
        
        # Create emergency dispatch
        emergency_data = {
            'property_ref': str(property_obj.id),
            'unit': str(unit.id),
            'emergency_type': 'water_leak',
            'severity': 'critical',
            'description': 'Major pipe burst flooding apartment',
            'reported_by_phone': '555-EMERGENCY',
            'location_details': 'Unit 911, master bathroom',
            'tenant_on_site': True,
            'emergency_contact_notified': True
        }
        
        # Admin creates emergency
        self.authenticate_admin()
        response = self.client.post('/api/v1/fieldservice/api/emergencies/', emergency_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        emergency_id = response.data['id']
        
        # Test mobile emergency alerts
        self.authenticate_mobile_user()
        response = self.client.get('/api/v1/fieldservice/mobile/emergencies/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Find our emergency
        emergency_found = False
        for emergency in response.data['results']:
            if emergency['id'] == str(emergency_id):
                emergency_found = True
                self.assertEqual(emergency['emergency_type'], 'water_leak')
                self.assertEqual(emergency['severity'], 'critical')
                break
        
        self.assertTrue(emergency_found, "Emergency not found in mobile alerts")
        
        # Test accepting emergency dispatch
        accept_data = {
            'technician': str(self.technician.id),
            'estimated_arrival': (timezone.now() + timedelta(minutes=15)).isoformat(),
            'response_notes': 'En route with water extraction equipment'
        }
        
        response = self.client.patch(
            f'/api/v1/fieldservice/api/emergencies/{emergency_id}/accept/',
            accept_data
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['status'], 'dispatched')
        self.assertEqual(response.data['assigned_technician'], str(self.technician.id))
        
        # Test emergency status updates
        status_update_data = {
            'status': 'in_progress',
            'progress_notes': 'On site, water main shut off, assessing damage',
            'current_location': {
                'latitude': 34.0522,
                'longitude': -118.2437
            }
        }
        
        response = self.client.patch(
            f'/api/v1/fieldservice/api/emergencies/{emergency_id}/',
            status_update_data
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['status'], 'in_progress')

    def test_mobile_photo_upload_and_management(self):
        """Test mobile photo capture and upload functionality."""
        self.authenticate_mobile_user()
        
        # Create work order for photo testing
        property_obj = Property.objects.create(
            name="Photo Test Property",
            property_type="house",
            street_address="123 Photo St",
            city="Test City",
            state="CA",
            zip_code="90214",
            year_built=2021,
            total_units=1,
            total_square_feet=2000,
            tenant=self.tenant
        )
        
        unit = Unit.objects.create(
            property_ref=property_obj,
            unit_number="1",
            unit_type="3br2ba",
            bedrooms=3,
            bathrooms=2,
            square_feet=2000,
            floor_number=1,
            base_rent=Decimal('2800.00')
        )
        
        maintenance_request = MaintenanceRequest.objects.create(
            property_ref=property_obj,
            unit=unit,
            title="Photo Test Request",
            description="Request for photo testing",
            priority="low",
            category="general",
            tenant=self.tenant
        )
        
        work_order = WorkOrder.objects.create(
            maintenance_request=maintenance_request,
            title="Photo Test Work Order",
            description="Work order for photo testing",
            assigned_technician=self.technician,
            scheduled_date=date.today(),
            estimated_hours=1.0,
            estimated_cost=Decimal('75.00'),
            tenant=self.tenant
        )
        
        # Test photo upload
        photo_data = {
            'work_order': str(work_order.id),
            'photo_type': 'before_work',
            'description': 'Before starting repair work',
            'location': {
                'latitude': 34.0522,
                'longitude': -118.2437
            },
            'timestamp': timezone.now().isoformat(),
            'image_data': 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',  # Base64 1x1 pixel PNG
            'compression_quality': 85,
            'original_size': {'width': 1920, 'height': 1080}
        }
        
        response = self.client.post('/api/v1/fieldservice/api/photos/', photo_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        photo_id = response.data['id']
        
        # Test photo retrieval
        response = self.client.get(f'/api/v1/fieldservice/api/photos/{photo_id}/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['photo_type'], 'before_work')
        
        # Test multiple photo upload for work order
        for photo_type in ['during_work', 'after_work', 'damage_assessment']:
            photo_data['photo_type'] = photo_type
            photo_data['description'] = f'Photo taken {photo_type.replace("_", " ")}'
            
            response = self.client.post('/api/v1/fieldservice/api/photos/', photo_data)
            self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        
        # Test photo list for work order
        response = self.client.get(f'/api/v1/fieldservice/api/photos/?work_order={work_order.id}')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data['results']), 4)  # 4 photos total

    def test_mobile_device_settings_and_sync(self):
        """Test mobile device settings and synchronization preferences."""
        self.authenticate_mobile_user()
        
        # Test device settings retrieval
        response = self.client.get('/api/v1/fieldservice/mobile/device/settings/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Should return default settings for new device
        expected_settings = [
            'sync_frequency', 'offline_storage_limit', 'photo_quality',
            'gps_accuracy', 'battery_optimization', 'notification_preferences'
        ]
        
        for setting in expected_settings:
            self.assertIn(setting, response.data)
        
        # Test updating device settings
        settings_update = {
            'sync_frequency': 300,  # 5 minutes
            'offline_storage_limit': 1024,  # 1GB in MB
            'photo_quality': 'high',
            'gps_accuracy': 'high',
            'battery_optimization': True,
            'notification_preferences': {
                'emergency_alerts': True,
                'work_order_updates': True,
                'route_changes': True,
                'sync_completion': False
            },
            'auto_sync_wifi_only': True,
            'compress_photos': True
        }
        
        response = self.client.patch('/api/v1/fieldservice/mobile/device/settings/', settings_update)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Verify settings were updated
        for key, value in settings_update.items():
            self.assertEqual(response.data[key], value)
        
        # Test offline sync with updated preferences
        response = self.client.get('/api/v1/fieldservice/mobile/offline-data/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Should respect offline storage limits and other preferences
        self.assertIn('data_size_estimate', response.data)
        self.assertIn('compression_applied', response.data)

    @patch('apps.fieldservice.services.GPSService.verify_location')
    def test_mobile_gps_verification_workflow(self, mock_gps_verify):
        """Test GPS verification workflow with mocked GPS service."""
        self.authenticate_mobile_user()
        
        # Mock GPS verification success
        mock_gps_verify.return_value = {
            'verified': True,
            'distance': 25.3,
            'accuracy': 10.0
        }
        
        # Create property with GPS coordinates
        property_obj = Property.objects.create(
            name="GPS Verification Property",
            property_type="apartment",
            street_address="555 GPS Test Ave",
            city="Test City",
            state="CA",
            zip_code="90215",
            year_built=2022,
            total_units=25,
            total_square_feet=37500,
            latitude=Decimal('34.0522'),
            longitude=Decimal('-118.2437'),
            tenant=self.tenant
        )
        
        # Test GPS-verified check-in
        checkin_data = {
            'technician': str(self.technician.id),
            'location': {
                'latitude': 34.0521,  # Close to property
                'longitude': -118.2436,
                'accuracy': 10.0
            },
            'property_ref': str(property_obj.id),
            'check_in_type': 'maintenance',
            'require_gps_verification': True,
            'verification_radius': 50.0
        }
        
        response = self.client.post('/api/v1/fieldservice/api/checkins/', checkin_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(response.data['gps_verified'])
        
        # Mock GPS verification failure
        mock_gps_verify.return_value = {
            'verified': False,
            'distance': 150.5,
            'accuracy': 25.0,
            'error': 'Location too far from property'
        }
        
        # Test failed GPS verification
        failed_checkin_data = checkin_data.copy()
        failed_checkin_data['location'] = {
            'latitude': 34.0600,  # Too far
            'longitude': -118.2500,
            'accuracy': 25.0
        }
        
        response = self.client.post('/api/v1/fieldservice/api/checkins/', failed_checkin_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertFalse(response.data['gps_verified'])
        self.assertIn('gps_verification_error', response.data)

    def test_mobile_concurrent_sync_operations(self):
        """Test handling of concurrent mobile sync operations."""
        import threading
        import time
        
        self.authenticate_mobile_user()
        
        results = []
        errors = []
        
        def sync_operation(sync_id):
            """Perform sync operation in thread."""
            try:
                client = APIClient()
                client.force_authenticate(user=self.technician_user)
                client.defaults['HTTP_X_TENANT'] = self.technician_user.tenant.subdomain
                client.defaults['HTTP_X_DEVICE_ID'] = f'device_{sync_id}'
                
                sync_data = {
                    'device_id': f'device_{sync_id}',
                    'sync_timestamp': timezone.now().isoformat(),
                    'offline_actions': [
                        {
                            'action_type': 'location_update',
                            'local_id': f'loc_{sync_id}',
                            'data': {
                                'latitude': 34.0522 + (sync_id * 0.001),
                                'longitude': -118.2437 + (sync_id * 0.001),
                                'accuracy': 10.0,
                                'timestamp': timezone.now().isoformat()
                            }
                        }
                    ]
                }
                
                response = client.post('/api/v1/fieldservice/mobile/sync/batch/', sync_data)
                results.append({
                    'sync_id': sync_id,
                    'status_code': response.status_code,
                    'has_conflicts': 'conflicts' in response.data and len(response.data['conflicts']) > 0
                })
                
            except Exception as e:
                errors.append(f"Sync {sync_id}: {str(e)}")
        
        # Start multiple sync operations
        threads = []
        for i in range(3):
            thread = threading.Thread(target=sync_operation, args=(i,))
            threads.append(thread)
            thread.start()
        
        # Wait for all threads
        for thread in threads:
            thread.join()
        
        # Verify all sync operations completed successfully
        self.assertEqual(len(errors), 0, f"Sync errors occurred: {errors}")
        self.assertEqual(len(results), 3)
        
        for result in results:
            self.assertEqual(result['status_code'], status.HTTP_200_OK)


@pytest.mark.integration
class MobilePerformanceTestCase(TransactionTestCase):
    """
    Mobile API Performance Tests
    Tests performance characteristics of mobile APIs
    """
    
    def setUp(self):
        """Set up performance test environment."""
        self.client = APIClient()
        
        self.tenant = Tenant.objects.create(
            name="Mobile Performance Test",
            subdomain="performance",
            is_active=True
        )
        
        User = get_user_model()
        self.technician_user = User.objects.create_user(
            username='perf_tech',
            email='perf@test.com',
            password='PerfPass123!',
            tenant=self.tenant,
            role='field_technician'
        )
        
        # Create technician
        territory = ServiceTerritory.objects.create(
            name="Performance Territory",
            tenant=self.tenant
        )
        
        self.technician = FieldServiceTechnician.objects.create(
            user=self.technician_user,
            employee_id="PERF001",
            tenant=self.tenant
        )
        self.technician.territories.add(territory)

    def authenticate_mobile_user(self):
        """Authenticate mobile user."""
        self.client.force_authenticate(user=self.technician_user)
        self.client.defaults['HTTP_X_TENANT'] = self.technician_user.tenant.subdomain
        self.client.defaults['HTTP_X_DEVICE_ID'] = 'perf_device_001'

    def test_mobile_dashboard_response_time(self):
        """Test mobile dashboard API response time under load."""
        import time
        
        self.authenticate_mobile_user()
        
        # Create test data
        property_obj = Property.objects.create(
            name="Performance Property",
            property_type="apartment",
            street_address="123 Perf St",
            city="Test City",
            state="CA",
            zip_code="90216",
            year_built=2020,
            total_units=100,
            total_square_feet=150000,
            tenant=self.tenant
        )
        
        # Create multiple work orders
        for i in range(50):
            unit = Unit.objects.create(
                property_ref=property_obj,
                unit_number=f"{100+i}",
                unit_type="1br1ba",
                bedrooms=1,
                bathrooms=1,
                square_feet=1000,
                floor_number=(i // 10) + 1,
                base_rent=Decimal('1500.00')
            )
            
            maintenance_request = MaintenanceRequest.objects.create(
                property_ref=property_obj,
                unit=unit,
                title=f"Performance Request {i+1}",
                description=f"Performance test request {i+1}",
                priority="medium",
                category="general",
                tenant=self.tenant
            )
            
            WorkOrder.objects.create(
                maintenance_request=maintenance_request,
                title=f"Performance Work Order {i+1}",
                assigned_technician=self.technician,
                scheduled_date=date.today(),
                estimated_hours=2.0,
                estimated_cost=Decimal('120.00'),
                tenant=self.tenant
            )
        
        # Test response times
        response_times = []
        
        for _ in range(10):
            start_time = time.time()
            response = self.client.get('/api/v1/fieldservice/mobile/dashboard/')
            end_time = time.time()
            
            self.assertEqual(response.status_code, status.HTTP_200_OK)
            response_times.append(end_time - start_time)
        
        # Verify performance requirements
        avg_response_time = sum(response_times) / len(response_times)
        max_response_time = max(response_times)
        
        # Mobile dashboard should respond within 2 seconds on average
        self.assertLess(avg_response_time, 2.0, f"Average response time {avg_response_time:.2f}s exceeds 2s limit")
        self.assertLess(max_response_time, 5.0, f"Max response time {max_response_time:.2f}s exceeds 5s limit")

    def test_offline_data_download_performance(self):
        """Test offline data download size and performance."""
        import time
        import sys
        
        self.authenticate_mobile_user()
        
        start_time = time.time()
        response = self.client.get('/api/v1/fieldservice/mobile/offline-data/')
        end_time = time.time()
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Check response time (should be under 10 seconds)
        response_time = end_time - start_time
        self.assertLess(response_time, 10.0, f"Offline data download took {response_time:.2f}s, exceeds 10s limit")
        
        # Check data size (estimate)
        response_size = sys.getsizeof(str(response.data))
        max_size_mb = 50 * 1024 * 1024  # 50MB limit
        
        self.assertLess(response_size, max_size_mb, f"Offline data size {response_size/1024/1024:.2f}MB exceeds 50MB limit")


if __name__ == '__main__':
    pytest.main([__file__, '-v'])