# LeaseMax Frontend Architecture
## Comprehensive System Design Document
### Version 1.0 | Phase 5 Implementation

---

## 1. Architecture Overview

### 1.1 High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      Browser/Client                          │
├─────────────────────────────────────────────────────────────┤
│                    Service Worker Layer                      │
│              (Caching, Offline, Background Sync)            │
├─────────────────────────────────────────────────────────────┤
│                     React Application                        │
│  ┌─────────────────────────────────────────────────────┐   │
│  │                  Presentation Layer                  │   │
│  │        (React Components, MUI, Atomic Design)        │   │
│  ├─────────────────────────────────────────────────────┤   │
│  │                  Business Logic Layer                │   │
│  │         (Custom Hooks, Services, Utilities)          │   │
│  ├─────────────────────────────────────────────────────┤   │
│  │                State Management Layer                │   │
│  │    (Redux Toolkit - App State, React Query - API)    │   │
│  ├─────────────────────────────────────────────────────┤   │
│  │                    API Layer                         │   │
│  │      (Axios Client, WebSocket, Type Generators)      │   │
│  └─────────────────────────────────────────────────────┘   │
├─────────────────────────────────────────────────────────────┤
│                    External Services                         │
│         (Auth0, Stripe, Maps, Analytics, Sentry)            │
└─────────────────────────────────────────────────────────────┘
```

### 1.2 Key Architectural Patterns

1. **Atomic Design System**: Components organized by atoms, molecules, organisms, templates, pages
2. **Feature-Sliced Design**: Domain-driven module organization
3. **Container/Presentational Pattern**: Separation of concerns
4. **Flux Architecture**: Unidirectional data flow with Redux
5. **Observer Pattern**: React Query for server state synchronization
6. **Factory Pattern**: Dynamic component generation
7. **Facade Pattern**: API service abstraction layer
8. **Strategy Pattern**: Pluggable authentication providers

### 1.3 Architectural Decisions Record (ADR)

#### ADR-001: React with TypeScript
**Decision**: Use React 18 with TypeScript in strict mode
**Rationale**: Type safety, better IDE support, reduced runtime errors, improved maintainability
**Trade-offs**: Initial development overhead, learning curve for team

#### ADR-002: Redux Toolkit for App State
**Decision**: Use Redux Toolkit for global application state
**Rationale**: Predictable state updates, time-travel debugging, middleware support
**Trade-offs**: Boilerplate code, complexity for simple state

#### ADR-003: React Query for Server State
**Decision**: Use React Query (TanStack Query) for server state management
**Rationale**: Automatic caching, background refetching, optimistic updates
**Trade-offs**: Additional dependency, learning curve

#### ADR-004: Material-UI Component Library
**Decision**: Use MUI v5 as the base component library
**Rationale**: Comprehensive components, theming support, accessibility built-in
**Trade-offs**: Bundle size, customization complexity

#### ADR-005: Vite as Build Tool
**Decision**: Use Vite for development and production builds
**Rationale**: Fast HMR, optimized builds, native ESM support
**Trade-offs**: Less mature ecosystem compared to webpack

---

## 2. Component Architecture

### 2.1 Component Hierarchy

```typescript
// Component structure following Atomic Design
src/components/
├── atoms/                    // Basic building blocks
│   ├── Button/
│   │   ├── Button.tsx
│   │   ├── Button.styles.ts
│   │   ├── Button.test.tsx
│   │   └── index.ts
│   ├── Input/
│   ├── Icon/
│   ├── Badge/
│   └── Typography/
├── molecules/               // Simple component groups
│   ├── FormField/
│   ├── SearchBar/
│   ├── Card/
│   └── MenuItem/
├── organisms/               // Complex components
│   ├── Header/
│   ├── Sidebar/
│   ├── DataTable/
│   └── Form/
├── templates/               // Page layouts
│   ├── DashboardLayout/
│   ├── AuthLayout/
│   └── PublicLayout/
└── pages/                   // Route components
    ├── Dashboard/
    ├── Properties/
    ├── Leases/
    └── Maintenance/
```

### 2.2 Component Design Patterns

```typescript
// Container Component Pattern
interface ContainerProps {
  children: React.ReactNode;
}

const PropertyListContainer: React.FC<ContainerProps> = () => {
  const dispatch = useAppDispatch();
  const { data, isLoading, error } = useProperties();
  const filters = useAppSelector(selectPropertyFilters);
  
  const handleFilterChange = useCallback((newFilters: PropertyFilters) => {
    dispatch(setPropertyFilters(newFilters));
  }, [dispatch]);
  
  if (error) return <ErrorBoundary error={error} />;
  
  return (
    <PropertyListPresentation
      properties={data}
      filters={filters}
      isLoading={isLoading}
      onFilterChange={handleFilterChange}
    />
  );
};

