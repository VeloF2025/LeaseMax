# 🛠️ LeaseMax Developer Guide

**Version**: 1.0.0  
**Date**: September 11, 2024  
**Sprint**: Phase 5 Sprint 3 - Core Business Modules  

---

## 📋 Overview

This developer guide provides comprehensive technical documentation for LeaseMax Phase 5 Sprint 3, covering architecture decisions, development patterns, best practices, and implementation guidelines for the four core business modules.

### **Target Audience**
- **Frontend Developers**: React/TypeScript development patterns
- **Backend Developers**: API integration and service architecture
- **DevOps Engineers**: Build and deployment strategies  
- **QA Engineers**: Testing approaches and quality assurance
- **Technical Leads**: Architecture decisions and technical debt management

---

## 🏗️ Architecture Overview

### **System Architecture**

LeaseMax follows a modern, scalable architecture pattern:

```
┌─────────────────────────────────────────────────────────────────┐
│                        Frontend Layer                           │
├─────────────────────────────────────────────────────────────────┤
│  React 18 + TypeScript + Material-UI + Redux Toolkit          │
│  ┌─────────────┬─────────────┬─────────────┬─────────────────┐  │
│  │   Leases    │ Maintenance │ Financial   │ Communications  │  │
│  │   Module    │   Module    │  Module     │     Module      │  │
│  └─────────────┴─────────────┴─────────────┴─────────────────┘  │
├─────────────────────────────────────────────────────────────────┤
│                     API Integration Layer                       │
├─────────────────────────────────────────────────────────────────┤
│  REST APIs + WebSocket + React Query + Axios                   │
├─────────────────────────────────────────────────────────────────┤
│                        Backend Services                         │
├─────────────────────────────────────────────────────────────────┤
│  Django REST Framework + PostgreSQL + Redis + WebSockets      │
└─────────────────────────────────────────────────────────────────┘
```

### **Frontend Architecture Principles**

1. **Modular Design**: Feature-based module organization
2. **Component Composition**: Reusable, composable UI components
3. **State Management**: Centralized state with Redux + Local state with React Query
4. **Type Safety**: 100% TypeScript coverage with strict configuration
5. **Performance First**: Code splitting, lazy loading, and optimization strategies
6. **Accessibility**: WCAG 2.1 AA compliance by design

### **Technology Stack Deep Dive**

#### **Core Technologies**
```typescript
const techStack = {
  frontend: {
    runtime: 'React 18.2.0',
    language: 'TypeScript 5.2.2',
    buildTool: 'Vite 5.0.0',
    bundler: 'Rollup (via Vite)',
    devServer: 'Vite Dev Server with HMR'
  },
  ui: {
    framework: 'Material-UI 5.14.18',
    styling: 'Emotion (CSS-in-JS)',
    icons: '@mui/icons-material',
    theming: 'MUI Theme Provider',
    layout: 'CSS Grid + Flexbox'
  },
  state: {
    global: 'Redux Toolkit 1.9.7',
    server: 'React Query 5.8.4',
    forms: 'React Hook Form 7.48.2',
    validation: 'Yup 1.3.3'
  },
  realtime: {
    websockets: 'Socket.IO Client 4.8.1',
    http: 'Axios 1.6.2',
    caching: 'React Query Cache',
    offline: 'Service Workers (planned)'
  },
  testing: {
    runner: 'Vitest 1.0.0',
    component: 'React Testing Library 13.4.0',
    dom: 'jsdom 23.0.0',
    mocking: 'MSW 2.0.8',
    coverage: '@vitest/coverage-v8'
  }
};
```

---

## 📁 Project Structure

### **Frontend Directory Organization**

```
frontend/
├── public/                     # Static assets
├── src/
│   ├── components/            # Reusable UI components
│   │   ├── common/           # Shared components
│   │   ├── leases/           # Lease-specific components
│   │   ├── maintenance/      # Maintenance-specific components
│   │   ├── financial/        # Financial-specific components
│   │   ├── communications/   # Communication components
│   │   └── layout/           # Layout components
│   ├── pages/                # Route components
│   │   ├── auth/             # Authentication pages
│   │   ├── dashboard/        # Dashboard pages
│   │   ├── leases/           # Lease management pages
│   │   ├── maintenance/      # Maintenance system pages
│   │   ├── financial/        # Financial management pages
│   │   ├── communications/   # Communication hub pages
│   │   └── [other modules]/  # Additional modules
│   ├── hooks/                # Custom React hooks
│   │   ├── useAuth.ts       # Authentication hook
│   │   ├── useApi.ts        # API interaction hook
│   │   ├── useWebSocket.ts  # WebSocket connection hook
│   │   └── [feature hooks]/ # Feature-specific hooks
│   ├── services/             # API services and business logic
│   │   ├── api/             # API client configurations
│   │   ├── [module].service.ts # Module-specific services
│   │   └── websocket.service.ts # WebSocket service
│   ├── store/                # Redux store configuration
│   │   ├── slices/          # Redux slices
│   │   ├── index.ts         # Store configuration
│   │   └── types.ts         # Store type definitions
│   ├── types/                # TypeScript type definitions
│   │   ├── [module].types.ts # Module-specific types
│   │   ├── api.types.ts     # API response types
│   │   └── common.types.ts  # Shared types
│   ├── utils/                # Utility functions
│   │   ├── format.ts        # Data formatting utilities
│   │   ├── validation.ts    # Validation helpers
│   │   └── constants.ts     # Application constants
│   ├── App.tsx              # Main application component
│   ├── main.tsx            # Application entry point
│   └── vite-env.d.ts       # Vite type declarations
├── tests/                    # Test files
│   ├── __mocks__/           # Mock configurations
│   ├── fixtures/            # Test data fixtures
│   └── setup.ts            # Test setup configuration
├── package.json             # Dependencies and scripts
├── vite.config.ts          # Vite configuration
├── tsconfig.json           # TypeScript configuration
└── vitest.config.ts        # Vitest test configuration
```

