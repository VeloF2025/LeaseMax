/**
 * Axios client configuration with interceptors for authentication,
 * error handling, and request/response transformation
 */

import axios, { 
  AxiosInstance, 
  AxiosRequestConfig, 
  AxiosResponse, 
  InternalAxiosRequestConfig 
} from 'axios';
// import { toast } from 'react-toastify'; // Using notistack instead
import { ApiError } from '@/types/models';

// Constants
const API_BASE_URL = import.meta.env['VITE_API_BASE_URL'] || 'http://127.0.0.1:8000/api/v1';
const REQUEST_TIMEOUT = 30000; // 30 seconds
const MAX_RETRY_ATTEMPTS = 3;
const RETRY_DELAY_BASE = 1000; // 1 second

// Token management
class TokenManager {
  private static ACCESS_TOKEN_KEY = 'access_token';
  private static REFRESH_TOKEN_KEY = 'refresh_token';
  private static TOKEN_EXPIRY_KEY = 'token_expiry';
  
  static setTokens(accessToken: string, refreshToken: string, expiresIn?: number): void {
    // Store access token in memory/session storage for better security
    sessionStorage.setItem(this.ACCESS_TOKEN_KEY, accessToken);
    
    // Store refresh token with encryption
    if (refreshToken) {
      const encrypted = btoa(refreshToken); // Use proper encryption in production
      localStorage.setItem(this.REFRESH_TOKEN_KEY, encrypted);
    }
    
    // Store token expiry
    if (expiresIn) {
      const expiryTime = Date.now() + (expiresIn * 1000);
      sessionStorage.setItem(this.TOKEN_EXPIRY_KEY, expiryTime.toString());
    }
  }
  
  static getAccessToken(): string | null {
    return sessionStorage.getItem(this.ACCESS_TOKEN_KEY);
  }
  
  static getRefreshToken(): string | null {
    const encrypted = localStorage.getItem(this.REFRESH_TOKEN_KEY);
    if (!encrypted) return null;
    
    try {
      return atob(encrypted); // Use proper decryption in production
    } catch {
      return null;
    }
  }
  
  static isTokenExpired(): boolean {
    const expiry = sessionStorage.getItem(this.TOKEN_EXPIRY_KEY);
    if (!expiry) return true;
    
    return Date.now() > parseInt(expiry, 10);
  }
  
  static clearTokens(): void {
    sessionStorage.removeItem(this.ACCESS_TOKEN_KEY);
    localStorage.removeItem(this.REFRESH_TOKEN_KEY);
    sessionStorage.removeItem(this.TOKEN_EXPIRY_KEY);
  }
}

// Request queue for handling concurrent requests during token refresh
class RequestQueue {
  private isRefreshing = false;
  private failedQueue: Array<{
    resolve: (token: string) => void;
    reject: (error: Error) => void;
  }> = [];
  
  processQueue(error: Error | null, token: string | null = null): void {
    this.failedQueue.forEach(prom => {
      if (error) {
        prom.reject(error);
      } else {
        prom.resolve(token!);
      }
    });
    
    this.failedQueue = [];
  }
  
  addToQueue(resolve: (token: string) => void, reject: (error: Error) => void): void {
    this.failedQueue.push({ resolve, reject });
  }
  
  setRefreshing(value: boolean): void {
    this.isRefreshing = value;
  }
  
  getRefreshing(): boolean {
    return this.isRefreshing;
  }
}

// API Client class
export class ApiClient {
  private axiosInstance: AxiosInstance;
  private requestQueue: RequestQueue;
  private retryCount: Map<string, number>;
  
  constructor(baseURL: string = API_BASE_URL) {
    this.requestQueue = new RequestQueue();
    this.retryCount = new Map();
    
    this.axiosInstance = axios.create({
      baseURL,
      timeout: REQUEST_TIMEOUT,
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      withCredentials: true, // Send cookies with requests
    });
    
    this.setupInterceptors();
  }
  
