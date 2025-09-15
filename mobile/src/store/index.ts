import {configureStore} from '@reduxjs/toolkit';
import {persistStore, persistReducer} from 'redux-persist';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {combineReducers} from '@reduxjs/toolkit';

// Import slice reducers
import authReducer from './authSlice';
import workOrderReducer from './workOrderSlice';
import locationReducer from './locationSlice';

// 🟢 WORKING: Redux persist configuration
const persistConfig = {
  key: 'root',
  version: 1,
  storage: AsyncStorage,
  whitelist: ['auth', 'location'], // Only persist these slices
  blacklist: ['workOrders'], // Don't persist work orders (fetch fresh data)
};

// 🟢 WORKING: Combine all reducers
const rootReducer = combineReducers({
  auth: authReducer,
  workOrders: workOrderReducer,
  location: locationReducer,
});

// 🟢 WORKING: Create persisted reducer
const persistedReducer = persistReducer(persistConfig, rootReducer);

// 🟢 WORKING: Configure Redux store with middleware
export const store = configureStore({
  reducer: persistedReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: ['persist/PERSIST', 'persist/REHYDRATE'],
        ignoredPaths: ['register'],
      },
    }),
  devTools: __DEV__,
});

// 🟢 WORKING: Create persistor for redux-persist
export const persistor = persistStore(store);

// 🟢 WORKING: Export types for TypeScript
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;