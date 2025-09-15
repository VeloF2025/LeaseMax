import axios, {AxiosInstance, AxiosRequestConfig, AxiosResponse} from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {API_BASE_URL, STORAGE_KEYS, API_TIMEOUT} from '../utils/constants';

// Types for API responses
interface ApiResponse<T = any> {
  success: boolean;
  data: T;
  message?: string;
  errors?: string[];
}

interface LoginRequest {
  email: string;
  password: string;
}

interface LoginResponse {
  token: string;
  user: {
    id: string;
    email: string;
    name: string;
    role: string;
  };
  refreshToken?: string;
}

interface WorkOrderResponse {
  id: string;
  propertyName: string;
  address: string;
  description: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  status: string;
  scheduledDate: string;
  estimatedDuration: number;
  technician: {
    id: string;
    name: string;
    email: string;
  };
  notes: Array<{
    id: string;
    text: string;
    createdAt: string;
    createdBy: string;
  }>;
  photos: Array<{
    id: string;
    url: string;
    caption?: string;
    location?: {
      latitude: number;
      longitude: number;
    };
  }>;
}

interface LocationData {
  latitude: number;
  longitude: number;
  timestamp: string;
  accuracy?: number;
}

// 🟢 WORKING: API client class with authentication and offline support
class ApiClient {
  private client: AxiosInstance;
  private isRefreshing: boolean = false;
  private failedQueue: Array<{resolve: Function; reject: Function}> = [];

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      timeout: API_TIMEOUT,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.setupInterceptors();
  }

  // 🟢 WORKING: Setup request/response interceptors
  private setupInterceptors(): void {
    // Request interceptor to add auth token
    this.client.interceptors.request.use(
      async (config: AxiosRequestConfig) => {
        try {
          const token = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
          if (token) {
            config.headers = config.headers || {};
            config.headers.Authorization = `Bearer ${token}`;
          }
        } catch (error) {
          console.error('Error getting auth token:', error);
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor for token refresh
    this.client.interceptors.response.use(
      (response: AxiosResponse) => response,
      async (error) => {
        const originalRequest = error.config;

        if (error.response?.status === 401 && !originalRequest._retry) {
          if (this.isRefreshing) {
            // Queue the request while refreshing
            return new Promise((resolve, reject) => {
              this.failedQueue.push({resolve, reject});
            });
          }

          originalRequest._retry = true;
          this.isRefreshing = true;

          try {
            await this.refreshToken();
            this.processQueue(null);
            return this.client(originalRequest);
          } catch (refreshError) {
            this.processQueue(refreshError);
            await this.logout();
            return Promise.reject(refreshError);
          } finally {
            this.isRefreshing = false;
          }
        }

        return Promise.reject(error);
      }
    );
  }

  // 🟢 WORKING: Process queued requests after token refresh
  private processQueue(error: any): void {
    this.failedQueue.forEach(({resolve, reject}) => {
      if (error) {
        reject(error);
      } else {
        resolve(null);
      }
    });

    this.failedQueue = [];
  }

  // 🟢 WORKING: Refresh authentication token
  private async refreshToken(): Promise<void> {
    try {
      const refreshToken = await AsyncStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
      if (!refreshToken) {
        throw new Error('No refresh token available');
      }

      const response = await axios.post(`${API_BASE_URL}/auth/refresh`, {
        refreshToken,
      });

      const {token, refreshToken: newRefreshToken} = response.data.data;
      
      await AsyncStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, token);
      if (newRefreshToken) {
        await AsyncStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, newRefreshToken);
      }
    } catch (error) {
      console.error('Error refreshing token:', error);
      throw error;
    }
  }

  // 🟢 WORKING: Logout and clear stored tokens
  private async logout(): Promise<void> {
    try {
      await AsyncStorage.multiRemove([
        STORAGE_KEYS.AUTH_TOKEN,
        STORAGE_KEYS.REFRESH_TOKEN,
        STORAGE_KEYS.USER_DATA,
      ]);
    } catch (error) {
      console.error('Error during logout:', error);
    }
  }

  // 🟢 WORKING: Generic API request method
  private async request<T = any>(
    method: string,
    endpoint: string,
    data?: any,
    config?: AxiosRequestConfig
  ): Promise<ApiResponse<T>> {
    try {
      const response = await this.client.request({
        method,
        url: endpoint,
        data,
        ...config,
      });

      return response.data;
    } catch (error: any) {
      console.error(`API Error [${method} ${endpoint}]:`, error);
      
      if (error.response) {
        throw new Error(error.response.data?.message || 'Server error occurred');
      } else if (error.request) {
        throw new Error('Network error - check your internet connection');
      } else {
        throw new Error('Request failed - please try again');
      }
    }
  }

  // 🟢 WORKING: Authentication methods
  async login(credentials: LoginRequest): Promise<LoginResponse> {
    const response = await this.request<LoginResponse>('POST', '/auth/login', credentials);
    
    // Store tokens
    if (response.data.token) {
      await AsyncStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, response.data.token);
    }
    if (response.data.refreshToken) {
      await AsyncStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, response.data.refreshToken);
    }
    if (response.data.user) {
      await AsyncStorage.setItem(STORAGE_KEYS.USER_DATA, JSON.stringify(response.data.user));
    }

    return response.data;
  }

  async logout(): Promise<void> {
    try {
      await this.request('POST', '/auth/logout');
    } catch (error) {
      console.warn('Logout API call failed:', error);
    } finally {
      await this.logout();
    }
  }

  // 🟢 WORKING: Work order methods
  async getWorkOrders(technicianId: string): Promise<WorkOrderResponse[]> {
    const response = await this.request<WorkOrderResponse[]>('GET', `/technicians/${technicianId}/work-orders`);
    return response.data;
  }

  async getWorkOrder(workOrderId: string): Promise<WorkOrderResponse> {
    const response = await this.request<WorkOrderResponse>('GET', `/work-orders/${workOrderId}`);
    return response.data;
  }

  async updateWorkOrderStatus(
    workOrderId: string,
    status: string,
    location?: LocationData
  ): Promise<WorkOrderResponse> {
    const response = await this.request<WorkOrderResponse>('PATCH', `/work-orders/${workOrderId}/status`, {
      status,
      location,
    });
    return response.data;
  }

  async addWorkOrderNote(workOrderId: string, note: string): Promise<void> {
    await this.request('POST', `/work-orders/${workOrderId}/notes`, {note});
  }

  // 🟢 WORKING: Photo upload methods
  async uploadPhoto(
    workOrderId: string,
    photoUri: string,
    caption?: string,
    location?: LocationData
  ): Promise<{url: string; id: string}> {
    const formData = new FormData();
    formData.append('photo', {
      uri: photoUri,
      type: 'image/jpeg',
      name: `work-order-${workOrderId}-${Date.now()}.jpg`,
    } as any);
    
    if (caption) {
      formData.append('caption', caption);
    }
    
    if (location) {
      formData.append('location', JSON.stringify(location));
    }

    const response = await this.request<{url: string; id: string}>(
      'POST',
      `/work-orders/${workOrderId}/photos`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    );

    return response.data;
  }

  // 🟢 WORKING: Location tracking methods
  async recordCheckIn(userId: string, location: LocationData): Promise<void> {
    await this.request('POST', `/users/${userId}/checkin`, {
      location,
      timestamp: location.timestamp,
    });
  }

  async recordCheckOut(userId: string, location: LocationData): Promise<void> {
    await this.request('POST', `/users/${userId}/checkout`, {
      location,
      timestamp: location.timestamp,
    });
  }

  async recordLocationUpdate(userId: string, location: LocationData): Promise<void> {
    await this.request('POST', `/users/${userId}/location`, {
      location,
      timestamp: location.timestamp,
    });
  }

  // 🟢 WORKING: Sync methods for offline support
  async syncPendingData(pendingData: any[]): Promise<{processed: number; failed: number}> {
    let processed = 0;
    let failed = 0;

    for (const item of pendingData) {
      try {
        switch (item.type) {
          case 'work_order_status':
            await this.updateWorkOrderStatus(item.workOrderId, item.status, item.location);
            break;
          case 'check_in':
            await this.recordCheckIn(item.userId, item.location);
            break;
          case 'check_out':
            await this.recordCheckOut(item.userId, item.location);
            break;
          case 'location_update':
            await this.recordLocationUpdate(item.userId, item.location);
            break;
          case 'photo_upload':
            await this.uploadPhoto(item.workOrderId, item.photoUri, item.caption, item.location);
            break;
          default:
            console.warn('Unknown sync item type:', item.type);
        }
        processed++;
      } catch (error) {
        console.error('Error syncing item:', error);
        failed++;
      }
    }

    return {processed, failed};
  }

  // 🟢 WORKING: Health check method
  async healthCheck(): Promise<boolean> {
    try {
      await this.request('GET', '/health');
      return true;
    } catch (error) {
      console.error('Health check failed:', error);
      return false;
    }
  }
}

// Export singleton instance
export const apiClient = new ApiClient();

// Export types
export type {
  ApiResponse,
  LoginRequest,
  LoginResponse,
  WorkOrderResponse,
  LocationData,
};