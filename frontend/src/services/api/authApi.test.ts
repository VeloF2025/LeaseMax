import { describe, it, expect, beforeEach, afterEach, afterAll, beforeAll } from 'vitest';
import { server } from '@/test/mocks/server';
import { http, HttpResponse } from 'msw';
import { authApi } from './authApi';
import type { LoginCredentials, RegisterData, User, AuthTokens } from '@/types';

// Test data
const mockUser: User = {
  id: 1,
  email: 'test@example.com',
  username: 'testuser',
  firstName: 'Test',
  lastName: 'User',
  role: 'property_manager',
  isActive: true,
  dateJoined: '2024-01-01T00:00:00Z',
  lastLogin: '2024-01-15T10:30:00Z',
  tenant: {
    id: 1,
    name: 'Test Tenant',
    slug: 'test-tenant',
    isActive: true,
    createdAt: '2024-01-01T00:00:00Z',
  },
};

const mockTokens: AuthTokens = {
  access: 'mock-access-token',
  refresh: 'mock-refresh-token',
};

const mockLoginCredentials: LoginCredentials = {
  email: 'test@example.com',
  password: 'password123',
  remember_me: false,
};

const mockRegisterData: RegisterData = {
  email: 'newuser@example.com',
  username: 'newuser',
  password: 'password123',
  firstName: 'New',
  lastName: 'User',
  role: 'tenant',
};

