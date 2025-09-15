# LeaseMax Integration Tests

Comprehensive integration testing suite for LeaseMax covering all phases (1-4) of the system implementation. These tests verify end-to-end workflows, API integration, mobile functionality, and system performance under load.

## Test Suite Overview

### 1. API Integration Tests (`test_api_integration.py`)
- **Purpose**: Tests all API endpoints across phases 1-4
- **Coverage**: Property management, leases, maintenance, field service, financial operations
- **Features**:
  - Multi-tenant data isolation testing
  - API error handling and validation
  - Pagination and filtering
  - Performance optimization (N+1 query prevention)
  - Concurrent API access testing
  - Security testing (SQL injection, XSS prevention)

### 2. Workflow Integration Tests (`test_workflow_integration.py`)
- **Purpose**: End-to-end business workflow testing
- **Coverage**: Complete processes from property creation to maintenance completion
- **Test Scenarios**:
  - Property → Lease → Active Tenant workflow
  - Maintenance Request → Work Order → Completion workflow
  - Emergency Dispatch → Field Response → Resolution workflow
  - Vendor Onboarding → Work Assignment → Payment workflow
  - Financial Transaction → Dual-Control Approval workflow

### 3. Mobile API Integration Tests (`test_mobile_integration.py`)
- **Purpose**: Mobile app API functionality and offline sync
- **Coverage**: Field service mobile operations
- **Features**:
  - Mobile dashboard and work order management
  - GPS location tracking and verification
  - Offline data synchronization
  - Route optimization
  - Emergency dispatch and response
  - Photo upload and management
  - Device settings and preferences

### 4. Load Testing (`locustfile.py`)
- **Purpose**: Performance testing under concurrent user load
- **Coverage**: All major system components
- **User Types**:
  - Property Managers (30% of users)
  - Maintenance Staff (25% of users)
  - Field Technicians (20% of users)
  - Financial Staff (15% of users)
  - Tenants (10% of users)

## Prerequisites

### Required Dependencies
```bash
# Core testing dependencies
pip install pytest pytest-django pytest-cov

# Load testing
pip install locust

# Additional testing utilities
pip install factory-boy faker responses
```

### Database Setup
Ensure you have a test database configured in your Django settings:

```python
# settings/testing.py
DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': 'leasemax_test',
        'USER': 'postgres',
        'PASSWORD': 'your_password',
        'HOST': 'localhost',
        'PORT': '5432',
    }
}
```

## Running Tests

### Quick Start
```bash
# Run all integration tests
python tests/run_integration_tests.py all

# Run specific test suite
python tests/run_integration_tests.py integration
python tests/run_integration_tests.py workflow
python tests/run_integration_tests.py mobile
python tests/run_integration_tests.py security
```

### Individual Test Files
```bash
# API integration tests
pytest tests/integration/test_api_integration.py -v

# Workflow tests
pytest tests/integration/test_workflow_integration.py -v

# Mobile tests
pytest tests/integration/test_mobile_integration.py -v
```

### Load Testing

#### Basic Load Test (50 concurrent users)
```bash
python tests/run_integration_tests.py load --users 50 --duration 5m
```

#### Stress Test (150 concurrent users)
```bash
python tests/run_integration_tests.py load --users 150 --spawn-rate 10 --duration 10m
```

#### Peak Load Test (300+ users)
```bash
locust -f tests/load/locustfile.py --users 300 --spawn-rate 20 --run-time 15m --host http://localhost:8000
```

## Test Configuration

### Environment Variables
```bash
# Set testing environment
export DJANGO_SETTINGS_MODULE=leasemax.leasemax.settings.testing

# Database configuration
export DB_NAME=leasemax_test
export DB_USER=postgres
export DB_PASSWORD=your_password
export DB_HOST=localhost
export DB_PORT=5432
```

### Test Markers
Tests are organized using pytest markers:

```bash
# Run only integration tests
pytest -m integration

# Run only mobile tests
pytest -m mobile

# Run only security tests
pytest -m security

# Run performance tests
pytest -m performance
```

## Test Data Management

### Fixtures and Factories
The tests use Django fixtures and factory_boy for test data generation:

- **Tenant Data**: Multi-tenant test scenarios
- **User Data**: Different user roles and permissions
- **Property Data**: Various property types and configurations
- **Maintenance Data**: Work orders, vendors, and service requests
- **Financial Data**: Accounts, transactions, and reports

### Test Database Isolation
Each test class uses `TransactionTestCase` to ensure proper database isolation and cleanup.

## Coverage Requirements

### Minimum Coverage Targets
- **Overall System**: 90%+
- **Critical Modules**: 95%+ (authentication, financial, maintenance)
- **API Endpoints**: 100%
- **Business Logic**: 95%+
- **Mobile APIs**: 90%+

### Generating Coverage Reports
```bash
# Generate HTML coverage report
pytest tests/integration/ --cov=apps --cov-report=html:tests/coverage/

# Generate terminal coverage report
pytest tests/integration/ --cov=apps --cov-report=term-missing

# Combined coverage with XML output
python tests/run_integration_tests.py reports
```