  private setupInterceptors(): void {
    // Request interceptor
    this.axiosInstance.interceptors.request.use(
      (config: InternalAxiosRequestConfig) => this.handleRequest(config),
      (error) => Promise.reject(error)
    );
    
    // Response interceptor
    this.axiosInstance.interceptors.response.use(
      (response: AxiosResponse) => this.handleResponse(response),
      (error) => this.handleResponseError(error)
    );
  }
  
  private async handleRequest(config: InternalAxiosRequestConfig): Promise<InternalAxiosRequestConfig> {
    // Add authentication token
    const token = TokenManager.getAccessToken();
    if (token && !TokenManager.isTokenExpired()) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    
    // Add tenant header if available
    const tenantId = sessionStorage.getItem('current_tenant_id');
    if (tenantId) {
      config.headers['X-Tenant-ID'] = tenantId;
    }
    
    // Add request ID for tracking
    config.headers['X-Request-ID'] = this.generateRequestId();
    
    // Add CSRF token if needed
    const csrfToken = this.getCsrfToken();
    if (csrfToken && ['post', 'put', 'patch', 'delete'].includes(config.method?.toLowerCase() || '')) {
      config.headers['X-CSRF-Token'] = csrfToken;
    }
    
    return config;
  }
  
  private handleResponse(response: AxiosResponse): AxiosResponse {
    // Clear retry count for successful requests
    const requestKey = this.getRequestKey(response.config);
    this.retryCount.delete(requestKey);
    
    // Handle pagination metadata
    if (response.data?.results && response.data?.count !== undefined) {
      response.data = {
        ...response.data,
        currentPage: this.getCurrentPage(response.config.url || ''),
        totalPages: Math.ceil(response.data.count / (response.data.pageSize || 20)),
      };
    }
    
    return response;
  }
  
  private async handleResponseError(error: any): Promise<any> {
    const originalRequest = error.config;
    
    // Handle network errors
    if (!error.response) {
      // toast.error('Network error. Please check your connection.'); // Using notistack
      return Promise.reject(this.createApiError('Network error', 'NETWORK_ERROR'));
    }
    
    // Handle 401 Unauthorized - Token refresh
    if (error.response?.status === 401 && !originalRequest._retry) {
      if (this.requestQueue.getRefreshing()) {
        return new Promise((resolve, reject) => {
          this.requestQueue.addToQueue(
            (token: string) => {
              originalRequest.headers.Authorization = `Bearer ${token}`;
              resolve(this.axiosInstance(originalRequest));
            },
            reject
          );
        });
      }
      
      originalRequest._retry = true;
      this.requestQueue.setRefreshing(true);
      
      try {
        const newToken = await this.refreshAccessToken();
        this.requestQueue.processQueue(null, newToken);
        this.requestQueue.setRefreshing(false);
        
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return this.axiosInstance(originalRequest);
      } catch (refreshError) {
        this.requestQueue.processQueue(refreshError as Error, null);
        this.requestQueue.setRefreshing(false);
        
        // Clear tokens and redirect to login
        TokenManager.clearTokens();
        window.location.href = '/auth/login';
        return Promise.reject(refreshError);
      }
    }
    
    // Handle 403 Forbidden
    if (error.response?.status === 403) {
      // toast.error('You do not have permission to perform this action.'); // Using notistack
      return Promise.reject(this.createApiError('Permission denied', 'FORBIDDEN'));
    }
    
    // Handle 404 Not Found
    if (error.response?.status === 404) {
      return Promise.reject(this.createApiError('Resource not found', 'NOT_FOUND'));
    }
    
    // Handle 422 Validation Error
    if (error.response?.status === 422) {
      const validationErrors = error.response.data?.errors || {};
      const firstError = Object.values(validationErrors)[0];
      if (firstError) {
        // toast.error(String(firstError)); // Using notistack
      }
      return Promise.reject(this.createApiError('Validation failed', 'VALIDATION_ERROR', validationErrors));
    }
    
    // Handle 429 Too Many Requests - Implement retry with backoff
    if (error.response?.status === 429 && !originalRequest._retryCount) {
      const requestKey = this.getRequestKey(originalRequest);
      const retryCount = this.retryCount.get(requestKey) || 0;
      
      if (retryCount < MAX_RETRY_ATTEMPTS) {
        this.retryCount.set(requestKey, retryCount + 1);
        originalRequest._retryCount = retryCount + 1;
        
        const delay = RETRY_DELAY_BASE * Math.pow(2, retryCount);
        await this.sleep(delay);
        
        return this.axiosInstance(originalRequest);
      }
    }
    
    // Handle 500+ Server Errors
    if (error.response?.status >= 500) {
      // toast.error('Server error. Please try again later.'); // Using notistack
      return Promise.reject(this.createApiError('Server error', 'SERVER_ERROR'));
    }
    
    // Default error handling
    const errorMessage = error.response?.data?.message || 'An unexpected error occurred';
    // toast.error(errorMessage); // Using notistack
    
    return Promise.reject(this.createApiError(errorMessage, 'UNKNOWN_ERROR'));
  }
  
