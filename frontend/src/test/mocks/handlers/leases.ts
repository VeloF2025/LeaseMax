import { http, HttpResponse } from 'msw';

const baseUrl = 'http://127.0.0.1:8000/api';

const mockLeases = [
  {
    id: 1,
    unit: 2,
    tenant: 1,
    start_date: '2024-01-01',
    end_date: '2024-12-31',
    rent_amount: 2200.00,
    deposit_amount: 2200.00,
    status: 'active',
    lease_terms: 'Standard lease agreement',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
    auto_renewal: true,
    early_termination_allowed: false,
    late_fee_amount: 50.00,
    grace_period_days: 5,
  },
  {
    id: 2,
    unit: 3,
    tenant: 2,
    start_date: '2024-03-01',
    end_date: '2025-02-28',
    rent_amount: 1800.00,
    deposit_amount: 1800.00,
    status: 'pending_renewal',
    lease_terms: 'Standard lease agreement with pet clause',
    created_at: '2024-03-01T00:00:00Z',
    updated_at: '2024-03-01T00:00:00Z',
    auto_renewal: false,
    early_termination_allowed: true,
    late_fee_amount: 50.00,
    grace_period_days: 3,
  },
];

const mockLeaseTemplates = [
  {
    id: 1,
    name: 'Standard Residential Lease',
    template_type: 'residential',
    content: 'This is a standard lease template...',
    clauses: ['pet_policy', 'parking', 'utilities'],
    is_default: true,
    created_at: '2024-01-01T00:00:00Z',
  },
  {
    id: 2,
    name: 'Commercial Lease Template',
    template_type: 'commercial',
    content: 'This is a commercial lease template...',
    clauses: ['maintenance', 'insurance', 'assignment'],
    is_default: false,
    created_at: '2024-01-01T00:00:00Z',
  },
];

const mockLeaseApplications = [
  {
    id: 1,
    applicant_name: 'John Smith',
    applicant_email: 'john@example.com',
    unit: 1,
    status: 'pending',
    application_data: {
      employment: 'Software Engineer',
      income: 75000,
      references: ['Jane Doe - 555-1234'],
    },
    created_at: '2024-01-15T00:00:00Z',
    updated_at: '2024-01-15T00:00:00Z',
  },
];

