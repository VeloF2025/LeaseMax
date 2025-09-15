// 🟢 WORKING: App constants and configuration

// API Configuration
export const API_BASE_URL = __DEV__ 
  ? 'http://localhost:8000/api' // Development URL
  : 'https://api.leasemaxapp.com/api'; // Production URL

export const API_TIMEOUT = 30000; // 30 seconds

// Storage Keys for AsyncStorage
export const STORAGE_KEYS = {
  AUTH_TOKEN: '@leasemax_auth_token',
  REFRESH_TOKEN: '@leasemax_refresh_token',
  USER_DATA: '@leasemax_user_data',
  USER_EMAIL: '@leasemax_user_email',
  LAST_LOCATION: '@leasemax_last_location',
  OFFLINE_QUEUE: '@leasemax_offline_queue',
  OFFLINE_DATA: '@leasemax_offline_data',
  APP_SETTINGS: '@leasemax_app_settings',
} as const;

// Color Palette
export const COLORS = {
  // Primary Colors
  primary: '#2563EB',
  primaryLight: '#3B82F6',
  primaryDark: '#1D4ED8',
  
  // Secondary Colors
  secondary: '#64748B',
  secondaryLight: '#94A3B8',
  secondaryDark: '#475569',
  
  // Status Colors
  success: '#10B981',
  successLight: '#34D399',
  successDark: '#059669',
  
  warning: '#F59E0B',
  warningLight: '#FBBF24',
  warningDark: '#D97706',
  
  error: '#EF4444',
  errorLight: '#F87171',
  errorDark: '#DC2626',
  
  info: '#06B6D4',
  infoLight: '#22D3EE',
  infoDark: '#0891B2',
  
  // Neutral Colors
  white: '#FFFFFF',
  black: '#000000',
  
  // Gray Scale
  background: '#F8FAFC',
  surface: '#F1F5F9',
  border: '#E2E8F0',
  
  // Text Colors
  textPrimary: '#1E293B',
  textSecondary: '#64748B',
  textTertiary: '#94A3B8',
  textLight: '#CBD5E1',
  
  // Overlay Colors (with transparency)
  overlay: 'rgba(0, 0, 0, 0.5)',
  overlayLight: 'rgba(0, 0, 0, 0.25)',
  
  // Status-specific light backgrounds
  successLight20: 'rgba(16, 185, 129, 0.1)',
  warningLight20: 'rgba(245, 158, 11, 0.1)',
  errorLight20: 'rgba(239, 68, 68, 0.1)',
  infoLight20: 'rgba(6, 182, 212, 0.1)',
} as const;

// Work Order Status
export const WORK_ORDER_STATUS = {
  PENDING: 'PENDING',
  ASSIGNED: 'ASSIGNED',
  IN_PROGRESS: 'IN_PROGRESS',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
  ON_HOLD: 'ON_HOLD',
} as const;

// Work Order Priority
export const WORK_ORDER_PRIORITY = {
  LOW: 'LOW',
  MEDIUM: 'MEDIUM',
  HIGH: 'HIGH',
  URGENT: 'URGENT',
} as const;

// User Roles
export const USER_ROLES = {
  ADMIN: 'ADMIN',
  PROPERTY_MANAGER: 'PROPERTY_MANAGER',
  TECHNICIAN: 'TECHNICIAN',
  TENANT: 'TENANT',
} as const;

// Location Settings
export const LOCATION_CONFIG = {
  // GPS accuracy requirements
  HIGH_ACCURACY_THRESHOLD: 50, // meters
  MEDIUM_ACCURACY_THRESHOLD: 100, // meters
  
  // Geofence settings
  DEFAULT_GEOFENCE_RADIUS: 100, // meters
  CHECK_IN_RADIUS: 150, // meters
  
  // Update intervals
  LOCATION_UPDATE_INTERVAL: 30000, // 30 seconds
  LOCATION_SYNC_INTERVAL: 60000, // 1 minute
  
  // Tracking limits
  MAX_LOCATION_HISTORY: 100,
  LOCATION_CACHE_DURATION: 300000, // 5 minutes
} as const;

// Photo Settings
export const PHOTO_CONFIG = {
  MAX_PHOTOS_PER_WORK_ORDER: 10,
  MAX_PHOTO_SIZE_MB: 10,
  PHOTO_QUALITY: 0.8,
  MAX_PHOTO_DIMENSION: 2000,
  SUPPORTED_FORMATS: ['image/jpeg', 'image/png'],
} as const;

// Offline Sync Settings
export const SYNC_CONFIG = {
  MAX_RETRY_ATTEMPTS: 3,
  RETRY_DELAY: 5000, // 5 seconds
  SYNC_INTERVAL: 300000, // 5 minutes
  CACHE_EXPIRY: 3600000, // 1 hour
  MAX_QUEUE_SIZE: 100,
} as const;

