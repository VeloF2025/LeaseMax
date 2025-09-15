# Phase 4 Mobile App Architecture
## React Native Field Service Application

---

## Application Overview

The LeaseMax Field Service mobile application is a React Native solution providing field technicians and vendors with a comprehensive tool for managing work orders, capturing field data, and operating seamlessly in offline conditions.

**Platform Support**: iOS 13+ and Android 8+ (API level 26+)
**Framework**: React Native 0.72+ with TypeScript
**Architecture Pattern**: Redux + Redux Saga for state management

---

## Technology Stack

### Core Technologies
```json
{
  "runtime": {
    "react-native": "0.72.x",
    "react": "18.2.x",
    "typescript": "5.x"
  },
  "state-management": {
    "redux": "4.x",
    "redux-toolkit": "1.9.x",
    "redux-saga": "1.2.x",
    "redux-persist": "6.x"
  },
  "navigation": {
    "react-navigation": "6.x",
    "react-native-screens": "3.x"
  },
  "ui-components": {
    "react-native-elements": "3.x",
    "react-native-vector-icons": "9.x",
    "react-native-paper": "5.x"
  },
  "offline-storage": {
    "react-native-sqlite-storage": "6.x",
    "react-native-async-storage": "1.x",
    "watermelondb": "0.27.x"
  },
  "networking": {
    "axios": "1.x",
    "react-native-netinfo": "9.x",
    "socket.io-client": "4.x"
  },
  "location-services": {
    "react-native-geolocation-service": "5.x",
    "react-native-maps": "1.x",
    "react-native-background-geolocation": "4.x"
  },
  "media": {
    "react-native-camera": "4.x",
    "react-native-image-picker": "5.x",
    "react-native-signature-canvas": "4.x",
    "react-native-pdf": "6.x"
  },
  "notifications": {
    "react-native-firebase": "18.x",
    "react-native-push-notification": "8.x",
    "notifee": "7.x"
  },
  "security": {
    "react-native-keychain": "8.x",
    "react-native-biometrics": "3.x",
    "react-native-crypto": "2.x"
  }
}
```

---

## Project Structure

```
mobile/
├── src/
│   ├── api/                      # API client and endpoints
│   │   ├── client.ts
│   │   ├── auth.ts
│   │   ├── workOrders.ts
│   │   ├── sync.ts
│   │   └── offline.ts
│   ├── components/               # Reusable UI components
│   │   ├── common/
│   │   ├── forms/
│   │   ├── maps/
│   │   └── media/
│   ├── features/                # Feature modules
│   │   ├── auth/
│   │   ├── workOrders/
│   │   ├── fieldService/
│   │   ├── routing/
│   │   └── sync/
│   ├── navigation/              # Navigation configuration
│   │   ├── AppNavigator.tsx
│   │   ├── AuthNavigator.tsx
│   │   └── MainNavigator.tsx
│   ├── screens/                 # Screen components
│   │   ├── LoginScreen.tsx
│   │   ├── DashboardScreen.tsx
│   │   ├── WorkOrderScreen.tsx
│   │   ├── CheckInScreen.tsx
│   │   ├── RouteScreen.tsx
│   │   └── SettingsScreen.tsx
│   ├── services/               # Business logic services
│   │   ├── LocationService.ts
│   │   ├── SyncService.ts
│   │   ├── NotificationService.ts
│   │   └── CacheService.ts
│   ├── store/                  # Redux store configuration
│   │   ├── index.ts
│   │   ├── rootReducer.ts
│   │   ├── rootSaga.ts
│   │   └── persist.ts
│   ├── database/               # Local database
│   │   ├── schema/
│   │   ├── models/
│   │   ├── migrations/
│   │   └── sync/
│   ├── utils/                  # Utility functions
│   │   ├── gps.ts
│   │   ├── validation.ts
│   │   ├── formatting.ts
│   │   └── permissions.ts
│   └── types/                  # TypeScript definitions
│       ├── models.ts
│       ├── api.ts
│       └── navigation.ts
├── android/                    # Android-specific code
├── ios/                       # iOS-specific code
├── __tests__/                 # Test files
└── package.json
```

---

## Core Features Architecture

### 1. Authentication & Security

```typescript
// Authentication Flow
interface AuthState {
  isAuthenticated: boolean;
  user: User | null;
  tokens: {
    access: string;
    refresh: string;
  } | null;
  biometricsEnabled: boolean;
}

// Biometric Authentication
class BiometricService {
  async authenticate(): Promise<boolean> {
    // Face ID / Touch ID / Fingerprint
    const biometryType = await ReactNativeBiometrics.biometryType();
    const result = await ReactNativeBiometrics.simplePrompt({
      promptMessage: 'Authenticate to access LeaseMax'
    });
    return result.success;
  }
}

// Token Management
class TokenManager {
  async storeTokens(tokens: Tokens): Promise<void> {
    await Keychain.setInternetCredentials(
      'leasemax.com',
      'tokens',
      JSON.stringify(tokens)
    );
  }
  
  async refreshToken(): Promise<Tokens> {
    // Automatic token refresh logic
  }
}
```

