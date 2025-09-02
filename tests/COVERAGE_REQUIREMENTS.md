# LeaseMax Phase 1 Coverage Requirements

## Overview

This document defines the test coverage requirements and targets for LeaseMax Phase 1. All coverage requirements must be met before Phase 1 can be considered complete.

## Coverage Targets

### Overall Coverage Target: 80%

| Component | Target Coverage | Critical Functions Coverage |
|-----------|----------------|----------------------------|
| Multi-Tenant Infrastructure | 95% | 100% |
| Authentication & RBAC | 90% | 100% |
| CRM Functionality | 85% | 95% |
| Data Migration | 95% | 100% |
| API Endpoints | 80% | 90% |
| Business Logic Services | 90% | 100% |
| Database Models | 85% | 100% |

## Critical Functions (100% Coverage Required)

### Multi-Tenant Infrastructure
```python
# apps/tenants/models.py
- Tenant.create_schema()
- Tenant.delete_schema()
- TenantMiddleware.process_request()
- tenant_context_manager()

# apps/tenants/services.py
- TenantProvisioningService.provision_tenant()
- TenantProvisioningService.setup_tenant_schema()
- TenantCleanupService.delete_tenant()
- TenantEncryption.encrypt()
- TenantEncryption.decrypt()
```

### Authentication & RBAC
```python
# apps/authentication/services.py
- JWTTokenService.generate_tokens()
- JWTTokenService.validate_token()
- JWTTokenService.revoke_token()
- MFAService.generate_totp_secret()
- MFAService.verify_totp_token()
- RBACService.check_permission()

# apps/authentication/models.py
- User.has_perm()
- Role.get_permissions()
- UserRole.is_active_for_user()
```

### CRM Functionality
```python
# apps/crm/services.py
- LeadCaptureService.capture_from_form()
- LeadCaptureService.capture_from_email()
- LeadQualificationService.score_lead()
- ShotgunService.claim_lead()
- ShotgunService.check_ownership_expiry()

# apps/crm/models.py
- Lead.save()
- Lead.get_current_owner()
- LeadBucket.get_valid_next_buckets()
```

### Data Migration
```python
# apps/migration/services.py
- MigrationService.create_migration_job()
- DataAccuracyService.calculate_accuracy()
- CSVImportService.import_csv_data()
- ZohoCRMConnector.extract_leads()
- MigrationRollbackService.execute_rollback()

# apps/migration/models.py
- MigrationJob.update_progress()
- MigrationRecord.mark_as_failed()
```

## Coverage Measurement

### Running Coverage Reports

```bash
# Generate HTML coverage report
pytest tests/phase1/ --cov=apps --cov=leasemax --cov-report=html --cov-report=term-missing

# Generate XML coverage report (for CI)
pytest tests/phase1/ --cov=apps --cov=leasemax --cov-report=xml

# Generate JSON coverage report
pytest tests/phase1/ --cov=apps --cov=leasemax --cov-report=json

# Coverage with specific threshold
pytest tests/phase1/ --cov=apps --cov=leasemax --cov-fail-under=80
```

### Coverage Configuration

In `pytest.ini`:
```ini
[tool:pytest]
addopts = 
    --cov=apps
    --cov=leasemax
    --cov-report=html:htmlcov
    --cov-report=term-missing
    --cov-report=xml
    --cov-fail-under=80

[coverage:run]
source = apps, leasemax
omit = 
    */migrations/*
    */venv/*
    */env/*
    */tests/*
    manage.py
    */settings/*
    */wsgi.py
    */asgi.py

[coverage:report]
exclude_lines =
    pragma: no cover
    def __repr__
    raise AssertionError
    raise NotImplementedError
    if __name__ == .__main__.:
```

## Module-Specific Coverage Requirements

### apps/tenants/ - Multi-Tenant Infrastructure (95% Target)

**Critical Areas (100% Required):**
- `models.py`: All model methods and properties
- `services.py`: Tenant provisioning and cleanup
- `middleware.py`: Request processing and tenant resolution
- `context.py`: Tenant context management

