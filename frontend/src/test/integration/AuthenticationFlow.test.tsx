import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { render } from '@/test/utils/render';
import { server } from '@/test/mocks/server';
import { http, HttpResponse } from 'msw';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Login } from '@/pages/auth/Login';
import { Register } from '@/pages/auth/Register';
import { ForgotPassword } from '@/pages/auth/ForgotPassword';
import { ResetPassword } from '@/pages/auth/ResetPassword';
import MainDashboard from '@/pages/dashboard/MainDashboard';

// Mock the store
const mockDispatch = vi.fn();
const mockSelector = vi.fn();

vi.mock('@/store/hooks', () => ({
  useAppDispatch: () => mockDispatch,
  useAppSelector: () => mockSelector(),
}));

vi.mock('@/store/slices/authSlice', () => ({
  loginUser: vi.fn(),
  registerUser: vi.fn(),
  clearError: vi.fn(),
}));

// Mock dashboard components to avoid complex rendering
vi.mock('@/pages/dashboard/MainDashboard', () => ({
  default: () => (
    <div data-testid="main-dashboard">
      <h1>Dashboard</h1>
      <p>Welcome to LeaseMax Dashboard</p>
    </div>
  ),
}));

// Mock other auth pages
vi.mock('@/pages/auth/ForgotPassword', () => ({
  ForgotPassword: () => (
    <div data-testid="forgot-password">
      <h1>Forgot Password</h1>
      <input type="email" placeholder="Enter your email" />
      <button>Send Reset Link</button>
    </div>
  ),
}));

vi.mock('@/pages/auth/ResetPassword', () => ({
  ResetPassword: () => (
    <div data-testid="reset-password">
      <h1>Reset Password</h1>
      <input type="password" placeholder="New password" />
      <input type="password" placeholder="Confirm password" />
      <button>Reset Password</button>
    </div>
  ),
}));

// Test application wrapper
const TestApp: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/auth/login" element={<Login />} />
        <Route path="/auth/register" element={<Register />} />
        <Route path="/auth/forgot-password" element={<ForgotPassword />} />
        <Route path="/auth/reset-password" element={<ResetPassword />} />
        <Route path="/dashboard" element={<MainDashboard />} />
        <Route path="/" element={<Login />} />
      </Routes>
    </BrowserRouter>
  );
};

