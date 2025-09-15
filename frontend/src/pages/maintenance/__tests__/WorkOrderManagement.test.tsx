import React from 'react';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@/test/utils/render';
import {
  createMockWorkOrder,
  createMockVendor,
  createMockMaintenanceRequest,
  createMockApiResponse,
  createMockError,
} from '@/test/utils/factories';
import WorkOrderManagement from '../WorkOrderManagement';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

describe('WorkOrderManagement', () => {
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
        <WorkOrderManagement {...props} />
      </QueryClientProvider>
    );
  };

  describe('Expected Behavior', () => {
    it('should render work order management interface', async () => {
      const mockWorkOrders = [
        createMockWorkOrder({ id: 1, title: 'Fix leaky faucet' }),
        createMockWorkOrder({ id: 2, title: 'Repair AC unit' }),
      ];

      renderComponent();

      await waitFor(() => {
        expect(screen.getByText('Work Order Management')).toBeInTheDocument();
        expect(screen.getByText('Fix leaky faucet')).toBeInTheDocument();
        expect(screen.getByText('Repair AC unit')).toBeInTheDocument();
      });
    });

    it('should display work orders in data grid', async () => {
      const mockWorkOrders = [
        createMockWorkOrder({
          id: 1,
          title: 'Fix leaky faucet',
          status: 'in_progress',
          priority: 'medium',
          estimated_cost: 150.00,
        }),
      ];

      renderComponent();

      await waitFor(() => {
        expect(screen.getByRole('grid')).toBeInTheDocument();
        expect(screen.getByText('Fix leaky faucet')).toBeInTheDocument();
        expect(screen.getByText('In Progress')).toBeInTheDocument();
        expect(screen.getByText('Medium')).toBeInTheDocument();
        expect(screen.getByText('$150.00')).toBeInTheDocument();
      });
    });

    it('should allow filtering work orders by status', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.click(screen.getByLabelText(/filter by status/i));
      await user.click(screen.getByText('In Progress'));

      await waitFor(() => {
        // Should only show in-progress work orders
        expect(screen.queryByText('Completed')).not.toBeInTheDocument();
        expect(screen.getByText('In Progress')).toBeInTheDocument();
      });
    });

    it('should allow creating new work order', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.click(screen.getByRole('button', { name: /create work order/i }));

      expect(screen.getByText('Create Work Order')).toBeInTheDocument();
      expect(screen.getByLabelText(/maintenance request/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/vendor/i)).toBeInTheDocument();
    });

    it('should handle work order status updates', async () => {
      const user = userEvent.setup();
      const mockWorkOrder = createMockWorkOrder({
        id: 1,
        status: 'pending',
        title: 'Fix leaky faucet',
      });

      renderComponent();

      await waitFor(() => {
        expect(screen.getByText('Fix leaky faucet')).toBeInTheDocument();
      });

      // Open work order details
      await user.click(screen.getByText('Fix leaky faucet'));
      
      // Update status
      await user.click(screen.getByRole('button', { name: /update status/i }));
      await user.click(screen.getByText('In Progress'));

      await waitFor(() => {
        expect(screen.getByText(/status updated successfully/i)).toBeInTheDocument();
      });
    });

    it('should display work order timeline', async () => {
      const user = userEvent.setup();
      const mockWorkOrder = createMockWorkOrder({
        id: 1,
        title: 'Fix leaky faucet',
        status: 'in_progress',
        created_at: '2024-01-01T00:00:00Z',
        scheduled_date: '2024-01-05',
      });

      renderComponent();

      await user.click(screen.getByText('Fix leaky faucet'));

      await waitFor(() => {
        expect(screen.getByText('Timeline')).toBeInTheDocument();
        expect(screen.getByText('Work order created')).toBeInTheDocument();
        expect(screen.getByText('Scheduled for Jan 5, 2024')).toBeInTheDocument();
      });
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty work orders list', async () => {
      renderComponent();

      await waitFor(() => {
        expect(screen.getByText('No work orders found')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /create work order/i })).toBeInTheDocument();
      });
    });

    it('should validate work order creation form', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.click(screen.getByRole('button', { name: /create work order/i }));
      await user.click(screen.getByRole('button', { name: /create/i }));

      await waitFor(() => {
        expect(screen.getByText(/maintenance request is required/i)).toBeInTheDocument();
        expect(screen.getByText(/vendor is required/i)).toBeInTheDocument();
      });
    });

    it('should handle cost estimation validation', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.click(screen.getByRole('button', { name: /create work order/i }));
      await user.type(screen.getByLabelText(/estimated cost/i), '-100');

      await waitFor(() => {
        expect(screen.getByText(/cost must be positive/i)).toBeInTheDocument();
      });
    });

    it('should handle scheduling conflicts', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.click(screen.getByRole('button', { name: /create work order/i }));
      
      // Select vendor and date that conflicts
      await user.selectOptions(screen.getByLabelText(/vendor/i), '1');
      
      const pastDate = new Date();
      pastDate.setDate(pastDate.getDate() - 1);
      await user.type(screen.getByLabelText(/scheduled date/i), pastDate.toISOString().split('T')[0]);

      await waitFor(() => {
        expect(screen.getByText(/cannot schedule in the past/i)).toBeInTheDocument();
      });
    });

    it('should handle vendor availability check', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.click(screen.getByRole('button', { name: /create work order/i }));
      await user.selectOptions(screen.getByLabelText(/vendor/i), '1');
      await user.type(screen.getByLabelText(/scheduled date/i), '2024-12-25'); // Holiday

      await waitFor(() => {
        expect(screen.getByText(/vendor may not be available/i)).toBeInTheDocument();
      });
    });

    it('should handle bulk status updates', async () => {
      const user = userEvent.setup();
      renderComponent();

      // Select multiple work orders
      const checkboxes = screen.getAllByRole('checkbox');
      await user.click(checkboxes[1]); // First work order
      await user.click(checkboxes[2]); // Second work order

      await user.click(screen.getByRole('button', { name: /bulk actions/i }));
      await user.click(screen.getByText('Mark as Complete'));

      await waitFor(() => {
        expect(screen.getByText(/2 work orders updated/i)).toBeInTheDocument();
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle work orders loading failure', async () => {
      renderComponent();

      await waitFor(() => {
        expect(screen.getByText(/failed to load work orders/i)).toBeInTheDocument();
      });
    });

    it('should handle work order creation failure', async () => {
      const user = userEvent.setup();
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      renderComponent();

      await user.click(screen.getByRole('button', { name: /create work order/i }));
      
      // Fill form
      await user.selectOptions(screen.getByLabelText(/maintenance request/i), '1');
      await user.selectOptions(screen.getByLabelText(/vendor/i), '1');
      
      await user.click(screen.getByRole('button', { name: /create/i }));

      await waitFor(() => {
        expect(screen.getByText(/failed to create work order/i)).toBeInTheDocument();
      });

      consoleSpy.mockRestore();
    });

    it('should handle status update failures', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.click(screen.getByText('Fix leaky faucet'));
      await user.click(screen.getByRole('button', { name: /update status/i }));
      await user.click(screen.getByText('Completed'));

      await waitFor(() => {
        expect(screen.getByText(/failed to update status/i)).toBeInTheDocument();
      });
    });
  });

  describe('Vendor Management Integration', () => {
    it('should display vendor information in work order details', async () => {
      const user = userEvent.setup();
      const mockVendor = createMockVendor({
        id: 1,
        name: 'ABC Plumbing',
        phone: '555-0123',
        rating: 4.5,
      });

      renderComponent();

      await user.click(screen.getByText('Fix leaky faucet'));

      await waitFor(() => {
        expect(screen.getByText('ABC Plumbing')).toBeInTheDocument();
        expect(screen.getByText('555-0123')).toBeInTheDocument();
        expect(screen.getByText('4.5')).toBeInTheDocument();
      });
    });

    it('should allow vendor communication from work order', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.click(screen.getByText('Fix leaky faucet'));
      await user.click(screen.getByRole('button', { name: /contact vendor/i }));

      expect(screen.getByText('Contact ABC Plumbing')).toBeInTheDocument();
      expect(screen.getByLabelText(/message/i)).toBeInTheDocument();
    });

    it('should track vendor performance metrics', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.click(screen.getByText('Fix leaky faucet'));

      await waitFor(() => {
        expect(screen.getByText('Vendor Performance')).toBeInTheDocument();
        expect(screen.getByText('Completion Rate: 95%')).toBeInTheDocument();
        expect(screen.getByText('Avg Response Time: 2 hours')).toBeInTheDocument();
      });
    });
  });

  describe('Cost Management', () => {
    it('should track actual vs estimated costs', async () => {
      const user = userEvent.setup();
      const mockWorkOrder = createMockWorkOrder({
        estimated_cost: 150.00,
        actual_cost: 175.00,
        status: 'completed',
      });

      renderComponent();

      await user.click(screen.getByText('Fix leaky faucet'));

      await waitFor(() => {
        expect(screen.getByText('Estimated: $150.00')).toBeInTheDocument();
        expect(screen.getByText('Actual: $175.00')).toBeInTheDocument();
        expect(screen.getByText('Over Budget: $25.00 (16.7%)')).toBeInTheDocument();
      });
    });

    it('should allow cost updates during work order', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.click(screen.getByText('Fix leaky faucet'));
      await user.click(screen.getByRole('button', { name: /update cost/i }));
      
      await user.type(screen.getByLabelText(/actual cost/i), '175');
      await user.type(screen.getByLabelText(/cost notes/i), 'Additional parts required');
      
      await user.click(screen.getByRole('button', { name: /update/i }));

      await waitFor(() => {
        expect(screen.getByText(/cost updated successfully/i)).toBeInTheDocument();
      });
    });

    it('should handle cost approval workflow', async () => {
      const user = userEvent.setup();
      const mockWorkOrder = createMockWorkOrder({
        estimated_cost: 150.00,
        actual_cost: 500.00, // Significant increase
        status: 'pending_approval',
      });

      renderComponent();

      await user.click(screen.getByText('Fix leaky faucet'));

      await waitFor(() => {
        expect(screen.getByText('Pending Cost Approval')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /approve cost/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /reject cost/i })).toBeInTheDocument();
      });
    });
  });

  describe('Scheduling and Timeline', () => {
    it('should display work order schedule calendar', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.click(screen.getByRole('button', { name: /calendar view/i }));

      await waitFor(() => {
        expect(screen.getByText('January 2024')).toBeInTheDocument();
        expect(screen.getByText('Fix leaky faucet')).toBeInTheDocument();
      });
    });

    it('should allow rescheduling work orders', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.click(screen.getByText('Fix leaky faucet'));
      await user.click(screen.getByRole('button', { name: /reschedule/i }));

      const newDate = '2024-01-10';
      await user.type(screen.getByLabelText(/new date/i), newDate);
      await user.click(screen.getByRole('button', { name: /confirm reschedule/i }));

      await waitFor(() => {
        expect(screen.getByText(/work order rescheduled/i)).toBeInTheDocument();
      });
    });

    it('should handle work order dependencies', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.click(screen.getByRole('button', { name: /create work order/i }));
      
      // Select a maintenance request that depends on another work order
      await user.selectOptions(screen.getByLabelText(/maintenance request/i), '1');

      await waitFor(() => {
        expect(screen.getByText(/depends on work order #123/i)).toBeInTheDocument();
        expect(screen.getByText(/cannot schedule until dependency completes/i)).toBeInTheDocument();
      });
    });
  });

  describe('Reporting and Analytics', () => {
    it('should display work order completion metrics', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.click(screen.getByRole('button', { name: /analytics/i }));

      await waitFor(() => {
        expect(screen.getByText('Completion Rate: 85%')).toBeInTheDocument();
        expect(screen.getByText('Avg Completion Time: 3 days')).toBeInTheDocument();
        expect(screen.getByText('Total Work Orders: 24')).toBeInTheDocument();
      });
    });

    it('should export work order reports', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.click(screen.getByRole('button', { name: /export/i }));
      await user.click(screen.getByText('Excel Report'));

      await waitFor(() => {
        expect(screen.getByText(/generating report/i)).toBeInTheDocument();
      });
    });
  });

  describe('Real-time Updates', () => {
    it('should update work order status in real-time', async () => {
      renderComponent();

      // Simulate WebSocket update
      const mockUpdate = {
        type: 'work_order_updated',
        data: { id: 1, status: 'completed' },
      };

      // Trigger real-time update (this would normally come via WebSocket)
      window.dispatchEvent(new CustomEvent('work_order_update', { detail: mockUpdate }));

      await waitFor(() => {
        expect(screen.getByText('Completed')).toBeInTheDocument();
      });
    });

    it('should show live vendor location updates', async () => {
      renderComponent();

      // Simulate vendor location update
      const mockLocationUpdate = {
        workOrderId: 1,
        vendorLocation: { lat: 40.7128, lng: -74.0060 },
        estimatedArrival: '15 minutes',
      };

      window.dispatchEvent(new CustomEvent('vendor_location_update', { detail: mockLocationUpdate }));

      await waitFor(() => {
        expect(screen.getByText('Vendor ETA: 15 minutes')).toBeInTheDocument();
      });
    });
  });

  describe('Accessibility', () => {
    it('should have proper table headers and row labels', () => {
      renderComponent();

      expect(screen.getByRole('columnheader', { name: /title/i })).toBeInTheDocument();
      expect(screen.getByRole('columnheader', { name: /status/i })).toBeInTheDocument();
      expect(screen.getByRole('columnheader', { name: /priority/i })).toBeInTheDocument();
    });

    it('should support keyboard navigation in data grid', async () => {
      renderComponent();

      const firstRow = screen.getAllByRole('row')[1]; // Skip header row
      firstRow.focus();

      expect(document.activeElement).toBe(firstRow);
    });

    it('should announce status changes to screen readers', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.click(screen.getByText('Fix leaky faucet'));
      await user.click(screen.getByRole('button', { name: /update status/i }));
      await user.click(screen.getByText('Completed'));

      await waitFor(() => {
        const announcement = screen.getByRole('status');
        expect(announcement).toHaveTextContent(/status updated/i);
        expect(announcement).toHaveAttribute('aria-live', 'polite');
      });
    });
  });
});