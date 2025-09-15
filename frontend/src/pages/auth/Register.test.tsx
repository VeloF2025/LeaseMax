import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { render } from '@/test/utils/render';
import { Register } from './Register';
import { authApi } from '@/services/api/authApi';

// Mock the auth API
vi.mock('@/services/api/authApi', () => ({
  authApi: {
    register: vi.fn(),
  },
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

describe('Register Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Component Rendering', () => {
    it('should render registration form with all required fields', () => {
      render(<Register />);

      expect(screen.getByRole('heading', { name: /create account/i })).toBeInTheDocument();
      expect(screen.getByLabelText(/first name/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/last name/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/^password$/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/confirm password/i)).toBeInTheDocument();
      expect(screen.getByRole('combobox', { name: /role/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /create account/i })).toBeInTheDocument();
    });

    it('should render terms and privacy links', () => {
      render(<Register />);

      expect(screen.getByRole('link', { name: /terms of service/i })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /privacy policy/i })).toBeInTheDocument();
    });

    it('should render navigation to login page', () => {
      render(<Register />);

      expect(screen.getByRole('link', { name: /sign in here/i })).toBeInTheDocument();
    });
  });

  describe('Form Validation', () => {
    it('should show required field errors when form is submitted empty', async () => {
      const user = userEvent.setup();
      render(<Register />);

      const submitButton = screen.getByRole('button', { name: /create account/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/first name is required/i)).toBeInTheDocument();
        expect(screen.getByText(/last name is required/i)).toBeInTheDocument();
        expect(screen.getByText(/email is required/i)).toBeInTheDocument();
        expect(screen.getByText(/password is required/i)).toBeInTheDocument();
        expect(screen.getByText(/please confirm your password/i)).toBeInTheDocument();
      });
    });

    it('should validate email format', async () => {
      const user = userEvent.setup();
      render(<Register />);

      const emailInput = screen.getByLabelText(/email address/i);
      await user.type(emailInput, 'invalid-email');
      
      const submitButton = screen.getByRole('button', { name: /create account/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/please enter a valid email address/i)).toBeInTheDocument();
      });
    });

    it('should validate password strength', async () => {
      const user = userEvent.setup();
      render(<Register />);

      const passwordInput = screen.getByLabelText(/^password$/i);
      
      // Test weak password
      await user.type(passwordInput, '123');
      
      const submitButton = screen.getByRole('button', { name: /create account/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/password must be at least 8 characters/i)).toBeInTheDocument();
      });
    });

    it('should validate password confirmation match', async () => {
      const user = userEvent.setup();
      render(<Register />);

      const passwordInput = screen.getByLabelText(/^password$/i);
      const confirmPasswordInput = screen.getByLabelText(/confirm password/i);
      
      await user.type(passwordInput, 'password123');
      await user.type(confirmPasswordInput, 'different123');
      
      const submitButton = screen.getByRole('button', { name: /create account/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/passwords must match/i)).toBeInTheDocument();
      });
    });

    it('should validate name length', async () => {
      const user = userEvent.setup();
      render(<Register />);

      const firstNameInput = screen.getByLabelText(/first name/i);
      await user.type(firstNameInput, 'A'); // Too short
      
      const submitButton = screen.getByRole('button', { name: /create account/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/first name must be at least 2 characters/i)).toBeInTheDocument();
      });
    });

    it('should require terms acceptance', async () => {
      const user = userEvent.setup();
      render(<Register />);

      // Fill out form without accepting terms
      await user.type(screen.getByLabelText(/first name/i), 'John');
      await user.type(screen.getByLabelText(/last name/i), 'Doe');
      await user.type(screen.getByLabelText(/email address/i), 'john@example.com');
      await user.type(screen.getByLabelText(/^password$/i), 'password123');
      await user.type(screen.getByLabelText(/confirm password/i), 'password123');
      
      const submitButton = screen.getByRole('button', { name: /create account/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/you must accept the terms/i)).toBeInTheDocument();
      });
    });
  });

  describe('User Interactions', () => {
    it('should toggle password visibility for both password fields', async () => {
      const user = userEvent.setup();
      render(<Register />);

      const passwordInput = screen.getByLabelText(/^password$/i) as HTMLInputElement;
      const confirmPasswordInput = screen.getByLabelText(/confirm password/i) as HTMLInputElement;
      const toggleButtons = screen.getAllByRole('button', { name: /toggle password visibility/i });

      // Initially passwords should be hidden
      expect(passwordInput.type).toBe('password');
      expect(confirmPasswordInput.type).toBe('password');

      // Toggle first password field
      await user.click(toggleButtons[0]);
      expect(passwordInput.type).toBe('text');
      
      // Toggle second password field
      await user.click(toggleButtons[1]);
      expect(confirmPasswordInput.type).toBe('text');
    });

    it('should handle role selection', async () => {
      const user = userEvent.setup();
      render(<Register />);

      const roleSelect = screen.getByRole('combobox', { name: /role/i });
      await user.click(roleSelect);
      
      // Select property manager role
      const propertyManagerOption = screen.getByRole('option', { name: /property manager/i });
      await user.click(propertyManagerOption);

      expect(roleSelect).toHaveValue('property_manager');
    });

    it('should handle terms acceptance checkbox', async () => {
      const user = userEvent.setup();
      render(<Register />);

      const termsCheckbox = screen.getByRole('checkbox', { name: /i agree to the terms/i }) as HTMLInputElement;

      // Initially unchecked
      expect(termsCheckbox.checked).toBe(false);

      // Click to check
      await user.click(termsCheckbox);
      expect(termsCheckbox.checked).toBe(true);
    });
  });

  describe('Form Submission', () => {
    it('should submit form with valid data', async () => {
      const user = userEvent.setup();
      const mockRegisterResponse = {
        user: {
          id: 1,
          firstName: 'John',
          lastName: 'Doe',
          email: 'john@example.com',
          role: 'property_manager',
        },
        tokens: {
          access: 'access-token',
          refresh: 'refresh-token',
        },
      };

      vi.mocked(authApi.register).mockResolvedValue(mockRegisterResponse);

      render(<Register />);

      // Fill out the form
      await user.type(screen.getByLabelText(/first name/i), 'John');
      await user.type(screen.getByLabelText(/last name/i), 'Doe');
      await user.type(screen.getByLabelText(/email address/i), 'john@example.com');
      await user.type(screen.getByLabelText(/^password$/i), 'password123');
      await user.type(screen.getByLabelText(/confirm password/i), 'password123');
      
      const roleSelect = screen.getByRole('combobox', { name: /role/i });
      await user.click(roleSelect);
      await user.click(screen.getByRole('option', { name: /property manager/i }));
      
      const termsCheckbox = screen.getByRole('checkbox', { name: /i agree to the terms/i });
      await user.click(termsCheckbox);

      const submitButton = screen.getByRole('button', { name: /create account/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(authApi.register).toHaveBeenCalledWith({
          firstName: 'John',
          lastName: 'Doe',
          email: 'john@example.com',
          password: 'password123',
          confirmPassword: 'password123',
          role: 'property_manager',
          acceptTerms: true,
        });
      });

      expect(mockEnqueueSnackbar).toHaveBeenCalledWith(
        'Account created successfully! Please check your email to verify your account.',
        { variant: 'success' }
      );
      expect(mockNavigate).toHaveBeenCalledWith('/auth/login');
    });

    it('should show loading state during submission', async () => {
      const user = userEvent.setup();
      
      // Mock a pending registration
      vi.mocked(authApi.register).mockImplementation(
        () => new Promise(resolve => setTimeout(resolve, 1000))
      );

      render(<Register />);

      // Fill out and submit form
      await user.type(screen.getByLabelText(/first name/i), 'John');
      await user.type(screen.getByLabelText(/last name/i), 'Doe');
      await user.type(screen.getByLabelText(/email address/i), 'john@example.com');
      await user.type(screen.getByLabelText(/^password$/i), 'password123');
      await user.type(screen.getByLabelText(/confirm password/i), 'password123');
      await user.click(screen.getByRole('checkbox', { name: /i agree to the terms/i }));
      
      const submitButton = screen.getByRole('button', { name: /create account/i });
      await user.click(submitButton);

      // Button should show loading state
      await waitFor(() => {
        expect(screen.getByRole('button', { name: /creating account.../i })).toBeInTheDocument();
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
      });
    });

    it('should handle registration errors', async () => {
      const user = userEvent.setup();
      const errorMessage = 'Email already exists';
      
      vi.mocked(authApi.register).mockRejectedValue({
        response: {
          data: {
            error: errorMessage,
            details: {
              email: ['This email is already registered.'],
            },
          },
        },
      });

      render(<Register />);

      // Fill out and submit form
      await user.type(screen.getByLabelText(/first name/i), 'John');
      await user.type(screen.getByLabelText(/last name/i), 'Doe');
      await user.type(screen.getByLabelText(/email address/i), 'john@example.com');
      await user.type(screen.getByLabelText(/^password$/i), 'password123');
      await user.type(screen.getByLabelText(/confirm password/i), 'password123');
      await user.click(screen.getByRole('checkbox', { name: /i agree to the terms/i }));
      
      const submitButton = screen.getByRole('button', { name: /create account/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(mockEnqueueSnackbar).toHaveBeenCalledWith(
          errorMessage,
          { variant: 'error' }
        );
      });

      // Field-specific error should also be shown
      expect(screen.getByText(/this email is already registered/i)).toBeInTheDocument();
    });

    it('should handle network errors', async () => {
      const user = userEvent.setup();
      
      vi.mocked(authApi.register).mockRejectedValue(new Error('Network error'));

      render(<Register />);

      // Fill out and submit form
      await user.type(screen.getByLabelText(/first name/i), 'John');
      await user.type(screen.getByLabelText(/last name/i), 'Doe');
      await user.type(screen.getByLabelText(/email address/i), 'john@example.com');
      await user.type(screen.getByLabelText(/^password$/i), 'password123');
      await user.type(screen.getByLabelText(/confirm password/i), 'password123');
      await user.click(screen.getByRole('checkbox', { name: /i agree to the terms/i }));
      
      const submitButton = screen.getByRole('button', { name: /create account/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(mockEnqueueSnackbar).toHaveBeenCalledWith(
          'Registration failed. Please try again.',
          { variant: 'error' }
        );
      });
    });
  });

  describe('Password Strength Indicator', () => {
    it('should show password strength indicator', async () => {
      const user = userEvent.setup();
      render(<Register />);

      const passwordInput = screen.getByLabelText(/^password$/i);
      
      // Type weak password
      await user.type(passwordInput, '123');
      expect(screen.getByText(/weak/i)).toBeInTheDocument();

      // Type medium password
      await user.clear(passwordInput);
      await user.type(passwordInput, 'password');
      expect(screen.getByText(/medium/i)).toBeInTheDocument();

      // Type strong password
      await user.clear(passwordInput);
      await user.type(passwordInput, 'Password123!');
      expect(screen.getByText(/strong/i)).toBeInTheDocument();
    });

    it('should show password requirements checklist', async () => {
      const user = userEvent.setup();
      render(<Register />);

      const passwordInput = screen.getByLabelText(/^password$/i);
      await user.type(passwordInput, 'Pass1!');

      // Should show requirements checklist
      expect(screen.getByText(/at least 8 characters/i)).toBeInTheDocument();
      expect(screen.getByText(/uppercase letter/i)).toBeInTheDocument();
      expect(screen.getByText(/lowercase letter/i)).toBeInTheDocument();
      expect(screen.getByText(/number/i)).toBeInTheDocument();
      expect(screen.getByText(/special character/i)).toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('should have proper ARIA labels and roles', () => {
      render(<Register />);

      // Form should have proper structure
      expect(screen.getByRole('form')).toBeInTheDocument();
      
      // Input fields should be properly labeled
      expect(screen.getByLabelText(/first name/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/last name/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/^password$/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/confirm password/i)).toBeInTheDocument();
      
      // Role select should be accessible
      expect(screen.getByRole('combobox', { name: /role/i })).toBeInTheDocument();
      
      // Submit button should be accessible
      expect(screen.getByRole('button', { name: /create account/i })).toBeInTheDocument();
    });

    it('should support keyboard navigation', async () => {
      const user = userEvent.setup();
      render(<Register />);

      const firstNameInput = screen.getByLabelText(/first name/i);
      const lastNameInput = screen.getByLabelText(/last name/i);
      const emailInput = screen.getByLabelText(/email address/i);

      // Tab through form elements
      await user.tab();
      expect(firstNameInput).toHaveFocus();
      
      await user.tab();
      expect(lastNameInput).toHaveFocus();
      
      await user.tab();
      expect(emailInput).toHaveFocus();
    });

    it('should announce form errors to screen readers', async () => {
      const user = userEvent.setup();
      render(<Register />);

      const submitButton = screen.getByRole('button', { name: /create account/i });
      await user.click(submitButton);

      await waitFor(() => {
        // Errors should be associated with their inputs
        expect(screen.getByLabelText(/first name/i)).toHaveAttribute('aria-invalid', 'true');
        expect(screen.getByLabelText(/last name/i)).toHaveAttribute('aria-invalid', 'true');
        expect(screen.getByLabelText(/email address/i)).toHaveAttribute('aria-invalid', 'true');
        expect(screen.getByLabelText(/^password$/i)).toHaveAttribute('aria-invalid', 'true');
        expect(screen.getByLabelText(/confirm password/i)).toHaveAttribute('aria-invalid', 'true');
      });
    });
  });

  describe('Edge Cases', () => {
    it('should handle special characters in names', async () => {
      const user = userEvent.setup();
      render(<Register />);

      const firstNameInput = screen.getByLabelText(/first name/i);
      const lastNameInput = screen.getByLabelText(/last name/i);

      // Test special characters that should be allowed
      await user.type(firstNameInput, "Jean-Pierre");
      await user.type(lastNameInput, "O'Connor");

      expect(firstNameInput).toHaveValue("Jean-Pierre");
      expect(lastNameInput).toHaveValue("O'Connor");
    });

    it('should prevent double submission', async () => {
      const user = userEvent.setup();
      let resolvePromise: (value: any) => void;
      const mockPromise = new Promise(resolve => {
        resolvePromise = resolve;
      });

      vi.mocked(authApi.register).mockReturnValue(mockPromise);

      render(<Register />);

      // Fill out form
      await user.type(screen.getByLabelText(/first name/i), 'John');
      await user.type(screen.getByLabelText(/last name/i), 'Doe');
      await user.type(screen.getByLabelText(/email address/i), 'john@example.com');
      await user.type(screen.getByLabelText(/^password$/i), 'password123');
      await user.type(screen.getByLabelText(/confirm password/i), 'password123');
      await user.click(screen.getByRole('checkbox', { name: /i agree to the terms/i }));

      const submitButton = screen.getByRole('button', { name: /create account/i });

      // Try to submit multiple times
      await user.click(submitButton);
      await user.click(submitButton);
      await user.click(submitButton);

      // Should only call API once
      expect(authApi.register).toHaveBeenCalledTimes(1);

      // Resolve the promise to clean up
      resolvePromise!({
        user: { id: 1, email: 'john@example.com' },
        tokens: { access: 'token', refresh: 'refresh' },
      });
    });

    it('should trim whitespace from input fields', async () => {
      const user = userEvent.setup();
      vi.mocked(authApi.register).mockResolvedValue({
        user: { id: 1, email: 'john@example.com' },
        tokens: { access: 'token', refresh: 'refresh' },
      });

      render(<Register />);

      // Type with leading/trailing spaces
      await user.type(screen.getByLabelText(/first name/i), '  John  ');
      await user.type(screen.getByLabelText(/last name/i), '  Doe  ');
      await user.type(screen.getByLabelText(/email address/i), '  john@example.com  ');
      await user.type(screen.getByLabelText(/^password$/i), 'password123');
      await user.type(screen.getByLabelText(/confirm password/i), 'password123');
      await user.click(screen.getByRole('checkbox', { name: /i agree to the terms/i }));

      const submitButton = screen.getByRole('button', { name: /create account/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(authApi.register).toHaveBeenCalledWith({
          firstName: 'John',
          lastName: 'Doe',
          email: 'john@example.com',
          password: 'password123',
          confirmPassword: 'password123',
          role: 'tenant', // default role
          acceptTerms: true,
        });
      });
    });
  });
});