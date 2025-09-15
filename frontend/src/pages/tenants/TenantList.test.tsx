import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { render } from '@/test/utils/render';
import TenantList from './TenantList';
import { tenantService } from '@/services/tenant.service';

// Mock the tenant service
vi.mock('@/services/tenant.service', () => ({
  tenantService: {
    getTenants: vi.fn(),
    performBulkAction: vi.fn(),
    exportTenants: vi.fn(),
  },
}));

// Mock useDebounce hook
vi.mock('@/hooks/useDebounce', () => ({
  useDebounce: vi.fn((value) => value),
}));

// Mock react-router-dom
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

// Mock notistack
const mockEnqueueSnackbar = vi.fn();
vi.mock('notistack', () => ({
  useSnackbar: () => ({
    enqueueSnackbar: mockEnqueueSnackbar,
  }),
}));

// Mock DataGrid to simplify testing
vi.mock('@mui/x-data-grid', () => ({
  DataGrid: ({ rows, columns, onRowSelectionModelChange, loading }: any) => (
    <div data-testid="tenant-data-grid">
      {loading ? (
        <div data-testid="loading">Loading tenants...</div>
      ) : (
        <>
          <div data-testid="grid-headers">
            {columns.map((col: any) => (
              <span key={col.field}>{col.headerName}</span>
            ))}
          </div>
          <div data-testid="grid-rows">
            {rows.map((row: any) => (
              <div key={row.id} data-testid={`tenant-row-${row.id}`}>
                <span data-testid="tenant-name">{row.firstName} {row.lastName}</span>
                <span data-testid="tenant-email">{row.email}</span>
                <span data-testid="tenant-phone">{row.phone || '-'}</span>
                <input
                  type="checkbox"
                  data-testid={`tenant-checkbox-${row.id}`}
                  onChange={(e) => {
                    const selectedIds = e.target.checked ? [row.id] : [];
                    onRowSelectionModelChange?.(selectedIds);
                  }}
                />
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  ),
  GridColDef: {} as any,
  GridRowSelectionModel: {} as any,
  GridToolbar: () => <div data-testid="grid-toolbar">Grid Toolbar</div>,
  GridActionsCellItem: ({ icon, label, onClick }: any) => (
    <button onClick={onClick} title={label}>
      {label}
    </button>
  ),
  GridRowParams: {} as any,
}));

// Mock tenant components
vi.mock('@/components/tenants/TenantCard', () => ({
  default: ({ tenant, onView, onEdit, onContact }: any) => (
    <div data-testid={`tenant-card-${tenant.id}`}>
      <h3>{tenant.firstName} {tenant.lastName}</h3>
      <p>{tenant.email}</p>
      <button onClick={() => onView(tenant)}>View</button>
      <button onClick={() => onEdit(tenant)}>Edit</button>
      <button onClick={() => onContact(tenant, 'email')}>Email</button>
    </div>
  ),
}));

vi.mock('@/components/tenants/TenantFilters', () => ({
  default: ({ filters, onFiltersChange, onClearFilters, loading }: any) => (
    <div data-testid="tenant-filters">
      <button 
        onClick={() => onFiltersChange({ status: ['active'] })}
        disabled={loading}
      >
        Apply Filters
      </button>
      <button onClick={onClearFilters}>Clear Filters</button>
    </div>
  ),
}));

vi.mock('@/components/tenants/TenantStatusBadge', () => ({
  default: ({ type, status }: any) => (
    <span data-testid="status-badge" data-type={type} data-status={status}>
      {status}
    </span>
  ),
}));

describe('TenantList Component', () => {
  const mockTenants = [
    {
      id: 1,
      firstName: 'John',
      lastName: 'Doe',
      email: 'john.doe@example.com',
      phone: '+1-555-0123',
      currentLease: {
        propertyName: 'Sunset Apartments',
        unitNumber: '101',
        leaseStatus: 'active',
        monthlyRent: 2500,
      },
      paymentStatus: 'current',
      createdAt: '2024-01-15T10:30:00Z',
    },
    {
      id: 2,
      firstName: 'Jane',
      lastName: 'Smith',
      email: 'jane.smith@example.com',
      phone: '+1-555-0456',
      currentLease: {
        propertyName: 'Downtown Towers',
        unitNumber: '202',
        leaseStatus: 'active',
        monthlyRent: 3200,
      },
      paymentStatus: 'late',
      createdAt: '2024-01-10T08:15:00Z',
    },
    {
      id: 3,
      firstName: 'Bob',
      lastName: 'Johnson',
      email: 'bob.johnson@example.com',
      phone: null,
      currentLease: null,
      paymentStatus: null,
      createdAt: '2024-01-20T14:45:00Z',
    },
  ];

  const mockTenantsResponse = {
    results: mockTenants,
    count: 3,
    next: null,
    previous: null,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    
    // Default mock implementation
    vi.mocked(tenantService.getTenants).mockResolvedValue(mockTenantsResponse);
    vi.mocked(tenantService.performBulkAction).mockResolvedValue({
      success: 1,
      failed: 0,
      errors: [],
    });
    vi.mocked(tenantService.exportTenants).mockResolvedValue({
      downloadUrl: 'http://example.com/tenants.xlsx',
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Component Rendering', () => {
    it('should render tenant list header with title and add button', async () => {
      render(<TenantList />);

      expect(screen.getByRole('heading', { name: /tenants/i })).toBeInTheDocument();
      expect(screen.getByText(/manage your tenant relationships/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /add tenant/i })).toBeInTheDocument();
    });

    it('should render search and filter controls', async () => {
      render(<TenantList />);

      expect(screen.getByPlaceholderText(/search tenants/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /filters/i })).toBeInTheDocument();
    });

    it('should render tenant data grid with correct headers', async () => {
      render(<TenantList />);

      await waitFor(() => {
        expect(screen.getByTestId('tenant-data-grid')).toBeInTheDocument();
        expect(screen.getByText('Name')).toBeInTheDocument();
        expect(screen.getByText('Email')).toBeInTheDocument();
        expect(screen.getByText('Phone')).toBeInTheDocument();
        expect(screen.getByText('Property')).toBeInTheDocument();
        expect(screen.getByText('Lease Status')).toBeInTheDocument();
        expect(screen.getByText('Payment')).toBeInTheDocument();
      });
    });

    it('should display tenant data in the grid', async () => {
      render(<TenantList />);

      await waitFor(() => {
        expect(screen.getByTestId('tenant-row-1')).toBeInTheDocument();
        expect(screen.getByTestId('tenant-row-2')).toBeInTheDocument();
        expect(screen.getByTestId('tenant-row-3')).toBeInTheDocument();
        
        expect(screen.getByText('John Doe')).toBeInTheDocument();
        expect(screen.getByText('Jane Smith')).toBeInTheDocument();
        expect(screen.getByText('Bob Johnson')).toBeInTheDocument();
      });
    });
  });

  describe('Data Loading', () => {
    it('should show loading state while fetching tenants', async () => {
      vi.mocked(tenantService.getTenants).mockImplementation(
        () => new Promise(resolve => setTimeout(() => resolve(mockTenantsResponse), 1000))
      );

      render(<TenantList />);

      expect(screen.getByTestId('loading')).toBeInTheDocument();
    });

    it('should call getTenants with correct parameters', async () => {
      render(<TenantList />);

      await waitFor(() => {
        expect(tenantService.getTenants).toHaveBeenCalledWith({
          page: 1,
          pageSize: 25,
          search: '',
          filters: {},
        });
      });
    });

    it('should handle API errors gracefully', async () => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
      vi.mocked(tenantService.getTenants).mockRejectedValue(
        new Error('Failed to load tenants')
      );

      render(<TenantList />);

      // React Query will handle the error, component should not crash
      await waitFor(() => {
        expect(screen.getByTestId('tenant-data-grid')).toBeInTheDocument();
      });

      consoleError.mockRestore();
    });
  });

  describe('Search Functionality', () => {
    it('should update search term when user types', async () => {
      const user = userEvent.setup();
      render(<TenantList />);

      const searchInput = screen.getByPlaceholderText(/search tenants/i);
      await user.type(searchInput, 'John');

      expect(searchInput).toHaveValue('John');
    });

    it('should trigger search with debounced value', async () => {
      const user = userEvent.setup();
      render(<TenantList />);

      const searchInput = screen.getByPlaceholderText(/search tenants/i);
      await user.type(searchInput, 'John');

      // Wait for debounce and new API call
      await waitFor(() => {
        expect(tenantService.getTenants).toHaveBeenLastCalledWith({
          page: 1,
          pageSize: 25,
          search: 'John',
          filters: {},
        });
      }, { timeout: 1000 });
    });
  });

  describe('Filter Functionality', () => {
    it('should toggle filter panel when filters button is clicked', async () => {
      const user = userEvent.setup();
      render(<TenantList />);

      const filtersButton = screen.getByRole('button', { name: /filters/i });
      await user.click(filtersButton);

      expect(screen.getByTestId('tenant-filters')).toBeInTheDocument();
    });

    it('should apply filters and trigger new API call', async () => {
      const user = userEvent.setup();
      render(<TenantList />);

      // Open filters
      const filtersButton = screen.getByRole('button', { name: /filters/i });
      await user.click(filtersButton);

      // Apply filters
      const applyFiltersButton = screen.getByText('Apply Filters');
      await user.click(applyFiltersButton);

      await waitFor(() => {
        expect(tenantService.getTenants).toHaveBeenLastCalledWith({
          page: 1,
          pageSize: 25,
          search: '',
          filters: { status: ['active'] },
        });
      });
    });

    it('should clear filters when clear button is clicked', async () => {
      const user = userEvent.setup();
      render(<TenantList />);

      // Open filters
      const filtersButton = screen.getByRole('button', { name: /filters/i });
      await user.click(filtersButton);

      // Clear filters
      const clearFiltersButton = screen.getByText('Clear Filters');
      await user.click(clearFiltersButton);

      expect(tenantService.getTenants).toHaveBeenLastCalledWith({
        page: 1,
        pageSize: 25,
        search: '',
        filters: {},
      });
    });

    it('should show active filter indicator', async () => {
      const user = userEvent.setup();
      render(<TenantList />);

      // Open and apply filters
      const filtersButton = screen.getByRole('button', { name: /filters/i });
      await user.click(filtersButton);

      const applyFiltersButton = screen.getByText('Apply Filters');
      await user.click(applyFiltersButton);

      // Check for filter indicator (dot badge)
      expect(screen.getByText('•')).toBeInTheDocument();
    });
  });

  describe('Tenant Actions', () => {
    it('should navigate to tenant onboarding when add tenant is clicked', async () => {
      const user = userEvent.setup();
      render(<TenantList />);

      const addButton = screen.getByRole('button', { name: /add tenant/i });
      await user.click(addButton);

      expect(mockNavigate).toHaveBeenCalledWith('/tenants/onboarding');
    });

    it('should navigate to tenant profile when tenant row is clicked', async () => {
      const user = userEvent.setup();
      render(<TenantList />);

      await waitFor(() => {
        const viewButton = screen.getByTitle('View');
        user.click(viewButton);
      });

      await waitFor(() => {
        expect(mockNavigate).toHaveBeenCalledWith('/tenants/1');
      });
    });

    it('should handle contact actions', async () => {
      const mockOpen = vi.spyOn(window, 'open').mockImplementation(() => null);
      const user = userEvent.setup();
      render(<TenantList />);

      await waitFor(() => {
        const emailButton = screen.getByTitle('Email');
        user.click(emailButton);
      });

      expect(mockOpen).toHaveBeenCalledWith('mailto:john.doe@example.com', '_blank');
      mockOpen.mockRestore();
    });

    it('should handle phone contact action', async () => {
      const mockOpen = vi.spyOn(window, 'open').mockImplementation(() => null);
      const user = userEvent.setup();
      render(<TenantList />);

      await waitFor(() => {
        const phoneButton = screen.getByTitle('Call');
        user.click(phoneButton);
      });

      expect(mockOpen).toHaveBeenCalledWith('tel:+1-555-0123', '_blank');
      mockOpen.mockRestore();
    });

    it('should disable phone button when tenant has no phone', async () => {
      render(<TenantList />);

      await waitFor(() => {
        // Bob Johnson (id: 3) has no phone number
        const phoneButton = screen.getByTestId('tenant-row-3').querySelector('button[title="Call"]');
        expect(phoneButton).toBeDisabled();
      });
    });
  });

  describe('Bulk Actions', () => {
    it('should show bulk actions button when tenants are selected', async () => {
      const user = userEvent.setup();
      render(<TenantList />);

      await waitFor(() => {
        const checkbox = screen.getByTestId('tenant-checkbox-1');
        user.click(checkbox);
      });

      await waitFor(() => {
        expect(screen.getByText(/bulk actions/i)).toBeInTheDocument();
      });
    });

    it('should open bulk actions menu when clicked', async () => {
      const user = userEvent.setup();
      render(<TenantList />);

      await waitFor(async () => {
        const checkbox = screen.getByTestId('tenant-checkbox-1');
        await user.click(checkbox);
      });

      await waitFor(async () => {
        const bulkActionsButton = screen.getByText(/bulk actions/i);
        await user.click(bulkActionsButton);
      });

      expect(screen.getByText('Send Email')).toBeInTheDocument();
      expect(screen.getByText('Export Data')).toBeInTheDocument();
      expect(screen.getByText('Update Status')).toBeInTheDocument();
    });

    it('should navigate to communications when send email is selected', async () => {
      const user = userEvent.setup();
      render(<TenantList />);

      // Select tenant and open bulk actions
      await waitFor(async () => {
        const checkbox = screen.getByTestId('tenant-checkbox-1');
        await user.click(checkbox);
      });

      await waitFor(async () => {
        const bulkActionsButton = screen.getByText(/bulk actions/i);
        await user.click(bulkActionsButton);
      });

      const sendEmailButton = screen.getByText('Send Email');
      await user.click(sendEmailButton);

      // Should open confirmation dialog first
      expect(screen.getByText(/send email to selected tenants/i)).toBeInTheDocument();
      
      const confirmButton = screen.getByText('Confirm');
      await user.click(confirmButton);

      expect(mockNavigate).toHaveBeenCalledWith('/communications/compose', {
        state: { recipientIds: [1] }
      });
    });

    it('should handle export data action', async () => {
      const mockOpen = vi.spyOn(window, 'open').mockImplementation(() => null);
      const user = userEvent.setup();
      render(<TenantList />);

      // Select tenant and open bulk actions
      await waitFor(async () => {
        const checkbox = screen.getByTestId('tenant-checkbox-1');
        await user.click(checkbox);
      });

      await waitFor(async () => {
        const bulkActionsButton = screen.getByText(/bulk actions/i);
        await user.click(bulkActionsButton);
      });

      const exportButton = screen.getByText('Export Data');
      await user.click(exportButton);

      // Confirm action
      await waitFor(async () => {
        const confirmButton = screen.getByText('Confirm');
        await user.click(confirmButton);
      });

      await waitFor(() => {
        expect(tenantService.exportTenants).toHaveBeenCalledWith({
          format: 'excel',
          fields: ['name', 'email', 'phone', 'property', 'status'],
          filters: { search: '' },
        });
        expect(mockOpen).toHaveBeenCalledWith('http://example.com/tenants.xlsx', '_blank');
      });

      mockOpen.mockRestore();
    });

    it('should handle status update action', async () => {
      const user = userEvent.setup();
      render(<TenantList />);

      // Select tenant and open bulk actions
      await waitFor(async () => {
        const checkbox = screen.getByTestId('tenant-checkbox-1');
        await user.click(checkbox);
      });

      await waitFor(async () => {
        const bulkActionsButton = screen.getByText(/bulk actions/i);
        await user.click(bulkActionsButton);
      });

      const statusUpdateButton = screen.getByText('Update Status');
      await user.click(statusUpdateButton);

      // Confirm action
      await waitFor(async () => {
        const confirmButton = screen.getByText('Confirm');
        await user.click(confirmButton);
      });

      await waitFor(() => {
        expect(tenantService.performBulkAction).toHaveBeenCalledWith({
          action: 'status_update',
          tenantIds: [1],
          params: { status: 'active' },
        });
      });
    });

    it('should show success message after bulk action completion', async () => {
      const user = userEvent.setup();
      render(<TenantList />);

      // Select tenant and perform bulk action
      await waitFor(async () => {
        const checkbox = screen.getByTestId('tenant-checkbox-1');
        await user.click(checkbox);
      });

      await waitFor(async () => {
        const bulkActionsButton = screen.getByText(/bulk actions/i);
        await user.click(bulkActionsButton);
      });

      const statusUpdateButton = screen.getByText('Update Status');
      await user.click(statusUpdateButton);

      await waitFor(async () => {
        const confirmButton = screen.getByText('Confirm');
        await user.click(confirmButton);
      });

      await waitFor(() => {
        expect(mockEnqueueSnackbar).toHaveBeenCalledWith(
          'Bulk action completed: 1 successful, 0 failed',
          { variant: 'success' }
        );
      });
    });

    it('should handle bulk action errors', async () => {
      vi.mocked(tenantService.performBulkAction).mockRejectedValue(
        new Error('Bulk action failed')
      );

      const user = userEvent.setup();
      render(<TenantList />);

      // Select tenant and perform bulk action
      await waitFor(async () => {
        const checkbox = screen.getByTestId('tenant-checkbox-1');
        await user.click(checkbox);
      });

      await waitFor(async () => {
        const bulkActionsButton = screen.getByText(/bulk actions/i);
        await user.click(bulkActionsButton);
      });

      const statusUpdateButton = screen.getByText('Update Status');
      await user.click(statusUpdateButton);

      await waitFor(async () => {
        const confirmButton = screen.getByText('Confirm');
        await user.click(confirmButton);
      });

      await waitFor(() => {
        expect(mockEnqueueSnackbar).toHaveBeenCalledWith(
          'Bulk action failed: Bulk action failed',
          { variant: 'error' }
        );
      });
    });

    it('should warn when no tenants are selected', async () => {
      const user = userEvent.setup();
      render(<TenantList />);

      // Try to open bulk actions without selecting tenants
      // This scenario would be prevented by UI, but testing the logic
      expect(screen.queryByText(/bulk actions/i)).not.toBeInTheDocument();
    });
  });

  describe('Pagination', () => {
    it('should handle page size changes', async () => {
      render(<TenantList />);

      // This would be handled by DataGrid internally
      // Testing that initial call uses correct page size
      await waitFor(() => {
        expect(tenantService.getTenants).toHaveBeenCalledWith(
          expect.objectContaining({ pageSize: 25 })
        );
      });
    });

    it('should handle page changes', async () => {
      render(<TenantList />);

      // Initial call should be for page 1
      await waitFor(() => {
        expect(tenantService.getTenants).toHaveBeenCalledWith(
          expect.objectContaining({ page: 1 })
        );
      });
    });
  });

  describe('Status Display', () => {
    it('should display lease status badges correctly', async () => {
      render(<TenantList />);

      await waitFor(() => {
        const statusBadges = screen.getAllByTestId('status-badge');
        const leaseStatusBadges = statusBadges.filter(badge => 
          badge.getAttribute('data-type') === 'lease'
        );
        
        expect(leaseStatusBadges).toHaveLength(2); // Two tenants with leases
        expect(leaseStatusBadges[0]).toHaveTextContent('active');
      });
    });

    it('should display payment status badges correctly', async () => {
      render(<TenantList />);

      await waitFor(() => {
        const statusBadges = screen.getAllByTestId('status-badge');
        const paymentStatusBadges = statusBadges.filter(badge => 
          badge.getAttribute('data-type') === 'payment'
        );
        
        expect(paymentStatusBadges).toHaveLength(2); // Two tenants with payment status
        expect(paymentStatusBadges[0]).toHaveTextContent('current');
        expect(paymentStatusBadges[1]).toHaveTextContent('late');
      });
    });

    it('should show "No Lease" for tenants without lease', async () => {
      render(<TenantList />);

      await waitFor(() => {
        expect(screen.getByText('No Lease')).toBeInTheDocument();
      });
    });

    it('should show "Unknown" for tenants without payment status', async () => {
      render(<TenantList />);

      await waitFor(() => {
        expect(screen.getByText('Unknown')).toBeInTheDocument();
      });
    });
  });

  describe('Mobile Support', () => {
    it('should render floating action button for mobile', () => {
      render(<TenantList />);

      const fab = screen.getByLabelText(/add tenant/i);
      expect(fab).toBeInTheDocument();
    });
  });

  describe('Loading States', () => {
    it('should show loading backdrop during bulk operations', async () => {
      vi.mocked(tenantService.performBulkAction).mockImplementation(
        () => new Promise(resolve => setTimeout(() => resolve({ success: 1, failed: 0, errors: [] }), 1000))
      );

      const user = userEvent.setup();
      render(<TenantList />);

      // Select tenant and start bulk action
      await waitFor(async () => {
        const checkbox = screen.getByTestId('tenant-checkbox-1');
        await user.click(checkbox);
      });

      await waitFor(async () => {
        const bulkActionsButton = screen.getByText(/bulk actions/i);
        await user.click(bulkActionsButton);
      });

      const statusUpdateButton = screen.getByText('Update Status');
      await user.click(statusUpdateButton);

      await waitFor(async () => {
        const confirmButton = screen.getByText('Confirm');
        await user.click(confirmButton);
      });

      // Should show loading state
      expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    it('should show loading backdrop during export', async () => {
      vi.mocked(tenantService.exportTenants).mockImplementation(
        () => new Promise(resolve => setTimeout(() => resolve({ downloadUrl: 'test' }), 1000))
      );

      const user = userEvent.setup();
      render(<TenantList />);

      // Select tenant and start export
      await waitFor(async () => {
        const checkbox = screen.getByTestId('tenant-checkbox-1');
        await user.click(checkbox);
      });

      await waitFor(async () => {
        const bulkActionsButton = screen.getByText(/bulk actions/i);
        await user.click(bulkActionsButton);
      });

      const exportButton = screen.getByText('Export Data');
      await user.click(exportButton);

      await waitFor(async () => {
        const confirmButton = screen.getByText('Confirm');
        await user.click(confirmButton);
      });

      // Should show loading state
      expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('should have proper ARIA labels and roles', async () => {
      render(<TenantList />);

      expect(screen.getByRole('heading', { name: /tenants/i })).toBeInTheDocument();
      expect(screen.getByRole('textbox', { name: /search/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /add tenant/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /filters/i })).toBeInTheDocument();
    });

    it('should support keyboard navigation', async () => {
      const user = userEvent.setup();
      render(<TenantList />);

      const searchInput = screen.getByPlaceholderText(/search tenants/i);
      const filtersButton = screen.getByRole('button', { name: /filters/i });
      const addButton = screen.getByRole('button', { name: /add tenant/i });

      // Tab through elements
      await user.tab();
      expect(searchInput).toHaveFocus();

      await user.tab();
      expect(filtersButton).toHaveFocus();

      await user.tab();
      expect(addButton).toHaveFocus();
    });
  });

  describe('Data Formatting', () => {
    it('should format dates correctly', async () => {
      render(<TenantList />);

      await waitFor(() => {
        // Check that dates are formatted (specific format depends on implementation)
        expect(screen.getByText(/Jan 2024/i) || screen.getByText(/January/i)).toBeInTheDocument();
      });
    });

    it('should format currency correctly', async () => {
      render(<TenantList />);

      await waitFor(() => {
        // Check that rent amounts are formatted as currency
        expect(screen.getByText('$2,500') || screen.getByText('2500')).toBeInTheDocument();
      });
    });

    it('should handle missing data gracefully', async () => {
      render(<TenantList />);

      await waitFor(() => {
        // Check that missing phone number shows as dash
        const phoneColumns = screen.getAllByTestId('tenant-phone');
        const emptyPhone = phoneColumns.find(col => col.textContent === '-');
        expect(emptyPhone).toBeInTheDocument();
      });
    });
  });
});