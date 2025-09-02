"""
Sample Data for LeaseMax TDD Test Suite
Provides realistic sample data for testing various scenarios.
"""

import json
from datetime import datetime, timedelta
from decimal import Decimal

# ============================================================================
# TENANT SAMPLE DATA
# ============================================================================

SAMPLE_TENANTS = [
    {
        'name': 'Manhattan Lease Co',
        'slug': 'manhattan-lease-co',
        'schema_name': 'manhattan_lease_co',
        'domain': 'manhattan-lease-co.localhost',
        'industry': 'real_estate',
        'company_size': 'medium',
        'location': 'New York, NY'
    },
    {
        'name': 'Bay Area Properties',
        'slug': 'bay-area-properties', 
        'schema_name': 'bay_area_properties',
        'domain': 'bay-area-properties.localhost',
        'industry': 'real_estate',
        'company_size': 'large',
        'location': 'San Francisco, CA'
    },
    {
        'name': 'Cape Town Rentals',
        'slug': 'cape-town-rentals',
        'schema_name': 'cape_town_rentals',
        'domain': 'cape-town-rentals.localhost',
        'industry': 'real_estate',
        'company_size': 'small',
        'location': 'Cape Town, South Africa'
    }
]

# ============================================================================
# USER SAMPLE DATA
# ============================================================================

SAMPLE_USERS = [
    {
        'username': 'sarah.wilson',
        'email': 'sarah.wilson@company.com',
        'first_name': 'Sarah',
        'last_name': 'Wilson',
        'role': 'Sales Rep',
        'department': 'Sales',
        'phone': '+1-555-0101',
        'territory': 'Manhattan'
    },
    {
        'username': 'michael.chen',
        'email': 'michael.chen@company.com',
        'first_name': 'Michael',
        'last_name': 'Chen',
        'role': 'Sales Manager',
        'department': 'Sales',
        'phone': '+1-555-0102',
        'territory': 'All NYC'
    },
    {
        'username': 'wandre.johnson',
        'email': 'wandre.johnson@company.com',
        'first_name': 'Wandré',
        'last_name': 'Johnson',
        'role': 'CFO',
        'department': 'Finance',
        'phone': '+1-555-0103',
        'territory': 'Corporate'
    },
    {
        'username': 'patricia.davis',
        'email': 'patricia.davis@landlord.com',
        'first_name': 'Patricia',
        'last_name': 'Davis',
        'role': 'Landlord',
        'department': 'External',
        'phone': '+1-555-0104',
        'territory': 'Brooklyn'
    },
    {
        'username': 'james.admin',
        'email': 'james.admin@company.com',
        'first_name': 'James',
        'last_name': 'Administrator',
        'role': 'System Admin',
        'department': 'IT',
        'phone': '+1-555-0105',
        'territory': 'Corporate'
    }
]

# ============================================================================
# CRM SAMPLE DATA
# ============================================================================

SAMPLE_LEAD_SOURCES = [
    {'name': 'Website Form', 'description': 'Leads from company website contact form', 'category': 'digital'},
    {'name': 'Google Ads', 'description': 'Pay-per-click advertising leads', 'category': 'digital'},
    {'name': 'Facebook Ads', 'description': 'Social media advertising leads', 'category': 'digital'},
    {'name': 'Referral', 'description': 'Customer and partner referrals', 'category': 'referral'},
    {'name': 'Cold Call', 'description': 'Outbound cold calling campaigns', 'category': 'outbound'},
    {'name': 'Email Campaign', 'description': 'Email marketing campaigns', 'category': 'digital'},
    {'name': 'Trade Show', 'description': 'Real estate trade shows and events', 'category': 'event'},
    {'name': 'LinkedIn', 'description': 'LinkedIn direct messages and InMail', 'category': 'social'},
    {'name': 'WhatsApp', 'description': 'WhatsApp Business inquiries', 'category': 'messaging'},
    {'name': 'Walk-in', 'description': 'Direct office walk-in inquiries', 'category': 'direct'}
]

