# LeaseMax Frontend-Backend API Integration Guide

## Overview

This document provides comprehensive guidance on how the LeaseMax React frontend integrates with the Django REST API backend. It covers authentication patterns, API client architecture, error handling, real-time communication, and best practices for API consumption.

## Table of Contents

1. [API Client Architecture](#api-client-architecture)
2. [Authentication Integration](#authentication-integration)
3. [Error Handling Patterns](#error-handling-patterns)
4. [Request/Response Patterns](#requestresponse-patterns)
5. [Real-Time Communication](#real-time-communication)
6. [File Upload Integration](#file-upload-integration)
7. [Performance Optimization](#performance-optimization)
8. [Testing API Integration](#testing-api-integration)
9. [Environment Configuration](#environment-configuration)
10. [Troubleshooting Guide](#troubleshooting-guide)

---

## API Client Architecture

### Base API Client Configuration

The frontend uses Axios as the HTTP client with comprehensive configuration for authentication, error handling, and request/response interceptors.

```typescript
// src/api/clients/axios.client.ts
import axios, { AxiosRequestConfig, AxiosResponse, AxiosError } from 'axios';
import { store } from '../store';
import { refreshToken, logout } from '../store/slices/authSlice';

// Create axios instance with base configuration
const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/v1',
  timeout: 15000, // 15 second timeout
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
});

// Request interceptor for authentication
apiClient.interceptors.request.use(
  (config: AxiosRequestConfig) => {
    const state = store.getState();
    const token = state.auth.accessToken;
    
    if (token) {
      config.headers = {
        ...config.headers,
        Authorization: `Bearer ${token}`,
      };
    }
    
    // Add tenant context if available
    const tenantId = state.auth.user?.tenant_id;
    if (tenantId) {
      config.headers['X-Tenant-ID'] = tenantId;
    }
    
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for error handling and token refresh
apiClient.interceptors.response.use(
  (response: AxiosResponse) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as AxiosRequestConfig & { _retry?: boolean };
    
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      
      try {
        await store.dispatch(refreshToken());
        return apiClient(originalRequest);
      } catch (refreshError) {
        store.dispatch(logout());
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }
    
    return Promise.reject(error);
  }
);

export default apiClient;
```

### API Response Interface

All API responses follow a consistent structure:

```typescript
// src/types/api.ts
export interface APIResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  meta: {
    timestamp: string;
    version: string;
    tenant: string;
  };
  pagination?: {
    count: number;
    next: string | null;
    previous: string | null;
    page_size: number;
    page: number;
    total_pages: number;
  };
}

export interface APIError {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Record<string, string[]>;
  };
  meta: {
    timestamp: string;
    version: string;
    tenant: string;
  };
}
```

### Service Layer Architecture

Each business domain has its own service module:

```typescript
// src/services/api/propertyService.ts
import apiClient from '../clients/axios.client';
import { Property, CreatePropertyData, UpdatePropertyData, PropertyFilters } from '../../types';

export class PropertyService {
  private basePath = '/properties';

  async getProperties(filters?: PropertyFilters): Promise<APIResponse<Property[]>> {
    const params = new URLSearchParams();
    
    if (filters) {
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          params.append(key, String(value));
        }
      });
    }

    const response = await apiClient.get(`${this.basePath}/?${params}`);
    return response.data;
  }

  async getProperty(id: string): Promise<APIResponse<Property>> {
    const response = await apiClient.get(`${this.basePath}/${id}/`);
    return response.data;
  }

  async createProperty(data: CreatePropertyData): Promise<APIResponse<Property>> {
    const response = await apiClient.post(`${this.basePath}/`, data);
    return response.data;
  }

  async updateProperty(id: string, data: UpdatePropertyData): Promise<APIResponse<Property>> {
    const response = await apiClient.put(`${this.basePath}/${id}/`, data);
    return response.data;
  }

  async deleteProperty(id: string): Promise<APIResponse<void>> {
    const response = await apiClient.delete(`${this.basePath}/${id}/`);
    return response.data;
  }

  async searchProperties(query: string): Promise<APIResponse<Property[]>> {
    const response = await apiClient.get(`${this.basePath}/search/?q=${encodeURIComponent(query)}`);
    return response.data;
  }
}

export const propertyService = new PropertyService();
```

---

## Authentication Integration

### JWT Token Flow

The authentication system uses JWT tokens with automatic refresh:

```typescript
// src/services/api/authService.ts
import apiClient from '../clients/axios.client';
import { User, LoginCredentials, RegisterData, TokenResponse } from '../../types';

export class AuthService {
  async login(credentials: LoginCredentials): Promise<TokenResponse> {
    const response = await apiClient.post('/auth/login/', credentials);
    return response.data;
  }

  async register(userData: RegisterData): Promise<TokenResponse> {
    const response = await apiClient.post('/auth/register/', userData);
    return response.data;
  }

  async refreshToken(refreshToken: string): Promise<TokenResponse> {
    const response = await apiClient.post('/auth/refresh/', {
      refresh: refreshToken,
    });
    return response.data;
  }

  async logout(refreshToken: string): Promise<void> {
    await apiClient.post('/auth/logout/', {
      refresh: refreshToken,
    });
  }

  async getCurrentUser(): Promise<APIResponse<User>> {
    const response = await apiClient.get('/auth/user/');
    return response.data;
  }

  async resetPassword(email: string): Promise<APIResponse<void>> {
    const response = await apiClient.post('/auth/password-reset/', { email });
    return response.data;
  }

  async confirmPasswordReset(token: string, password: string): Promise<APIResponse<void>> {
    const response = await apiClient.post('/auth/password-reset/confirm/', {
      token,
      password,
    });
    return response.data;
  }
}

export const authService = new AuthService();
```

### Redux Integration

Authentication state is managed through Redux with automatic persistence:

```typescript
// src/store/slices/authSlice.ts
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { authService } from '../../services/api/authService';
import { User, LoginCredentials, TokenResponse } from '../../types';
import { tokenStorage } from '../../utils/tokenStorage';

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  loading: boolean;
  error: string | null;
}

const initialState: AuthState = {
  user: null,
  accessToken: tokenStorage.getAccessToken(),
  refreshToken: tokenStorage.getRefreshToken(),
  isAuthenticated: false,
  loading: false,
  error: null,
};

export const loginUser = createAsyncThunk(
  'auth/login',
  async (credentials: LoginCredentials, { rejectWithValue }) => {
    try {
      const response = await authService.login(credentials);
      tokenStorage.setTokens(response.data.access, response.data.refresh);
      return response.data;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.error || 'Login failed');
    }
  }
);

export const refreshToken = createAsyncThunk(
  'auth/refresh',
  async (_, { getState, rejectWithValue }) => {
    try {
      const state = getState() as { auth: AuthState };
      const refreshToken = state.auth.refreshToken;
      
      if (!refreshToken) {
        throw new Error('No refresh token available');
      }
      
      const response = await authService.refreshToken(refreshToken);
      tokenStorage.setAccessToken(response.data.access);
      return response.data;
    } catch (error: any) {
      tokenStorage.clearTokens();
      return rejectWithValue('Token refresh failed');
    }
  }
);

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    logout: (state) => {
      state.user = null;
      state.accessToken = null;
      state.refreshToken = null;
      state.isAuthenticated = false;
      tokenStorage.clearTokens();
    },
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loginUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload.user;
        state.accessToken = action.payload.access;
        state.refreshToken = action.payload.refresh;
        state.isAuthenticated = true;
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      .addCase(refreshToken.fulfilled, (state, action) => {
        state.accessToken = action.payload.access;
      });
  },
});

export const { logout, clearError } = authSlice.actions;
export default authSlice.reducer;
```

---

## Error Handling Patterns

### Centralized Error Processing

All API errors are processed through a centralized error handling system:

```typescript
// src/utils/errors.ts
import { AxiosError } from 'axios';
import { APIError } from '../types/api';

export class ApiError extends Error {
  public status: number;
  public code: string;
  public details?: Record<string, string[]>;

  constructor(status: number, code: string, message: string, details?: Record<string, string[]>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export class NetworkError extends Error {
  constructor(message: string = 'Network connection failed') {
    super(message);
    this.name = 'NetworkError';
  }
}

export class ValidationError extends Error {
  public fields: Record<string, string[]>;

  constructor(fields: Record<string, string[]>) {
    super('Validation failed');
    this.name = 'ValidationError';
    this.fields = fields;
  }
}

export const processApiError = (error: AxiosError): Error => {
  if (!error.response) {
    return new NetworkError('Network connection failed');
  }

  const status = error.response.status;
  const errorData = error.response.data as APIError;

  switch (status) {
    case 400:
      if (errorData.error?.details) {
        return new ValidationError(errorData.error.details);
      }
      return new ApiError(status, errorData.error?.code || 'BAD_REQUEST', errorData.error?.message || 'Bad request');
    
    case 401:
      return new ApiError(status, 'UNAUTHORIZED', 'Authentication required');
    
    case 403:
      return new ApiError(status, 'FORBIDDEN', 'Permission denied');
    
    case 404:
      return new ApiError(status, 'NOT_FOUND', 'Resource not found');
    
    case 429:
      return new ApiError(status, 'RATE_LIMITED', 'Too many requests');
    
    case 500:
      return new ApiError(status, 'SERVER_ERROR', 'Internal server error');
    
    default:
      return new ApiError(status, 'UNKNOWN_ERROR', errorData.error?.message || 'Unknown error occurred');
  }
};

export const isApiError = (error: unknown): error is ApiError => {
  return error instanceof ApiError;
};

export const isNetworkError = (error: unknown): error is NetworkError => {
  return error instanceof NetworkError;
};

export const isValidationError = (error: unknown): error is ValidationError => {
  return error instanceof ValidationError;
};
```

### React Query Error Handling

API errors are handled consistently across all React Query hooks:

```typescript
// src/hooks/api/useApi.ts
import { useMutation, useQuery, UseQueryOptions, UseMutationOptions } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { processApiError } from '../../utils/errors';
import { useToast } from '../useToast';

export function useApiQuery<TData, TError = Error>(
  queryKey: unknown[],
  queryFn: () => Promise<TData>,
  options?: Omit<UseQueryOptions<TData, TError>, 'queryKey' | 'queryFn'>
) {
  const toast = useToast();

  return useQuery({
    queryKey,
    queryFn,
    onError: (error: AxiosError) => {
      const processedError = processApiError(error);
      
      if (!options?.onError) {
        toast.error(processedError.message);
      }
    },
    ...options,
  });
}

export function useApiMutation<TData, TError = Error, TVariables = void>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  options?: UseMutationOptions<TData, TError, TVariables>
) {
  const toast = useToast();

  return useMutation({
    mutationFn,
    onError: (error: AxiosError) => {
      const processedError = processApiError(error);
      
      if (!options?.onError) {
        toast.error(processedError.message);
      }
    },
    onSuccess: (data, variables, context) => {
      if (!options?.onSuccess) {
        toast.success('Operation completed successfully');
      } else {
        options.onSuccess(data, variables, context);
      }
    },
    ...options,
  });
}
```

---

## Request/Response Patterns

### Pagination Pattern

All list endpoints support pagination with consistent parameters:

```typescript
// src/hooks/api/usePaginatedQuery.ts
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { APIResponse } from '../../types/api';

interface PaginationParams {
  page?: number;
  page_size?: number;
  search?: string;
  ordering?: string;
}

export function usePaginatedQuery<T>(
  endpoint: string,
  params: PaginationParams = {},
  queryKey: string[]
) {
  return useQuery({
    queryKey: [...queryKey, params],
    queryFn: async (): Promise<APIResponse<T[]>> => {
      const searchParams = new URLSearchParams();
      
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          searchParams.append(key, String(value));
        }
      });

      const response = await apiClient.get(`${endpoint}?${searchParams}`);
      return response.data;
    },
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}
```

### Filtering Pattern

Complex filtering is supported through URL parameters:

```typescript
// src/types/filters.ts
export interface PropertyFilters {
  search?: string;
  property_type?: string;
  status?: string;
  min_rent?: number;
  max_rent?: number;
  bedrooms?: number;
  bathrooms?: number;
  city?: string;
  state?: string;
  amenities?: string[];
  available_from?: string;
  available_to?: string;
}

// Usage in component
const PropertyList: React.FC = () => {
  const [filters, setFilters] = useState<PropertyFilters>({});
  
  const { data, isLoading, error } = usePaginatedQuery(
    '/properties',
    { ...filters, page: 1, page_size: 20 },
    ['properties', 'list']
  );

  const handleFilterChange = (newFilters: Partial<PropertyFilters>) => {
    setFilters(prev => ({ ...prev, ...newFilters }));
  };

  // Component rendering logic...
};
```

### Bulk Operations Pattern

Bulk operations are handled through dedicated endpoints:

```typescript
// src/services/api/propertyService.ts (continued)
export class PropertyService {
  async bulkUpdateProperties(updates: BulkPropertyUpdate[]): Promise<APIResponse<Property[]>> {
    const response = await apiClient.patch(`${this.basePath}/bulk-update/`, {
      updates,
    });
    return response.data;
  }

  async bulkDeleteProperties(ids: string[]): Promise<APIResponse<void>> {
    const response = await apiClient.post(`${this.basePath}/bulk-delete/`, {
      property_ids: ids,
    });
    return response.data;
  }
}
```

---

## Real-Time Communication

### WebSocket Integration

Real-time features are implemented using WebSocket connections:

```typescript
// src/services/websocket/websocketService.ts
import { io, Socket } from 'socket.io-client';
import { store } from '../../store';

class WebSocketService {
  private socket: Socket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;

  connect() {
    const state = store.getState();
    const token = state.auth.accessToken;
    const tenantId = state.auth.user?.tenant_id;

    if (!token || !tenantId) {
      console.warn('Cannot connect to WebSocket: missing authentication');
      return;
    }

    this.socket = io(import.meta.env.VITE_WS_URL || 'ws://127.0.0.1:8000', {
      auth: {
        token,
        tenant_id: tenantId,
      },
      transports: ['websocket'],
    });

    this.socket.on('connect', () => {
      console.log('WebSocket connected');
      this.reconnectAttempts = 0;
    });

    this.socket.on('disconnect', (reason) => {
      console.log('WebSocket disconnected:', reason);
      
      if (reason === 'io server disconnect') {
        // Server initiated disconnect, don't reconnect
        return;
      }
      
      this.handleReconnect();
    });

    this.socket.on('connect_error', (error) => {
      console.error('WebSocket connection error:', error);
      this.handleReconnect();
    });

    // Listen for real-time events
    this.socket.on('notification', this.handleNotification);
    this.socket.on('property_update', this.handlePropertyUpdate);
    this.socket.on('lease_update', this.handleLeaseUpdate);
    this.socket.on('maintenance_update', this.handleMaintenanceUpdate);
  }

  private handleReconnect() {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000);
      
      setTimeout(() => {
        console.log(`Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts})`);
        this.connect();
      }, delay);
    }
  }

  private handleNotification = (data: any) => {
    store.dispatch({ type: 'notifications/add', payload: data });
  };

  private handlePropertyUpdate = (data: any) => {
    store.dispatch({ type: 'properties/updateFromWebSocket', payload: data });
  };

  private handleLeaseUpdate = (data: any) => {
    store.dispatch({ type: 'leases/updateFromWebSocket', payload: data });
  };

  private handleMaintenanceUpdate = (data: any) => {
    store.dispatch({ type: 'maintenance/updateFromWebSocket', payload: data });
  };

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  joinRoom(room: string) {
    this.socket?.emit('join_room', room);
  }

  leaveRoom(room: string) {
    this.socket?.emit('leave_room', room);
  }

  sendMessage(room: string, message: any) {
    this.socket?.emit('message', { room, ...message });
  }
}

export const websocketService = new WebSocketService();
```

### React Hook for WebSocket

```typescript
// src/hooks/useWebSocket.ts
import { useEffect, useCallback } from 'react';
import { useSelector } from 'react-redux';
import { websocketService } from '../services/websocket/websocketService';
import { RootState } from '../store';

export const useWebSocket = () => {
  const isAuthenticated = useSelector((state: RootState) => state.auth.isAuthenticated);

  useEffect(() => {
    if (isAuthenticated) {
      websocketService.connect();
    } else {
      websocketService.disconnect();
    }

    return () => {
      websocketService.disconnect();
    };
  }, [isAuthenticated]);

  const joinRoom = useCallback((room: string) => {
    websocketService.joinRoom(room);
  }, []);

  const leaveRoom = useCallback((room: string) => {
    websocketService.leaveRoom(room);
  }, []);

  const sendMessage = useCallback((room: string, message: any) => {
    websocketService.sendMessage(room, message);
  }, []);

  return {
    joinRoom,
    leaveRoom,
    sendMessage,
  };
};
```

---

## File Upload Integration

### File Upload Service

File uploads are handled through a dedicated service with progress tracking:

```typescript
// src/services/api/fileService.ts
import apiClient from '../clients/axios.client';

export interface FileUploadProgress {
  loaded: number;
  total: number;
  percentage: number;
}

export class FileService {
  async uploadFile(
    file: File,
    path: string,
    onProgress?: (progress: FileUploadProgress) => void
  ): Promise<APIResponse<{ url: string; file_id: string }>> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('path', path);

    const response = await apiClient.post('/files/upload/', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const progress: FileUploadProgress = {
            loaded: progressEvent.loaded,
            total: progressEvent.total,
            percentage: Math.round((progressEvent.loaded * 100) / progressEvent.total),
          };
          onProgress(progress);
        }
      },
    });

    return response.data;
  }

  async uploadMultipleFiles(
    files: File[],
    path: string,
    onProgress?: (fileIndex: number, progress: FileUploadProgress) => void
  ): Promise<APIResponse<Array<{ url: string; file_id: string }>>> {
    const uploads = files.map((file, index) =>
      this.uploadFile(file, path, (progress) => onProgress?.(index, progress))
    );

    const results = await Promise.all(uploads);
    return {
      success: true,
      data: results.map(result => result.data),
      meta: {
        timestamp: new Date().toISOString(),
        version: '1.0',
        tenant: '',
      },
    };
  }

  async deleteFile(fileId: string): Promise<APIResponse<void>> {
    const response = await apiClient.delete(`/files/${fileId}/`);
    return response.data;
  }

  getFileUrl(fileId: string): string {
    return `${import.meta.env.VITE_API_BASE_URL}/files/${fileId}/download/`;
  }
}

export const fileService = new FileService();
```

### React Hook for File Upload

```typescript
// src/hooks/useFileUpload.ts
import { useState, useCallback } from 'react';
import { fileService, FileUploadProgress } from '../services/api/fileService';
import { useToast } from './useToast';

interface UseFileUploadResult {
  uploadFile: (file: File, path: string) => Promise<{ url: string; file_id: string }>;
  uploadMultipleFiles: (files: File[], path: string) => Promise<Array<{ url: string; file_id: string }>>;
  progress: Record<string, FileUploadProgress>;
  isUploading: boolean;
}

export const useFileUpload = (): UseFileUploadResult => {
  const [progress, setProgress] = useState<Record<string, FileUploadProgress>>({});
  const [isUploading, setIsUploading] = useState(false);
  const toast = useToast();

  const uploadFile = useCallback(async (file: File, path: string) => {
    setIsUploading(true);
    const fileKey = `${file.name}-${Date.now()}`;

    try {
      const result = await fileService.uploadFile(file, path, (progressData) => {
        setProgress(prev => ({
          ...prev,
          [fileKey]: progressData,
        }));
      });

      toast.success(`${file.name} uploaded successfully`);
      return result.data;
    } catch (error) {
      toast.error(`Failed to upload ${file.name}`);
      throw error;
    } finally {
      setIsUploading(false);
      setProgress(prev => {
        const { [fileKey]: _, ...rest } = prev;
        return rest;
      });
    }
  }, [toast]);

  const uploadMultipleFiles = useCallback(async (files: File[], path: string) => {
    setIsUploading(true);

    try {
      const result = await fileService.uploadMultipleFiles(files, path, (fileIndex, progressData) => {
        const fileKey = `${files[fileIndex].name}-${fileIndex}`;
        setProgress(prev => ({
          ...prev,
          [fileKey]: progressData,
        }));
      });

      toast.success(`${files.length} files uploaded successfully`);
      return result.data;
    } catch (error) {
      toast.error('Failed to upload files');
      throw error;
    } finally {
      setIsUploading(false);
      setProgress({});
    }
  }, [toast]);

  return {
    uploadFile,
    uploadMultipleFiles,
    progress,
    isUploading,
  };
};
```

---

## Performance Optimization

### Request Deduplication

React Query automatically deduplicates identical requests:

```typescript
// src/hooks/api/useProperties.ts
import { useQuery } from '@tanstack/react-query';
import { propertyService } from '../../services/api/propertyService';

export const useProperties = (filters?: PropertyFilters) => {
  return useQuery({
    queryKey: ['properties', filters],
    queryFn: () => propertyService.getProperties(filters),
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes (formerly cacheTime)
  });
};

export const useProperty = (id: string) => {
  return useQuery({
    queryKey: ['properties', id],
    queryFn: () => propertyService.getProperty(id),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  });
};
```

### Background Updates

Data is updated in the background for better user experience:

```typescript
// src/hooks/api/useProperties.ts (continued)
import { useQuery, useQueryClient } from '@tanstack/react-query';

export const usePropertiesWithBackground = () => {
  const queryClient = useQueryClient();

  // Main query
  const query = useQuery({
    queryKey: ['properties'],
    queryFn: propertyService.getProperties,
    refetchInterval: 30000, // Refetch every 30 seconds in background
    refetchIntervalInBackground: true,
  });

  // Prefetch related data
  useEffect(() => {
    if (query.data?.data) {
      query.data.data.forEach(property => {
        queryClient.prefetchQuery({
          queryKey: ['properties', property.id],
          queryFn: () => propertyService.getProperty(property.id),
          staleTime: 10 * 60 * 1000, // 10 minutes
        });
      });
    }
  }, [query.data, queryClient]);

  return query;
};
```

### Optimistic Updates

Mutations use optimistic updates for better perceived performance:

```typescript
// src/hooks/api/usePropertyMutations.ts
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { propertyService } from '../../services/api/propertyService';
import { Property, UpdatePropertyData } from '../../types';

export const useUpdateProperty = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdatePropertyData }) =>
      propertyService.updateProperty(id, data),
    
    onMutate: async ({ id, data }) => {
      // Cancel outgoing queries
      await queryClient.cancelQueries({ queryKey: ['properties', id] });

      // Snapshot previous value
      const previousProperty = queryClient.getQueryData<Property>(['properties', id]);

      // Optimistically update
      if (previousProperty) {
        queryClient.setQueryData(['properties', id], {
          ...previousProperty,
          ...data,
        });
      }

      return { previousProperty };
    },

    onError: (error, { id }, context) => {
      // Rollback on error
      if (context?.previousProperty) {
        queryClient.setQueryData(['properties', id], context.previousProperty);
      }
    },

    onSettled: (data, error, { id }) => {
      // Always refetch after mutation
      queryClient.invalidateQueries({ queryKey: ['properties', id] });
      queryClient.invalidateQueries({ queryKey: ['properties'] });
    },
  });
};
```

---

## Testing API Integration

### MSW Setup for API Mocking

Mock Service Worker (MSW) is used to mock API responses in tests:

```typescript
// src/test/mocks/server.ts
import { setupServer } from 'msw/node';
import { handlers } from './handlers';

export const server = setupServer(...handlers);
```

### API Handlers

```typescript
// src/test/mocks/handlers/propertyHandlers.ts
import { rest } from 'msw';
import { Property } from '../../../types';

const mockProperties: Property[] = [
  {
    id: '1',
    name: 'Test Property 1',
    address: '123 Test St',
    city: 'Test City',
    state: 'TS',
    zip_code: '12345',
    property_type: 'apartment',
    status: 'active',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
  },
  // More mock data...
];

export const propertyHandlers = [
  rest.get('/api/v1/properties/', (req, res, ctx) => {
    const search = req.url.searchParams.get('search');
    const page = parseInt(req.url.searchParams.get('page') || '1');
    const pageSize = parseInt(req.url.searchParams.get('page_size') || '20');

    let filteredProperties = mockProperties;
    
    if (search) {
      filteredProperties = mockProperties.filter(property =>
        property.name.toLowerCase().includes(search.toLowerCase())
      );
    }

    const startIndex = (page - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    const paginatedProperties = filteredProperties.slice(startIndex, endIndex);

    return res(
      ctx.json({
        success: true,
        data: paginatedProperties,
        meta: {
          timestamp: new Date().toISOString(),
          version: '1.0',
          tenant: 'test',
        },
        pagination: {
          count: filteredProperties.length,
          next: endIndex < filteredProperties.length ? `/api/v1/properties/?page=${page + 1}` : null,
          previous: page > 1 ? `/api/v1/properties/?page=${page - 1}` : null,
          page_size: pageSize,
          page,
          total_pages: Math.ceil(filteredProperties.length / pageSize),
        },
      })
    );
  }),

  rest.get('/api/v1/properties/:id/', (req, res, ctx) => {
    const { id } = req.params;
    const property = mockProperties.find(p => p.id === id);

    if (!property) {
      return res(
        ctx.status(404),
        ctx.json({
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Property not found',
          },
          meta: {
            timestamp: new Date().toISOString(),
            version: '1.0',
            tenant: 'test',
          },
        })
      );
    }

    return res(
      ctx.json({
        success: true,
        data: property,
        meta: {
          timestamp: new Date().toISOString(),
          version: '1.0',
          tenant: 'test',
        },
      })
    );
  }),

  rest.post('/api/v1/properties/', (req, res, ctx) => {
    return res(
      ctx.json({
        success: true,
        data: {
          id: '999',
          ...req.body,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        meta: {
          timestamp: new Date().toISOString(),
          version: '1.0',
          tenant: 'test',
        },
      })
    );
  }),
];
```

### Integration Tests

```typescript
// src/services/__tests__/propertyService.test.ts
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { server } from '../../test/mocks/server';
import { propertyService } from '../api/propertyService';

describe('PropertyService', () => {
  beforeEach(() => {
    server.listen();
  });

  afterEach(() => {
    server.resetHandlers();
    server.close();
  });

  it('should fetch properties successfully', async () => {
    const response = await propertyService.getProperties();

    expect(response.success).toBe(true);
    expect(response.data).toHaveLength(1);
    expect(response.data[0].name).toBe('Test Property 1');
  });

  it('should handle property search', async () => {
    const response = await propertyService.getProperties({ search: 'Test' });

    expect(response.success).toBe(true);
    expect(response.data).toHaveLength(1);
  });

  it('should create property successfully', async () => {
    const propertyData = {
      name: 'New Property',
      address: '456 New St',
      city: 'New City',
      state: 'NS',
      zip_code: '67890',
      property_type: 'house' as const,
    };

    const response = await propertyService.createProperty(propertyData);

    expect(response.success).toBe(true);
    expect(response.data.name).toBe(propertyData.name);
  });

  it('should handle 404 errors', async () => {
    await expect(propertyService.getProperty('nonexistent')).rejects.toThrow('Resource not found');
  });
});
```

---

## Environment Configuration

### Development Environment

```bash
# .env.development
VITE_API_BASE_URL=http://127.0.0.1:8000/api/v1
VITE_WS_URL=ws://127.0.0.1:8000/ws/
VITE_APP_NAME=LeaseMax
VITE_NODE_ENV=development
VITE_ENABLE_WEBSOCKETS=true
VITE_ENABLE_ANALYTICS=false
```

### Production Environment

```bash
# .env.production
VITE_API_BASE_URL=https://api.leasemax.com/v1
VITE_WS_URL=wss://api.leasemax.com/ws/
VITE_APP_NAME=LeaseMax
VITE_NODE_ENV=production
VITE_ENABLE_WEBSOCKETS=true
VITE_ENABLE_ANALYTICS=true
VITE_SENTRY_DSN=https://your-sentry-dsn@sentry.io/project
```

### Vite Proxy Configuration

```typescript
// vite.config.ts
export default defineConfig({
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
        secure: false,
      },
      '/ws': {
        target: 'ws://127.0.0.1:8000',
        ws: true,
      },
    },
  },
});
```

---

## Troubleshooting Guide

### Common Issues and Solutions

#### 1. CORS Issues

**Problem**: Cross-origin requests are blocked
```
Access to XMLHttpRequest at 'http://127.0.0.1:8000/api/v1/properties/' 
from origin 'http://localhost:3000' has been blocked by CORS policy
```

**Solution**: Ensure backend CORS settings allow frontend origin
```python
# Django settings.py
CORS_ALLOWED_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]

CORS_ALLOW_CREDENTIALS = True
```

#### 2. Token Refresh Loop

**Problem**: Infinite token refresh requests
```typescript
// Check for refresh loop prevention
if (originalRequest._retry) {
  return Promise.reject(error);
}
```

**Solution**: Implement proper retry flag and logout on refresh failure

#### 3. WebSocket Connection Issues

**Problem**: WebSocket fails to connect

**Debugging Steps**:
```typescript
// Add connection debugging
this.socket.on('connect_error', (error) => {
  console.error('WebSocket connection error:', error);
  // Check authentication token
  // Verify WebSocket URL
  // Check network connectivity
});
```

#### 4. Request Timeout Issues

**Problem**: Requests timeout on slow connections

**Solution**: Implement request retry with exponential backoff
```typescript
const retryRequest = async (requestFn: () => Promise<any>, maxRetries = 3) => {
  let lastError;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await requestFn();
    } catch (error) {
      lastError = error;
      
      if (attempt < maxRetries) {
        const delay = Math.min(1000 * Math.pow(2, attempt), 10000);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }
  
  throw lastError;
};
```

#### 5. Memory Leaks in React Query

**Problem**: Queries not being garbage collected

**Solution**: Proper cleanup and cache configuration
```typescript
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      gcTime: 10 * 60 * 1000, // 10 minutes
      refetchOnWindowFocus: false,
    },
  },
});
```

### Performance Monitoring

```typescript
// Add request timing middleware
apiClient.interceptors.request.use(config => {
  config.metadata = { startTime: Date.now() };
  return config;
});

apiClient.interceptors.response.use(
  response => {
    const duration = Date.now() - response.config.metadata.startTime;
    console.log(`${response.config.method?.toUpperCase()} ${response.config.url}: ${duration}ms`);
    return response;
  },
  error => {
    const duration = Date.now() - error.config.metadata.startTime;
    console.error(`${error.config.method?.toUpperCase()} ${error.config.url}: ${duration}ms (failed)`);
    return Promise.reject(error);
  }
);
```

### Debug Mode

```typescript
// Enable debug logging in development
if (import.meta.env.DEV) {
  window.debugAPI = {
    queryClient,
    apiClient,
    store,
    websocketService,
  };
}
```

---

## Best Practices Summary

1. **Always use the centralized API client** - Don't create separate axios instances
2. **Handle errors consistently** - Use the error processing utilities
3. **Implement proper loading states** - Show users what's happening
4. **Use optimistic updates** - For better perceived performance
5. **Cache aggressively** - Set appropriate stale times for different data types
6. **Mock API calls in tests** - Use MSW for comprehensive testing
7. **Monitor performance** - Track request times and error rates
8. **Implement proper retry logic** - Handle network failures gracefully
9. **Use TypeScript strictly** - Type all API responses and requests
10. **Document API changes** - Keep this guide updated with new endpoints

This integration guide provides a comprehensive foundation for building robust, scalable frontend-backend communication in the LeaseMax application.