export const leaseHandlers = [
  // Lease CRUD operations
  http.get(`${baseUrl}/leases/`, ({ request }) => {
    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    const unit = url.searchParams.get('unit');
    
    let filtered = mockLeases;
    if (status) {
      filtered = filtered.filter(lease => lease.status === status);
    }
    if (unit) {
      filtered = filtered.filter(lease => lease.unit === Number(unit));
    }

    return HttpResponse.json({
      count: filtered.length,
      results: filtered,
    });
  }),

  http.get(`${baseUrl}/leases/:id/`, ({ params }) => {
    const lease = mockLeases.find(l => l.id === Number(params.id));
    if (!lease) {
      return HttpResponse.json({ error: 'Lease not found' }, { status: 404 });
    }
    return HttpResponse.json(lease);
  }),

  http.post(`${baseUrl}/leases/`, async ({ request }) => {
    const data = await request.json() as any;
    const newLease = {
      id: mockLeases.length + 1,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      status: 'draft',
      auto_renewal: false,
      early_termination_allowed: false,
      late_fee_amount: 50.00,
      grace_period_days: 5,
      ...data,
    };
    mockLeases.push(newLease);
    return HttpResponse.json(newLease, { status: 201 });
  }),

  http.put(`${baseUrl}/leases/:id/`, async ({ params, request }) => {
    const leaseIndex = mockLeases.findIndex(l => l.id === Number(params.id));
    if (leaseIndex === -1) {
      return HttpResponse.json({ error: 'Lease not found' }, { status: 404 });
    }
    
    const data = await request.json() as any;
    mockLeases[leaseIndex] = {
      ...mockLeases[leaseIndex],
      ...data,
      updated_at: new Date().toISOString(),
    };
    
    return HttpResponse.json(mockLeases[leaseIndex]);
  }),

  http.patch(`${baseUrl}/leases/:id/`, async ({ params, request }) => {
    const leaseIndex = mockLeases.findIndex(l => l.id === Number(params.id));
    if (leaseIndex === -1) {
      return HttpResponse.json({ error: 'Lease not found' }, { status: 404 });
    }
    
    const data = await request.json() as any;
    mockLeases[leaseIndex] = {
      ...mockLeases[leaseIndex],
      ...data,
      updated_at: new Date().toISOString(),
    };
    
    return HttpResponse.json(mockLeases[leaseIndex]);
  }),

  http.delete(`${baseUrl}/leases/:id/`, ({ params }) => {
    const leaseIndex = mockLeases.findIndex(l => l.id === Number(params.id));
    if (leaseIndex === -1) {
      return HttpResponse.json({ error: 'Lease not found' }, { status: 404 });
    }
    
    mockLeases.splice(leaseIndex, 1);
    return HttpResponse.json({ message: 'Lease deleted successfully' });
  }),

  // Lease Templates
  http.get(`${baseUrl}/leases/templates/`, () => {
    return HttpResponse.json({
      count: mockLeaseTemplates.length,
      results: mockLeaseTemplates,
    });
  }),

  http.get(`${baseUrl}/leases/templates/:id/`, ({ params }) => {
    const template = mockLeaseTemplates.find(t => t.id === Number(params.id));
    if (!template) {
      return HttpResponse.json({ error: 'Template not found' }, { status: 404 });
    }
    return HttpResponse.json(template);
  }),

  http.post(`${baseUrl}/leases/templates/`, async ({ request }) => {
    const data = await request.json() as any;
    const newTemplate = {
      id: mockLeaseTemplates.length + 1,
      created_at: new Date().toISOString(),
      is_default: false,
      ...data,
    };
    mockLeaseTemplates.push(newTemplate);
    return HttpResponse.json(newTemplate, { status: 201 });
  }),

  // Lease Applications
  http.get(`${baseUrl}/leases/applications/`, ({ request }) => {
    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    
    let filtered = mockLeaseApplications;
    if (status) {
      filtered = filtered.filter(app => app.status === status);
    }

    return HttpResponse.json({
      count: filtered.length,
      results: filtered,
    });
  }),

  http.get(`${baseUrl}/leases/applications/:id/`, ({ params }) => {
    const application = mockLeaseApplications.find(a => a.id === Number(params.id));
    if (!application) {
      return HttpResponse.json({ error: 'Application not found' }, { status: 404 });
    }
    return HttpResponse.json(application);
  }),

  http.post(`${baseUrl}/leases/applications/`, async ({ request }) => {
    const data = await request.json() as any;
    const newApplication = {
      id: mockLeaseApplications.length + 1,
      status: 'pending',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      ...data,
    };
    mockLeaseApplications.push(newApplication);
    return HttpResponse.json(newApplication, { status: 201 });
  }),

  // Lease Actions
  http.post(`${baseUrl}/leases/:id/renew/`, async ({ params, request }) => {
    const lease = mockLeases.find(l => l.id === Number(params.id));
    if (!lease) {
      return HttpResponse.json({ error: 'Lease not found' }, { status: 404 });
    }
    
    const data = await request.json() as any;
    const renewedLease = {
      ...lease,
      id: mockLeases.length + 1,
      start_date: data.start_date || lease.end_date,
      end_date: data.end_date,
      rent_amount: data.rent_amount || lease.rent_amount,
      status: 'active',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    
    // Mark original lease as expired
    lease.status = 'expired';
    mockLeases.push(renewedLease);
    
    return HttpResponse.json(renewedLease, { status: 201 });
  }),

  http.post(`${baseUrl}/leases/:id/terminate/`, async ({ params, request }) => {
    const leaseIndex = mockLeases.findIndex(l => l.id === Number(params.id));
    if (leaseIndex === -1) {
      return HttpResponse.json({ error: 'Lease not found' }, { status: 404 });
    }
    
    const data = await request.json() as any;
    mockLeases[leaseIndex] = {
      ...mockLeases[leaseIndex],
      status: 'terminated',
      termination_date: data.termination_date || new Date().toISOString().split('T')[0],
      termination_reason: data.reason,
      updated_at: new Date().toISOString(),
    };
    
    return HttpResponse.json(mockLeases[leaseIndex]);
  }),

  http.post(`${baseUrl}/leases/:id/move-in/`, async ({ params, request }) => {
    const leaseIndex = mockLeases.findIndex(l => l.id === Number(params.id));
    if (leaseIndex === -1) {
      return HttpResponse.json({ error: 'Lease not found' }, { status: 404 });
    }
    
    const data = await request.json() as any;
    mockLeases[leaseIndex] = {
      ...mockLeases[leaseIndex],
      status: 'active',
      move_in_date: data.move_in_date || new Date().toISOString().split('T')[0],
      move_in_inspection: data.inspection_notes,
      updated_at: new Date().toISOString(),
    };
    
    return HttpResponse.json(mockLeases[leaseIndex]);
  }),

  http.post(`${baseUrl}/leases/:id/move-out/`, async ({ params, request }) => {
    const leaseIndex = mockLeases.findIndex(l => l.id === Number(params.id));
    if (leaseIndex === -1) {
      return HttpResponse.json({ error: 'Lease not found' }, { status: 404 });
    }
    
    const data = await request.json() as any;
    mockLeases[leaseIndex] = {
      ...mockLeases[leaseIndex],
      status: 'completed',
      move_out_date: data.move_out_date || new Date().toISOString().split('T')[0],
      move_out_inspection: data.inspection_notes,
      security_deposit_return: data.deposit_return_amount,
      updated_at: new Date().toISOString(),
    };
    
    return HttpResponse.json(mockLeases[leaseIndex]);
  }),

  // Lease Analytics
  http.get(`${baseUrl}/leases/analytics/`, () => {
    return HttpResponse.json({
      total_leases: mockLeases.length,
      active_leases: mockLeases.filter(l => l.status === 'active').length,
      pending_renewals: mockLeases.filter(l => l.status === 'pending_renewal').length,
      expiring_soon: mockLeases.filter(l => {
        const endDate = new Date(l.end_date);
        const now = new Date();
        const diffDays = (endDate.getTime() - now.getTime()) / (1000 * 3600 * 24);
        return diffDays <= 30 && diffDays > 0;
      }).length,
      average_rent: mockLeases.reduce((sum, lease) => sum + lease.rent_amount, 0) / mockLeases.length,
      total_revenue: mockLeases.filter(l => l.status === 'active').reduce((sum, lease) => sum + lease.rent_amount, 0),
    });
  }),
];