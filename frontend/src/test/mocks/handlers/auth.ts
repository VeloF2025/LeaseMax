import { http, HttpResponse } from 'msw';

const baseUrl = 'http://127.0.0.1:8000/api';

export const authHandlers = [
  // Login
  http.post(`${baseUrl}/auth/login/`, ({ request }) => {
    return HttpResponse.json({
      access: 'mock-access-token',
      refresh: 'mock-refresh-token',
      user: {
        id: 1,
        username: 'testuser',
        email: 'test@example.com',
        first_name: 'Test',
        last_name: 'User',
        role: 'property_manager',
        is_active: true,
        date_joined: '2024-01-01T00:00:00Z',
      },
    });
  }),

  // Logout
  http.post(`${baseUrl}/auth/logout/`, () => {
    return HttpResponse.json({ message: 'Logged out successfully' });
  }),

  // Token refresh
  http.post(`${baseUrl}/auth/token/refresh/`, () => {
    return HttpResponse.json({
      access: 'new-mock-access-token',
    });
  }),

  // Register
  http.post(`${baseUrl}/auth/register/`, () => {
    return HttpResponse.json({
      id: 2,
      username: 'newuser',
      email: 'newuser@example.com',
      first_name: 'New',
      last_name: 'User',
      role: 'tenant',
      is_active: false,
      date_joined: '2024-01-01T00:00:00Z',
    }, { status: 201 });
  }),

  // Get current user
  http.get(`${baseUrl}/auth/user/`, () => {
    return HttpResponse.json({
      id: 1,
      username: 'testuser',
      email: 'test@example.com',
      first_name: 'Test',
      last_name: 'User',
      role: 'property_manager',
      is_active: true,
      date_joined: '2024-01-01T00:00:00Z',
      permissions: [
        'view_properties',
        'add_properties',
        'change_properties',
        'delete_properties',
        'view_leases',
        'add_leases',
        'change_leases',
      ],
    });
  }),

  // Password change
  http.post(`${baseUrl}/auth/password/change/`, () => {
    return HttpResponse.json({ message: 'Password changed successfully' });
  }),

  // Password reset request
  http.post(`${baseUrl}/auth/password/reset/`, () => {
    return HttpResponse.json({ message: 'Password reset email sent' });
  }),

  // Password reset confirm
  http.post(`${baseUrl}/auth/password/reset/confirm/`, () => {
    return HttpResponse.json({ message: 'Password reset successful' });
  }),

  // Verify token
  http.post(`${baseUrl}/auth/token/verify/`, () => {
    return HttpResponse.json({});
  }),
];