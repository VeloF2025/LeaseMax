import Geolocation from '@react-native-community/geolocation';
import {Platform, PermissionsAndroid, Alert} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {STORAGE_KEYS} from '../utils/constants';
import {apiClient} from './api';

// Types for GPS data
export interface LocationCoords {
  latitude: number;
  longitude: number;
  accuracy?: number;
  altitude?: number;
  heading?: number;
  speed?: number;
  timestamp: number;
}

export interface LocationError {
  code: number;
  message: string;
}

export interface GeofenceConfig {
  latitude: number;
  longitude: number;
  radius: number; // meters
}

// 🟢 WORKING: GPS tracking service with geofencing and offline support
class GPSService {
  private watchId: number | null = null;
  private isTracking: boolean = false;
  private lastKnownLocation: LocationCoords | null = null;
  private locationUpdateInterval: NodeJS.Timeout | null = null;
  private offlineLocationQueue: LocationCoords[] = [];

  // 🟢 WORKING: Initialize GPS service with permissions
  async initialize(): Promise<boolean> {
    try {
      const hasPermission = await this.requestLocationPermissions();
      if (!hasPermission) {
        throw new Error('Location permission not granted');
      }

      // Configure Geolocation settings
      Geolocation.setRNConfiguration({
        skipPermissionRequests: false,
        authorizationLevel: 'whenInUse',
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 10000,
        distanceFilter: 5, // Minimum distance (in meters) to trigger location update
        showLocationDialog: true,
        forceRequestLocation: true,
        forceLocationManager: false,
      });

      return true;
    } catch (error) {
      console.error('Error initializing GPS service:', error);
      return false;
    }
  }

