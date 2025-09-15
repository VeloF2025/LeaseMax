import {createSlice, createAsyncThunk, PayloadAction} from '@reduxjs/toolkit';
import {apiClient, WorkOrderResponse, LocationData} from '../services/api';
import {offlineService} from '../services/offline';

// Types
interface WorkOrder {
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

interface WorkOrderState {
  workOrders: WorkOrder[];
  currentWorkOrder: WorkOrder | null;
  loading: boolean;
  error: string | null;
  lastFetchTime: number | null;
}

// 🟢 WORKING: Initial state
const initialState: WorkOrderState = {
  workOrders: [],
  currentWorkOrder: null,
  loading: false,
  error: null,
  lastFetchTime: null,
};

// 🟢 WORKING: Async thunk to fetch work orders for technician
export const fetchWorkOrders = createAsyncThunk(
  'workOrders/fetchWorkOrders',
  async (technicianId: string, {rejectWithValue}) => {
    try {
      const workOrders = await apiClient.getWorkOrders(technicianId);
      return workOrders;
    } catch (error: any) {
      return rejectWithValue(error.message || 'Failed to fetch work orders');
    }
  }
);

// 🟢 WORKING: Async thunk to fetch single work order
export const fetchWorkOrderById = createAsyncThunk(
  'workOrders/fetchWorkOrderById',
  async (workOrderId: string, {rejectWithValue}) => {
    try {
      const workOrder = await apiClient.getWorkOrder(workOrderId);
      return workOrder;
    } catch (error: any) {
      return rejectWithValue(error.message || 'Failed to fetch work order');
    }
  }
);

// 🟢 WORKING: Async thunk to update work order status
export const updateWorkOrderStatus = createAsyncThunk(
  'workOrders/updateStatus',
  async (
    data: {
      workOrderId: string;
      status: string;
      technicianId: string;
      location?: {latitude: number; longitude: number};
    },
    {rejectWithValue, getState}
  ) => {
    try {
      // Try to update via API first
      const locationData: LocationData | undefined = data.location
        ? {
            latitude: data.location.latitude,
            longitude: data.location.longitude,
            timestamp: new Date().toISOString(),
          }
        : undefined;

      const updatedWorkOrder = await apiClient.updateWorkOrderStatus(
        data.workOrderId,
        data.status,
        locationData
      );

      return updatedWorkOrder;
    } catch (error: any) {
      // If API call fails, queue for offline sync
      try {
        await offlineService.queueWorkOrderStatusUpdate(
          data.workOrderId,
          data.status,
          data.technicianId,
          data.location
            ? {
                latitude: data.location.latitude,
                longitude: data.location.longitude,
                timestamp: new Date().toISOString(),
              }
            : undefined
        );

        // Return optimistic update
        const state = getState() as {workOrders: WorkOrderState};
        const workOrder = state.workOrders.workOrders.find(wo => wo.id === data.workOrderId);
        
        if (workOrder) {
          return {...workOrder, status: data.status};
        }

        throw new Error('Work order not found');
      } catch (offlineError) {
        return rejectWithValue(error.message || 'Failed to update work order status');
      }
    }
  }
);

// 🟢 WORKING: Async thunk to add note to work order
export const addWorkOrderNote = createAsyncThunk(
  'workOrders/addNote',
  async (
    data: {workOrderId: string; note: string; userId: string},
    {rejectWithValue}
  ) => {
    try {
      await apiClient.addWorkOrderNote(data.workOrderId, data.note);
      
      // Return the note data for optimistic update
      return {
        workOrderId: data.workOrderId,
        note: {
          id: Date.now().toString(), // Temporary ID
          text: data.note,
          createdAt: new Date().toISOString(),
          createdBy: data.userId,
        },
      };
    } catch (error: any) {
      // Queue for offline sync
      try {
        await offlineService.queueNoteAdd(data.workOrderId, data.note, data.userId);
        
        // Return optimistic update
        return {
          workOrderId: data.workOrderId,
          note: {
            id: `offline-${Date.now()}`,
            text: data.note,
            createdAt: new Date().toISOString(),
            createdBy: data.userId,
          },
        };
      } catch (offlineError) {
        return rejectWithValue(error.message || 'Failed to add note');
      }
    }
  }
);

// 🟢 WORKING: Async thunk to refresh work orders if stale
export const refreshWorkOrdersIfStale = createAsyncThunk(
  'workOrders/refreshIfStale',
  async (technicianId: string, {getState, dispatch}) => {
    const state = getState() as {workOrders: WorkOrderState};
    const now = Date.now();
    const staleTime = 5 * 60 * 1000; // 5 minutes

    // Check if data is stale
    if (
      !state.workOrders.lastFetchTime ||
      now - state.workOrders.lastFetchTime > staleTime
    ) {
      await dispatch(fetchWorkOrders(technicianId));
    }
  }
);

// 🟢 WORKING: Work orders slice
const workOrderSlice = createSlice({
  name: 'workOrders',
  initialState,
  reducers: {
    // Clear error
    clearError: (state) => {
      state.error = null;
    },
    // Set loading state
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload;
    },
    // Clear current work order
    clearCurrentWorkOrder: (state) => {
      state.currentWorkOrder = null;
    },
    // Optimistically update work order status
    updateWorkOrderStatusOptimistic: (
      state,
      action: PayloadAction<{workOrderId: string; status: string}>
    ) => {
      const {workOrderId, status} = action.payload;
      
      // Update in work orders list
      const workOrderIndex = state.workOrders.findIndex(wo => wo.id === workOrderId);
      if (workOrderIndex !== -1) {
        state.workOrders[workOrderIndex].status = status;
      }
      
      // Update current work order if it matches
      if (state.currentWorkOrder && state.currentWorkOrder.id === workOrderId) {
        state.currentWorkOrder.status = status;
      }
    },
    // Add offline work order (for demo/testing)
    addOfflineWorkOrder: (state, action: PayloadAction<WorkOrder>) => {
      state.workOrders.unshift(action.payload);
    },
  },
  extraReducers: (builder) => {
    // Fetch work orders
    builder
      .addCase(fetchWorkOrders.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchWorkOrders.fulfilled, (state, action: PayloadAction<WorkOrder[]>) => {
        state.loading = false;
        state.workOrders = action.payload;
        state.lastFetchTime = Date.now();
        state.error = null;
      })
      .addCase(fetchWorkOrders.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });

    // Fetch work order by ID
    builder
      .addCase(fetchWorkOrderById.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchWorkOrderById.fulfilled, (state, action: PayloadAction<WorkOrder>) => {
        state.loading = false;
        state.currentWorkOrder = action.payload;
        
        // Also update in the work orders list if it exists
        const index = state.workOrders.findIndex(wo => wo.id === action.payload.id);
        if (index !== -1) {
          state.workOrders[index] = action.payload;
        }
        
        state.error = null;
      })
      .addCase(fetchWorkOrderById.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });

