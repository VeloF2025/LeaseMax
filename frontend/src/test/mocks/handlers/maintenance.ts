import { http, HttpResponse } from 'msw';

const baseUrl = 'http://127.0.0.1:8000/api';

const mockMaintenanceRequests = [
  {
    id: 1,
    unit: 1,
    tenant: 1,
    title: 'Leaky faucet in kitchen',
    description: 'Kitchen faucet is dripping constantly',
    priority: 'medium',
    status: 'open',
    category: 'plumbing',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
    estimated_cost: 150.00,
    photos: [],
    tenant_available: true,
    emergency: false,
  },
  {
    id: 2,
    unit: 2,
    tenant: 2,
    title: 'Air conditioning not working',
    description: 'AC unit is not cooling properly',
    priority: 'high',
    status: 'assigned',
    category: 'hvac',
    created_at: '2024-01-05T00:00:00Z',
    updated_at: '2024-01-06T00:00:00Z',
    estimated_cost: 350.00,
    assigned_vendor: 1,
    photos: ['ac_unit_1.jpg'],
    tenant_available: true,
    emergency: false,
  },
];

const mockWorkOrders = [
  {
    id: 1,
    maintenance_request: 2,
    vendor: 1,
    title: 'Fix AC Unit',
    description: 'Repair or replace faulty AC components',
    status: 'in_progress',
    priority: 'high',
    estimated_cost: 350.00,
    actual_cost: null,
    scheduled_date: '2024-01-07',
    completed_date: null,
    work_notes: 'Diagnosed issue with compressor',
    materials_used: [],
    labor_hours: 2,
    created_at: '2024-01-06T00:00:00Z',
    updated_at: '2024-01-06T00:00:00Z',
  },
];

const mockVendors = [
  {
    id: 1,
    name: 'ABC Plumbing & HVAC',
    email: 'service@abcplumbing.com',
    phone: '555-0123',
    services: ['plumbing', 'hvac'],
    rating: 4.5,
    insurance_expires: '2024-12-31',
    license_number: 'PL12345',
    emergency_contact: true,
    hourly_rate: 85.00,
  },
  {
    id: 2,
    name: 'Elite Electrical Services',
    email: 'info@eliteelectric.com',
    phone: '555-0456',
    services: ['electrical'],
    rating: 4.8,
    insurance_expires: '2024-11-30',
    license_number: 'EL67890',
    emergency_contact: false,
    hourly_rate: 95.00,
  },
];

const mockScheduledTasks = [
  {
    id: 1,
    title: 'HVAC Filter Replacement - Building A',
    description: 'Replace all HVAC filters in Building A units',
    frequency: 'quarterly',
    next_due_date: '2024-04-01',
    last_completed: '2024-01-01',
    assigned_vendor: 1,
    estimated_cost: 200.00,
    units: [1, 2, 3, 4, 5],
    status: 'scheduled',
  },
];

