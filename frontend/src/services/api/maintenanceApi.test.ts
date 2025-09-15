// 🟢 WORKING: Unit Tests for Maintenance API Service
// Testing core maintenance API functionality for Phase 5 Sprint 5

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { maintenanceApi } from './maintenanceApi';
import { apiClient } from './axiosConfig';
import {
  WorkOrder,
  WorkOrderCreateRequest,
  MaintenanceRequestDetailed,
  VendorDetailed,
  MaintenanceRequestCreate,
} from '../../types';

// Mock axios client
vi.mock('./axiosConfig', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

const mockedApiClient = vi.mocked(apiClient);

describe('MaintenanceAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  describe('Work Orders API', () => {
    const mockWorkOrder: WorkOrder = {
      id: 1,
      propertyId: 1,
      unitId: 1,
      title: 'Fix leaky faucet',
      description: 'Kitchen faucet is dripping',
      category: 'plumbing',
      priority: 'medium',
      status: 'created',
      type: 'reactive',
      isEmergency: false,
      images: [],
      attachments: [],
      notes: [],
      timeEntries: [],
      materials: [],
      createdBy: {
        id: 1,
        email: 'admin@leasemax.com',
        username: 'admin',
        firstName: 'Admin',
        lastName: 'User',
        role: 'admin',
        isActive: true,
        dateJoined: '2024-01-01T00:00:00Z',
        lastLogin: null,
      },
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-01T00:00:00Z',
    };

    it('should fetch work orders with filters', async () => {
      const mockResponse = {
        data: {
          count: 1,
          next: null,
          previous: null,
          results: [mockWorkOrder],
        },
      };
      
      mockedApiClient.get.mockResolvedValueOnce(mockResponse);

      const result = await maintenanceApi.workOrders.getWorkOrders({
        filters: { priority: ['high'] },
        includeProperty: true,
      });

      expect(mockedApiClient.get).toHaveBeenCalledWith('/maintenance/work-orders/', {
        params: expect.objectContaining({
          priority: 'high',
          include_property: true,
        }),
      });
      expect(result).toEqual(mockResponse.data);
    });

    it('should get a single work order', async () => {
      const mockResponse = {
        data: { data: mockWorkOrder },
      };
      
      mockedApiClient.get.mockResolvedValueOnce(mockResponse);

      const result = await maintenanceApi.workOrders.getWorkOrder(1);

      expect(mockedApiClient.get).toHaveBeenCalledWith('/maintenance/work-orders/1/');
      expect(result).toEqual(mockWorkOrder);
    });

    it('should create a work order with form data', async () => {
      const createRequest: WorkOrderCreateRequest = {
        propertyId: 1,
        title: 'Test Work Order',
        description: 'Test description',
        category: 'plumbing',
        priority: 'medium',
        type: 'reactive',
        isEmergency: false,
      };

      const mockResponse = {
        data: { data: mockWorkOrder },
      };
      
      mockedApiClient.post.mockResolvedValueOnce(mockResponse);

      const result = await maintenanceApi.workOrders.createWorkOrder(createRequest);

      expect(mockedApiClient.post).toHaveBeenCalledWith(
        '/maintenance/work-orders/',
        expect.any(FormData),
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      expect(result).toEqual(mockWorkOrder);
    });

    it('should update work order status', async () => {
      const mockResponse = {
        data: { data: { ...mockWorkOrder, status: 'in_progress' } },
      };
      
      mockedApiClient.post.mockResolvedValueOnce(mockResponse);

      const result = await maintenanceApi.workOrders.updateStatus(1, 'in_progress', 'Started work');

      expect(mockedApiClient.post).toHaveBeenCalledWith('/maintenance/work-orders/1/status/', {
        status: 'in_progress',
        notes: 'Started work',
      });
      expect(result.status).toEqual('in_progress');
    });

    it('should assign work order to technician', async () => {
      const mockResponse = {
        data: { data: { ...mockWorkOrder, assignedTo: { id: 2, firstName: 'Tech', lastName: 'User' } } },
      };
      
      mockedApiClient.post.mockResolvedValueOnce(mockResponse);

      const result = await maintenanceApi.workOrders.assignWorkOrder(1, 2, 'technician');

      expect(mockedApiClient.post).toHaveBeenCalledWith('/maintenance/work-orders/1/assign/', {
        assignee_id: 2,
        assignee_type: 'technician',
      });
      expect(result.assignedTo?.id).toEqual(2);
    });

    it('should handle work order completion', async () => {
      const completionData = {
        actualCost: 150.00,
        laborCost: 100.00,
        materialsCost: 50.00,
        notes: 'Work completed successfully',
      };

      const mockResponse = {
        data: { data: { ...mockWorkOrder, status: 'completed', ...completionData } },
      };
      
      mockedApiClient.post.mockResolvedValueOnce(mockResponse);

      const result = await maintenanceApi.workOrders.completeWorkOrder(1, completionData);

      expect(mockedApiClient.post).toHaveBeenCalledWith('/maintenance/work-orders/1/complete/', completionData);
      expect(result.status).toEqual('completed');
      expect(result.actualCost).toEqual(150.00);
    });
  });

  describe('Maintenance Requests API', () => {
    const mockRequest: MaintenanceRequestDetailed = {
      id: 1,
      propertyId: 1,
      title: 'AC not working',
      description: 'Air conditioning stopped cooling',
      category: 'hvac',
      priority: 'high',
      status: 'submitted',
      requestedBy: {
        id: 1,
        email: 'tenant@example.com',
        username: 'tenant',
        firstName: 'John',
        lastName: 'Doe',
        role: 'tenant',
        isActive: true,
        dateJoined: '2024-01-01T00:00:00Z',
        lastLogin: null,
      },
      reportingMethod: 'online_portal',
      contactPreference: 'email',
      workOrders: [],
      followUpRequired: false,
      timeline: [],
      images: [],
      notes: [],
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-01T00:00:00Z',
    };

    it('should fetch maintenance requests', async () => {
      const mockResponse = {
        data: {
          count: 1,
          next: null,
          previous: null,
          results: [mockRequest],
        },
      };
      
      mockedApiClient.get.mockResolvedValueOnce(mockResponse);

      const result = await maintenanceApi.requests.getRequests({
        filters: { category: ['hvac'] },
      });

      expect(mockedApiClient.get).toHaveBeenCalledWith('/maintenance/requests/', {
        params: expect.objectContaining({
          category: 'hvac',
        }),
      });
      expect(result).toEqual(mockResponse.data);
    });

    it('should create a maintenance request with images', async () => {
      const createRequest: MaintenanceRequestCreate = {
        propertyId: 1,
        title: 'Test Request',
        description: 'Test description',
        category: 'plumbing',
        priority: 'medium',
        images: [new File(['test'], 'test.jpg', { type: 'image/jpeg' })],
      };

      const mockResponse = {
        data: { data: mockRequest },
      };
      
      mockedApiClient.post.mockResolvedValueOnce(mockResponse);

      const result = await maintenanceApi.requests.createRequest(createRequest);

      expect(mockedApiClient.post).toHaveBeenCalledWith(
        '/maintenance/requests/',
        expect.any(FormData),
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      expect(result).toEqual(mockRequest);
    });

    it('should convert request to work order', async () => {
      const mockWorkOrder: WorkOrder = {
        id: 1,
        propertyId: 1,
        requestId: 1,
        title: mockRequest.title,
        description: mockRequest.description,
        category: mockRequest.category,
        priority: mockRequest.priority,
        status: 'created',
        type: 'reactive',
        isEmergency: false,
        images: [],
        attachments: [],
        notes: [],
        timeEntries: [],
        materials: [],
        createdBy: mockRequest.requestedBy,
        createdAt: '2024-01-01T00:00:00Z',
        updatedAt: '2024-01-01T00:00:00Z',
      };

      const mockResponse = {
        data: { data: mockWorkOrder },
      };
      
      mockedApiClient.post.mockResolvedValueOnce(mockResponse);

      const result = await maintenanceApi.requests.convertToWorkOrder(1);

      expect(mockedApiClient.post).toHaveBeenCalledWith('/maintenance/requests/1/convert-to-work-order/', undefined);
      expect(result).toEqual(mockWorkOrder);
      expect(result.requestId).toEqual(1);
    });

    it('should get tenant dashboard data', async () => {
      const mockDashboard = {
        openRequests: [mockRequest],
        recentRequests: [mockRequest],
        quickStats: {
          totalRequests: 5,
          openRequests: 2,
          completedRequests: 3,
          averageResolutionTime: 48,
        },
      };

      const mockResponse = {
        data: { data: mockDashboard },
      };
      
      mockedApiClient.get.mockResolvedValueOnce(mockResponse);

      const result = await maintenanceApi.requests.getTenantDashboard();

      expect(mockedApiClient.get).toHaveBeenCalledWith('/maintenance/requests/tenant-dashboard/');
      expect(result).toEqual(mockDashboard);
    });
  });

  describe('Vendor API', () => {
    const mockVendor: VendorDetailed = {
      id: 1,
      name: 'ABC Plumbing',
      email: 'contact@abcplumbing.com',
      phone: '555-0123',
      businessType: 'corporation',
      licenseNumber: 'PL-123456',
      specialties: ['Plumbing', 'HVAC'],
      rating: 4.5,
      isActive: true,
      insuranceInfo: {
        carrier: 'State Farm',
        policyNumber: 'SF-789456',
        coverage: 1000000,
        expirationDate: '2025-12-31',
        isActive: true,
      },
      serviceAreas: ['Downtown', 'Midtown'],
      availability: {
        workingHours: {
          monday: { isWorking: true, startTime: '08:00', endTime: '17:00' },
          tuesday: { isWorking: true, startTime: '08:00', endTime: '17:00' },
          wednesday: { isWorking: true, startTime: '08:00', endTime: '17:00' },
          thursday: { isWorking: true, startTime: '08:00', endTime: '17:00' },
          friday: { isWorking: true, startTime: '08:00', endTime: '17:00' },
          saturday: { isWorking: false },
          sunday: { isWorking: false },
        },
        emergencyAvailability: true,
        blackoutDates: [],
        responseTime: 'same_day',
      },
      pricingStructure: {
        type: 'hourly',
        hourlyRate: 85.00,
        flatRateServices: [],
        emergencyMultiplier: 1.5,
      },
      qualifications: [],
      performanceMetrics: {
        totalWorkOrders: 50,
        completedWorkOrders: 48,
        averageRating: 4.5,
        totalReviews: 25,
        onTimeCompletion: 96,
        averageResponseTime: 2,
        averageResolutionTime: 24,
        repeatCustomerRate: 80,
        totalRevenue: 12500,
        averageInvoiceAmount: 260,
        disputedInvoices: 0,
      },
      documents: [],
      reviews: [],
      paymentTerms: {
        method: 'check',
        schedule: 'net_terms',
        netDays: 30,
        requiresPO: false,
      },
      communicationPreferences: {
        preferredMethod: 'email',
        workOrderNotifications: true,
        paymentNotifications: true,
        performanceNotifications: true,
        marketingOptIn: false,
      },
      onboardingStatus: {
        status: 'completed',
        completedSteps: ['registration', 'verification', 'insurance'],
        pendingSteps: [],
        documents: [],
      },
      lastActiveDate: '2024-01-01T00:00:00Z',
    };

    it('should fetch vendors with filters', async () => {
      const mockResponse = {
        data: {
          count: 1,
          next: null,
          previous: null,
          results: [mockVendor],
        },
      };
      
      mockedApiClient.get.mockResolvedValueOnce(mockResponse);

      const result = await maintenanceApi.vendors.getVendors({
        specialties: ['Plumbing'],
        isActive: true,
      });

      expect(mockedApiClient.get).toHaveBeenCalledWith('/maintenance/vendors/', {
        params: expect.objectContaining({
          specialties: 'Plumbing',
          is_active: true,
        }),
      });
      expect(result).toEqual(mockResponse.data);
    });

    it('should get vendor performance metrics', async () => {
      const mockMetrics = {
        totalJobs: 50,
        completedJobs: 48,
        averageRating: 4.5,
        onTimePercentage: 96,
      };

      const mockResponse = {
        data: { data: mockMetrics },
      };
      
      mockedApiClient.get.mockResolvedValueOnce(mockResponse);

      const result = await maintenanceApi.vendors.getVendorMetrics(1, 'last_30_days');

      expect(mockedApiClient.get).toHaveBeenCalledWith('/maintenance/vendors/1/metrics/', {
        params: { time_range: 'last_30_days' },
      });
      expect(result).toEqual(mockMetrics);
    });

    it('should rate vendor performance', async () => {
      const rating = {
        overallRating: 5,
        categories: [{ category: 'Quality', rating: 5 }],
        review: 'Excellent work!',
        wouldRecommend: true,
      };

      mockedApiClient.post.mockResolvedValueOnce({ data: {} });

      await maintenanceApi.vendors.rateVendor(1, 123, rating);

      expect(mockedApiClient.post).toHaveBeenCalledWith('/maintenance/vendors/1/rate/', {
        work_order_id: 123,
        ...rating,
      });
    });
  });

  describe('Dashboard API', () => {
    it('should fetch dashboard data', async () => {
      const mockDashboard = {
        summary: {
          totalWorkOrders: 100,
          openWorkOrders: 25,
          completedWorkOrders: 70,
          emergencyWorkOrders: 5,
        },
        recentWorkOrders: [],
        pendingRequests: [],
        upcomingPreventive: [],
        alerts: [],
        metrics: {
          responseTime: 4.2,
          resolutionTime: 36.5,
          customerSatisfaction: 4.3,
        },
      };

      const mockResponse = {
        data: { data: mockDashboard },
      };
      
      mockedApiClient.get.mockResolvedValueOnce(mockResponse);

      const result = await maintenanceApi.dashboard.getDashboardData('last_30_days');

      expect(mockedApiClient.get).toHaveBeenCalledWith('/maintenance/dashboard/', {
        params: { time_range: 'last_30_days' },
      });
      expect(result).toEqual(mockDashboard);
    });

    it('should get KPI metrics', async () => {
      const mockKPIs = {
        responseTime: 4.2,
        resolutionTime: 36.5,
        firstTimeFixRate: 85.5,
        customerSatisfaction: 4.3,
        budgetUtilization: 78.2,
        workOrderCompletionRate: 94.1,
      };

      const mockResponse = {
        data: { data: mockKPIs },
      };
      
      mockedApiClient.get.mockResolvedValueOnce(mockResponse);

      const result = await maintenanceApi.dashboard.getKPIMetrics('last_month');

      expect(mockedApiClient.get).toHaveBeenCalledWith('/maintenance/kpis/', {
        params: { time_range: 'last_month' },
      });
      expect(result).toEqual(mockKPIs);
    });
  });

  describe('Error Handling', () => {
    it('should handle API errors gracefully', async () => {
      const error = new Error('Network error');
      mockedApiClient.get.mockRejectedValueOnce(error);

      await expect(maintenanceApi.workOrders.getWorkOrders()).rejects.toThrow('Network error');
    });

    it('should handle 404 errors for single resource', async () => {
      const error = { response: { status: 404 } };
      mockedApiClient.get.mockRejectedValueOnce(error);

      await expect(maintenanceApi.workOrders.getWorkOrder(999)).rejects.toEqual(error);
    });
  });

  describe('File Upload Handling', () => {
    it('should handle image uploads in work order creation', async () => {
      const createRequest: WorkOrderCreateRequest = {
        propertyId: 1,
        title: 'Test with Images',
        description: 'Test description',
        category: 'plumbing',
        priority: 'medium',
        type: 'reactive',
        isEmergency: false,
        images: [
          new File(['test1'], 'test1.jpg', { type: 'image/jpeg' }),
          new File(['test2'], 'test2.png', { type: 'image/png' }),
        ],
      };

      const mockResponse = {
        data: { data: { id: 1 } },
      };
      
      mockedApiClient.post.mockResolvedValueOnce(mockResponse);

      await maintenanceApi.workOrders.createWorkOrder(createRequest);

      expect(mockedApiClient.post).toHaveBeenCalledWith(
        '/maintenance/work-orders/',
        expect.any(FormData),
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
    });

    it('should handle additional image uploads for existing work orders', async () => {
      const images = [new File(['test'], 'progress.jpg', { type: 'image/jpeg' })];
      const mockResponse = {
        data: { data: [{ id: 1, url: '/media/images/progress.jpg', type: 'progress' }] },
      };
      
      mockedApiClient.post.mockResolvedValueOnce(mockResponse);

      const result = await maintenanceApi.workOrders.uploadImages(1, images, 'progress');

      expect(mockedApiClient.post).toHaveBeenCalledWith(
        '/maintenance/work-orders/1/images/',
        expect.any(FormData),
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      expect(result).toHaveLength(1);
      expect(result[0].type).toBe('progress');
    });
  });
});