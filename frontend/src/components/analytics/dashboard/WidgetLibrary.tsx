// 🟢 WORKING: Widget library component for dashboard builder

import React, { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Grid,
  Card,
  CardContent,
  CardActions,
  Typography,
  Box,
  Tabs,
  Tab,
  TextField,
  InputAdornment,
  Chip,
  IconButton,
  Avatar,
} from '@mui/material';
import {
  Close as CloseIcon,
  Search as SearchIcon,
  BarChart as BarChartIcon,
  PieChart as PieChartIcon,
  ShowChart as LineChartIcon,
  TableChart as TableChartIcon,
  Map as MapIcon,
  SpeedOutlined as GaugeIcon,
  LinearScale as ProgressIcon,
  List as ListIcon,
  CalendarMonth as CalendarIcon,
  TrendingUp as TrendingUpIcon,
  Assessment as MetricIcon,
} from '@mui/icons-material';

import type { DashboardWidget } from '@/types/analytics';

interface WidgetLibraryProps {
  open: boolean;
  onClose: () => void;
  onAddWidget: (widget: Partial<DashboardWidget>) => void;
}

interface WidgetTemplate {
  id: string;
  type: 'chart' | 'metric' | 'table' | 'map' | 'gauge' | 'progress' | 'list' | 'calendar';
  category: 'property' | 'financial' | 'maintenance' | 'tenant' | 'general';
  title: string;
  description: string;
  icon: React.ReactNode;
  configuration: any;
  dataSource: any;
  preview?: string;
}

const widgetTemplates: WidgetTemplate[] = [
  // Chart Widgets
  {
    id: 'revenue-line-chart',
    type: 'chart',
    category: 'financial',
    title: 'Revenue Trend',
    description: 'Line chart showing revenue over time',
    icon: <LineChartIcon />,
    configuration: {
      chartType: 'line',
      showLegend: true,
      showLabels: true,
      colorScheme: ['#1f77b4', '#ff7f0e'],
    },
    dataSource: {
      type: 'api',
      endpoint: '/analytics/revenue-trend',
    },
  },
  {
    id: 'occupancy-bar-chart',
    type: 'chart',
    category: 'property',
    title: 'Occupancy by Property',
    description: 'Bar chart showing occupancy rates',
    icon: <BarChartIcon />,
    configuration: {
      chartType: 'bar',
      showLegend: false,
      showLabels: true,
      colorScheme: ['#2ca02c'],
    },
    dataSource: {
      type: 'api',
      endpoint: '/analytics/occupancy-rates',
    },
  },
  {
    id: 'expense-pie-chart',
    type: 'chart',
    category: 'financial',
    title: 'Expense Breakdown',
    description: 'Pie chart showing expense categories',
    icon: <PieChartIcon />,
    configuration: {
      chartType: 'pie',
      showLegend: true,
      showLabels: true,
      colorScheme: ['#1f77b4', '#ff7f0e', '#2ca02c', '#d62728'],
    },
    dataSource: {
      type: 'api',
      endpoint: '/analytics/expense-breakdown',
    },
  },

  // Metric Widgets
  {
    id: 'total-revenue',
    type: 'metric',
    category: 'financial',
    title: 'Total Revenue',
    description: 'Current month total revenue',
    icon: <MetricIcon />,
    configuration: {
      displayMode: 'cards',
      showTrend: true,
    },
    dataSource: {
      type: 'api',
      endpoint: '/analytics/total-revenue',
    },
  },
  {
    id: 'occupancy-rate',
    type: 'metric',
    category: 'property',
    title: 'Occupancy Rate',
    description: 'Current overall occupancy rate',
    icon: <TrendingUpIcon />,
    configuration: {
      displayMode: 'cards',
      showTrend: true,
    },
    dataSource: {
      type: 'api',
      endpoint: '/analytics/occupancy-rate',
    },
  },

  // Table Widgets
  {
    id: 'recent-leases',
    type: 'table',
    category: 'tenant',
    title: 'Recent Leases',
    description: 'Table of recently signed leases',
    icon: <TableChartIcon />,
    configuration: {
      displayMode: 'table',
      limit: 10,
      sortBy: 'createdAt',
      sortOrder: 'desc',
    },
    dataSource: {
      type: 'api',
      endpoint: '/analytics/recent-leases',
    },
  },
  {
    id: 'maintenance-requests',
    type: 'table',
    category: 'maintenance',
    title: 'Maintenance Requests',
    description: 'Table of pending maintenance requests',
    icon: <ListIcon />,
    configuration: {
      displayMode: 'table',
      limit: 10,
      sortBy: 'priority',
    },
    dataSource: {
      type: 'api',
      endpoint: '/analytics/maintenance-requests',
    },
  },

  // Gauge Widgets
  {
    id: 'tenant-satisfaction',
    type: 'gauge',
    category: 'tenant',
    title: 'Tenant Satisfaction',
    description: 'Gauge showing tenant satisfaction score',
    icon: <GaugeIcon />,
    configuration: {
      minValue: 0,
      maxValue: 100,
      thresholds: [
        { value: 70, color: 'red' },
        { value: 85, color: 'yellow' },
        { value: 100, color: 'green' },
      ],
    },
    dataSource: {
      type: 'api',
      endpoint: '/analytics/tenant-satisfaction',
    },
  },

  // Progress Widgets
  {
    id: 'collection-rate',
    type: 'progress',
    category: 'financial',
    title: 'Rent Collection Rate',
    description: 'Progress bar showing rent collection percentage',
    icon: <ProgressIcon />,
    configuration: {
      showPercentage: true,
      colorScheme: ['#4caf50'],
    },
    dataSource: {
      type: 'api',
      endpoint: '/analytics/collection-rate',
    },
  },

  // Map Widgets
  {
    id: 'property-map',
    type: 'map',
    category: 'property',
    title: 'Property Locations',
    description: 'Map showing all property locations',
    icon: <MapIcon />,
    configuration: {
      mapType: 'satellite',
      showMarkers: true,
      clustering: true,
    },
    dataSource: {
      type: 'api',
      endpoint: '/analytics/property-locations',
    },
  },

  // Calendar Widgets
  {
    id: 'lease-calendar',
    type: 'calendar',
    category: 'tenant',
    title: 'Lease Expiration Calendar',
    description: 'Calendar showing upcoming lease expirations',
    icon: <CalendarIcon />,
    configuration: {
      viewMode: 'month',
      showEvents: true,
    },
    dataSource: {
      type: 'api',
      endpoint: '/analytics/lease-calendar',
    },
  },
];