---

## 🧩 Component Architecture

### **Component Design Principles**

#### **1. Single Responsibility Principle**
Each component has one clear purpose and responsibility:

```typescript
// ✅ Good: Single responsibility
const PaymentStatusBadge: React.FC<{ status: PaymentStatus }> = ({ status }) => {
  const getStatusColor = (status: PaymentStatus) => {
    const colors = {
      COMPLETED: 'success',
      PENDING: 'warning', 
      FAILED: 'error'
    } as const;
    return colors[status];
  };

  return <Chip label={status} color={getStatusColor(status)} />;
};

// ❌ Bad: Multiple responsibilities
const PaymentComponent = () => {
  // Handles payment processing, status display, AND form validation
  // Too many responsibilities in one component
};
```

#### **2. Composition Over Inheritance**

```typescript
// ✅ Good: Composition pattern
interface CardProps {
  children: React.ReactNode;
  elevation?: number;
  padding?: number;
}

const Card: React.FC<CardProps> = ({ children, elevation = 1, padding = 2 }) => (
  <Paper elevation={elevation} sx={{ p: padding }}>
    {children}
  </Paper>
);

const PaymentCard: React.FC = () => (
  <Card elevation={2} padding={3}>
    <PaymentForm />
    <PaymentHistory />
  </Card>
);
```

#### **3. Props Interface Design**

```typescript
// ✅ Good: Well-defined props with defaults
interface LeaseFormProps {
  // Required props
  propertyId: number;
  onSubmit: (data: LeaseCreateRequest) => void;
  
  // Optional props with defaults
  initialData?: Partial<LeaseCreateRequest>;
  readOnly?: boolean;
  showAdvancedOptions?: boolean;
  
  // Event handlers
  onCancel?: () => void;
  onValidationError?: (errors: Record<string, string>) => void;
}

const LeaseForm: React.FC<LeaseFormProps> = ({
  propertyId,
  onSubmit,
  initialData = {},
  readOnly = false,
  showAdvancedOptions = false,
  onCancel,
  onValidationError
}) => {
  // Component implementation
};
```

### **Component Categories**

#### **1. Presentation Components**
Pure UI components without business logic:

```typescript
// Example: StatusIndicator
interface StatusIndicatorProps {
  status: 'active' | 'inactive' | 'pending';
  size?: 'small' | 'medium' | 'large';
  showLabel?: boolean;
}

const StatusIndicator: React.FC<StatusIndicatorProps> = ({
  status,
  size = 'medium',
  showLabel = true
}) => {
  const statusConfig = {
    active: { color: 'success', icon: CheckCircleIcon, label: 'Active' },
    inactive: { color: 'error', icon: CancelIcon, label: 'Inactive' },
    pending: { color: 'warning', icon: ScheduleIcon, label: 'Pending' }
  };

  const config = statusConfig[status];

  return (
    <Box display="flex" alignItems="center" gap={1}>
      <config.icon color={config.color} fontSize={size} />
      {showLabel && <Typography variant="body2">{config.label}</Typography>}
    </Box>
  );
};
```

#### **2. Container Components**
Components that manage state and business logic:

```typescript
// Example: LeaseListContainer
const LeaseListContainer: React.FC = () => {
  const [filters, setFilters] = useState<LeaseFilters>({});
  const [pagination, setPagination] = useState({ page: 1, pageSize: 20 });

  const {
    data: leases,
    isLoading,
    error
  } = useQuery({
    queryKey: ['leases', filters, pagination],
    queryFn: () => leaseApi.getLeases({ filters, ...pagination })
  });

  const handleFilterChange = useCallback((newFilters: LeaseFilters) => {
    setFilters(newFilters);
    setPagination(prev => ({ ...prev, page: 1 })); // Reset to first page
  }, []);

  const handlePageChange = useCallback((page: number) => {
    setPagination(prev => ({ ...prev, page }));
  }, []);

  if (isLoading) return <LoadingSpinner />;
  if (error) return <ErrorMessage error={error} />;

  return (
    <LeaseList
      leases={leases?.results || []}
      totalCount={leases?.count || 0}
      filters={filters}
      pagination={pagination}
      onFilterChange={handleFilterChange}
      onPageChange={handlePageChange}
    />
  );
};
```

#### **3. Higher-Order Components (HOCs)**

```typescript
// Example: withErrorBoundary HOC
interface WithErrorBoundaryProps {
  fallback?: React.ComponentType<{ error: Error }>;
}

const withErrorBoundary = <P extends object>(
  Component: React.ComponentType<P>,
  fallbackComponent?: React.ComponentType<{ error: Error }>
) => {
  return React.forwardRef<any, P>((props, ref) => (
    <ErrorBoundary fallback={fallbackComponent}>
      <Component {...props} ref={ref} />
    </ErrorBoundary>
  ));
};

// Usage
const SafeLeaseForm = withErrorBoundary(LeaseForm, LeaseFormErrorFallback);
```

---

## 🗃️ State Management

### **Redux Toolkit Architecture**

#### **Store Configuration**

```typescript
// store/index.ts
import { configureStore } from '@reduxjs/toolkit';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    ui: uiReducer,
    // Feature slices are lazy-loaded
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: ['persist/PERSIST', 'persist/REHYDRATE'],
        ignoredActionsPaths: ['meta.arg', 'payload.timestamp'],
        ignoredPaths: ['items.dates'],
      },
    }),
  devTools: import.meta.env.DEV,
});
```

#### **Slice Design Pattern**

