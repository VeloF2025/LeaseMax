// 🟢 WORKING: Comprehensive unit tests for Property API service

import { describe, it, expect, vi, beforeEach, MockedFunction } from 'vitest';
import { apiClient } from './axiosConfig';
import propertyApi from './propertyApi';
import type { 
  Property,
  PropertyCreateRequest,
  PropertyUpdateRequest,
  PropertyListRequest,
  BulkPropertyAction,
  ExportOptions,
  Unit,
  UnitCreateRequest,
  MaintenanceRequestCreate,
  DocumentUploadRequest,
} from '@/types';

// Mock the API client
vi.mock('./axiosConfig');

const mockedApiClient = apiClient as any;

// Sample test data
const mockProperty: Property = {
  id: 1,
  name: 'Test Property',
  description: 'A test property',
  address: {
    street: '123 Test St',
    city: 'Test City',
    state: 'TS',
    zipCode: '12345',
    country: 'USA',
    formattedAddress: '123 Test St, Test City, TS 12345',
  },
  propertyType: 'apartment',
  status: 'active',
  totalUnits: 10,
  availableUnits: 2,
  occupiedUnits: 8,
  totalArea: 5000,
  lotSize: 6000,
  yearBuilt: 2020,
  amenities: [],
  images: [],
  financialSummary: {
    totalRevenue: 50000,
    totalExpenses: 30000,
    netIncome: 20000,
    roi: 10.5,
    averageRent: 2500,
    occupancyRate: 80,
    monthlyRevenue: 4166,
    yearlyRevenue: 50000,
    lastUpdated: '2023-12-01T00:00:00Z',
  },
  location: {
    latitude: 40.7128,
    longitude: -74.0060,
    mapUrl: 'https://maps.google.com',
    neighborhood: 'Test Neighborhood',
    walkScore: 75,
  },
  documents: [],
  maintenanceRequests: [],
  createdAt: '2023-01-01T00:00:00Z',
  updatedAt: '2023-12-01T00:00:00Z',
  isActive: true,
};

const mockUnit: Unit = {
  id: 1,
  propertyId: 1,
  unitNumber: '101',
  unitType: '2bed_2bath',
  status: 'available',
  bedrooms: 2,
  bathrooms: 2,
  area: 1200,
  rent: 2500,
  deposit: 2500,
  availableDate: '2024-01-01',
  amenities: [],
  images: [],
  features: [],
  utilities: [],
  createdAt: '2023-01-01T00:00:00Z',
  updatedAt: '2023-12-01T00:00:00Z',
};