SAMPLE_LEADS = [
    {
        'name': 'John Anderson',
        'email': 'john.anderson@gmail.com',
        'phone': '+1-555-1001',
        'company': 'Anderson Consulting',
        'property_type': 'apartment',
        'location': 'Manhattan, NY',
        'budget_min': 3000,
        'budget_max': 4500,
        'bedrooms': 2,
        'bathrooms': 2,
        'move_in_date': '2025-03-01',
        'notes': 'Looking for modern apartment with good transportation links',
        'source': 'Website Form',
        'status': 'new'
    },
    {
        'name': 'Emily Rodriguez',
        'email': 'emily.rodriguez@techcorp.com',
        'phone': '+1-555-1002',
        'company': 'TechCorp Solutions',
        'property_type': 'luxury_apartment',
        'location': 'Upper East Side, NY',
        'budget_min': 5000,
        'budget_max': 7500,
        'bedrooms': 3,
        'bathrooms': 2,
        'move_in_date': '2025-02-15',
        'notes': 'Executive relocation, needs furnished apartment',
        'source': 'Referral',
        'status': 'contacted'
    },
    {
        'name': 'David Kim',
        'email': 'david.kim@startup.io',
        'phone': '+1-555-1003',
        'company': 'Innovation Startup',
        'property_type': 'studio',
        'location': 'Brooklyn, NY',
        'budget_min': 1800,
        'budget_max': 2500,
        'bedrooms': 0,
        'bathrooms': 1,
        'move_in_date': '2025-04-01',
        'notes': 'First-time renter, flexible on location',
        'source': 'Google Ads',
        'status': 'pre_qualified'
    },
    {
        'name': 'Sarah Thompson',
        'email': 'sarah.thompson@finance.com',
        'phone': '+1-555-1004',
        'company': 'Financial Services Inc',
        'property_type': 'house',
        'location': 'Queens, NY',
        'budget_min': 4000,
        'budget_max': 6000,
        'bedrooms': 4,
        'bathrooms': 3,
        'move_in_date': '2025-05-01',
        'notes': 'Family with two children, needs good schools nearby',
        'source': 'Facebook Ads',
        'status': 'attempted_contact'
    },
    {
        'name': 'Michael Wong',
        'email': 'michael.wong@legal.com',
        'phone': '+1-555-1005',
        'company': 'Legal Partners LLC',
        'property_type': 'condo',
        'location': 'Manhattan, NY',
        'budget_min': 6000,
        'budget_max': 8000,
        'bedrooms': 2,
        'bathrooms': 2,
        'move_in_date': '2025-03-15',
        'notes': 'Looking for luxury condo with city views',
        'source': 'LinkedIn',
        'status': 'qualified'
    }
]

SAMPLE_LEAD_BUCKETS = [
    {'name': 'New Lead', 'description': 'Recently captured leads', 'order': 1, 'sla_hours': 24},
    {'name': 'Attempted Contact', 'description': 'Contact attempted but not reached', 'order': 2, 'sla_hours': 48},
    {'name': 'Contact in Future', 'description': 'Schedule follow-up contact', 'order': 3, 'sla_hours': 168},
    {'name': 'Contacted', 'description': 'Successfully contacted lead', 'order': 4, 'sla_hours': 72},
    {'name': 'Pre-Qualified', 'description': 'Lead meets basic criteria', 'order': 5, 'sla_hours': 48},
    {'name': 'Not Qualified', 'description': 'Lead does not meet criteria', 'order': 6, 'sla_hours': 0},
    {'name': 'Junk', 'description': 'Invalid or spam leads', 'order': 7, 'sla_hours': 0},
    {'name': 'Lost', 'description': 'Lead went with competitor or lost interest', 'order': 8, 'sla_hours': 0}
]

# ============================================================================
# DEAL SAMPLE DATA
# ============================================================================

SAMPLE_DEAL_STAGES = [
    {'name': 'Qualification', 'description': 'Initial lead qualification', 'order': 1, 'probability': 10},
    {'name': 'Verification', 'description': 'Verify lead information and requirements', 'order': 2, 'probability': 20},
    {'name': 'Offer Calculation', 'description': 'Calculate offer terms', 'order': 3, 'probability': 30},
    {'name': 'Approvals', 'description': 'Internal approvals for offer', 'order': 4, 'probability': 40},
    {'name': 'Offer Sent', 'description': 'Offer sent to client', 'order': 5, 'probability': 50},
    {'name': 'Negotiation', 'description': 'Negotiate terms with client', 'order': 6, 'probability': 65},
    {'name': 'Legal Review', 'description': 'Legal review of contract', 'order': 7, 'probability': 75},
    {'name': 'Town Planning', 'description': 'Municipal approvals and permits', 'order': 8, 'probability': 85},
    {'name': 'Payment Approval', 'description': 'Final payment and transfer', 'order': 9, 'probability': 95},
    {'name': 'Closed Won', 'description': 'Deal successfully closed', 'order': 10, 'probability': 100},
    {'name': 'Closed Lost', 'description': 'Deal lost to competitor or cancelled', 'order': 11, 'probability': 0}
]

