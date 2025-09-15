/**
 * Property-specific types and interfaces for frontend UI components
 * Extends the base Property models with UI-specific requirements
 */

import {
  Property,
  Unit,
  PropertyType,
  PropertyStatus,
  UnitStatus,
  PropertyImage,
  Amenity,
  Money,
  Address,
  PaginatedResponse,
  SelectOption,
  FilterConfig,
  SortConfig,
} from './models';

// 🟢 WORKING: Property list and filtering types
export interface PropertyListFilters {
  search?: string;
  propertyType?: PropertyType[];
  status?: PropertyStatus[];
  priceRange?: {
    min: number;
    max: number;
  };
  bedrooms?: {
    min: number;
    max: number;
  };
  bathrooms?: {
    min: number;
    max: number;
  };
  amenities?: string[];
  location?: {
    city?: string;
    state?: string;
    radius?: number;
    center?: {
      lat: number;
      lng: number;
    };
  };
  availability?: UnitStatus[];
  yearBuilt?: {
    min: number;
    max: number;
  };
  size?: {
    min: number;
    max: number;
    unit: 'sqft' | 'sqm';
  };
}

export interface PropertyListState {
  properties: Property[];
  loading: boolean;
  error: string | null;
  filters: PropertyListFilters;
  sort: SortConfig;
  view: 'grid' | 'list' | 'map';
  pagination: {
    page: number;
    pageSize: number;
    total: number;
  };
  selectedProperties: string[];
}

// 🟢 WORKING: Property form types
export interface PropertyFormData {
  // Step 1: Basic Information
  name: string;
  type: PropertyType;
  description?: string;
  status: PropertyStatus;
  yearBuilt?: number;
  
  // Step 2: Address and Location
  address: Address;
  
  // Step 3: Features and Amenities
  features: string[];
  amenityIds: string[];
  size: {
    value: number;
    unit: 'sqft' | 'sqm';
  };
  
  // Step 4: Financial Details
  marketValue?: Money;
  purchasePrice?: Money;
  monthlyInsurance?: Money;
  monthlyTaxes?: Money;
  
  // Step 5: Images and Documents
  images: PropertyImageUpload[];
  documents?: FileUpload[];
}

export interface PropertyImageUpload {
  id?: string;
  file?: File;
  url?: string;
  thumbnailUrl?: string;
  caption?: string;
  isPrimary: boolean;
  order: number;
  isExisting?: boolean;
}

export interface FileUpload {
  file: File;
  category: string;
  isPublic: boolean;
  expirationDate?: string;
  tags?: string[];
}

export interface PropertyFormStep {
  key: string;
  title: string;
  description: string;
  isCompleted: boolean;
  isValid: boolean;
}

// 🟢 WORKING: Property details view types
export interface PropertyDetailsTab {
  key: string;
  label: string;
  icon: React.ComponentType;
  badge?: number | string;
  disabled?: boolean;
}

export interface PropertyFinancialSummary {
  totalIncome: Money;
  totalExpenses: Money;
  netIncome: Money;
  occupancyRate: number;
  averageRent: Money;
  totalRentRoll: Money;
  vacantUnits: number;
  monthlyData: {
    month: string;
    income: number;
    expenses: number;
    netIncome: number;
    occupancyRate: number;
  }[];
}

// 🟢 WORKING: Unit management types
export interface UnitFormData {
  unitNumber: string;
  floor?: number;
  bedrooms: number;
  bathrooms: number;
  size: {
    value: number;
    unit: 'sqft' | 'sqm';
  };
  rent: Money;
  deposit: Money;
  status: UnitStatus;
  features: string[];
  amenities: string[];
  images: PropertyImageUpload[];
}

export interface UnitListFilters {
  search?: string;
  status?: UnitStatus[];
  bedrooms?: {
    min: number;
    max: number;
  };
  bathrooms?: {
    min: number;
    max: number;
  };
  rentRange?: {
    min: number;
    max: number;
  };
  floor?: number[];
  availability?: boolean;
}

export interface BulkUnitOperation {
  operation: 'create' | 'update' | 'delete' | 'statusChange';
  unitIds?: string[];
  data?: Partial<UnitFormData>;
  template?: UnitFormData;
  count?: number;
  startingNumber?: string;
}

// 🟢 WORKING: Map view types
export interface PropertyMapMarker {
  id: string;
  property: Property;
  position: {
    lat: number;
    lng: number;
  };
  clusterId?: string;
}

export interface PropertyMapCluster {
  id: string;
  position: {
    lat: number;
    lng: number;
  };
  count: number;
  properties: Property[];
}

export interface MapViewState {
  center: {
    lat: number;
    lng: number;
  };
  zoom: number;
  bounds?: {
    north: number;
    south: number;
    east: number;
    west: number;
  };
  selectedPropertyId?: string;
  hoveredPropertyId?: string;
  showClusters: boolean;
  heatMapMode?: 'pricing' | 'occupancy' | 'none';
}

export interface MapFilter {
  showAvailable: boolean;
  showOccupied: boolean;
  showMaintenance: boolean;
  propertyTypes: PropertyType[];
  priceRange?: {
    min: number;
    max: number;
  };
}

// 🟢 WORKING: Property comparison types
export interface PropertyComparison {
  properties: Property[];
  criteria: PropertyComparisonCriteria[];
}

export interface PropertyComparisonCriteria {
  key: string;
  label: string;
  type: 'text' | 'number' | 'money' | 'boolean' | 'list';
  getValue: (property: Property) => unknown;
  format?: (value: unknown) => string;
}

