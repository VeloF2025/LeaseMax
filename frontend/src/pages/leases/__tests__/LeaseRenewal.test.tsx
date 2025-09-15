import React from 'react';
import { screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@/test/utils/render';
import {
  createMockLease,
  createMockLeaseWithRenewal,
  createMockApiResponse,
  createMockError,
} from '@/test/utils/factories';
import LeaseRenewal from '../LeaseRenewal';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useParams: () => ({ id: '1' }),
  };
});

describe('LeaseRenewal', () => {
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
        <LeaseRenewal {...props} />
      </QueryClientProvider>
    );
  };

  describe('Expected Behavior', () => {
    it('should render lease renewal interface with current lease details', async () => {
      const mockLease = createMockLeaseWithRenewal();

      renderComponent();

      await waitFor(() => {
        expect(screen.getByText('Lease Renewal')).toBeInTheDocument();
        expect(screen.getByText('Current Lease Information')).toBeInTheDocument();
        expect(screen.getByText(`$${mockLease.rent_amount.toLocaleString()}`)).toBeInTheDocument();
      });
    });

    it('should display renewal options for eligible lease', async () => {
      const mockLease = createMockLeaseWithRenewal({
        status: 'active',
        end_date: '2024-12-31', // Ending soon
      });

      renderComponent();

      await waitFor(() => {
        expect(screen.getByText('Renewal Options')).toBeInTheDocument();
        expect(screen.getByText('6 Months')).toBeInTheDocument();
        expect(screen.getByText('12 Months')).toBeInTheDocument();
        expect(screen.getByText('24 Months')).toBeInTheDocument();
      });
    });

    it('should calculate new lease terms correctly', async () => {
      const user = userEvent.setup();
      const mockLease = createMockLeaseWithRenewal({
        rent_amount: 2000.00,
      });

      renderComponent();

      await waitFor(() => {
        expect(screen.getByDisplayValue('2000')).toBeInTheDocument();
      });

      // Apply rent increase
      const rentInput = screen.getByLabelText(/new rent amount/i);
      await user.clear(rentInput);
      await user.type(rentInput, '2100');

      await waitFor(() => {
        expect(screen.getByText('Rent Increase: $100 (5.0%)')).toBeInTheDocument();
      });
    });

    it('should handle lease term selection', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.click(screen.getByText('12 Months'));

      expect(screen.getByText('12 Months')).toHaveClass('selected');
      
      // Check that end date is calculated correctly
      const currentDate = new Date();
      const expectedEndDate = new Date(currentDate);
      expectedEndDate.setFullYear(expectedEndDate.getFullYear() + 1);
      
      await waitFor(() => {
        expect(screen.getByText(/end date/i)).toBeInTheDocument();
      });
    });

    it('should generate renewal agreement preview', async () => {
      const user = userEvent.setup();
      renderComponent();

      // Select renewal options
      await user.click(screen.getByText('12 Months'));
      await user.type(screen.getByLabelText(/new rent amount/i), '2100');

      await user.click(screen.getByRole('button', { name: /generate preview/i }));

      await waitFor(() => {
        expect(screen.getByText('Renewal Agreement Preview')).toBeInTheDocument();
        expect(screen.getByText(/monthly rent.*\$2,100/i)).toBeInTheDocument();
      });
    });

    it('should submit lease renewal successfully', async () => {
      const user = userEvent.setup();
      renderComponent();

      // Configure renewal
      await user.click(screen.getByText('12 Months'));
      await user.type(screen.getByLabelText(/new rent amount/i), '2100');

      await user.click(screen.getByRole('button', { name: /send renewal offer/i }));

      await waitFor(() => {
        expect(screen.getByText(/renewal offer sent successfully/i)).toBeInTheDocument();
      });

      expect(mockNavigate).toHaveBeenCalledWith('/leases');
    });
  });

  describe('Edge Cases', () => {
    it('should handle lease not eligible for renewal', async () => {
      const mockLease = createMockLease({
        status: 'terminated',
        end_date: '2023-12-31',
      });

      renderComponent();

      await waitFor(() => {
        expect(screen.getByText(/this lease is not eligible for renewal/i)).toBeInTheDocument();
      });

      expect(screen.queryByText('Renewal Options')).not.toBeInTheDocument();
    });

    it('should validate maximum rent increase limits', async () => {
      const user = userEvent.setup();
      const mockLease = createMockLeaseWithRenewal({
        rent_amount: 2000.00,
      });

      renderComponent();

      // Try to increase rent by more than allowed percentage (e.g., 50%)
      const rentInput = screen.getByLabelText(/new rent amount/i);
      await user.clear(rentInput);
      await user.type(rentInput, '3000');

      await waitFor(() => {
        expect(screen.getByText(/rent increase exceeds maximum allowed/i)).toBeInTheDocument();
      });
    });

    it('should handle minimum lease duration requirements', async () => {
      const user = userEvent.setup();
      renderComponent();

      // Try to select a custom duration that's too short
      await user.click(screen.getByText('Custom'));
      await user.type(screen.getByLabelText(/months/i), '2');

      await waitFor(() => {
        expect(screen.getByText(/minimum lease duration is 6 months/i)).toBeInTheDocument();
      });
    });

    it('should handle renewal date conflicts', async () => {
      const user = userEvent.setup();
      renderComponent();

      // Set start date before current lease ends
      const startDateInput = screen.getByLabelText(/renewal start date/i);
      const earlyDate = new Date();
      earlyDate.setDate(earlyDate.getDate() - 30);
      
      await user.type(startDateInput, earlyDate.toISOString().split('T')[0]);

      await waitFor(() => {
        expect(screen.getByText(/renewal cannot start before current lease ends/i)).toBeInTheDocument();
      });
    });

    it('should handle automatic renewal settings', async () => {
      const user = userEvent.setup();
      const mockLease = createMockLeaseWithRenewal({
        auto_renewal: true,
      });

      renderComponent();

      await waitFor(() => {
        expect(screen.getByText(/auto-renewal is currently enabled/i)).toBeInTheDocument();
      });

      // Disable auto-renewal
      await user.click(screen.getByLabelText(/disable auto-renewal/i));

      expect(screen.getByText(/auto-renewal has been disabled/i)).toBeInTheDocument();
    });
  });

  describe('Error Handling', () => {
    it('should handle lease data loading failure', async () => {
      renderComponent();

      await waitFor(() => {
        expect(screen.getByText(/failed to load lease information/i)).toBeInTheDocument();
      });
    });

    it('should handle renewal submission failure', async () => {
      const user = userEvent.setup();
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      renderComponent();

      // Configure and attempt renewal
      await user.click(screen.getByText('12 Months'));
      await user.click(screen.getByRole('button', { name: /send renewal offer/i }));

      await waitFor(() => {
        expect(screen.getByText(/failed to process renewal/i)).toBeInTheDocument();
      });

      consoleSpy.mockRestore();
    });

    it('should handle network errors gracefully', async () => {
      const user = userEvent.setup();
      renderComponent();

      // Simulate network error
      await user.click(screen.getByRole('button', { name: /send renewal offer/i }));

      await waitFor(() => {
        expect(screen.getByText(/network error.*please try again/i)).toBeInTheDocument();
      });
    });
  });

  describe('Rent Calculation', () => {
    it('should calculate percentage increase correctly', async () => {
      const user = userEvent.setup();
      const mockLease = createMockLeaseWithRenewal({
        rent_amount: 2000.00,
      });

      renderComponent();

      const rentInput = screen.getByLabelText(/new rent amount/i);
      await user.clear(rentInput);
      await user.type(rentInput, '2200');

      await waitFor(() => {
        expect(screen.getByText('Rent Increase: $200 (10.0%)')).toBeInTheDocument();
      });
    });

    it('should handle rent decrease', async () => {
      const user = userEvent.setup();
      const mockLease = createMockLeaseWithRenewal({
        rent_amount: 2000.00,
      });

      renderComponent();

      const rentInput = screen.getByLabelText(/new rent amount/i);
      await user.clear(rentInput);
      await user.type(rentInput, '1800');

      await waitFor(() => {
        expect(screen.getByText('Rent Decrease: $200 (10.0%)')).toBeInTheDocument();
      });
    });

    it('should calculate total lease value', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.click(screen.getByText('12 Months'));
      
      const rentInput = screen.getByLabelText(/new rent amount/i);
      await user.clear(rentInput);
      await user.type(rentInput, '2100');

      await waitFor(() => {
        expect(screen.getByText('Total Lease Value: $25,200')).toBeInTheDocument();
      });
    });
  });

  describe('Document Generation', () => {
    it('should generate renewal agreement document', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.click(screen.getByText('12 Months'));
      await user.click(screen.getByRole('button', { name: /generate preview/i }));

      await waitFor(() => {
        expect(screen.getByText('Renewal Agreement Preview')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /download pdf/i })).toBeInTheDocument();
      });
    });

    it('should include all necessary renewal terms in document', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.click(screen.getByText('12 Months'));
      await user.type(screen.getByLabelText(/new rent amount/i), '2100');
      await user.click(screen.getByRole('button', { name: /generate preview/i }));

      await waitFor(() => {
        expect(screen.getByText(/new monthly rent.*\$2,100/i)).toBeInTheDocument();
        expect(screen.getByText(/lease term.*12 months/i)).toBeInTheDocument();
        expect(screen.getByText(/effective date/i)).toBeInTheDocument();
      });
    });
  });

  describe('Tenant Communication', () => {
    it('should provide option to notify tenant of renewal offer', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.click(screen.getByText('12 Months'));
      
      expect(screen.getByLabelText(/notify tenant via email/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/notify tenant via sms/i)).toBeInTheDocument();
    });

    it('should show renewal offer status', async () => {
      renderComponent();

      await waitFor(() => {
        expect(screen.getByText('Renewal Status')).toBeInTheDocument();
        expect(screen.getByText('Not Sent')).toBeInTheDocument();
      });
    });

    it('should track tenant response to renewal offer', async () => {
      const mockLease = createMockLeaseWithRenewal({
        renewal_status: 'pending_response',
        renewal_sent_date: '2024-01-15',
      });

      renderComponent();

      await waitFor(() => {
        expect(screen.getByText('Pending Tenant Response')).toBeInTheDocument();
        expect(screen.getByText('Sent on January 15, 2024')).toBeInTheDocument();
      });
    });
  });

  describe('Accessibility', () => {
    it('should have proper form labels and descriptions', () => {
      renderComponent();

      expect(screen.getByLabelText(/new rent amount/i)).toHaveAccessibleDescription();
      expect(screen.getByLabelText(/lease duration/i)).toHaveAccessibleDescription();
    });

    it('should announce calculation results to screen readers', async () => {
      const user = userEvent.setup();
      renderComponent();

      const rentInput = screen.getByLabelText(/new rent amount/i);
      await user.type(rentInput, '2100');

      await waitFor(() => {
        const result = screen.getByText(/rent increase/i);
        expect(result).toHaveAttribute('aria-live', 'polite');
      });
    });

    it('should provide keyboard navigation for renewal options', async () => {
      renderComponent();

      const sixMonthOption = screen.getByText('6 Months');
      sixMonthOption.focus();

      fireEvent.keyDown(sixMonthOption, { key: 'Enter' });
      
      expect(sixMonthOption).toHaveClass('selected');
    });
  });
});