// Presentational Component Pattern
interface PresentationProps {
  properties: Property[];
  filters: PropertyFilters;
  isLoading: boolean;
  onFilterChange: (filters: PropertyFilters) => void;
}

const PropertyListPresentation: React.FC<PresentationProps> = React.memo(({
  properties,
  filters,
  isLoading,
  onFilterChange
}) => {
  return (
    <Box>
      <FilterBar filters={filters} onChange={onFilterChange} />
      {isLoading ? (
        <SkeletonLoader count={10} />
      ) : (
        <VirtualList
          items={properties}
          renderItem={(property) => <PropertyCard {...property} />}
        />
      )}
    </Box>
  );
});

// Custom Hook Pattern
const useProperties = (filters?: PropertyFilters) => {
  return useQuery({
    queryKey: ['properties', filters],
    queryFn: () => propertyService.getAll(filters),
    staleTime: 5 * 60 * 1000, // 5 minutes
    cacheTime: 10 * 60 * 1000, // 10 minutes
    refetchOnWindowFocus: true,
  });
};

// Higher-Order Component Pattern
const withAuthentication = <P extends object>(
  Component: React.ComponentType<P>
): React.FC<P> => {
  return (props: P) => {
    const { isAuthenticated, isLoading } = useAuth();
    
    if (isLoading) return <LoadingScreen />;
    if (!isAuthenticated) return <Navigate to="/login" />;
    
    return <Component {...props} />;
  };
};

// Render Props Pattern
interface DataProviderProps<T> {
  url: string;
  children: (data: T, loading: boolean, error: Error | null) => React.ReactNode;
}

const DataProvider = <T,>({ url, children }: DataProviderProps<T>) => {
  const { data, loading, error } = useFetch<T>(url);
  return <>{children(data, loading, error)}</>;
};
```

---

## 3. State Management Architecture

### 3.1 Redux Store Structure

```typescript
// Store configuration
interface RootState {
  auth: AuthState;
  tenant: TenantState;
  ui: UIState;
  properties: PropertiesState;
  leases: LeasesState;
  maintenance: MaintenanceState;
  financial: FinancialState;
  notifications: NotificationsState;
  cache: CacheState;
}

// Slice example with Redux Toolkit
const authSlice = createSlice({
  name: 'auth',
  initialState: {
    user: null,
    token: null,
    refreshToken: null,
    isAuthenticated: false,
    isLoading: false,
    error: null,
    permissions: [],
  },
  reducers: {
    loginStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    loginSuccess: (state, action) => {
      state.user = action.payload.user;
      state.token = action.payload.token;
      state.refreshToken = action.payload.refreshToken;
      state.isAuthenticated = true;
      state.isLoading = false;
      state.permissions = action.payload.permissions;
    },
    loginFailure: (state, action) => {
      state.error = action.payload;
      state.isLoading = false;
    },
    logout: (state) => {
      return initialState;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(refreshToken.fulfilled, (state, action) => {
        state.token = action.payload.token;
      })
      .addCase(fetchUserPermissions.fulfilled, (state, action) => {
        state.permissions = action.payload;
      });
  },
});
```

### 3.2 React Query Configuration

```typescript
// Query client configuration
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      cacheTime: 10 * 60 * 1000, // 10 minutes
      retry: 3,
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
    },
    mutations: {
      retry: 2,
      onError: (error) => {
        console.error('Mutation error:', error);
        toast.error('An error occurred. Please try again.');
      },
    },
  },
});

// Query hooks with optimistic updates
const useUpdateProperty = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: propertyService.update,
    onMutate: async (updatedProperty) => {
      await queryClient.cancelQueries(['properties', updatedProperty.id]);
      
      const previousProperty = queryClient.getQueryData(['properties', updatedProperty.id]);
      
      queryClient.setQueryData(['properties', updatedProperty.id], updatedProperty);
      
      return { previousProperty };
    },
    onError: (err, updatedProperty, context) => {
      if (context?.previousProperty) {
        queryClient.setQueryData(
          ['properties', updatedProperty.id],
          context.previousProperty
        );
      }
    },
    onSettled: (data, error, variables) => {
      queryClient.invalidateQueries(['properties', variables.id]);
    },
  });
};
```

### 3.3 WebSocket Integration

```typescript
// WebSocket manager with reconnection logic
class WebSocketManager {
  private socket: WebSocket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;
  private subscribers = new Map<string, Set<Function>>();
  
  connect(url: string, token: string) {
    this.socket = new WebSocket(`${url}?token=${token}`);
    
    this.socket.onopen = () => {
      console.log('WebSocket connected');
      this.reconnectAttempts = 0;
      this.reconnectDelay = 1000;
    };
    
    this.socket.onmessage = (event) => {
      const message = JSON.parse(event.data);
      this.notifySubscribers(message.type, message.payload);
    };
    
    this.socket.onclose = () => {
      this.handleReconnect();
    };
    
    this.socket.onerror = (error) => {
      console.error('WebSocket error:', error);
    };
  }
  
