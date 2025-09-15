import {createSlice, createAsyncThunk, PayloadAction} from '@reduxjs/toolkit';
import {gpsService, LocationCoords} from '../services/gps';
import {apiClient, LocationData} from '../services/api';
import {offlineService} from '../services/offline';

// Types
interface LocationState {
  currentLocation: LocationCoords | null;
  isTracking: boolean;
  isCheckedIn: boolean;
  checkInTime: string | null;
  checkOutTime: string | null;
  workingHours: number;
  locationHistory: LocationCoords[];
  loading: boolean;
  error: string | null;
  lastUpdateTime: number | null;
}

// 🟢 WORKING: Initial state
const initialState: LocationState = {
  currentLocation: null,
  isTracking: false,
  isCheckedIn: false,
  checkInTime: null,
  checkOutTime: null,
  workingHours: 0,
  locationHistory: [],
  loading: false,
  error: null,
  lastUpdateTime: null,
};

// 🟢 WORKING: Async thunk to get current location
export const getCurrentLocation = createAsyncThunk(
  'location/getCurrentLocation',
  async (_, {rejectWithValue}) => {
    try {
      const isInitialized = await gpsService.initialize();
      if (!isInitialized) {
        throw new Error('GPS service could not be initialized');
      }

      const location = await gpsService.getCurrentLocation();
      return location;
    } catch (error: any) {
      return rejectWithValue(error.message || 'Failed to get current location');
    }
  }
);

// 🟢 WORKING: Async thunk to start location tracking
export const startLocationTracking = createAsyncThunk(
  'location/startTracking',
  async (_, {dispatch, rejectWithValue}) => {
    try {
      const success = await gpsService.startTracking(
        (location: LocationCoords) => {
          dispatch(updateCurrentLocation(location));
        },
        (error) => {
          dispatch(setLocationError(error.message));
        }
      );

      if (!success) {
        throw new Error('Failed to start location tracking');
      }

      return true;
    } catch (error: any) {
      return rejectWithValue(error.message || 'Failed to start location tracking');
    }
  }
);

// 🟢 WORKING: Async thunk to stop location tracking
export const stopLocationTracking = createAsyncThunk(
  'location/stopTracking',
  async () => {
    gpsService.stopTracking();
    return true;
  }
);

// 🟢 WORKING: Async thunk for check-in
export const checkIn = createAsyncThunk(
  'location/checkIn',
  async (
    data: {userId: string; location: {latitude: number; longitude: number}; timestamp: string},
    {rejectWithValue}
  ) => {
    try {
      const locationData: LocationData = {
        latitude: data.location.latitude,
        longitude: data.location.longitude,
        timestamp: data.timestamp,
      };

      // Try to record check-in via API
      await apiClient.recordCheckIn(data.userId, locationData);
      
      return {
        checkInTime: data.timestamp,
        location: data.location,
      };
    } catch (error: any) {
      // Queue for offline sync
      try {
        await offlineService.queueCheckIn(data.userId, {
          latitude: data.location.latitude,
          longitude: data.location.longitude,
          timestamp: data.timestamp,
        });

        // Return optimistic update
        return {
          checkInTime: data.timestamp,
          location: data.location,
        };
      } catch (offlineError) {
        return rejectWithValue(error.message || 'Failed to check in');
      }
    }
  }
);

// 🟢 WORKING: Async thunk for check-out
export const checkOut = createAsyncThunk(
  'location/checkOut',
  async (
    data: {userId: string; location: {latitude: number; longitude: number}; timestamp: string},
    {rejectWithValue, getState}
  ) => {
    try {
      const locationData: LocationData = {
        latitude: data.location.latitude,
        longitude: data.location.longitude,
        timestamp: data.timestamp,
      };

      // Try to record check-out via API
      await apiClient.recordCheckOut(data.userId, locationData);

      // Calculate working hours
      const state = getState() as {location: LocationState};
      let workingHours = 0;
      
      if (state.location.checkInTime) {
        const checkInTime = new Date(state.location.checkInTime);
        const checkOutTime = new Date(data.timestamp);
        workingHours = (checkOutTime.getTime() - checkInTime.getTime()) / (1000 * 60 * 60);
      }

      return {
        checkOutTime: data.timestamp,
        location: data.location,
        workingHours,
      };
    } catch (error: any) {
      // Queue for offline sync
      try {
        await offlineService.queueCheckOut(data.userId, {
          latitude: data.location.latitude,
          longitude: data.location.longitude,
          timestamp: data.timestamp,
        });

        // Return optimistic update
        const state = getState() as {location: LocationState};
        let workingHours = 0;
        
        if (state.location.checkInTime) {
          const checkInTime = new Date(state.location.checkInTime);
          const checkOutTime = new Date(data.timestamp);
          workingHours = (checkOutTime.getTime() - checkInTime.getTime()) / (1000 * 60 * 60);
        }

        return {
          checkOutTime: data.timestamp,
          location: data.location,
          workingHours,
        };
      } catch (offlineError) {
        return rejectWithValue(error.message || 'Failed to check out');
      }
    }
  }
);

// 🟢 WORKING: Async thunk to send location update
export const sendLocationUpdate = createAsyncThunk(
  'location/sendUpdate',
  async (
    data: {userId: string; location: LocationCoords},
    {rejectWithValue}
  ) => {
    try {
      const locationData: LocationData = {
        latitude: data.location.latitude,
        longitude: data.location.longitude,
        timestamp: new Date(data.location.timestamp).toISOString(),
        accuracy: data.location.accuracy,
      };

      await apiClient.recordLocationUpdate(data.userId, locationData);
      return true;
    } catch (error: any) {
      // Silently fail - location updates will be queued by GPS service
      console.warn('Failed to send location update:', error.message);
      return false;
    }
  }
);