### 2. Offline Data Management

```typescript
// WatermelonDB Schema for Offline Storage
const workOrderSchema = {
  name: 'work_orders',
  columns: [
    { name: 'server_id', type: 'string', isIndexed: true },
    { name: 'title', type: 'string' },
    { name: 'status', type: 'string' },
    { name: 'priority', type: 'string' },
    { name: 'scheduled_date', type: 'number' },
    { name: 'sync_status', type: 'string' },
    { name: 'last_modified', type: 'number' },
    { name: 'data', type: 'string' } // JSON blob
  ]
};

// Sync Queue Management
interface SyncQueueItem {
  id: string;
  operation: 'CREATE' | 'UPDATE' | 'DELETE';
  entity: string;
  data: any;
  timestamp: number;
  retryCount: number;
}

class SyncManager {
  private queue: SyncQueueItem[] = [];
  
  async addToQueue(item: SyncQueueItem): Promise<void> {
    // Add to persistent queue
    await database.collections.get('sync_queue').create(item);
  }
  
  async processSyncQueue(): Promise<void> {
    // Process queue when online
    const items = await this.getQueueItems();
    for (const item of items) {
      try {
        await this.syncItem(item);
        await this.removeFromQueue(item.id);
      } catch (error) {
        await this.handleSyncError(item, error);
      }
    }
  }
}
```

### 3. GPS & Location Services

```typescript
// Location Tracking Service
class LocationService {
  private watchId: number | null = null;
  
  startTracking(): void {
    this.watchId = Geolocation.watchPosition(
      (position) => {
        this.updateLocation(position);
        this.checkGeofence(position);
      },
      (error) => this.handleLocationError(error),
      {
        accuracy: 'high',
        distanceFilter: 10,
        interval: 5000,
        fastestInterval: 2000
      }
    );
  }
  
  async verifyCheckIn(workOrderLocation: Coordinates): Promise<boolean> {
    const currentPosition = await this.getCurrentPosition();
    const distance = this.calculateDistance(
      currentPosition,
      workOrderLocation
    );
    return distance <= 50; // Within 50 meters
  }
  
  // Background location for route tracking
  configureBackgroundLocation(): void {
    BackgroundGeolocation.configure({
      desiredAccuracy: BackgroundGeolocation.HIGH_ACCURACY,
      stationaryRadius: 50,
      distanceFilter: 50,
      notificationTitle: 'LeaseMax Tracking',
      notificationText: 'Location tracking is active',
      interval: 10000,
      fastestInterval: 5000,
      activitiesInterval: 10000
    });
  }
}
```

### 4. Media Capture & Management

```typescript
// Photo Capture Service
class PhotoService {
  async capturePhoto(workOrderId: string): Promise<Photo> {
    const options: ImagePickerOptions = {
      mediaType: 'photo',
      includeBase64: true,
      maxHeight: 2000,
      maxWidth: 2000,
      quality: 0.8,
      includeExtra: true // EXIF data
    };
    
    const result = await launchCamera(options);
    
    if (result.assets && result.assets[0]) {
      const photo = result.assets[0];
      
      // Add metadata
      const metadata = {
        workOrderId,
        timestamp: Date.now(),
        location: await this.getCurrentLocation(),
        deviceId: DeviceInfo.getUniqueId()
      };
      
      // Store locally first
      await this.storePhotoLocally(photo, metadata);
      
      // Queue for upload
      await this.queueForUpload(photo, metadata);
      
      return { ...photo, metadata };
    }
  }
  
  // Photo annotation
  async annotatePhoto(photoId: string, annotations: Annotation[]): Promise<void> {
    // Canvas overlay for drawing on photos
  }
}

// Digital Signature Capture
class SignatureService {
  captureSignature(): Promise<string> {
    return new Promise((resolve) => {
      // React Native Signature Canvas
      this.signatureRef.current?.readSignature();
    });
  }
  
  async saveSignature(signature: string, workOrderId: string): Promise<void> {
    const signatureData = {
      workOrderId,
      signature, // Base64 image
      timestamp: Date.now(),
      hash: await this.generateHash(signature)
    };
    
    await database.collections.get('signatures').create(signatureData);
  }
}
```

### 5. Work Order Management