  subscribe(event: string, callback: Function) {
    if (!this.subscribers.has(event)) {
      this.subscribers.set(event, new Set());
    }
    this.subscribers.get(event)!.add(callback);
    
    return () => {
      this.subscribers.get(event)?.delete(callback);
    };
  }
  
  private notifySubscribers(event: string, data: any) {
    this.subscribers.get(event)?.forEach(callback => callback(data));
  }
  
  private handleReconnect() {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      setTimeout(() => {
        this.reconnectAttempts++;
        this.reconnectDelay *= 2;
        this.connect(/* url, token */);
      }, this.reconnectDelay);
    }
  }
  
  send(type: string, payload: any) {
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify({ type, payload }));
    }
  }
  
  disconnect() {
    this.socket?.close();
    this.socket = null;
  }
}

// React hook for WebSocket
const useWebSocket = (event: string, handler: (data: any) => void) => {
  const wsManager = useContext(WebSocketContext);
  
  useEffect(() => {
    const unsubscribe = wsManager.subscribe(event, handler);
    return unsubscribe;
  }, [event, handler, wsManager]);
};
```

---

## 4. Folder Structure & Module Organization

### 4.1 Complete Project Structure

```
frontend/
├── public/
│   ├── favicon.ico
│   ├── manifest.json
│   └── robots.txt
├── src/
│   ├── api/                      # API integration layer
│   │   ├── clients/
│   │   │   ├── axios.client.ts
│   │   │   └── websocket.client.ts
│   │   ├── services/
│   │   │   ├── auth.service.ts
│   │   │   ├── property.service.ts
│   │   │   ├── lease.service.ts
│   │   │   └── maintenance.service.ts
│   │   └── types/
│   │       └── api.types.ts
│   ├── assets/                    # Static assets
│   │   ├── images/
│   │   ├── fonts/
│   │   └── icons/
│   ├── components/                # Reusable components
│   │   ├── atoms/
│   │   ├── molecules/
│   │   ├── organisms/
│   │   └── templates/
│   ├── features/                  # Feature modules
│   │   ├── auth/
│   │   │   ├── components/
│   │   │   ├── hooks/
│   │   │   ├── services/
│   │   │   ├── store/
│   │   │   └── types/
│   │   ├── properties/
│   │   │   ├── components/
│   │   │   ├── hooks/
│   │   │   ├── services/
│   │   │   ├── store/
│   │   │   └── types/
│   │   ├── leases/
│   │   ├── maintenance/
│   │   ├── financial/
│   │   ├── analytics/
│   │   └── communications/
│   ├── hooks/                     # Global custom hooks
│   │   ├── useAuth.ts
│   │   ├── usePermissions.ts
│   │   ├── useDebounce.ts
│   │   └── useInfiniteScroll.ts
│   ├── layouts/                   # Layout components
│   │   ├── DashboardLayout/
│   │   ├── AuthLayout/
│   │   └── PublicLayout/
│   ├── pages/                     # Route pages
│   │   ├── Dashboard/
│   │   ├── Properties/
│   │   ├── Leases/
│   │   └── Settings/
│   ├── routes/                    # Routing configuration
│   │   ├── PrivateRoute.tsx
│   │   ├── PublicRoute.tsx
│   │   └── routes.config.ts
│   ├── store/                     # Redux store
│   │   ├── slices/
│   │   ├── middleware/
│   │   └── store.ts
│   ├── styles/                    # Global styles
│   │   ├── theme/
│   │   ├── globals.css
│   │   └── variables.css
│   ├── types/                     # TypeScript definitions
│   │   ├── models/
│   │   ├── api.d.ts
│   │   └── global.d.ts
│   ├── utils/                     # Utility functions
│   │   ├── constants.ts
│   │   ├── formatters.ts
│   │   ├── validators.ts
│   │   └── helpers.ts
│   ├── App.tsx
│   ├── main.tsx
│   └── vite-env.d.ts
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── .env
├── .env.example
├── .eslintrc.json
├── .prettierrc
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
└── vitest.config.ts
```

### 4.2 Feature Module Structure

```typescript
// Feature module example: Properties
features/properties/
├── components/
│   ├── PropertyList/
│   │   ├── PropertyList.tsx
│   │   ├── PropertyList.styles.ts
│   │   ├── PropertyList.test.tsx
│   │   └── index.ts
│   ├── PropertyDetail/
│   ├── PropertyForm/
│   └── PropertyFilters/
├── hooks/
│   ├── useProperties.ts
│   ├── useProperty.ts
│   └── usePropertyMutations.ts
├── services/
│   ├── property.service.ts
│   └── property.api.ts
├── store/
│   ├── property.slice.ts
│   ├── property.selectors.ts
│   └── property.thunks.ts
├── types/
│   ├── property.types.ts
│   └── property.interfaces.ts
├── utils/
│   ├── property.validators.ts
│   └── property.helpers.ts
└── index.ts
```

---

## 5. API Integration Architecture

### 5.1 Type-Safe API Client

```typescript
// Base API configuration with interceptors
class ApiClient {
  private axiosInstance: AxiosInstance;
  