export const maintenanceHandlers = [
  // Maintenance Requests CRUD
  http.get(`${baseUrl}/maintenance/`, ({ request }) => {
    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    const priority = url.searchParams.get('priority');
    const category = url.searchParams.get('category');
    
    let filtered = mockMaintenanceRequests;
    if (status) {
      filtered = filtered.filter(req => req.status === status);
    }
    if (priority) {
      filtered = filtered.filter(req => req.priority === priority);
    }
    if (category) {
      filtered = filtered.filter(req => req.category === category);
    }

    return HttpResponse.json({
      count: filtered.length,
      results: filtered,
    });
  }),

  http.get(`${baseUrl}/maintenance/:id/`, ({ params }) => {
    const request = mockMaintenanceRequests.find(r => r.id === Number(params.id));
    if (!request) {
      return HttpResponse.json({ error: 'Maintenance request not found' }, { status: 404 });
    }
    return HttpResponse.json(request);
  }),

  http.post(`${baseUrl}/maintenance/`, async ({ request }) => {
    const data = await request.json() as any;
    const newRequest = {
      id: mockMaintenanceRequests.length + 1,
      status: 'open',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      estimated_cost: 0,
      photos: [],
      tenant_available: true,
      emergency: false,
      ...data,
    };
    mockMaintenanceRequests.push(newRequest);
    return HttpResponse.json(newRequest, { status: 201 });
  }),

  http.put(`${baseUrl}/maintenance/:id/`, async ({ params, request }) => {
    const requestIndex = mockMaintenanceRequests.findIndex(r => r.id === Number(params.id));
    if (requestIndex === -1) {
      return HttpResponse.json({ error: 'Maintenance request not found' }, { status: 404 });
    }
    
    const data = await request.json() as any;
    mockMaintenanceRequests[requestIndex] = {
      ...mockMaintenanceRequests[requestIndex],
      ...data,
      updated_at: new Date().toISOString(),
    };
    
    return HttpResponse.json(mockMaintenanceRequests[requestIndex]);
  }),

  http.patch(`${baseUrl}/maintenance/:id/`, async ({ params, request }) => {
    const requestIndex = mockMaintenanceRequests.findIndex(r => r.id === Number(params.id));
    if (requestIndex === -1) {
      return HttpResponse.json({ error: 'Maintenance request not found' }, { status: 404 });
    }
    
    const data = await request.json() as any;
    mockMaintenanceRequests[requestIndex] = {
      ...mockMaintenanceRequests[requestIndex],
      ...data,
      updated_at: new Date().toISOString(),
    };
    
    return HttpResponse.json(mockMaintenanceRequests[requestIndex]);
  }),

  // Work Orders
  http.get(`${baseUrl}/maintenance/work-orders/`, ({ request }) => {
    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    const vendor = url.searchParams.get('vendor');
    
    let filtered = mockWorkOrders;
    if (status) {
      filtered = filtered.filter(wo => wo.status === status);
    }
    if (vendor) {
      filtered = filtered.filter(wo => wo.vendor === Number(vendor));
    }

    return HttpResponse.json({
      count: filtered.length,
      results: filtered,
    });
  }),

  http.get(`${baseUrl}/maintenance/work-orders/:id/`, ({ params }) => {
    const workOrder = mockWorkOrders.find(wo => wo.id === Number(params.id));
    if (!workOrder) {
      return HttpResponse.json({ error: 'Work order not found' }, { status: 404 });
    }
    return HttpResponse.json(workOrder);
  }),

  http.post(`${baseUrl}/maintenance/work-orders/`, async ({ request }) => {
    const data = await request.json() as any;
    const newWorkOrder = {
      id: mockWorkOrders.length + 1,
      status: 'pending',
      actual_cost: null,
      completed_date: null,
      work_notes: '',
      materials_used: [],
      labor_hours: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      ...data,
    };
    mockWorkOrders.push(newWorkOrder);
    return HttpResponse.json(newWorkOrder, { status: 201 });
  }),

  http.put(`${baseUrl}/maintenance/work-orders/:id/`, async ({ params, request }) => {
    const workOrderIndex = mockWorkOrders.findIndex(wo => wo.id === Number(params.id));
    if (workOrderIndex === -1) {
      return HttpResponse.json({ error: 'Work order not found' }, { status: 404 });
    }
    
    const data = await request.json() as any;
    mockWorkOrders[workOrderIndex] = {
      ...mockWorkOrders[workOrderIndex],
      ...data,
      updated_at: new Date().toISOString(),
    };
    
    return HttpResponse.json(mockWorkOrders[workOrderIndex]);
  }),

  // Vendors
  http.get(`${baseUrl}/vendors/`, ({ request }) => {
    const url = new URL(request.url);
    const services = url.searchParams.get('services');
    const emergency = url.searchParams.get('emergency_contact');
    
    let filtered = mockVendors;
    if (services) {
      filtered = filtered.filter(vendor => 
        vendor.services.some(service => services.includes(service))
      );
    }
    if (emergency === 'true') {
      filtered = filtered.filter(vendor => vendor.emergency_contact);
    }

    return HttpResponse.json({
      count: filtered.length,
      results: filtered,
    });
  }),

  http.get(`${baseUrl}/vendors/:id/`, ({ params }) => {
    const vendor = mockVendors.find(v => v.id === Number(params.id));
    if (!vendor) {
      return HttpResponse.json({ error: 'Vendor not found' }, { status: 404 });
    }
    return HttpResponse.json(vendor);
  }),

  http.post(`${baseUrl}/vendors/`, async ({ request }) => {
    const data = await request.json() as any;
    const newVendor = {
      id: mockVendors.length + 1,
      rating: 0,
      emergency_contact: false,
      ...data,
    };
    mockVendors.push(newVendor);
    return HttpResponse.json(newVendor, { status: 201 });
  }),

  // Scheduled Maintenance
  http.get(`${baseUrl}/maintenance/scheduled/`, () => {
    return HttpResponse.json({
      count: mockScheduledTasks.length,
      results: mockScheduledTasks,
    });
  }),

  http.get(`${baseUrl}/maintenance/scheduled/:id/`, ({ params }) => {
    const task = mockScheduledTasks.find(t => t.id === Number(params.id));
    if (!task) {
      return HttpResponse.json({ error: 'Scheduled task not found' }, { status: 404 });
    }
    return HttpResponse.json(task);
  }),

  http.post(`${baseUrl}/maintenance/scheduled/`, async ({ request }) => {
    const data = await request.json() as any;
    const newTask = {
      id: mockScheduledTasks.length + 1,
      status: 'scheduled',
      ...data,
    };
    mockScheduledTasks.push(newTask);
    return HttpResponse.json(newTask, { status: 201 });
  }),

  // Maintenance Actions
  http.post(`${baseUrl}/maintenance/:id/assign/`, async ({ params, request }) => {
    const requestIndex = mockMaintenanceRequests.findIndex(r => r.id === Number(params.id));
    if (requestIndex === -1) {
      return HttpResponse.json({ error: 'Maintenance request not found' }, { status: 404 });
    }
    
    const data = await request.json() as any;
    mockMaintenanceRequests[requestIndex] = {
      ...mockMaintenanceRequests[requestIndex],
      status: 'assigned',
      assigned_vendor: data.vendor_id,
      updated_at: new Date().toISOString(),
    };
    
    return HttpResponse.json(mockMaintenanceRequests[requestIndex]);
  }),

  http.post(`${baseUrl}/maintenance/:id/complete/`, async ({ params, request }) => {
    const requestIndex = mockMaintenanceRequests.findIndex(r => r.id === Number(params.id));
    if (requestIndex === -1) {
      return HttpResponse.json({ error: 'Maintenance request not found' }, { status: 404 });
    }
    
    const data = await request.json() as any;
    mockMaintenanceRequests[requestIndex] = {
      ...mockMaintenanceRequests[requestIndex],
      status: 'completed',
      actual_cost: data.actual_cost,
      completion_notes: data.notes,
      completed_date: new Date().toISOString().split('T')[0],
      updated_at: new Date().toISOString(),
    };
    
    return HttpResponse.json(mockMaintenanceRequests[requestIndex]);
  }),

  // File uploads
  http.post(`${baseUrl}/maintenance/:id/photos/`, async ({ params }) => {
    const request = mockMaintenanceRequests.find(r => r.id === Number(params.id));
    if (!request) {
      return HttpResponse.json({ error: 'Maintenance request not found' }, { status: 404 });
    }
    
    const photoUrl = `photo_${Date.now()}.jpg`;
    request.photos.push(photoUrl);
    
    return HttpResponse.json({ url: photoUrl }, { status: 201 });
  }),

  // Analytics
  http.get(`${baseUrl}/maintenance/analytics/`, () => {
    const totalRequests = mockMaintenanceRequests.length;
    const completedRequests = mockMaintenanceRequests.filter(r => r.status === 'completed').length;
    const avgCost = mockMaintenanceRequests
      .filter(r => r.estimated_cost > 0)
      .reduce((sum, r) => sum + r.estimated_cost, 0) / totalRequests;

    return HttpResponse.json({
      total_requests: totalRequests,
      open_requests: mockMaintenanceRequests.filter(r => r.status === 'open').length,
      in_progress_requests: mockMaintenanceRequests.filter(r => r.status === 'assigned').length,
      completed_requests: completedRequests,
      completion_rate: totalRequests > 0 ? (completedRequests / totalRequests) * 100 : 0,
      average_cost: avgCost || 0,
      emergency_requests: mockMaintenanceRequests.filter(r => r.emergency).length,
      category_breakdown: {
        plumbing: mockMaintenanceRequests.filter(r => r.category === 'plumbing').length,
        hvac: mockMaintenanceRequests.filter(r => r.category === 'hvac').length,
        electrical: mockMaintenanceRequests.filter(r => r.category === 'electrical').length,
        general: mockMaintenanceRequests.filter(r => r.category === 'general').length,
      },
    });
  }),
];