SAMPLE_DEALS = [
    {
        'title': 'Manhattan Luxury Apartment - Anderson',
        'description': 'Premium 2BR/2BA apartment in prime Manhattan location',
        'value': Decimal('125000.00'),
        'property_address': '123 Park Avenue, Manhattan, NY 10001',
        'lease_terms': '24 months',
        'commission_rate': Decimal('3.5'),
        'expected_close_date': '2025-03-15',
        'stage': 'Offer Sent',
        'probability': 50
    },
    {
        'title': 'Brooklyn Family House - Thompson',
        'description': '4BR/3BA house in family-friendly neighborhood',
        'value': Decimal('95000.00'),
        'property_address': '456 Oak Street, Brooklyn, NY 11201',
        'lease_terms': '36 months',
        'commission_rate': Decimal('4.0'),
        'expected_close_date': '2025-05-01',
        'stage': 'Negotiation',
        'probability': 65
    },
    {
        'title': 'Upper East Side Luxury Condo - Wong',
        'description': 'Luxury 2BR/2BA condo with city views',
        'value': Decimal('185000.00'),
        'property_address': '789 Madison Avenue, Manhattan, NY 10028',
        'lease_terms': '24 months',
        'commission_rate': Decimal('3.0'),
        'expected_close_date': '2025-03-15',
        'stage': 'Legal Review',
        'probability': 75
    }
]

# ============================================================================
# VENDOR SAMPLE DATA
# ============================================================================

SAMPLE_VENDORS = [
    {
        'company_name': 'CleanPro Services',
        'contact_name': 'Lisa Martinez',
        'contact_email': 'lisa@cleanpro.com',
        'contact_phone': '+1-555-2001',
        'address': '123 Service Ave, Brooklyn, NY 11201',
        'service_categories': ['cleaning', 'maintenance'],
        'geographic_coverage': 'NYC Metro Area',
        'rating': 4.8,
        'certifications': ['Insured', 'Bonded', 'Licensed'],
        'hourly_rate': Decimal('45.00')
    },
    {
        'company_name': 'NYC Maintenance Co',
        'contact_name': 'David Rodriguez',
        'contact_email': 'david@nycmaintenance.com',
        'contact_phone': '+1-555-2002',
        'address': '456 Repair St, Manhattan, NY 10001',
        'service_categories': ['maintenance', 'plumbing', 'electrical'],
        'geographic_coverage': 'Manhattan, Brooklyn',
        'rating': 4.6,
        'certifications': ['Licensed Contractor', 'Insured'],
        'hourly_rate': Decimal('75.00')
    },
    {
        'company_name': 'GreenSpace Landscaping',
        'contact_name': 'Maria Garcia',
        'contact_email': 'maria@greenspace.com',
        'contact_phone': '+1-555-2003',
        'address': '789 Garden Rd, Queens, NY 11101',
        'service_categories': ['landscaping', 'gardening'],
        'geographic_coverage': 'All NYC Boroughs',
        'rating': 4.9,
        'certifications': ['Organic Certified', 'Insured'],
        'hourly_rate': Decimal('55.00')
    },
    {
        'company_name': 'SecureGuard Security',
        'contact_name': 'Robert Johnson',
        'contact_email': 'robert@secureguard.com',
        'contact_phone': '+1-555-2004',
        'address': '321 Safety Blvd, Bronx, NY 10451',
        'service_categories': ['security', 'monitoring'],
        'geographic_coverage': 'NYC Metro Area',
        'rating': 4.7,
        'certifications': ['Licensed Security Agency', 'Bonded'],
        'hourly_rate': Decimal('35.00')
    }
]