```typescript
// store/slices/authSlice.ts
interface AuthState {
  user: User | null;
  token: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
}

const initialState: AuthState = {
  user: null,
  token: null,
  refreshToken: null,
  isAuthenticated: false,
  isLoading: false,
  error: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    loginStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    loginSuccess: (state, action: PayloadAction<LoginResponse>) => {
      state.user = action.payload.user;
      state.token = action.payload.access_token;
      state.refreshToken = action.payload.refresh_token;
      state.isAuthenticated = true;
      state.isLoading = false;
      state.error = null;
    },
    loginFailure: (state, action: PayloadAction<string>) => {
      state.error = action.payload;
      state.isLoading = false;
    },
    logout: (state) => {
      return initialState; // Reset to initial state
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(refreshToken.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(refreshToken.fulfilled, (state, action) => {
        state.token = action.payload.access_token;
        state.isLoading = false;
      });
  },
});

export const { loginStart, loginSuccess, loginFailure, logout } = authSlice.actions;
export default authSlice.reducer;
```

### **React Query for Server State**

#### **Query Configuration**

```typescript
// services/queryClient.ts
import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      cacheTime: 1000 * 60 * 30, // 30 minutes
      retry: (failureCount, error) => {
        if (error?.response?.status === 404) return false;
        return failureCount < 3;
      },
    },
    mutations: {
      retry: 1,
    },
  },
});
```

#### **Custom Query Hooks**

```typescript
// hooks/useLeases.ts
export const useLeases = (params?: LeaseListRequest) => {
  return useQuery({
    queryKey: ['leases', params],
    queryFn: () => leaseApi.getLeases(params),
    staleTime: 1000 * 60 * 5, // 5 minutes
    select: (data) => ({
      leases: data.results,
      totalCount: data.count,
      hasNextPage: !!data.next,
      hasPrevPage: !!data.previous,
    }),
  });
};

export const useCreateLease = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: leaseApi.createLease,
    onSuccess: (newLease) => {
      // Invalidate and refetch lease list
      queryClient.invalidateQueries({ queryKey: ['leases'] });
      
      // Optimistically update cache
      queryClient.setQueryData(['leases', newLease.id], newLease);
    },
    onError: (error) => {
      console.error('Failed to create lease:', error);
    },
  });
};
```

### **Local State Guidelines**

#### **When to Use Local vs Global State**

```typescript
// ✅ Good: Local state for UI-only state
const LeaseForm: React.FC = () => {
  const [activeStep, setActiveStep] = useState(0); // UI state - local
  const [formData, setFormData] = useState({}); // Form state - local until submit

  // Server state - React Query
  const { data: properties } = useProperties();
  
  // Global UI state - Redux
  const { theme, sidebarOpen } = useAppSelector(state => state.ui);
};

// ✅ Good: Global state for shared application state
const useAuth = () => {
  const dispatch = useAppDispatch();
  const { user, isAuthenticated } = useAppSelector(state => state.auth);
  
  const login = useCallback((credentials: LoginRequest) => {
    dispatch(authActions.loginStart());
    // ... login logic
  }, [dispatch]);
  
  return { user, isAuthenticated, login };
};
```

---

## 🎨 Styling and Theming

### **Material-UI Theme Configuration**

#### **Theme Setup**

```typescript
// theme/index.ts
import { createTheme } from '@mui/material/styles';

export const theme = createTheme({
  palette: {
    primary: {
      main: '#1976d2',
      light: '#42a5f5',
      dark: '#1565c0',
      contrastText: '#fff',
    },
    secondary: {
      main: '#dc004e',
      light: '#ff5983',
      dark: '#9a0036',
      contrastText: '#fff',
    },
    background: {
      default: '#f5f5f5',
      paper: '#ffffff',
    },
    text: {
      primary: 'rgba(0, 0, 0, 0.87)',
      secondary: 'rgba(0, 0, 0, 0.6)',
    },
  },
  typography: {
    fontFamily: '"Roboto", "Helvetica", "Arial", sans-serif',
    h1: {
      fontSize: '2.125rem',
      fontWeight: 400,
      lineHeight: 1.235,
    },
    body1: {
      fontSize: '1rem',
      fontWeight: 400,
      lineHeight: 1.5,
    },
  },
  spacing: 8, // Base spacing unit
  shape: {
    borderRadius: 4,
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: 'none', // Disable uppercase
          borderRadius: 8,
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          boxShadow: '0px 2px 4px rgba(0, 0, 0, 0.1)',
        },
      },
    },
  },
});
```

#### **Responsive Design Patterns**

```typescript
// Use theme breakpoints for responsive design
const useStyles = () => {
  return {
    container: {
      padding: {
        xs: theme.spacing(2), // Mobile: 16px
        sm: theme.spacing(3), // Tablet: 24px
        md: theme.spacing(4), // Desktop: 32px
      },
      maxWidth: {
        xs: '100%',
        sm: '600px',
        md: '900px',
        lg: '1200px',
      },
    },
    gridContainer: {
      display: 'grid',
      gap: theme.spacing(2),
      gridTemplateColumns: {
        xs: '1fr', // Mobile: single column
        sm: 'repeat(2, 1fr)', // Tablet: 2 columns
        md: 'repeat(3, 1fr)', // Desktop: 3 columns
      },
    },
  };
};
```

### **CSS-in-JS Best Practices**

#### **Component Styling**

```typescript
// ✅ Good: Theme-aware styling with sx prop
const DashboardCard: React.FC = ({ children }) => (
  <Card
    sx={{
      p: 3,
      mb: 2,
      borderRadius: 2,
      boxShadow: (theme) => theme.shadows[1],
      '&:hover': {
        boxShadow: (theme) => theme.shadows[4],
        transform: 'translateY(-2px)',
        transition: 'all 0.2s ease-in-out',
      },
    }}
  >
    {children}
  </Card>
);

// ✅ Good: Styled component with theme
const StyledButton = styled(Button)(({ theme }) => ({
  borderRadius: theme.shape.borderRadius * 2,
  textTransform: 'none',
  fontWeight: 500,
  padding: theme.spacing(1.5, 3),
  
  '&.Mui-disabled': {
    backgroundColor: theme.palette.action.disabledBackground,
  },
  
  [theme.breakpoints.down('sm')]: {
    padding: theme.spacing(1, 2),
    fontSize: '0.875rem',
  },
}));
```

