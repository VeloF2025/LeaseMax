/**
 * API Client Configuration
 * Centralized Axios instance with interceptors for authentication and error handling
 */

import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { store } from '@/store';
import { logoutUser, refreshToken } from '@/store/slices/authSlice';

// API Configuration
const API_BASE_URL = import.meta.env['VITE_API_URL'] || 'http://127.0.0.1:8000/api/v1';
const API_TIMEOUT = 30000; // 30 seconds

// Create axios instance
export const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
  withCredentials: true, // Send cookies with requests
});

// Request queue for token refresh
let isRefreshing = false;
let refreshSubscribers: ((token: string) => void)[] = [];

// Subscribe to token refresh
const subscribeTokenRefresh = (callback: (token: string) => void) => {
  refreshSubscribers.push(callback);
};

// Notify all subscribers when token is refreshed
const onTokenRefreshed = (token: string) => {
  refreshSubscribers.forEach(callback => callback(token));
  refreshSubscribers = [];
};

// Request interceptor
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const state = store.getState();
    const token = state.auth.tokens.access;
    
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    
    // Add tenant header if available
    const currentTenant = state.auth.currentTenant;
    if (currentTenant && config.headers) {
      config.headers['X-Tenant-ID'] = currentTenant;
    }
    
    return config;
  },
  (error: AxiosError) => {
    return Promise.reject(error);
  }
);

// Response interceptor
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };
    
    // Handle network errors
    if (!error.response) {
      console.error('Network error:', error.message);
      return Promise.reject({
        message: 'Network error. Please check your connection.',
        code: 'NETWORK_ERROR',
      });
    }
    
    // Handle 401 Unauthorized
    if (error.response.status === 401 && originalRequest && !originalRequest._retry) {
      if (!isRefreshing) {
        isRefreshing = true;
        originalRequest._retry = true;
        
        try {
          const resultAction = await store.dispatch(refreshToken());
          
          if (refreshToken.fulfilled.match(resultAction)) {
            const newToken = resultAction.payload.tokens.access;
            isRefreshing = false;
            onTokenRefreshed(newToken);
            
            // Retry original request with new token
            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${newToken}`;
            }
            return apiClient(originalRequest);
          } else {
            // Refresh failed, logout user
            store.dispatch(logoutUser());
            window.location.href = '/login';
            return Promise.reject(error);
          }
        } catch (refreshError) {
          isRefreshing = false;
          store.dispatch(logoutUser());
          window.location.href = '/login';
          return Promise.reject(refreshError);
        }
      }
      
      // Wait for token refresh if already in progress
      return new Promise((resolve) => {
        subscribeTokenRefresh((token: string) => {
          if (originalRequest.headers) {
            originalRequest.headers.Authorization = `Bearer ${token}`;
          }
          resolve(apiClient(originalRequest));
        });
      });
    }
    
    // Handle 403 Forbidden
    if (error.response.status === 403) {
      console.error('Access forbidden:', error.response.data);
      return Promise.reject({
        message: 'You do not have permission to perform this action.',
        code: 'FORBIDDEN',
      });
    }
    
    // Handle 404 Not Found
    if (error.response.status === 404) {
      return Promise.reject({
        message: 'The requested resource was not found.',
        code: 'NOT_FOUND',
      });
    }
    
    // Handle 422 Validation Error
    if (error.response.status === 422) {
      return Promise.reject({
        message: 'Validation error',
        code: 'VALIDATION_ERROR',
        errors: error.response.data,
      });
    }
    
    // Handle 500 Server Error
    if (error.response.status >= 500) {
      console.error('Server error:', error.response.data);
      return Promise.reject({
        message: 'Server error. Please try again later.',
        code: 'SERVER_ERROR',
      });
    }
    
    // Default error handling
    return Promise.reject(error.response.data || error);
  }
);

// Helper functions for common HTTP methods
export const api = {
  get: <T = any>(url: string, config?: any) => 
    apiClient.get<T>(url, config).then(response => response.data),
    
  post: <T = any>(url: string, data?: any, config?: any) => 
    apiClient.post<T>(url, data, config).then(response => response.data),
    
  put: <T = any>(url: string, data?: any, config?: any) => 
    apiClient.put<T>(url, data, config).then(response => response.data),
    
  patch: <T = any>(url: string, data?: any, config?: any) => 
    apiClient.patch<T>(url, data, config).then(response => response.data),
    
  delete: <T = any>(url: string, config?: any) => 
    apiClient.delete<T>(url, config).then(response => response.data),
};

// Export types
export type ApiError = {
  message: string;
  code: string;
  errors?: any;
};

export default apiClient;