describe('Property API Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getProperties', () => {
    it('should fetch properties with default parameters', async () => {
      const mockResponse = {
        data: {
          count: 1,
          next: null,
          previous: null,
          results: [mockProperty],
        },
      };
      
      mockedApiClient.get.mockResolvedValue(mockResponse);

      const result = await propertyApi.getProperties();

      expect(mockedApiClient.get).toHaveBeenCalledWith('/properties/?');
      expect(result).toEqual(mockResponse.data);
    });

    it('should fetch properties with filters and pagination', async () => {
      const request: PropertyListRequest = {
        page: 2,
        pageSize: 50,
        filters: {
          search: 'test',
          propertyType: ['apartment'],
          status: ['active'],
          minPrice: 1000,
          maxPrice: 5000,
        },
        sort: {
          field: 'name',
          direction: 'desc',
        },
        includeUnits: true,
        includeFinancials: true,
        includeImages: true,
      };

      const mockResponse = { data: { count: 1, results: [mockProperty] } };
      mockedApiClient.get.mockResolvedValue(mockResponse);

      await propertyApi.getProperties(request);

      const expectedUrl = expect.stringContaining('/properties/?');
      const calledUrl = mockedApiClient.get.mock.calls[0][0];
      
      expect(calledUrl).toContain('page=2');
      expect(calledUrl).toContain('page_size=50');
      expect(calledUrl).toContain('search=test');
      expect(calledUrl).toContain('propertyType[]=apartment');
      expect(calledUrl).toContain('status[]=active');
      expect(calledUrl).toContain('minPrice=1000');
      expect(calledUrl).toContain('maxPrice=5000');
      expect(calledUrl).toContain('ordering=-name');
      expect(calledUrl).toContain('include_units=true');
      expect(calledUrl).toContain('include_financials=true');
      expect(calledUrl).toContain('include_images=true');
    });

    it('should handle empty filters', async () => {
      const request: PropertyListRequest = {};
      const mockResponse = { data: { count: 0, results: [] } };
      mockedApiClient.get.mockResolvedValue(mockResponse);

      await propertyApi.getProperties(request);

      expect(mockedApiClient.get).toHaveBeenCalledWith('/properties/?');
    });
  });

  describe('getProperty', () => {
    it('should fetch a single property by ID', async () => {
      const mockResponse = { data: mockProperty };
      mockedApiClient.get.mockResolvedValue(mockResponse);

      const result = await propertyApi.getProperty(1);

      expect(mockedApiClient.get).toHaveBeenCalledWith('/properties/1/?');
      expect(result).toEqual(mockProperty);
    });

    it('should fetch property with include options', async () => {
      const mockResponse = { data: mockProperty };
      mockedApiClient.get.mockResolvedValue(mockResponse);

      await propertyApi.getProperty(1, {
        includeUnits: true,
        includeFinancials: true,
        includeImages: true,
        includeDocuments: true,
        includeMaintenance: true,
      });

      const calledUrl = mockedApiClient.get.mock.calls[0][0];
      expect(calledUrl).toContain('include_units=true');
      expect(calledUrl).toContain('include_financials=true');
      expect(calledUrl).toContain('include_images=true');
      expect(calledUrl).toContain('include_documents=true');
      expect(calledUrl).toContain('include_maintenance=true');
    });
  });

  describe('createProperty', () => {
    it('should create a property', async () => {
      const createData: PropertyCreateRequest = {
        name: 'New Property',
        address: {
          street: '456 New St',
          city: 'New City',
          state: 'NC',
          zipCode: '54321',
          country: 'USA',
        },
        propertyType: 'house',
        totalUnits: 1,
        totalArea: 2000,
        yearBuilt: 2023,
      };

      const mockResponse = { data: mockProperty };
      mockedApiClient.post.mockResolvedValue(mockResponse);

      const result = await propertyApi.createProperty(createData);

      expect(mockedApiClient.post).toHaveBeenCalledWith(
        '/properties/',
        expect.any(FormData),
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      expect(result).toEqual(mockProperty);
    });

    it('should create property with images', async () => {
      const createData: PropertyCreateRequest = {
        name: 'New Property',
        address: {
          street: '456 New St',
          city: 'New City',
          state: 'NC',
          zipCode: '54321',
          country: 'USA',
        },
        propertyType: 'house',
        totalUnits: 1,
        totalArea: 2000,
        yearBuilt: 2023,
        images: [new File([''], 'test1.jpg'), new File([''], 'test2.jpg')],
      };

      const mockResponse = { data: mockProperty };
      mockedApiClient.post.mockResolvedValue(mockResponse);

      await propertyApi.createProperty(createData);

      expect(mockedApiClient.post).toHaveBeenCalledWith(
        '/properties/',
        expect.any(FormData),
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
    });
  });

  describe('updateProperty', () => {
    it('should update a property', async () => {
      const updateData: PropertyUpdateRequest = {
        id: 1,
        name: 'Updated Property',
        description: 'Updated description',
      };

      const mockResponse = { data: { ...mockProperty, ...updateData } };
      mockedApiClient.put.mockResolvedValue(mockResponse);

      const result = await propertyApi.updateProperty(1, updateData);

      expect(mockedApiClient.put).toHaveBeenCalledWith(
        '/properties/1/',
        expect.any(FormData),
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      expect(result).toEqual(mockResponse.data);
    });
  });

  describe('deleteProperty', () => {
    it('should delete a property', async () => {
      mockedApiClient.delete.mockResolvedValue({});

      await propertyApi.deleteProperty(1);

      expect(mockedApiClient.delete).toHaveBeenCalledWith('/properties/1/');
    });
  });

  describe('duplicateProperty', () => {
    it('should duplicate a property', async () => {
      const mockResponse = { data: { ...mockProperty, id: 2, name: 'Copy of Test Property' } };
      mockedApiClient.post.mockResolvedValue(mockResponse);

      const result = await propertyApi.duplicateProperty(1, 'Copy of Test Property');

      expect(mockedApiClient.post).toHaveBeenCalledWith('/properties/1/duplicate/', {
        name: 'Copy of Test Property',
      });
      expect(result).toEqual(mockResponse.data);
    });
  });

  describe('bulkAction', () => {
    it('should perform bulk actions on properties', async () => {
      const bulkAction: BulkPropertyAction = {
        action: 'activate',
        propertyIds: [1, 2, 3],
        params: { status: 'active' },
      };

      mockedApiClient.post.mockResolvedValue({});

      await propertyApi.bulkAction(bulkAction);

      expect(mockedApiClient.post).toHaveBeenCalledWith('/properties/bulk/', bulkAction);
    });
  });

  describe('exportProperties', () => {
    it('should export properties data', async () => {
      const exportOptions: ExportOptions = {
        format: 'csv',
        fields: ['name', 'address', 'propertyType'],
        includeUnits: true,
        includeFinancials: false,
      };

      const mockBlob = new Blob(['csv data'], { type: 'text/csv' });
      mockedApiClient.post.mockResolvedValue({ data: mockBlob });

      const result = await propertyApi.exportProperties(exportOptions);

      expect(mockedApiClient.post).toHaveBeenCalledWith('/properties/export/', exportOptions, {
        responseType: 'blob',
      });
      expect(result).toEqual(mockBlob);
    });
  });
});

describe('Unit API Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getUnits', () => {
    it('should fetch units for a property', async () => {
      const mockResponse = { data: [mockUnit] };
      mockedApiClient.get.mockResolvedValue(mockResponse);

      const result = await propertyApi.units.getUnits(1);

      expect(mockedApiClient.get).toHaveBeenCalledWith('/properties/1/units/');
      expect(result).toEqual([mockUnit]);
    });
  });

  describe('getUnit', () => {
    it('should fetch a single unit', async () => {
      const mockResponse = { data: mockUnit };
      mockedApiClient.get.mockResolvedValue(mockResponse);

      const result = await propertyApi.units.getUnit(1, 1);

      expect(mockedApiClient.get).toHaveBeenCalledWith('/properties/1/units/1/');
      expect(result).toEqual(mockUnit);
    });
  });

  describe('createUnit', () => {
    it('should create a unit', async () => {
      const createData: UnitCreateRequest = {
        propertyId: 1,
        unitNumber: '102',
        unitType: '1bed_1bath',
        bedrooms: 1,
        bathrooms: 1,
        area: 800,
        rent: 2000,
        deposit: 2000,
      };

      const mockResponse = { data: mockUnit };
      mockedApiClient.post.mockResolvedValue(mockResponse);

      const result = await propertyApi.units.createUnit(createData);

      expect(mockedApiClient.post).toHaveBeenCalledWith(
        '/properties/1/units/',
        expect.any(FormData),
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      expect(result).toEqual(mockUnit);
    });
  });

  describe('updateUnit', () => {
    it('should update a unit', async () => {
      const updateData = { rent: 2600, deposit: 2600 };
      const mockResponse = { data: { ...mockUnit, ...updateData } };
      mockedApiClient.put.mockResolvedValue(mockResponse);

      const result = await propertyApi.units.updateUnit(1, 1, updateData);

      expect(mockedApiClient.put).toHaveBeenCalledWith(
        '/properties/1/units/1/',
        expect.any(FormData),
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      expect(result).toEqual(mockResponse.data);
    });
  });

  describe('deleteUnit', () => {
    it('should delete a unit', async () => {
      mockedApiClient.delete.mockResolvedValue({});

      await propertyApi.units.deleteUnit(1, 1);

      expect(mockedApiClient.delete).toHaveBeenCalledWith('/properties/1/units/1/');
    });
  });

  describe('updateUnitStatus', () => {
    it('should update unit status', async () => {
      const mockResponse = { data: { ...mockUnit, status: 'occupied' } };
      mockedApiClient.patch.mockResolvedValue(mockResponse);

      const result = await propertyApi.units.updateUnitStatus(1, 1, 'occupied');

      expect(mockedApiClient.patch).toHaveBeenCalledWith('/properties/1/units/1/status/', {
        status: 'occupied',
      });
      expect(result).toEqual(mockResponse.data);
    });
  });
});

describe('Analytics API Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getPropertyAnalytics', () => {
    it('should fetch property analytics', async () => {
      const mockAnalytics = {
        propertyId: 1,
        timeRange: 'last_30_days',
        revenue: [{ date: '2023-12-01', value: 10000 }],
        expenses: [{ date: '2023-12-01', value: 6000 }],
        occupancyRate: [{ date: '2023-12-01', value: 85 }],
        summary: {
          totalRevenue: 10000,
          totalExpenses: 6000,
          netIncome: 4000,
          roi: 12.5,
          occupancyRate: 85,
          maintenanceCosts: 2000,
          averageRent: 2500,
          unitTurnover: 2,
          lastUpdated: '2023-12-01T00:00:00Z',
        },
      };

      const mockResponse = { data: mockAnalytics };
      mockedApiClient.get.mockResolvedValue(mockResponse);

      const result = await propertyApi.analytics.getPropertyAnalytics(1, 'last_30_days');

      expect(mockedApiClient.get).toHaveBeenCalledWith('/properties/1/analytics/?time_range=last_30_days');
      expect(result).toEqual(mockAnalytics);
    });

    it('should fetch analytics with custom date range', async () => {
      const mockResponse = { data: {} };
      mockedApiClient.get.mockResolvedValue(mockResponse);

      await propertyApi.analytics.getPropertyAnalytics(
        1,
        'custom',
        '2023-01-01',
        '2023-12-31'
      );

      const calledUrl = mockedApiClient.get.mock.calls[0][0];
      expect(calledUrl).toContain('time_range=custom');
      expect(calledUrl).toContain('start_date=2023-01-01');
      expect(calledUrl).toContain('end_date=2023-12-31');
    });
  });

  describe('getPortfolioSummary', () => {
    it('should fetch portfolio summary', async () => {
      const mockSummary = {
        totalProperties: 5,
        totalUnits: 100,
        occupiedUnits: 85,
        availableUnits: 15,
        maintenanceUnits: 0,
        totalRevenue: 250000,
        totalExpenses: 150000,
        netIncome: 100000,
        averageOccupancyRate: 85,
        averageRoi: 12.5,
        topPerformingProperties: [mockProperty],
        recentMaintenanceRequests: [],
        upcomingLeaseExpirations: [],
        lastUpdated: '2023-12-01T00:00:00Z',
      };

      const mockResponse = { data: mockSummary };
      mockedApiClient.get.mockResolvedValue(mockResponse);

      const result = await propertyApi.analytics.getPortfolioSummary();

      expect(mockedApiClient.get).toHaveBeenCalledWith('/properties/portfolio/summary/');
      expect(result).toEqual(mockSummary);
    });
  });

  describe('getComparativeAnalytics', () => {
    it('should fetch comparative analytics', async () => {
      const mockComparison = { comparison: 'data' };
      const mockResponse = { data: mockComparison };
      mockedApiClient.post.mockResolvedValue(mockResponse);

      const result = await propertyApi.analytics.getComparativeAnalytics([1, 2], 'last_6_months');

      expect(mockedApiClient.post).toHaveBeenCalledWith('/properties/analytics/compare/', {
        property_ids: [1, 2],
        time_range: 'last_6_months',
      });
      expect(result).toEqual(mockComparison);
    });
  });
});