```typescript
// Work Order State Management
interface WorkOrderState {
  workOrders: WorkOrder[];
  activeWorkOrder: WorkOrder | null;
  loading: boolean;
  error: string | null;
  filters: WorkOrderFilters;
  sortBy: SortOptions;
}

// Work Order Actions
const workOrderSlice = createSlice({
  name: 'workOrders',
  initialState,
  reducers: {
    fetchWorkOrders: (state) => {
      state.loading = true;
    },
    setWorkOrders: (state, action) => {
      state.workOrders = action.payload;
      state.loading = false;
    },
    updateWorkOrderStatus: (state, action) => {
      const { id, status } = action.payload;
      const workOrder = state.workOrders.find(wo => wo.id === id);
      if (workOrder) {
        workOrder.status = status;
      }
    },
    checkIn: (state, action) => {
      const { workOrderId, location, photo } = action.payload;
      // Update check-in state
    },
    checkOut: (state, action) => {
      const { workOrderId, location, signature } = action.payload;
      // Update check-out state
    }
  }
});
```

### 6. Route Optimization

```typescript
// Route Optimization Service
class RouteService {
  async optimizeRoute(workOrders: WorkOrder[]): Promise<OptimizedRoute> {
    const currentLocation = await LocationService.getCurrentPosition();
    
    // Prepare waypoints
    const waypoints = workOrders.map(wo => ({
      id: wo.id,
      location: wo.location,
      priority: wo.priority,
      estimatedDuration: wo.estimatedDuration
    }));
    
    // Call optimization API
    const optimizedRoute = await api.post('/optimize-route', {
      origin: currentLocation,
      waypoints,
      optimizationMode: 'TIME', // or 'DISTANCE'
      trafficModel: 'BEST_GUESS'
    });
    
    return optimizedRoute;
  }
  
  // Real-time route updates
  subscribeToRouteUpdates(routeId: string): void {
    this.socket.on(`route:${routeId}:update`, (update) => {
      this.handleRouteUpdate(update);
    });
  }
}
```

### 7. Push Notifications

```typescript
// Notification Service
class NotificationService {
  async initialize(): Promise<void> {
    // Request permissions
    const authStatus = await messaging().requestPermission();
    
    if (authStatus === messaging.AuthorizationStatus.AUTHORIZED) {
      // Get FCM token
      const token = await messaging().getToken();
      await this.registerDeviceToken(token);
      
      // Handle foreground notifications
      messaging().onMessage(async remoteMessage => {
        await notifee.displayNotification({
          title: remoteMessage.notification?.title,
          body: remoteMessage.notification?.body,
          android: {
            channelId: 'work-orders',
            smallIcon: 'ic_launcher',
            pressAction: { id: 'default' }
          }
        });
      });
      
      // Handle background notifications
      messaging().setBackgroundMessageHandler(async remoteMessage => {
        await this.handleBackgroundNotification(remoteMessage);
      });
    }
  }
  
  // Local notifications for offline events
  async scheduleLocalNotification(workOrder: WorkOrder): Promise<void> {
    await notifee.createTriggerNotification(
      {
        title: 'Upcoming Work Order',
        body: `${workOrder.title} scheduled in 30 minutes`,
        android: { channelId: 'reminders' }
      },
      {
        type: TriggerType.TIMESTAMP,
        timestamp: workOrder.scheduledDate - 30 * 60 * 1000
      }
    );
  }
}
```

---

## Offline Synchronization Strategy

### Sync Architecture
```typescript
// Bi-directional sync with conflict resolution
class SyncEngine {
  private syncInProgress = false;
  private lastSyncTimestamp: number = 0;
  
  async performSync(): Promise<SyncResult> {
    if (this.syncInProgress) return;
    
    this.syncInProgress = true;
    
    try {
      // 1. Upload local changes
      await this.uploadLocalChanges();
      
      // 2. Download server changes
      await this.downloadServerChanges();
      
      // 3. Resolve conflicts
      await this.resolveConflicts();
      
      // 4. Update sync timestamp
      this.lastSyncTimestamp = Date.now();
      
      return { success: true, timestamp: this.lastSyncTimestamp };
    } finally {
      this.syncInProgress = false;
    }
  }
  
  async resolveConflicts(): Promise<void> {
    const conflicts = await this.detectConflicts();
    
    for (const conflict of conflicts) {
      const resolution = await this.getResolutionStrategy(conflict);
      
      switch (resolution) {
        case 'SERVER_WINS':
          await this.applyServerVersion(conflict);
          break;
        case 'CLIENT_WINS':
          await this.applyClientVersion(conflict);
          break;
        case 'MERGE':
          await this.mergeVersions(conflict);
          break;
        case 'MANUAL':
          await this.promptUserResolution(conflict);
          break;
      }
    }
  }
}
```

