# LeaseMax Phase 1 TDD Testing Guide

## Overview

This guide provides comprehensive instructions for running and maintaining the LeaseMax Phase 1 TDD test suite. All tests are designed to **FAIL initially** as per Test-Driven Development methodology, ensuring that implementation follows test requirements exactly.

## Table of Contents

1. [Quick Start](#quick-start)
2. [Test Structure](#test-structure)
3. [Running Tests](#running-tests)
4. [Test Categories](#test-categories)
5. [Phase 1 Requirements Coverage](#phase-1-requirements-coverage)
6. [TDD Workflow](#tdd-workflow)
7. [Troubleshooting](#troubleshooting)
8. [Contributing](#contributing)

## Quick Start

### Prerequisites

1. **Python 3.9+** installed
2. **PostgreSQL 14+** with PostGIS extension
3. **Redis 7+** for caching and Celery
4. **Node.js 16+** for frontend tests

### Initial Setup

```bash
# 1. Create virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# 2. Install dependencies
pip install -r requirements.txt
npm install

# 3. Set up test database
createdb leasemax_test
psql leasemax_test -c "CREATE EXTENSION postgis;"

# 4. Set environment variables
export DJANGO_SETTINGS_MODULE=leasemax.settings.testing
export DATABASE_URL=postgresql://postgres:password@localhost:5432/leasemax_test

# 5. Run initial test suite (SHOULD FAIL)
pytest tests/phase1/ -v
```

## Test Structure

```
tests/
├── conftest.py                 # Global pytest configuration and fixtures
├── pytest.ini                 # Pytest settings and markers
├── fixtures/
│   ├── factories.py           # Factory Boy factories for test data
│   └── sample_data.py         # Realistic sample data sets
├── phase1/                    # Phase 1 specific tests
│   ├── unit/                  # Unit tests
│   │   ├── tenants/          # Multi-tenant infrastructure tests
│   │   ├── authentication/   # Auth and RBAC tests
│   │   ├── crm/              # CRM functionality tests
│   │   └── migration/        # Data migration tests
│   ├── integration/          # Integration tests
│   └── e2e/                  # End-to-end tests
├── TESTING_GUIDE.md          # This file
├── COVERAGE_REQUIREMENTS.md   # Coverage targets and requirements
└── PHASE1_CHECKLIST.md       # Phase 1 completion checklist
```

## Running Tests

### All Tests

```bash
# Run all Phase 1 tests
pytest tests/phase1/ -v

# Run with coverage report
pytest tests/phase1/ --cov=apps --cov=leasemax --cov-report=html

# Run in parallel for speed
pytest tests/phase1/ -n auto
```

### By Category

```bash
# Multi-tenant infrastructure tests
pytest tests/phase1/unit/tenants/ -v -m tenant

# Authentication and RBAC tests
pytest tests/phase1/unit/authentication/ -v -m auth

# CRM functionality tests
pytest tests/phase1/unit/crm/ -v -m crm

# Data migration tests
pytest tests/phase1/unit/migration/ -v -m migration
```

### By Test Type

```bash
# Unit tests only
pytest tests/phase1/unit/ -v -m unit

# Integration tests only
pytest tests/phase1/integration/ -v -m integration

# End-to-end tests only
pytest tests/phase1/e2e/ -v -m e2e

# Performance tests
pytest tests/phase1/ -v -m performance

# Security tests
pytest tests/phase1/ -v -m security
```

### Specific Test Areas

```bash
# Tenant provisioning (must complete in <5 minutes)
pytest tests/phase1/unit/tenants/test_tenant_provisioning.py::TestTenantProvisioning::test_provision_tenant_under_5_minutes -v

# Data migration accuracy (must achieve 99.9%)
pytest tests/phase1/unit/migration/test_data_migration.py::TestDataAccuracy -v

# JWT authentication
pytest tests/phase1/unit/authentication/test_jwt_authentication.py -v

# Lead capture and qualification
pytest tests/phase1/unit/crm/ -v
```

## Test Categories

### Markers

Tests are categorized using pytest markers:

- `@pytest.mark.unit` - Unit tests
- `@pytest.mark.integration` - Integration tests  
- `@pytest.mark.e2e` - End-to-end tests
- `@pytest.mark.tenant` - Multi-tenant specific tests
- `@pytest.mark.auth` - Authentication tests
- `@pytest.mark.crm` - CRM functionality tests
- `@pytest.mark.migration` - Data migration tests
- `@pytest.mark.performance` - Performance tests
- `@pytest.mark.security` - Security tests
- `@pytest.mark.slow` - Slow running tests

### Test Naming Convention

```python
def test_[feature]_[scenario]_[expected_result]():
    """Test that [feature] [does something] when [condition]."""
```

Example:
```python
def test_tenant_provisioning_completes_under_5_minutes():
    """Test that tenant provisioning completes in under 5 minutes."""
```

## Phase 1 Requirements Coverage

### Multi-Tenant Infrastructure ✓
- **Tenant Isolation**: Complete data separation between tenants
- **Provisioning Speed**: <5 minutes tenant setup
- **Data Security**: Tenant-specific encryption keys
- **Schema Management**: Automatic schema creation and cleanup

### Authentication & RBAC ✓
- **JWT Tokens**: Secure token generation and validation
- **MFA Support**: TOTP and backup codes
- **Role-Based Access**: Hierarchical permission system
- **Tenant Context**: Per-tenant user isolation

### CRM Functionality ✓
- **Lead Capture**: Multi-source lead ingestion
- **Lead Qualification**: Bucket-based workflow system
- **Shotgun Ownership**: Exclusive lead claiming
- **Lead Scoring**: Automated lead prioritization

### Data Migration ✓
- **Zoho CRM Import**: Direct API integration
- **CSV Import**: Universal file import
- **99.9% Accuracy**: Data integrity validation
- **Rollback Capability**: Safe migration rollback

## TDD Workflow

### 1. Initial State (RED)

All tests should **FAIL** initially:

```bash
pytest tests/phase1/ -v
# Expected: Many failures because models/services don't exist yet
```

### 2. Implementation Phase (GREEN)

Implement features to make tests pass:

1. **Create models** in `apps/` directories
2. **Implement services** for business logic
3. **Add API endpoints** for external interfaces
4. **Run tests** to verify implementation

### 3. Refactoring Phase (REFACTOR)

Improve code quality while keeping tests green:

1. **Optimize performance**
2. **Improve code structure**
3. **Add documentation**
4. **Ensure all tests still pass**

### Example TDD Cycle

```bash
# 1. Run failing test
pytest tests/phase1/unit/tenants/test_tenant_isolation.py::test_tenant_model_exists -v
# FAIL: ImportError - Tenant model doesn't exist

# 2. Create minimal implementation
# Create apps/tenants/models.py with Tenant model

# 3. Run test again
pytest tests/phase1/unit/tenants/test_tenant_isolation.py::test_tenant_model_exists -v
# PASS: Test now passes

# 4. Run related tests to find next failing test
pytest tests/phase1/unit/tenants/ -v
# Find next failing test and repeat cycle
```

## Test Data and Fixtures

### Using Factories

```python
def test_lead_creation(db, sample_tenant):
    """Test creating leads with factory."""
    from tests.fixtures.factories import LeadFactory
    
    lead = LeadFactory(tenant=sample_tenant)
    assert lead.name is not None
    assert lead.email is not None
    assert lead.tenant == sample_tenant
```

### Using Sample Data

```python
def test_csv_import(db, sample_tenant):
    """Test CSV import with sample data."""
    from tests.fixtures.sample_data import SAMPLE_CSV_DATA
    
    # Use realistic sample data for testing
    result = import_csv_data(sample_tenant, SAMPLE_CSV_DATA)
    assert result['success'] is True
```

### Database Isolation

Each test gets a clean database:

```python
def test_with_db_cleanup(db):
    """Test automatically gets clean database."""
    # Database is automatically cleaned between tests
    
def test_with_transaction_rollback(transactional_db):
    """Test with transaction rollback."""
    # Changes are rolled back after test
```

## Performance Testing

### Load Testing

```python
@pytest.mark.performance
def test_concurrent_lead_creation(db, sample_tenant):
    """Test creating leads concurrently."""
    from concurrent.futures import ThreadPoolExecutor
    
    def create_lead(index):
        return LeadFactory(tenant=sample_tenant)
    
    # Test 100 concurrent lead creations
    with ThreadPoolExecutor(max_workers=10) as executor:
        futures = [executor.submit(create_lead, i) for i in range(100)]
        leads = [future.result() for future in futures]
    
    assert len(leads) == 100
```

### Timing Tests

```python
@pytest.mark.performance
def test_tenant_provisioning_speed(db):
    """Test tenant provisioning completes under 5 minutes."""
    import time
    
    start_time = time.time()
    
    # Provision tenant
    result = provision_tenant({
        'name': 'Speed Test',
        'admin_email': 'admin@test.com'
    })
    
    end_time = time.time()
    duration = end_time - start_time
    
    assert duration < 300  # Must be under 5 minutes (300 seconds)
    assert result['success'] is True
```

## Security Testing

### Authentication Tests

```python
@pytest.mark.security
def test_jwt_token_security(db, regular_user):
    """Test JWT token security features."""
    tokens = generate_jwt_tokens(regular_user)
    
    # Test token expiry
    expired_validation = validate_token_after_expiry(tokens['access'])
    assert expired_validation['valid'] is False
    
    # Test token revocation
    revoke_token(tokens['access'])
    revoked_validation = validate_token(tokens['access'])
    assert revoked_validation['valid'] is False
```

### Data Isolation Tests

```python
@pytest.mark.security
def test_tenant_data_isolation(db):
    """Test that tenant data is completely isolated."""
    tenant1 = TenantFactory()
    tenant2 = TenantFactory()
    
    lead1 = LeadFactory(tenant=tenant1)
    lead2 = LeadFactory(tenant=tenant2)
    
    # Tenant 1 should not see tenant 2's data
    with tenant_context(tenant1):
        visible_leads = Lead.objects.all()
        assert lead1 in visible_leads
        assert lead2 not in visible_leads
```

## Debugging Tests

### Verbose Output

```bash
# Extra verbose output
pytest tests/phase1/ -vv

# Show local variables on failure
pytest tests/phase1/ -l

# Drop into debugger on failure
pytest tests/phase1/ --pdb
```

### Logging

```python
import logging
logger = logging.getLogger(__name__)

def test_with_logging(db):
    """Test with debug logging."""
    logger.debug("Starting test")
    
    # Your test code here
    
    logger.debug("Test completed")
```

### Database Inspection

```python
def test_database_state(db):
    """Inspect database state during test."""
    from django.db import connection
    
    with connection.cursor() as cursor:
        cursor.execute("SELECT COUNT(*) FROM tenants_tenant")
        tenant_count = cursor.fetchone()[0]
        
    assert tenant_count >= 0
```

## Continuous Integration

### GitHub Actions

Tests run automatically on:
- **Push** to main branch
- **Pull requests** to main branch
- **Nightly** schedule for full test suite

### Test Reports

- **Coverage reports** generated for each run
- **Performance metrics** tracked over time
- **Test results** archived for analysis

### Quality Gates

Pull requests must pass:
- **All tests** must pass
- **Code coverage** must be ≥80%
- **Performance tests** must meet SLAs
- **Security tests** must pass

## Troubleshooting

### Common Issues

#### Database Connection Errors

```bash
# Ensure test database exists
createdb leasemax_test

# Check PostgreSQL is running
pg_ctl status

# Verify connection settings
export DATABASE_URL=postgresql://user:pass@localhost:5432/leasemax_test
```

#### Import Errors

```bash
# Models not found - they should fail initially
pytest tests/phase1/unit/tenants/test_tenant_isolation.py::test_tenant_model_exists -v
# Expected: ImportError (TDD - implement the model)

# PYTHONPATH issues
export PYTHONPATH=$PWD:$PYTHONPATH
```

#### Permission Errors

```bash
# File permissions
chmod +x manage.py

# Database permissions  
psql -c "GRANT ALL PRIVILEGES ON DATABASE leasemax_test TO your_user;"
```

### Getting Help

1. **Check test output** for specific error messages
2. **Review requirements** in test docstrings
3. **Examine sample data** in `tests/fixtures/`
4. **Run single test** to isolate issues
5. **Check database state** using Django shell

```bash
# Django shell for debugging
python manage.py shell --settings=leasemax.settings.testing
```

## Test Maintenance

### Adding New Tests

1. **Follow naming convention**: `test_[feature]_[scenario]_[expected]`
2. **Add appropriate markers**: `@pytest.mark.unit`, etc.
3. **Include docstring**: Explain what the test validates
4. **Use fixtures**: Leverage existing test data
5. **Make it fail first**: Follow TDD red-green-refactor

### Updating Tests

1. **Maintain backward compatibility** where possible
2. **Update related tests** when changing functionality
3. **Document breaking changes** in commit messages
4. **Run full test suite** before committing

### Test Performance

Monitor test execution time:

```bash
# Show slowest tests
pytest tests/phase1/ --durations=10

# Profile test execution
pytest tests/phase1/ --profile

# Skip slow tests for development
pytest tests/phase1/ -m "not slow"
```

## Phase 1 Success Criteria

### All Tests Must Pass

✅ **Multi-Tenant Infrastructure**
- Tenant provisioning <5 minutes
- Complete data isolation  
- Secure tenant management

✅ **Authentication System**
- JWT token management
- MFA implementation
- RBAC permissions

✅ **CRM Functionality**
- Lead capture from multiple sources
- Lead qualification workflow
- Shotgun ownership system

✅ **Data Migration**  
- Zoho CRM import capability
- CSV import with validation
- 99.9% data accuracy requirement

### Performance Benchmarks

- **Tenant Provisioning**: <5 minutes
- **API Response Times**: <500ms (P95)
- **Database Queries**: <200ms average
- **Concurrent Users**: Support 100+ simultaneous

### Quality Metrics

- **Test Coverage**: ≥80% line coverage
- **Code Quality**: All linting checks pass
- **Security**: No critical vulnerabilities
- **Documentation**: All features documented

---

**Next Steps**: Once all Phase 1 tests pass, proceed to Phase 2 development with additional features like advanced pipeline management, document management, and field service capabilities.

For detailed coverage requirements, see [COVERAGE_REQUIREMENTS.md](COVERAGE_REQUIREMENTS.md).
For Phase 1 completion checklist, see [PHASE1_CHECKLIST.md](PHASE1_CHECKLIST.md).