---

## 🔗 API Integration Patterns

### **Service Architecture**

#### **Base API Service**

```typescript
// services/api/base.ts
import axios, { AxiosInstance, AxiosRequestConfig } from 'axios';
import { store } from '@/store';
import { authActions } from '@/store/slices/authSlice';

class ApiService {
  private client: AxiosInstance;

  constructor(baseURL: string) {
    this.client = axios.create({
      baseURL,
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.setupInterceptors();
  }

  private setupInterceptors() {
    // Request interceptor for auth token
    this.client.interceptors.request.use(
      (config) => {
        const token = store.getState().auth.token;
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor for error handling
    this.client.interceptors.response.use(
      (response) => response,
      async (error) => {
        const originalRequest = error.config;

        if (error.response?.status === 401 && !originalRequest._retry) {
          originalRequest._retry = true;

          try {
            await this.refreshToken();
            return this.client(originalRequest);
          } catch (refreshError) {
            store.dispatch(authActions.logout());
            window.location.href = '/auth/login';
            return Promise.reject(refreshError);
          }
        }

        return Promise.reject(error);
      }
    );
  }

  private async refreshToken() {
    const refreshToken = store.getState().auth.refreshToken;
    if (!refreshToken) throw new Error('No refresh token');

    const response = await axios.post('/api/v1/auth/refresh/', {
      refresh: refreshToken,
    });

    store.dispatch(authActions.updateTokens(response.data));
    return response.data;
  }

  // HTTP methods
  async get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.client.get<T>(url, config);
    return response.data;
  }

  async post<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.client.post<T>(url, data, config);
    return response.data;
  }

  async patch<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.client.patch<T>(url, data, config);
    return response.data;
  }

  async delete<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.client.delete<T>(url, config);
    return response.data;
  }
}

export const apiClient = new ApiService(
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1'
);
```

#### **Feature-Specific Services**

```typescript
// services/lease.service.ts
import { apiClient } from './api/base';
import type {
  Lease,
  LeaseCreateRequest,
  LeaseUpdateRequest,
  LeaseListRequest,
  PaginatedResponse,
} from '@/types';

export class LeaseService {
  private readonly basePath = '/leases';

  async getLeases(params?: LeaseListRequest): Promise<PaginatedResponse<Lease>> {
    const searchParams = new URLSearchParams();
    
    // Build query parameters
    if (params?.page) searchParams.append('page', params.page.toString());
    if (params?.pageSize) searchParams.append('page_size', params.pageSize.toString());
    
    // Apply filters
    if (params?.filters) {
      Object.entries(params.filters).forEach(([key, value]) => {
        if (Array.isArray(value)) {
          value.forEach(v => searchParams.append(key, v.toString()));
        } else if (value !== null && value !== undefined) {
          searchParams.append(key, value.toString());
        }
      });
    }

    const queryString = searchParams.toString();
    const url = queryString ? `${this.basePath}/?${queryString}` : `${this.basePath}/`;
    
    return apiClient.get<PaginatedResponse<Lease>>(url);
  }

  async getLease(id: number): Promise<Lease> {
    return apiClient.get<Lease>(`${this.basePath}/${id}/`);
  }

  async createLease(data: LeaseCreateRequest): Promise<Lease> {
    return apiClient.post<Lease>(`${this.basePath}/`, data);
  }

  async updateLease(id: number, data: LeaseUpdateRequest): Promise<Lease> {
    return apiClient.patch<Lease>(`${this.basePath}/${id}/`, data);
  }

  async deleteLease(id: number): Promise<void> {
    return apiClient.delete(`${this.basePath}/${id}/`);
  }

  // Specialized operations
  async generateContract(leaseId: number, templateId: string): Promise<{ url: string }> {
    return apiClient.post(`${this.basePath}/${leaseId}/generate-contract/`, {
      template_id: templateId,
    });
  }

  async initiateRenewal(leaseId: number, renewalData: any): Promise<any> {
    return apiClient.post(`${this.basePath}/${leaseId}/initiate-renewal/`, renewalData);
  }
}

export const leaseService = new LeaseService();
```

### **Error Handling Strategy**

#### **Global Error Handler**

```typescript
// utils/errorHandler.ts
import { AxiosError } from 'axios';
import { toast } from 'react-toastify';

interface ApiError {
  code: string;
  message: string;
  details?: any;
  field_errors?: Record<string, string[]>;
}

export class ErrorHandler {
  static handle(error: unknown, context?: string): void {
    if (error instanceof AxiosError) {
      this.handleApiError(error, context);
    } else if (error instanceof Error) {
      this.handleGenericError(error, context);
    } else {
      this.handleUnknownError(error, context);
    }
  }

  private static handleApiError(error: AxiosError<ApiError>, context?: string): void {
    const apiError = error.response?.data;
    const status = error.response?.status;

    switch (status) {
      case 400:
        if (apiError?.field_errors) {
          // Handle validation errors - don't show toast, let form handle it
          console.warn('Validation errors:', apiError.field_errors);
        } else {
          toast.error(apiError?.message || 'Invalid request');
        }
        break;

      case 401:
        toast.error('Session expired. Please login again.');
        // Redirect to login handled by interceptor
        break;

      case 403:
        toast.error('You do not have permission to perform this action');
        break;

      case 404:
        toast.error('The requested resource was not found');
        break;

      case 422:
        toast.error(apiError?.message || 'Validation failed');
        break;

      case 500:
        toast.error('Server error. Please try again later.');
        this.logError(error, context);
        break;

      default:
        toast.error(apiError?.message || 'An unexpected error occurred');
        this.logError(error, context);
    }
  }

  private static handleGenericError(error: Error, context?: string): void {
    toast.error(error.message || 'An error occurred');
    this.logError(error, context);
  }

  private static handleUnknownError(error: unknown, context?: string): void {
    toast.error('An unexpected error occurred');
    this.logError(error, context);
  }

  private static logError(error: unknown, context?: string): void {
    const errorData = {
      error,
      context,
      timestamp: new Date().toISOString(),
      userAgent: navigator.userAgent,
      url: window.location.href,
    };

    console.error('Application Error:', errorData);

    // Send to error tracking service in production
    if (import.meta.env.PROD) {
      // Example: Sentry, LogRocket, etc.
      // Sentry.captureException(error, { extra: errorData });
    }
  }
}
```

