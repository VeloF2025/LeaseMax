"""
LeaseMax Load Testing with Locust
Comprehensive performance testing for 100+ concurrent users across all system components.
Tests API endpoints, database performance, and system scalability under realistic load.
"""

import json
import random
import string
import time
from decimal import Decimal
from datetime import datetime, date, timedelta
from locust import HttpUser, task, between, events
from locust.exception import RescheduleTask


class LeaseMaxUser(HttpUser):
    """Base class for LeaseMax load testing users."""
    
    wait_time = between(1, 5)  # Wait 1-5 seconds between tasks
    
    def on_start(self):
        """Initialize user session and authenticate."""
        self.tenant_subdomain = "loadtest"
        self.device_id = self.generate_device_id()
        self.auth_token = None
        self.user_data = None
        self.tenant_data = None
        
        # Set default headers
        self.client.headers.update({
            'Content-Type': 'application/json',
            'X-Tenant': self.tenant_subdomain,
            'X-Device-ID': self.device_id,
            'X-App-Version': '2.1.0'
        })
        
        # Setup test data
        self.setup_test_data()
        
        # Authenticate
        self.authenticate()
    
    def generate_device_id(self):
        """Generate unique device ID."""
        return f"load_test_{''.join(random.choices(string.ascii_lowercase + string.digits, k=10))}"
    
    def generate_random_string(self, length=8):
        """Generate random string for test data."""
        return ''.join(random.choices(string.ascii_lowercase, k=length))
    
    def setup_test_data(self):
        """Setup test data for load testing."""
        # Property types and configurations
        self.property_types = ['apartment', 'house', 'condo', 'townhouse', 'commercial']
        self.unit_types = ['studio', '1br1ba', '2br1ba', '2br2ba', '3br2ba', '3br3ba']
        self.maintenance_categories = ['plumbing', 'electrical', 'hvac', 'appliance_repair', 'general']
        self.priorities = ['low', 'medium', 'high', 'urgent']
        
        # Sample addresses for properties
        self.addresses = [
            {'street': '123 Main St', 'city': 'Los Angeles', 'state': 'CA', 'zip': '90210'},
            {'street': '456 Oak Ave', 'city': 'Beverly Hills', 'state': 'CA', 'zip': '90211'},
            {'street': '789 Pine Rd', 'city': 'Santa Monica', 'state': 'CA', 'zip': '90401'},
            {'street': '321 Elm Blvd', 'city': 'West Hollywood', 'state': 'CA', 'zip': '90069'},
            {'street': '654 Maple Dr', 'city': 'Culver City', 'state': 'CA', 'zip': '90230'}
        ]
    
    def authenticate(self):
        """Authenticate user for API access."""
        # Create test user if needed
        username = f"loadtest_{self.generate_random_string()}"
        password = "LoadTest123!"
        
        # Register user
        register_data = {
            'username': username,
            'email': f"{username}@loadtest.com",
            'password': password,
            'tenant_name': 'Load Test Tenant'
        }
        
        with self.client.post('/api/v1/auth/register/', json=register_data, catch_response=True) as response:
            if response.status_code == 201:
                response.success()
                self.user_data = response.json()
            elif response.status_code == 400:
                # User might already exist, try login
                response.success()
            else:
                response.failure(f"Registration failed: {response.status_code}")
        
        # Login
        login_data = {
            'username': username,
            'password': password
        }
        
        with self.client.post('/api/v1/auth/login/', json=login_data, catch_response=True) as response:
            if response.status_code == 200:
                response.success()
                auth_data = response.json()
                self.auth_token = auth_data.get('access_token')
                self.client.headers.update({
                    'Authorization': f'Bearer {self.auth_token}'
                })
            else:
                response.failure(f"Login failed: {response.status_code}")
                raise RescheduleTask()