// 🟢 WORKING: Saved search types
export interface SavedSearch {
  id: string;
  name: string;
  filters: PropertyListFilters;
  userId: string;
  isActive: boolean;
  notifications: boolean;
  createdAt: string;
  lastRun?: string;
  resultCount?: number;
}

// 🟢 WORKING: Property valuation types
export interface PropertyValuation {
  propertyId: string;
  estimatedValue: Money;
  confidenceLevel: number;
  comparables: PropertyComparable[];
  factors: ValuationFactor[];
  lastUpdated: string;
}

export interface PropertyComparable {
  address: string;
  salePrice: Money;
  saleDate: string;
  size: number;
  bedrooms: number;
  bathrooms: number;
  distance: number; // in miles/km
  adjustedPrice: Money;
}

export interface ValuationFactor {
  name: string;
  impact: number; // percentage impact
  description: string;
  isPositive: boolean;
}

// 🟢 WORKING: ROI Calculator types
export interface ROICalculation {
  propertyId: string;
  purchasePrice: Money;
  downPayment: Money;
  loanAmount: Money;
  interestRate: number;
  loanTerm: number; // years
  monthlyRent: Money;
  monthlyExpenses: Money;
  results: {
    capRate: number;
    cashOnCashReturn: number;
    grossRentMultiplier: number;
    monthlyMortgage: Money;
    monthlyCashFlow: Money;
    annualCashFlow: Money;
    totalReturn: Money;
    breakEvenRent: Money;
  };
}

// 🟢 WORKING: Virtual tour and 3D types
export interface VirtualTour {
  id: string;
  propertyId: string;
  type: 'iframe' | 'video' | '360_images';
  url: string;
  thumbnailUrl?: string;
  title: string;
  description?: string;
  isActive: boolean;
  viewCount: number;
  createdAt: string;
}

export interface FloorPlan {
  id: string;
  unitId?: string;
  propertyId: string;
  name: string;
  imageUrl: string;
  is3D: boolean;
  interactiveUrl?: string;
  dimensions?: {
    width: number;
    height: number;
    unit: 'ft' | 'm';
  };
}

// 🟢 WORKING: Bulk operations types
export interface BulkPropertyOperation {
  operation: 'delete' | 'statusChange' | 'export' | 'assign';
  propertyIds: string[];
  data?: {
    status?: PropertyStatus;
    managerId?: string;
    exportFormat?: 'csv' | 'pdf' | 'excel';
  };
}

export interface BulkOperationResult {
  successful: string[];
  failed: Array<{
    id: string;
    error: string;
  }>;
  summary: {
    total: number;
    successful: number;
    failed: number;
  };
}

// 🟢 WORKING: Property card display options
export interface PropertyCardConfig {
  showImages: boolean;
  showPricing: boolean;
  showUnits: boolean;
  showAmenities: boolean;
  showLocation: boolean;
  showStatus: boolean;
  showActions: boolean;
  maxAmenities: number;
  imageHeight: number;
}

// 🟢 WORKING: Export and reporting types
export interface PropertyExportConfig {
  format: 'csv' | 'pdf' | 'excel';
  fields: string[];
  includeUnits: boolean;
  includeFinancials: boolean;
  includeImages: boolean;
  dateRange?: {
    startDate: string;
    endDate: string;
  };
}

export interface PropertyReport {
  id: string;
  type: 'summary' | 'financial' | 'occupancy' | 'maintenance';
  propertyIds: string[];
  generatedAt: string;
  url: string;
  parameters: Record<string, unknown>;
}

// 🟢 WORKING: Property status tracking
export interface PropertyStatusHistory {
  id: string;
  propertyId: string;
  previousStatus: PropertyStatus;
  newStatus: PropertyStatus;
  changedBy: string;
  changedAt: string;
  reason?: string;
}

// 🟢 WORKING: Property amenities management
export interface AmenityCategory {
  id: string;
  name: string;
  icon?: string;
  amenities: Amenity[];
}

export interface PropertyAmenitySelection {
  categoryId: string;
  amenityIds: string[];
  customAmenities: string[];
}

// 🟢 WORKING: Property search suggestions
export interface PropertySearchSuggestion {
  type: 'property' | 'location' | 'amenity' | 'feature';
  value: string;
  label: string;
  count?: number;
  metadata?: Record<string, unknown>;
}

// 🟢 WORKING: Property performance metrics
export interface PropertyPerformanceMetrics {
  propertyId: string;
  period: {
    startDate: string;
    endDate: string;
  };
  occupancyRate: number;
  averageDaysVacant: number;
  turnoverRate: number;
  rentGrowth: number;
  maintenanceCosts: Money;
  totalIncome: Money;
  netOperatingIncome: Money;
  capRate: number;
  comparisonToPrevious: {
    occupancyChange: number;
    incomeChange: number;
    expenseChange: number;
  };
}

// 🟢 WORKING: UI interaction types
export type PropertyViewMode = 'grid' | 'list' | 'map' | 'cards';

export interface PropertyUIPreferences {
  viewMode: PropertyViewMode;
  gridColumns: number;
  cardConfig: PropertyCardConfig;
  sortBy: string;
  sortDirection: 'asc' | 'desc';
  filtersExpanded: boolean;
  mapSettings: {
    showClusters: boolean;
    heatMapMode: 'pricing' | 'occupancy' | 'none';
  };
}