import { http, HttpResponse } from 'msw';

const baseUrl = 'http://127.0.0.1:8000/api';

export const userHandlers = [
  http.get(`${baseUrl}/users/`, () => {
    return HttpResponse.json({
      count: 1,
      results: [
        {
          id: 1,
          username: 'testuser',
          email: 'test@example.com',
          first_name: 'Test',
          last_name: 'User',
          role: 'property_manager',
          is_active: true,
          date_joined: '2024-01-01T00:00:00Z',
        },
      ],
    });
  }),
];