SAMPLE_WORK_ORDERS = [
    {
        'title': 'Apartment Deep Cleaning - 123 Park Ave',
        'description': 'Complete deep cleaning for new tenant move-in',
        'property_address': '123 Park Avenue, Apt 4B, Manhattan, NY',
        'priority': 'medium',
        'status': 'scheduled',
        'estimated_hours': 4.0,
        'scheduled_date': '2025-02-15 09:00:00',
        'special_instructions': 'Keys available at front desk',
        'required_supplies': ['cleaning products', 'vacuum cleaner']
    },
    {
        'title': 'Plumbing Repair - Kitchen Sink',
        'description': 'Fix leaking kitchen sink faucet',
        'property_address': '456 Oak Street, Brooklyn, NY',
        'priority': 'high',
        'status': 'assigned',
        'estimated_hours': 2.0,
        'scheduled_date': '2025-02-10 14:00:00',
        'special_instructions': 'Tenant will be home after 2 PM',
        'required_supplies': ['plumbing tools', 'faucet parts']
    },
    {
        'title': 'Landscaping - Front Garden Maintenance',
        'description': 'Monthly garden maintenance and pruning',
        'property_address': '789 Madison Avenue, Manhattan, NY',
        'priority': 'low',
        'status': 'open',
        'estimated_hours': 3.0,
        'scheduled_date': '2025-02-20 08:00:00',
        'special_instructions': 'Use organic products only',
        'required_supplies': ['pruning tools', 'organic fertilizer']
    }
]

# ============================================================================
# MIGRATION SAMPLE DATA
# ============================================================================

SAMPLE_CSV_DATA = [
    ['Name', 'Email', 'Phone', 'Company', 'Property Type', 'Budget Min', 'Budget Max', 'Location'],
    ['Alice Johnson', 'alice.johnson@email.com', '555-1111', 'Johnson Corp', 'apartment', '2500', '3500', 'Manhattan'],
    ['Bob Smith', 'bob.smith@email.com', '555-2222', 'Smith LLC', 'house', '4000', '5000', 'Brooklyn'],
    ['Carol Williams', 'carol.williams@email.com', '555-3333', 'Williams Inc', 'condo', '3000', '4000', 'Queens'],
    ['Daniel Brown', 'daniel.brown@email.com', '555-4444', 'Brown Enterprises', 'studio', '1500', '2000', 'Bronx'],
    ['Eva Davis', 'eva.davis@email.com', '555-5555', 'Davis Solutions', 'townhouse', '5000', '6500', 'Staten Island']
]

SAMPLE_ZOHO_LEADS = {
    'data': [
        {
            'id': '4876876000000240001',
            'First_Name': 'Jennifer',
            'Last_Name': 'Lopez',
            'Email': 'jennifer.lopez@example.com',
            'Phone': '+1-555-9001',
            'Company': 'Lopez Consulting',
            'Lead_Status': 'New',
            'Lead_Source': 'Website',
            'Annual_Revenue': '500000',
            'No_of_Employees': '25',
            'Industry': 'Consulting',
            'Created_Time': '2025-01-15T10:30:00+00:00',
            'Modified_Time': '2025-01-15T10:30:00+00:00'
        },
        {
            'id': '4876876000000240002',
            'First_Name': 'Robert',
            'Last_Name': 'Taylor',
            'Email': 'robert.taylor@example.com',
            'Phone': '+1-555-9002',
            'Company': 'Taylor Industries',
            'Lead_Status': 'Contacted',
            'Lead_Source': 'Referral',
            'Annual_Revenue': '1200000',
            'No_of_Employees': '50',
            'Industry': 'Manufacturing',
            'Created_Time': '2025-01-14T15:45:00+00:00',
            'Modified_Time': '2025-01-16T09:20:00+00:00'
        }
    ]
}

SAMPLE_FIELD_MAPPINGS = {
    'zoho_to_leasemax': {
        'First_Name + Last_Name': 'name',
        'Email': 'email',
        'Phone': 'phone',
        'Company': 'company',
        'Lead_Status': 'status',
        'Lead_Source': 'source',
        'Annual_Revenue': 'budget_max',
        'Industry': 'industry'
    },
    'csv_to_leasemax': {
        'Name': 'name',
        'Email': 'email',
        'Phone': 'phone',
        'Company': 'company',
        'Property Type': 'property_type',
        'Budget Min': 'budget_min',
        'Budget Max': 'budget_max',
        'Location': 'location'
    }
}

# ============================================================================
# AUTHENTICATION SAMPLE DATA
# ============================================================================

SAMPLE_ROLES = [
    {
        'name': 'Super Admin',
        'description': 'Full system access and tenant management',
        'is_system_role': True,
        'permissions': [
            'manage_tenants', 'manage_users', 'manage_roles', 'view_all_data',
            'manage_settings', 'access_admin_panel', 'manage_integrations'
        ]
    },
    {
        'name': 'Admin',
        'description': 'Tenant administration and user management',
        'is_system_role': True,
        'permissions': [
            'manage_users', 'manage_roles', 'view_tenant_data', 'manage_settings',
            'view_reports', 'manage_workflows'
        ]
    },
    {
        'name': 'Manager',
        'description': 'Team management and deal oversight',
        'is_system_role': True,
        'permissions': [
            'view_team_data', 'manage_team_leads', 'approve_deals', 'view_reports',
            'manage_vendors', 'view_analytics'
        ]
    },
    {
        'name': 'Sales Rep',
        'description': 'Lead and deal management',
        'is_system_role': True,
        'permissions': [
            'manage_own_leads', 'manage_own_deals', 'view_assigned_data',
            'update_lead_status', 'create_proposals'
        ]
    },
    {
        'name': 'Viewer',
        'description': 'Read-only access to assigned data',
        'is_system_role': True,
        'permissions': [
            'view_assigned_data', 'view_own_profile'
        ]
    }
]