## Performance Benchmarks

### API Response Time Targets
- **Standard Operations**: < 200ms average
- **Complex Queries**: < 500ms average  
- **Report Generation**: < 2s average
- **Mobile APIs**: < 300ms average

### Load Test Targets
- **Light Load**: 25 users, 0% failure rate
- **Normal Load**: 75 users, < 1% failure rate
- **Peak Load**: 150 users, < 5% failure rate
- **Stress Test**: 300+ users, system remains stable

### Mobile Performance
- **Dashboard Load**: < 2s
- **Offline Sync**: < 10s for full dataset
- **Photo Upload**: < 5s per image
- **GPS Updates**: < 1s response time

## Security Testing

### Security Test Categories
1. **Authentication & Authorization**
   - Role-based access control
   - Multi-tenant data isolation
   - Token-based authentication

2. **Input Validation**
   - SQL injection prevention
   - XSS prevention
   - CSRF protection
   - Input sanitization

3. **Data Protection**
   - Sensitive data encryption
   - API rate limiting
   - Secure file uploads

### Running Security Tests
```bash
# Run all security tests
python tests/run_integration_tests.py security

# Run specific security test categories
pytest tests/integration/test_api_integration.py::SecurityIntegrationTestCase -v
```

## Continuous Integration

### GitHub Actions Configuration
```yaml
name: Integration Tests
on: [push, pull_request]
jobs:
  integration-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - name: Set up Python
        uses: actions/setup-python@v2
        with:
          python-version: '3.11'
      - name: Install dependencies
        run: |
          pip install -r requirements.txt
          pip install pytest pytest-django pytest-cov locust
      - name: Run integration tests
        run: python tests/run_integration_tests.py all
```

## Troubleshooting

### Common Issues

#### Database Connection Errors
```bash
# Reset test database
python manage.py flush --settings=leasemax.leasemax.settings.testing
python manage.py migrate --settings=leasemax.leasemax.settings.testing
```

#### Memory Issues with Load Tests
```bash
# Reduce concurrent users
locust -f tests/load/locustfile.py --users 25 --spawn-rate 2

# Monitor system resources
htop
```

#### Test Data Conflicts
```bash
# Clear test cache
pytest --cache-clear
python manage.py flush --settings=leasemax.leasemax.settings.testing
```

### Test Debugging

#### Verbose Output
```bash
# Maximum verbosity
pytest tests/integration/ -vvv --tb=long

# Show print statements
pytest tests/integration/ -v -s
```

#### Specific Test Debugging
```bash
# Run single test with debugging
pytest tests/integration/test_api_integration.py::APIIntegrationTestCase::test_property_management_apis -vvv --pdb
```

## Reporting and Analysis

### Test Reports
All test runs generate comprehensive reports:

- **HTML Coverage**: `tests/reports/coverage/index.html`
- **JUnit XML**: `tests/reports/junit.xml`
- **Load Test Results**: `tests/load/results/`

### Metrics Tracking
Key metrics tracked across test runs:
- Test execution time
- Coverage percentage
- API response times
- Error rates
- System resource usage

### Performance Monitoring
Load tests generate detailed performance metrics:
- Requests per second (RPS)
- Average response time
- 95th percentile response time
- Error distribution
- Concurrent user capacity

## Best Practices

### Writing Integration Tests
1. **Test Real Workflows**: Focus on end-to-end business processes
2. **Use Realistic Data**: Create test data that mirrors production scenarios
3. **Test Error Conditions**: Verify system behavior under failure conditions
4. **Isolate Test Data**: Ensure tests don't interfere with each other
5. **Performance Aware**: Include performance assertions in tests

### Maintaining Tests
1. **Regular Updates**: Keep tests updated with system changes
2. **Data Cleanup**: Ensure proper test data cleanup
3. **Documentation**: Document complex test scenarios
4. **Review Coverage**: Regular coverage analysis and improvement
5. **CI Integration**: Ensure tests run in CI/CD pipeline

### Load Testing Guidelines
1. **Gradual Ramp-up**: Start with low load and gradually increase
2. **Realistic Patterns**: Use realistic user behavior patterns
3. **Monitor Resources**: Watch system resources during tests
4. **Test Different Scenarios**: Test various load patterns
5. **Document Results**: Keep records of load test results

## Support and Maintenance

For questions or issues with the integration tests:

1. **Review Test Logs**: Check test output for error details
2. **Check Coverage Reports**: Verify test coverage is adequate
3. **Run Individual Tests**: Isolate failing tests for debugging
4. **Update Test Data**: Refresh test fixtures if needed
5. **Performance Analysis**: Review load test results for bottlenecks

## Future Enhancements

Planned improvements to the test suite:
- **Visual Regression Testing**: Automated UI screenshot comparison  
- **API Contract Testing**: Schema validation and backwards compatibility
- **Cross-Browser Testing**: Mobile app testing across devices
- **Chaos Engineering**: Fault injection and resilience testing
- **Performance Profiling**: Detailed application profiling integration