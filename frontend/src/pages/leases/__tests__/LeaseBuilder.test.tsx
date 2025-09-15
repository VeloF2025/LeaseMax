import React from 'react';
import { screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@/test/utils/render';
import {
  createMockLease,
  createMockLeaseTemplate,
  createMockUnit,
  createMockApiResponse,
  createMockError,
} from '@/test/utils/factories';
import LeaseBuilder from '../LeaseBuilder';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useParams: () => ({ id: '1' }),
  };
});

describe('LeaseBuilder', () => {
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
        <LeaseBuilder {...props} />
      </QueryClientProvider>
    );
  };

  describe('Expected Behavior', () => {
    it('should render lease builder interface', async () => {
      const mockTemplate = createMockLeaseTemplate();
      
      renderComponent();

      expect(screen.getByText('Lease Builder')).toBeInTheDocument();
      expect(screen.getByText('Template Selection')).toBeInTheDocument();
      expect(screen.getByText('Lease Terms')).toBeInTheDocument();
      expect(screen.getByText('Custom Clauses')).toBeInTheDocument();
    });

    it('should load available lease templates', async () => {
      const mockTemplates = [
        createMockLeaseTemplate({ id: 1, name: 'Standard Residential' }),
        createMockLeaseTemplate({ id: 2, name: 'Commercial Lease' }),
      ];

      renderComponent();

      await waitFor(() => {
        expect(screen.getByText('Standard Residential')).toBeInTheDocument();
        expect(screen.getByText('Commercial Lease')).toBeInTheDocument();
      });
    });

    it('should allow template selection', async () => {
      const user = userEvent.setup();
      const mockTemplate = createMockLeaseTemplate();

      renderComponent();

      await waitFor(() => {
        const templateCard = screen.getByText(mockTemplate.name);
        expect(templateCard).toBeInTheDocument();
      });

      await user.click(screen.getByText(mockTemplate.name));

      expect(screen.getByText('Template Selected')).toBeInTheDocument();
    });

    it('should populate form fields with template data', async () => {
      const user = userEvent.setup();
      const mockTemplate = createMockLeaseTemplate({
        content: 'This lease agreement is between {{landlord}} and {{tenant}}...',
        clauses: ['pet_policy', 'parking'],
      });

      renderComponent();

      await user.click(screen.getByText(mockTemplate.name));

      await waitFor(() => {
        expect(screen.getByDisplayValue(/this lease agreement/i)).toBeInTheDocument();
        expect(screen.getByText('Pet Policy')).toBeInTheDocument();
        expect(screen.getByText('Parking')).toBeInTheDocument();
      });
    });

    it('should handle lease terms configuration', async () => {
      const user = userEvent.setup();
      renderComponent();

      // Configure basic lease terms
      await user.type(screen.getByLabelText(/rent amount/i), '2500');
      await user.type(screen.getByLabelText(/security deposit/i), '2500');
      await user.selectOptions(screen.getByLabelText(/lease duration/i), '12');

      expect(screen.getByDisplayValue('2500')).toBeInTheDocument();
      expect(screen.getByDisplayValue('12')).toBeInTheDocument();
    });

    it('should generate lease document preview', async () => {
      const user = userEvent.setup();
      renderComponent();

      // Fill required fields
      await user.type(screen.getByLabelText(/rent amount/i), '2500');
      await user.click(screen.getByRole('button', { name: /generate preview/i }));

      await waitFor(() => {
        expect(screen.getByText('Lease Preview')).toBeInTheDocument();
        expect(screen.getByText(/\$2,500/)).toBeInTheDocument();
      });
    });
  });

  describe('Edge Cases', () => {
    it('should validate required lease terms', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.click(screen.getByRole('button', { name: /generate preview/i }));

      await waitFor(() => {
        expect(screen.getByText(/rent amount is required/i)).toBeInTheDocument();
        expect(screen.getByText(/security deposit is required/i)).toBeInTheDocument();
      });
    });

    it('should handle minimum rent amount validation', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.type(screen.getByLabelText(/rent amount/i), '0');
      await user.click(screen.getByRole('button', { name: /generate preview/i }));

      await waitFor(() => {
        expect(screen.getByText(/rent amount must be greater than 0/i)).toBeInTheDocument();
      });
    });

    it('should validate lease start date', async () => {
      const user = userEvent.setup();
      renderComponent();

      // Set start date in the past
      const pastDate = new Date();
      pastDate.setDate(pastDate.getDate() - 30);
      
      await user.type(screen.getByLabelText(/start date/i), pastDate.toISOString().split('T')[0]);

      await waitFor(() => {
        expect(screen.getByText(/start date cannot be in the past/i)).toBeInTheDocument();
      });
    });

    it('should handle end date before start date', async () => {
      const user = userEvent.setup();
      renderComponent();

      const startDate = '2024-06-01';
      const endDate = '2024-05-01';

      await user.type(screen.getByLabelText(/start date/i), startDate);
      await user.type(screen.getByLabelText(/end date/i), endDate);

      await waitFor(() => {
        expect(screen.getByText(/end date must be after start date/i)).toBeInTheDocument();
      });
    });

    it('should handle custom clause addition', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.click(screen.getByRole('button', { name: /add custom clause/i }));
      
      const customClauseInput = screen.getByLabelText(/custom clause/i);
      await user.type(customClauseInput, 'No smoking allowed on the premises');

      expect(screen.getByDisplayValue('No smoking allowed on the premises')).toBeInTheDocument();
    });
  });

  describe('Error Handling', () => {
    it('should handle template loading failure', async () => {
      renderComponent();

      await waitFor(() => {
        expect(screen.getByText(/failed to load templates/i)).toBeInTheDocument();
      });
    });

    it('should handle lease generation failure', async () => {
      const user = userEvent.setup();
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      renderComponent();

      // Fill form and attempt generation
      await user.type(screen.getByLabelText(/rent amount/i), '2500');
      await user.click(screen.getByRole('button', { name: /generate preview/i }));

      await waitFor(() => {
        expect(screen.getByText(/failed to generate lease/i)).toBeInTheDocument();
      });

      consoleSpy.mockRestore();
    });

    it('should handle save operation failure', async () => {
      const user = userEvent.setup();
      renderComponent();

      // Fill form and attempt save
      await user.type(screen.getByLabelText(/rent amount/i), '2500');
      await user.click(screen.getByRole('button', { name: /save draft/i }));

      await waitFor(() => {
        expect(screen.getByText(/failed to save lease/i)).toBeInTheDocument();
      });
    });
  });

  describe('Template Management', () => {
    it('should allow creating custom template from current lease', async () => {
      const user = userEvent.setup();
      renderComponent();

      // Configure lease
      await user.type(screen.getByLabelText(/rent amount/i), '2500');
      await user.type(screen.getByLabelText(/lease title/i), 'Custom Lease');

      await user.click(screen.getByRole('button', { name: /save as template/i }));

      const templateNameInput = screen.getByLabelText(/template name/i);
      await user.type(templateNameInput, 'My Custom Template');
      
      await user.click(screen.getByRole('button', { name: /create template/i }));

      await waitFor(() => {
        expect(screen.getByText(/template created successfully/i)).toBeInTheDocument();
      });
    });

    it('should handle template variable substitution', async () => {
      const user = userEvent.setup();
      const mockTemplate = createMockLeaseTemplate({
        content: 'Rent amount: {{rent_amount}}',
      });

      renderComponent();

      await user.click(screen.getByText(mockTemplate.name));
      await user.type(screen.getByLabelText(/rent amount/i), '2500');
      
      await user.click(screen.getByRole('button', { name: /generate preview/i }));

      await waitFor(() => {
        expect(screen.getByText('Rent amount: $2,500')).toBeInTheDocument();
      });
    });
  });

  describe('Document Export', () => {
    it('should export lease as PDF', async () => {
      const user = userEvent.setup();
      renderComponent();

      // Configure lease
      await user.type(screen.getByLabelText(/rent amount/i), '2500');
      await user.click(screen.getByRole('button', { name: /generate preview/i }));

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /export pdf/i })).toBeInTheDocument();
      });

      await user.click(screen.getByRole('button', { name: /export pdf/i }));

      // Verify download initiated (mock implementation would be needed)
      await waitFor(() => {
        expect(screen.getByText(/generating pdf/i)).toBeInTheDocument();
      });
    });

    it('should export lease as Word document', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.type(screen.getByLabelText(/rent amount/i), '2500');
      await user.click(screen.getByRole('button', { name: /generate preview/i }));

      await user.click(screen.getByRole('button', { name: /export word/i }));

      await waitFor(() => {
        expect(screen.getByText(/generating document/i)).toBeInTheDocument();
      });
    });
  });

  describe('Real-time Validation', () => {
    it('should validate rent amount in real-time', async () => {
      const user = userEvent.setup();
      renderComponent();

      const rentInput = screen.getByLabelText(/rent amount/i);
      await user.type(rentInput, '-100');

      await waitFor(() => {
        expect(screen.getByText(/rent amount must be positive/i)).toBeInTheDocument();
      });
    });

    it('should calculate total monthly payments automatically', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.type(screen.getByLabelText(/rent amount/i), '2000');
      await user.type(screen.getByLabelText(/parking fee/i), '100');
      await user.type(screen.getByLabelText(/pet fee/i), '50');

      await waitFor(() => {
        expect(screen.getByText('Total Monthly: $2,150')).toBeInTheDocument();
      });
    });
  });

  describe('Accessibility', () => {
    it('should have proper heading structure', () => {
      renderComponent();

      expect(screen.getByRole('heading', { level: 1, name: /lease builder/i })).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 2, name: /template selection/i })).toBeInTheDocument();
    });

    it('should provide form field descriptions', () => {
      renderComponent();

      expect(screen.getByLabelText(/rent amount/i)).toHaveAccessibleDescription();
      expect(screen.getByLabelText(/security deposit/i)).toHaveAccessibleDescription();
    });

    it('should announce form validation errors', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.click(screen.getByRole('button', { name: /generate preview/i }));

      await waitFor(() => {
        const errorAlert = screen.getByRole('alert');
        expect(errorAlert).toBeInTheDocument();
        expect(errorAlert).toHaveAttribute('aria-live', 'polite');
      });
    });
  });
});