---

## 🧪 Testing Strategy

### **Testing Pyramid Structure**

```
                    ↗️ E2E Tests (Few) ↖️
                 Integration Tests (Some)
              ↗️                        ↖️
        Unit Tests (Many)            Component Tests
```

### **Unit Testing Patterns**

#### **Service Testing**

```typescript
// services/__tests__/lease.service.test.ts
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { leaseService } from '../lease.service';
import { apiClient } from '../api/base';

// Mock the API client
vi.mock('../api/base');
const mockApiClient = vi.mocked(apiClient);

describe('LeaseService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getLeases', () => {
    it('should fetch leases with default parameters', async () => {
      const mockLeases = {
        count: 2,
        results: [
          { id: 1, property_id: 1, tenant_id: 1 },
          { id: 2, property_id: 2, tenant_id: 2 }
        ]
      };

      mockApiClient.get.mockResolvedValue(mockLeases);

      const result = await leaseService.getLeases();

      expect(mockApiClient.get).toHaveBeenCalledWith('/leases/');
      expect(result).toEqual(mockLeases);
    });

    it('should handle filters and pagination', async () => {
      const params = {
        page: 2,
        pageSize: 10,
        filters: {
          status: ['ACTIVE'],
          property_id: [1, 2]
        }
      };

      mockApiClient.get.mockResolvedValue({ count: 0, results: [] });

      await leaseService.getLeases(params);

      expect(mockApiClient.get).toHaveBeenCalledWith(
        expect.stringContaining('page=2')
      );
      expect(mockApiClient.get).toHaveBeenCalledWith(
        expect.stringContaining('page_size=10')
      );
    });
  });

  describe('createLease', () => {
    it('should create a new lease', async () => {
      const leaseData = {
        property_id: 1,
        tenant_id: 1,
        start_date: '2024-01-01',
        end_date: '2024-12-31',
        rent_amount: 1500
      };

      const mockCreatedLease = { id: 1, ...leaseData };
      mockApiClient.post.mockResolvedValue(mockCreatedLease);

      const result = await leaseService.createLease(leaseData);

      expect(mockApiClient.post).toHaveBeenCalledWith('/leases/', leaseData);
      expect(result).toEqual(mockCreatedLease);
    });
  });
});
```

#### **Component Testing**

```typescript
// components/__tests__/LeaseForm.test.tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LeaseForm } from '../LeaseForm';
import type { LeaseCreateRequest } from '@/types';

// Test wrapper with providers
const createTestWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });

  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  );
};

describe('LeaseForm', () => {
  const mockProps = {
    propertyId: 1,
    onSubmit: vi.fn(),
    onCancel: vi.fn()
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders form fields correctly', () => {
    render(<LeaseForm {...mockProps} />, {
      wrapper: createTestWrapper()
    });

    expect(screen.getByLabelText(/tenant/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/start date/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/end date/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/rent amount/i)).toBeInTheDocument();
  });

  it('validates required fields', async () => {
    const user = userEvent.setup();
    
    render(<LeaseForm {...mockProps} />, {
      wrapper: createTestWrapper()
    });

    // Try to submit without filling required fields
    await user.click(screen.getByRole('button', { name: /submit/i }));

    await waitFor(() => {
      expect(screen.getByText(/tenant is required/i)).toBeInTheDocument();
      expect(screen.getByText(/start date is required/i)).toBeInTheDocument();
    });

    expect(mockProps.onSubmit).not.toHaveBeenCalled();
  });

  it('submits form with valid data', async () => {
    const user = userEvent.setup();
    
    render(<LeaseForm {...mockProps} />, {
      wrapper: createTestWrapper()
    });

    // Fill form fields
    await user.selectOptions(screen.getByLabelText(/tenant/i), '1');
    await user.type(screen.getByLabelText(/start date/i), '2024-01-01');
    await user.type(screen.getByLabelText(/end date/i), '2024-12-31');
    await user.type(screen.getByLabelText(/rent amount/i), '1500');

    // Submit form
    await user.click(screen.getByRole('button', { name: /submit/i }));

    await waitFor(() => {
      expect(mockProps.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          property_id: 1,
          tenant_id: 1,
          start_date: '2024-01-01',
          end_date: '2024-12-31',
          rent_amount: 1500
        })
      );
    });
  });
});
```

### **Integration Testing with MSW**

```typescript
// tests/mocks/handlers.ts
import { rest } from 'msw';
import { setupServer } from 'msw/node';

export const handlers = [
  // Lease API handlers
  rest.get('/api/v1/leases/', (req, res, ctx) => {
    const page = req.url.searchParams.get('page') || '1';
    const pageSize = req.url.searchParams.get('page_size') || '20';

    return res(
      ctx.json({
        count: 100,
        next: page === '1' ? '/api/v1/leases/?page=2' : null,
        previous: null,
        results: Array.from({ length: parseInt(pageSize) }, (_, i) => ({
          id: i + 1,
          property_id: 1,
          tenant_id: i + 1,
          start_date: '2024-01-01',
          end_date: '2024-12-31',
          rent_amount: 1500 + (i * 100)
        }))
      })
    );
  }),

  rest.post('/api/v1/leases/', (req, res, ctx) => {
    return res(
      ctx.status(201),
      ctx.json({
        id: 999,
        ...req.body
      })
    );
  }),

  // Error cases
  rest.post('/api/v1/leases/error', (req, res, ctx) => {
    return res(
      ctx.status(400),
      ctx.json({
        code: 'VALIDATION_ERROR',
        message: 'Invalid lease data',
        field_errors: {
          rent_amount: ['This field is required.']
        }
      })
    );
  })
];

export const server = setupServer(...handlers);
```

