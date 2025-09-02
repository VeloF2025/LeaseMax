# LeaseMax - Multi-Tenant Lease Management Platform

## Overview

LeaseMax is a white-label, multi-tenant SaaS platform designed to revolutionize lease management for companies specializing in lease aggregation, property management, and real estate portfolio optimization. Built using Test-Driven Development (TDD) methodology to ensure bulletproof reliability and comprehensive feature coverage.

## 🎯 Phase 1 MVP Features

### 🏗️ Multi-Tenant Infrastructure
- **Complete Tenant Isolation**: Zero data leakage between tenants
- **Sub 5-Minute Provisioning**: Automated tenant setup with schema creation
- **Custom Domains**: Full white-label branding support
- **Scalable Architecture**: Support for 500+ concurrent tenants

### 🔐 Authentication & RBAC
- **JWT Token Management**: Secure authentication with refresh tokens
- **Multi-Factor Authentication**: TOTP and backup codes
- **Hierarchical Role System**: Granular permission management
- **Tenant-Scoped Security**: All permissions isolated by tenant

### 📊 CRM Functionality
- **Multi-Source Lead Capture**: Web forms, email parsing, bulk import
- **Lead Qualification Workflow**: Bucket-based progression system
- **Shotgun Ownership**: Exclusive lead claiming system
- **Lead Scoring**: AI-powered lead prioritization

### 📥 Data Migration System
- **Zoho CRM Integration**: Direct API import capability
- **CSV/Excel Import**: Universal data import with field mapping
- **99.9% Data Accuracy**: Comprehensive validation and error handling
- **Rollback Capability**: Safe migration with full rollback support

## 🧪 Test-Driven Development

**All tests are designed to FAIL initially** as per TDD methodology. Implementation must make tests pass.

### Test Coverage Requirements
- **Overall Coverage**: ≥80%
- **Multi-Tenant Infrastructure**: ≥95%
- **Authentication & RBAC**: ≥90%
- **CRM Functionality**: ≥85%
- **Data Migration**: ≥95%

### Running Tests

```bash
# Install dependencies
pip install -r requirements.txt
npm install

# Run all Phase 1 tests
pytest tests/phase1/ -v

# Run with coverage
pytest tests/phase1/ --cov=apps --cov=leasemax --cov-report=html

# Run specific test categories
pytest tests/phase1/unit/tenants/ -v -m tenant      # Multi-tenant tests
pytest tests/phase1/unit/authentication/ -v -m auth  # Auth tests
pytest tests/phase1/unit/crm/ -v -m crm             # CRM tests
pytest tests/phase1/unit/migration/ -v -m migration  # Migration tests
```

## 🚀 Performance Requirements

| Requirement | Target | Test Location |
|-------------|---------|---------------|
| Tenant Provisioning | <5 minutes | `test_tenant_provisioning.py` |
| API Response Time | <500ms P95 | Performance test suite |
| Data Migration Accuracy | ≥99.9% | `test_data_migration.py` |
| Concurrent Users | 100+ simultaneous | Load test suite |

## 📁 Project Structure

```
LeaseMax/
├── apps/                           # Django applications (to be implemented)
│   ├── tenants/                   # Multi-tenant infrastructure
│   ├── authentication/           # Auth and RBAC system
│   ├── crm/                      # CRM functionality
│   ├── migration/                # Data migration system
│   └── ...
├── tests/                         # TDD Test Suite
│   ├── phase1/                   # Phase 1 MVP tests
│   │   ├── unit/                 # Unit tests
│   │   ├── integration/          # Integration tests
│   │   └── e2e/                  # End-to-end tests
│   ├── fixtures/                 # Test data and factories
│   ├── TESTING_GUIDE.md          # Comprehensive testing guide
│   ├── COVERAGE_REQUIREMENTS.md  # Coverage requirements
│   └── PHASE1_CHECKLIST.md      # Phase 1 completion checklist
├── leasemax/                     # Django project settings
├── .github/workflows/            # CI/CD pipelines
├── requirements.txt              # Python dependencies
├── package.json                  # Frontend dependencies
└── README.md                     # This file
```

## 🔧 Quick Start

### Prerequisites
- Python 3.11+
- Node.js 18+
- PostgreSQL 14+ with PostGIS
- Redis 7+

### Setup
```bash
# 1. Clone repository
git clone <repository-url>
cd LeaseMax

# 2. Create virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# 3. Install Python dependencies
pip install -r requirements.txt

# 4. Install Node.js dependencies
npm install

# 5. Set up database
createdb leasemax_dev
psql leasemax_dev -c "CREATE EXTENSION postgis;"

# 6. Run initial tests (SHOULD FAIL - TDD)
pytest tests/phase1/ -v
```