const categories = [
  { id: 'all', label: 'All Widgets', color: 'default' },
  { id: 'property', label: 'Property', color: 'primary' },
  { id: 'financial', label: 'Financial', color: 'success' },
  { id: 'maintenance', label: 'Maintenance', color: 'warning' },
  { id: 'tenant', label: 'Tenant', color: 'info' },
  { id: 'general', label: 'General', color: 'secondary' },
] as const;

export const WidgetLibrary: React.FC<WidgetLibraryProps> = ({
  open,
  onClose,
  onAddWidget,
}) => {
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Filter widgets based on category and search
  const filteredWidgets = widgetTemplates.filter(widget => {
    const matchesCategory = selectedCategory === 'all' || widget.category === selectedCategory;
    const matchesSearch = 
      widget.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      widget.description.toLowerCase().includes(searchQuery.toLowerCase());
    
    return matchesCategory && matchesSearch;
  });

  const handleAddWidget = (template: WidgetTemplate) => {
    const widget: Partial<DashboardWidget> = {
      type: template.type,
      title: template.title,
      description: template.description,
      configuration: template.configuration,
      dataSource: template.dataSource,
      isVisible: true,
      position: {
        x: 0,
        y: 0,
        width: getDefaultWidth(template.type),
        height: getDefaultHeight(template.type),
      },
    };

    onAddWidget(widget);
  };

  const getDefaultWidth = (type: string): number => {
    switch (type) {
      case 'metric':
        return 3;
      case 'gauge':
      case 'progress':
        return 4;
      case 'chart':
        return 6;
      case 'table':
      case 'calendar':
        return 8;
      case 'map':
        return 12;
      default:
        return 4;
    }
  };

  const getDefaultHeight = (type: string): number => {
    switch (type) {
      case 'metric':
        return 2;
      case 'gauge':
      case 'progress':
        return 3;
      case 'chart':
        return 4;
      case 'table':
        return 5;
      case 'calendar':
      case 'map':
        return 6;
      default:
        return 3;
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'property':
        return <MapIcon />;
      case 'financial':
        return <TrendingUpIcon />;
      case 'maintenance':
        return <ListIcon />;
      case 'tenant':
        return <MetricIcon />;
      default:
        return <BarChartIcon />;
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="lg"
      fullWidth
      PaperProps={{
        sx: { height: '80vh', maxHeight: 700 },
      }}
    >
      <DialogTitle>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Typography variant="h6" sx={{ flex: 1 }}>
            Widget Library
          </Typography>
          <IconButton onClick={onClose} size="small">
            <CloseIcon />
          </IconButton>
        </Box>
      </DialogTitle>

      <DialogContent sx={{ p: 0 }}>
        {/* Search and Filters */}
        <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider' }}>
          <TextField
            fullWidth
            placeholder="Search widgets..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon />
                </InputAdornment>
              ),
            }}
            sx={{ mb: 2 }}
          />

          {/* Category Tabs */}
          <Tabs
            value={selectedCategory}
            onChange={(e, value) => setSelectedCategory(value)}
            variant="scrollable"
            scrollButtons="auto"
          >
            {categories.map((category) => (
              <Tab
                key={category.id}
                value={category.id}
                label={
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    {getCategoryIcon(category.id)}
                    {category.label}
                  </Box>
                }
              />
            ))}
          </Tabs>
        </Box>

        {/* Widget Grid */}
        <Box sx={{ p: 2, height: 'calc(100% - 140px)', overflow: 'auto' }}>
          <Grid container spacing={2}>
            {filteredWidgets.map((widget) => (
              <Grid item xs={12} sm={6} md={4} key={widget.id}>
                <Card
                  sx={{
                    height: '100%',
                    cursor: 'pointer',
                    transition: 'transform 0.2s, box-shadow 0.2s',
                    '&:hover': {
                      transform: 'translateY(-2px)',
                      boxShadow: 4,
                    },
                  }}
                  onClick={() => handleAddWidget(widget)}
                >
                  <CardContent sx={{ pb: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                      <Avatar
                        sx={{
                          bgcolor: 'primary.main',
                          width: 40,
                          height: 40,
                          mr: 2,
                        }}
                      >
                        {widget.icon}
                      </Avatar>
                      
                      <Box sx={{ flex: 1 }}>
                        <Typography variant="h6" sx={{ fontSize: '1rem' }}>
                          {widget.title}
                        </Typography>
                        
                        <Chip
                          label={categories.find(c => c.id === widget.category)?.label}
                          size="small"
                          color={categories.find(c => c.id === widget.category)?.color as any}
                          sx={{ mt: 0.5 }}
                        />
                      </Box>
                    </Box>

                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{
                        minHeight: 40,
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {widget.description}
                    </Typography>
                  </CardContent>

                  <CardActions>
                    <Button
                      size="small"
                      variant="contained"
                      fullWidth
                      onClick={(e) => {
                        e.stopPropagation();
                        handleAddWidget(widget);
                      }}
                    >
                      Add Widget
                    </Button>
                  </CardActions>
                </Card>
              </Grid>
            ))}
          </Grid>

          {filteredWidgets.length === 0 && (
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                height: '50%',
                color: 'text.secondary',
              }}
            >
              <SearchIcon sx={{ fontSize: 64, mb: 2, opacity: 0.5 }} />
              <Typography variant="h6" gutterBottom>
                No widgets found
              </Typography>
              <Typography variant="body2">
                Try adjusting your search terms or category filter
              </Typography>
            </Box>
          )}
        </Box>
      </DialogContent>

      <DialogActions sx={{ p: 2 }}>
        <Button onClick={onClose} variant="outlined">
          Cancel
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default WidgetLibrary;