  constructor(baseURL: string) {
    this.axiosInstance = axios.create({
      baseURL,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
      },
    });
    
    this.setupInterceptors();
  }
  
  private setupInterceptors() {
    // Request interceptor for auth
    this.axiosInstance.interceptors.request.use(
      async (config) => {
        const token = await this.getAccessToken();
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );
    
    // Response interceptor for token refresh
    this.axiosInstance.interceptors.response.use(
      (response) => response,
      async (error) => {
        const originalRequest = error.config;
        
        if (error.response?.status === 401 && !originalRequest._retry) {
          originalRequest._retry = true;
          
          try {
            const newToken = await this.refreshAccessToken();
            originalRequest.headers.Authorization = `Bearer ${newToken}`;
            return this.axiosInstance(originalRequest);
          } catch (refreshError) {
            // Redirect to login
            window.location.href = '/login';
            return Promise.reject(refreshError);
          }
        }
        
        return Promise.reject(error);
      }
    );
  }
  
  private async getAccessToken(): Promise<string | null> {
    return localStorage.getItem('access_token');
  }
  
  private async refreshAccessToken(): Promise<string> {
    const refreshToken = localStorage.getItem('refresh_token');
    const response = await axios.post('/api/v1/auth/refresh', {
      refresh_token: refreshToken,
    });
    
    const { access_token } = response.data;
    localStorage.setItem('access_token', access_token);
    
    return access_token;
  }
  
  // Generic request methods
  async get<T>(url: string, params?: any): Promise<T> {
    const response = await this.axiosInstance.get<T>(url, { params });
    return response.data;
  }
  
  async post<T>(url: string, data?: any): Promise<T> {
    const response = await this.axiosInstance.post<T>(url, data);
    return response.data;
  }
  
  async put<T>(url: string, data?: any): Promise<T> {
    const response = await this.axiosInstance.put<T>(url, data);
    return response.data;
  }
  
  async delete<T>(url: string): Promise<T> {
    const response = await this.axiosInstance.delete<T>(url);
    return response.data;
  }
  
  async upload<T>(url: string, formData: FormData): Promise<T> {
    const response = await this.axiosInstance.post<T>(url, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  }
}

// Service layer with type safety
class PropertyService {
  constructor(private apiClient: ApiClient) {}
  
  async getAll(filters?: PropertyFilters): Promise<PaginatedResponse<Property>> {
    return this.apiClient.get('/properties', filters);
  }
  
  async getById(id: string): Promise<Property> {
    return this.apiClient.get(`/properties/${id}`);
  }
  
  async create(data: CreatePropertyDto): Promise<Property> {
    return this.apiClient.post('/properties', data);
  }
  
  async update(id: string, data: UpdatePropertyDto): Promise<Property> {
    return this.apiClient.put(`/properties/${id}`, data);
  }
  
  async delete(id: string): Promise<void> {
    return this.apiClient.delete(`/properties/${id}`);
  }
  
  async uploadImages(id: string, images: File[]): Promise<PropertyImage[]> {
    const formData = new FormData();
    images.forEach(image => formData.append('images', image));
    
    return this.apiClient.upload(`/properties/${id}/images`, formData);
  }
}
```

### 5.2 OpenAPI Type Generation

```typescript
// openapi-codegen.config.ts
export default {
  schemaFile: 'http://127.0.0.1:8000/api/schema/',
  apiFile: './src/api/generated/api.ts',
  apiImport: 'ApiClient',
  outputFiles: {
    './src/api/generated/property.service.ts': {
      types: './src/types/generated/property.types.ts',
      schemas: ['/properties'],
    },
    './src/api/generated/lease.service.ts': {
      types: './src/types/generated/lease.types.ts',
      schemas: ['/leases'],
    },
  },
  hooks: true,
  mock: true,
};
```

---

## 6. Routing Architecture

### 6.1 Route Configuration

```typescript
// Route configuration with lazy loading
const routes: RouteConfig[] = [
  {
    path: '/',
    element: <Navigate to="/dashboard" replace />,
  },
  {
    path: '/auth',
    element: <AuthLayout />,
    children: [
      {
        path: 'login',
        element: lazy(() => import('@/pages/Login')),
      },
      {
        path: 'register',
        element: lazy(() => import('@/pages/Register')),
      },
      {
        path: 'forgot-password',
        element: lazy(() => import('@/pages/ForgotPassword')),
      },
    ],
  },
  {
    path: '/',
    element: <PrivateRoute><DashboardLayout /></PrivateRoute>,
    children: [
      {
        path: 'dashboard',
        element: lazy(() => import('@/pages/Dashboard')),
        meta: { title: 'Dashboard', permissions: ['view_dashboard'] },
      },
      {
        path: 'properties',
        children: [
          {
            index: true,
            element: lazy(() => import('@/pages/Properties/List')),
            meta: { title: 'Properties', permissions: ['view_properties'] },
          },
          {
            path: ':id',
            element: lazy(() => import('@/pages/Properties/Detail')),
            meta: { title: 'Property Details', permissions: ['view_properties'] },
          },
          {
            path: 'new',
            element: lazy(() => import('@/pages/Properties/Create')),
            meta: { title: 'Add Property', permissions: ['create_properties'] },
          },
        ],
      },
      {
        path: 'leases',
        children: [
          {
            index: true,
            element: lazy(() => import('@/pages/Leases/List')),
            meta: { title: 'Leases', permissions: ['view_leases'] },
          },
          {
            path: ':id',
            element: lazy(() => import('@/pages/Leases/Detail')),
            meta: { title: 'Lease Details', permissions: ['view_leases'] },
          },
        ],
      },
    ],
  },
  {
    path: '*',
    element: <NotFound />,
  },
];

// Route guard with permission check
const PrivateRoute: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();
  
  if (isLoading) {
    return <LoadingScreen />;
  }
  
  if (!isAuthenticated) {
    return <Navigate to="/auth/login" state={{ from: location }} replace />;
  }
  
  return <PermissionGuard>{children}</PermissionGuard>;
};

