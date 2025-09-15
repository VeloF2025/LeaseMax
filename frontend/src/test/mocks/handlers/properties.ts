import { http, HttpResponse } from 'msw';

const baseUrl = 'http://127.0.0.1:8000/api';

const mockProperties = [
  {
    id: 1,
    name: 'Sunset Apartments',
    address: '123 Main St',
    city: 'New York',
    state: 'NY',
    zip_code: '10001',
    property_type: 'apartment_complex',
    units_count: 50,
    total_area: 45000,
    year_built: 1990,
    amenities: ['pool', 'gym', 'laundry'],
    description: 'Luxury apartment complex in downtown',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
    is_active: true,
    owner: 1,
    property_manager: 1,
  },
  {
    id: 2,
    name: 'Oak Street Condos',
    address: '456 Oak St',
    city: 'Boston',
    state: 'MA',
    zip_code: '02101',
    property_type: 'condominium',
    units_count: 25,
    total_area: 20000,
    year_built: 2005,
    amenities: ['parking', 'security'],
    description: 'Modern condominiums with city views',
    created_at: '2024-01-02T00:00:00Z',
    updated_at: '2024-01-02T00:00:00Z',
    is_active: true,
    owner: 1,
    property_manager: 1,
  },
];

const mockUnits = [
  {
    id: 1,
    property: 1,
    unit_number: '101',
    unit_type: '1_bedroom',
    square_footage: 800,
    bedrooms: 1,
    bathrooms: 1,
    rent_amount: 1500.00,
    deposit_amount: 1500.00,
    is_available: true,
    amenities: ['balcony', 'dishwasher'],
    description: 'Cozy 1-bedroom apartment',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
  },
  {
    id: 2,
    property: 1,
    unit_number: '102',
    unit_type: '2_bedroom',
    square_footage: 1200,
    bedrooms: 2,
    bathrooms: 2,
    rent_amount: 2200.00,
    deposit_amount: 2200.00,
    is_available: false,
    amenities: ['balcony', 'dishwasher', 'in_unit_laundry'],
    description: 'Spacious 2-bedroom apartment',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
  },
];

export const propertyHandlers = [
  // Get properties list
  http.get(`${baseUrl}/properties/`, ({ request }) => {
    const url = new URL(request.url);
    const page = Number(url.searchParams.get('page')) || 1;
    const limit = Number(url.searchParams.get('limit')) || 10;
    
    return HttpResponse.json({
      count: mockProperties.length,
      next: null,
      previous: null,
      results: mockProperties.slice((page - 1) * limit, page * limit),
    });
  }),

  // Get single property
  http.get(`${baseUrl}/properties/:id/`, ({ params }) => {
    const property = mockProperties.find(p => p.id === Number(params.id));
    if (!property) {
      return HttpResponse.json({ error: 'Property not found' }, { status: 404 });
    }
    return HttpResponse.json(property);
  }),

  // Create property
  http.post(`${baseUrl}/properties/`, async ({ request }) => {
    const data = await request.json() as any;
    const newProperty = {
      id: mockProperties.length + 1,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      is_active: true,
      owner: 1,
      property_manager: 1,
      ...data,
    };
    mockProperties.push(newProperty);
    return HttpResponse.json(newProperty, { status: 201 });
  }),

  // Update property
  http.put(`${baseUrl}/properties/:id/`, async ({ params, request }) => {
    const data = await request.json() as any;
    const index = mockProperties.findIndex(p => p.id === Number(params.id));
    if (index === -1) {
      return HttpResponse.json({ error: 'Property not found' }, { status: 404 });
    }
    mockProperties[index] = {
      ...mockProperties[index],
      ...data,
      updated_at: new Date().toISOString(),
    };
    return HttpResponse.json(mockProperties[index]);
  }),

  // Delete property
  http.delete(`${baseUrl}/properties/:id/`, ({ params }) => {
    const index = mockProperties.findIndex(p => p.id === Number(params.id));
    if (index === -1) {
      return HttpResponse.json({ error: 'Property not found' }, { status: 404 });
    }
    mockProperties.splice(index, 1);
    return HttpResponse.json({}, { status: 204 });
  }),

  // Get property units
  http.get(`${baseUrl}/properties/:id/units/`, ({ params }) => {
    const propertyUnits = mockUnits.filter(u => u.property === Number(params.id));
    return HttpResponse.json({
      count: propertyUnits.length,
      results: propertyUnits,
    });
  }),

  // Get single unit
  http.get(`${baseUrl}/units/:id/`, ({ params }) => {
    const unit = mockUnits.find(u => u.id === Number(params.id));
    if (!unit) {
      return HttpResponse.json({ error: 'Unit not found' }, { status: 404 });
    }
    return HttpResponse.json(unit);
  }),

  // Create unit
  http.post(`${baseUrl}/units/`, async ({ request }) => {
    const data = await request.json() as any;
    const newUnit = {
      id: mockUnits.length + 1,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      ...data,
    };
    mockUnits.push(newUnit);
    return HttpResponse.json(newUnit, { status: 201 });
  }),

  // Update unit
  http.put(`${baseUrl}/units/:id/`, async ({ params, request }) => {
    const data = await request.json() as any;
    const index = mockUnits.findIndex(u => u.id === Number(params.id));
    if (index === -1) {
      return HttpResponse.json({ error: 'Unit not found' }, { status: 404 });
    }
    mockUnits[index] = {
      ...mockUnits[index],
      ...data,
      updated_at: new Date().toISOString(),
    };
    return HttpResponse.json(mockUnits[index]);
  }),

  // Property statistics
  http.get(`${baseUrl}/properties/:id/statistics/`, ({ params }) => {
    return HttpResponse.json({
      total_units: 50,
      occupied_units: 35,
      available_units: 15,
      occupancy_rate: 70.0,
      total_rent: 75000.00,
      average_rent: 1500.00,
      maintenance_requests: 5,
      pending_applications: 8,
    });
  }),
];