describe('Document API Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getDocuments', () => {
    it('should fetch property documents', async () => {
      const mockDocuments = [
        {
          id: 1,
          name: 'Test Document',
          type: 'contract',
          fileUrl: 'https://example.com/doc.pdf',
          fileSize: 1024000,
          mimeType: 'application/pdf',
          uploadedBy: {
            id: 1,
            email: 'test@example.com',
            username: 'testuser',
            firstName: 'Test',
            lastName: 'User',
            role: 'manager',
            isActive: true,
            dateJoined: '2023-01-01T00:00:00Z',
            lastLogin: '2023-12-01T00:00:00Z',
          },
          uploadedAt: '2023-12-01T00:00:00Z',
          isPublic: false,
          version: 1,
        },
      ];

      const mockResponse = { data: mockDocuments };
      mockedApiClient.get.mockResolvedValue(mockResponse);

      const result = await propertyApi.documents.getDocuments(1);

      expect(mockedApiClient.get).toHaveBeenCalledWith('/properties/1/documents/');
      expect(result).toEqual(mockDocuments);
    });
  });

  describe('uploadDocument', () => {
    it('should upload a document', async () => {
      const uploadData: DocumentUploadRequest = {
        propertyId: 1,
        name: 'Test Document',
        type: 'contract',
        file: new File([''], 'test.pdf'),
        isPublic: false,
      };

      const mockDocument = {
        id: 1,
        name: 'Test Document',
        type: 'contract',
        propertyId: 1,
      };

      const mockResponse = { data: mockDocument };
      mockedApiClient.post.mockResolvedValue(mockResponse);

      const result = await propertyApi.documents.uploadDocument(uploadData);

      expect(mockedApiClient.post).toHaveBeenCalledWith(
        '/properties/1/documents/',
        expect.any(FormData),
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      expect(result).toEqual(mockDocument);
    });
  });

  describe('deleteDocument', () => {
    it('should delete a document', async () => {
      mockedApiClient.delete.mockResolvedValue({});

      await propertyApi.documents.deleteDocument(1, 1);

      expect(mockedApiClient.delete).toHaveBeenCalledWith('/properties/1/documents/1/');
    });
  });

  describe('downloadDocument', () => {
    it('should download a document', async () => {
      const mockBlob = new Blob(['file content'], { type: 'application/pdf' });
      const mockResponse = { data: mockBlob };
      mockedApiClient.get.mockResolvedValue(mockResponse);

      const result = await propertyApi.documents.downloadDocument(1, 1);

      expect(mockedApiClient.get).toHaveBeenCalledWith('/properties/1/documents/1/download/', {
        responseType: 'blob',
      });
      expect(result).toEqual(mockBlob);
    });
  });
});