class PropertyManagerUser(LeaseMaxUser):
    """Property manager user performing property management tasks."""
    
    weight = 30  # 30% of users are property managers
    
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.created_properties = []
        self.created_units = []
    
    @task(15)
    def list_properties(self):
        """List properties with various filters."""
        params = {}
        
        # Random filtering
        if random.choice([True, False]):
            params['property_type'] = random.choice(self.property_types)
        
        if random.choice([True, False]):
            params['page_size'] = random.randint(10, 50)
        
        if random.choice([True, False]):
            params['search'] = random.choice(['test', 'apartment', 'house'])
        
        with self.client.get('/api/v1/properties/properties/', params=params, catch_response=True) as response:
            if response.status_code == 200:
                response.success()
                data = response.json()
                if 'results' in data and data['results']:
                    # Store property IDs for later use
                    for prop in data['results'][:5]:  # Limit to avoid memory issues
                        if prop['id'] not in self.created_properties:
                            self.created_properties.append(prop['id'])
            else:
                response.failure(f"Failed to list properties: {response.status_code}")
    
    @task(8)
    def create_property(self):
        """Create new property."""
        address = random.choice(self.addresses)
        
        property_data = {
            'name': f"Load Test Property {self.generate_random_string()}",
            'property_type': random.choice(self.property_types),
            'street_address': address['street'],
            'city': address['city'],
            'state': address['state'],
            'zip_code': address['zip'],
            'year_built': random.randint(1990, 2023),
            'total_units': random.randint(5, 100),
            'total_square_feet': random.randint(5000, 150000),
            'purchase_price': str(random.randint(500000, 5000000)),
            'market_value': str(random.randint(600000, 6000000))
        }
        
        with self.client.post('/api/v1/properties/properties/', json=property_data, catch_response=True) as response:
            if response.status_code == 201:
                response.success()
                property_id = response.json()['id']
                self.created_properties.append(property_id)
            else:
                response.failure(f"Failed to create property: {response.status_code}")
    
    @task(12)
    def view_property_details(self):
        """View property details."""
        if not self.created_properties:
            return
        
        property_id = random.choice(self.created_properties)
        
        with self.client.get(f'/api/v1/properties/properties/{property_id}/', catch_response=True) as response:
            if response.status_code == 200:
                response.success()
            else:
                response.failure(f"Failed to view property {property_id}: {response.status_code}")
    
    @task(10)
    def create_unit(self):
        """Create unit for property."""
        if not self.created_properties:
            return
        
        property_id = random.choice(self.created_properties)
        
        unit_data = {
            'property_ref': property_id,
            'unit_number': f"{random.randint(100, 999)}",
            'unit_type': random.choice(self.unit_types),
            'bedrooms': random.randint(0, 4),
            'bathrooms': random.randint(1, 3),
            'square_feet': random.randint(500, 2500),
            'floor_number': random.randint(1, 20),
            'base_rent': str(random.randint(800, 5000)),
            'security_deposit': str(random.randint(800, 5000)),
            'has_balcony': random.choice([True, False]),
            'has_parking': random.choice([True, False]),
            'pets_allowed': random.choice([True, False])
        }
        
        with self.client.post('/api/v1/properties/units/', json=unit_data, catch_response=True) as response:
            if response.status_code == 201:
                response.success()
                unit_id = response.json()['id']
                self.created_units.append(unit_id)
            else:
                response.failure(f"Failed to create unit: {response.status_code}")
    
    @task(5)
    def bulk_unit_operations(self):
        """Perform bulk operations on units."""
        if len(self.created_units) < 2:
            return
        
        unit_ids = random.sample(self.created_units, min(5, len(self.created_units)))
        
        # Bulk rent increase
        bulk_data = {
            'unit_ids': unit_ids,
            'rent_increase_percentage': random.uniform(2.0, 8.0)
        }
        
        with self.client.post('/api/v1/properties/units/bulk_rent_increase/', json=bulk_data, catch_response=True) as response:
            if response.status_code == 200:
                response.success()
            else:
                response.failure(f"Failed bulk rent increase: {response.status_code}")
    
    @task(6)
    def property_occupancy_report(self):
        """Generate property occupancy reports."""
        if not self.created_properties:
            return
        
        property_id = random.choice(self.created_properties)
        
        with self.client.get(f'/api/v1/properties/properties/{property_id}/occupancy_summary/', catch_response=True) as response:
            if response.status_code == 200:
                response.success()
            else:
                response.failure(f"Failed to get occupancy report: {response.status_code}")