describe('Authentication Flow Integration Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    
    // Default auth state (not authenticated)
    mockSelector.mockReturnValue({
      isLoading: false,
      error: null,
      isAuthenticated: false,
      user: null,
    });

    // Setup default MSW handlers
    server.use(
      http.post('http://127.0.0.1:8000/api/auth/login/', () => {
        return HttpResponse.json({
          access: 'mock-access-token',
          refresh: 'mock-refresh-token',
          user: {
            id: 1,
            username: 'testuser',
            email: 'test@example.com',
            firstName: 'Test',
            lastName: 'User',
            role: 'property_manager',
            isActive: true,
            dateJoined: '2024-01-01T00:00:00Z',
          },
        });
      }),

      http.post('http://127.0.0.1:8000/api/auth/register/', () => {
        return HttpResponse.json({
          id: 2,
          username: 'newuser',
          email: 'newuser@example.com',
          firstName: 'New',
          lastName: 'User',
          role: 'tenant',
          isActive: false,
          dateJoined: '2024-01-01T00:00:00Z',
        }, { status: 201 });
      }),

      http.post('http://127.0.0.1:8000/api/auth/password/reset/', () => {
        return HttpResponse.json({ message: 'Password reset email sent' });
      }),

      http.post('http://127.0.0.1:8000/api/auth/password/reset/confirm/', () => {
        return HttpResponse.json({ message: 'Password reset successful' });
      })
    );
  });

  afterEach(() => {
    server.resetHandlers();
  });

  describe('Complete Authentication Workflow', () => {
    it('should complete full login workflow successfully', async () => {
      const user = userEvent.setup();
      
      render(<TestApp />);

      // Should start at login page
      expect(screen.getByRole('heading', { name: /sign in/i })).toBeInTheDocument();

      // Fill out login form
      const emailInput = screen.getByLabelText(/email address/i);
      const passwordInput = screen.getByLabelText(/password/i);
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');
      await user.click(submitButton);

      // Should dispatch login action
      await waitFor(() => {
        expect(mockDispatch).toHaveBeenCalled();
      });
    });

    it('should handle login errors and allow retry', async () => {
      const user = userEvent.setup();
      
      // Mock login failure
      server.use(
        http.post('http://127.0.0.1:8000/api/auth/login/', () => {
          return HttpResponse.json(
            { error: 'Invalid credentials' },
            { status: 401 }
          );
        })
      );

      // Mock error state
      mockSelector.mockReturnValue({
        isLoading: false,
        error: 'Invalid credentials',
        isAuthenticated: false,
        user: null,
      });

      render(<TestApp />);

      // Should show error message
      expect(screen.getByText(/invalid credentials/i)).toBeInTheDocument();

      // Clear error and retry
      mockSelector.mockReturnValue({
        isLoading: false,
        error: null,
        isAuthenticated: false,
        user: null,
      });

      const emailInput = screen.getByLabelText(/email address/i);
      const passwordInput = screen.getByLabelText(/password/i);
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      await user.clear(emailInput);
      await user.clear(passwordInput);
      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'correctpassword');
      await user.click(submitButton);

      expect(mockDispatch).toHaveBeenCalled();
    });

    it('should redirect to dashboard after successful login', async () => {
      // Mock successful authentication
      mockSelector.mockReturnValue({
        isLoading: false,
        error: null,
        isAuthenticated: true,
        user: {
          id: 1,
          email: 'test@example.com',
          firstName: 'Test',
          lastName: 'User',
        },
      });

      render(<TestApp />);

      // Should redirect to dashboard automatically
      await waitFor(() => {
        expect(screen.getByTestId('main-dashboard')).toBeInTheDocument();
        expect(screen.getByText(/welcome to leasemax dashboard/i)).toBeInTheDocument();
      });
    });
  });

  describe('Registration Workflow', () => {
    it('should complete registration and redirect to login', async () => {
      const user = userEvent.setup();
      
      render(<TestApp />);

      // Navigate to register page
      const signUpLink = screen.getByRole('link', { name: /sign up here/i });
      await user.click(signUpLink);

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /create account/i })).toBeInTheDocument();
      });

      // Fill out registration form
      const firstNameInput = screen.getByLabelText(/first name/i);
      const lastNameInput = screen.getByLabelText(/last name/i);
      const emailInput = screen.getByLabelText(/email address/i);
      const passwordInput = screen.getByLabelText(/^password$/i);
      const confirmPasswordInput = screen.getByLabelText(/confirm password/i);
      const termsCheckbox = screen.getByRole('checkbox', { name: /i agree to the terms/i });
      const submitButton = screen.getByRole('button', { name: /create account/i });

      await user.type(firstNameInput, 'New');
      await user.type(lastNameInput, 'User');
      await user.type(emailInput, 'newuser@example.com');
      await user.type(passwordInput, 'password123');
      await user.type(confirmPasswordInput, 'password123');
      await user.click(termsCheckbox);
      await user.click(submitButton);

      // Should show success message and redirect
      await waitFor(() => {
        expect(screen.getByText(/account created successfully/i)).toBeInTheDocument();
      });
    });

    it('should handle registration validation errors', async () => {
      const user = userEvent.setup();

      // Mock validation error
      server.use(
        http.post('http://127.0.0.1:8000/api/auth/register/', () => {
          return HttpResponse.json({
            error: 'Validation failed',
            details: {
              email: ['User with this email already exists.'],
            },
          }, { status: 400 });
        })
      );

      render(<TestApp />);

      // Navigate to register page
      const signUpLink = screen.getByRole('link', { name: /sign up here/i });
      await user.click(signUpLink);

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /create account/i })).toBeInTheDocument();
      });

      // Fill form with existing email
      const firstNameInput = screen.getByLabelText(/first name/i);
      const lastNameInput = screen.getByLabelText(/last name/i);
      const emailInput = screen.getByLabelText(/email address/i);
      const passwordInput = screen.getByLabelText(/^password$/i);
      const confirmPasswordInput = screen.getByLabelText(/confirm password/i);
      const termsCheckbox = screen.getByRole('checkbox', { name: /i agree to the terms/i });
      const submitButton = screen.getByRole('button', { name: /create account/i });

      await user.type(firstNameInput, 'New');
      await user.type(lastNameInput, 'User');
      await user.type(emailInput, 'existing@example.com');
      await user.type(passwordInput, 'password123');
      await user.type(confirmPasswordInput, 'password123');
      await user.click(termsCheckbox);
      await user.click(submitButton);

      // Should show field-specific error
      await waitFor(() => {
        expect(screen.getByText(/user with this email already exists/i)).toBeInTheDocument();
      });
    });
  });

  describe('Password Reset Workflow', () => {
    it('should complete forgot password workflow', async () => {
      const user = userEvent.setup();
      
      render(<TestApp />);

      // Navigate to forgot password page
      const forgotPasswordLink = screen.getByRole('link', { name: /forgot password/i });
      await user.click(forgotPasswordLink);

      await waitFor(() => {
        expect(screen.getByTestId('forgot-password')).toBeInTheDocument();
      });

      // Fill email and submit
      const emailInput = screen.getByPlaceholderText(/enter your email/i);
      const submitButton = screen.getByRole('button', { name: /send reset link/i });

      await user.type(emailInput, 'test@example.com');
      await user.click(submitButton);

      // Should show success message
      await waitFor(() => {
        expect(screen.getByText(/password reset email sent/i)).toBeInTheDocument();
      });
    });

    it('should complete password reset confirmation', async () => {
      const user = userEvent.setup();

      // Mock being on reset password page (would come from email link)
      render(
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<ResetPassword />} />
            <Route path="/auth/login" element={<Login />} />
          </Routes>
        </BrowserRouter>
      );

      expect(screen.getByTestId('reset-password')).toBeInTheDocument();

      // Fill new password
      const newPasswordInput = screen.getByPlaceholderText(/new password/i);
      const confirmPasswordInput = screen.getByPlaceholderText(/confirm password/i);
      const resetButton = screen.getByRole('button', { name: /reset password/i });

      await user.type(newPasswordInput, 'newpassword123');
      await user.type(confirmPasswordInput, 'newpassword123');
      await user.click(resetButton);

      // Should show success and redirect
      await waitFor(() => {
        expect(screen.getByText(/password reset successful/i)).toBeInTheDocument();
      });
    });
  });

  describe('Form Validation Integration', () => {
    it('should prevent form submission with validation errors', async () => {
      const user = userEvent.setup();
      
      render(<TestApp />);

      // Try to submit empty login form
      const submitButton = screen.getByRole('button', { name: /sign in/i });
      await user.click(submitButton);

      // Should show validation errors and not call API
      await waitFor(() => {
        expect(screen.getByText(/email is required/i)).toBeInTheDocument();
        expect(screen.getByText(/password is required/i)).toBeInTheDocument();
      });

      // Should not dispatch login action
      expect(mockDispatch).not.toHaveBeenCalled();
    });

    it('should validate email format in real-time', async () => {
      const user = userEvent.setup();
      
      render(<TestApp />);

      const emailInput = screen.getByLabelText(/email address/i);
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      // Type invalid email
      await user.type(emailInput, 'invalid-email');
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/please enter a valid email address/i)).toBeInTheDocument();
      });
    });

    it('should validate password strength during registration', async () => {
      const user = userEvent.setup();
      
      render(<TestApp />);

      // Navigate to register page
      const signUpLink = screen.getByRole('link', { name: /sign up here/i });
      await user.click(signUpLink);

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /create account/i })).toBeInTheDocument();
      });

      const passwordInput = screen.getByLabelText(/^password$/i);
      const submitButton = screen.getByRole('button', { name: /create account/i });

      // Type weak password
      await user.type(passwordInput, '123');
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/password must be at least 8 characters/i)).toBeInTheDocument();
      });
    });

    it('should validate password confirmation match', async () => {
      const user = userEvent.setup();
      
      render(<TestApp />);

      // Navigate to register page
      const signUpLink = screen.getByRole('link', { name: /sign up here/i });
      await user.click(signUpLink);

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /create account/i })).toBeInTheDocument();
      });

      const passwordInput = screen.getByLabelText(/^password$/i);
      const confirmPasswordInput = screen.getByLabelText(/confirm password/i);
      const submitButton = screen.getByRole('button', { name: /create account/i });

      await user.type(passwordInput, 'password123');
      await user.type(confirmPasswordInput, 'different123');
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/passwords must match/i)).toBeInTheDocument();
      });
    });
  });

  describe('Loading States and User Feedback', () => {
    it('should show loading states during authentication', async () => {
      const user = userEvent.setup();
      
      // Mock loading state
      mockSelector.mockReturnValue({
        isLoading: true,
        error: null,
        isAuthenticated: false,
        user: null,
      });

      render(<TestApp />);

      // Should show loading button
      expect(screen.getByRole('button', { name: /signing in.../i })).toBeInTheDocument();
      expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    it('should show success feedback after actions', async () => {
      const user = userEvent.setup();
      
      render(<TestApp />);

      // Navigate to forgot password
      const forgotPasswordLink = screen.getByRole('link', { name: /forgot password/i });
      await user.click(forgotPasswordLink);

      await waitFor(() => {
        expect(screen.getByTestId('forgot-password')).toBeInTheDocument();
      });

      const emailInput = screen.getByPlaceholderText(/enter your email/i);
      const submitButton = screen.getByRole('button', { name: /send reset link/i });

      await user.type(emailInput, 'test@example.com');
      await user.click(submitButton);

      // Should show success feedback
      await waitFor(() => {
        expect(screen.getByText(/password reset email sent/i)).toBeInTheDocument();
      });
    });
  });

  describe('Navigation and Routing', () => {
    it('should navigate between auth pages correctly', async () => {
      const user = userEvent.setup();
      
      render(<TestApp />);

      // Start at login
      expect(screen.getByRole('heading', { name: /sign in/i })).toBeInTheDocument();

      // Go to register
      const signUpLink = screen.getByRole('link', { name: /sign up here/i });
      await user.click(signUpLink);

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /create account/i })).toBeInTheDocument();
      });

      // Go to forgot password
      const forgotPasswordLink = screen.getByRole('link', { name: /forgot password/i });
      await user.click(forgotPasswordLink);

      await waitFor(() => {
        expect(screen.getByTestId('forgot-password')).toBeInTheDocument();
      });
    });

    it('should preserve form state during navigation errors', async () => {
      const user = userEvent.setup();
      
      render(<TestApp />);

      // Fill out some form data
      const emailInput = screen.getByLabelText(/email address/i);
      const passwordInput = screen.getByLabelText(/password/i);

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');

      // Form should maintain values
      expect(emailInput).toHaveValue('test@example.com');
      expect(passwordInput).toHaveValue('password123');
    });
  });

  describe('Error Recovery', () => {
    it('should allow error recovery after network failures', async () => {
      const user = userEvent.setup();
      
      // Mock network error
      server.use(
        http.post('http://127.0.0.1:8000/api/auth/login/', () => {
          return HttpResponse.error();
        })
      );

      render(<TestApp />);

      const emailInput = screen.getByLabelText(/email address/i);
      const passwordInput = screen.getByLabelText(/password/i);
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');
      await user.click(submitButton);

      // Should show error
      await waitFor(() => {
        expect(screen.getByText(/an unexpected error occurred/i)).toBeInTheDocument();
      });

      // Restore network and retry
      server.use(
        http.post('http://127.0.0.1:8000/api/auth/login/', () => {
          return HttpResponse.json({
            access: 'token',
            refresh: 'refresh',
            user: { id: 1, email: 'test@example.com' },
          });
        })
      );

      await user.click(submitButton);

      // Should succeed this time
      expect(mockDispatch).toHaveBeenCalled();
    });
  });

  describe('Accessibility Integration', () => {
    it('should maintain focus management during form submission', async () => {
      const user = userEvent.setup();
      
      render(<TestApp />);

      const emailInput = screen.getByLabelText(/email address/i);
      const passwordInput = screen.getByLabelText(/password/i);
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      // Focus should work correctly
      emailInput.focus();
      expect(emailInput).toHaveFocus();

      await user.tab();
      expect(passwordInput).toHaveFocus();
    });

    it('should announce errors to screen readers', async () => {
      const user = userEvent.setup();
      
      render(<TestApp />);

      const submitButton = screen.getByRole('button', { name: /sign in/i });
      await user.click(submitButton);

      await waitFor(() => {
        // Errors should be associated with inputs
        expect(screen.getByLabelText(/email address/i)).toHaveAttribute('aria-invalid', 'true');
        expect(screen.getByLabelText(/password/i)).toHaveAttribute('aria-invalid', 'true');
      });
    });
  });
});