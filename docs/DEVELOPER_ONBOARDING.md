# LeaseMax Developer Onboarding Guide

## Welcome to LeaseMax! 🎉

This comprehensive guide will help you get up and running with the LeaseMax project quickly and efficiently. LeaseMax is a multi-tenant property management platform built with Django REST Framework for the backend and React with TypeScript for the frontend.

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Environment Setup](#environment-setup)
3. [Project Structure](#project-structure)
4. [Development Workflow](#development-workflow)
5. [Code Standards & Best Practices](#code-standards--best-practices)
6. [Testing Guidelines](#testing-guidelines)
7. [Git Workflow](#git-workflow)
8. [Deployment Process](#deployment-process)
9. [Tools & Resources](#tools--resources)
10. [Getting Help](#getting-help)

---

## Prerequisites

Before you begin, ensure you have the following installed on your development machine:

### Required Software

```bash
# Check versions
node --version    # Should be 18.0.0 or higher
npm --version     # Should be 8.0.0 or higher
python --version  # Should be 3.11.0 or higher
git --version     # Should be 2.30.0 or higher
```

### System Requirements

- **Operating System**: Windows 10+, macOS 10.15+, or Ubuntu 18.04+
- **RAM**: Minimum 8GB, recommended 16GB
- **Storage**: At least 5GB free space
- **IDE**: VS Code (recommended) with extensions listed below

### Required Tools

1. **Node.js 18+** - [Download](https://nodejs.org/)
2. **Python 3.11+** - [Download](https://python.org/)
3. **PostgreSQL 14+** - [Download](https://postgresql.org/)
4. **Redis 7+** - [Download](https://redis.io/)
5. **Git** - [Download](https://git-scm.com/)

### Recommended VS Code Extensions

```json
{
  "recommendations": [
    "ms-python.python",
    "ms-python.pylint",
    "ms-python.black-formatter",
    "bradlc.vscode-tailwindcss",
    "esbenp.prettier-vscode",
    "ms-vscode.vscode-typescript-next",
    "bradlc.vscode-tailwindcss",
    "ms-vscode.vscode-json",
    "redhat.vscode-yaml",
    "ms-vscode.vscode-eslint",
    "formulahendry.auto-rename-tag",
    "christian-kohler.path-intellisense",
    "ms-vscode.vscode-todo-highlight",
    "gruntfuggly.todo-tree",
    "streetsidesoftware.code-spell-checker"
  ]
}
```

---

## Environment Setup

### 1. Clone the Repository

```bash
# Clone the repository
git clone https://github.com/your-org/leasemax.git
cd leasemax

# Check out the main branch
git checkout main
git pull origin main
```

### 2. Backend Setup

#### Virtual Environment Setup

```bash
# Create a virtual environment
python -m venv venv

# Activate virtual environment
# On Windows:
venv\Scripts\activate
# On macOS/Linux:
source venv/bin/activate

# Verify virtual environment
which python  # Should point to venv/Scripts/python or venv/bin/python
```

#### Install Dependencies

```bash
# Install Python dependencies
pip install -r requirements.txt

# For development dependencies
pip install -r requirements-dev.txt
```

#### Database Setup

```bash
# Start PostgreSQL service
# On Windows: Start from Services or PostgreSQL folder
# On macOS: brew services start postgresql
# On Ubuntu: sudo systemctl start postgresql

# Create database
createdb leasemax_dev

# Add PostGIS extension
psql leasemax_dev -c "CREATE EXTENSION IF NOT EXISTS postgis;"

# Verify database connection
psql leasemax_dev -c "SELECT version();"
```

#### Environment Variables

Create a `.env` file in the project root:

```bash
# Copy example environment file
cp .env.example .env
```

Edit `.env` with your local configuration:

```bash
# Database Configuration
DATABASE_URL=postgresql://username:password@localhost:5432/leasemax_dev
POSTGRES_DB=leasemax_dev
POSTGRES_USER=your_username
POSTGRES_PASSWORD=your_password
POSTGRES_HOST=localhost
POSTGRES_PORT=5432

# Django Configuration
SECRET_KEY=your-super-secret-key-here
DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1

# Redis Configuration
REDIS_URL=redis://localhost:6379/0

# Email Configuration (for development)
EMAIL_BACKEND=django.core.mail.backends.console.EmailBackend
# For production, use:
# EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend
# EMAIL_HOST=smtp.sendgrid.net
# EMAIL_PORT=587
# EMAIL_USE_TLS=True
# EMAIL_HOST_USER=apikey
# EMAIL_HOST_PASSWORD=your-sendgrid-api-key

# File Storage (for development, use local)
USE_S3=False
# For production with S3:
# USE_S3=True
# AWS_ACCESS_KEY_ID=your-access-key
# AWS_SECRET_ACCESS_KEY=your-secret-key
# AWS_STORAGE_BUCKET_NAME=leasemax-media
# AWS_S3_REGION_NAME=us-east-1

# Sentry (optional, for error tracking)
# SENTRY_DSN=your-sentry-dsn

# Feature Flags
ENABLE_DEBUG_TOOLBAR=True
ENABLE_API_DOCS=True
```

#### Database Migrations

```bash
# Run initial migrations
python manage.py migrate

# Create a superuser account
python manage.py createsuperuser

# Load sample data (optional)
python manage.py loaddata fixtures/sample_data.json
```

#### Start Backend Server

```bash
# Start Django development server
python manage.py runserver

# Verify server is running
# Navigate to: http://127.0.0.1:8000/admin/
# Navigate to: http://127.0.0.1:8000/api/docs/
```

### 3. Frontend Setup

Open a new terminal window/tab and navigate to the frontend directory:

```bash
cd frontend
```

#### Install Dependencies

```bash
# Install Node.js dependencies
npm install

# Verify installation
npm list --depth=0
```

#### Environment Configuration

Create frontend environment file:

```bash
# Copy example environment file
cp .env.example .env
```

Edit `frontend/.env`:

```bash
# API Configuration
VITE_API_BASE_URL=http://127.0.0.1:8000/api/v1
VITE_WS_URL=ws://127.0.0.1:8000/ws/

# Application Configuration
VITE_APP_NAME=LeaseMax
VITE_APP_VERSION=1.0.0
VITE_NODE_ENV=development

# Feature Flags
VITE_ENABLE_ANALYTICS=false
VITE_ENABLE_WEBSOCKETS=true
VITE_ENABLE_NOTIFICATIONS=true
VITE_ENABLE_DEV_TOOLS=true

# External Services (for development, leave empty)
VITE_SENTRY_DSN=
VITE_GOOGLE_MAPS_API_KEY=
VITE_STRIPE_PUBLISHABLE_KEY=
```

#### Start Frontend Server

```bash
# Start Vite development server
npm run dev

# Verify frontend is running
# Navigate to: http://localhost:3000
```

### 4. Additional Services

#### Redis Setup

```bash
# Start Redis server
# On Windows: Start from Redis installation folder
# On macOS: brew services start redis
# On Ubuntu: sudo systemctl start redis

# Verify Redis is running
redis-cli ping  # Should return PONG
```

#### Celery Setup (Optional for development)

```bash
# In a new terminal, activate virtual environment
source venv/bin/activate  # or venv\Scripts\activate on Windows

# Start Celery worker
celery -A leasemax worker --loglevel=info

# In another terminal, start Celery beat (for scheduled tasks)
celery -A leasemax beat --loglevel=info
```

### 5. Verify Installation

Run the verification script to ensure everything is working:

```bash
# Backend verification
python manage.py check
python manage.py test --keepdb --parallel

# Frontend verification
cd frontend
npm run type-check
npm run lint
npm run test
```

---

## Project Structure

### High-Level Overview

```
LeaseMax/
├── apps/                    # Django applications
│   ├── analytics/          # Analytics and reporting
│   ├── communications/     # Messaging system
│   ├── core/              # Core utilities
│   ├── documents/         # Document management
│   ├── fieldservice/      # Field operations
│   ├── financial/         # Financial operations
│   ├── leases/            # Lease management
│   ├── maintenance/       # Maintenance system
│   ├── properties/        # Property management
│   └── vendors/           # Vendor management
├── frontend/              # React frontend application
│   ├── src/              # Source code
│   ├── public/           # Static assets
│   ├── tests/            # Frontend tests
│   └── package.json      # Dependencies
├── docs/                 # Project documentation
├── deploy/              # Deployment configurations
├── tests/               # Backend integration tests
├── leasemax/            # Django project settings
├── requirements.txt     # Python dependencies
├── docker-compose.yml   # Docker configuration
└── README.md           # Project README
```

### Backend Structure (Django)

```
apps/
├── core/
│   ├── models.py          # Base models and mixins
│   ├── permissions.py     # Custom permissions
│   ├── pagination.py      # Pagination classes
│   ├── mixins.py          # Model and view mixins
│   └── management/        # Management commands
├── [feature_app]/
│   ├── models.py          # Data models
│   ├── views.py           # API views
│   ├── serializers.py     # Data serialization
│   ├── urls.py            # URL routing
│   ├── services.py        # Business logic
│   ├── tests/             # App-specific tests
│   └── migrations/        # Database migrations
```

### Frontend Structure (React)

```
frontend/src/
├── components/            # Reusable React components
│   ├── common/           # Common UI components
│   ├── auth/             # Authentication components
│   ├── layout/           # Layout components
│   └── [feature]/        # Feature-specific components
├── pages/                # Page components
├── hooks/                # Custom React hooks
├── services/             # API services
├── store/                # Redux store configuration
├── types/                # TypeScript type definitions
├── utils/                # Utility functions
├── styles/               # Global styles
├── test/                 # Test utilities
└── App.tsx              # Main application component
```

---

## Development Workflow

### Daily Development Process

1. **Start your day** by pulling the latest changes:
   ```bash
   git checkout main
   git pull origin main
   ```

2. **Create a feature branch** for your work:
   ```bash
   git checkout -b feature/your-feature-name
   ```

3. **Start the development servers**:
   ```bash
   # Terminal 1: Backend
   python manage.py runserver
   
   # Terminal 2: Frontend
   cd frontend && npm run dev
   
   # Terminal 3: Tests (optional)
   npm run test:watch
   ```

4. **Make your changes** following the coding standards

5. **Test your changes**:
   ```bash
   # Backend tests
   python -m pytest apps/your_app/tests/
   
   # Frontend tests
   cd frontend && npm run test
   ```

6. **Commit and push** your changes:
   ```bash
   git add .
   git commit -m "feat: add new feature description"
   git push origin feature/your-feature-name
   ```

7. **Create a pull request** for review

### Development Commands

#### Backend Commands

```bash
# Django management commands
python manage.py makemigrations     # Create new migrations
python manage.py migrate            # Apply migrations
python manage.py collectstatic      # Collect static files
python manage.py shell              # Django shell
python manage.py dbshell            # Database shell
python manage.py test               # Run tests
python manage.py runserver          # Start dev server

# Custom management commands
python manage.py create_tenant      # Create a new tenant
python manage.py import_data        # Import data from CSV
python manage.py generate_reports   # Generate monthly reports

# Database commands
python manage.py dumpdata > backup.json    # Backup database
python manage.py loaddata backup.json      # Restore database
python manage.py flush                      # Clear database
```

#### Frontend Commands

```bash
# Development
npm run dev                    # Start development server
npm run build                  # Build for production
npm run preview               # Preview production build

# Code Quality
npm run lint                  # Run ESLint
npm run lint:fix              # Fix ESLint issues automatically
npm run type-check            # TypeScript type checking
npm run format                # Format code with Prettier

# Testing
npm run test                  # Run tests
npm run test:watch            # Run tests in watch mode
npm run test:ui               # Run tests with UI
npm run test:coverage         # Generate coverage report

# Package Management
npm install                   # Install dependencies
npm update                    # Update dependencies
npm audit                     # Check for security issues
npm run outdated              # Check for outdated packages
```

### Debugging

#### Backend Debugging

1. **Use Django Debug Toolbar** (enabled in development):
   - Available at any page when `DEBUG=True`
   - Shows SQL queries, cache hits, templates used

2. **Python Debugger**:
   ```python
   import pdb; pdb.set_trace()  # Add breakpoint
   ```

3. **Django Shell**:
   ```bash
   python manage.py shell
   >>> from apps.properties.models import Property
   >>> Property.objects.all()
   ```

4. **Logging**:
   ```python
   import logging
   logger = logging.getLogger(__name__)
   logger.debug('Debug message')
   logger.info('Info message')
   logger.error('Error message')
   ```

#### Frontend Debugging

1. **React DevTools** - Install browser extension

2. **Redux DevTools** - Install browser extension

3. **Console Debugging**:
   ```typescript
   console.log('Debug data:', data);
   console.table(array);  // For arrays/objects
   console.time('operation');  // Start timer
   console.timeEnd('operation');  // End timer
   ```

4. **VS Code Debugger**:
   - Set breakpoints in your code
   - Use F5 to start debugging
   - Configure launch.json for custom debugging

---

## Code Standards & Best Practices

### Python/Django Standards

#### Code Style

Follow PEP 8 and Django conventions:

```python
# Good: Class naming
class PropertyManager(models.Model):
    pass

# Good: Function naming
def calculate_monthly_rent(property_instance):
    pass

# Good: Constants
MAX_LEASE_TERM_MONTHS = 24
DEFAULT_SECURITY_DEPOSIT = 1500

# Good: Imports organization
# Standard library imports
import os
import sys
from datetime import datetime

# Third-party imports
from django.db import models
from rest_framework import serializers

# Local application imports
from apps.core.models import BaseModel
from apps.properties.models import Property
```

#### Django Best Practices

```python
# Good: Model definition
class Property(BaseModel):
    name = models.CharField(max_length=255)
    address = models.TextField()
    rent = models.DecimalField(max_digits=10, decimal_places=2)
    
    class Meta:
        db_table = 'properties'
        ordering = ['name']
        verbose_name_plural = 'Properties'
    
    def __str__(self):
        return self.name
    
    def get_absolute_url(self):
        return reverse('property-detail', kwargs={'pk': self.pk})

# Good: Serializer definition
class PropertySerializer(serializers.ModelSerializer):
    rent_formatted = serializers.SerializerMethodField()
    
    class Meta:
        model = Property
        fields = ['id', 'name', 'address', 'rent', 'rent_formatted']
        read_only_fields = ['id', 'created_at', 'updated_at']
    
    def get_rent_formatted(self, obj):
        return f"${obj.rent:,.2f}"
    
    def validate_rent(self, value):
        if value <= 0:
            raise serializers.ValidationError("Rent must be positive")
        return value

# Good: View definition
class PropertyViewSet(viewsets.ModelViewSet):
    queryset = Property.objects.all()
    serializer_class = PropertySerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, SearchFilter]
    search_fields = ['name', 'address']
    
    def get_queryset(self):
        return super().get_queryset().filter(
            tenant=self.request.user.tenant
        )
```

### TypeScript/React Standards

#### Code Style

```typescript
// Good: Interface definition
interface PropertyFormProps {
  property?: Property;
  onSubmit: (data: PropertyData) => Promise<void>;
  onCancel: () => void;
  loading?: boolean;
}

// Good: Component definition
export const PropertyForm: React.FC<PropertyFormProps> = ({
  property,
  onSubmit,
  onCancel,
  loading = false,
}) => {
  // Hooks at the top
  const [errors, setErrors] = useState<ValidationErrors>({});
  const toast = useToast();

  // Event handlers
  const handleSubmit = useCallback(async (data: PropertyData) => {
    try {
      await onSubmit(data);
      toast.success('Property saved successfully');
    } catch (error) {
      setErrors(processValidationErrors(error));
    }
  }, [onSubmit, toast]);

  // Early returns
  if (loading) {
    return <LoadingSpinner />;
  }

  // Main render
  return (
    <form onSubmit={handleSubmit}>
      {/* Component JSX */}
    </form>
  );
};

// Good: Custom hook
export const usePropertyForm = (initialData?: Property) => {
  const [data, setData] = useState<PropertyData>(
    initialData || getDefaultPropertyData()
  );
  
  const updateField = useCallback((field: keyof PropertyData, value: any) => {
    setData(prev => ({ ...prev, [field]: value }));
  }, []);

  return { data, updateField, setData };
};
```

#### Naming Conventions

```typescript
// Components: PascalCase
export const PropertyList = () => {};
export const UserProfile = () => {};

// Functions and variables: camelCase
const handleClick = () => {};
const isLoading = false;
const userPreferences = {};

// Constants: UPPER_SNAKE_CASE
const API_BASE_URL = 'https://api.example.com';
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

// Types and interfaces: PascalCase
interface User {
  id: string;
  name: string;
}

type PropertyStatus = 'active' | 'inactive' | 'pending';

// Enums: PascalCase
enum UserRole {
  Admin = 'admin',
  Manager = 'manager',
  Agent = 'agent',
}
```

### Documentation Standards

#### Python Docstrings

```python
def calculate_commission(sale_price: float, rate: float) -> float:
    """
    Calculate commission based on sale price and rate.
    
    Args:
        sale_price: The total sale price of the property
        rate: Commission rate as a decimal (e.g., 0.06 for 6%)
    
    Returns:
        The commission amount as a float
    
    Raises:
        ValueError: If sale_price is negative or rate is not between 0 and 1
        
    Example:
        >>> calculate_commission(100000, 0.06)
        6000.0
    """
    if sale_price < 0:
        raise ValueError("Sale price cannot be negative")
    if not 0 <= rate <= 1:
        raise ValueError("Rate must be between 0 and 1")
    
    return sale_price * rate
```

#### TypeScript JSDoc

```typescript
/**
 * Formats a currency value with proper locale formatting
 * 
 * @param amount - The numeric amount to format
 * @param currency - The currency code (default: 'USD')
 * @param locale - The locale for formatting (default: 'en-US')
 * @returns Formatted currency string
 * 
 * @example
 * ```typescript
 * formatCurrency(1234.56); // "$1,234.56"
 * formatCurrency(1234.56, 'EUR', 'de-DE'); // "1.234,56 €"
 * ```
 */
export const formatCurrency = (
  amount: number,
  currency: string = 'USD',
  locale: string = 'en-US'
): string => {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
  }).format(amount);
};
```

---

## Testing Guidelines

### Backend Testing

#### Test Structure

```python
# tests/test_models.py
from django.test import TestCase
from django.core.exceptions import ValidationError
from apps.properties.models import Property
from apps.core.tests.factories import PropertyFactory, UserFactory

class PropertyModelTest(TestCase):
    def setUp(self):
        self.user = UserFactory()
        self.property_data = {
            'name': 'Test Property',
            'address': '123 Test St',
            'rent': 1500.00,
            'tenant': self.user.tenant,
        }

    def test_property_creation(self):
        """Test successful property creation"""
        property_instance = Property.objects.create(**self.property_data)
        self.assertEqual(property_instance.name, 'Test Property')
        self.assertEqual(str(property_instance), 'Test Property')

    def test_property_validation(self):
        """Test property validation rules"""
        with self.assertRaises(ValidationError):
            property_instance = Property(**self.property_data)
            property_instance.rent = -100  # Invalid negative rent
            property_instance.full_clean()

    def test_property_str_method(self):
        """Test string representation"""
        property_instance = PropertyFactory()
        self.assertEqual(str(property_instance), property_instance.name)
```

#### API Testing

```python
# tests/test_views.py
from rest_framework.test import APITestCase
from rest_framework import status
from django.urls import reverse
from apps.core.tests.factories import UserFactory, PropertyFactory

class PropertyAPITest(APITestCase):
    def setUp(self):
        self.user = UserFactory()
        self.property = PropertyFactory(tenant=self.user.tenant)
        self.client.force_authenticate(user=self.user)

    def test_get_property_list(self):
        """Test retrieving property list"""
        url = reverse('property-list')
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data['results']), 1)
        self.assertEqual(
            response.data['results'][0]['name'], 
            self.property.name
        )

    def test_create_property(self):
        """Test property creation"""
        url = reverse('property-list')
        data = {
            'name': 'New Property',
            'address': '456 New St',
            'rent': 2000.00,
        }
        response = self.client.post(url, data)
        
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['name'], 'New Property')

    def test_unauthorized_access(self):
        """Test access without authentication"""
        self.client.logout()
        url = reverse('property-list')
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
```

### Frontend Testing

#### Component Testing

```typescript
// components/__tests__/PropertyForm.test.tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PropertyForm } from '../PropertyForm';
import { TestWrapper } from '../../test/utils/TestWrapper';

describe('PropertyForm', () => {
  const mockOnSubmit = jest.fn();
  const mockOnCancel = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders form fields correctly', () => {
    render(
      <TestWrapper>
        <PropertyForm onSubmit={mockOnSubmit} onCancel={mockOnCancel} />
      </TestWrapper>
    );

    expect(screen.getByLabelText(/property name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/rent/i)).toBeInTheDocument();
  });

  it('validates required fields', async () => {
    render(
      <TestWrapper>
        <PropertyForm onSubmit={mockOnSubmit} onCancel={mockOnCancel} />
      </TestWrapper>
    );

    const submitButton = screen.getByRole('button', { name: /create property/i });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText(/property name is required/i)).toBeInTheDocument();
    });

    expect(mockOnSubmit).not.toHaveBeenCalled();
  });

  it('submits form with valid data', async () => {
    const user = userEvent.setup();
    
    render(
      <TestWrapper>
        <PropertyForm onSubmit={mockOnSubmit} onCancel={mockOnCancel} />
      </TestWrapper>
    );

    // Fill form
    await user.type(screen.getByLabelText(/property name/i), 'Test Property');
    await user.type(screen.getByLabelText(/address/i), '123 Test St');
    await user.type(screen.getByLabelText(/rent/i), '1500');

    // Submit form
    const submitButton = screen.getByRole('button', { name: /create property/i });
    await user.click(submitButton);

    await waitFor(() => {
      expect(mockOnSubmit).toHaveBeenCalledWith({
        name: 'Test Property',
        address: '123 Test St',
        rent: 1500,
      });
    });
  });
});
```

#### Hook Testing

```typescript
// hooks/__tests__/useApi.test.ts
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useProperties } from '../useProperties';
import { server } from '../../test/mocks/server';

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  );
};

describe('useProperties', () => {
  beforeAll(() => server.listen());
  afterEach(() => server.resetHandlers());
  afterAll(() => server.close());

  it('fetches properties successfully', async () => {
    const { result } = renderHook(() => useProperties(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toHaveLength(1);
    expect(result.current.data[0].name).toBe('Test Property');
  });

  it('handles API errors', async () => {
    // Mock API error response
    server.use(
      rest.get('/api/v1/properties/', (req, res, ctx) => {
        return res(ctx.status(500), ctx.json({ error: 'Server error' }));
      })
    );

    const { result } = renderHook(() => useProperties(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(result.current.error).toBeDefined();
  });
});
```

### Testing Best Practices

1. **Write tests first** (TDD) when possible
2. **Test behavior, not implementation**
3. **Use descriptive test names**
4. **Keep tests isolated and independent**
5. **Mock external dependencies**
6. **Test edge cases and error conditions**
7. **Maintain high test coverage** (>80%)

---

## Git Workflow

### Branch Naming Conventions

```bash
# Feature branches
feature/user-authentication
feature/property-search
feature/payment-integration

# Bug fixes
bugfix/login-redirect-issue
bugfix/calculation-error

# Hotfixes (critical production issues)
hotfix/security-vulnerability
hotfix/payment-processing-down

# Release branches
release/v1.2.0

# Documentation
docs/api-documentation
docs/user-guide-update
```

### Commit Message Format

Follow the [Conventional Commits](https://www.conventionalcommits.org/) specification:

```bash
# Format: <type>[optional scope]: <description>

# Types:
feat: add new feature
fix: bug fix
docs: documentation changes
style: formatting, missing semicolons, etc.
refactor: code refactoring
perf: performance improvements
test: add tests
chore: build process or auxiliary tool changes

# Examples:
feat(auth): add multi-factor authentication
fix(payments): resolve calculation error in commissions
docs(api): update property endpoints documentation
test(components): add PropertyForm validation tests
refactor(utils): simplify date formatting functions
```

### Pull Request Process

1. **Create a descriptive PR title and description**
2. **Link related issues** using "Fixes #123" or "Closes #123"
3. **Add reviewers** from your team
4. **Ensure all checks pass**:
   - Tests pass
   - Code coverage maintained
   - Linting passes
   - Type checking passes

#### PR Template

```markdown
## Description
Brief description of the changes made.

## Type of Change
- [ ] Bug fix (non-breaking change which fixes an issue)
- [ ] New feature (non-breaking change which adds functionality)
- [ ] Breaking change (fix or feature that would cause existing functionality to not work as expected)
- [ ] This change requires a documentation update

## Testing
- [ ] Tests pass locally
- [ ] New tests added for new functionality
- [ ] Manual testing completed

## Screenshots (if applicable)
Add screenshots here

## Checklist
- [ ] My code follows the style guidelines of this project
- [ ] I have performed a self-review of my code
- [ ] I have commented my code, particularly in hard-to-understand areas
- [ ] I have made corresponding changes to the documentation
- [ ] My changes generate no new warnings
- [ ] I have added tests that prove my fix is effective or that my feature works
```

### Code Review Guidelines

#### For Authors
- **Keep PRs small and focused** (< 400 lines of changes)
- **Write clear descriptions** of what and why
- **Respond to feedback** promptly and professionally
- **Test your changes** thoroughly before requesting review

#### For Reviewers
- **Review within 24 hours** when possible
- **Focus on**:
  - Code correctness and logic
  - Security implications
  - Performance considerations
  - Code maintainability
  - Test coverage
- **Be constructive** in feedback
- **Explain the "why"** behind suggestions

---

## Deployment Process

### Local Development Deployment

```bash
# Frontend build
cd frontend
npm run build

# Backend static files
python manage.py collectstatic

# Run production-like server locally
python manage.py runserver --settings=leasemax.settings.production_local
```

### Staging Deployment

```bash
# Build and deploy to staging
docker-compose -f docker-compose.staging.yml up --build

# Run migrations on staging
docker-compose -f docker-compose.staging.yml exec app python manage.py migrate

# Verify deployment
curl https://staging.leasemax.com/health/
```

### Production Deployment

Production deployment is handled through CI/CD pipeline:

1. **Merge to main** triggers the deployment pipeline
2. **Automated tests** run in CI environment
3. **Build artifacts** are created
4. **Deploy to production** with zero-downtime deployment
5. **Health checks** verify successful deployment
6. **Rollback** automatically if health checks fail

### Environment-Specific Configurations

#### Development
- Debug mode enabled
- Local database and Redis
- Hot reloading
- Detailed error messages

#### Staging
- Production-like environment
- Shared database and services
- Real external services (limited)
- Error tracking enabled

#### Production
- Optimized for performance
- High availability setup
- Full monitoring and alerting
- Security hardening

---

## Tools & Resources

### Development Tools

#### Backend Tools
- **Django Debug Toolbar** - Database query optimization
- **pytest** - Testing framework
- **Black** - Code formatting
- **flake8** - Linting
- **bandit** - Security analysis
- **pip-tools** - Dependency management

#### Frontend Tools
- **Vite** - Build tool and dev server
- **ESLint** - JavaScript/TypeScript linting
- **Prettier** - Code formatting
- **TypeScript** - Type checking
- **Vitest** - Testing framework
- **React DevTools** - React debugging

#### General Tools
- **Docker** - Containerization
- **Git** - Version control
- **VS Code** - Recommended IDE
- **Postman** - API testing
- **pgAdmin** - PostgreSQL management
- **Redis Commander** - Redis management

### Learning Resources

#### Django/Python
- [Django Documentation](https://docs.djangoproject.com/)
- [Django REST Framework](https://www.django-rest-framework.org/)
- [Real Python](https://realpython.com/)
- [Two Scoops of Django](https://www.feldroy.com/books/two-scoops-of-django-3-x)

#### React/TypeScript
- [React Documentation](https://react.dev/)
- [TypeScript Documentation](https://www.typescriptlang.org/docs/)
- [React Query Documentation](https://tanstack.com/query/latest)
- [Material-UI Documentation](https://mui.com/)

#### General Development
- [Git Documentation](https://git-scm.com/doc)
- [PostgreSQL Documentation](https://www.postgresql.org/docs/)
- [Redis Documentation](https://redis.io/documentation)

---

## Getting Help

### Internal Resources

1. **Team Slack Channels**:
   - `#leasemax-general` - General discussions
   - `#leasemax-backend` - Backend-specific questions
   - `#leasemax-frontend` - Frontend-specific questions
   - `#leasemax-deployments` - Deployment notifications

2. **Documentation**:
   - [API Documentation](http://localhost:8000/api/docs/)
   - [Component Library](./COMPONENT_LIBRARY.md)
   - [API Integration Guide](./API_INTEGRATION.md)

3. **Code Reviews**:
   - Tag experienced team members
   - Ask questions in PR comments
   - Schedule pair programming sessions

### External Resources

1. **Stack Overflow** - For general programming questions
2. **GitHub Issues** - For framework-specific issues
3. **Community Slack/Discord** - For framework communities
4. **Official Documentation** - Always check official docs first

### Debugging Help

#### Common Issues and Solutions

**1. Database Connection Issues**
```bash
# Check if PostgreSQL is running
pg_ctl status

# Check database exists
psql -l | grep leasemax

# Test connection
python manage.py dbshell
```

**2. Frontend Build Issues**
```bash
# Clear node_modules and reinstall
rm -rf node_modules package-lock.json
npm install

# Check Node version
node --version  # Should be 18+

# Clear Vite cache
rm -rf node_modules/.vite
```

**3. Import/Module Issues**
```bash
# Python path issues
python -c "import sys; print('\n'.join(sys.path))"

# Django apps not found
python manage.py check

# TypeScript module resolution
npx tsc --showConfig
```

**4. Permission Issues**
```bash
# File permissions (Unix/Linux)
chmod +x manage.py

# Virtual environment activation
source venv/bin/activate  # Unix/Linux
venv\Scripts\activate     # Windows
```

### Contact Information

- **Tech Lead**: @tech-lead-username
- **Backend Team**: @backend-team
- **Frontend Team**: @frontend-team
- **DevOps**: @devops-team

---

## Welcome Checklist

Use this checklist to ensure you're fully onboarded:

### Setup
- [ ] Development environment installed and configured
- [ ] Repository cloned and branches understood
- [ ] Backend server running successfully
- [ ] Frontend server running successfully
- [ ] Database connected and migrations applied
- [ ] All tests passing locally

### Knowledge
- [ ] Project architecture understood
- [ ] Code standards and best practices reviewed
- [ ] Git workflow and branching strategy understood
- [ ] Testing approach and tools familiar
- [ ] Deployment process overview completed

### Integration
- [ ] Team introductions completed
- [ ] Slack channels joined
- [ ] First small task assigned and completed
- [ ] Code review process experienced
- [ ] Development workflow practiced

### Next Steps
- [ ] First feature assignment received
- [ ] Mentor/buddy assigned (if applicable)
- [ ] Regular check-ins scheduled
- [ ] Questions and feedback provided

---

## Conclusion

Welcome to the LeaseMax team! This guide should give you everything you need to start contributing effectively. Remember:

- **Don't hesitate to ask questions** - Everyone is here to help
- **Start with small tasks** to get familiar with the codebase
- **Follow the established patterns** and conventions
- **Write tests** for your code
- **Document your work** as you go

The LeaseMax platform is designed to revolutionize property management, and your contributions will help make that vision a reality. Happy coding! 🚀

---

*This guide is a living document. Please contribute improvements and updates as you discover better ways to work with the LeaseMax codebase.*