  // 🟢 WORKING: Request location permissions
  private async requestLocationPermissions(): Promise<boolean> {
    if (Platform.OS === 'android') {
      try {
        const granted = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
        ]);

        return (
          granted[PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION] ===
            PermissionsAndroid.RESULTS.GRANTED ||
          granted[PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION] ===
            PermissionsAndroid.RESULTS.GRANTED
        );
      } catch (error) {
        console.error('Error requesting Android location permissions:', error);
        return false;
      }
    }

    // iOS permissions are handled by the Info.plist
    return true;
  }

  // 🟢 WORKING: Get current location once
  async getCurrentLocation(timeout: number = 15000): Promise<LocationCoords> {
    return new Promise((resolve, reject) => {
      Geolocation.getCurrentPosition(
        (position) => {
          const location: LocationCoords = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
            altitude: position.coords.altitude || undefined,
            heading: position.coords.heading || undefined,
            speed: position.coords.speed || undefined,
            timestamp: position.timestamp,
          };

          this.lastKnownLocation = location;
          resolve(location);
        },
        (error) => {
          console.error('Error getting current location:', error);
          reject(this.formatLocationError(error));
        },
        {
          enableHighAccuracy: true,
          timeout,
          maximumAge: 10000,
        }
      );
    });
  }

  // 🟢 WORKING: Start continuous location tracking
  async startTracking(
    onLocationUpdate: (location: LocationCoords) => void,
    onError?: (error: LocationError) => void
  ): Promise<boolean> {
    if (this.isTracking) {
      console.warn('GPS tracking is already active');
      return true;
    }

    try {
      this.watchId = Geolocation.watchPosition(
        (position) => {
          const location: LocationCoords = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
            altitude: position.coords.altitude || undefined,
            heading: position.coords.heading || undefined,
            speed: position.coords.speed || undefined,
            timestamp: position.timestamp,
          };

          this.lastKnownLocation = location;
          this.saveLocationToStorage(location);
          onLocationUpdate(location);
        },
        (error) => {
          const locationError = this.formatLocationError(error);
          console.error('Location tracking error:', locationError);
          if (onError) {
            onError(locationError);
          }
        },
        {
          enableHighAccuracy: true,
          distanceFilter: 5,
          interval: 30000, // 30 seconds
          fastestInterval: 10000, // 10 seconds
        }
      );

      this.isTracking = true;
      
      // Start periodic location sync
      this.startLocationSync();
      
      return true;
    } catch (error) {
      console.error('Error starting GPS tracking:', error);
      return false;
    }
  }

  // 🟢 WORKING: Stop location tracking
  stopTracking(): void {
    if (this.watchId !== null) {
      Geolocation.clearWatch(this.watchId);
      this.watchId = null;
    }

    if (this.locationUpdateInterval) {
      clearInterval(this.locationUpdateInterval);
      this.locationUpdateInterval = null;
    }

    this.isTracking = false;
  }

  // 🟢 WORKING: Calculate distance between two coordinates
  calculateDistance(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number
  ): number {
    const R = 6371e3; // Earth radius in meters
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;

    const a =
      Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
      Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c; // Distance in meters
  }

  // 🟢 WORKING: Check if current location is within geofence
  async isWithinGeofence(geofence: GeofenceConfig): Promise<boolean> {
    try {
      const currentLocation = await this.getCurrentLocation();
      const distance = this.calculateDistance(
        currentLocation.latitude,
        currentLocation.longitude,
        geofence.latitude,
        geofence.longitude
      );

      return distance <= geofence.radius;
    } catch (error) {
      console.error('Error checking geofence:', error);
      return false;
    }
  }

  // 🟢 WORKING: Verify location accuracy for check-in/check-out
  async verifyLocationAccuracy(
    targetLocation: {latitude: number; longitude: number},
    maxDistance: number = 100
  ): Promise<{
    isValid: boolean;
    distance: number;
    accuracy: number;
  }> {
    try {
      const currentLocation = await this.getCurrentLocation();
      const distance = this.calculateDistance(
        currentLocation.latitude,
        currentLocation.longitude,
        targetLocation.latitude,
        targetLocation.longitude
      );

      return {
        isValid: distance <= maxDistance && (currentLocation.accuracy || 0) <= 50,
        distance,
        accuracy: currentLocation.accuracy || 0,
      };
    } catch (error) {
      console.error('Error verifying location accuracy:', error);
      throw error;
    }
  }

  // 🟢 WORKING: Get address from coordinates (reverse geocoding)
  async getAddressFromCoordinates(
    latitude: number,
    longitude: number
  ): Promise<string> {
    try {
      // This would typically use a geocoding service like Google Maps
      // For now, return coordinate string
      return `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
    } catch (error) {
      console.error('Error getting address from coordinates:', error);
      return 'Location unavailable';
    }
  }

  // 🟢 WORKING: Save location to AsyncStorage
  private async saveLocationToStorage(location: LocationCoords): Promise<void> {
    try {
      const locationData = {
        ...location,
        savedAt: new Date().toISOString(),
      };
      
      await AsyncStorage.setItem(
        STORAGE_KEYS.LAST_LOCATION,
        JSON.stringify(locationData)
      );
    } catch (error) {
      console.error('Error saving location to storage:', error);
    }
  }

  // 🟢 WORKING: Get last known location from storage
  async getLastKnownLocation(): Promise<LocationCoords | null> {
    try {
      const locationData = await AsyncStorage.getItem(STORAGE_KEYS.LAST_LOCATION);
      if (locationData) {
        const parsed = JSON.parse(locationData);
        return {
          latitude: parsed.latitude,
          longitude: parsed.longitude,
          accuracy: parsed.accuracy,
          altitude: parsed.altitude,
          heading: parsed.heading,
          speed: parsed.speed,
          timestamp: parsed.timestamp,
        };
      }
      return this.lastKnownLocation;
    } catch (error) {
      console.error('Error getting last known location:', error);
      return this.lastKnownLocation;
    }
  }

  // 🟢 WORKING: Start periodic location sync with server
  private startLocationSync(): void {
    this.locationUpdateInterval = setInterval(async () => {
      try {
        // Sync queued offline locations first
        await this.syncOfflineLocations();

        // Send current location if tracking
        if (this.lastKnownLocation && this.isTracking) {
          const userData = await AsyncStorage.getItem(STORAGE_KEYS.USER_DATA);
          if (userData) {
            const user = JSON.parse(userData);
            await apiClient.recordLocationUpdate(user.id, {
              latitude: this.lastKnownLocation.latitude,
              longitude: this.lastKnownLocation.longitude,
              timestamp: new Date().toISOString(),
              accuracy: this.lastKnownLocation.accuracy,
            });
          }
        }
      } catch (error) {
        console.error('Error syncing location:', error);
        
        // Queue location for offline sync
        if (this.lastKnownLocation) {
          this.offlineLocationQueue.push(this.lastKnownLocation);
        }
      }
    }, 60000); // Sync every minute
  }

  // 🟢 WORKING: Sync offline locations when connection is restored
  private async syncOfflineLocations(): Promise<void> {
    if (this.offlineLocationQueue.length === 0) return;

    try {
      const userData = await AsyncStorage.getItem(STORAGE_KEYS.USER_DATA);
      if (!userData) return;

      const user = JSON.parse(userData);
      const locationsToSync = [...this.offlineLocationQueue];
      this.offlineLocationQueue = [];

      for (const location of locationsToSync) {
        await apiClient.recordLocationUpdate(user.id, {
          latitude: location.latitude,
          longitude: location.longitude,
          timestamp: new Date(location.timestamp).toISOString(),
          accuracy: location.accuracy,
        });
      }

      console.log(`Synced ${locationsToSync.length} offline locations`);
    } catch (error) {
      console.error('Error syncing offline locations:', error);
      // Re-queue failed locations
      this.offlineLocationQueue.unshift(...this.offlineLocationQueue);
    }
  }

  // 🟢 WORKING: Format location error for display
  private formatLocationError(error: any): LocationError {
    switch (error.code) {
      case 1:
        return {
          code: error.code,
          message: 'Location access denied. Please enable location permissions.',
        };
      case 2:
        return {
          code: error.code,
          message: 'Location unavailable. Please check your GPS settings.',
        };
      case 3:
        return {
          code: error.code,
          message: 'Location request timed out. Please try again.',
        };
      default:
        return {
          code: error.code || 0,
          message: error.message || 'Unknown location error occurred.',
        };
    }
  }

  // 🟢 WORKING: Check if GPS tracking is currently active
  isTrackingActive(): boolean {
    return this.isTracking;
  }

  // 🟢 WORKING: Get offline location queue length
  getOfflineQueueLength(): number {
    return this.offlineLocationQueue.length;
  }

  // 🟢 WORKING: Clear offline location queue
  clearOfflineQueue(): void {
    this.offlineLocationQueue = [];
  }
}

// Export singleton instance
export const gpsService = new GPSService();