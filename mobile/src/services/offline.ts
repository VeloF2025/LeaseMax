import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import {Platform} from 'react-native';
import {apiClient, LocationData} from './api';
import {STORAGE_KEYS} from '../utils/constants';

// Types for offline data
export interface OfflineAction {
  id: string;
  type: 'work_order_status' | 'check_in' | 'check_out' | 'location_update' | 'photo_upload' | 'note_add';
  data: any;
  timestamp: string;
  userId: string;
  retryCount: number;
  maxRetries: number;
}

export interface SyncResult {
  totalActions: number;
  processedSuccessfully: number;
  failed: number;
  errors: string[];
}

export interface NetworkStatus {
  isConnected: boolean;
  type: string;
  isInternetReachable: boolean | null;
}

// 🟢 WORKING: Offline sync service for field operations
class OfflineService {
  private syncQueue: OfflineAction[] = [];
  private isSyncing: boolean = false;
  private networkStatus: NetworkStatus = {
    isConnected: false,
    type: 'unknown',
    isInternetReachable: null,
  };
  private syncInterval: NodeJS.Timeout | null = null;
  private networkUnsubscribe: (() => void) | null = null;

  // 🟢 WORKING: Initialize offline service
  async initialize(): Promise<void> {
    try {
      // Load pending actions from storage
      await this.loadSyncQueue();
      
      // Setup network monitoring
      this.setupNetworkMonitoring();
      
      // Start periodic sync attempts
      this.startPeriodicSync();
      
      console.log('Offline service initialized with', this.syncQueue.length, 'pending actions');
    } catch (error) {
      console.error('Error initializing offline service:', error);
    }
  }

  // 🟢 WORKING: Setup network connectivity monitoring
  private setupNetworkMonitoring(): void {
    this.networkUnsubscribe = NetInfo.addEventListener((state) => {
      this.networkStatus = {
        isConnected: state.isConnected || false,
        type: state.type,
        isInternetReachable: state.isInternetReachable,
      };

      console.log('Network status changed:', this.networkStatus);

      // Trigger sync when connection is restored
      if (this.networkStatus.isConnected && this.syncQueue.length > 0) {
        this.performSync();
      }
    });
  }

  // 🟢 WORKING: Start periodic sync attempts
  private startPeriodicSync(): void {
    // Clear existing interval
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
    }