// 🟢 WORKING: Location slice
const locationSlice = createSlice({
  name: 'location',
  initialState,
  reducers: {
    // Update current location (from GPS tracking)
    updateCurrentLocation: (state, action: PayloadAction<LocationCoords>) => {
      state.currentLocation = action.payload;
      state.lastUpdateTime = Date.now();
      state.error = null;
      
      // Add to location history (keep last 100 locations)
      state.locationHistory.push(action.payload);
      if (state.locationHistory.length > 100) {
        state.locationHistory.shift();
      }
    },
    // Set location error
    setLocationError: (state, action: PayloadAction<string>) => {
      state.error = action.payload;
    },
    // Clear error
    clearError: (state) => {
      state.error = null;
    },
    // Set loading state
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload;
    },
    // Reset location state
    resetLocationState: (state) => {
      state.currentLocation = null;
      state.isTracking = false;
      state.locationHistory = [];
      state.error = null;
      state.lastUpdateTime = null;
    },
    // Set check-in state manually (for offline scenarios)
    setCheckInState: (
      state,
      action: PayloadAction<{
        isCheckedIn: boolean;
        checkInTime?: string | null;
        checkOutTime?: string | null;
      }>
    ) => {
      state.isCheckedIn = action.payload.isCheckedIn;
      if (action.payload.checkInTime !== undefined) {
        state.checkInTime = action.payload.checkInTime;
      }
      if (action.payload.checkOutTime !== undefined) {
        state.checkOutTime = action.payload.checkOutTime;
      }
    },
    // Calculate and update working hours
    updateWorkingHours: (state) => {
      if (state.checkInTime && !state.checkOutTime) {
        const now = new Date();
        const checkInTime = new Date(state.checkInTime);
        state.workingHours = (now.getTime() - checkInTime.getTime()) / (1000 * 60 * 60);
      }
    },
  },
  extraReducers: (builder) => {
    // Get current location
    builder
      .addCase(getCurrentLocation.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(getCurrentLocation.fulfilled, (state, action: PayloadAction<LocationCoords>) => {
        state.loading = false;
        state.currentLocation = action.payload;
        state.lastUpdateTime = Date.now();
        state.error = null;
      })
      .addCase(getCurrentLocation.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });

    // Start location tracking
    builder
      .addCase(startLocationTracking.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(startLocationTracking.fulfilled, (state) => {
        state.loading = false;
        state.isTracking = true;
        state.error = null;
      })
      .addCase(startLocationTracking.rejected, (state, action) => {
        state.loading = false;
        state.isTracking = false;
        state.error = action.payload as string;
      });

    // Stop location tracking
    builder
      .addCase(stopLocationTracking.fulfilled, (state) => {
        state.isTracking = false;
      });

    // Check in
    builder
      .addCase(checkIn.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(
        checkIn.fulfilled,
        (state, action: PayloadAction<{checkInTime: string; location: {latitude: number; longitude: number}}>) => {
          state.loading = false;
          state.isCheckedIn = true;
          state.checkInTime = action.payload.checkInTime;
          state.checkOutTime = null;
          state.workingHours = 0;
          state.error = null;
        }
      )
      .addCase(checkIn.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });

    // Check out
    builder
      .addCase(checkOut.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(
        checkOut.fulfilled,
        (
          state,
          action: PayloadAction<{
            checkOutTime: string;
            location: {latitude: number; longitude: number};
            workingHours: number;
          }>
        ) => {
          state.loading = false;
          state.isCheckedIn = false;
          state.checkOutTime = action.payload.checkOutTime;
          state.workingHours = action.payload.workingHours;
          state.error = null;
        }
      )
      .addCase(checkOut.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });

    // Send location update
    builder
      .addCase(sendLocationUpdate.fulfilled, (state) => {
        // Location update successful - no state changes needed
      })
      .addCase(sendLocationUpdate.rejected, (state, action) => {
        // Silently handle location update failures
        console.warn('Location update failed:', action.payload);
      });
  },
});

// 🟢 WORKING: Export actions
export const {
  updateCurrentLocation,
  setLocationError,
  clearError,
  setLoading,
  resetLocationState,
  setCheckInState,
  updateWorkingHours,
} = locationSlice.actions;

// 🟢 WORKING: Selectors
export const selectCurrentLocation = (state: {location: LocationState}) => state.location.currentLocation;
export const selectIsTracking = (state: {location: LocationState}) => state.location.isTracking;
export const selectIsCheckedIn = (state: {location: LocationState}) => state.location.isCheckedIn;
export const selectCheckInTime = (state: {location: LocationState}) => state.location.checkInTime;
export const selectCheckOutTime = (state: {location: LocationState}) => state.location.checkOutTime;
export const selectWorkingHours = (state: {location: LocationState}) => state.location.workingHours;
export const selectLocationHistory = (state: {location: LocationState}) => state.location.locationHistory;
export const selectLocationLoading = (state: {location: LocationState}) => state.location.loading;
export const selectLocationError = (state: {location: LocationState}) => state.location.error;

// 🟢 WORKING: Export reducer
export default locationSlice.reducer;