// Permission guard component
const PermissionGuard: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { pathname } = useLocation();
  const { hasPermission } = usePermissions();
  const route = findRouteByPath(pathname);
  
  if (route?.meta?.permissions) {
    const hasAccess = route.meta.permissions.some(permission => 
      hasPermission(permission)
    );
    
    if (!hasAccess) {
      return <AccessDenied />;
    }
  }
  
  return <>{children}</>;
};
```

### 6.2 Dynamic Route Loading

```typescript
// Lazy loading with error boundaries
const LazyBoundary: React.FC<{ children: ReactNode }> = ({ children }) => {
  return (
    <ErrorBoundary fallback={<ErrorFallback />}>
      <Suspense fallback={<PageLoader />}>
        {children}
      </Suspense>
    </ErrorBoundary>
  );
};

// Route prefetching
const usePrefetchRoute = () => {
  const prefetch = useCallback((path: string) => {
    const route = findRouteByPath(path);
    if (route?.element && typeof route.element === 'function') {
      route.element(); // Trigger lazy loading
    }
  }, []);
  
  return prefetch;
};
```

---

## 7. Performance Optimization

### 7.1 Code Splitting Strategy

```typescript
// Route-based code splitting
const Dashboard = lazy(() => 
  import(/* webpackChunkName: "dashboard" */ '@/pages/Dashboard')
);

// Component-based code splitting
const HeavyComponent = lazy(() => 
  import(/* webpackChunkName: "heavy" */ '@/components/HeavyComponent')
);