class MaintenanceUser(LeaseMaxUser):
    """User performing maintenance management tasks."""
    
    weight = 25  # 25% of users are maintenance staff
    
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.maintenance_requests = []
        self.work_orders = []
        self.vendors = []
    
    @task(12)
    def list_maintenance_requests(self):
        """List maintenance requests with filters."""
        params = {}
        
        if random.choice([True, False]):
            params['priority'] = random.choice(self.priorities)
        
        if random.choice([True, False]):
            params['category'] = random.choice(self.maintenance_categories)
        
        if random.choice([True, False]):
            params['status'] = random.choice(['open', 'in_progress', 'resolved'])
        
        with self.client.get('/api/v1/maintenance/api/requests/', params=params, catch_response=True) as response:
            if response.status_code == 200:
                response.success()
                data = response.json()
                if 'results' in data and data['results']:
                    for req in data['results'][:5]:
                        if req['id'] not in self.maintenance_requests:
                            self.maintenance_requests.append(req['id'])
            else:
                response.failure(f"Failed to list maintenance requests: {response.status_code}")
    
    @task(8)
    def create_maintenance_request(self):
        """Create maintenance request."""
        # First get a property to create request for
        with self.client.get('/api/v1/properties/properties/?page_size=10', catch_response=True) as response:
            if response.status_code != 200:
                return
            
            properties = response.json().get('results', [])
            if not properties:
                return
            
            property_data = random.choice(properties)
            property_id = property_data['id']
        
        # Get units for the property
        with self.client.get(f'/api/v1/properties/units/?property_ref={property_id}', catch_response=True) as response:
            if response.status_code != 200:
                return
            
            units = response.json().get('results', [])
            if not units:
                return
            
            unit_id = random.choice(units)['id']
        
        # Create maintenance request
        request_data = {
            'property_ref': property_id,
            'unit': unit_id,
            'title': f"Load Test Request {self.generate_random_string()}",
            'description': f"Maintenance issue description {self.generate_random_string()}",
            'priority': random.choice(self.priorities),
            'category': random.choice(self.maintenance_categories)
        }
        
        with self.client.post('/api/v1/maintenance/api/requests/', json=request_data, catch_response=True) as response:
            if response.status_code == 201:
                response.success()
                request_id = response.json()['id']
                self.maintenance_requests.append(request_id)
            else:
                response.failure(f"Failed to create maintenance request: {response.status_code}")
    
    @task(6)
    def create_vendor(self):
        """Create maintenance vendor."""
        vendor_data = {
            'name': f"Load Test Vendor {self.generate_random_string()}",
            'company_name': f"Load Test Company {self.generate_random_string()} LLC",
            'email': f"vendor{self.generate_random_string()}@loadtest.com",
            'phone': f"555-{random.randint(1000, 9999)}",
            'specialties': random.sample(self.maintenance_categories, random.randint(1, 3)),
            'hourly_rate': str(random.randint(50, 150)),
            'is_emergency_available': random.choice([True, False]),
            'rating': round(random.uniform(3.0, 5.0), 1)
        }
        
        with self.client.post('/api/v1/maintenance/api/vendors/', json=vendor_data, catch_response=True) as response:
            if response.status_code == 201:
                response.success()
                vendor_id = response.json()['id']
                self.vendors.append(vendor_id)
            else:
                response.failure(f"Failed to create vendor: {response.status_code}")
    
    @task(10)
    def create_work_order(self):
        """Create work order from maintenance request."""
        if not self.maintenance_requests or not self.vendors:
            return
        
        request_id = random.choice(self.maintenance_requests)
        vendor_id = random.choice(self.vendors)
        
        work_order_data = {
            'maintenance_request': request_id,
            'vendor': vendor_id,
            'title': f"Load Test Work Order {self.generate_random_string()}",
            'description': f"Work order description {self.generate_random_string()}",
            'scheduled_date': (date.today() + timedelta(days=random.randint(1, 7))).isoformat(),
            'estimated_hours': round(random.uniform(1.0, 8.0), 1),
            'estimated_cost': str(random.randint(50, 500))
        }
        
        with self.client.post('/api/v1/maintenance/api/work-orders/', json=work_order_data, catch_response=True) as response:
            if response.status_code == 201:
                response.success()
                work_order_id = response.json()['id']
                self.work_orders.append(work_order_id)
            else:
                response.failure(f"Failed to create work order: {response.status_code}")
    
    @task(8)
    def update_work_order_status(self):
        """Update work order status and add costs."""
        if not self.work_orders:
            return
        
        work_order_id = random.choice(self.work_orders)
        
        # Complete work order
        completion_data = {
            'actual_hours': round(random.uniform(1.0, 6.0), 1),
            'actual_cost': str(random.randint(75, 450)),
            'completion_notes': f"Work completed: {self.generate_random_string()}",
            'work_performed': [
                f"Task 1: {self.generate_random_string()}",
                f"Task 2: {self.generate_random_string()}"
            ]
        }
        
        with self.client.patch(f'/api/v1/maintenance/api/work-orders/{work_order_id}/complete/', json=completion_data, catch_response=True) as response:
            if response.status_code == 200:
                response.success()
            else:
                response.failure(f"Failed to complete work order: {response.status_code}")
    
    @task(5)
    def maintenance_statistics(self):
        """Get maintenance statistics."""
        with self.client.get('/api/v1/maintenance/api/requests/statistics/', catch_response=True) as response:
            if response.status_code == 200:
                response.success()
            else:
                response.failure(f"Failed to get maintenance statistics: {response.status_code}")


