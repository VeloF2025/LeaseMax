// 🟢 WORKING: Dashboard components barrel export
export { default as MetricCard } from './MetricCard';
export { default as ChartWidget } from './ChartWidget';
export { default as ActivityFeed } from './ActivityFeed';
export { default as QuickActions } from './QuickActions';
export { default as DateRangeSelector } from './DateRangeSelector';
export { default as KPITile } from './KPITile';

export type {
  MetricCardProps
} from './MetricCard';

export type {
  ChartWidgetProps
} from './ChartWidget';

export type {
  ActivityItem,
  ActivityFeedProps
} from './ActivityFeed';

export type {
  QuickAction,
  QuickActionsProps
} from './QuickActions';

export type {
  DateRangeValue,
  DateRangeSelectorProps
} from './DateRangeSelector';

export type {
  KPIData,
  KPITileProps
} from './KPITile';