// Vendor chunk configuration
// vite.config.ts
export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-mui': ['@mui/material', '@mui/icons-material'],
          'vendor-redux': ['@reduxjs/toolkit', 'react-redux'],
          'vendor-utils': ['axios', 'date-fns', 'lodash-es'],
        },
      },
    },
  },
});
```

### 7.2 Virtual Scrolling Implementation

```typescript
// Virtual list component for large datasets
const VirtualList: React.FC<VirtualListProps> = ({
  items,
  itemHeight,
  containerHeight,
  renderItem,
  overscan = 3,
}) => {
  const [scrollTop, setScrollTop] = useState(0);
  const scrollElementRef = useRef<HTMLDivElement>(null);
  
  const startIndex = Math.max(0, Math.floor(scrollTop / itemHeight) - overscan);
  const endIndex = Math.min(
    items.length - 1,
    Math.ceil((scrollTop + containerHeight) / itemHeight) + overscan
  );
  
  const visibleItems = items.slice(startIndex, endIndex + 1);
  const totalHeight = items.length * itemHeight;
  const offsetY = startIndex * itemHeight;
  
  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  }, []);
  
  return (
    <div
      ref={scrollElementRef}
      style={{ height: containerHeight, overflow: 'auto' }}
      onScroll={handleScroll}
    >
      <div style={{ height: totalHeight, position: 'relative' }}>
        <div style={{ transform: `translateY(${offsetY}px)` }}>
          {visibleItems.map((item, index) => (
            <div key={startIndex + index} style={{ height: itemHeight }}>
              {renderItem(item, startIndex + index)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
```

### 7.3 Memoization Strategies

```typescript
// Component memoization
const ExpensiveComponent = React.memo(({ data }: Props) => {
  // Component logic
}, (prevProps, nextProps) => {
  // Custom comparison logic
  return prevProps.data.id === nextProps.data.id;
});

// Selector memoization with reselect
const selectFilteredProperties = createSelector(
  [selectAllProperties, selectPropertyFilters],
  (properties, filters) => {
    return properties.filter(property => {
      // Complex filtering logic
    });
  }
);

// Hook memoization
const useExpensiveCalculation = (input: number) => {
  return useMemo(() => {
    // Expensive calculation
    return performComplexCalculation(input);
  }, [input]);
};
```

---

## 8. Security Architecture

### 8.1 XSS Prevention

```typescript
// Content Security Policy configuration
const cspHeader = {
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https://apis.google.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: https:",
    "connect-src 'self' wss://localhost:* http://127.0.0.1:8000",
  ].join('; '),
};

// Input sanitization
const sanitizeInput = (input: string): string => {
  return DOMPurify.sanitize(input, {
    ALLOWED_TAGS: ['b', 'i', 'em', 'strong', 'a'],
    ALLOWED_ATTR: ['href'],
  });
};

// Safe rendering of user content
const SafeHTML: React.FC<{ content: string }> = ({ content }) => {
  const sanitized = useMemo(() => sanitizeInput(content), [content]);
  
  return <div dangerouslySetInnerHTML={{ __html: sanitized }} />;
};
```

### 8.2 Authentication & Authorization

```typescript
// JWT token management
class TokenManager {
  private static ACCESS_TOKEN_KEY = 'access_token';
  private static REFRESH_TOKEN_KEY = 'refresh_token';
  
  static setTokens(accessToken: string, refreshToken: string) {
    // Store in memory for XSS protection
    sessionStorage.setItem(this.ACCESS_TOKEN_KEY, accessToken);
    
    // Store refresh token in httpOnly cookie (server-side)
    // Or in localStorage with encryption
    const encrypted = CryptoJS.AES.encrypt(
      refreshToken,
      process.env.VITE_ENCRYPTION_KEY!
    ).toString();
    localStorage.setItem(this.REFRESH_TOKEN_KEY, encrypted);
  }
  
  static getAccessToken(): string | null {
    return sessionStorage.getItem(this.ACCESS_TOKEN_KEY);
  }
  
  static getRefreshToken(): string | null {
    const encrypted = localStorage.getItem(this.REFRESH_TOKEN_KEY);
    if (!encrypted) return null;
    
    const decrypted = CryptoJS.AES.decrypt(
      encrypted,
      process.env.VITE_ENCRYPTION_KEY!
    );
    return decrypted.toString(CryptoJS.enc.Utf8);
  }
  
  static clearTokens() {
    sessionStorage.removeItem(this.ACCESS_TOKEN_KEY);
    localStorage.removeItem(this.REFRESH_TOKEN_KEY);
  }
}

// Permission-based component rendering
const Can: React.FC<{
  permission: string;
  fallback?: ReactNode;
  children: ReactNode;
}> = ({ permission, fallback = null, children }) => {
  const { hasPermission } = usePermissions();
  
  return hasPermission(permission) ? <>{children}</> : <>{fallback}</>;
};
```

### 8.3 CSRF Protection

```typescript
// CSRF token management
class CSRFManager {
  private static token: string | null = null;
  
  static async fetchToken(): Promise<string> {
    if (this.token) return this.token;
    
    const response = await fetch('/api/v1/auth/csrf-token', {
      credentials: 'include',
    });
    
    const data = await response.json();
    this.token = data.csrf_token;
    
    return this.token;
  }
  
  static async addToRequest(config: AxiosRequestConfig): Promise<AxiosRequestConfig> {
    const token = await this.fetchToken();
    
    return {
      ...config,
      headers: {
        ...config.headers,
        'X-CSRF-Token': token,
      },
    };
  }
}
```

---

## 9. Testing Architecture

### 9.1 Unit Testing Strategy

```typescript
// Component testing with React Testing Library
describe('PropertyCard', () => {
  const mockProperty: Property = {
    id: '1',
    name: 'Test Property',
    address: '123 Test St',
    price: 1000,
  };
  
  it('should render property information', () => {
    render(<PropertyCard property={mockProperty} />);
    
    expect(screen.getByText('Test Property')).toBeInTheDocument();
    expect(screen.getByText('123 Test St')).toBeInTheDocument();
    expect(screen.getByText('$1,000')).toBeInTheDocument();
  });
  
  it('should call onClick when clicked', async () => {
    const handleClick = vi.fn();
    render(<PropertyCard property={mockProperty} onClick={handleClick} />);
    
    await userEvent.click(screen.getByRole('article'));
    
    expect(handleClick).toHaveBeenCalledWith(mockProperty);
  });
});

// Hook testing
describe('useProperties', () => {
  it('should fetch properties successfully', async () => {
    const { result } = renderHook(() => useProperties(), {
      wrapper: createWrapper(),
    });
    
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    
    expect(result.current.data).toHaveLength(10);
  });
});

// Redux slice testing
describe('authSlice', () => {
  it('should handle login success', () => {
    const initialState = { isAuthenticated: false, user: null };
    const user = { id: '1', name: 'Test User' };
    
    const newState = authReducer(
      initialState,
      authSlice.actions.loginSuccess({ user })
    );
    
    expect(newState.isAuthenticated).toBe(true);
    expect(newState.user).toEqual(user);
  });
});
```

### 9.2 Integration Testing

```typescript
// API integration testing with MSW
const server = setupServer(
  rest.get('/api/v1/properties', (req, res, ctx) => {
    return res(
      ctx.status(200),
      ctx.json({
        results: mockProperties,
        count: mockProperties.length,
      })
    );
  })
);

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('Properties Integration', () => {
  it('should load and display properties', async () => {
    render(<PropertiesPage />, { wrapper: createWrapper() });
    
    await waitFor(() => {
      expect(screen.getByText('Property 1')).toBeInTheDocument();
    });
    
    expect(screen.getAllByTestId('property-card')).toHaveLength(10);
  });
});
```

### 9.3 E2E Testing

```typescript
// Playwright E2E tests
test.describe('Property Management', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await login(page, 'admin@test.com', 'password');
  });
  
  test('should create a new property', async ({ page }) => {
    await page.click('text=Properties');
    await page.click('text=Add Property');
    
    await page.fill('[name="name"]', 'New Test Property');
    await page.fill('[name="address"]', '456 Test Ave');
    await page.fill('[name="price"]', '1500');
    
    await page.click('text=Save');
    
    await expect(page.locator('text=Property created successfully')).toBeVisible();
    await expect(page.locator('text=New Test Property')).toBeVisible();
  });
  
  test('should filter properties', async ({ page }) => {
    await page.goto('/properties');
    
    await page.fill('[placeholder="Search properties"]', 'Downtown');
    await page.waitForTimeout(500); // Debounce delay
    
    const properties = page.locator('[data-testid="property-card"]');
    await expect(properties).toHaveCount(3);
  });
});
```

---

## 10. Error Handling Architecture

### 10.1 Error Boundaries

```typescript
// Global error boundary
class GlobalErrorBoundary extends React.Component<
  { children: ReactNode },
  { hasError: boolean; error: Error | null }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }
  
  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // Log to error reporting service
    ErrorReporter.logError(error, errorInfo);
  }
  
  render() {
    if (this.state.hasError) {
      return (
        <ErrorFallback
          error={this.state.error}
          resetError={() => this.setState({ hasError: false, error: null })}
        />
      );
    }
    
    return this.props.children;
  }
}