class FieldTechnicianUser(LeaseMaxUser):
    """Field technician using mobile API."""
    
    weight = 20  # 20% of users are field technicians
    
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.current_location = {
            'latitude': 34.0522 + random.uniform(-0.1, 0.1),
            'longitude': -118.2437 + random.uniform(-0.1, 0.1)
        }
    
    @task(15)
    def mobile_dashboard(self):
        """Load mobile dashboard."""
        with self.client.get('/api/v1/fieldservice/mobile/dashboard/', catch_response=True) as response:
            if response.status_code == 200:
                response.success()
            else:
                response.failure(f"Failed to load mobile dashboard: {response.status_code}")
    
    @task(12)
    def mobile_work_orders(self):
        """Get mobile work orders."""
        params = {
            'status': random.choice(['assigned', 'in_progress']),
            'page_size': random.randint(10, 25)
        }
        
        with self.client.get('/api/v1/fieldservice/mobile/work-orders/', params=params, catch_response=True) as response:
            if response.status_code == 200:
                response.success()
            else:
                response.failure(f"Failed to get mobile work orders: {response.status_code}")
    
    @task(10)
    def update_location(self):
        """Update technician location."""
        # Simulate movement
        self.current_location['latitude'] += random.uniform(-0.001, 0.001)
        self.current_location['longitude'] += random.uniform(-0.001, 0.001)
        
        location_data = {
            'latitude': self.current_location['latitude'],
            'longitude': self.current_location['longitude'],
            'accuracy': random.uniform(5.0, 20.0),
            'timestamp': datetime.now().isoformat()
        }
        
        with self.client.post('/api/v1/fieldservice/mobile/location/update/', json=location_data, catch_response=True) as response:
            if response.status_code == 200:
                response.success()
            else:
                response.failure(f"Failed to update location: {response.status_code}")
    
    @task(8)
    def mobile_checkin(self):
        """Perform mobile check-in."""
        checkin_data = {
            'location': self.current_location,
            'check_in_type': random.choice(['work_order', 'maintenance', 'inspection']),
            'gps_verified': True
        }
        
        with self.client.post('/api/v1/fieldservice/mobile/checkin/', json=checkin_data, catch_response=True) as response:
            if response.status_code in [200, 201]:
                response.success()
            else:
                response.failure(f"Failed mobile check-in: {response.status_code}")
    
    @task(6)
    def offline_data_sync(self):
        """Sync offline data."""
        sync_data = {
            'device_id': self.device_id,
            'sync_timestamp': datetime.now().isoformat(),
            'offline_actions': [
                {
                    'action_type': 'location_update',
                    'local_id': f'loc_{random.randint(1000, 9999)}',
                    'data': {
                        'latitude': self.current_location['latitude'],
                        'longitude': self.current_location['longitude'],
                        'timestamp': datetime.now().isoformat()
                    }
                }
            ]
        }
        
        with self.client.post('/api/v1/fieldservice/mobile/sync/batch/', json=sync_data, catch_response=True) as response:
            if response.status_code == 200:
                response.success()
            else:
                response.failure(f"Failed offline sync: {response.status_code}")
    
    @task(4)
    def mobile_routes(self):
        """Get mobile routes."""
        with self.client.get('/api/v1/fieldservice/mobile/routes/', catch_response=True) as response:
            if response.status_code == 200:
                response.success()
            else:
                response.failure(f"Failed to get mobile routes: {response.status_code}")


