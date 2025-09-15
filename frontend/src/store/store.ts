/**
 * Redux store configuration with Redux Toolkit
 * Implements typed hooks, middleware, and persistence
 */

import { configureStore, combineReducers, Middleware } from '@reduxjs/toolkit';
import { 
  persistStore, 
  persistReducer,
  FLUSH,
  REHYDRATE,
  PAUSE,
  PERSIST,
  PURGE,
  REGISTER,
} from 'redux-persist';
import storage from 'redux-persist/lib/storage';
import { TypedUseSelectorHook, useDispatch, useSelector } from 'react-redux';

// Import slices
import authSlice from './slices/auth.slice';
import tenantSlice from './slices/tenant.slice';
import uiSlice from './slices/ui.slice';
import notificationSlice from './slices/notification.slice';

// Middleware imports
import { apiMiddleware } from './middleware/api.middleware';
import { errorMiddleware } from './middleware/error.middleware';
import { loggerMiddleware } from './middleware/logger.middleware';
import { analyticsMiddleware } from './middleware/analytics.middleware';

// Redux persist configuration
const persistConfig = {
  key: 'leasemax-root',
  version: 1,
  storage,
  whitelist: ['auth', 'tenant', 'ui'], // Only persist these reducers
  blacklist: ['notification'], // Don't persist notifications
};

// Combine all reducers
const rootReducer = combineReducers({
  auth: authSlice,
  tenant: tenantSlice,
  ui: uiSlice,
  notification: notificationSlice,
});

// Create persisted reducer
const persistedReducer = persistReducer(persistConfig, rootReducer);

// Configure middleware
const middleware: Middleware[] = [
  apiMiddleware,
  errorMiddleware,
  analyticsMiddleware,
];

// Add logger middleware in development
if (import.meta.env.DEV) {
  middleware.push(loggerMiddleware);
}

// Create store
export const store = configureStore({
  reducer: persistedReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
        ignoredPaths: ['auth.tokenExpiry'],
      },
      thunk: {
        extraArgument: {
          // Add any extra arguments for thunks here
        },
      },
    }).concat(middleware),
  devTools: import.meta.env.DEV,
});

// Create persistor
export const persistor = persistStore(store);

// Export types
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

// Typed hooks
export const useAppDispatch = (): AppDispatch => useDispatch<AppDispatch>();
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;

// Store utilities
export const resetStore = (): void => {
  persistor.purge();
  store.dispatch({ type: 'RESET_STORE' });
};

// Selector utilities
export const createAppSelector = <TSelected>(
  selector: (state: RootState) => TSelected
): (() => TSelected) => {
  return () => useAppSelector(selector);
};

// Store subscription utilities
export type StoreSubscriber = () => void;

export const subscribeToStore = (listener: StoreSubscriber): (() => void) => {
  return store.subscribe(listener);
};

// State snapshot utilities
export const getStateSnapshot = (): RootState => {
  return store.getState();
};

// Dispatch utilities
export const dispatchAction = (action: any): any => {
  return store.dispatch(action);
};

// Hot module replacement
if (import.meta.hot) {
  import.meta.hot.accept('./slices/auth.slice', () => {
    store.replaceReducer(persistedReducer);
  });
  
  import.meta.hot.accept('./slices/tenant.slice', () => {
    store.replaceReducer(persistedReducer);
  });
  
  import.meta.hot.accept('./slices/ui.slice', () => {
    store.replaceReducer(persistedReducer);
  });
  
  import.meta.hot.accept('./slices/notification.slice', () => {
    store.replaceReducer(persistedReducer);
  });
}

export default store;