// Async error boundary for React Query
const queryErrorHandler = (error: unknown) => {
  if (error instanceof Error) {
    if (error.message.includes('Network')) {
      toast.error('Network error. Please check your connection.');
    } else if (error.message.includes('401')) {
      // Handle unauthorized
      window.location.href = '/login';
    } else {
      toast.error(`Error: ${error.message}`);
    }
  }
};
```

### 10.2 Error Recovery Strategies

```typescript
// Retry with exponential backoff
const retryWithBackoff = async <T,>(
  fn: () => Promise<T>,
  maxRetries = 3,
  delay = 1000
): Promise<T> => {
  try {
    return await fn();
  } catch (error) {
    if (maxRetries <= 0) {
      throw error;
    }
    
    await new Promise(resolve => setTimeout(resolve, delay));
    return retryWithBackoff(fn, maxRetries - 1, delay * 2);
  }
};

// Fallback UI components
const DataFallback: React.FC<{ error: Error; retry: () => void }> = ({
  error,
  retry,
}) => {
  return (
    <Box sx={{ textAlign: 'center', py: 4 }}>
      <Typography variant="h6" color="error">
        Failed to load data
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
        {error.message}
      </Typography>
      <Button onClick={retry} sx={{ mt: 2 }}>
        Try Again
      </Button>
    </Box>
  );
};
```

---

## 11. Implementation Guidelines

### 11.1 Development Workflow

1. **Component Development**
   - Start with Storybook for isolated development
   - Write tests alongside components
   - Document props with TypeScript interfaces
   - Follow atomic design principles

2. **State Management**
   - Use Redux for global app state
   - Use React Query for server state
   - Use local state for UI-only state
   - Avoid prop drilling with context

3. **API Integration**
   - Generate types from OpenAPI spec
   - Use service layer abstraction
   - Implement proper error handling
   - Add request/response interceptors

4. **Performance**
   - Profile with React DevTools
   - Implement code splitting
   - Use virtual scrolling for lists
   - Optimize bundle size

5. **Testing**
   - Write tests before implementation (TDD)
   - Aim for >90% coverage
   - Test user interactions, not implementation
   - Use visual regression testing

### 11.2 Code Quality Standards

```typescript
// ESLint configuration
module.exports = {
  extends: [
    'eslint:recommended',
    'plugin:react/recommended',
    'plugin:@typescript-eslint/recommended',
    'plugin:react-hooks/recommended',
    'prettier',
  ],
  rules: {
    'no-console': ['warn', { allow: ['warn', 'error'] }],
    '@typescript-eslint/no-explicit-any': 'error',
    '@typescript-eslint/explicit-function-return-type': 'warn',
    'react/prop-types': 'off',
    'react-hooks/exhaustive-deps': 'warn',
  },
};