  private async refreshAccessToken(): Promise<string> {
    const refreshToken = TokenManager.getRefreshToken();
    
    if (!refreshToken) {
      throw new Error('No refresh token available');
    }
    
    try {
      const response = await axios.post(`${API_BASE_URL}/auth/refresh/`, {
        refresh: refreshToken,
      });
      
      const { access, refresh, expires_in } = response.data;
      TokenManager.setTokens(access, refresh || refreshToken, expires_in);
      
      return access;
    } catch (error) {
      TokenManager.clearTokens();
      throw error;
    }
  }
  
  private getCsrfToken(): string | null {
    // Get CSRF token from cookie or meta tag
    const metaTag = document.querySelector('meta[name="csrf-token"]');
    if (metaTag) {
      return metaTag.getAttribute('content');
    }
    
    // Try to get from cookie
    const cookies = document.cookie.split(';');
    for (const cookie of cookies) {
      const [name, value] = cookie.trim().split('=');
      if (name === 'csrftoken') {
        return value;
      }
    }
    
    return null;
  }
  
  private generateRequestId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
  
  private getRequestKey(config: AxiosRequestConfig): string {
    return `${config.method}-${config.url}`;
  }
  
  private getCurrentPage(url: string): number {
    const urlParams = new URLSearchParams(url.split('?')[1] || '');
    const page = urlParams.get('page');
    return page ? parseInt(page, 10) : 1;
  }
  
  private createApiError(message: string, code: string, details?: Record<string, unknown>): ApiError {
    return {
      message,
      code,
      details: details || {},
      timestamp: new Date().toISOString(),
    };
  }
  
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
  
  // Public API methods
  async get<T = any>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.axiosInstance.get<T>(url, config);
    return response.data;
  }
  
  async post<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.axiosInstance.post<T>(url, data, config);
    return response.data;
  }
  
  async put<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.axiosInstance.put<T>(url, data, config);
    return response.data;
  }
  
  async patch<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.axiosInstance.patch<T>(url, data, config);
    return response.data;
  }
  
  async delete<T = any>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.axiosInstance.delete<T>(url, config);
    return response.data;
  }
  
  async upload<T = any>(url: string, formData: FormData, onProgress?: (progress: number) => void): Promise<T> {
    const response = await this.axiosInstance.post<T>(url, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onProgress(progress);
        }
      },
    });
    return response.data;
  }
  
  async download(url: string, filename?: string): Promise<void> {
    const response = await this.axiosInstance.get(url, {
      responseType: 'blob',
    });
    
    const blob = new Blob([response.data]);
    const downloadUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = filename || 'download';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(downloadUrl);
  }
  
  // Set custom headers
  setHeader(key: string, value: string): void {
    this.axiosInstance.defaults.headers.common[key] = value;
  }
  
  // Remove custom headers
  removeHeader(key: string): void {
    delete this.axiosInstance.defaults.headers.common[key];
  }
  
  // Get axios instance for advanced usage
  getAxiosInstance(): AxiosInstance {
    return this.axiosInstance;
  }
}

// Create and export singleton instance
const apiClient = new ApiClient();

export default apiClient;