    // Update work order status
    builder
      .addCase(updateWorkOrderStatus.pending, (state, action) => {
        // Optimistically update the status
        const workOrderId = action.meta.arg.workOrderId;
        const status = action.meta.arg.status;
        
        const workOrderIndex = state.workOrders.findIndex(wo => wo.id === workOrderId);
        if (workOrderIndex !== -1) {
          state.workOrders[workOrderIndex].status = status;
        }
        
        if (state.currentWorkOrder && state.currentWorkOrder.id === workOrderId) {
          state.currentWorkOrder.status = status;
        }
      })
      .addCase(updateWorkOrderStatus.fulfilled, (state, action: PayloadAction<WorkOrder>) => {
        state.loading = false;
        
        // Update in work orders list
        const index = state.workOrders.findIndex(wo => wo.id === action.payload.id);
        if (index !== -1) {
          state.workOrders[index] = action.payload;
        }
        
        // Update current work order if it matches
        if (state.currentWorkOrder && state.currentWorkOrder.id === action.payload.id) {
          state.currentWorkOrder = action.payload;
        }
        
        state.error = null;
      })
      .addCase(updateWorkOrderStatus.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });

    // Add work order note
    builder
      .addCase(addWorkOrderNote.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(
        addWorkOrderNote.fulfilled,
        (
          state,
          action: PayloadAction<{
            workOrderId: string;
            note: {id: string; text: string; createdAt: string; createdBy: string};
          }>
        ) => {
          state.loading = false;
          
          const {workOrderId, note} = action.payload;
          
          // Add note to work orders list
          const workOrderIndex = state.workOrders.findIndex(wo => wo.id === workOrderId);
          if (workOrderIndex !== -1) {
            state.workOrders[workOrderIndex].notes.push(note);
          }
          
          // Add note to current work order if it matches
          if (state.currentWorkOrder && state.currentWorkOrder.id === workOrderId) {
            state.currentWorkOrder.notes.push(note);
          }
          
          state.error = null;
        }
      )
      .addCase(addWorkOrderNote.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });
  },
});

// 🟢 WORKING: Export actions
export const {
  clearError,
  setLoading,
  clearCurrentWorkOrder,
  updateWorkOrderStatusOptimistic,
  addOfflineWorkOrder,
} = workOrderSlice.actions;

// 🟢 WORKING: Selectors
export const selectWorkOrders = (state: {workOrders: WorkOrderState}) => state.workOrders.workOrders;
export const selectCurrentWorkOrder = (state: {workOrders: WorkOrderState}) => state.workOrders.currentWorkOrder;
export const selectWorkOrderLoading = (state: {workOrders: WorkOrderState}) => state.workOrders.loading;
export const selectWorkOrderError = (state: {workOrders: WorkOrderState}) => state.workOrders.error;
export const selectWorkOrderById = (workOrderId: string) => (state: {workOrders: WorkOrderState}) =>
  state.workOrders.workOrders.find(wo => wo.id === workOrderId);

// 🟢 WORKING: Export reducer
export default workOrderSlice.reducer;