class FinancialUser(LeaseMaxUser):
    """User performing financial operations."""
    
    weight = 15  # 15% of users are financial staff
    
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.accounts = []
        self.transactions = []
    
    @task(10)
    def list_accounts(self):
        """List financial accounts."""
        with self.client.get('/api/v1/financial/accounts/', catch_response=True) as response:
            if response.status_code == 200:
                response.success()
                data = response.json()
                if 'results' in data:
                    for account in data['results'][:5]:
                        if account['id'] not in self.accounts:
                            self.accounts.append(account['id'])
            else:
                response.failure(f"Failed to list accounts: {response.status_code}")
    
    @task(6)
    def create_transaction(self):
        """Create financial transaction."""
        if not self.accounts:
            return
        
        account_id = random.choice(self.accounts)
        
        transaction_data = {
            'account': account_id,
            'amount': str(random.randint(100, 5000)),
            'transaction_type': random.choice(['debit', 'credit']),
            'description': f"Load test transaction {self.generate_random_string()}",
            'transaction_date': date.today().isoformat()
        }
        
        with self.client.post('/api/v1/financial/transactions/', json=transaction_data, catch_response=True) as response:
            if response.status_code == 201:
                response.success()
                transaction_id = response.json()['id']
                self.transactions.append(transaction_id)
            else:
                response.failure(f"Failed to create transaction: {response.status_code}")
    
    @task(8)
    def generate_reports(self):
        """Generate financial reports."""
        report_types = ['income_statement', 'cash_flow', 'balance_sheet']
        report_type = random.choice(report_types)
        
        params = {
            'start_date': (date.today() - timedelta(days=30)).isoformat(),
            'end_date': date.today().isoformat()
        }
        
        with self.client.get(f'/api/v1/financial/reports/{report_type}/', params=params, catch_response=True) as response:
            if response.status_code == 200:
                response.success()
            else:
                response.failure(f"Failed to generate {report_type}: {response.status_code}")


class TenantUser(LeaseMaxUser):
    """Tenant user performing tenant-specific tasks."""
    
    weight = 10  # 10% of users are tenants
    
    @task(15)
    def tenant_dashboard(self):
        """Access tenant dashboard."""
        with self.client.get('/api/v1/tenants/dashboard/', catch_response=True) as response:
            if response.status_code == 200:
                response.success()
            else:
                response.failure(f"Failed to load tenant dashboard: {response.status_code}")
    
    @task(8)
    def submit_maintenance_request(self):
        """Submit maintenance request as tenant."""
        # Get available properties first
        with self.client.get('/api/v1/properties/properties/?page_size=5', catch_response=True) as response:
            if response.status_code != 200:
                return
            
            properties = response.json().get('results', [])
            if not properties:
                return
            
            property_data = random.choice(properties)
            property_id = property_data['id']
        
        request_data = {
            'property_ref': property_id,
            'title': f"Tenant request {self.generate_random_string()}",
            'description': f"Issue description from tenant {self.generate_random_string()}",
            'priority': random.choice(['low', 'medium']),  # Tenants typically submit lower priority
            'category': random.choice(self.maintenance_categories)
        }
        
        with self.client.post('/api/v1/maintenance/api/requests/tenant-requests/', json=request_data, catch_response=True) as response:
            if response.status_code == 201:
                response.success()
            else:
                response.failure(f"Failed to submit tenant request: {response.status_code}")
    
    @task(12)
    def view_lease_info(self):
        """View lease information."""
        with self.client.get('/api/v1/leases/leases/?tenant=me', catch_response=True) as response:
            if response.status_code == 200:
                response.success()
            else:
                response.failure(f"Failed to view lease info: {response.status_code}")
    
    @task(6)
    def view_payment_history(self):
        """View payment history."""
        with self.client.get('/api/v1/leases/payments/?tenant=me', catch_response=True) as response:
            if response.status_code == 200:
                response.success()
            else:
                response.failure(f"Failed to view payment history: {response.status_code}")


