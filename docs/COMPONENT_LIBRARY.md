# LeaseMax Component Library Documentation

## Overview

The LeaseMax Component Library is a comprehensive collection of reusable React components built with TypeScript, Material-UI, and designed for property management workflows. This documentation provides detailed information about each component, their props, usage examples, and best practices.

## Table of Contents

1. [Architecture](#architecture)
2. [Design System](#design-system)
3. [Common Components](#common-components)
4. [Authentication Components](#authentication-components)
5. [Layout Components](#layout-components)
6. [Property Management](#property-management)
7. [Financial Components](#financial-components)
8. [Analytics Components](#analytics-components)
9. [Communication Components](#communication-components)
10. [Form Components](#form-components)
11. [Data Display Components](#data-display-components)
12. [Usage Patterns](#usage-patterns)
13. [Accessibility Guidelines](#accessibility-guidelines)
14. [Performance Considerations](#performance-considerations)

---

## Architecture

### Component Organization

Components are organized by feature domain and follow atomic design principles:

```
src/components/
├── common/              # Reusable UI components
├── design-system/       # Design system primitives
├── auth/               # Authentication components
├── layout/             # Layout and navigation
├── properties/         # Property management
├── leases/             # Lease administration
├── financial/          # Financial operations
├── analytics/          # Reporting and dashboards
├── communications/     # Messaging and notifications
├── admin/              # Administrative components
└── settings/           # Application settings
```

### Component Standards

All components follow these standards:

1. **TypeScript**: Full type safety with interface definitions
2. **Material-UI**: Consistent design system integration
3. **Accessibility**: WCAG 2.1 AA compliance
4. **Documentation**: JSDoc comments and prop documentation
5. **Testing**: Unit tests with React Testing Library
6. **Performance**: Memoization where appropriate

---

## Design System

### Theme Configuration

The design system is built on Material-UI with custom theme extensions:

```typescript
// src/theme/index.ts
import { createTheme, ThemeOptions } from '@mui/material/styles';

const baseTheme: ThemeOptions = {
  palette: {
    primary: {
      main: '#1976d2',
      light: '#42a5f5',
      dark: '#1565c0',
    },
    secondary: {
      main: '#dc004e',
      light: '#ff5983',
      dark: '#9a0036',
    },
    background: {
      default: '#f5f5f5',
      paper: '#ffffff',
    },
  },
  typography: {
    fontFamily: '"Roboto", "Helvetica", "Arial", sans-serif',
    h1: {
      fontSize: '2.5rem',
      fontWeight: 300,
      lineHeight: 1.2,
    },
    h2: {
      fontSize: '2rem',
      fontWeight: 400,
      lineHeight: 1.3,
    },
    body1: {
      fontSize: '1rem',
      lineHeight: 1.5,
    },
  },
  spacing: 8,
  shape: {
    borderRadius: 8,
  },
};

export const lightTheme = createTheme(baseTheme);

export const darkTheme = createTheme({
  ...baseTheme,
  palette: {
    ...baseTheme.palette,
    mode: 'dark',
    background: {
      default: '#121212',
      paper: '#1e1e1e',
    },
  },
});
```

### Design Tokens

Key design tokens used throughout the component library:

```typescript
// src/theme/tokens.ts
export const designTokens = {
  colors: {
    primary: '#1976d2',
    secondary: '#dc004e',
    success: '#4caf50',
    warning: '#ff9800',
    error: '#f44336',
    info: '#2196f3',
  },
  spacing: {
    xs: '4px',
    sm: '8px',
    md: '16px',
    lg: '24px',
    xl: '32px',
    xxl: '48px',
  },
  typography: {
    fontSizes: {
      xs: '0.75rem',
      sm: '0.875rem',
      md: '1rem',
      lg: '1.25rem',
      xl: '1.5rem',
      xxl: '2rem',
    },
    fontWeights: {
      light: 300,
      regular: 400,
      medium: 500,
      bold: 700,
    },
  },
  shadows: {
    sm: '0 1px 3px rgba(0,0,0,0.12)',
    md: '0 4px 6px rgba(0,0,0,0.16)',
    lg: '0 10px 25px rgba(0,0,0,0.19)',
  },
};
```

---

## Common Components

### LoadingSpinner

A flexible loading spinner component with various sizes and styles.

```typescript
// src/components/common/LoadingSpinner.tsx
interface LoadingSpinnerProps {
  size?: 'small' | 'medium' | 'large';
  color?: 'primary' | 'secondary' | 'inherit';
  className?: string;
  message?: string;
  overlay?: boolean;
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({
  size = 'medium',
  color = 'primary',
  className,
  message,
  overlay = false,
}) => {
  const sizeMap = {
    small: 20,
    medium: 40,
    large: 60,
  };

  const spinner = (
    <Box
      display="flex"
      flexDirection="column"
      alignItems="center"
      justifyContent="center"
      gap={2}
      className={className}
    >
      <CircularProgress
        size={sizeMap[size]}
        color={color}
      />
      {message && (
        <Typography variant="body2" color="textSecondary">
          {message}
        </Typography>
      )}
    </Box>
  );

  if (overlay) {
    return (
      <Box
        position="fixed"
        top={0}
        left={0}
        right={0}
        bottom={0}
        display="flex"
        alignItems="center"
        justifyContent="center"
        bgcolor="rgba(255, 255, 255, 0.8)"
        zIndex={9999}
      >
        {spinner}
      </Box>
    );
  }

  return spinner;
};

// Usage Examples
<LoadingSpinner />
<LoadingSpinner size="large" message="Loading properties..." />
<LoadingSpinner overlay message="Processing..." />
```

### ErrorBoundary

Catches JavaScript errors and displays a fallback UI.

```typescript
// src/components/common/ErrorBoundary.tsx
interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: React.ComponentType<{ error: Error; resetError: () => void }>;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.props.onError?.(error, errorInfo);
  }

  resetError = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      const FallbackComponent = this.props.fallback || DefaultErrorFallback;
      return (
        <FallbackComponent
          error={this.state.error!}
          resetError={this.resetError}
        />
      );
    }

    return this.props.children;
  }
}

// Default fallback component
const DefaultErrorFallback: React.FC<{ error: Error; resetError: () => void }> = ({
  error,
  resetError,
}) => (
  <Box
    display="flex"
    flexDirection="column"
    alignItems="center"
    justifyContent="center"
    minHeight="200px"
    p={3}
  >
    <Alert severity="error" sx={{ mb: 2 }}>
      <AlertTitle>Something went wrong</AlertTitle>
      {error.message}
    </Alert>
    <Button variant="outlined" onClick={resetError}>
      Try again
    </Button>
  </Box>
);

// Usage
<ErrorBoundary onError={(error) => console.error('Error caught:', error)}>
  <App />
</ErrorBoundary>
```

### ConfirmDialog

A reusable confirmation dialog component.

```typescript
// src/components/common/ConfirmDialog.tsx
interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  severity?: 'info' | 'warning' | 'error';
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  severity = 'info',
  onConfirm,
  onCancel,
  loading = false,
}) => {
  const getColor = () => {
    switch (severity) {
      case 'error':
        return 'error';
      case 'warning':
        return 'warning';
      default:
        return 'primary';
    }
  };

  return (
    <Dialog open={open} onClose={onCancel} maxWidth="sm" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <DialogContentText>{message}</DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel} disabled={loading}>
          {cancelText}
        </Button>
        <Button
          onClick={onConfirm}
          variant="contained"
          color={getColor()}
          disabled={loading}
        >
          {loading && <CircularProgress size={16} sx={{ mr: 1 }} />}
          {confirmText}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

// Usage with custom hook
export const useConfirm = () => {
  const [dialog, setDialog] = useState<{
    open: boolean;
    title: string;
    message: string;
    severity?: 'info' | 'warning' | 'error';
  } | null>(null);

  const confirm = useCallback((options: Omit<typeof dialog, 'open'>) => {
    return new Promise<boolean>((resolve) => {
      setDialog({
        ...options,
        open: true,
      });
      
      const cleanup = () => {
        setDialog(null);
      };

      const handleConfirm = () => {
        cleanup();
        resolve(true);
      };

      const handleCancel = () => {
        cleanup();
        resolve(false);
      };

      // Store handlers for use in the dialog
      setDialog(prev => prev ? {
        ...prev,
        onConfirm: handleConfirm,
        onCancel: handleCancel,
      } : null);
    });
  }, []);

  const ConfirmationDialog = () => (
    dialog?.open ? (
      <ConfirmDialog
        open={dialog.open}
        title={dialog.title}
        message={dialog.message}
        severity={dialog.severity}
        onConfirm={dialog.onConfirm}
        onCancel={dialog.onCancel}
      />
    ) : null
  );

  return { confirm, ConfirmationDialog };
};

// Usage in component
const MyComponent = () => {
  const { confirm, ConfirmationDialog } = useConfirm();

  const handleDelete = async () => {
    const confirmed = await confirm({
      title: 'Delete Property',
      message: 'Are you sure you want to delete this property? This action cannot be undone.',
      severity: 'error',
    });

    if (confirmed) {
      // Proceed with deletion
    }
  };

  return (
    <>
      <Button onClick={handleDelete} color="error">
        Delete
      </Button>
      <ConfirmationDialog />
    </>
  );
};
```

### AccessibleDataGrid

An enhanced data grid component with accessibility features.

```typescript
// src/components/common/AccessibleDataGrid.tsx
interface AccessibleDataGridProps<T> {
  data: T[];
  columns: GridColumn<T>[];
  loading?: boolean;
  error?: string;
  pagination?: {
    page: number;
    pageSize: number;
    total: number;
    onPageChange: (page: number) => void;
    onPageSizeChange: (pageSize: number) => void;
  };
  selection?: {
    selectedIds: string[];
    onSelectionChange: (ids: string[]) => void;
  };
  actions?: GridAction<T>[];
  searchable?: boolean;
  sortable?: boolean;
  className?: string;
}

interface GridColumn<T> {
  field: keyof T;
  headerName: string;
  width?: number;
  minWidth?: number;
  flex?: number;
  sortable?: boolean;
  filterable?: boolean;
  renderCell?: (params: { row: T; value: any }) => React.ReactNode;
  renderHeader?: () => React.ReactNode;
  type?: 'string' | 'number' | 'date' | 'boolean' | 'actions';
}

interface GridAction<T> {
  icon: React.ReactNode;
  label: string;
  onClick: (row: T) => void;
  disabled?: (row: T) => boolean;
  color?: 'primary' | 'secondary' | 'error' | 'warning' | 'info' | 'success';
}

export const AccessibleDataGrid = <T extends { id: string }>({
  data,
  columns,
  loading = false,
  error,
  pagination,
  selection,
  actions,
  searchable = false,
  sortable = true,
  className,
}: AccessibleDataGridProps<T>) => {
  const [search, setSearch] = useState('');
  const [sortModel, setSortModel] = useState<{ field: keyof T; sort: 'asc' | 'desc' } | null>(null);

  const filteredData = useMemo(() => {
    if (!search) return data;
    
    return data.filter(row =>
      columns.some(column => {
        const value = row[column.field];
        return String(value).toLowerCase().includes(search.toLowerCase());
      })
    );
  }, [data, search, columns]);

  const sortedData = useMemo(() => {
    if (!sortModel) return filteredData;

    return [...filteredData].sort((a, b) => {
      const aValue = a[sortModel.field];
      const bValue = b[sortModel.field];

      let comparison = 0;
      if (aValue < bValue) comparison = -1;
      if (aValue > bValue) comparison = 1;

      return sortModel.sort === 'desc' ? -comparison : comparison;
    });
  }, [filteredData, sortModel]);

  if (error) {
    return (
      <Alert severity="error">
        <AlertTitle>Error loading data</AlertTitle>
        {error}
      </Alert>
    );
  }

  return (
    <Box className={className}>
      {searchable && (
        <Box mb={2}>
          <TextField
            fullWidth
            size="small"
            placeholder="Search..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon />
                </InputAdornment>
              ),
            }}
          />
        </Box>
      )}

      <DataGrid
        rows={sortedData}
        columns={[
          ...columns.map(col => ({
            ...col,
            field: String(col.field),
            sortable: sortable && col.sortable !== false,
          })),
          ...(actions ? [{
            field: 'actions',
            headerName: 'Actions',
            width: actions.length * 50,
            sortable: false,
            renderCell: (params: any) => (
              <Box display="flex" gap={1}>
                {actions.map((action, index) => (
                  <Tooltip key={index} title={action.label}>
                    <IconButton
                      size="small"
                      onClick={() => action.onClick(params.row)}
                      disabled={action.disabled?.(params.row)}
                      color={action.color}
                      aria-label={action.label}
                    >
                      {action.icon}
                    </IconButton>
                  </Tooltip>
                ))}
              </Box>
            ),
          }] : []),
        ]}
        loading={loading}
        checkboxSelection={!!selection}
        onRowSelectionModelChange={(newSelection) => {
          selection?.onSelectionChange(newSelection as string[]);
        }}
        rowSelectionModel={selection?.selectedIds || []}
        {...(pagination && {
          paginationMode: 'server',
          page: pagination.page - 1, // MUI uses 0-based indexing
          pageSize: pagination.pageSize,
          rowCount: pagination.total,
          onPaginationModelChange: (model) => {
            pagination.onPageChange(model.page + 1);
            pagination.onPageSizeChange(model.pageSize);
          },
        })}
        disableRowSelectionOnClick
        aria-label="Data grid"
      />
    </Box>
  );
};

// Usage Example
const PropertyGrid: React.FC = () => {
  const { data, loading, error } = useProperties();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const columns: GridColumn<Property>[] = [
    { field: 'name', headerName: 'Property Name', flex: 1 },
    { field: 'address', headerName: 'Address', flex: 1 },
    { field: 'city', headerName: 'City', width: 120 },
    { field: 'status', headerName: 'Status', width: 100 },
    {
      field: 'rent',
      headerName: 'Rent',
      width: 120,
      type: 'number',
      renderCell: ({ value }) => formatCurrency(value),
    },
  ];

  const actions: GridAction<Property>[] = [
    {
      icon: <EditIcon />,
      label: 'Edit',
      onClick: (property) => navigate(`/properties/${property.id}/edit`),
      color: 'primary',
    },
    {
      icon: <DeleteIcon />,
      label: 'Delete',
      onClick: handleDelete,
      color: 'error',
    },
  ];

  return (
    <AccessibleDataGrid
      data={data?.data || []}
      columns={columns}
      loading={loading}
      error={error?.message}
      actions={actions}
      searchable
      selection={{
        selectedIds,
        onSelectionChange: setSelectedIds,
      }}
    />
  );
};
```

---

## Authentication Components

### LoginForm

A complete login form with validation and error handling.

```typescript
// src/components/auth/LoginForm.tsx
interface LoginFormProps {
  onSuccess?: (user: User) => void;
  onError?: (error: string) => void;
  redirectTo?: string;
}

interface LoginFormData {
  email: string;
  password: string;
  rememberMe: boolean;
}

export const LoginForm: React.FC<LoginFormProps> = ({
  onSuccess,
  onError,
  redirectTo = '/dashboard',
}) => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { loading, error } = useAppSelector(state => state.auth);

  const {
    control,
    handleSubmit,
    formState: { errors, isValid },
    reset,
  } = useForm<LoginFormData>({
    resolver: yupResolver(loginValidationSchema),
    defaultValues: {
      email: '',
      password: '',
      rememberMe: false,
    },
  });

  const onSubmit = async (data: LoginFormData) => {
    try {
      const result = await dispatch(loginUser({
        email: data.email,
        password: data.password,
      })).unwrap();

      onSuccess?.(result.user);
      navigate(redirectTo);
    } catch (error: any) {
      const errorMessage = error.message || 'Login failed';
      onError?.(errorMessage);
    }
  };

  return (
    <Box
      component="form"
      onSubmit={handleSubmit(onSubmit)}
      sx={{ width: '100%', maxWidth: 400 }}
    >
      <Typography variant="h4" component="h1" gutterBottom align="center">
        Sign In
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <Controller
        name="email"
        control={control}
        render={({ field }) => (
          <TextField
            {...field}
            fullWidth
            label="Email Address"
            type="email"
            error={!!errors.email}
            helperText={errors.email?.message}
            margin="normal"
            autoComplete="email"
            autoFocus
          />
        )}
      />

      <Controller
        name="password"
        control={control}
        render={({ field }) => (
          <TextField
            {...field}
            fullWidth
            label="Password"
            type="password"
            error={!!errors.password}
            helperText={errors.password?.message}
            margin="normal"
            autoComplete="current-password"
          />
        )}
      />

      <Controller
        name="rememberMe"
        control={control}
        render={({ field }) => (
          <FormControlLabel
            control={
              <Checkbox
                {...field}
                checked={field.value}
                color="primary"
              />
            }
            label="Remember me"
          />
        )}
      />

      <Button
        type="submit"
        fullWidth
        variant="contained"
        disabled={!isValid || loading}
        sx={{ mt: 3, mb: 2 }}
      >
        {loading && <CircularProgress size={16} sx={{ mr: 1 }} />}
        Sign In
      </Button>

      <Grid container>
        <Grid item xs>
          <Link component={RouterLink} to="/forgot-password" variant="body2">
            Forgot password?
          </Link>
        </Grid>
        <Grid item>
          <Link component={RouterLink} to="/register" variant="body2">
            Don't have an account? Sign Up
          </Link>
        </Grid>
      </Grid>
    </Box>
  );
};

// Validation schema
const loginValidationSchema = yup.object({
  email: yup
    .string()
    .email('Enter a valid email')
    .required('Email is required'),
  password: yup
    .string()
    .min(8, 'Password must be at least 8 characters')
    .required('Password is required'),
  rememberMe: yup.boolean(),
});
```

### RoleGuard

A component that conditionally renders content based on user roles and permissions.

```typescript
// src/components/auth/RoleGuard.tsx
interface RoleGuardProps {
  children: React.ReactNode;
  requiredRoles?: string[];
  requiredPermissions?: string[];
  fallback?: React.ReactNode;
  requireAll?: boolean; // If true, user must have ALL roles/permissions
}

export const RoleGuard: React.FC<RoleGuardProps> = ({
  children,
  requiredRoles = [],
  requiredPermissions = [],
  fallback = null,
  requireAll = false,
}) => {
  const { user } = useAppSelector(state => state.auth);

  const hasRequiredAccess = useMemo(() => {
    if (!user) return false;

    const userRoles = user.roles?.map(role => role.name) || [];
    const userPermissions = user.permissions || [];

    // Check roles
    const roleCheck = requiredRoles.length === 0 || (
      requireAll
        ? requiredRoles.every(role => userRoles.includes(role))
        : requiredRoles.some(role => userRoles.includes(role))
    );

    // Check permissions
    const permissionCheck = requiredPermissions.length === 0 || (
      requireAll
        ? requiredPermissions.every(permission => userPermissions.includes(permission))
        : requiredPermissions.some(permission => userPermissions.includes(permission))
    );

    return roleCheck && permissionCheck;
  }, [user, requiredRoles, requiredPermissions, requireAll]);

  if (!hasRequiredAccess) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
};

// Usage Examples
<RoleGuard requiredRoles={['admin', 'property_manager']}>
  <AdminPanel />
</RoleGuard>

<RoleGuard 
  requiredPermissions={['properties.create']}
  fallback={<Typography>You don't have permission to create properties</Typography>}
>
  <CreatePropertyButton />
</RoleGuard>

<RoleGuard
  requiredRoles={['admin']}
  requiredPermissions={['users.manage']}
  requireAll
>
  <UserManagement />
</RoleGuard>
```

---

## Layout Components

### DashboardLayout

The main layout component that provides consistent structure across the application.

```typescript
// src/components/layout/DashboardLayout.tsx
interface DashboardLayoutProps {
  children: React.ReactNode;
  title?: string;
  actions?: React.ReactNode;
  breadcrumbs?: BreadcrumbItem[];
}

interface BreadcrumbItem {
  label: string;
  href?: string;
  current?: boolean;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  children,
  title,
  actions,
  breadcrumbs,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  useEffect(() => {
    setSidebarOpen(!isMobile);
  }, [isMobile]);

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <CssBaseline />
      
      <AppBar
        position="fixed"
        sx={{
          zIndex: theme.zIndex.drawer + 1,
          transition: theme.transitions.create(['width', 'margin'], {
            easing: theme.transitions.easing.sharp,
            duration: theme.transitions.duration.leavingScreen,
          }),
          ...(sidebarOpen && {
            marginLeft: SIDEBAR_WIDTH,
            width: `calc(100% - ${SIDEBAR_WIDTH}px)`,
          }),
        }}
      >
        <Toolbar>
          <IconButton
            color="inherit"
            aria-label="toggle sidebar"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            edge="start"
            sx={{ mr: 2 }}
          >
            <MenuIcon />
          </IconButton>
          
          <Typography variant="h6" component="div" sx={{ flexGrow: 1 }}>
            {title || 'LeaseMax'}
          </Typography>
          
          <UserMenu />
          <NotificationMenu />
          <ThemeToggle />
        </Toolbar>
      </AppBar>

      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        variant={isMobile ? 'temporary' : 'persistent'}
      />

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          p: 3,
          transition: theme.transitions.create('margin', {
            easing: theme.transitions.easing.sharp,
            duration: theme.transitions.duration.leavingScreen,
          }),
          marginLeft: sidebarOpen && !isMobile ? 0 : `-${SIDEBAR_WIDTH}px`,
        }}
      >
        <Toolbar /> {/* Spacer for AppBar */}
        
        {breadcrumbs && (
          <Breadcrumbs sx={{ mb: 2 }}>
            {breadcrumbs.map((item, index) => (
              <BreadcrumbLink
                key={index}
                to={item.href}
                current={item.current}
              >
                {item.label}
              </BreadcrumbLink>
            ))}
          </Breadcrumbs>
        )}

        {(title || actions) && (
          <Box
            display="flex"
            justifyContent="space-between"
            alignItems="center"
            mb={3}
          >
            {title && (
              <Typography variant="h4" component="h1">
                {title}
              </Typography>
            )}
            {actions && (
              <Box display="flex" gap={1}>
                {actions}
              </Box>
            )}
          </Box>
        )}

        <ErrorBoundary>
          {children}
        </ErrorBoundary>
      </Box>
    </Box>
  );
};

// Usage
<DashboardLayout
  title="Properties"
  breadcrumbs={[
    { label: 'Dashboard', href: '/dashboard' },
    { label: 'Properties', current: true },
  ]}
  actions={
    <Button variant="contained" startIcon={<AddIcon />}>
      Add Property
    </Button>
  }
>
  <PropertyList />
</DashboardLayout>
```

### Sidebar

Navigation sidebar with role-based menu items.

```typescript
// src/components/layout/Sidebar/Sidebar.tsx
interface SidebarProps {
  open: boolean;
  onClose: () => void;
  variant: 'permanent' | 'persistent' | 'temporary';
}

export const Sidebar: React.FC<SidebarProps> = ({ open, onClose, variant }) => {
  const location = useLocation();
  const { user } = useAppSelector(state => state.auth);

  const menuItems = useMemo(() => [
    {
      label: 'Dashboard',
      icon: <DashboardIcon />,
      path: '/dashboard',
      requiredPermissions: [],
    },
    {
      label: 'Properties',
      icon: <HomeIcon />,
      path: '/properties',
      requiredPermissions: ['properties.view'],
      children: [
        { label: 'All Properties', path: '/properties' },
        { label: 'Add Property', path: '/properties/create', requiredPermissions: ['properties.create'] },
        { label: 'Property Types', path: '/properties/types' },
      ],
    },
    {
      label: 'Leases',
      icon: <DescriptionIcon />,
      path: '/leases',
      requiredPermissions: ['leases.view'],
      children: [
        { label: 'Active Leases', path: '/leases' },
        { label: 'Applications', path: '/leases/applications' },
        { label: 'Renewals', path: '/leases/renewals' },
      ],
    },
    {
      label: 'Maintenance',
      icon: <BuildIcon />,
      path: '/maintenance',
      requiredPermissions: ['maintenance.view'],
    },
    {
      label: 'Financial',
      icon: <AttachMoneyIcon />,
      path: '/financial',
      requiredPermissions: ['financial.view'],
      children: [
        { label: 'Payments', path: '/financial/payments' },
        { label: 'Invoices', path: '/financial/invoices' },
        { label: 'Reports', path: '/financial/reports' },
      ],
    },
    {
      label: 'Analytics',
      icon: <BarChartIcon />,
      path: '/analytics',
      requiredPermissions: ['analytics.view'],
    },
    {
      label: 'Communications',
      icon: <MessageIcon />,
      path: '/communications',
      requiredPermissions: ['communications.view'],
    },
    {
      label: 'Settings',
      icon: <SettingsIcon />,
      path: '/settings',
      requiredPermissions: ['settings.view'],
    },
  ], []);

  const hasPermission = (requiredPermissions: string[] = []) => {
    if (requiredPermissions.length === 0) return true;
    return requiredPermissions.some(permission => 
      user?.permissions?.includes(permission)
    );
  };

  const isActive = (path: string) => {
    return location.pathname === path || 
           (path !== '/dashboard' && location.pathname.startsWith(path));
  };

  const drawer = (
    <Box sx={{ width: SIDEBAR_WIDTH }}>
      <Box sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 2 }}>
        <Avatar src="/logo.png" sx={{ width: 40, height: 40 }} />
        <Typography variant="h6" color="primary">
          LeaseMax
        </Typography>
      </Box>
      
      <Divider />
      
      <List>
        {menuItems
          .filter(item => hasPermission(item.requiredPermissions))
          .map((item) => (
            <SidebarMenuItem
              key={item.path}
              item={item}
              isActive={isActive}
              hasPermission={hasPermission}
            />
          ))
        }
      </List>
    </Box>
  );

  return (
    <Drawer
      variant={variant}
      open={open}
      onClose={onClose}
      sx={{
        width: SIDEBAR_WIDTH,
        flexShrink: 0,
        '& .MuiDrawer-paper': {
          width: SIDEBAR_WIDTH,
          boxSizing: 'border-box',
        },
      }}
    >
      {drawer}
    </Drawer>
  );
};

// Sidebar menu item component
const SidebarMenuItem: React.FC<{
  item: any;
  isActive: (path: string) => boolean;
  hasPermission: (permissions: string[]) => boolean;
}> = ({ item, isActive, hasPermission }) => {
  const [expanded, setExpanded] = useState(false);
  const hasChildren = item.children && item.children.length > 0;

  return (
    <>
      <ListItem disablePadding>
        <ListItemButton
          component={hasChildren ? 'div' : RouterLink}
          to={hasChildren ? undefined : item.path}
          selected={!hasChildren && isActive(item.path)}
          onClick={hasChildren ? () => setExpanded(!expanded) : undefined}
        >
          <ListItemIcon>{item.icon}</ListItemIcon>
          <ListItemText primary={item.label} />
          {hasChildren && (expanded ? <ExpandLessIcon /> : <ExpandMoreIcon />)}
        </ListItemButton>
      </ListItem>
      
      {hasChildren && (
        <Collapse in={expanded} timeout="auto" unmountOnExit>
          <List component="div" disablePadding>
            {item.children
              .filter((child: any) => hasPermission(child.requiredPermissions))
              .map((child: any) => (
                <ListItemButton
                  key={child.path}
                  component={RouterLink}
                  to={child.path}
                  selected={isActive(child.path)}
                  sx={{ pl: 4 }}
                >
                  <ListItemText primary={child.label} />
                </ListItemButton>
              ))
            }
          </List>
        </Collapse>
      )}
    </>
  );
};
```

---

## Property Management

### PropertyForm

A comprehensive form for creating and editing properties.

```typescript
// src/components/properties/PropertyForm.tsx
interface PropertyFormProps {
  property?: Property;
  onSubmit: (data: PropertyFormData) => Promise<void>;
  onCancel: () => void;
  loading?: boolean;
}

interface PropertyFormData {
  name: string;
  description: string;
  property_type: string;
  address: {
    street: string;
    city: string;
    state: string;
    zip_code: string;
    country: string;
  };
  contact_info: {
    phone: string;
    email: string;
    website?: string;
  };
  amenities: string[];
  images: File[];
  lease_terms: {
    min_lease_term: number;
    max_lease_term: number;
    security_deposit: number;
    pet_deposit?: number;
    application_fee: number;
  };
}

export const PropertyForm: React.FC<PropertyFormProps> = ({
  property,
  onSubmit,
  onCancel,
  loading = false,
}) => {
  const { control, handleSubmit, formState: { errors }, watch, setValue } = useForm<PropertyFormData>({
    resolver: yupResolver(propertyValidationSchema),
    defaultValues: {
      name: property?.name || '',
      description: property?.description || '',
      property_type: property?.property_type || '',
      address: {
        street: property?.address?.street || '',
        city: property?.address?.city || '',
        state: property?.address?.state || '',
        zip_code: property?.address?.zip_code || '',
        country: property?.address?.country || 'US',
      },
      contact_info: {
        phone: property?.contact_info?.phone || '',
        email: property?.contact_info?.email || '',
        website: property?.contact_info?.website || '',
      },
      amenities: property?.amenities?.map(a => a.id) || [],
      images: [],
      lease_terms: {
        min_lease_term: property?.lease_terms?.min_lease_term || 6,
        max_lease_term: property?.lease_terms?.max_lease_term || 12,
        security_deposit: property?.lease_terms?.security_deposit || 0,
        pet_deposit: property?.lease_terms?.pet_deposit || 0,
        application_fee: property?.lease_terms?.application_fee || 0,
      },
    },
  });

  const { data: amenityOptions } = useAmenities();
  const { uploadFile, isUploading } = useFileUpload();

  const handleImageUpload = async (files: File[]) => {
    try {
      const uploads = await Promise.all(
        files.map(file => uploadFile(file, 'property-images'))
      );
      setValue('images', uploads);
    } catch (error) {
      console.error('Failed to upload images:', error);
    }
  };

  return (
    <Card>
      <CardContent>
        <Typography variant="h6" gutterBottom>
          {property ? 'Edit Property' : 'Create New Property'}
        </Typography>

        <Box component="form" onSubmit={handleSubmit(onSubmit)}>
          <Grid container spacing={3}>
            {/* Basic Information */}
            <Grid item xs={12}>
              <Typography variant="h6" gutterBottom>
                Basic Information
              </Typography>
            </Grid>
            
            <Grid item xs={12} md={8}>
              <Controller
                name="name"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    label="Property Name"
                    error={!!errors.name}
                    helperText={errors.name?.message}
                  />
                )}
              />
            </Grid>

            <Grid item xs={12} md={4}>
              <Controller
                name="property_type"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    select
                    label="Property Type"
                    error={!!errors.property_type}
                    helperText={errors.property_type?.message}
                  >
                    <MenuItem value="apartment">Apartment Complex</MenuItem>
                    <MenuItem value="house">Single Family Home</MenuItem>
                    <MenuItem value="condo">Condominium</MenuItem>
                    <MenuItem value="townhouse">Townhouse</MenuItem>
                    <MenuItem value="commercial">Commercial</MenuItem>
                  </TextField>
                )}
              />
            </Grid>

            <Grid item xs={12}>
              <Controller
                name="description"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    multiline
                    rows={4}
                    label="Description"
                    error={!!errors.description}
                    helperText={errors.description?.message}
                  />
                )}
              />
            </Grid>

            {/* Address Information */}
            <Grid item xs={12}>
              <Typography variant="h6" gutterBottom sx={{ mt: 2 }}>
                Address Information
              </Typography>
            </Grid>

            <Grid item xs={12}>
              <Controller
                name="address.street"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    label="Street Address"
                    error={!!errors.address?.street}
                    helperText={errors.address?.street?.message}
                  />
                )}
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <Controller
                name="address.city"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    label="City"
                    error={!!errors.address?.city}
                    helperText={errors.address?.city?.message}
                  />
                )}
              />
            </Grid>

            <Grid item xs={12} md={3}>
              <Controller
                name="address.state"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    label="State"
                    error={!!errors.address?.state}
                    helperText={errors.address?.state?.message}
                  />
                )}
              />
            </Grid>

            <Grid item xs={12} md={3}>
              <Controller
                name="address.zip_code"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    label="ZIP Code"
                    error={!!errors.address?.zip_code}
                    helperText={errors.address?.zip_code?.message}
                  />
                )}
              />
            </Grid>

            {/* Contact Information */}
            <Grid item xs={12}>
              <Typography variant="h6" gutterBottom sx={{ mt: 2 }}>
                Contact Information
              </Typography>
            </Grid>

            <Grid item xs={12} md={6}>
              <Controller
                name="contact_info.phone"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    label="Phone Number"
                    error={!!errors.contact_info?.phone}
                    helperText={errors.contact_info?.phone?.message}
                  />
                )}
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <Controller
                name="contact_info.email"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    label="Email Address"
                    type="email"
                    error={!!errors.contact_info?.email}
                    helperText={errors.contact_info?.email?.message}
                  />
                )}
              />
            </Grid>

            {/* Amenities */}
            <Grid item xs={12}>
              <Typography variant="h6" gutterBottom sx={{ mt: 2 }}>
                Amenities
              </Typography>
              <Controller
                name="amenities"
                control={control}
                render={({ field }) => (
                  <Autocomplete
                    {...field}
                    multiple
                    options={amenityOptions?.data || []}
                    getOptionLabel={(option) => option.name}
                    value={amenityOptions?.data?.filter(a => field.value.includes(a.id)) || []}
                    onChange={(_, value) => field.onChange(value.map(v => v.id))}
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        label="Select Amenities"
                        placeholder="Choose amenities..."
                      />
                    )}
                    renderTags={(value, getTagProps) =>
                      value.map((option, index) => (
                        <Chip
                          key={option.id}
                          label={option.name}
                          {...getTagProps({ index })}
                        />
                      ))
                    }
                  />
                )}
              />
            </Grid>

            {/* Image Upload */}
            <Grid item xs={12}>
              <Typography variant="h6" gutterBottom sx={{ mt: 2 }}>
                Property Images
              </Typography>
              <FileUploadZone
                onFilesUploaded={handleImageUpload}
                accept="image/*"
                multiple
                loading={isUploading}
              />
            </Grid>

            {/* Lease Terms */}
            <Grid item xs={12}>
              <Typography variant="h6" gutterBottom sx={{ mt: 2 }}>
                Default Lease Terms
              </Typography>
            </Grid>

            <Grid item xs={12} md={6}>
              <Controller
                name="lease_terms.min_lease_term"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    type="number"
                    label="Minimum Lease Term (months)"
                    error={!!errors.lease_terms?.min_lease_term}
                    helperText={errors.lease_terms?.min_lease_term?.message}
                  />
                )}
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <Controller
                name="lease_terms.max_lease_term"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    type="number"
                    label="Maximum Lease Term (months)"
                    error={!!errors.lease_terms?.max_lease_term}
                    helperText={errors.lease_terms?.max_lease_term?.message}
                  />
                )}
              />
            </Grid>

            <Grid item xs={12} md={4}>
              <Controller
                name="lease_terms.security_deposit"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    type="number"
                    label="Security Deposit"
                    InputProps={{
                      startAdornment: <InputAdornment position="start">$</InputAdornment>,
                    }}
                    error={!!errors.lease_terms?.security_deposit}
                    helperText={errors.lease_terms?.security_deposit?.message}
                  />
                )}
              />
            </Grid>

            <Grid item xs={12} md={4}>
              <Controller
                name="lease_terms.pet_deposit"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    type="number"
                    label="Pet Deposit (Optional)"
                    InputProps={{
                      startAdornment: <InputAdornment position="start">$</InputAdornment>,
                    }}
                    error={!!errors.lease_terms?.pet_deposit}
                    helperText={errors.lease_terms?.pet_deposit?.message}
                  />
                )}
              />
            </Grid>

            <Grid item xs={12} md={4}>
              <Controller
                name="lease_terms.application_fee"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    type="number"
                    label="Application Fee"
                    InputProps={{
                      startAdornment: <InputAdornment position="start">$</InputAdornment>,
                    }}
                    error={!!errors.lease_terms?.application_fee}
                    helperText={errors.lease_terms?.application_fee?.message}
                  />
                )}
              />
            </Grid>
          </Grid>

          {/* Action Buttons */}
          <Box display="flex" justifyContent="flex-end" gap={2} mt={4}>
            <Button onClick={onCancel} disabled={loading}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={loading}
            >
              {loading && <CircularProgress size={16} sx={{ mr: 1 }} />}
              {property ? 'Update Property' : 'Create Property'}
            </Button>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
};
```

---

## Financial Components

### PaymentForm

A secure payment form component with validation and gateway integration.

```typescript
// src/components/financial/PaymentForm.tsx
interface PaymentFormProps {
  amount: number;
  description: string;
  onSuccess: (payment: Payment) => void;
  onError: (error: string) => void;
  onCancel?: () => void;
}

interface PaymentFormData {
  amount: number;
  payment_method: 'credit_card' | 'ach' | 'check';
  credit_card?: {
    number: string;
    expiry_month: string;
    expiry_year: string;
    cvv: string;
    cardholder_name: string;
  };
  ach?: {
    account_number: string;
    routing_number: string;
    account_type: 'checking' | 'savings';
    account_holder_name: string;
  };
  billing_address: {
    street: string;
    city: string;
    state: string;
    zip_code: string;
  };
  save_payment_method: boolean;
}

export const PaymentForm: React.FC<PaymentFormProps> = ({
  amount,
  description,
  onSuccess,
  onError,
  onCancel,
}) => {
  const [processing, setProcessing] = useState(false);
  
  const { control, handleSubmit, watch, formState: { errors } } = useForm<PaymentFormData>({
    resolver: yupResolver(paymentValidationSchema),
    defaultValues: {
      amount,
      payment_method: 'credit_card',
      save_payment_method: false,
    },
  });

  const paymentMethod = watch('payment_method');

  const processPayment = async (data: PaymentFormData) => {
    setProcessing(true);
    try {
      const result = await paymentService.processPayment({
        amount: data.amount,
        payment_method: data.payment_method,
        payment_details: paymentMethod === 'credit_card' ? data.credit_card : data.ach,
        billing_address: data.billing_address,
        save_payment_method: data.save_payment_method,
        description,
      });

      onSuccess(result.data);
    } catch (error: any) {
      onError(error.message || 'Payment processing failed');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <Card>
      <CardContent>
        <Typography variant="h6" gutterBottom>
          Payment Information
        </Typography>

        <Alert severity="info" sx={{ mb: 3 }}>
          <AlertTitle>Secure Payment Processing</AlertTitle>
          Your payment information is encrypted and securely processed. We never store your full payment details.
        </Alert>

        <Box component="form" onSubmit={handleSubmit(processPayment)}>
          <Grid container spacing={3}>
            {/* Amount Display */}
            <Grid item xs={12}>
              <Box sx={{ p: 2, bgcolor: 'grey.50', borderRadius: 1 }}>
                <Typography variant="body2" color="textSecondary">
                  Payment Amount
                </Typography>
                <Typography variant="h4" color="primary">
                  {formatCurrency(amount)}
                </Typography>
                <Typography variant="body2" color="textSecondary">
                  {description}
                </Typography>
              </Box>
            </Grid>

            {/* Payment Method Selection */}
            <Grid item xs={12}>
              <Controller
                name="payment_method"
                control={control}
                render={({ field }) => (
                  <RadioGroup {...field} row>
                    <FormControlLabel
                      value="credit_card"
                      control={<Radio />}
                      label={
                        <Box display="flex" alignItems="center" gap={1}>
                          <CreditCardIcon />
                          Credit/Debit Card
                        </Box>
                      }
                    />
                    <FormControlLabel
                      value="ach"
                      control={<Radio />}
                      label={
                        <Box display="flex" alignItems="center" gap={1}>
                          <AccountBalanceIcon />
                          Bank Transfer (ACH)
                        </Box>
                      }
                    />
                  </RadioGroup>
                )}
              />
            </Grid>

            {/* Credit Card Fields */}
            {paymentMethod === 'credit_card' && (
              <>
                <Grid item xs={12}>
                  <Controller
                    name="credit_card.cardholder_name"
                    control={control}
                    render={({ field }) => (
                      <TextField
                        {...field}
                        fullWidth
                        label="Cardholder Name"
                        error={!!errors.credit_card?.cardholder_name}
                        helperText={errors.credit_card?.cardholder_name?.message}
                      />
                    )}
                  />
                </Grid>

                <Grid item xs={12}>
                  <Controller
                    name="credit_card.number"
                    control={control}
                    render={({ field }) => (
                      <TextField
                        {...field}
                        fullWidth
                        label="Card Number"
                        placeholder="1234 5678 9012 3456"
                        inputProps={{
                          maxLength: 19,
                          pattern: '[0-9 ]*',
                        }}
                        onChange={(e) => {
                          const formatted = formatCardNumber(e.target.value);
                          field.onChange(formatted);
                        }}
                        error={!!errors.credit_card?.number}
                        helperText={errors.credit_card?.number?.message}
                        InputProps={{
                          startAdornment: (
                            <InputAdornment position="start">
                              <CreditCardIcon />
                            </InputAdornment>
                          ),
                        }}
                      />
                    )}
                  />
                </Grid>

                <Grid item xs={6}>
                  <Grid container spacing={2}>
                    <Grid item xs={6}>
                      <Controller
                        name="credit_card.expiry_month"
                        control={control}
                        render={({ field }) => (
                          <TextField
                            {...field}
                            fullWidth
                            select
                            label="Month"
                            error={!!errors.credit_card?.expiry_month}
                            helperText={errors.credit_card?.expiry_month?.message}
                          >
                            {Array.from({ length: 12 }, (_, i) => (
                              <MenuItem key={i + 1} value={String(i + 1).padStart(2, '0')}>
                                {String(i + 1).padStart(2, '0')}
                              </MenuItem>
                            ))}
                          </TextField>
                        )}
                      />
                    </Grid>
                    <Grid item xs={6}>
                      <Controller
                        name="credit_card.expiry_year"
                        control={control}
                        render={({ field }) => (
                          <TextField
                            {...field}
                            fullWidth
                            select
                            label="Year"
                            error={!!errors.credit_card?.expiry_year}
                            helperText={errors.credit_card?.expiry_year?.message}
                          >
                            {Array.from({ length: 10 }, (_, i) => {
                              const year = new Date().getFullYear() + i;
                              return (
                                <MenuItem key={year} value={String(year)}>
                                  {year}
                                </MenuItem>
                              );
                            })}
                          </TextField>
                        )}
                      />
                    </Grid>
                  </Grid>
                </Grid>

                <Grid item xs={6}>
                  <Controller
                    name="credit_card.cvv"
                    control={control}
                    render={({ field }) => (
                      <TextField
                        {...field}
                        fullWidth
                        label="CVV"
                        type="password"
                        inputProps={{ maxLength: 4 }}
                        error={!!errors.credit_card?.cvv}
                        helperText={errors.credit_card?.cvv?.message || "3-4 digits on back of card"}
                      />
                    )}
                  />
                </Grid>
              </>
            )}

            {/* ACH Fields */}
            {paymentMethod === 'ach' && (
              <>
                <Grid item xs={12}>
                  <Controller
                    name="ach.account_holder_name"
                    control={control}
                    render={({ field }) => (
                      <TextField
                        {...field}
                        fullWidth
                        label="Account Holder Name"
                        error={!!errors.ach?.account_holder_name}
                        helperText={errors.ach?.account_holder_name?.message}
                      />
                    )}
                  />
                </Grid>

                <Grid item xs={12} md={6}>
                  <Controller
                    name="ach.routing_number"
                    control={control}
                    render={({ field }) => (
                      <TextField
                        {...field}
                        fullWidth
                        label="Routing Number"
                        inputProps={{ maxLength: 9, pattern: '[0-9]*' }}
                        error={!!errors.ach?.routing_number}
                        helperText={errors.ach?.routing_number?.message || "9-digit routing number"}
                      />
                    )}
                  />
                </Grid>

                <Grid item xs={12} md={6}>
                  <Controller
                    name="ach.account_number"
                    control={control}
                    render={({ field }) => (
                      <TextField
                        {...field}
                        fullWidth
                        label="Account Number"
                        type="password"
                        error={!!errors.ach?.account_number}
                        helperText={errors.ach?.account_number?.message}
                      />
                    )}
                  />
                </Grid>

                <Grid item xs={12}>
                  <Controller
                    name="ach.account_type"
                    control={control}
                    render={({ field }) => (
                      <RadioGroup {...field} row>
                        <FormControlLabel
                          value="checking"
                          control={<Radio />}
                          label="Checking"
                        />
                        <FormControlLabel
                          value="savings"
                          control={<Radio />}
                          label="Savings"
                        />
                      </RadioGroup>
                    )}
                  />
                </Grid>
              </>
            )}

            {/* Billing Address */}
            <Grid item xs={12}>
              <Typography variant="h6" gutterBottom sx={{ mt: 2 }}>
                Billing Address
              </Typography>
            </Grid>

            <Grid item xs={12}>
              <Controller
                name="billing_address.street"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    label="Street Address"
                    error={!!errors.billing_address?.street}
                    helperText={errors.billing_address?.street?.message}
                  />
                )}
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <Controller
                name="billing_address.city"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    label="City"
                    error={!!errors.billing_address?.city}
                    helperText={errors.billing_address?.city?.message}
                  />
                )}
              />
            </Grid>

            <Grid item xs={12} md={3}>
              <Controller
                name="billing_address.state"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    label="State"
                    error={!!errors.billing_address?.state}
                    helperText={errors.billing_address?.state?.message}
                  />
                )}
              />
            </Grid>

            <Grid item xs={12} md={3}>
              <Controller
                name="billing_address.zip_code"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    label="ZIP Code"
                    error={!!errors.billing_address?.zip_code}
                    helperText={errors.billing_address?.zip_code?.message}
                  />
                )}
              />
            </Grid>

            {/* Save Payment Method */}
            <Grid item xs={12}>
              <Controller
                name="save_payment_method"
                control={control}
                render={({ field }) => (
                  <FormControlLabel
                    control={
                      <Checkbox
                        {...field}
                        checked={field.value}
                      />
                    }
                    label="Save this payment method for future use"
                  />
                )}
              />
            </Grid>
          </Grid>

          {/* Action Buttons */}
          <Box display="flex" justifyContent="space-between" mt={4}>
            <Button onClick={onCancel} disabled={processing}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              size="large"
              disabled={processing}
              startIcon={processing ? <CircularProgress size={16} /> : <LockIcon />}
            >
              {processing ? 'Processing...' : `Pay ${formatCurrency(amount)}`}
            </Button>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
};

// Helper function for card number formatting
const formatCardNumber = (value: string) => {
  const numbers = value.replace(/\D/g, '');
  const groups = numbers.match(/(\d{1,4})/g);
  return groups ? groups.join(' ').substr(0, 19) : '';
};
```

---

## Usage Patterns

### Standard Component Usage

```typescript
// Standard pattern for using components
const MyPage: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState(null);
  const toast = useToast();

  return (
    <DashboardLayout
      title="My Page"
      breadcrumbs={[
        { label: 'Dashboard', href: '/dashboard' },
        { label: 'My Page', current: true },
      ]}
    >
      <ErrorBoundary>
        {loading ? (
          <LoadingSpinner message="Loading data..." />
        ) : (
          <MyPageContent data={data} />
        )}
      </ErrorBoundary>
    </DashboardLayout>
  );
};
```

### Form Patterns

```typescript
// Standard form pattern with validation
const MyForm: React.FC<MyFormProps> = ({ initialData, onSubmit }) => {
  const {
    control,
    handleSubmit,
    formState: { errors, isValid },
    reset,
  } = useForm<MyFormData>({
    resolver: yupResolver(validationSchema),
    defaultValues: initialData,
  });

  const toast = useToast();
  const [loading, setLoading] = useState(false);

  const handleFormSubmit = async (data: MyFormData) => {
    setLoading(true);
    try {
      await onSubmit(data);
      toast.success('Data saved successfully');
      reset();
    } catch (error: any) {
      toast.error(error.message || 'Save failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box component="form" onSubmit={handleSubmit(handleFormSubmit)}>
      {/* Form fields */}
      <Box display="flex" justifyContent="flex-end" gap={2} mt={3}>
        <Button type="submit" variant="contained" disabled={!isValid || loading}>
          {loading && <CircularProgress size={16} sx={{ mr: 1 }} />}
          Save
        </Button>
      </Box>
    </Box>
  );
};
```

### Data Loading Pattern

```typescript
// Standard data loading pattern
const DataComponent: React.FC = () => {
  const { data, loading, error, refetch } = useApiQuery(
    ['data-key'],
    () => apiService.getData()
  );

  if (loading) return <LoadingSpinner />;
  if (error) return <ErrorDisplay error={error} onRetry={refetch} />;
  if (!data) return <EmptyState />;

  return <DataDisplay data={data} />;
};
```

---

## Accessibility Guidelines

### Keyboard Navigation

All components support keyboard navigation:

```typescript
// Example: Accessible button with keyboard support
const AccessibleButton: React.FC<ButtonProps> = (props) => {
  return (
    <Button
      {...props}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          props.onClick?.(e as any);
        }
      }}
    />
  );
};
```

### Screen Reader Support

Components include appropriate ARIA labels:

```typescript
// Example: Accessible data grid
<DataGrid
  rows={data}
  columns={columns}
  aria-label="Properties data table"
  aria-describedby="properties-description"
/>
<Typography id="properties-description" sx={{ sr: 'only' }}>
  Table containing property information with sorting and filtering capabilities
</Typography>
```

### Focus Management

Proper focus management for modals and forms:

```typescript
// Example: Modal with focus trap
const Modal: React.FC<ModalProps> = ({ open, onClose, children }) => {
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && modalRef.current) {
      const focusableElements = modalRef.current.querySelectorAll(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      
      if (focusableElements.length > 0) {
        (focusableElements[0] as HTMLElement).focus();
      }
    }
  }, [open]);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      ref={modalRef}
      aria-labelledby="modal-title"
      aria-describedby="modal-description"
    >
      {children}
    </Dialog>
  );
};
```

---

## Performance Considerations

### Memoization

Use React.memo for expensive components:

```typescript
// Memoized component to prevent unnecessary re-renders
const ExpensiveComponent = React.memo<ExpensiveComponentProps>(({ data, filters }) => {
  const processedData = useMemo(() => {
    return processData(data, filters);
  }, [data, filters]);

  return <DataVisualization data={processedData} />;
});
```

### Code Splitting

Lazy load heavy components:

```typescript
// Lazy loaded component
const HeavyChart = lazy(() => import('./HeavyChart'));

const ChartContainer: React.FC = () => {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <HeavyChart />
    </Suspense>
  );
};
```

### Virtual Scrolling

For large data sets, use virtual scrolling:

```typescript
// Virtual scrolling for large lists
const VirtualizedList: React.FC<{ items: any[] }> = ({ items }) => {
  return (
    <FixedSizeList
      height={600}
      itemCount={items.length}
      itemSize={80}
      itemData={items}
    >
      {({ index, style, data }) => (
        <div style={style}>
          <ListItem data={data[index]} />
        </div>
      )}
    </FixedSizeList>
  );
};
```

---

## Component Testing

All components include comprehensive tests:

```typescript
// Example component test
describe('PropertyForm', () => {
  it('renders form fields correctly', () => {
    render(
      <PropertyForm
        onSubmit={jest.fn()}
        onCancel={jest.fn()}
      />
    );

    expect(screen.getByLabelText(/property name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/description/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /create property/i })).toBeInTheDocument();
  });

  it('validates required fields', async () => {
    const handleSubmit = jest.fn();
    
    render(
      <PropertyForm
        onSubmit={handleSubmit}
        onCancel={jest.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /create property/i }));

    await waitFor(() => {
      expect(screen.getByText(/property name is required/i)).toBeInTheDocument();
    });

    expect(handleSubmit).not.toHaveBeenCalled();
  });

  it('submits form with valid data', async () => {
    const handleSubmit = jest.fn().mockResolvedValue(undefined);
    
    render(
      <PropertyForm
        onSubmit={handleSubmit}
        onCancel={jest.fn()}
      />
    );

    await userEvent.type(
      screen.getByLabelText(/property name/i),
      'Test Property'
    );
    
    await userEvent.selectOptions(
      screen.getByLabelText(/property type/i),
      'apartment'
    );

    fireEvent.click(screen.getByRole('button', { name: /create property/i }));

    await waitFor(() => {
      expect(handleSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Test Property',
          property_type: 'apartment',
        })
      );
    });
  });
});
```

---

This component library documentation provides a comprehensive guide for using and extending the LeaseMax React components. Each component is designed to be reusable, accessible, and performant while maintaining consistent design patterns across the application.