SAMPLE_PERMISSIONS = [
    # Tenant Management
    {'name': 'Manage Tenants', 'codename': 'manage_tenants', 'module': 'tenants'},
    {'name': 'View Tenant Data', 'codename': 'view_tenant_data', 'module': 'tenants'},
    
    # User Management
    {'name': 'Manage Users', 'codename': 'manage_users', 'module': 'users'},
    {'name': 'View All Users', 'codename': 'view_all_users', 'module': 'users'},
    {'name': 'View Own Profile', 'codename': 'view_own_profile', 'module': 'users'},
    
    # Role Management
    {'name': 'Manage Roles', 'codename': 'manage_roles', 'module': 'auth'},
    {'name': 'Assign Roles', 'codename': 'assign_roles', 'module': 'auth'},
    
    # CRM Permissions
    {'name': 'Manage All Leads', 'codename': 'manage_all_leads', 'module': 'crm'},
    {'name': 'Manage Own Leads', 'codename': 'manage_own_leads', 'module': 'crm'},
    {'name': 'View All Leads', 'codename': 'view_all_leads', 'module': 'crm'},
    {'name': 'View Assigned Leads', 'codename': 'view_assigned_leads', 'module': 'crm'},
    
    # Deal Permissions
    {'name': 'Manage All Deals', 'codename': 'manage_all_deals', 'module': 'deals'},
    {'name': 'Manage Own Deals', 'codename': 'manage_own_deals', 'module': 'deals'},
    {'name': 'Approve Deals', 'codename': 'approve_deals', 'module': 'deals'},
    {'name': 'View Deal Pipeline', 'codename': 'view_deal_pipeline', 'module': 'deals'},
    
    # Vendor Permissions
    {'name': 'Manage Vendors', 'codename': 'manage_vendors', 'module': 'vendors'},
    {'name': 'View Vendors', 'codename': 'view_vendors', 'module': 'vendors'},
    {'name': 'Create Work Orders', 'codename': 'create_work_orders', 'module': 'vendors'},
    
    # Analytics Permissions
    {'name': 'View Reports', 'codename': 'view_reports', 'module': 'analytics'},
    {'name': 'Create Reports', 'codename': 'create_reports', 'module': 'analytics'},
    {'name': 'View Analytics', 'codename': 'view_analytics', 'module': 'analytics'},
    
    # System Permissions
    {'name': 'Manage Settings', 'codename': 'manage_settings', 'module': 'system'},
    {'name': 'Access Admin Panel', 'codename': 'access_admin_panel', 'module': 'system'},
    {'name': 'Manage Integrations', 'codename': 'manage_integrations', 'module': 'system'}
]

# ============================================================================
# TEST SCENARIOS
# ============================================================================

TEST_SCENARIOS = {
    'tenant_provisioning': {
        'description': 'Test tenant provisioning under 5 minutes',
        'data': {
            'name': 'Speed Test Tenant',
            'slug': 'speed-test-tenant',
            'admin_email': 'admin@speedtest.com',
            'admin_password': 'SecurePass123!',
            'company_size': 'medium',
            'industry': 'real_estate'
        }
    },
    'high_volume_migration': {
        'description': 'Test migration of 10,000+ records with 99.9% accuracy',
        'data': {
            'source_type': 'csv',
            'record_count': 10000,
            'expected_accuracy': 99.9,
            'batch_size': 1000
        }
    },
    'concurrent_users': {
        'description': 'Test system with 100+ concurrent users',
        'data': {
            'concurrent_users': 100,
            'test_duration_minutes': 30,
            'operations_per_user': 50
        }
    },
    'shotgun_ownership': {
        'description': 'Test shotgun lead ownership under load',
        'data': {
            'leads_count': 1000,
            'sales_reps_count': 20,
            'claim_attempts_per_lead': 5
        }
    }
}