---

## Performance Optimization

### 1. Bundle Size Optimization
- Code splitting with React.lazy()
- Tree shaking unused code
- Hermes engine for Android
- ProGuard/R8 for Android minification

### 2. Memory Management
- Image caching with react-native-fast-image
- List virtualization with FlashList
- Cleanup of event listeners and timers
- Proper navigation stack management

### 3. Network Optimization
- Request batching
- Response caching
- Delta sync for large datasets
- Compression (gzip/brotli)

### 4. Battery Optimization
- Adaptive location tracking frequency
- Background task scheduling
- Wake lock management
- Doze mode compatibility

---

## Security Implementation

### 1. Data Encryption
```typescript
// Encrypt sensitive data before storage
class EncryptionService {
  async encryptData(data: string): Promise<string> {
    const key = await this.getDerivedKey();
    return CryptoJS.AES.encrypt(data, key).toString();
  }
  
  async decryptData(encryptedData: string): Promise<string> {
    const key = await this.getDerivedKey();
    const bytes = CryptoJS.AES.decrypt(encryptedData, key);
    return bytes.toString(CryptoJS.enc.Utf8);
  }
}
```

### 2. Certificate Pinning
```typescript
// SSL certificate pinning for API calls
const certificatePinner = {
  'api.leasemax.com': {
    pins: [
      'sha256/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='
    ]
  }
};
```

### 3. Jailbreak/Root Detection
```typescript
class SecurityService {
  async checkDeviceIntegrity(): Promise<boolean> {
    const isJailbroken = await JailMonkey.isJailBroken();
    const isRooted = await JailMonkey.isOnExternalStorage();
    
    if (isJailbroken || isRooted) {
      Alert.alert(
        'Security Warning',
        'This device appears to be compromised. Some features may be disabled.'
      );
      return false;
    }
    return true;
  }
}
```

---

## Testing Strategy

### 1. Unit Tests (Jest)
```typescript
describe('WorkOrderService', () => {
  it('should update work order status', async () => {
    const service = new WorkOrderService();
    const result = await service.updateStatus('WO123', 'IN_PROGRESS');
    expect(result.status).toBe('IN_PROGRESS');
  });
});
```

### 2. Integration Tests (Detox)
```typescript
describe('Work Order Flow', () => {
  it('should complete work order workflow', async () => {
    await device.launchApp();
    await element(by.id('username')).typeText('technician@test.com');
    await element(by.id('password')).typeText('password');
    await element(by.id('login-button')).tap();
    
    await element(by.id('work-order-list')).tap();
    await element(by.id('wo-123')).tap();
    await element(by.id('check-in-button')).tap();
    
    await expect(element(by.id('checked-in-status'))).toBeVisible();
  });
});
```

### 3. Performance Tests
- App launch time < 3 seconds
- List scrolling at 60 FPS
- Memory usage < 200MB
- Battery drain < 5% per hour

---

## CI/CD Pipeline

### Build Configuration
```yaml
# .github/workflows/mobile.yml
name: Mobile Build
on:
  push:
    branches: [main, develop]
    
jobs:
  ios:
    runs-on: macos-latest
    steps:
      - uses: actions/checkout@v2
      - name: Install dependencies
        run: |
          npm install
          cd ios && pod install
      - name: Build iOS
        run: |
          xcodebuild -workspace ios/LeaseMax.xcworkspace \
            -scheme LeaseMax \
            -configuration Release \
            -archivePath build/LeaseMax.xcarchive \
            archive
            
  android:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - name: Install dependencies
        run: npm install
      - name: Build Android
        run: |
          cd android
          ./gradlew assembleRelease
```

---

## Deployment Strategy

### 1. Beta Testing
- TestFlight for iOS (100 internal testers)
- Google Play Console internal testing
- Firebase App Distribution for both platforms

### 2. Staged Rollout
- 5% initial release
- Monitor crash rates and performance
- Gradual increase to 100% over 2 weeks

### 3. Update Strategy
- CodePush for JavaScript updates
- Force update for critical fixes
- In-app update prompts for new features

---

## Monitoring & Analytics

### 1. Crash Reporting
- Firebase Crashlytics
- Sentry for detailed error tracking
- Custom error boundaries

### 2. Performance Monitoring
- Firebase Performance Monitoring
- Custom performance marks
- Network request tracking

### 3. User Analytics
- Mixpanel for user behavior
- Custom event tracking
- Funnel analysis for workflows

---

**Document Created**: December 2024
**Version**: 1.0
**Status**: Architecture Complete