import { http, HttpResponse } from 'msw';

const baseUrl = 'http://127.0.0.1:8000/api';

export const analyticsHandlers = [
  http.get(`${baseUrl}/analytics/dashboard/`, () => {
    return HttpResponse.json({
      total_properties: 25,
      total_units: 500,
      occupancy_rate: 85.5,
      monthly_revenue: 750000,
      maintenance_requests: 45,
      pending_applications: 12,
    });
  }),

  http.get(`${baseUrl}/analytics/reports/occupancy/`, () => {
    return HttpResponse.json({
      labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
      data: [82.5, 85.0, 87.2, 89.1, 88.5, 85.5],
    });
  }),
];