import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  localStorage,
  sessionStorage,
  StorageKeys,
  userPreferences,
  themeStorage,
  sidebarStorage,
  formDraftStorage,
  searchHistoryStorage,
  tableSettingsStorage,
  routeStorage,
  clearAllData,
  getStorageInfo,
  checkStorageQuota,
} from '../storage';

// Mock console.warn to avoid noise in tests
vi.spyOn(console, 'warn').mockImplementation(() => {});

describe('Storage Utilities', () => {
  beforeEach(() => {
    // Clear storage before each test
    global.localStorage.clear();
    global.sessionStorage.clear();
    vi.clearAllMocks();
  });

  describe('SafeStorage', () => {
    describe('localStorage', () => {
      it('should store and retrieve items with JSON serialization', () => {
        const testData = { name: 'John', age: 30 };
        
        const success = localStorage.setItem('test', testData);
        expect(success).toBe(true);
        
        const retrieved = localStorage.getItem<typeof testData>('test');
        expect(retrieved).toEqual(testData);
      });

      it('should return null for non-existent items', () => {
        const result = localStorage.getItem('non-existent');
        expect(result).toBeNull();
      });

      it('should remove items successfully', () => {
        localStorage.setItem('test', 'value');
        
        const success = localStorage.removeItem('test');
        expect(success).toBe(true);
        
        const retrieved = localStorage.getItem('test');
        expect(retrieved).toBeNull();
      });

      it('should clear all items', () => {
        localStorage.setItem('item1', 'value1');
        localStorage.setItem('item2', 'value2');
        
        const success = localStorage.clear();
        expect(success).toBe(true);
        
        expect(localStorage.getItem('item1')).toBeNull();
        expect(localStorage.getItem('item2')).toBeNull();
      });

      it('should report availability', () => {
        expect(localStorage.available).toBe(true);
      });

      it('should handle JSON parse errors gracefully', () => {
        // Directly set invalid JSON to bypass our serialization
        global.localStorage.setItem('invalid', 'invalid json{');
        
        const result = localStorage.getItem('invalid');
        expect(result).toBeNull();
      });

      it('should get storage size estimation', () => {
        localStorage.setItem('test', 'value');
        const size = localStorage.getSize();
        expect(size).toBeGreaterThan(0);
      });
    });

    describe('sessionStorage', () => {
      it('should store and retrieve items', () => {
        const testData = { session: 'data' };
        
        sessionStorage.setItem('session-test', testData);
        const retrieved = sessionStorage.getItem<typeof testData>('session-test');
        
        expect(retrieved).toEqual(testData);
      });

      it('should be available', () => {
        expect(sessionStorage.available).toBe(true);
      });
    });
  });

  describe('Storage Keys', () => {
    it('should have all required constants', () => {
      expect(StorageKeys.AUTH_TOKEN).toBe('auth_token');
      expect(StorageKeys.THEME).toBe('theme');
      expect(StorageKeys.PREFERENCES).toBe('user_preferences');
    });
  });

  describe('userPreferences', () => {
    it('should get empty object by default', () => {
      const prefs = userPreferences.get();
      expect(prefs).toEqual({});
    });

    it('should set and get preferences', () => {
      const testPrefs = { theme: 'dark', language: 'en' };
      
      userPreferences.set(testPrefs);
      const retrieved = userPreferences.get();
      
      expect(retrieved).toEqual(testPrefs);
    });

    it('should update existing preferences', () => {
      userPreferences.set({ theme: 'light', language: 'en' });
      userPreferences.update({ theme: 'dark' });
      
      const result = userPreferences.get();
      expect(result).toEqual({ theme: 'dark', language: 'en' });
    });

    it('should clear preferences', () => {
      userPreferences.set({ theme: 'dark' });
      userPreferences.clear();
      
      const result = userPreferences.get();
      expect(result).toEqual({});
    });
  });

  describe('themeStorage', () => {
    it('should get default light theme', () => {
      const theme = themeStorage.get();
      expect(theme).toBe('light');
    });

    it('should set and get theme', () => {
      themeStorage.set('dark');
      const theme = themeStorage.get();
      expect(theme).toBe('dark');
    });

    it('should handle system theme', () => {
      themeStorage.set('system');
      const theme = themeStorage.get();
      expect(theme).toBe('system');
    });
  });

  describe('sidebarStorage', () => {
    it('should get default true state', () => {
      const state = sidebarStorage.get();
      expect(state).toBe(true);
    });

    it('should set and get sidebar state', () => {
      sidebarStorage.set(false);
      const state = sidebarStorage.get();
      expect(state).toBe(false);
    });
  });

  describe('formDraftStorage', () => {
    it('should return null for non-existent draft', () => {
      const draft = formDraftStorage.get('non-existent');
      expect(draft).toBeNull();
    });

    it('should set and get form draft', () => {
      const testData = { name: 'John', email: 'john@test.com' };
      
      formDraftStorage.set('user-form', testData);
      const retrieved = formDraftStorage.get<typeof testData>('user-form');
      
      expect(retrieved).toEqual(testData);
    });

    it('should remove specific draft', () => {
      formDraftStorage.set('form1', { data: 'test1' });
      formDraftStorage.set('form2', { data: 'test2' });
      
      formDraftStorage.remove('form1');
      
      expect(formDraftStorage.get('form1')).toBeNull();
      expect(formDraftStorage.get('form2')).toEqual({ data: 'test2' });
    });

    it('should clear all drafts', () => {
      formDraftStorage.set('form1', { data: 'test1' });
      formDraftStorage.set('form2', { data: 'test2' });
      
      formDraftStorage.clear();
      
      expect(formDraftStorage.get('form1')).toBeNull();
      expect(formDraftStorage.get('form2')).toBeNull();
    });
  });

  describe('searchHistoryStorage', () => {
    it('should return empty array for new search key', () => {
      const history = searchHistoryStorage.get('properties');
      expect(history).toEqual([]);
    });

    it('should add search terms', () => {
      searchHistoryStorage.add('properties', 'apartment');
      searchHistoryStorage.add('properties', 'condo');
      
      const history = searchHistoryStorage.get('properties');
      expect(history).toEqual(['condo', 'apartment']);
    });

    it('should prevent duplicate terms', () => {
      searchHistoryStorage.add('properties', 'apartment');
      searchHistoryStorage.add('properties', 'condo');
      searchHistoryStorage.add('properties', 'apartment'); // Duplicate
      
      const history = searchHistoryStorage.get('properties');
      expect(history).toEqual(['apartment', 'condo']);
    });

    it('should limit history size', () => {
      // Add more items than the limit
      for (let i = 1; i <= 15; i++) {
        searchHistoryStorage.add('properties', `term${i}`, 5);
      }
      
      const history = searchHistoryStorage.get('properties');
      expect(history).toHaveLength(5);
      expect(history[0]).toBe('term15'); // Most recent first
    });

    it('should remove specific terms', () => {
      searchHistoryStorage.add('properties', 'apartment');
      searchHistoryStorage.add('properties', 'condo');
      
      searchHistoryStorage.remove('properties', 'apartment');
      
      const history = searchHistoryStorage.get('properties');
      expect(history).toEqual(['condo']);
    });

    it('should clear history for specific key', () => {
      searchHistoryStorage.add('properties', 'apartment');
      searchHistoryStorage.add('tenants', 'john');
      
      searchHistoryStorage.clear('properties');
      
      expect(searchHistoryStorage.get('properties')).toEqual([]);
      expect(searchHistoryStorage.get('tenants')).toEqual(['john']);
    });

    it('should clear all search history', () => {
      searchHistoryStorage.add('properties', 'apartment');
      searchHistoryStorage.add('tenants', 'john');
      
      searchHistoryStorage.clear();
      
      expect(searchHistoryStorage.get('properties')).toEqual([]);
      expect(searchHistoryStorage.get('tenants')).toEqual([]);
    });
  });

  describe('tableSettingsStorage', () => {
    it('should return null for non-existent table settings', () => {
      const settings = tableSettingsStorage.get('properties-table');
      expect(settings).toBeNull();
    });

    it('should set and get table settings', () => {
      const testSettings = { columns: ['name', 'address'], pageSize: 25 };
      
      tableSettingsStorage.set('properties-table', testSettings);
      const retrieved = tableSettingsStorage.get<typeof testSettings>('properties-table');
      
      expect(retrieved).toEqual(testSettings);
    });

    it('should remove specific table settings', () => {
      tableSettingsStorage.set('table1', { setting: 'value1' });
      tableSettingsStorage.set('table2', { setting: 'value2' });
      
      tableSettingsStorage.remove('table1');
      
      expect(tableSettingsStorage.get('table1')).toBeNull();
      expect(tableSettingsStorage.get('table2')).toEqual({ setting: 'value2' });
    });

    it('should clear all table settings', () => {
      tableSettingsStorage.set('table1', { setting: 'value1' });
      tableSettingsStorage.set('table2', { setting: 'value2' });
      
      tableSettingsStorage.clear();
      
      expect(tableSettingsStorage.get('table1')).toBeNull();
      expect(tableSettingsStorage.get('table2')).toBeNull();
    });
  });

  describe('routeStorage', () => {
    it('should return null for no stored route', () => {
      const route = routeStorage.get();
      expect(route).toBeNull();
    });

    it('should set and get last route', () => {
      routeStorage.set('/properties');
      const route = routeStorage.get();
      expect(route).toBe('/properties');
    });

    it('should clear route', () => {
      routeStorage.set('/properties');
      routeStorage.clear();
      
      const route = routeStorage.get();
      expect(route).toBeNull();
    });
  });

  describe('clearAllData', () => {
    it('should clear all data except theme and language', () => {
      // Set various data
      localStorage.setItem(StorageKeys.AUTH_TOKEN, 'token');
      localStorage.setItem(StorageKeys.THEME, 'dark');
      localStorage.setItem(StorageKeys.LANGUAGE, 'en');
      localStorage.setItem(StorageKeys.PREFERENCES, { test: 'data' });
      sessionStorage.setItem(StorageKeys.LAST_ROUTE, '/test');
      
      clearAllData();
      
      // Theme and language should be preserved
      expect(localStorage.getItem(StorageKeys.THEME)).toBe('dark');
      expect(localStorage.getItem(StorageKeys.LANGUAGE)).toBe('en');
      
      // Other data should be cleared
      expect(localStorage.getItem(StorageKeys.AUTH_TOKEN)).toBeNull();
      expect(localStorage.getItem(StorageKeys.PREFERENCES)).toBeNull();
      expect(sessionStorage.getItem(StorageKeys.LAST_ROUTE)).toBeNull();
    });
  });

  describe('getStorageInfo', () => {
    it('should return storage information', () => {
      localStorage.setItem('test', 'value');
      sessionStorage.setItem('session-test', 'value');
      
      const info = getStorageInfo();
      
      expect(info).toHaveProperty('localStorage');
      expect(info).toHaveProperty('sessionStorage');
      expect(info.localStorage.available).toBe(true);
      expect(info.sessionStorage.available).toBe(true);
      expect(info.localStorage.itemCount).toBeGreaterThan(0);
      expect(info.sessionStorage.itemCount).toBeGreaterThan(0);
    });
  });

  describe('checkStorageQuota', () => {
    it('should return true for normal storage operations', () => {
      const result = checkStorageQuota(100);
      expect(result).toBe(true);
    });

    it('should return false when localStorage is not available', () => {
      // Mock localStorage to be unavailable
      vi.spyOn(localStorage, 'available', 'get').mockReturnValue(false);
      
      const result = checkStorageQuota();
      expect(result).toBe(false);
    });
  });
});