**High Priority (90% Required):**
- `admin.py`: Admin interface customizations
- `managers.py`: Custom model managers
- `utils.py`: Utility functions

**Standard Priority (80% Required):**
- `views.py`: API endpoint views
- `serializers.py`: API serializers

### apps/authentication/ - Auth & RBAC (90% Target)

**Critical Areas (100% Required):**
- `services.py`: JWT, MFA, and RBAC services
- `models.py`: User, Role, Permission models
- `backends.py`: Authentication backends

**High Priority (90% Required):**
- `views.py`: Authentication API endpoints
- `permissions.py`: Permission classes
- `tokens.py`: Token management

**Standard Priority (80% Required):**
- `serializers.py`: API serializers
- `forms.py`: Form validations

### apps/crm/ - CRM Functionality (85% Target)

**Critical Areas (95% Required):**
- `services.py`: Lead capture, qualification, shotgun services
- `models.py`: Lead, LeadBucket, ShotgunOwnership models

**High Priority (90% Required):**
- `views.py`: CRM API endpoints
- `tasks.py`: Celery tasks for async processing

**Standard Priority (80% Required):**
- `serializers.py`: API serializers
- `filters.py`: API filtering classes
- `utils.py`: Helper utilities

### apps/migration/ - Data Migration (95% Target)

**Critical Areas (100% Required):**
- `services.py`: Migration orchestration services
- `connectors.py`: External system connectors (Zoho, CSV)
- `transformers.py`: Data transformation logic
- `models.py`: Migration job and record models

**High Priority (90% Required):**
- `tasks.py`: Async migration tasks
- `validators.py`: Data validation logic

**Standard Priority (80% Required):**
- `views.py`: Migration API endpoints
- `serializers.py`: API serializers

## Testing Strategies by Coverage Level

### 100% Coverage Areas (Critical Functions)

**Requirements:**
- Unit tests for every function/method
- Integration tests for workflows
- Error case testing for all exception paths
- Edge case testing for boundary conditions

**Testing Approach:**
```python
def test_tenant_provisioning_success(db):
    """Test successful tenant provisioning."""
    # Happy path test

def test_tenant_provisioning_database_error(db):
    """Test tenant provisioning with database error."""
    # Error case test

def test_tenant_provisioning_invalid_data(db):
    """Test tenant provisioning with invalid data."""
    # Edge case test

def test_tenant_provisioning_rollback_on_failure(db):
    """Test rollback on provisioning failure."""
    # Error recovery test
```

### 90% Coverage Areas (High Priority)

**Requirements:**
- Unit tests for core functionality
- Integration tests for main workflows
- Error case testing for common failures
- Performance tests for bottlenecks

### 80% Coverage Areas (Standard Priority)

**Requirements:**
- Unit tests for public methods
- Basic integration tests
- Error case testing for critical failures
- Documentation of uncovered edge cases

## Excluded from Coverage

### Intentionally Excluded Files
```python
# Configuration files
*/settings/*.py
manage.py
*/wsgi.py
*/asgi.py

# Database migrations
*/migrations/*.py

# Third-party integrations (covered by integration tests)
*/integrations/external_apis.py

# Development utilities
*/management/commands/dev_*.py
```

### Acceptable Uncovered Lines
```python
# Defensive programming
if settings.DEBUG:  # pragma: no cover
    print("Debug information")

# Abstract methods that should not be called
def abstract_method(self):
    raise NotImplementedError  # pragma: no cover

# String representations (low priority)
def __repr__(self):  # pragma: no cover
    return f"<{self.__class__.__name__}: {self.name}>"
```

## Coverage Quality Metrics

### Beyond Line Coverage

**Branch Coverage Target: 75%**
```bash
# Run with branch coverage
pytest tests/phase1/ --cov=apps --cov-branch
```

**Function Coverage Target: 90%**
- Every function should have at least one test
- Critical functions need comprehensive test scenarios