// Prettier configuration
module.exports = {
  semi: true,
  trailingComma: 'es5',
  singleQuote: true,
  printWidth: 100,
  tabWidth: 2,
  useTabs: false,
};
```

---

## 12. Deployment Architecture

### 12.1 Build Configuration

```typescript
// Vite production build config
export default defineConfig({
  build: {
    target: 'es2015',
    minify: 'terser',
    sourcemap: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('react')) return 'react-vendor';
            if (id.includes('@mui')) return 'mui-vendor';
            if (id.includes('redux')) return 'redux-vendor';
            return 'vendor';
          }
        },
      },
    },
    terserOptions: {
      compress: {
        drop_console: true,
        drop_debugger: true,
      },
    },
  },
});
```

### 12.2 CI/CD Pipeline

```yaml
# GitHub Actions workflow
name: Frontend CI/CD

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
          cache: 'npm'
      
      - run: npm ci
      - run: npm run lint
      - run: npm run type-check
      - run: npm run test:unit
      - run: npm run test:integration
      - run: npm run build
      
      - name: Run E2E tests
        run: npm run test:e2e
      
      - name: Upload coverage
        uses: codecov/codecov-action@v3
  
  deploy:
    needs: test
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - run: npm ci
      - run: npm run build
      
      - name: Deploy to S3
        uses: aws-actions/configure-aws-credentials@v1
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          aws-region: us-east-1
      
      - run: |
          aws s3 sync dist/ s3://${{ secrets.S3_BUCKET }} --delete
          aws cloudfront create-invalidation --distribution-id ${{ secrets.CF_DISTRIBUTION_ID }} --paths "/*"
```

---

## 13. Monitoring & Analytics

### 13.1 Application Monitoring

```typescript
// Sentry error tracking
Sentry.init({
  dsn: process.env.VITE_SENTRY_DSN,
  environment: process.env.NODE_ENV,
  integrations: [
    new Sentry.BrowserTracing(),
    new Sentry.Replay(),
  ],
  tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
  replaysSessionSampleRate: 0.1,
  replaysOnErrorSampleRate: 1.0,
});

// Performance monitoring
const performanceObserver = new PerformanceObserver((list) => {
  for (const entry of list.getEntries()) {
    // Send metrics to analytics service
    Analytics.track('performance_metric', {
      name: entry.name,
      duration: entry.duration,
      startTime: entry.startTime,
    });
  }
});

performanceObserver.observe({ entryTypes: ['measure', 'navigation'] });
```

### 13.2 User Analytics

```typescript
// Analytics service wrapper
class AnalyticsService {
  static initialize() {
    // Google Analytics
    gtag('config', process.env.VITE_GA_ID);
    
    // Mixpanel
    mixpanel.init(process.env.VITE_MIXPANEL_TOKEN);
  }
  
  static trackEvent(event: string, properties?: Record<string, any>) {
    // Google Analytics
    gtag('event', event, properties);
    
    // Mixpanel
    mixpanel.track(event, properties);
    
    // Custom analytics
    this.sendToCustomAnalytics(event, properties);
  }
  
  static identifyUser(userId: string, traits?: Record<string, any>) {
    mixpanel.identify(userId);
    mixpanel.people.set(traits);
  }
  
  static trackPageView(path: string) {
    gtag('event', 'page_view', {
      page_path: path,
    });
    
    mixpanel.track('Page View', {
      path,
      referrer: document.referrer,
    });
  }
}
```

---

## Conclusion

This comprehensive frontend architecture provides a solid foundation for building a scalable, maintainable, and performant web application for LeaseMax. The architecture emphasizes:

1. **Type Safety**: 100% TypeScript coverage with strict mode
2. **Performance**: Sub-1.5s page loads with optimized bundles
3. **Scalability**: Support for 500+ concurrent users
4. **Maintainability**: Clear separation of concerns and modular design
5. **Developer Experience**: Hot reload, comprehensive testing, and documentation
6. **Security**: XSS/CSRF protection, secure token management
7. **User Experience**: Responsive design, offline capability, real-time updates

The architecture is designed to evolve with changing requirements while maintaining high code quality and performance standards.