---

## 🚀 Performance Optimization

### **Code Splitting Strategies**

#### **Route-based Code Splitting**

```typescript
// App.tsx
import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import { LoadingSpinner } from '@/components/common';

// Lazy load route components
const Dashboard = lazy(() => import('@/pages/dashboard/Dashboard'));
const LeaseManagement = lazy(() => import('@/pages/leases/LeaseManagement'));
const MaintenanceSystem = lazy(() => import('@/pages/maintenance/MaintenanceSystem'));
const FinancialManagement = lazy(() => import('@/pages/financial/FinancialManagement'));

const App: React.FC = () => (
  <Suspense fallback={<LoadingSpinner />}>
    <Routes>
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/leases/*" element={<LeaseManagement />} />
      <Route path="/maintenance/*" element={<MaintenanceSystem />} />
      <Route path="/financial/*" element={<FinancialManagement />} />
    </Routes>
  </Suspense>
);
```

#### **Component-level Code Splitting**

```typescript
// Heavy components loaded on demand
const LazyChart = lazy(() => import('@/components/charts/AdvancedChart'));
const LazyReportGenerator = lazy(() => import('@/components/reports/ReportGenerator'));

const DashboardPage: React.FC = () => {
  const [showChart, setShowChart] = useState(false);
  
  return (
    <Box>
      <Button onClick={() => setShowChart(true)}>
        Show Advanced Analytics
      </Button>
      
      {showChart && (
        <Suspense fallback={<Skeleton height={400} />}>
          <LazyChart data={chartData} />
        </Suspense>
      )}
    </Box>
  );
};
```

### **React Performance Optimizations**

#### **Memoization Strategies**

```typescript
// ✅ Good: Memoize expensive calculations
const LeaseAnalytics: React.FC<{ leases: Lease[] }> = ({ leases }) => {
  const analytics = useMemo(() => {
    return {
      totalRevenue: leases.reduce((sum, lease) => sum + lease.rent_amount, 0),
      averageRent: leases.length > 0 
        ? leases.reduce((sum, lease) => sum + lease.rent_amount, 0) / leases.length 
        : 0,
      occupancyRate: leases.filter(lease => lease.status === 'ACTIVE').length / leases.length * 100,
      expiringThisMonth: leases.filter(lease => 
        new Date(lease.end_date).getMonth() === new Date().getMonth()
      ).length,
    };
  }, [leases]);

  return <AnalyticsDisplay {...analytics} />;
};

// ✅ Good: Memoize callback functions
const LeaseList: React.FC<{ leases: Lease[] }> = ({ leases }) => {
  const [selectedLeases, setSelectedLeases] = useState<number[]>([]);

  const handleLeaseSelect = useCallback((leaseId: number) => {
    setSelectedLeases(prev => 
      prev.includes(leaseId) 
        ? prev.filter(id => id !== leaseId)
        : [...prev, leaseId]
    );
  }, []);

  const handleBulkAction = useCallback((action: string) => {
    // Perform bulk action on selected leases
    console.log(`Performing ${action} on leases:`, selectedLeases);
  }, [selectedLeases]);

  return (
    <Box>
      {leases.map(lease => (
        <LeaseItem
          key={lease.id}
          lease={lease}
          selected={selectedLeases.includes(lease.id)}
          onSelect={handleLeaseSelect}
        />
      ))}
    </Box>
  );
};
```

#### **Virtual Scrolling for Large Lists**

```typescript
// components/common/VirtualizedList.tsx
import { FixedSizeList as List } from 'react-window';

interface VirtualizedListProps<T> {
  items: T[];
  itemHeight: number;
  renderItem: ({ index, style, data }: {
    index: number;
    style: React.CSSProperties;
    data: T[];
  }) => React.ReactNode;
  height?: number;
}

function VirtualizedList<T>({
  items,
  itemHeight,
  renderItem,
  height = 400
}: VirtualizedListProps<T>) {
  return (
    <List
      height={height}
      itemCount={items.length}
      itemSize={itemHeight}
      itemData={items}
    >
      {renderItem}
    </List>
  );
}

// Usage for large lease lists
const LargeLeaseList: React.FC = () => {
  const { data: leases } = useLeases();

  const renderLeaseItem = useCallback(({ index, style, data }: any) => (
    <div style={style}>
      <LeaseItem lease={data[index]} />
    </div>
  ), []);

  return (
    <VirtualizedList
      items={leases || []}
      itemHeight={80}
      renderItem={renderLeaseItem}
      height={600}
    />
  );
};
```

### **Bundle Optimization**

#### **Vite Configuration**

```typescript
// vite.config.ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
  plugins: [react()],
  
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          // Vendor chunks
          react: ['react', 'react-dom'],
          mui: ['@mui/material', '@mui/icons-material'],
          charts: ['recharts', 'chart.js', 'react-chartjs-2'],
          
          // Feature chunks
          leases: ['./src/pages/leases', './src/components/leases'],
          maintenance: ['./src/pages/maintenance', './src/components/maintenance'],
          financial: ['./src/pages/financial', './src/components/financial'],
          communications: ['./src/pages/communications', './src/components/communications'],
        },
      },
    },
    
    // Optimize assets
    assetsInlineLimit: 4096, // Inline assets smaller than 4kb
    
    // Enable source maps for debugging in production
    sourcemap: true,
    
    // Minification settings
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true, // Remove console logs in production
        drop_debugger: true,
      },
    },
  },
  
  // Development server optimization
  server: {
    hmr: {
      overlay: false, // Disable error overlay for better performance
    },
  },
  
  // Dependency optimization
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      '@mui/material',
      '@tanstack/react-query'
    ],
  },
});
```

