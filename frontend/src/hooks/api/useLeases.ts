// 🟢 WORKING: React Query hooks for lease management

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSnackbar } from 'notistack';
import {
  leaseApi,
  applicationApi,
  renewalApi,
  paymentApi,
  violationApi,
  documentApi,
  templateApi,
  dashboardApi
} from '@/services/api/leaseApi';
import type {
  Lease,
  LeaseApplication,
  LeaseRenewal,
  LeaseViolation,
  LeaseDocument,
  LeaseTemplate,
  RentPayment,
  PaymentSchedule,
  LeaseDashboardData,
  TenantPortalDashboard,
  LeaseListRequest,
  LeaseCreateRequest,
  LeaseUpdateRequest,
  PaginatedResponse
} from '@/types';

// 🟢 WORKING: Lease Query Hooks

export const useLeases = (params?: LeaseListRequest) => {
  return useQuery({
    queryKey: ['leases', params],
    queryFn: () => leaseApi.getLeases(params),
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  });
};

export const useLease = (id: number, includeDetails = true) => {
  return useQuery({
    queryKey: ['lease', id, includeDetails],
    queryFn: () => leaseApi.getLease(id, includeDetails),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
};

export const useLeaseDashboard = (timeRange?: string) => {
  return useQuery({
    queryKey: ['lease-dashboard', timeRange],
    queryFn: () => dashboardApi.getLeaseDashboard(timeRange),
    staleTime: 2 * 60 * 1000, // 2 minutes for dashboard data
    gcTime: 5 * 60 * 1000,
  });
};

// 🟢 WORKING: Lease Mutation Hooks

export const useCreateLease = () => {
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();

  return useMutation({
    mutationFn: (data: LeaseCreateRequest) => leaseApi.createLease(data),
    onSuccess: (newLease) => {
      // Invalidate and refetch lease queries
      queryClient.invalidateQueries({ queryKey: ['leases'] });
      queryClient.invalidateQueries({ queryKey: ['lease-dashboard'] });
      
      // Add to cache
      queryClient.setQueryData(['lease', newLease.id], newLease);
      
      enqueueSnackbar('Lease created successfully', { variant: 'success' });
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to create lease', { variant: 'error' });
    }
  });
};

export const useUpdateLease = () => {
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();

  return useMutation({
    mutationFn: ({ id, updates }: { id: number; updates: LeaseUpdateRequest }) => 
      leaseApi.updateLease(id, updates),
    onSuccess: (updatedLease) => {
      // Update specific lease in cache
      queryClient.setQueryData(['lease', updatedLease.id], updatedLease);
      
      // Invalidate list queries
      queryClient.invalidateQueries({ queryKey: ['leases'] });
      queryClient.invalidateQueries({ queryKey: ['lease-dashboard'] });
      
      enqueueSnackbar('Lease updated successfully', { variant: 'success' });
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to update lease', { variant: 'error' });
    }
  });
};

export const useDeleteLease = () => {
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();

  return useMutation({
    mutationFn: (id: number) => leaseApi.deleteLease(id),
    onSuccess: (_, deletedId) => {
      // Remove from cache
      queryClient.removeQueries({ queryKey: ['lease', deletedId] });
      
      // Invalidate list queries
      queryClient.invalidateQueries({ queryKey: ['leases'] });
      queryClient.invalidateQueries({ queryKey: ['lease-dashboard'] });
      
      enqueueSnackbar('Lease deleted successfully', { variant: 'success' });
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to delete lease', { variant: 'error' });
    }
  });
};

export const useTerminateLease = () => {
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();

  return useMutation({
    mutationFn: ({ id, data }: { 
      id: number; 
      data: { terminationDate: string; reason: string; notice?: string }
    }) => leaseApi.terminateLease(id, data),
    onSuccess: (updatedLease) => {
      queryClient.setQueryData(['lease', updatedLease.id], updatedLease);
      queryClient.invalidateQueries({ queryKey: ['leases'] });
      queryClient.invalidateQueries({ queryKey: ['lease-dashboard'] });
      
      enqueueSnackbar('Lease terminated successfully', { variant: 'success' });
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to terminate lease', { variant: 'error' });
    }
  });
};

// 🟢 WORKING: Application Query Hooks

export const useApplications = (params?: {
  page?: number;
  pageSize?: number;
  status?: string[];
  propertyId?: number[];
}) => {
  return useQuery({
    queryKey: ['applications', params],
    queryFn: () => applicationApi.getApplications(params),
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
};

export const useApplication = (id: number) => {
  return useQuery({
    queryKey: ['application', id],
    queryFn: () => applicationApi.getApplication(id),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
};

// 🟢 WORKING: Application Mutation Hooks

export const useCreateApplication = () => {
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();

  return useMutation({
    mutationFn: (data: Partial<LeaseApplication>) => applicationApi.createApplication(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['applications'] });
      queryClient.invalidateQueries({ queryKey: ['lease-dashboard'] });
      enqueueSnackbar('Application created successfully', { variant: 'success' });
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to create application', { variant: 'error' });
    }
  });
};

export const useReviewApplication = () => {
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();

  return useMutation({
    mutationFn: ({ id, reviewData }: {
      id: number;
      reviewData: {
        approved: boolean;
        reason?: string;
        conditions?: string[];
        alternativeOffers?: any[];
      }
    }) => applicationApi.reviewApplication(id, reviewData),
    onSuccess: (updatedApplication) => {
      queryClient.setQueryData(['application', updatedApplication.id], updatedApplication);
      queryClient.invalidateQueries({ queryKey: ['applications'] });
      queryClient.invalidateQueries({ queryKey: ['lease-dashboard'] });
      
      enqueueSnackbar('Application reviewed successfully', { variant: 'success' });
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to review application', { variant: 'error' });
    }
  });
};

// 🟢 WORKING: Renewal Query Hooks

export const useRenewals = (leaseId?: number) => {
  return useQuery({
    queryKey: ['renewals', leaseId],
    queryFn: () => renewalApi.getRenewals(leaseId),
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
};

export const useCreateRenewalOffer = () => {
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();

  return useMutation({
    mutationFn: ({ leaseId, renewalData }: {
      leaseId: number;
      renewalData: {
        newRent: number;
        rentIncrease: number;
        newTermLength: number;
        responseDeadline: string;
        offerTerms?: any;
      }
    }) => renewalApi.createRenewalOffer(leaseId, renewalData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['renewals'] });
      queryClient.invalidateQueries({ queryKey: ['lease-dashboard'] });
      enqueueSnackbar('Renewal offer created successfully', { variant: 'success' });
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to create renewal offer', { variant: 'error' });
    }
  });
};

// 🟢 WORKING: Payment Query Hooks

export const usePayments = (leaseId: number) => {
  return useQuery({
    queryKey: ['payments', leaseId],
    queryFn: () => paymentApi.getPayments(leaseId),
    enabled: !!leaseId,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
};

export const usePaymentSchedule = (leaseId: number) => {
  return useQuery({
    queryKey: ['payment-schedule', leaseId],
    queryFn: () => paymentApi.getPaymentSchedule(leaseId),
    enabled: !!leaseId,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
};

export const useRecordPayment = () => {
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();

  return useMutation({
    mutationFn: ({ leaseId, paymentData }: {
      leaseId: number;
      paymentData: {
        amount: number;
        type: string;
        paidDate: string;
        method?: string;
        reference?: string;
      }
    }) => paymentApi.recordPayment(leaseId, paymentData),
    onSuccess: (_, { leaseId }) => {
      queryClient.invalidateQueries({ queryKey: ['payments', leaseId] });
      queryClient.invalidateQueries({ queryKey: ['payment-schedule', leaseId] });
      queryClient.invalidateQueries({ queryKey: ['lease-dashboard'] });
      
      enqueueSnackbar('Payment recorded successfully', { variant: 'success' });
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to record payment', { variant: 'error' });
    }
  });
};

// 🟢 WORKING: Violation Query Hooks

export const useViolations = (leaseId: number) => {
  return useQuery({
    queryKey: ['violations', leaseId],
    queryFn: () => violationApi.getViolations(leaseId),
    enabled: !!leaseId,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
};

export const useReportViolation = () => {
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();

  return useMutation({
    mutationFn: ({ leaseId, violationData }: {
      leaseId: number;
      violationData: {
        type: string;
        category: string;
        description: string;
        severity: string;
        dateOccurred: string;
        evidence?: File[];
      }
    }) => violationApi.reportViolation(leaseId, violationData),
    onSuccess: (_, { leaseId }) => {
      queryClient.invalidateQueries({ queryKey: ['violations', leaseId] });
      queryClient.invalidateQueries({ queryKey: ['lease-dashboard'] });
      
      enqueueSnackbar('Violation reported successfully', { variant: 'success' });
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to report violation', { variant: 'error' });
    }
  });
};

// 🟢 WORKING: Document Query Hooks

export const useDocuments = (leaseId: number) => {
  return useQuery({
    queryKey: ['documents', leaseId],
    queryFn: () => documentApi.getDocuments(leaseId),
    enabled: !!leaseId,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
};

export const useGenerateDocument = () => {
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();

  return useMutation({
    mutationFn: ({ leaseId, documentData }: {
      leaseId: number;
      documentData: {
        type: string;
        templateId?: number;
        variables?: Record<string, any>;
      }
    }) => documentApi.generateDocument(leaseId, documentData),
    onSuccess: (_, { leaseId }) => {
      queryClient.invalidateQueries({ queryKey: ['documents', leaseId] });
      enqueueSnackbar('Document generated successfully', { variant: 'success' });
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to generate document', { variant: 'error' });
    }
  });
};

// 🟢 WORKING: Template Query Hooks

export const useTemplates = (propertyType?: string) => {
  return useQuery({
    queryKey: ['templates', propertyType],
    queryFn: () => templateApi.getTemplates(propertyType),
    staleTime: 10 * 60 * 1000, // Templates don't change often
    gcTime: 30 * 60 * 1000,
  });
};

export const useTemplate = (id: number) => {
  return useQuery({
    queryKey: ['template', id],
    queryFn: () => templateApi.getTemplate(id),
    enabled: !!id,
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });
};

// 🟢 WORKING: Tenant Portal Hook

export const useTenantPortal = (leaseId: number) => {
  return useQuery({
    queryKey: ['tenant-portal', leaseId],
    queryFn: () => dashboardApi.getTenantPortal(leaseId),
    enabled: !!leaseId,
    staleTime: 2 * 60 * 1000,
    gcTime: 5 * 60 * 1000,
  });
};

// 🟢 WORKING: Analytics Hook

export const useLeaseAnalytics = (filters?: {
  propertyId?: number[];
  dateRange?: string;
  groupBy?: string;
}) => {
  return useQuery({
    queryKey: ['lease-analytics', filters],
    queryFn: () => dashboardApi.getLeaseAnalytics(filters),
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
};