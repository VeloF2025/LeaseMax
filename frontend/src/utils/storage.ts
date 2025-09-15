// 🟢 WORKING: Storage utilities for localStorage and sessionStorage

/**
 * Generic storage interface
 */
interface StorageInterface {
  setItem: (key: string, value: string) => void;
  getItem: (key: string) => string | null;
  removeItem: (key: string) => void;
  clear: () => void;
}

/**
 * Safe storage wrapper that handles errors gracefully
 */
class SafeStorage {
  private storage: StorageInterface;
  private isAvailable: boolean;

  constructor(storage: StorageInterface) {
    this.storage = storage;
    this.isAvailable = this.checkAvailability();
  }

  private checkAvailability(): boolean {
    try {
      const testKey = '__test_storage__';
      this.storage.setItem(testKey, 'test');
      this.storage.getItem(testKey);
      this.storage.removeItem(testKey);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Set an item in storage with JSON serialization
   */
  setItem<T>(key: string, value: T): boolean {
    if (!this.isAvailable) return false;

    try {
      const serializedValue = JSON.stringify(value);
      this.storage.setItem(key, serializedValue);
      return true;
    } catch (error) {
      console.warn(`Failed to save item to storage: ${key}`, error);
      return false;
    }
  }

  /**
   * Get an item from storage with JSON deserialization
   */
  getItem<T>(key: string): T | null {
    if (!this.isAvailable) return null;

    try {
      const item = this.storage.getItem(key);
      if (item === null) return null;
      return JSON.parse(item) as T;
    } catch (error) {
      console.warn(`Failed to get item from storage: ${key}`, error);
      return null;
    }
  }

  /**
   * Remove an item from storage
   */
  removeItem(key: string): boolean {
    if (!this.isAvailable) return false;

    try {
      this.storage.removeItem(key);
      return true;
    } catch (error) {
      console.warn(`Failed to remove item from storage: ${key}`, error);
      return false;
    }
  }

  /**
   * Clear all items from storage
   */
  clear(): boolean {
    if (!this.isAvailable) return false;

    try {
      this.storage.clear();
      return true;
    } catch (error) {
      console.warn('Failed to clear storage', error);
      return false;
    }
  }

  /**
   * Get all keys from storage
   */
  getKeys(): string[] {
    if (!this.isAvailable) return [];

    try {
      const keys: string[] = [];
      for (let i = 0; i < this.storage.length; i++) {
        const key = (this.storage as any).key(i);
        if (key) keys.push(key);
      }
      return keys;
    } catch {
      return [];
    }
  }

  /**
   * Check if storage is available
   */
  get available(): boolean {
    return this.isAvailable;
  }

  /**
   * Get storage size estimation (in characters)
   */
  getSize(): number {
    if (!this.isAvailable) return 0;

    try {
      let size = 0;
      for (let i = 0; i < (this.storage as any).length; i++) {
        const key = (this.storage as any).key(i);
        if (key) {
          const item = this.storage.getItem(key);
          size += key.length + (item?.length || 0);
        }
      }
      return size;
    } catch {
      return 0;
    }
  }
}

/**
 * Create localStorage instance
 */
export const localStorage = new SafeStorage(window.localStorage);

/**
 * Create sessionStorage instance
 */
export const sessionStorage = new SafeStorage(window.sessionStorage);

/**
 * Storage keys constants
 */
export const StorageKeys = {
  // Authentication
  AUTH_TOKEN: 'auth_token',
  REFRESH_TOKEN: 'refresh_token',
  USER_DATA: 'user_data',
  TENANT_DATA: 'tenant_data',

  // UI State
  THEME: 'theme',
  SIDEBAR_STATE: 'sidebar_state',
  LANGUAGE: 'language',

  // User Preferences
  PREFERENCES: 'user_preferences',
  DASHBOARD_LAYOUT: 'dashboard_layout',
  TABLE_SETTINGS: 'table_settings',

  // Form Data
  DRAFT_FORMS: 'draft_forms',
  SEARCH_HISTORY: 'search_history',

  // Application State
  LAST_ROUTE: 'last_route',
  APP_VERSION: 'app_version',
} as const;

/**
 * Specific storage functions for common use cases
 */

/**
 * User preferences storage
 */
export const userPreferences = {
  get: () => localStorage.getItem<Record<string, any>>(StorageKeys.PREFERENCES) || {},
  set: (preferences: Record<string, any>) => localStorage.setItem(StorageKeys.PREFERENCES, preferences),
  update: (updates: Record<string, any>) => {
    const current = userPreferences.get();
    return localStorage.setItem(StorageKeys.PREFERENCES, { ...current, ...updates });
  },
  clear: () => localStorage.removeItem(StorageKeys.PREFERENCES),
};

/**
 * Theme storage
 */
export const themeStorage = {
  get: (): 'light' | 'dark' | 'system' => localStorage.getItem<string>(StorageKeys.THEME) as 'light' | 'dark' | 'system' || 'light',
  set: (theme: 'light' | 'dark' | 'system') => localStorage.setItem(StorageKeys.THEME, theme),
};

/**
 * Sidebar state storage
 */
export const sidebarStorage = {
  get: (): boolean => localStorage.getItem<boolean>(StorageKeys.SIDEBAR_STATE) ?? true,
  set: (isOpen: boolean) => localStorage.setItem(StorageKeys.SIDEBAR_STATE, isOpen),
};

/**
 * Form draft storage
 */
export const formDraftStorage = {
  get: <T>(formId: string): T | null => {
    const drafts = localStorage.getItem<Record<string, T>>(StorageKeys.DRAFT_FORMS) || {};
    return drafts[formId] || null;
  },
  set: <T>(formId: string, data: T) => {
    const drafts = localStorage.getItem<Record<string, T>>(StorageKeys.DRAFT_FORMS) || {};
    drafts[formId] = data;
    return localStorage.setItem(StorageKeys.DRAFT_FORMS, drafts);
  },
  remove: (formId: string) => {
    const drafts = localStorage.getItem<Record<string, any>>(StorageKeys.DRAFT_FORMS) || {};
    delete drafts[formId];
    return localStorage.setItem(StorageKeys.DRAFT_FORMS, drafts);
  },
  clear: () => localStorage.removeItem(StorageKeys.DRAFT_FORMS),
};

/**
 * Search history storage
 */
export const searchHistoryStorage = {
  get: (key: string): string[] => {
    const history = localStorage.getItem<Record<string, string[]>>(StorageKeys.SEARCH_HISTORY) || {};
    return history[key] || [];
  },
  add: (key: string, term: string, maxItems = 10) => {
    const history = localStorage.getItem<Record<string, string[]>>(StorageKeys.SEARCH_HISTORY) || {};
    const keyHistory = history[key] || [];
    
    // Remove if already exists
    const filtered = keyHistory.filter(item => item !== term);
    
    // Add to beginning
    const updated = [term, ...filtered].slice(0, maxItems);
    
    history[key] = updated;
    return localStorage.setItem(StorageKeys.SEARCH_HISTORY, history);
  },
  remove: (key: string, term: string) => {
    const history = localStorage.getItem<Record<string, string[]>>(StorageKeys.SEARCH_HISTORY) || {};
    if (history[key]) {
      history[key] = history[key].filter(item => item !== term);
      return localStorage.setItem(StorageKeys.SEARCH_HISTORY, history);
    }
    return false;
  },
  clear: (key?: string) => {
    if (key) {
      const history = localStorage.getItem<Record<string, string[]>>(StorageKeys.SEARCH_HISTORY) || {};
      delete history[key];
      return localStorage.setItem(StorageKeys.SEARCH_HISTORY, history);
    } else {
      return localStorage.removeItem(StorageKeys.SEARCH_HISTORY);
    }
  },
};

/**
 * Table settings storage
 */
export const tableSettingsStorage = {
  get: <T>(tableId: string): T | null => {
    const settings = localStorage.getItem<Record<string, T>>(StorageKeys.TABLE_SETTINGS) || {};
    return settings[tableId] || null;
  },
  set: <T>(tableId: string, settings: T) => {
    const allSettings = localStorage.getItem<Record<string, T>>(StorageKeys.TABLE_SETTINGS) || {};
    allSettings[tableId] = settings;
    return localStorage.setItem(StorageKeys.TABLE_SETTINGS, allSettings);
  },
  remove: (tableId: string) => {
    const settings = localStorage.getItem<Record<string, any>>(StorageKeys.TABLE_SETTINGS) || {};
    delete settings[tableId];
    return localStorage.setItem(StorageKeys.TABLE_SETTINGS, settings);
  },
  clear: () => localStorage.removeItem(StorageKeys.TABLE_SETTINGS),
};

/**
 * Last route storage
 */
export const routeStorage = {
  get: (): string | null => sessionStorage.getItem<string>(StorageKeys.LAST_ROUTE),
  set: (route: string) => sessionStorage.setItem(StorageKeys.LAST_ROUTE, route),
  clear: () => sessionStorage.removeItem(StorageKeys.LAST_ROUTE),
};

/**
 * Utility functions
 */

/**
 * Clear all application data from storage
 */
export const clearAllData = (): void => {
  const keepKeys = [StorageKeys.THEME, StorageKeys.LANGUAGE];
  
  // Get all keys before clearing
  const allKeys = localStorage.getKeys();
  
  // Clear everything except keep keys
  allKeys.forEach(key => {
    if (!keepKeys.includes(key as any)) {
      localStorage.removeItem(key);
    }
  });
  
  // Clear session storage completely
  sessionStorage.clear();
};

/**
 * Get storage usage information
 */
export const getStorageInfo = () => {
  return {
    localStorage: {
      available: localStorage.available,
      size: localStorage.getSize(),
      itemCount: localStorage.getKeys().length,
    },
    sessionStorage: {
      available: sessionStorage.available,
      size: sessionStorage.getSize(),
      itemCount: sessionStorage.getKeys().length,
    },
  };
};

/**
 * Check if storage quota is exceeded
 */
export const checkStorageQuota = (testSize = 1024): boolean => {
  if (!localStorage.available) return false;
  
  try {
    const testKey = '__quota_test__';
    const testData = 'x'.repeat(testSize);
    localStorage.setItem(testKey, testData);
    localStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
};