**Class Coverage Target: 85%**
- Every class should have tests for its public interface
- Model classes need tests for all custom methods

## Coverage Monitoring

### Continuous Integration

**GitHub Actions Coverage Check:**
```yaml
- name: Run tests with coverage
  run: |
    pytest tests/phase1/ --cov=apps --cov=leasemax --cov-report=xml --cov-fail-under=80

- name: Upload coverage to Codecov
  uses: codecov/codecov-action@v3
  with:
    file: ./coverage.xml
    fail_ci_if_error: true
```

**Coverage Regression Detection:**
- New code must not decrease overall coverage
- Pull requests must maintain minimum coverage thresholds
- Critical functions cannot lose coverage

### Coverage Reports

**HTML Report Structure:**
```
htmlcov/
├── index.html              # Coverage summary
├── apps_tenants_models_py.html    # File-specific reports
├── apps_crm_services_py.html
└── ...
```

**Key Metrics Tracked:**
- Overall line coverage percentage
- Branch coverage percentage  
- Function coverage percentage
- Missing lines count
- Coverage trend over time

## Pre-Release Coverage Checklist

### Phase 1 Completion Requirements

- [ ] Overall coverage ≥ 80%
- [ ] All critical functions have 100% coverage
- [ ] Multi-tenant infrastructure ≥ 95%
- [ ] Authentication & RBAC ≥ 90%
- [ ] CRM functionality ≥ 85%
- [ ] Data migration ≥ 95%
- [ ] No coverage regressions in main branch
- [ ] All uncovered lines documented and justified

### Quality Gates

**Automated Checks:**
- Coverage threshold enforcement in CI
- Branch coverage analysis
- Function coverage verification
- Critical path coverage validation

**Manual Review:**
- Review uncovered critical paths
- Validate test quality (not just quantity)
- Ensure edge cases are properly tested
- Verify error handling coverage

## Coverage Improvement Strategies

### Low Coverage Areas

**Identify Problem Areas:**
```bash
# Find files with lowest coverage
pytest tests/phase1/ --cov=apps --cov-report=term-missing | grep -E "[0-9]+%"

# Generate detailed coverage report
coverage report --show-missing --skip-covered
```

**Common Improvement Tactics:**

1. **Add Missing Unit Tests**
   - Test uncovered functions
   - Add error case scenarios
   - Cover edge conditions

2. **Improve Integration Tests**
   - Test workflows end-to-end
   - Cover integration points
   - Test external dependencies

3. **Add Performance Tests**
   - Cover optimization paths
   - Test under load conditions
   - Validate scaling scenarios

### Test Quality vs Quantity

**Focus on Meaningful Tests:**
- Tests that catch real bugs
- Tests that validate business requirements
- Tests that prevent regressions

**Avoid Coverage Gaming:**
- Don't write tests just for coverage numbers
- Ensure tests validate actual behavior
- Prefer fewer comprehensive tests over many shallow ones

## Coverage Documentation

### Reporting Uncovered Code

For any intentionally uncovered code, document the reason:

```python
def legacy_compatibility_method(self):
    """Legacy method for backward compatibility.
    
    Coverage Note: Not covered by tests as this method is deprecated
    and will be removed in Phase 2. No new code should use this method.
    """
    # pragma: no cover
    pass
```

### Coverage Exceptions

**Approved Exceptions (with documentation):**
- Legacy code scheduled for removal
- Defensive error handling for impossible conditions  
- Platform-specific code paths
- External API integration points (covered by integration tests)

**Exception Approval Process:**
1. Document reason for exception
2. Add `# pragma: no cover` comment
3. Include in code review discussion
4. Update coverage documentation

---

**Quality over Quantity**: Remember that 80% coverage with high-quality, meaningful tests is better than 100% coverage with shallow tests that don't catch real bugs.

For implementation guidance, see [TESTING_GUIDE.md](TESTING_GUIDE.md).
For Phase 1 completion checklist, see [PHASE1_CHECKLIST.md](PHASE1_CHECKLIST.md).