describe('Auth API Service', () => {
  beforeAll(() => {
    server.listen({ onUnhandledRequest: 'error' });
  });

  afterEach(() => {
    server.resetHandlers();
  });

  afterAll(() => {
    server.close();
  });

  describe('login', () => {
    it('should successfully login with valid credentials', async () => {
      const response = await authApi.login(mockLoginCredentials);

      expect(response).toEqual({
        user: expect.objectContaining({
          id: 1,
          email: 'test@example.com',
          username: 'testuser',
          role: 'property_manager',
        }),
        tokens: {
          access: 'mock-access-token',
          refresh: 'mock-refresh-token',
        },
      });
    });

    it('should handle login failure with invalid credentials', async () => {
      server.use(
        http.post('http://127.0.0.1:8000/api/auth/login/', () => {
          return HttpResponse.json(
            { error: 'Invalid credentials' },
            { status: 401 }
          );
        })
      );

      await expect(authApi.login({
        email: 'invalid@example.com',
        password: 'wrongpassword',
        remember_me: false,
      })).rejects.toThrow();
    });

    it('should handle network errors', async () => {
      server.use(
        http.post('http://127.0.0.1:8000/api/auth/login/', () => {
          return HttpResponse.error();
        })
      );

      await expect(authApi.login(mockLoginCredentials)).rejects.toThrow();
    });

    it('should send remember_me flag correctly', async () => {
      let requestBody: any;

      server.use(
        http.post('http://127.0.0.1:8000/api/auth/login/', async ({ request }) => {
          requestBody = await request.json();
          return HttpResponse.json({
            user: mockUser,
            tokens: mockTokens,
          });
        })
      );

      await authApi.login({
        ...mockLoginCredentials,
        remember_me: true,
      });

      expect(requestBody).toEqual({
        email: 'test@example.com',
        password: 'password123',
        remember_me: true,
      });
    });
  });

  describe('register', () => {
    it('should successfully register a new user', async () => {
      server.use(
        http.post('http://127.0.0.1:8000/api/auth/register/', () => {
          return HttpResponse.json({
            user: { ...mockUser, email: 'newuser@example.com', username: 'newuser' },
            tokens: mockTokens,
          }, { status: 201 });
        })
      );

      const response = await authApi.register(mockRegisterData);

      expect(response).toEqual({
        user: expect.objectContaining({
          email: 'newuser@example.com',
          username: 'newuser',
        }),
        tokens: mockTokens,
      });
    });

    it('should handle registration failure with existing email', async () => {
      server.use(
        http.post('http://127.0.0.1:8000/api/auth/register/', () => {
          return HttpResponse.json(
            { 
              error: 'Email already exists',
              details: {
                email: ['User with this email already exists.']
              }
            },
            { status: 400 }
          );
        })
      );

      await expect(authApi.register(mockRegisterData)).rejects.toThrow();
    });

    it('should handle validation errors', async () => {
      server.use(
        http.post('http://127.0.0.1:8000/api/auth/register/', () => {
          return HttpResponse.json(
            {
              error: 'Validation failed',
              details: {
                email: ['Enter a valid email address.'],
                password: ['Password must be at least 8 characters long.']
              }
            },
            { status: 400 }
          );
        })
      );

      await expect(authApi.register({
        ...mockRegisterData,
        email: 'invalid-email',
        password: '123',
      })).rejects.toThrow();
    });
  });

  describe('refreshToken', () => {
    it('should successfully refresh access token', async () => {
      server.use(
        http.post('http://127.0.0.1:8000/api/auth/token/refresh/', () => {
          return HttpResponse.json({
            tokens: {
              access: 'new-access-token',
              refresh: 'mock-refresh-token',
            },
          });
        })
      );

      const response = await authApi.refreshToken('mock-refresh-token');

      expect(response).toEqual({
        tokens: {
          access: 'new-access-token',
          refresh: 'mock-refresh-token',
        },
      });
    });

    it('should handle invalid refresh token', async () => {
      server.use(
        http.post('http://127.0.0.1:8000/api/auth/token/refresh/', () => {
          return HttpResponse.json(
            { error: 'Invalid refresh token' },
            { status: 401 }
          );
        })
      );

      await expect(authApi.refreshToken('invalid-token')).rejects.toThrow();
    });
  });

  describe('getCurrentUser', () => {
    it('should successfully get current user profile', async () => {
      server.use(
        http.get('http://127.0.0.1:8000/api/auth/me/', () => {
          return HttpResponse.json(mockUser);
        })
      );

      const response = await authApi.getCurrentUser();

      expect(response).toEqual(mockUser);
    });

    it('should handle unauthorized request', async () => {
      server.use(
        http.get('http://127.0.0.1:8000/api/auth/me/', () => {
          return HttpResponse.json(
            { error: 'Authentication required' },
            { status: 401 }
          );
        })
      );

      await expect(authApi.getCurrentUser()).rejects.toThrow();
    });
  });

  describe('logout', () => {
    it('should successfully logout user', async () => {
      server.use(
        http.post('http://127.0.0.1:8000/api/auth/logout/', () => {
          return HttpResponse.json({ message: 'Logged out successfully' });
        })
      );

      await expect(authApi.logout('mock-refresh-token')).resolves.toBeUndefined();
    });

    it('should handle logout errors gracefully', async () => {
      server.use(
        http.post('http://127.0.0.1:8000/api/auth/logout/', () => {
          return HttpResponse.json(
            { error: 'Invalid token' },
            { status: 400 }
          );
        })
      );

      await expect(authApi.logout('invalid-token')).rejects.toThrow();
    });
  });

  describe('verifyEmail', () => {
    it('should successfully verify email', async () => {
      server.use(
        http.post('http://127.0.0.1:8000/api/auth/verify-email/', () => {
          return HttpResponse.json({ message: 'Email verified successfully' });
        })
      );

      await expect(authApi.verifyEmail('valid-token')).resolves.toBeUndefined();
    });

    it('should handle invalid verification token', async () => {
      server.use(
        http.post('http://127.0.0.1:8000/api/auth/verify-email/', () => {
          return HttpResponse.json(
            { error: 'Invalid verification token' },
            { status: 400 }
          );
        })
      );

      await expect(authApi.verifyEmail('invalid-token')).rejects.toThrow();
    });
  });

  describe('requestPasswordReset', () => {
    it('should successfully request password reset', async () => {
      server.use(
        http.post('http://127.0.0.1:8000/api/auth/password-reset-request/', () => {
          return HttpResponse.json({ message: 'Password reset email sent' });
        })
      );

      await expect(authApi.requestPasswordReset('test@example.com')).resolves.toBeUndefined();
    });

    it('should handle non-existent email', async () => {
      server.use(
        http.post('http://127.0.0.1:8000/api/auth/password-reset-request/', () => {
          return HttpResponse.json(
            { error: 'User with this email does not exist' },
            { status: 404 }
          );
        })
      );

      await expect(authApi.requestPasswordReset('nonexistent@example.com')).rejects.toThrow();
    });
  });

  describe('confirmPasswordReset', () => {
    it('should successfully confirm password reset', async () => {
      server.use(
        http.post('http://127.0.0.1:8000/api/auth/password-reset-confirm/', () => {
          return HttpResponse.json({ message: 'Password reset successful' });
        })
      );

      await expect(authApi.confirmPasswordReset({
        token: 'valid-token',
        password: 'newpassword123',
        confirmPassword: 'newpassword123',
      })).resolves.toBeUndefined();
    });

    it('should handle invalid reset token', async () => {
      server.use(
        http.post('http://127.0.0.1:8000/api/auth/password-reset-confirm/', () => {
          return HttpResponse.json(
            { error: 'Invalid or expired reset token' },
            { status: 400 }
          );
        })
      );

      await expect(authApi.confirmPasswordReset({
        token: 'invalid-token',
        password: 'newpassword123',
        confirmPassword: 'newpassword123',
      })).rejects.toThrow();
    });

    it('should handle password mismatch', async () => {
      server.use(
        http.post('http://127.0.0.1:8000/api/auth/password-reset-confirm/', () => {
          return HttpResponse.json(
            { 
              error: 'Passwords do not match',
              details: {
                confirmPassword: ['Passwords do not match.']
              }
            },
            { status: 400 }
          );
        })
      );

      await expect(authApi.confirmPasswordReset({
        token: 'valid-token',
        password: 'newpassword123',
        confirmPassword: 'differentpassword',
      })).rejects.toThrow();
    });
  });

  describe('changePassword', () => {
    it('should successfully change password', async () => {
      server.use(
        http.post('http://127.0.0.1:8000/api/auth/change-password/', () => {
          return HttpResponse.json({ message: 'Password changed successfully' });
        })
      );

      await expect(authApi.changePassword({
        currentPassword: 'oldpassword',
        newPassword: 'newpassword123',
        confirmPassword: 'newpassword123',
      })).resolves.toBeUndefined();
    });

    it('should handle incorrect current password', async () => {
      server.use(
        http.post('http://127.0.0.1:8000/api/auth/change-password/', () => {
          return HttpResponse.json(
            { error: 'Current password is incorrect' },
            { status: 400 }
          );
        })
      );

      await expect(authApi.changePassword({
        currentPassword: 'wrongpassword',
        newPassword: 'newpassword123',
        confirmPassword: 'newpassword123',
      })).rejects.toThrow();
    });
  });

  describe('updateProfile', () => {
    it('should successfully update user profile', async () => {
      const updatedUser = { ...mockUser, firstName: 'Updated', lastName: 'Name' };

      server.use(
        http.patch('http://127.0.0.1:8000/api/auth/me/', () => {
          return HttpResponse.json(updatedUser);
        })
      );

      const response = await authApi.updateProfile({
        firstName: 'Updated',
        lastName: 'Name',
      });

      expect(response).toEqual(updatedUser);
    });

    it('should handle validation errors on profile update', async () => {
      server.use(
        http.patch('http://127.0.0.1:8000/api/auth/me/', () => {
          return HttpResponse.json(
            {
              error: 'Validation failed',
              details: {
                email: ['Enter a valid email address.']
              }
            },
            { status: 400 }
          );
        })
      );

      await expect(authApi.updateProfile({
        email: 'invalid-email',
      })).rejects.toThrow();
    });
  });

  describe('uploadAvatar', () => {
    it('should successfully upload avatar', async () => {
      server.use(
        http.post('http://127.0.0.1:8000/api/auth/upload-avatar/', () => {
          return HttpResponse.json({
            avatar: 'http://example.com/avatars/user123.jpg',
          });
        })
      );

      const mockFile = new File(['mock image'], 'avatar.jpg', { type: 'image/jpeg' });
      const response = await authApi.uploadAvatar(mockFile);

      expect(response).toEqual({
        avatar: 'http://example.com/avatars/user123.jpg',
      });
    });

    it('should handle file upload errors', async () => {
      server.use(
        http.post('http://127.0.0.1:8000/api/auth/upload-avatar/', () => {
          return HttpResponse.json(
            { error: 'File too large' },
            { status: 413 }
          );
        })
      );

      const mockFile = new File(['large image'], 'avatar.jpg', { type: 'image/jpeg' });
      await expect(authApi.uploadAvatar(mockFile)).rejects.toThrow();
    });

    it('should handle invalid file types', async () => {
      server.use(
        http.post('http://127.0.0.1:8000/api/auth/upload-avatar/', () => {
          return HttpResponse.json(
            { error: 'Invalid file type' },
            { status: 400 }
          );
        })
      );

      const mockFile = new File(['text content'], 'document.txt', { type: 'text/plain' });
      await expect(authApi.uploadAvatar(mockFile)).rejects.toThrow();
    });
  });

  describe('getUserTenants', () => {
    it('should successfully get user tenants', async () => {
      const mockTenants = [
        {
          id: 1,
          name: 'Test Tenant',
          slug: 'test-tenant',
          isActive: true,
          createdAt: '2024-01-01T00:00:00Z',
        },
      ];

      server.use(
        http.get('http://127.0.0.1:8000/api/auth/tenants/', () => {
          return HttpResponse.json(mockTenants);
        })
      );

      const response = await authApi.getUserTenants();
      expect(response).toEqual(mockTenants);
    });
  });

  describe('switchTenant', () => {
    it('should successfully switch tenant', async () => {
      const newTenant = {
        id: 2,
        name: 'New Tenant',
        slug: 'new-tenant',
        isActive: true,
        createdAt: '2024-01-01T00:00:00Z',
      };

      server.use(
        http.post('http://127.0.0.1:8000/api/auth/switch-tenant/', () => {
          return HttpResponse.json(newTenant);
        })
      );

      const response = await authApi.switchTenant(2);
      expect(response).toEqual(newTenant);
    });

    it('should handle invalid tenant ID', async () => {
      server.use(
        http.post('http://127.0.0.1:8000/api/auth/switch-tenant/', () => {
          return HttpResponse.json(
            { error: 'Tenant not found' },
            { status: 404 }
          );
        })
      );

      await expect(authApi.switchTenant(999)).rejects.toThrow();
    });
  });

  describe('User Management', () => {
    describe('getUsers', () => {
      it('should successfully get paginated users list', async () => {
        const mockUsersResponse = {
          count: 2,
          next: null,
          previous: null,
          results: [mockUser, { ...mockUser, id: 2, email: 'user2@example.com' }],
        };

        server.use(
          http.get('http://127.0.0.1:8000/api/users/', () => {
            return HttpResponse.json(mockUsersResponse);
          })
        );

        const response = await authApi.getUsers({
          page: 1,
          limit: 10,
          search: 'test',
        });

        expect(response).toEqual(mockUsersResponse);
      });

      it('should handle query parameters correctly', async () => {
        let requestUrl: string;

        server.use(
          http.get('http://127.0.0.1:8000/api/users/', ({ request }) => {
            requestUrl = request.url;
            return HttpResponse.json({ count: 0, results: [] });
          })
        );

        await authApi.getUsers({
          page: 2,
          limit: 25,
          search: 'admin',
          role: 'property_manager',
          isActive: true,
        });

        expect(requestUrl).toContain('page=2');
        expect(requestUrl).toContain('limit=25');
        expect(requestUrl).toContain('search=admin');
        expect(requestUrl).toContain('role=property_manager');
        expect(requestUrl).toContain('isActive=true');
      });
    });

    describe('updateUserStatus', () => {
      it('should successfully update user status', async () => {
        const updatedUser = { ...mockUser, isActive: false };

        server.use(
          http.patch('http://127.0.0.1:8000/api/users/1/', () => {
            return HttpResponse.json(updatedUser);
          })
        );

        const response = await authApi.updateUserStatus(1, false);
        expect(response).toEqual(updatedUser);
      });
    });

    describe('updateUserRole', () => {
      it('should successfully update user role', async () => {
        const updatedUser = { ...mockUser, role: 'admin' };

        server.use(
          http.patch('http://127.0.0.1:8000/api/users/1/', () => {
            return HttpResponse.json(updatedUser);
          })
        );

        const response = await authApi.updateUserRole(1, 'admin');
        expect(response).toEqual(updatedUser);
      });
    });

    describe('deleteUser', () => {
      it('should successfully delete user', async () => {
        server.use(
          http.delete('http://127.0.0.1:8000/api/users/1/', () => {
            return HttpResponse.json({}, { status: 204 });
          })
        );

        await expect(authApi.deleteUser(1)).resolves.toBeUndefined();
      });
    });
  });

  describe('User Invitations', () => {
    describe('inviteUser', () => {
      it('should successfully send user invitation', async () => {
        const mockInvitation = {
          id: 1,
          email: 'invite@example.com',
          role: 'tenant',
          status: 'pending',
          createdAt: '2024-01-01T00:00:00Z',
          expiresAt: '2024-01-08T00:00:00Z',
        };

        server.use(
          http.post('http://127.0.0.1:8000/api/auth/invite-user/', () => {
            return HttpResponse.json(mockInvitation, { status: 201 });
          })
        );

        const response = await authApi.inviteUser({
          email: 'invite@example.com',
          role: 'tenant',
          firstName: 'Invited',
          lastName: 'User',
        });

        expect(response).toEqual(mockInvitation);
      });
    });

    describe('getInvitations', () => {
      it('should successfully get invitations list', async () => {
        const mockInvitationsResponse = {
          count: 1,
          results: [{
            id: 1,
            email: 'invite@example.com',
            status: 'pending',
          }],
        };

        server.use(
          http.get('http://127.0.0.1:8000/api/auth/invitations/', () => {
            return HttpResponse.json(mockInvitationsResponse);
          })
        );

        const response = await authApi.getInvitations({
          status: 'pending',
        });

        expect(response).toEqual(mockInvitationsResponse);
      });
    });

    describe('acceptInvitation', () => {
      it('should successfully accept invitation', async () => {
        server.use(
          http.post('http://127.0.0.1:8000/api/auth/accept-invitation/', () => {
            return HttpResponse.json({
              user: mockUser,
              tokens: mockTokens,
            });
          })
        );

        const response = await authApi.acceptInvitation('valid-token');
        expect(response).toEqual({
          user: mockUser,
          tokens: mockTokens,
        });
      });
    });
  });

  describe('Audit Trail', () => {
    describe('getAuditEntries', () => {
      it('should successfully get audit entries', async () => {
        const mockAuditResponse = {
          count: 1,
          results: [{
            id: 1,
            action: 'login',
            resourceType: 'user',
            timestamp: '2024-01-01T00:00:00Z',
            user: mockUser,
          }],
        };

        server.use(
          http.get('http://127.0.0.1:8000/api/auth/audit/', () => {
            return HttpResponse.json(mockAuditResponse);
          })
        );

        const response = await authApi.getAuditEntries({
          action: 'login',
          startDate: '2024-01-01',
          endDate: '2024-01-31',
        });

        expect(response).toEqual(mockAuditResponse);
      });
    });

    describe('exportAuditEntries', () => {
      it('should successfully export audit entries as blob', async () => {
        const mockBlob = new Blob(['audit,data'], { type: 'text/csv' });

        server.use(
          http.get('http://127.0.0.1:8000/api/auth/audit/export/', () => {
            return HttpResponse.arrayBuffer(
              new ArrayBuffer(8),
              {
                headers: {
                  'Content-Type': 'text/csv',
                },
              }
            );
          })
        );

        const response = await authApi.exportAuditEntries({
          format: 'csv',
          startDate: '2024-01-01',
          endDate: '2024-01-31',
        });

        expect(response).toBeInstanceOf(Blob);
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle timeout errors', async () => {
      server.use(
        http.post('http://127.0.0.1:8000/api/auth/login/', async () => {
          await new Promise(resolve => setTimeout(resolve, 30000)); // Simulate timeout
          return HttpResponse.json(mockUser);
        })
      );

      await expect(authApi.login(mockLoginCredentials)).rejects.toThrow();
    });

    it('should handle malformed JSON responses', async () => {
      server.use(
        http.get('http://127.0.0.1:8000/api/auth/me/', () => {
          return new HttpResponse('invalid json', {
            headers: {
              'Content-Type': 'application/json',
            },
          });
        })
      );

      await expect(authApi.getCurrentUser()).rejects.toThrow();
    });

    it('should handle server errors (5xx)', async () => {
      server.use(
        http.post('http://127.0.0.1:8000/api/auth/login/', () => {
          return HttpResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
          );
        })
      );

      await expect(authApi.login(mockLoginCredentials)).rejects.toThrow();
    });
  });
});