    // Sync every 5 minutes when connected
    this.syncInterval = setInterval(() => {
      if (this.networkStatus.isConnected && this.syncQueue.length > 0) {
        this.performSync();
      }
    }, 5 * 60 * 1000);
  }

  // 🟢 WORKING: Add action to offline queue
  async queueAction(action: Omit<OfflineAction, 'id' | 'timestamp' | 'retryCount'>): Promise<void> {
    const offlineAction: OfflineAction = {
      id: this.generateId(),
      timestamp: new Date().toISOString(),
      retryCount: 0,
      maxRetries: action.maxRetries || 3,
      ...action,
    };

    this.syncQueue.push(offlineAction);
    await this.saveSyncQueue();

    console.log(`Queued offline action: ${offlineAction.type} (${offlineAction.id})`);

    // Try to sync immediately if connected
    if (this.networkStatus.isConnected) {
      this.performSync();
    }
  }

  // 🟢 WORKING: Queue work order status update
  async queueWorkOrderStatusUpdate(
    workOrderId: string,
    status: string,
    userId: string,
    location?: LocationData
  ): Promise<void> {
    await this.queueAction({
      type: 'work_order_status',
      data: {workOrderId, status, location},
      userId,
      maxRetries: 5,
    });
  }

  // 🟢 WORKING: Queue check-in action
  async queueCheckIn(userId: string, location: LocationData): Promise<void> {
    await this.queueAction({
      type: 'check_in',
      data: {location},
      userId,
      maxRetries: 3,
    });
  }

  // 🟢 WORKING: Queue check-out action
  async queueCheckOut(userId: string, location: LocationData): Promise<void> {
    await this.queueAction({
      type: 'check_out',
      data: {location},
      userId,
      maxRetries: 3,
    });
  }

  // 🟢 WORKING: Queue photo upload
  async queuePhotoUpload(
    workOrderId: string,
    photoUri: string,
    userId: string,
    caption?: string,
    location?: LocationData
  ): Promise<void> {
    await this.queueAction({
      type: 'photo_upload',
      data: {workOrderId, photoUri, caption, location},
      userId,
      maxRetries: 3,
    });
  }

  // 🟢 WORKING: Queue note addition
  async queueNoteAdd(workOrderId: string, note: string, userId: string): Promise<void> {
    await this.queueAction({
      type: 'note_add',
      data: {workOrderId, note},
      userId,
      maxRetries: 2,
    });
  }

  // 🟢 WORKING: Perform sync of all queued actions
  async performSync(): Promise<SyncResult> {
    if (this.isSyncing) {
      console.log('Sync already in progress, skipping');
      return {
        totalActions: 0,
        processedSuccessfully: 0,
        failed: 0,
        errors: ['Sync already in progress'],
      };
    }

    if (!this.networkStatus.isConnected) {
      console.log('No network connection, skipping sync');
      return {
        totalActions: this.syncQueue.length,
        processedSuccessfully: 0,
        failed: 0,
        errors: ['No network connection'],
      };
    }

    this.isSyncing = true;
    const result: SyncResult = {
      totalActions: this.syncQueue.length,
      processedSuccessfully: 0,
      failed: 0,
      errors: [],
    };

    console.log(`Starting sync of ${this.syncQueue.length} actions`);

    const actionsToProcess = [...this.syncQueue];
    const successfulActions: string[] = [];

    for (const action of actionsToProcess) {
      try {
        await this.processAction(action);
        successfulActions.push(action.id);
        result.processedSuccessfully++;
        console.log(`Successfully synced action: ${action.type} (${action.id})`);
      } catch (error) {
        console.error(`Failed to sync action: ${action.type} (${action.id})`, error);
        
        action.retryCount++;
        if (action.retryCount >= action.maxRetries) {
          result.failed++;
          result.errors.push(`Action ${action.id} exceeded max retries`);
          successfulActions.push(action.id); // Remove from queue
        }
      }
    }

    // Remove successfully processed or failed actions from queue
    this.syncQueue = this.syncQueue.filter(
      action => !successfulActions.includes(action.id)
    );

    await this.saveSyncQueue();
    this.isSyncing = false;

    console.log(`Sync completed: ${result.processedSuccessfully} successful, ${result.failed} failed, ${this.syncQueue.length} remaining`);

    return result;
  }

  // 🟢 WORKING: Process individual action
  private async processAction(action: OfflineAction): Promise<void> {
    switch (action.type) {
      case 'work_order_status':
        await apiClient.updateWorkOrderStatus(
          action.data.workOrderId,
          action.data.status,
          action.data.location
        );
        break;

      case 'check_in':
        await apiClient.recordCheckIn(action.userId, action.data.location);
        break;

      case 'check_out':
        await apiClient.recordCheckOut(action.userId, action.data.location);
        break;

      case 'location_update':
        await apiClient.recordLocationUpdate(action.userId, action.data.location);
        break;

      case 'photo_upload':
        await apiClient.uploadPhoto(
          action.data.workOrderId,
          action.data.photoUri,
          action.data.caption,
          action.data.location
        );
        break;

      case 'note_add':
        await apiClient.addWorkOrderNote(action.data.workOrderId, action.data.note);
        break;

      default:
        throw new Error(`Unknown action type: ${action.type}`);
    }
  }

  // 🟢 WORKING: Load sync queue from storage
  private async loadSyncQueue(): Promise<void> {
    try {
      const queueData = await AsyncStorage.getItem(STORAGE_KEYS.OFFLINE_QUEUE);
      if (queueData) {
        this.syncQueue = JSON.parse(queueData);
        console.log(`Loaded ${this.syncQueue.length} actions from offline queue`);
      }
    } catch (error) {
      console.error('Error loading sync queue:', error);
      this.syncQueue = [];
    }
  }

  // 🟢 WORKING: Save sync queue to storage
  private async saveSyncQueue(): Promise<void> {
    try {
      await AsyncStorage.setItem(
        STORAGE_KEYS.OFFLINE_QUEUE,
        JSON.stringify(this.syncQueue)
      );
    } catch (error) {
      console.error('Error saving sync queue:', error);
    }
  }

  // 🟢 WORKING: Generate unique ID for actions
  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  // 🟢 WORKING: Get current network status
  getNetworkStatus(): NetworkStatus {
    return this.networkStatus;
  }

  // 🟢 WORKING: Get pending actions count
  getPendingActionsCount(): number {
    return this.syncQueue.length;
  }

  // 🟢 WORKING: Get pending actions by type
  getPendingActionsByType(): Record<string, number> {
    const counts: Record<string, number> = {};
    this.syncQueue.forEach(action => {
      counts[action.type] = (counts[action.type] || 0) + 1;
    });
    return counts;
  }

  // 🟢 WORKING: Clear all pending actions (use with caution)
  async clearPendingActions(): Promise<void> {
    this.syncQueue = [];
    await this.saveSyncQueue();
    console.log('Cleared all pending offline actions');
  }

  // 🟢 WORKING: Get sync status
  isSyncInProgress(): boolean {
    return this.isSyncing;
  }

  // 🟢 WORKING: Force sync (manually triggered)
  async forcSync(): Promise<SyncResult> {
    console.log('Force sync triggered');
    return this.performSync();
  }

  // 🟢 WORKING: Check if specific action type is queued
  hasQueuedAction(type: string, userId?: string): boolean {
    return this.syncQueue.some(action => 
      action.type === type && (!userId || action.userId === userId)
    );
  }

  // 🟢 WORKING: Store data for offline use
  async storeOfflineData(key: string, data: any): Promise<void> {
    try {
      const offlineKey = `${STORAGE_KEYS.OFFLINE_DATA}_${key}`;
      await AsyncStorage.setItem(offlineKey, JSON.stringify(data));
    } catch (error) {
      console.error('Error storing offline data:', error);
    }
  }

  // 🟢 WORKING: Retrieve offline data
  async getOfflineData<T = any>(key: string): Promise<T | null> {
    try {
      const offlineKey = `${STORAGE_KEYS.OFFLINE_DATA}_${key}`;
      const data = await AsyncStorage.getItem(offlineKey);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('Error retrieving offline data:', error);
      return null;
    }
  }

  // 🟢 WORKING: Remove offline data
  async removeOfflineData(key: string): Promise<void> {
    try {
      const offlineKey = `${STORAGE_KEYS.OFFLINE_DATA}_${key}`;
      await AsyncStorage.removeItem(offlineKey);
    } catch (error) {
      console.error('Error removing offline data:', error);
    }
  }

  // 🟢 WORKING: Cleanup service
  cleanup(): void {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }

    if (this.networkUnsubscribe) {
      this.networkUnsubscribe();
      this.networkUnsubscribe = null;
    }

    console.log('Offline service cleaned up');
  }
}

// Export singleton instance
export const offlineService = new OfflineService();