---

## 🔒 Security Best Practices

### **Input Validation and Sanitization**

```typescript
// utils/validation.ts
import DOMPurify from 'dompurify';
import { z } from 'zod';

// Schema-based validation with Zod
export const LeaseCreateSchema = z.object({
  property_id: z.number().positive(),
  tenant_id: z.number().positive(),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  rent_amount: z.number().positive().max(50000),
  security_deposit: z.number().nonnegative().max(100000),
  description: z.string().max(1000).optional(),
}).refine(
  (data) => new Date(data.end_date) > new Date(data.start_date),
  {
    message: "End date must be after start date",
    path: ["end_date"],
  }
);

// Input sanitization
export const sanitizeInput = (input: string): string => {
  return DOMPurify.sanitize(input, {
    ALLOWED_TAGS: [], // No HTML tags allowed
    ALLOWED_ATTR: [],
  });
};

// Safe HTML rendering for rich text
export const sanitizeRichText = (html: string): string => {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'u', 'ol', 'ul', 'li'],
    ALLOWED_ATTR: ['class'],
  });
};
```

### **XSS Prevention**

```typescript
// components/common/SafeHTML.tsx
interface SafeHTMLProps {
  content: string;
  allowedTags?: string[];
}

const SafeHTML: React.FC<SafeHTMLProps> = ({ 
  content, 
  allowedTags = ['p', 'br', 'strong', 'em'] 
}) => {
  const sanitizedContent = useMemo(() => {
    return DOMPurify.sanitize(content, {
      ALLOWED_TAGS: allowedTags,
      ALLOWED_ATTR: [],
    });
  }, [content, allowedTags]);

  return (
    <div dangerouslySetInnerHTML={{ __html: sanitizedContent }} />
  );
};

// Usage in components
const AnnouncementDisplay: React.FC<{ announcement: Announcement }> = ({ announcement }) => (
  <Card>
    <Typography variant="h6">{announcement.title}</Typography>
    <SafeHTML 
      content={announcement.content} 
      allowedTags={['p', 'br', 'strong', 'em', 'ul', 'ol', 'li']}
    />
  </Card>
);
```

### **File Upload Security**

```typescript
// utils/fileValidation.ts
const ALLOWED_FILE_TYPES = {
  images: ['image/jpeg', 'image/png', 'image/webp'],
  documents: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  all: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
};

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

export const validateFile = (
  file: File,
  allowedTypes: keyof typeof ALLOWED_FILE_TYPES = 'all'
): FileValidationResult => {
  // Check file size
  if (file.size > MAX_FILE_SIZE) {
    return {
      valid: false,
      error: 'File size must be less than 10MB'
    };
  }

  // Check file type
  const allowedMimeTypes = ALLOWED_FILE_TYPES[allowedTypes];
  if (!allowedMimeTypes.includes(file.type)) {
    return {
      valid: false,
      error: `File type not allowed. Allowed types: ${allowedMimeTypes.join(', ')}`
    };
  }

  // Check file name for malicious patterns
  if (/[<>:"/\\|?*]/.test(file.name)) {
    return {
      valid: false,
      error: 'File name contains invalid characters'
    };
  }

  return { valid: true };
};

// Secure file upload component
const FileUpload: React.FC<{
  onFileSelect: (files: File[]) => void;
  allowedTypes?: keyof typeof ALLOWED_FILE_TYPES;
  maxFiles?: number;
}> = ({ onFileSelect, allowedTypes = 'all', maxFiles = 5 }) => {
  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    
    if (files.length > maxFiles) {
      toast.error(`Maximum ${maxFiles} files allowed`);
      return;
    }

    const validationResults = files.map(file => ({
      file,
      validation: validateFile(file, allowedTypes)
    }));

    const invalidFiles = validationResults.filter(result => !result.validation.valid);
    if (invalidFiles.length > 0) {
      toast.error(invalidFiles[0].validation.error);
      return;
    }

    const validFiles = validationResults.map(result => result.file);
    onFileSelect(validFiles);
  };

  return (
    <input
      type="file"
      multiple
      accept={ALLOWED_FILE_TYPES[allowedTypes].join(',')}
      onChange={handleFileChange}
    />
  );
};
```

---

## 📋 Development Workflow

### **Git Workflow**

#### **Branch Naming Convention**
```bash
# Feature branches
feature/LEASE-123-add-renewal-workflow
feature/MAINT-456-vendor-portal-integration

# Bug fix branches  
bugfix/FIN-789-payment-calculation-error
hotfix/critical-security-patch

# Release branches
release/sprint-3-lease-management
release/v1.2.0-financial-reports
```

#### **Commit Message Standards**
```bash
# Format: type(scope): description

feat(lease): add automated renewal workflow
fix(maintenance): resolve vendor assignment bug  
docs(api): update integration guide for websockets
test(financial): add payment processing tests
refactor(components): extract common form validation
perf(dashboard): implement virtual scrolling for large lists
```

### **Code Review Guidelines**

#### **Checklist for Code Reviews**

**Functionality**
- [ ] Code works as intended and meets requirements
- [ ] Edge cases are handled appropriately
- [ ] Error scenarios are properly managed
- [ ] Business logic is correct and complete

**Code Quality**
- [ ] Code is readable and well-structured
- [ ] Functions and variables have meaningful names
- [ ] Comments explain complex logic, not obvious code
- [ ] No code duplication (DRY principle)
- [ ] SOLID principles are followed

**Performance**
- [ ] No obvious performance bottlenecks
- [ ] Large lists use virtualization when appropriate
- [ ] Expensive operations are memoized
- [ ] API calls are optimized and cached

**Security**
- [ ] User input is properly validated and sanitized
- [ ] No sensitive data in logs or error messages
- [ ] Authentication and authorization checks are present
- [ ] File uploads are validated