describe('Maintenance API Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getMaintenanceRequests', () => {
    it('should fetch maintenance requests for a property', async () => {
      const mockRequests = [
        {
          id: 1,
          propertyId: 1,
          title: 'Fix leaky faucet',
          description: 'Kitchen faucet is leaking',
          category: 'plumbing',
          priority: 'medium',
          status: 'submitted',
          requestedBy: {
            id: 1,
            email: 'tenant@example.com',
            username: 'tenant1',
            firstName: 'John',
            lastName: 'Tenant',
            role: 'tenant',
            isActive: true,
            dateJoined: '2023-01-01T00:00:00Z',
            lastLogin: '2023-12-01T00:00:00Z',
          },
          images: [],
          notes: [],
          createdAt: '2023-12-01T00:00:00Z',
          updatedAt: '2023-12-01T00:00:00Z',
        },
      ];

      const mockResponse = { data: mockRequests };
      mockedApiClient.get.mockResolvedValue(mockResponse);

      const result = await propertyApi.maintenance.getMaintenanceRequests(1);

      expect(mockedApiClient.get).toHaveBeenCalledWith('/properties/1/maintenance/?');
      expect(result).toEqual(mockRequests);
    });

    it('should fetch maintenance requests filtered by unit', async () => {
      const mockResponse = { data: [] };
      mockedApiClient.get.mockResolvedValue(mockResponse);

      await propertyApi.maintenance.getMaintenanceRequests(1, 101);

      expect(mockedApiClient.get).toHaveBeenCalledWith('/properties/1/maintenance/?unit_id=101');
    });
  });

  describe('createMaintenanceRequest', () => {
    it('should create a maintenance request', async () => {
      const createData: MaintenanceRequestCreate = {
        propertyId: 1,
        unitId: 101,
        title: 'Fix broken window',
        description: 'Bedroom window won\'t close',
        category: 'other',
        priority: 'high',
      };

      const mockRequest = {
        id: 2,
        ...createData,
        status: 'submitted',
        requestedBy: {
          id: 1,
          email: 'tenant@example.com',
          username: 'tenant1',
          firstName: 'John',
          lastName: 'Tenant',
          role: 'tenant',
          isActive: true,
          dateJoined: '2023-01-01T00:00:00Z',
          lastLogin: '2023-12-01T00:00:00Z',
        },
        images: [],
        notes: [],
        createdAt: '2023-12-01T00:00:00Z',
        updatedAt: '2023-12-01T00:00:00Z',
      };

      const mockResponse = { data: mockRequest };
      mockedApiClient.post.mockResolvedValue(mockResponse);

      const result = await propertyApi.maintenance.createMaintenanceRequest(createData);

      expect(mockedApiClient.post).toHaveBeenCalledWith(
        '/properties/1/maintenance/',
        expect.any(FormData),
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      expect(result).toEqual(mockRequest);
    });
  });

  describe('updateMaintenanceRequest', () => {
    it('should update a maintenance request', async () => {
      const updateData = {
        id: 1,
        status: 'in_progress' as const,
        estimatedCost: 150,
      };

      const mockResponse = { data: updateData };
      mockedApiClient.put.mockResolvedValue(mockResponse);

      const result = await propertyApi.maintenance.updateMaintenanceRequest(1, 1, updateData);

      expect(mockedApiClient.put).toHaveBeenCalledWith('/properties/1/maintenance/1/', updateData);
      expect(result).toEqual(updateData);
    });
  });

  describe('deleteMaintenanceRequest', () => {
    it('should delete a maintenance request', async () => {
      mockedApiClient.delete.mockResolvedValue({});

      await propertyApi.maintenance.deleteMaintenanceRequest(1, 1);

      expect(mockedApiClient.delete).toHaveBeenCalledWith('/properties/1/maintenance/1/');
    });
  });
});

