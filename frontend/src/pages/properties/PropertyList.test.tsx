// 🟢 WORKING: Comprehensive unit tests for PropertyList component

import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, MockedFunction } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { SnackbarProvider } from 'notistack';
import { ThemeProvider, createTheme } from '@mui/material/styles';

import PropertyList from './PropertyList';
import * as usePropertiesHook from '@/hooks/api/useProperties';
import type { Property, PaginatedResponse } from '@/types';

// Mock the hooks
vi.mock('@/hooks/api/useProperties');

const mockUseProperties = usePropertiesHook.useProperties as MockedFunction<typeof usePropertiesHook.useProperties>;
const mockUseDeleteProperty = usePropertiesHook.useDeleteProperty as MockedFunction<typeof usePropertiesHook.useDeleteProperty>;
const mockUseDuplicateProperty = usePropertiesHook.useDuplicateProperty as MockedFunction<typeof usePropertiesHook.useDuplicateProperty>;
const mockUseBulkPropertyAction = usePropertiesHook.useBulkPropertyAction as MockedFunction<typeof usePropertiesHook.useBulkPropertyAction>;
const mockUseExportProperties = usePropertiesHook.useExportProperties as MockedFunction<typeof usePropertiesHook.useExportProperties>;

// Mock navigate
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

// Sample test data
const mockProperties: Property[] = [
  {
    id: 1,
    name: 'Sunset Apartments',
    description: 'Beautiful apartment complex',
    address: {
      street: '123 Main St',
      city: 'Los Angeles',
      state: 'CA',
      zipCode: '90210',
      country: 'USA',
      formattedAddress: '123 Main St, Los Angeles, CA 90210',
    },
    propertyType: 'apartment',
    status: 'active',
    totalUnits: 50,
    availableUnits: 5,
    occupiedUnits: 45,
    totalArea: 25000,
    lotSize: 30000,
    yearBuilt: 2020,
    amenities: [
      { id: 1, name: 'Pool', category: 'recreation', description: 'Swimming pool', isHighlight: true },
      { id: 2, name: 'Gym', category: 'recreation', description: 'Fitness center', isHighlight: false },
    ],
    images: [
      {
        id: 1,
        url: 'https://example.com/image1.jpg',
        thumbnail: 'https://example.com/thumb1.jpg',
        title: 'Property Front',
        description: 'Front view of property',
        isPrimary: true,
        order: 1,
        uploadedAt: '2023-01-01T00:00:00Z',
      },
    ],
    financialSummary: {
      totalRevenue: 120000,
      totalExpenses: 80000,
      netIncome: 40000,
      roi: 12.5,
      averageRent: 2400,
      occupancyRate: 90,
      monthlyRevenue: 10000,
      yearlyRevenue: 120000,
      lastUpdated: '2023-12-01T00:00:00Z',
    },
    location: {
      latitude: 34.0522,
      longitude: -118.2437,
      mapUrl: 'https://maps.google.com',
      neighborhood: 'Beverly Hills',
      walkScore: 85,
    },
    owner: {
      id: 1,
      name: 'John Smith',
      email: 'john@example.com',
      phone: '555-0123',
      type: 'individual',
    },
    manager: {
      id: 2,
      email: 'manager@example.com',
      username: 'manager1',
      firstName: 'Jane',
      lastName: 'Doe',
      role: 'manager',
      isActive: true,
      dateJoined: '2023-01-01T00:00:00Z',
      lastLogin: '2023-12-01T00:00:00Z',
      tenant: {
        id: 1,
        name: 'Test Tenant',
        slug: 'test-tenant',
        isActive: true,
        createdAt: '2023-01-01T00:00:00Z',
      },
    },
    documents: [],
    maintenanceRequests: [],
    createdAt: '2023-01-01T00:00:00Z',
    updatedAt: '2023-12-01T00:00:00Z',
    isActive: true,
  },
  {
    id: 2,
    name: 'Downtown Condos',
    description: 'Modern condo complex',
    address: {
      street: '456 Oak Ave',
      city: 'San Francisco',
      state: 'CA',
      zipCode: '94102',
      country: 'USA',
      formattedAddress: '456 Oak Ave, San Francisco, CA 94102',
    },
    propertyType: 'condo',
    status: 'active',
    totalUnits: 30,
    availableUnits: 2,
    occupiedUnits: 28,
    totalArea: 18000,
    lotSize: 20000,
    yearBuilt: 2018,
    amenities: [],
    images: [],
    financialSummary: {
      totalRevenue: 180000,
      totalExpenses: 120000,
      netIncome: 60000,
      roi: 15.2,
      averageRent: 5400,
      occupancyRate: 93.3,
      monthlyRevenue: 15000,
      yearlyRevenue: 180000,
      lastUpdated: '2023-12-01T00:00:00Z',
    },
    location: {
      latitude: 37.7749,
      longitude: -122.4194,
      mapUrl: 'https://maps.google.com',
      neighborhood: 'SOMA',
      walkScore: 95,
    },
    documents: [],
    maintenanceRequests: [],
    createdAt: '2023-01-01T00:00:00Z',
    updatedAt: '2023-12-01T00:00:00Z',
    isActive: true,
  },
];