**Testing**
- [ ] Unit tests cover critical functionality
- [ ] Integration tests verify API interactions
- [ ] Edge cases are tested
- [ ] Test coverage meets minimum requirements (>80%)

**TypeScript**
- [ ] No `any` types without justification
- [ ] Interfaces are properly defined
- [ ] Generic types are used appropriately
- [ ] Type safety is maintained throughout

### **Development Environment Setup**

#### **Required Tools**
```bash
# Node.js and package manager
node --version  # v18.0.0 or higher
npm --version   # v8.0.0 or higher

# Git
git --version

# VS Code extensions
code --install-extension ms-vscode.vscode-typescript-next
code --install-extension bradlc.vscode-tailwindcss
code --install-extension esbenp.prettier-vscode
code --install-extension ms-vscode.vscode-eslint
```

#### **Project Setup Commands**
```bash
# Clone repository
git clone <repository-url>
cd leasemax-frontend

# Install dependencies
npm install

# Copy environment variables
cp .env.example .env.local

# Start development server
npm run dev

# Run tests
npm run test

# Run linting
npm run lint

# Build for production
npm run build
```

---

## 📊 Monitoring and Analytics

### **Performance Monitoring**

#### **Web Vitals Tracking**

```typescript
// utils/performance.ts
import { getCLS, getFID, getFCP, getLCP, getTTFB } from 'web-vitals';

interface VitalMetric {
  name: string;
  value: number;
  rating: 'good' | 'needs-improvement' | 'poor';
  timestamp: number;
}

class PerformanceMonitor {
  private metrics: VitalMetric[] = [];

  init() {
    getCLS(this.handleMetric.bind(this, 'CLS'));
    getFID(this.handleMetric.bind(this, 'FID'));
    getFCP(this.handleMetric.bind(this, 'FCP'));
    getLCP(this.handleMetric.bind(this, 'LCP'));
    getTTFB(this.handleMetric.bind(this, 'TTFB'));
  }

  private handleMetric(name: string, metric: any) {
    const vitalMetric: VitalMetric = {
      name,
      value: metric.value,
      rating: metric.rating,
      timestamp: Date.now(),
    };

    this.metrics.push(vitalMetric);
    this.sendToAnalytics(vitalMetric);

    // Log poor performance
    if (metric.rating === 'poor') {
      console.warn(`Poor ${name} performance:`, metric.value);
    }
  }

  private sendToAnalytics(metric: VitalMetric) {
    if (import.meta.env.PROD) {
      // Send to analytics service
      // gtag('event', metric.name, {
      //   event_category: 'Web Vitals',
      //   value: Math.round(metric.value),
      //   non_interaction: true,
      // });
    }
  }

  getMetrics() {
    return this.metrics;
  }
}

export const performanceMonitor = new PerformanceMonitor();
```

#### **Error Boundary with Monitoring**

```typescript
// components/common/ErrorBoundary.tsx
interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
  errorInfo?: React.ErrorInfo;
}

class ErrorBoundary extends React.Component<
  React.PropsWithChildren<{}>,
  ErrorBoundaryState
> {
  constructor(props: React.PropsWithChildren<{}>) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      error,
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    this.setState({ errorInfo });

    // Log error to monitoring service
    console.error('React Error Boundary:', error, errorInfo);
    
    if (import.meta.env.PROD) {
      // Send to error tracking service
      // Sentry.captureException(error, {
      //   contexts: {
      //     react: {
      //       componentStack: errorInfo.componentStack,
      //     },
      //   },
      // });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <Box
          display="flex"
          flexDirection="column"
          alignItems="center"
          justifyContent="center"
          minHeight="200px"
          p={4}
        >
          <Typography variant="h5" color="error" gutterBottom>
            Something went wrong
          </Typography>
          <Typography variant="body1" color="textSecondary" align="center">
            We're sorry, but something unexpected happened. Please try refreshing the page.
          </Typography>
          <Button
            variant="contained"
            color="primary"
            onClick={() => window.location.reload()}
            sx={{ mt: 2 }}
          >
            Refresh Page
          </Button>
          
          {import.meta.env.DEV && (
            <Box mt={2} maxWidth={600}>
              <Typography variant="caption" color="error">
                {this.state.error?.toString()}
              </Typography>
              <pre style={{ fontSize: '12px', overflow: 'auto' }}>
                {this.state.errorInfo?.componentStack}
              </pre>
            </Box>
          )}
        </Box>
      );
    }

    return this.props.children;
  }
}
```

---

## 📋 Summary

This Developer Guide provides comprehensive technical documentation for LeaseMax Phase 5 Sprint 3:

### **Key Architecture Principles**
1. **Modular Design**: Feature-based organization with clear boundaries
2. **Type Safety**: 100% TypeScript coverage with strict configuration  
3. **Performance First**: Code splitting, memoization, and optimization strategies
4. **Testing Focus**: Comprehensive testing pyramid with >85% coverage
5. **Security Mindset**: Input validation, XSS prevention, and secure file handling

### **Development Standards**
- **Clean Code**: SOLID principles and DRY methodology
- **Component Patterns**: Composition over inheritance with reusable components
- **State Management**: Redux + React Query for optimal state handling
- **Error Handling**: Comprehensive error boundaries and monitoring
- **Performance**: Bundle optimization and runtime performance monitoring

### **Production Readiness**
- **Build Optimization**: Advanced Vite configuration with chunking strategies
- **Security**: Comprehensive validation and sanitization patterns
- **Monitoring**: Performance tracking and error monitoring integration
- **Quality Assurance**: Automated testing and code review processes

This guide serves as the technical foundation for maintaining and extending LeaseMax's frontend architecture while ensuring code quality, performance, and security standards.

---

*Generated for LeaseMax Phase 5 Sprint 3 - September 11, 2024*  
*Developer Guide v1.0.0*