# Event hooks for monitoring and reporting
@events.request.add_listener
def on_request(request_type, name, response_time, response_length, exception, context, **kwargs):
    """Log request performance metrics."""
    if response_time > 5000:  # Log slow requests (>5 seconds)
        print(f"SLOW REQUEST: {request_type} {name} took {response_time}ms")

@events.user_error.add_listener  
def on_user_error(user_instance, exception, tb, **kwargs):
    """Log user errors."""
    print(f"USER ERROR: {user_instance.__class__.__name__} - {exception}")

@events.test_start.add_listener
def on_test_start(environment, **kwargs):
    """Initialize test environment."""
    print("Starting LeaseMax load test...")
    print(f"Target host: {environment.host}")

@events.test_stop.add_listener
def on_test_stop(environment, **kwargs):
    """Clean up after test."""
    print("LeaseMax load test completed.")
    
    # Print performance summary
    stats = environment.stats.total
    print(f"Total requests: {stats.num_requests}")
    print(f"Total failures: {stats.num_failures}")
    print(f"Average response time: {stats.avg_response_time:.2f}ms")
    print(f"Max response time: {stats.max_response_time}ms")
    print(f"Requests per second: {stats.current_rps:.2f}")
    
    # Alert on performance issues
    if stats.avg_response_time > 2000:
        print("WARNING: Average response time exceeds 2 seconds")
    
    if stats.num_failures / stats.num_requests > 0.05:
        print("WARNING: Failure rate exceeds 5%")


# Performance test scenarios
class LightLoadTest(LeaseMaxUser):
    """Light load test - 10-25 users."""
    weight = 100
    wait_time = between(2, 8)
    
    tasks = [
        PropertyManagerUser.list_properties,
        MaintenanceUser.list_maintenance_requests,
        FieldTechnicianUser.mobile_dashboard,
        TenantUser.tenant_dashboard
    ]


class MediumLoadTest(LeaseMaxUser):
    """Medium load test - 25-75 users."""
    weight = 100
    wait_time = between(1, 5)
    
    tasks = [
        PropertyManagerUser.list_properties,
        PropertyManagerUser.create_property,
        MaintenanceUser.create_maintenance_request,
        FieldTechnicianUser.mobile_work_orders,
        FinancialUser.list_accounts
    ]


class HeavyLoadTest(LeaseMaxUser):
    """Heavy load test - 75-150+ users."""
    weight = 100
    wait_time = between(0.5, 3)
    
    tasks = [
        PropertyManagerUser.list_properties,
        PropertyManagerUser.create_property,
        PropertyManagerUser.bulk_unit_operations,
        MaintenanceUser.create_work_order,
        FieldTechnicianUser.update_location,
        FinancialUser.create_transaction
    ]


# Command line usage examples:
# Light load: locust -f locustfile.py --users 25 --spawn-rate 2 --host http://localhost:8000
# Medium load: locust -f locustfile.py --users 75 --spawn-rate 5 --host http://localhost:8000
# Heavy load: locust -f locustfile.py --users 150 --spawn-rate 10 --host http://localhost:8000
# Stress test: locust -f locustfile.py --users 300 --spawn-rate 20 --host http://localhost:8000