// App Settings
export const APP_CONFIG = {
  VERSION: '1.0.0',
  BUILD_NUMBER: 1,
  MIN_ANDROID_SDK: 21,
  MIN_IOS_VERSION: '12.0',
  
  // Feature flags
  ENABLE_OFFLINE_MODE: true,
  ENABLE_GPS_TRACKING: true,
  ENABLE_PHOTO_UPLOAD: true,
  ENABLE_PUSH_NOTIFICATIONS: true,
  
  // Performance settings
  IMAGE_CACHE_SIZE: 100 * 1024 * 1024, // 100MB
  MAX_CONCURRENT_UPLOADS: 3,
} as const;

// Network Settings
export const NETWORK_CONFIG = {
  CONNECTION_TIMEOUT: 10000, // 10 seconds
  READ_TIMEOUT: 30000, // 30 seconds
  MAX_RETRIES: 3,
  RETRY_DELAY: 2000, // 2 seconds
} as const;

// Validation Rules
export const VALIDATION_RULES = {
  EMAIL: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  PHONE: /^[\+]?[1-9][\d]{0,15}$/,
  PASSWORD_MIN_LENGTH: 6,
  PASSWORD_MAX_LENGTH: 50,
  NAME_MIN_LENGTH: 2,
  NAME_MAX_LENGTH: 50,
  DESCRIPTION_MAX_LENGTH: 500,
  NOTE_MAX_LENGTH: 1000,
} as const;

// Date/Time Formats
export const DATE_FORMATS = {
  DISPLAY_DATE: 'MMM DD, YYYY',
  DISPLAY_DATE_TIME: 'MMM DD, YYYY HH:mm',
  DISPLAY_TIME: 'HH:mm',
  API_DATE: 'YYYY-MM-DD',
  API_DATE_TIME: 'YYYY-MM-DD HH:mm:ss',
  ISO_DATE_TIME: 'YYYY-MM-DDTHH:mm:ss.SSSZ',
} as const;

// Animation Durations (in milliseconds)
export const ANIMATION_DURATION = {
  FAST: 200,
  NORMAL: 300,
  SLOW: 500,
  VERY_SLOW: 1000,
} as const;

// Screen Breakpoints
export const BREAKPOINTS = {
  SMALL: 360,
  MEDIUM: 768,
  LARGE: 1024,
  EXTRA_LARGE: 1200,
} as const;

// Z-Index Layers
export const Z_INDEX = {
  MODAL: 1000,
  OVERLAY: 999,
  DROPDOWN: 998,
  STICKY_HEADER: 997,
  TAB_BAR: 996,
} as const;

// Error Messages
export const ERROR_MESSAGES = {
  NETWORK_ERROR: 'Network error. Please check your internet connection.',
  SERVER_ERROR: 'Server error. Please try again later.',
  UNAUTHORIZED: 'You are not authorized to perform this action.',
  VALIDATION_ERROR: 'Please check your input and try again.',
  LOCATION_ERROR: 'Unable to get your location. Please enable location services.',
  CAMERA_ERROR: 'Unable to access camera. Please check permissions.',
  GENERIC_ERROR: 'Something went wrong. Please try again.',
} as const;

// Success Messages
export const SUCCESS_MESSAGES = {
  LOGIN_SUCCESS: 'Successfully logged in!',
  LOGOUT_SUCCESS: 'Successfully logged out!',
  WORK_ORDER_UPDATED: 'Work order updated successfully!',
  CHECK_IN_SUCCESS: 'Successfully checked in!',
  CHECK_OUT_SUCCESS: 'Successfully checked out!',
  PHOTO_UPLOADED: 'Photo uploaded successfully!',
  NOTE_ADDED: 'Note added successfully!',
} as const;

// Loading Messages
export const LOADING_MESSAGES = {
  LOGGING_IN: 'Signing in...',
  LOADING_WORK_ORDERS: 'Loading work orders...',
  UPDATING_STATUS: 'Updating status...',
  GETTING_LOCATION: 'Getting your location...',
  UPLOADING_PHOTO: 'Uploading photo...',
  SYNCING_DATA: 'Syncing data...',
} as const;

// Export all constants as a single object for easy importing
export const CONSTANTS = {
  API_BASE_URL,
  API_TIMEOUT,
  STORAGE_KEYS,
  COLORS,
  WORK_ORDER_STATUS,
  WORK_ORDER_PRIORITY,
  USER_ROLES,
  LOCATION_CONFIG,
  PHOTO_CONFIG,
  SYNC_CONFIG,
  APP_CONFIG,
  NETWORK_CONFIG,
  VALIDATION_RULES,
  DATE_FORMATS,
  ANIMATION_DURATION,
  BREAKPOINTS,
  Z_INDEX,
  ERROR_MESSAGES,
  SUCCESS_MESSAGES,
  LOADING_MESSAGES,
} as const;