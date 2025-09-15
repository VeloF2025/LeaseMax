import React from 'react';
import { screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@/test/utils/render';
import {
  createMockMaintenanceRequest,
  createMockEmergencyMaintenanceRequest,
  createMockUnit,
  createMockFile,
  createMockApiResponse,
  createMockError,
} from '@/test/utils/factories';
import CreateMaintenanceRequest from '../CreateMaintenanceRequest';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

describe('CreateMaintenanceRequest', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
    mockNavigate.mockClear();
  });

  const renderComponent = (props = {}) => {
    return render(
      <QueryClientProvider client={queryClient}>
        <CreateMaintenanceRequest {...props} />
      </QueryClientProvider>
    );
  };

  describe('Expected Behavior', () => {
    it('should render maintenance request form', async () => {
      renderComponent();

      expect(screen.getByText('Create Maintenance Request')).toBeInTheDocument();
      expect(screen.getByLabelText(/request title/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/description/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/priority/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/category/i)).toBeInTheDocument();
    });

    it('should load available units for selection', async () => {
      const mockUnits = [
        createMockUnit({ id: 1, unit_number: '101' }),
        createMockUnit({ id: 2, unit_number: '102' }),
      ];

      renderComponent();

      await waitFor(() => {
        expect(screen.getByText('Unit 101')).toBeInTheDocument();
        expect(screen.getByText('Unit 102')).toBeInTheDocument();
      });
    });

    it('should handle basic form submission', async () => {
      const user = userEvent.setup();
      renderComponent();

      // Fill required fields
      await user.type(screen.getByLabelText(/request title/i), 'Leaky faucet');
      await user.type(screen.getByLabelText(/description/i), 'Kitchen faucet is dripping');
      await user.selectOptions(screen.getByLabelText(/priority/i), 'medium');
      await user.selectOptions(screen.getByLabelText(/category/i), 'plumbing');
      await user.selectOptions(screen.getByLabelText(/unit/i), '1');

      await user.click(screen.getByRole('button', { name: /submit request/i }));

      await waitFor(() => {
        expect(screen.getByText(/request submitted successfully/i)).toBeInTheDocument();
      });

      expect(mockNavigate).toHaveBeenCalledWith('/maintenance');
    });

    it('should handle emergency request properly', async () => {
      const user = userEvent.setup();
      renderComponent();

      // Fill form with emergency priority
      await user.type(screen.getByLabelText(/request title/i), 'Water leak emergency');
      await user.type(screen.getByLabelText(/description/i), 'Major water leak in apartment');
      await user.selectOptions(screen.getByLabelText(/priority/i), 'emergency');
      await user.selectOptions(screen.getByLabelText(/category/i), 'plumbing');

      // Emergency checkbox should be automatically checked
      await waitFor(() => {
        expect(screen.getByLabelText(/emergency request/i)).toBeChecked();
      });

      await user.click(screen.getByRole('button', { name: /submit request/i }));

      await waitFor(() => {
        expect(screen.getByText(/emergency request submitted/i)).toBeInTheDocument();
      });
    });

    it('should handle file uploads for documentation', async () => {
      const user = userEvent.setup();
      renderComponent();

      const fileInput = screen.getByLabelText(/upload photos/i);
      const testFile = createMockFile('issue.jpg', 'image/jpeg');

      await user.upload(fileInput, testFile);

      await waitFor(() => {
        expect(screen.getByText('issue.jpg')).toBeInTheDocument();
      });
    });

    it('should estimate cost for common issues', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.selectOptions(screen.getByLabelText(/category/i), 'plumbing');
      await user.type(screen.getByLabelText(/description/i), 'leaky faucet repair');

      await waitFor(() => {
        expect(screen.getByText(/estimated cost.*\$150/i)).toBeInTheDocument();
      });
    });
  });

  describe('Edge Cases', () => {
    it('should validate required fields', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.click(screen.getByRole('button', { name: /submit request/i }));

      await waitFor(() => {
        expect(screen.getByText(/title is required/i)).toBeInTheDocument();
        expect(screen.getByText(/description is required/i)).toBeInTheDocument();
        expect(screen.getByText(/category is required/i)).toBeInTheDocument();
      });
    });

    it('should handle maximum description length', async () => {
      const user = userEvent.setup();
      renderComponent();

      const longDescription = 'x'.repeat(1001); // Assuming max length is 1000
      await user.type(screen.getByLabelText(/description/i), longDescription);

      await waitFor(() => {
        expect(screen.getByText(/description is too long/i)).toBeInTheDocument();
      });
    });

    it('should handle file size validation', async () => {
      const user = userEvent.setup();
      renderComponent();

      const fileInput = screen.getByLabelText(/upload photos/i);
      const oversizedFile = new File(['x'.repeat(10 * 1024 * 1024)], 'large.jpg', {
        type: 'image/jpeg'
      });

      await user.upload(fileInput, oversizedFile);

      await waitFor(() => {
        expect(screen.getByText(/file size exceeds maximum/i)).toBeInTheDocument();
      });
    });

    it('should handle invalid file types', async () => {
      const user = userEvent.setup();
      renderComponent();

      const fileInput = screen.getByLabelText(/upload photos/i);
      const invalidFile = new File(['content'], 'document.exe', {
        type: 'application/executable'
      });

      await user.upload(fileInput, invalidFile);

      await waitFor(() => {
        expect(screen.getByText(/file type not allowed/i)).toBeInTheDocument();
      });
    });

    it('should handle tenant availability scheduling', async () => {
      const user = userEvent.setup();
      renderComponent();

      // Check tenant not available
      await user.click(screen.getByLabelText(/tenant not available/i));

      expect(screen.getByLabelText(/preferred contact method/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/best time to contact/i)).toBeInTheDocument();
    });

    it('should handle duplicate request prevention', async () => {
      const user = userEvent.setup();
      renderComponent();

      // Fill form with title similar to existing request
      await user.type(screen.getByLabelText(/request title/i), 'Leaky faucet');
      await user.type(screen.getByLabelText(/description/i), 'Kitchen faucet issue');
      await user.selectOptions(screen.getByLabelText(/unit/i), '1');

      await waitFor(() => {
        expect(screen.getByText(/similar request already exists/i)).toBeInTheDocument();
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle submission failure gracefully', async () => {
      const user = userEvent.setup();
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      renderComponent();

      // Fill and submit form
      await user.type(screen.getByLabelText(/request title/i), 'Test request');
      await user.type(screen.getByLabelText(/description/i), 'Test description');
      await user.selectOptions(screen.getByLabelText(/category/i), 'general');
      
      await user.click(screen.getByRole('button', { name: /submit request/i }));

      await waitFor(() => {
        expect(screen.getByText(/failed to submit request/i)).toBeInTheDocument();
      });

      consoleSpy.mockRestore();
    });

    it('should handle network errors', async () => {
      const user = userEvent.setup();
      renderComponent();

      // Simulate network error
      await user.click(screen.getByRole('button', { name: /submit request/i }));

      await waitFor(() => {
        expect(screen.getByText(/network error.*please try again/i)).toBeInTheDocument();
      });
    });

    it('should handle file upload failures', async () => {
      const user = userEvent.setup();
      renderComponent();

      const fileInput = screen.getByLabelText(/upload photos/i);
      const testFile = createMockFile('issue.jpg', 'image/jpeg');

      await user.upload(fileInput, testFile);

      await waitFor(() => {
        expect(screen.getByText(/failed to upload file/i)).toBeInTheDocument();
      });
    });
  });

  describe('Form Auto-Population', () => {
    it('should auto-populate based on category selection', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.selectOptions(screen.getByLabelText(/category/i), 'hvac');

      await waitFor(() => {
        expect(screen.getByDisplayValue(/air conditioning|heating/i)).toBeInTheDocument();
      });
    });

    it('should suggest common issues based on category', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.selectOptions(screen.getByLabelText(/category/i), 'electrical');

      await waitFor(() => {
        expect(screen.getByText('Common Issues:')).toBeInTheDocument();
        expect(screen.getByText('Outlet not working')).toBeInTheDocument();
        expect(screen.getByText('Light switch issue')).toBeInTheDocument();
      });
    });

    it('should pre-fill tenant information if available', async () => {
      const mockTenant = {
        id: 1,
        name: 'John Doe',
        unit: 101,
        phone: '555-0123',
        email: 'john@example.com',
      };

      renderComponent({ tenantInfo: mockTenant });

      await waitFor(() => {
        expect(screen.getByDisplayValue('John Doe')).toBeInTheDocument();
        expect(screen.getByDisplayValue('Unit 101')).toBeInTheDocument();
      });
    });
  });

  describe('Real-time Validation', () => {
    it('should validate title length in real-time', async () => {
      const user = userEvent.setup();
      renderComponent();

      const titleInput = screen.getByLabelText(/request title/i);
      await user.type(titleInput, 'a');

      await waitFor(() => {
        expect(screen.getByText(/title must be at least 5 characters/i)).toBeInTheDocument();
      });
    });

    it('should show character count for description', async () => {
      const user = userEvent.setup();
      renderComponent();

      const descriptionInput = screen.getByLabelText(/description/i);
      await user.type(descriptionInput, 'Test description');

      await waitFor(() => {
        expect(screen.getByText(/16 \/ 1000 characters/i)).toBeInTheDocument();
      });
    });

    it('should update priority based on keywords', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.type(screen.getByLabelText(/description/i), 'URGENT water leak flooding apartment');

      await waitFor(() => {
        expect(screen.getByDisplayValue('high')).toBeInTheDocument();
      });
    });
  });

  describe('Vendor Assignment', () => {
    it('should suggest preferred vendors based on category', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.selectOptions(screen.getByLabelText(/category/i), 'plumbing');

      await waitFor(() => {
        expect(screen.getByText('Preferred Vendors')).toBeInTheDocument();
        expect(screen.getByText('ABC Plumbing')).toBeInTheDocument();
      });
    });

    it('should allow vendor preference selection', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.selectOptions(screen.getByLabelText(/category/i), 'plumbing');
      await user.click(screen.getByLabelText(/preferred vendor/i));

      expect(screen.getByLabelText(/preferred vendor/i)).toBeChecked();
    });
  });

  describe('Emergency Request Handling', () => {
    it('should show emergency contact information', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.click(screen.getByLabelText(/emergency request/i));

      await waitFor(() => {
        expect(screen.getByText('Emergency Contact')).toBeInTheDocument();
        expect(screen.getByText('24/7 Hotline: 555-EMERGENCY')).toBeInTheDocument();
      });
    });

    it('should require immediate contact information for emergencies', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.click(screen.getByLabelText(/emergency request/i));

      await waitFor(() => {
        expect(screen.getByLabelText(/immediate contact number/i)).toBeRequired();
      });
    });

    it('should show emergency response time estimate', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.click(screen.getByLabelText(/emergency request/i));

      await waitFor(() => {
        expect(screen.getByText(/estimated response time.*2 hours/i)).toBeInTheDocument();
      });
    });
  });

  describe('Accessibility', () => {
    it('should have proper form labels and descriptions', () => {
      renderComponent();

      expect(screen.getByLabelText(/request title/i)).toHaveAccessibleDescription();
      expect(screen.getByLabelText(/description/i)).toHaveAccessibleDescription();
      expect(screen.getByLabelText(/priority/i)).toHaveAccessibleDescription();
    });

    it('should announce form validation errors', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.click(screen.getByRole('button', { name: /submit request/i }));

      await waitFor(() => {
        const errorAlert = screen.getByRole('alert');
        expect(errorAlert).toBeInTheDocument();
        expect(errorAlert).toHaveAttribute('aria-live', 'polite');
      });
    });

    it('should support keyboard navigation', async () => {
      renderComponent();

      const titleInput = screen.getByLabelText(/request title/i);
      titleInput.focus();

      expect(document.activeElement).toBe(titleInput);

      fireEvent.keyDown(titleInput, { key: 'Tab' });

      const descriptionInput = screen.getByLabelText(/description/i);
      expect(document.activeElement).toBe(descriptionInput);
    });

    it('should have proper heading structure', () => {
      renderComponent();

      expect(screen.getByRole('heading', { level: 1, name: /create maintenance request/i })).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 2, name: /request details/i })).toBeInTheDocument();
    });
  });
});