describe('Search API Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('searchProperties', () => {
    it('should search properties with query only', async () => {
      const mockResponse = { data: [mockProperty] };
      mockedApiClient.get.mockResolvedValue(mockResponse);

      const result = await propertyApi.search.searchProperties('test query');

      expect(mockedApiClient.get).toHaveBeenCalledWith('/properties/search/?search=test%20query');
      expect(result).toEqual([mockProperty]);
    });

    it('should search properties with filters', async () => {
      const filters = {
        propertyType: ['apartment'],
        status: ['active'],
        minPrice: 1000,
        maxPrice: 5000,
      };

      const mockResponse = { data: [mockProperty] };
      mockedApiClient.get.mockResolvedValue(mockResponse);

      await propertyApi.search.searchProperties('test', filters);

      const calledUrl = mockedApiClient.get.mock.calls[0][0];
      expect(calledUrl).toContain('search=test');
      expect(calledUrl).toContain('propertyType[]=apartment');
      expect(calledUrl).toContain('status[]=active');
      expect(calledUrl).toContain('minPrice=1000');
      expect(calledUrl).toContain('maxPrice=5000');
    });
  });

  describe('getSavedSearches', () => {
    it('should fetch saved searches', async () => {
      const mockSavedSearches = [
        {
          id: 1,
          name: 'My Search',
          filters: { propertyType: ['apartment'] },
          sort: { field: 'name', direction: 'asc' },
          createdBy: {
            id: 1,
            email: 'user@example.com',
            username: 'user1',
            firstName: 'User',
            lastName: 'One',
            role: 'manager',
            isActive: true,
            dateJoined: '2023-01-01T00:00:00Z',
            lastLogin: '2023-12-01T00:00:00Z',
          },
          createdAt: '2023-01-01T00:00:00Z',
          isPublic: false,
          useCount: 5,
          lastUsed: '2023-12-01T00:00:00Z',
        },
      ];

      const mockResponse = { data: mockSavedSearches };
      mockedApiClient.get.mockResolvedValue(mockResponse);

      const result = await propertyApi.search.getSavedSearches();

      expect(mockedApiClient.get).toHaveBeenCalledWith('/properties/searches/');
      expect(result).toEqual(mockSavedSearches);
    });
  });

  describe('saveSearch', () => {
    it('should save a search', async () => {
      const filters = { propertyType: ['apartment'] };
      const mockSavedSearch = {
        id: 2,
        name: 'New Search',
        filters,
        sort: { field: 'name', direction: 'asc' },
        createdBy: {
          id: 1,
          email: 'user@example.com',
          username: 'user1',
          firstName: 'User',
          lastName: 'One',
          role: 'manager',
          isActive: true,
          dateJoined: '2023-01-01T00:00:00Z',
          lastLogin: '2023-12-01T00:00:00Z',
        },
        createdAt: '2023-12-01T00:00:00Z',
        isPublic: false,
        useCount: 0,
        lastUsed: '2023-12-01T00:00:00Z',
      };

      const mockResponse = { data: mockSavedSearch };
      mockedApiClient.post.mockResolvedValue(mockResponse);

      const result = await propertyApi.search.saveSearch('New Search', filters);

      expect(mockedApiClient.post).toHaveBeenCalledWith('/properties/searches/', {
        name: 'New Search',
        filters,
      });
      expect(result).toEqual(mockSavedSearch);
    });
  });

  describe('deleteSavedSearch', () => {
    it('should delete a saved search', async () => {
      mockedApiClient.delete.mockResolvedValue({});

      await propertyApi.search.deleteSavedSearch(1);

      expect(mockedApiClient.delete).toHaveBeenCalledWith('/properties/searches/1/');
    });
  });
});