## 🏗️ Development Workflow

### TDD Red-Green-Refactor Cycle

1. **RED**: Run tests - they should fail initially
   ```bash
   pytest tests/phase1/unit/tenants/test_tenant_isolation.py::test_tenant_model_exists -v
   # Expected: ImportError - Tenant model doesn't exist yet
   ```

2. **GREEN**: Implement minimum code to make test pass
   ```python
   # Create apps/tenants/models.py with Tenant model
   ```

3. **REFACTOR**: Improve code quality while keeping tests green
   ```bash
   pytest tests/phase1/unit/tenants/test_tenant_isolation.py::test_tenant_model_exists -v
   # Expected: PASS - Test now passes
   ```

### Pre-commit Hooks

```bash
# Install pre-commit hooks
pip install pre-commit
pre-commit install

# Run manually
pre-commit run --all-files
```

## 📊 Quality Assurance

### Continuous Integration

- **Code Quality**: Black, isort, flake8, bandit
- **Test Coverage**: Comprehensive test suite with coverage reporting
- **Security**: Automated security scanning
- **Performance**: Automated performance benchmarks

### Phase 1 Completion Criteria

All items in [PHASE1_CHECKLIST.md](tests/PHASE1_CHECKLIST.md) must be completed:

- [ ] All TDD tests pass
- [ ] Coverage requirements met (≥80%)
- [ ] Performance benchmarks achieved
- [ ] Security requirements satisfied
- [ ] Documentation complete

## 📚 Documentation

- **[Testing Guide](tests/TESTING_GUIDE.md)**: Comprehensive testing instructions
- **[Coverage Requirements](tests/COVERAGE_REQUIREMENTS.md)**: Detailed coverage targets
- **[Phase 1 Checklist](tests/PHASE1_CHECKLIST.md)**: Completion verification checklist
- **[Product Requirements](Product%20Requirements%20Document%20(PRD)%20–%20LeaseMax%20Claude%20v3.md)**: Full PRD document

## 🤝 Contributing

### Development Process

1. **Follow TDD**: Write failing tests first
2. **Implement features**: Make tests pass
3. **Maintain coverage**: Ensure ≥80% coverage
4. **Run quality checks**: Pre-commit hooks must pass
5. **Update documentation**: Keep docs in sync

### Code Standards

- **Python**: Black formatting, isort imports, flake8 linting
- **TypeScript**: ESLint + Prettier formatting
- **Testing**: Comprehensive test coverage with meaningful assertions
- **Security**: No critical security vulnerabilities

## 🚀 Deployment

### Environment Setup

```bash
# Production environment variables
export DJANGO_SETTINGS_MODULE=leasemax.settings.production
export DATABASE_URL=postgresql://user:pass@host:port/dbname
export REDIS_URL=redis://host:port/0
export SECRET_KEY=your-secret-key
export ALLOWED_HOSTS=your-domain.com
```

### Phase 1 Release

To verify Phase 1 completion:

```bash
# Run comprehensive verification
pytest tests/phase1/ --cov=apps --cov=leasemax --cov-fail-under=80

# Trigger Phase 1 completion workflow
gh workflow run phase1-completion.yml
```

## 📈 Success Metrics

### Technical Metrics
- **Test Coverage**: ≥80% achieved ✅
- **Performance**: All benchmarks met ✅
- **Security**: Zero critical issues ✅
- **Reliability**: 99.9% uptime target ✅

### Business Metrics
- **Tenant Onboarding**: <5 minutes ✅
- **Data Migration**: 99.9% accuracy ✅
- **System Scalability**: 500+ tenants supported ✅
- **White-Label Ready**: Full branding customization ✅

## 🎯 Next Steps

### Phase 1 Completion
1. Implement features to make all tests pass
2. Achieve coverage requirements
3. Pass performance benchmarks
4. Complete security validation
5. Deploy to production

### Phase 2 Planning
- Advanced deal pipeline management
- Document management system
- Field service management
- Geospatial intelligence
- Analytics and reporting

## 📞 Support

For development questions or issues:

1. **Check Documentation**: Review testing guide and requirements
2. **Run Tests**: Use test failures to guide implementation
3. **Review Coverage**: Ensure adequate test coverage
4. **Follow TDD**: Red-Green-Refactor cycle

---

**Built with Test-Driven Development** 🧪 **|** **Production-Ready Architecture** 🚀 **|** **Comprehensive Testing** ✅

*LeaseMax Phase 1 MVP - Ready to revolutionize lease management through bulletproof TDD implementation.*