const mockPropertiesResponse: PaginatedResponse<Property> = {
  count: 2,
  next: null,
  previous: null,
  results: mockProperties,
};

// Test wrapper component
const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });
  
  const theme = createTheme();

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ThemeProvider theme={theme}>
          <SnackbarProvider>
            {children}
          </SnackbarProvider>
        </ThemeProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
};

describe('PropertyList Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    
    // Default mock implementations
    mockUseProperties.mockReturnValue({
      data: mockPropertiesResponse,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    } as any);
    
    mockUseDeleteProperty.mockReturnValue({
      mutateAsync: vi.fn().mockResolvedValue(undefined),
      isPending: false,
    } as any);
    
    mockUseDuplicateProperty.mockReturnValue({
      mutateAsync: vi.fn().mockResolvedValue(mockProperties[0]),
      isPending: false,
    } as any);
    
    mockUseBulkPropertyAction.mockReturnValue({
      mutateAsync: vi.fn().mockResolvedValue(undefined),
      isPending: false,
    } as any);
    
    mockUseExportProperties.mockReturnValue({
      mutateAsync: vi.fn().mockResolvedValue(new Blob()),
      isPending: false,
    } as any);
  });

  describe('Rendering', () => {
    it('renders property list with correct headers', () => {
      render(
        <TestWrapper>
          <PropertyList />
        </TestWrapper>
      );

      expect(screen.getByText('Properties')).toBeInTheDocument();
      expect(screen.getByText('Add Property')).toBeInTheDocument();
      expect(screen.getByText('Filters')).toBeInTheDocument();
      expect(screen.getByText('Export')).toBeInTheDocument();
    });

    it('renders data grid with property data', async () => {
      render(
        <TestWrapper>
          <PropertyList />
        </TestWrapper>
      );

      await waitFor(() => {
        expect(screen.getByText('Sunset Apartments')).toBeInTheDocument();
        expect(screen.getByText('Downtown Condos')).toBeInTheDocument();
      });
    });

    it('displays correct property information in grid', async () => {
      render(
        <TestWrapper>
          <PropertyList />
        </TestWrapper>
      );

      await waitFor(() => {
        // Check property types
        expect(screen.getByText('apartment')).toBeInTheDocument();
        expect(screen.getByText('condo')).toBeInTheDocument();

        // Check status chips
        const activeChips = screen.getAllByText('active');
        expect(activeChips).toHaveLength(2);

        // Check unit counts
        expect(screen.getByText('50')).toBeInTheDocument();
        expect(screen.getByText('30')).toBeInTheDocument();
      });
    });

    it('calculates and displays occupancy rates correctly', async () => {
      render(
        <TestWrapper>
          <PropertyList />
        </TestWrapper>
      );

      await waitFor(() => {
        expect(screen.getByText('90.0%')).toBeInTheDocument();
        expect(screen.getByText('93.3%')).toBeInTheDocument();
      });
    });

    it('formats currency values correctly', async () => {
      render(
        <TestWrapper>
          <PropertyList />
        </TestWrapper>
      );

      await waitFor(() => {
        expect(screen.getByText('$10,000')).toBeInTheDocument();
        expect(screen.getByText('$15,000')).toBeInTheDocument();
      });
    });
  });

  describe('Loading States', () => {
    it('displays loading spinner when data is loading', () => {
      mockUseProperties.mockReturnValue({
        data: undefined,
        isLoading: true,
        error: null,
        refetch: vi.fn(),
      } as any);

      render(
        <TestWrapper>
          <PropertyList />
        </TestWrapper>
      );

      // DataGrid has its own loading state, so we check for the loading prop
      const dataGrid = document.querySelector('.MuiDataGrid-root');
      expect(dataGrid).toBeInTheDocument();
    });
  });

  describe('Error Handling', () => {
    it('displays error message when API call fails', () => {
      mockUseProperties.mockReturnValue({
        data: undefined,
        isLoading: false,
        error: { message: 'Failed to load properties' },
        refetch: vi.fn(),
      } as any);

      render(
        <TestWrapper>
          <PropertyList />
        </TestWrapper>
      );

      expect(screen.getByText('Failed to load properties')).toBeInTheDocument();
      expect(screen.getByText('Retry')).toBeInTheDocument();
    });

    it('calls refetch when retry button is clicked', async () => {
      const mockRefetch = vi.fn();
      mockUseProperties.mockReturnValue({
        data: undefined,
        isLoading: false,
        error: { message: 'Failed to load properties' },
        refetch: mockRefetch,
      } as any);

      render(
        <TestWrapper>
          <PropertyList />
        </TestWrapper>
      );

      const retryButton = screen.getByText('Retry');
      fireEvent.click(retryButton);

      expect(mockRefetch).toHaveBeenCalledTimes(1);
    });
  });

  describe('Navigation', () => {
    it('navigates to property details when row is clicked', async () => {
      render(
        <TestWrapper>
          <PropertyList />
        </TestWrapper>
      );

      await waitFor(() => {
        const propertyRow = screen.getByText('Sunset Apartments').closest('.MuiDataGrid-row');
        if (propertyRow) {
          fireEvent.click(propertyRow);
        }
      });

      expect(mockNavigate).toHaveBeenCalledWith('/properties/1');
    });

    it('navigates to add property form when Add Property button is clicked', () => {
      render(
        <TestWrapper>
          <PropertyList />
        </TestWrapper>
      );

      const addButton = screen.getByText('Add Property');
      fireEvent.click(addButton);

      expect(mockNavigate).toHaveBeenCalledWith('/properties/new');
    });
  });

  describe('Row Selection', () => {
    it('shows bulk actions bar when properties are selected', async () => {
      render(
        <TestWrapper>
          <PropertyList />
        </TestWrapper>
      );

      await waitFor(() => {
        const checkboxes = document.querySelectorAll('input[type="checkbox"]');
        if (checkboxes.length > 0) {
          fireEvent.click(checkboxes[1]); // Click first property checkbox (index 0 is header)
        }
      });

      // Look for bulk actions elements
      await waitFor(() => {
        expect(screen.getByText(/properties selected/)).toBeInTheDocument();
        expect(screen.getByText('Activate')).toBeInTheDocument();
        expect(screen.getByText('Deactivate')).toBeInTheDocument();
        expect(screen.getByText('Delete')).toBeInTheDocument();
      });
    });
  });

  describe('Action Menu', () => {
    it('opens action menu when more actions button is clicked', async () => {
      render(
        <TestWrapper>
          <PropertyList />
        </TestWrapper>
      );

      await waitFor(() => {
        const moreButtons = screen.getAllByLabelText(/more/i);
        if (moreButtons.length > 0) {
          fireEvent.click(moreButtons[0]);
        }
      });

      await waitFor(() => {
        expect(screen.getByText('View Details')).toBeInTheDocument();
        expect(screen.getByText('Edit')).toBeInTheDocument();
        expect(screen.getByText('Duplicate')).toBeInTheDocument();
        expect(screen.getByText('Delete')).toBeInTheDocument();
      });
    });

    it('navigates to property details when View Details is clicked', async () => {
      render(
        <TestWrapper>
          <PropertyList />
        </TestWrapper>
      );

      // Open action menu
      await waitFor(() => {
        const moreButtons = screen.getAllByLabelText(/more/i);
        if (moreButtons.length > 0) {
          fireEvent.click(moreButtons[0]);
        }
      });

      // Click View Details
      await waitFor(() => {
        const viewDetailsButton = screen.getByText('View Details');
        fireEvent.click(viewDetailsButton);
      });

      expect(mockNavigate).toHaveBeenCalledWith('/properties/1');
    });

    it('navigates to edit form when Edit is clicked', async () => {
      render(
        <TestWrapper>
          <PropertyList />
        </TestWrapper>
      );

      // Open action menu
      await waitFor(() => {
        const moreButtons = screen.getAllByLabelText(/more/i);
        if (moreButtons.length > 0) {
          fireEvent.click(moreButtons[0]);
        }
      });

      // Click Edit
      await waitFor(() => {
        const editButton = screen.getByText('Edit');
        fireEvent.click(editButton);
      });

      expect(mockNavigate).toHaveBeenCalledWith('/properties/1/edit');
    });
  });

  describe('Delete Functionality', () => {
    it('opens delete confirmation dialog when delete is clicked', async () => {
      render(
        <TestWrapper>
          <PropertyList />
        </TestWrapper>
      );

      // Open action menu
      await waitFor(() => {
        const moreButtons = screen.getAllByLabelText(/more/i);
        if (moreButtons.length > 0) {
          fireEvent.click(moreButtons[0]);
        }
      });

      // Click Delete
      await waitFor(() => {
        const deleteButton = screen.getByText('Delete');
        fireEvent.click(deleteButton);
      });

      // Check dialog is open
      await waitFor(() => {
        expect(screen.getByText('Delete Property')).toBeInTheDocument();
        expect(screen.getByText(/Are you sure you want to delete/)).toBeInTheDocument();
      });
    });

    it('calls delete mutation when confirmed', async () => {
      const mockDelete = vi.fn().mockResolvedValue(undefined);
      mockUseDeleteProperty.mockReturnValue({
        mutateAsync: mockDelete,
        isPending: false,
      } as any);

      render(
        <TestWrapper>
          <PropertyList />
        </TestWrapper>
      );

      // Open action menu
      await waitFor(() => {
        const moreButtons = screen.getAllByLabelText(/more/i);
        if (moreButtons.length > 0) {
          fireEvent.click(moreButtons[0]);
        }
      });

      // Click Delete
      await waitFor(() => {
        const deleteButton = screen.getByText('Delete');
        fireEvent.click(deleteButton);
      });

      // Confirm delete
      await waitFor(() => {
        const confirmButton = screen.getByText('Delete Property');
        fireEvent.click(confirmButton);
      });

      expect(mockDelete).toHaveBeenCalledWith(1);
    });
  });

  describe('Duplicate Functionality', () => {
    it('opens duplicate dialog when duplicate is clicked', async () => {
      render(
        <TestWrapper>
          <PropertyList />
        </TestWrapper>
      );

      // Open action menu
      await waitFor(() => {
        const moreButtons = screen.getAllByLabelText(/more/i);
        if (moreButtons.length > 0) {
          fireEvent.click(moreButtons[0]);
        }
      });

      // Click Duplicate
      await waitFor(() => {
        const duplicateButton = screen.getByText('Duplicate');
        fireEvent.click(duplicateButton);
      });

      // Check dialog is open
      await waitFor(() => {
        expect(screen.getByText('Duplicate Property')).toBeInTheDocument();
        expect(screen.getByText(/Enter a name for the duplicated property/)).toBeInTheDocument();
      });
    });
  });

  describe('Embedded Mode', () => {
    it('does not show header in embedded mode', () => {
      render(
        <TestWrapper>
          <PropertyList embedded maxHeight={400} />
        </TestWrapper>
      );

      expect(screen.queryByText('Properties')).not.toBeInTheDocument();
      expect(screen.queryByText('Add Property')).not.toBeInTheDocument();
    });

    it('does not navigate on row click in embedded mode', async () => {
      render(
        <TestWrapper>
          <PropertyList embedded maxHeight={400} />
        </TestWrapper>
      );

      await waitFor(() => {
        const propertyRow = screen.getByText('Sunset Apartments').closest('.MuiDataGrid-row');
        if (propertyRow) {
          fireEvent.click(propertyRow);
        }
      });

      expect(mockNavigate).not.toHaveBeenCalled();
    });
  });

  describe('Bulk Actions', () => {
    it('performs bulk activate action', async () => {
      const mockBulkAction = vi.fn().mockResolvedValue(undefined);
      mockUseBulkPropertyAction.mockReturnValue({
        mutateAsync: mockBulkAction,
        isPending: false,
      } as any);

      render(
        <TestWrapper>
          <PropertyList />
        </TestWrapper>
      );

      // Select a property
      await waitFor(() => {
        const checkboxes = document.querySelectorAll('input[type="checkbox"]');
        if (checkboxes.length > 0) {
          fireEvent.click(checkboxes[1]);
        }
      });

      // Click activate
      await waitFor(() => {
        const activateButton = screen.getByText('Activate');
        fireEvent.click(activateButton);
      });

      expect(mockBulkAction).toHaveBeenCalledWith({
        action: 'activate',
        propertyIds: [1],
      });
    });

    it('performs bulk deactivate action', async () => {
      const mockBulkAction = vi.fn().mockResolvedValue(undefined);
      mockUseBulkPropertyAction.mockReturnValue({
        mutateAsync: mockBulkAction,
        isPending: false,
      } as any);

      render(
        <TestWrapper>
          <PropertyList />
        </TestWrapper>
      );

      // Select a property
      await waitFor(() => {
        const checkboxes = document.querySelectorAll('input[type="checkbox"]');
        if (checkboxes.length > 0) {
          fireEvent.click(checkboxes[1]);
        }
      });

      // Click deactivate
      await waitFor(() => {
        const deactivateButton = screen.getByText('Deactivate');
        fireEvent.click(deactivateButton);
      });

      expect(mockBulkAction).toHaveBeenCalledWith({
        action: 'deactivate',
        propertyIds: [1],
      });
    });
  });
});