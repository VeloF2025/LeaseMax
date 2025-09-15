// 🟢 WORKING: Analytics & Reporting type definitions for LeaseMax

export interface DashboardWidget {
  id: string;
  type: 'chart' | 'metric' | 'table' | 'map' | 'gauge' | 'progress' | 'list' | 'calendar';
  title: string;
  description?: string;
  position: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  configuration: WidgetConfiguration;
  dataSource: DataSource;
  filters?: DashboardFilter[];
  refreshInterval?: number; // in seconds
  isVisible: boolean;
  permissions: WidgetPermission[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface WidgetConfiguration {
  chartType?: 'line' | 'bar' | 'pie' | 'doughnut' | 'area' | 'scatter' | 'radar' | 'bubble';
  displayMode?: 'table' | 'cards' | 'list';
  colorScheme?: string[];
  showLegend?: boolean;
  showLabels?: boolean;
  showGrid?: boolean;
  animate?: boolean;
  groupBy?: string;
  aggregation?: 'sum' | 'avg' | 'count' | 'min' | 'max';
  dateRange?: DateRangeFilter;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  customSettings?: Record<string, any>;
}

export interface DataSource {
  id: string;
  name: string;
  type: 'api' | 'database' | 'file' | 'realtime';
  endpoint?: string;
  query?: string;
  parameters?: Record<string, any>;
  cacheTimeout?: number; // in seconds
  realTimeUpdates?: boolean;
}

export interface DashboardFilter {
  id: string;
  name: string;
  type: 'date' | 'select' | 'multiselect' | 'text' | 'number' | 'boolean';
  field: string;
  options?: FilterOption[];
  defaultValue?: any;
  isRequired?: boolean;
  dependencies?: string[]; // IDs of other filters this depends on
}

export interface FilterOption {
  value: string | number;
  label: string;
  group?: string;
}

export interface DateRangeFilter {
  type: 'relative' | 'absolute' | 'rolling';
  value?: {
    start: string;
    end: string;
  };
  relativeValue?: {
    unit: 'days' | 'weeks' | 'months' | 'quarters' | 'years';
    amount: number;
  };
  rollingValue?: {
    unit: 'days' | 'weeks' | 'months';
    amount: number;
  };
}

export interface WidgetPermission {
  userId: string;
  userType: 'tenant' | 'manager' | 'vendor' | 'admin';
  permission: 'view' | 'edit' | 'delete';
  grantedBy: string;
  grantedAt: string;
}

export interface Dashboard {
  id: string;
  name: string;
  description?: string;
  layout: DashboardLayout;
  widgets: DashboardWidget[];
  filters: DashboardFilter[];
  permissions: DashboardPermission[];
  isPublic: boolean;
  isDefault: boolean;
  category: 'property' | 'financial' | 'maintenance' | 'tenant' | 'marketing' | 'executive' | 'custom';
  tags: string[];
  refreshInterval?: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  lastViewed?: string;
  viewCount: number;
}

export interface DashboardLayout {
  columns: number;
  rowHeight: number;
  margin: [number, number];
  containerPadding: [number, number];
  breakpoints: {
    lg: number;
    md: number;
    sm: number;
    xs: number;
    xxs: number;
  };
  cols: {
    lg: number;
    md: number;
    sm: number;
    xs: number;
    xxs: number;
  };
}

export interface DashboardPermission {
  userId: string;
  userType: 'tenant' | 'manager' | 'vendor' | 'admin';
  permission: 'view' | 'edit' | 'delete' | 'share';
  grantedBy: string;
  grantedAt: string;
}

export interface Report {
  id: string;
  name: string;
  description?: string;
  type: 'tabular' | 'chart' | 'summary' | 'detailed' | 'comparison';
  category: 'property' | 'financial' | 'maintenance' | 'tenant' | 'occupancy' | 'marketing' | 'compliance';
  query: ReportQuery;
  columns: ReportColumn[];
  parameters: ReportParameter[];
  schedule?: ReportSchedule;
  distribution: ReportDistribution;
  format: ReportFormat;
  status: 'active' | 'draft' | 'archived';
  isTemplate: boolean;
  templateId?: string;
  permissions: ReportPermission[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  lastGenerated?: string;
  generationCount: number;
}

export interface ReportQuery {
  dataSource: string;
  filters: ReportFilter[];
  groupBy?: string[];
  orderBy?: {
    field: string;
    direction: 'asc' | 'desc';
  }[];
  limit?: number;
  dateRange?: DateRangeFilter;
  joins?: ReportJoin[];
  calculations?: ReportCalculation[];
}

export interface ReportFilter {
  field: string;
  operator: 'equals' | 'not_equals' | 'contains' | 'not_contains' | 'greater_than' | 'less_than' | 'between' | 'in' | 'not_in' | 'is_null' | 'is_not_null';
  value: any;
  condition: 'AND' | 'OR';
}

export interface ReportJoin {
  table: string;
  type: 'inner' | 'left' | 'right' | 'full';
  on: {
    left: string;
    right: string;
  };
}

export interface ReportCalculation {
  name: string;
  expression: string;
  type: 'formula' | 'aggregation';
  format?: string;
}

export interface ReportColumn {
  id: string;
  name: string;
  label: string;
  type: 'string' | 'number' | 'date' | 'boolean' | 'currency' | 'percentage';
  format?: string;
  width?: number;
  align?: 'left' | 'center' | 'right';
  sortable?: boolean;
  filterable?: boolean;
  aggregation?: 'sum' | 'avg' | 'count' | 'min' | 'max';
  isVisible: boolean;
  order: number;
}

export interface ReportParameter {
  id: string;
  name: string;
  label: string;
  type: 'text' | 'number' | 'date' | 'select' | 'multiselect' | 'boolean';
  required: boolean;
  defaultValue?: any;
  options?: {
    value: any;
    label: string;
  }[];
  validation?: {
    min?: number;
    max?: number;
    pattern?: string;
  };
}

export interface ReportSchedule {
  enabled: boolean;
  frequency: 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'annually';
  time: string; // HH:MM format
  timezone: string;
  weekday?: number; // 0-6, 0 = Sunday
  dayOfMonth?: number; // 1-31
  nextRun?: string;
  lastRun?: string;
}

export interface ReportDistribution {
  method: 'email' | 'portal' | 'api' | 'webhook';
  recipients: ReportRecipient[];
  emailSettings?: {
    subject: string;
    message: string;
    attachFormat: 'pdf' | 'excel' | 'csv' | 'json';
  };
  webhookSettings?: {
    url: string;
    method: 'POST' | 'PUT';
    headers?: Record<string, string>;
  };
}

export interface ReportRecipient {
  type: 'user' | 'role' | 'email';
  value: string;
  name?: string;
}

export interface ReportFormat {
  type: 'pdf' | 'excel' | 'csv' | 'json' | 'html';
  options?: {
    pageSize?: 'A4' | 'letter' | 'legal';
    orientation?: 'portrait' | 'landscape';
    includeCharts?: boolean;
    includeFilters?: boolean;
    watermark?: string;
  };
}

export interface ReportPermission {
  userId: string;
  userType: 'tenant' | 'manager' | 'vendor' | 'admin';
  permission: 'view' | 'generate' | 'edit' | 'delete' | 'schedule';
  grantedBy: string;
  grantedAt: string;
}

export interface ReportExecution {
  id: string;
  reportId: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  parameters: Record<string, any>;
  startedAt: string;
  completedAt?: string;
  executionTime?: number; // in milliseconds
  recordCount?: number;
  fileUrl?: string;
  errorMessage?: string;
  generatedBy: string;
}

export interface KPI {
  id: string;
  name: string;
  description: string;
  category: 'financial' | 'operational' | 'tenant' | 'maintenance' | 'marketing' | 'growth';
  type: 'number' | 'percentage' | 'currency' | 'ratio';
  calculation: KPICalculation;
  target?: KPITarget;
  thresholds: KPIThreshold[];
  unit?: string;
  format?: string;
  updateFrequency: 'realtime' | 'hourly' | 'daily' | 'weekly' | 'monthly';
  isActive: boolean;
  permissions: KPIPermission[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  lastCalculated?: string;
}

export interface KPICalculation {
  formula: string;
  dataSource: string;
  aggregation?: 'sum' | 'avg' | 'count' | 'min' | 'max';
  dateField?: string;
  filters?: ReportFilter[];
  groupBy?: string;
}

export interface KPITarget {
  value: number;
  period: 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'annually';
  startDate: string;
  endDate?: string;
}

export interface KPIThreshold {
  id: string;
  name: string;
  condition: 'greater_than' | 'less_than' | 'equals' | 'between';
  value: number | [number, number];
  severity: 'info' | 'warning' | 'error' | 'critical';
  color: string;
  notifications: {
    enabled: boolean;
    recipients: string[];
    message?: string;
  };
}

export interface KPIPermission {
  userId: string;
  userType: 'tenant' | 'manager' | 'vendor' | 'admin';
  permission: 'view' | 'edit' | 'delete';
  grantedBy: string;
  grantedAt: string;
}

export interface KPIValue {
  id: string;
  kpiId: string;
  value: number;
  previousValue?: number;
  change?: number;
  changePercentage?: number;
  timestamp: string;
  period: string;
  metadata?: Record<string, any>;
  thresholdStatus?: {
    current: string;
    previous?: string;
    changed: boolean;
  };
}

export interface AnalyticsExport {
  id: string;
  name: string;
  type: 'dashboard' | 'report' | 'kpi' | 'raw_data';
  sourceId: string;
  format: 'pdf' | 'excel' | 'csv' | 'json' | 'pptx';
  filters?: Record<string, any>;
  parameters?: Record<string, any>;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  progress?: number;
  fileUrl?: string;
  fileSize?: number;
  expiresAt: string;
  createdBy: string;
  createdAt: string;
  completedAt?: string;
  errorMessage?: string;
}

export interface DataIntegration {
  id: string;
  name: string;
  type: 'import' | 'export' | 'sync';
  provider: 'quickbooks' | 'xero' | 'appfolio' | 'buildium' | 'yardi' | 'csv' | 'excel' | 'api' | 'webhook';
  configuration: IntegrationConfiguration;
  schedule?: IntegrationSchedule;
  mapping: FieldMapping[];
  status: 'active' | 'inactive' | 'error' | 'configuring';
  lastSync?: string;
  nextSync?: string;
  syncCount: number;
  errorCount: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface IntegrationConfiguration {
  endpoint?: string;
  credentials?: Record<string, string>;
  headers?: Record<string, string>;
  authentication?: {
    type: 'basic' | 'oauth' | 'token' | 'key';
    credentials: Record<string, string>;
  };
  fileSettings?: {
    path: string;
    delimiter?: string;
    encoding?: string;
    hasHeader?: boolean;
  };
  filters?: Record<string, any>;
  options?: Record<string, any>;
}

export interface IntegrationSchedule {
  enabled: boolean;
  frequency: 'hourly' | 'daily' | 'weekly' | 'monthly';
  time?: string;
  timezone: string;
  weekday?: number;
  dayOfMonth?: number;
}

export interface FieldMapping {
  sourceField: string;
  targetField: string;
  transformation?: {
    type: 'format' | 'calculate' | 'lookup' | 'conditional';
    configuration: Record<string, any>;
  };
  required: boolean;
  defaultValue?: any;
}

export interface SyncResult {
  id: string;
  integrationId: string;
  startedAt: string;
  completedAt?: string;
  status: 'running' | 'completed' | 'failed' | 'cancelled';
  recordsProcessed: number;
  recordsSuccessful: number;
  recordsFailed: number;
  errorDetails?: SyncError[];
  summary: Record<string, any>;
  logs?: SyncLogEntry[];
}

export interface SyncError {
  record: Record<string, any>;
  error: string;
  field?: string;
  line?: number;
}

export interface SyncLogEntry {
  timestamp: string;
  level: 'info' | 'warning' | 'error';
  message: string;
  details?: any;
}

// Chart data interfaces
export interface ChartData {
  labels: string[];
  datasets: ChartDataset[];
}

export interface ChartDataset {
  label: string;
  data: (number | null)[];
  backgroundColor?: string | string[];
  borderColor?: string | string[];
  borderWidth?: number;
  fill?: boolean;
  tension?: number;
  pointStyle?: string;
  pointRadius?: number;
  pointHoverRadius?: number;
}

export interface ChartOptions {
  responsive: boolean;
  maintainAspectRatio: boolean;
  plugins: {
    legend: {
      display: boolean;
      position?: 'top' | 'left' | 'bottom' | 'right';
    };
    title: {
      display: boolean;
      text?: string;
    };
    tooltip: {
      enabled: boolean;
      mode?: string;
      intersect?: boolean;
    };
  };
  scales?: {
    x: {
      display: boolean;
      title?: {
        display: boolean;
        text: string;
      };
    };
    y: {
      display: boolean;
      title?: {
        display: boolean;
        text: string;
      };
      beginAtZero?: boolean;
    };
  };
  animation?: {
    duration: number;
    easing?: string;
  };
}

// Analytics insight types
export interface AnalyticsInsight {
  id: string;
  type: 'trend' | 'anomaly' | 'prediction' | 'recommendation' | 'alert';
  title: string;
  description: string;
  importance: 'low' | 'medium' | 'high' | 'critical';
  category: string;
  data: any;
  confidence?: number;
  actionable: boolean;
  actions?: InsightAction[];
  createdAt: string;
  expiresAt?: string;
  viewedAt?: string;
  dismissedAt?: string;
}

export interface InsightAction {
  id: string;
  label: string;
  type: 'navigate' | 'create' | 'update' | 'delete' | 'export';
  url?: string;
  confirmation?: boolean;
}

// Performance monitoring
export interface PerformanceMetric {
  name: string;
  value: number;
  unit: string;
  timestamp: string;
  category: 'api' | 'database' | 'render' | 'network';
  threshold?: {
    warning: number;
    critical: number;
  };
}