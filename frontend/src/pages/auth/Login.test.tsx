import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { render } from '@/test/utils/render';
import { Login } from './Login';
import * as authSlice from '@/store/slices/authSlice';
import { BrowserRouter } from 'react-router-dom';

// Mock the store hooks
vi.mock('@/store/hooks', () => ({
  useAppDispatch: () => vi.fn(),
  useAppSelector: vi.fn(() => ({
    isLoading: false,
    error: null,
    isAuthenticated: false,
  })),
}));

// Mock the auth slice
vi.mock('@/store/slices/authSlice', () => ({
  loginUser: vi.fn(),
  clearError: vi.fn(),
}));

// Mock react-router-dom
const mockNavigate = vi.fn();
const mockLocation = { state: null };
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useLocation: () => mockLocation,
  };
});

// Mock notistack
const mockEnqueueSnackbar = vi.fn();
vi.mock('notistack', () => ({
  useSnackbar: () => ({
    enqueueSnackbar: mockEnqueueSnackbar,
  }),
}));

describe('Login Component', () => {
  const mockDispatch = vi.fn();
  
  beforeEach(() => {
    vi.clearAllMocks();
    // Mock useAppDispatch to return our mock function
    const { useAppDispatch } = await import('@/store/hooks');
    vi.mocked(useAppDispatch).mockReturnValue(mockDispatch);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Component Rendering', () => {
    it('should render login form with all required fields', () => {
      render(<Login />);

      expect(screen.getByRole('heading', { name: /leasemax/i })).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: /sign in/i })).toBeInTheDocument();
      
      expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
      expect(screen.getByRole('checkbox', { name: /remember me/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
    });

    it('should render social login buttons', () => {
      render(<Login />);

      expect(screen.getByRole('button', { name: /google/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /microsoft/i })).toBeInTheDocument();
    });

    it('should render navigation links', () => {
      render(<Login />);

      expect(screen.getByRole('link', { name: /forgot password/i })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /sign up here/i })).toBeInTheDocument();
    });

    it('should display branding and features', () => {
      render(<Login />);

      expect(screen.getByText(/secure & reliable/i)).toBeInTheDocument();
      expect(screen.getByText(/enterprise-grade security/i)).toBeInTheDocument();
      expect(screen.getByText(/property management/i)).toBeInTheDocument();
      expect(screen.getByText(/complete solution for modern landlords/i)).toBeInTheDocument();
    });
  });

  describe('Form Validation', () => {
    it('should show required field errors when form is submitted empty', async () => {
      const user = userEvent.setup();
      render(<Login />);

      const submitButton = screen.getByRole('button', { name: /sign in/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/email is required/i)).toBeInTheDocument();
        expect(screen.getByText(/password is required/i)).toBeInTheDocument();
      });
    });

    it('should show email validation error for invalid email', async () => {
      const user = userEvent.setup();
      render(<Login />);

      const emailInput = screen.getByLabelText(/email address/i);
      await user.type(emailInput, 'invalid-email');
      
      const submitButton = screen.getByRole('button', { name: /sign in/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/please enter a valid email address/i)).toBeInTheDocument();
      });
    });

    it('should show password length validation error', async () => {
      const user = userEvent.setup();
      render(<Login />);

      const passwordInput = screen.getByLabelText(/password/i);
      await user.type(passwordInput, '123');
      
      const submitButton = screen.getByRole('button', { name: /sign in/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/password must be at least 6 characters/i)).toBeInTheDocument();
      });
    });

    it('should validate form with correct inputs', async () => {
      const user = userEvent.setup();
      render(<Login />);

      const emailInput = screen.getByLabelText(/email address/i);
      const passwordInput = screen.getByLabelText(/password/i);

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');

      // Should not show any validation errors
      expect(screen.queryByText(/email is required/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/password is required/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/please enter a valid email address/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/password must be at least 6 characters/i)).not.toBeInTheDocument();
    });
  });

  describe('User Interactions', () => {
    it('should toggle password visibility', async () => {
      const user = userEvent.setup();
      render(<Login />);

      const passwordInput = screen.getByLabelText(/password/i) as HTMLInputElement;
      const toggleButton = screen.getByRole('button', { name: /toggle password visibility/i });

      // Initially password should be hidden
      expect(passwordInput.type).toBe('password');

      // Click to show password
      await user.click(toggleButton);
      expect(passwordInput.type).toBe('text');

      // Click to hide password again
      await user.click(toggleButton);
      expect(passwordInput.type).toBe('password');
    });

    it('should handle remember me checkbox', async () => {
      const user = userEvent.setup();
      render(<Login />);

      const rememberMeCheckbox = screen.getByRole('checkbox', { name: /remember me/i }) as HTMLInputElement;

      // Initially unchecked
      expect(rememberMeCheckbox.checked).toBe(false);

      // Click to check
      await user.click(rememberMeCheckbox);
      expect(rememberMeCheckbox.checked).toBe(true);

      // Click to uncheck
      await user.click(rememberMeCheckbox);
      expect(rememberMeCheckbox.checked).toBe(false);
    });

    it('should clear search input when clear button is clicked', async () => {
      const user = userEvent.setup();
      render(<Login />);

      const emailInput = screen.getByLabelText(/email address/i) as HTMLInputElement;
      
      // Type in email field
      await user.type(emailInput, 'test@example.com');
      expect(emailInput.value).toBe('test@example.com');

      // Clear the field
      await user.clear(emailInput);
      expect(emailInput.value).toBe('');
    });
  });

  describe('Form Submission', () => {
    it('should dispatch login action with correct data on form submission', async () => {
      const user = userEvent.setup();
      const mockLoginUser = vi.fn().mockResolvedValue({ type: 'auth/loginUser/fulfilled' });
      vi.mocked(authSlice.loginUser).mockReturnValue(mockLoginUser as any);
      
      render(<Login />);

      const emailInput = screen.getByLabelText(/email address/i);
      const passwordInput = screen.getByLabelText(/password/i);
      const rememberMeCheckbox = screen.getByRole('checkbox', { name: /remember me/i });
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');
      await user.click(rememberMeCheckbox);
      await user.click(submitButton);

      await waitFor(() => {
        expect(mockDispatch).toHaveBeenCalledWith(mockLoginUser);
      });

      expect(authSlice.loginUser).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: 'password123',
        remember_me: true,
      });
    });

    it('should show loading state during form submission', async () => {
      const user = userEvent.setup();
      const { useAppSelector } = await import('@/store/hooks');
      vi.mocked(useAppSelector).mockReturnValue({
        isLoading: true,
        error: null,
        isAuthenticated: false,
      });

      render(<Login />);

      const submitButton = screen.getByRole('button', { name: /signing in.../i });
      expect(submitButton).toBeDisabled();
      expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    it('should display error message when login fails', async () => {
      const { useAppSelector } = await import('@/store/hooks');
      vi.mocked(useAppSelector).mockReturnValue({
        isLoading: false,
        error: 'Invalid credentials',
        isAuthenticated: false,
      });

      render(<Login />);

      expect(screen.getByText(/invalid credentials/i)).toBeInTheDocument();
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });
  });

  describe('Social Login', () => {
    it('should handle Google login attempt', async () => {
      const user = userEvent.setup();
      render(<Login />);

      const googleButton = screen.getByRole('button', { name: /google/i });
      await user.click(googleButton);

      await waitFor(() => {
        expect(mockEnqueueSnackbar).toHaveBeenCalledWith(
          'google login will be available soon',
          { variant: 'info' }
        );
      });
    });

    it('should handle Microsoft login attempt', async () => {
      const user = userEvent.setup();
      render(<Login />);

      const microsoftButton = screen.getByRole('button', { name: /microsoft/i });
      await user.click(microsoftButton);

      await waitFor(() => {
        expect(mockEnqueueSnackbar).toHaveBeenCalledWith(
          'microsoft login will be available soon',
          { variant: 'info' }
        );
      });
    });

    it('should show loading state for social login', async () => {
      const user = userEvent.setup();
      render(<Login />);

      const googleButton = screen.getByRole('button', { name: /google/i });
      
      // Click and check for loading state (this is tricky to test due to async nature)
      await user.click(googleButton);
      
      // The button should be disabled during loading
      expect(googleButton).toBeDisabled();
    });
  });

  describe('Navigation and Redirects', () => {
    it('should redirect to dashboard when already authenticated', async () => {
      const { useAppSelector } = await import('@/store/hooks');
      vi.mocked(useAppSelector).mockReturnValue({
        isLoading: false,
        error: null,
        isAuthenticated: true,
      });

      render(<Login />);

      await waitFor(() => {
        expect(mockNavigate).toHaveBeenCalledWith('/dashboard', { replace: true });
      });
    });

    it('should redirect to intended page after successful login', async () => {
      const mockLocationWithState = { 
        state: { from: { pathname: '/properties' } } 
      };
      
      vi.mocked(require('react-router-dom').useLocation).mockReturnValue(mockLocationWithState);

      const { useAppSelector } = await import('@/store/hooks');
      vi.mocked(useAppSelector).mockReturnValue({
        isLoading: false,
        error: null,
        isAuthenticated: true,
      });

      render(<Login />);

      await waitFor(() => {
        expect(mockNavigate).toHaveBeenCalledWith('/properties', { replace: true });
      });
    });

    it('should clear auth errors on component mount', () => {
      render(<Login />);
      
      expect(mockDispatch).toHaveBeenCalledWith(authSlice.clearError());
    });
  });

  describe('Accessibility', () => {
    it('should have proper ARIA labels and roles', () => {
      render(<Login />);

      // Form should have proper structure
      expect(screen.getByRole('main')).toBeInTheDocument();
      expect(screen.getByRole('form')).toBeInTheDocument();
      
      // Input fields should be properly labeled
      expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
      
      // Buttons should be accessible
      expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /toggle password visibility/i })).toBeInTheDocument();
    });

    it('should support keyboard navigation', async () => {
      const user = userEvent.setup();
      render(<Login />);

      const emailInput = screen.getByLabelText(/email address/i);
      const passwordInput = screen.getByLabelText(/password/i);
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      // Tab through form elements
      await user.tab();
      expect(emailInput).toHaveFocus();
      
      await user.tab();
      expect(passwordInput).toHaveFocus();
      
      // Continue tabbing to reach submit button
      await user.tab(); // Remember me checkbox
      await user.tab(); // Forgot password link
      await user.tab(); // Submit button or next focusable element
    });

    it('should announce form errors to screen readers', async () => {
      const user = userEvent.setup();
      render(<Login />);

      const submitButton = screen.getByRole('button', { name: /sign in/i });
      await user.click(submitButton);

      await waitFor(() => {
        const emailError = screen.getByText(/email is required/i);
        const passwordError = screen.getByText(/password is required/i);
        
        expect(emailError).toBeInTheDocument();
        expect(passwordError).toBeInTheDocument();
        
        // Errors should be associated with their inputs
        expect(screen.getByLabelText(/email address/i)).toHaveAttribute('aria-invalid', 'true');
        expect(screen.getByLabelText(/password/i)).toHaveAttribute('aria-invalid', 'true');
      });
    });
  });

  describe('Edge Cases', () => {
    it('should handle network errors gracefully', async () => {
      const user = userEvent.setup();
      const mockLoginUser = vi.fn().mockRejectedValue(new Error('Network error'));
      vi.mocked(authSlice.loginUser).mockReturnValue(mockLoginUser as any);
      
      render(<Login />);

      const emailInput = screen.getByLabelText(/email address/i);
      const passwordInput = screen.getByLabelText(/password/i);
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');
      await user.click(submitButton);

      await waitFor(() => {
        expect(mockEnqueueSnackbar).toHaveBeenCalledWith(
          'An unexpected error occurred. Please try again.',
          { variant: 'error' }
        );
      });
    });

    it('should handle special characters in email and password', async () => {
      const user = userEvent.setup();
      render(<Login />);

      const emailInput = screen.getByLabelText(/email address/i);
      const passwordInput = screen.getByLabelText(/password/i);

      // Test special characters
      await user.type(emailInput, 'test+special@example-domain.com');
      await user.type(passwordInput, 'P@ssw0rd!#$%');

      expect(emailInput).toHaveValue('test+special@example-domain.com');
      expect(passwordInput).toHaveValue('P@ssw0rd!#$%');
    });

    it('should prevent double submission', async () => {
      const user = userEvent.setup();
      const mockLoginUser = vi.fn().mockReturnValue({ type: 'auth/loginUser/pending' });
      vi.mocked(authSlice.loginUser).mockReturnValue(mockLoginUser as any);
      
      render(<Login />);

      const emailInput = screen.getByLabelText(/email address/i);
      const passwordInput = screen.getByLabelText(/password/i);
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');

      // Submit form multiple times quickly
      await user.click(submitButton);
      await user.click(submitButton);
      await user.click(submitButton);

      // Should only dispatch once
      expect(mockDispatch).toHaveBeenCalledTimes(2); // Once for clearError, once for login
    });
  });
});