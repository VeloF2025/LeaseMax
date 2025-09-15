// 🟢 WORKING: Widget renderer component for displaying different widget types

import React, { useEffect, useState } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
  Skeleton,
  Alert,
  CircularProgress,
  LinearProgress,
  Chip,
} from '@mui/material';
import {
  TrendingUp as TrendingUpIcon,
  TrendingDown as TrendingDownIcon,
  TrendingFlat as TrendingFlatIcon,
} from '@mui/icons-material';
import { Line, Bar, Pie, Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { useQuery } from '@tanstack/react-query';

import { widgetApi, analyticsUtils } from '@/services/api/analyticsApi';
import type { DashboardWidget, ChartData } from '@/types/analytics';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

interface WidgetRendererProps {
  widget: DashboardWidget;
  filters?: Record<string, any>;
  isEditMode?: boolean;
}

interface MetricData {
  value: number;
  previousValue?: number;
  change?: number;
  changePercentage?: number;
  unit?: string;
  format?: 'currency' | 'percentage' | 'number';
}

interface TableData {
  columns: Array<{
    id: string;
    label: string;
    align?: 'left' | 'center' | 'right';
    format?: string;
  }>;
  rows: Array<Record<string, any>>;
}

interface GaugeData {
  value: number;
  min: number;
  max: number;
  unit?: string;
}

const MetricWidget: React.FC<{ data: MetricData; title: string }> = ({ data, title }) => {
  const getTrendIcon = () => {
    if (!data.change) return null;
    
    if (data.change > 0) {
      return <TrendingUpIcon color="success" fontSize="small" />;
    } else if (data.change < 0) {
      return <TrendingDownIcon color="error" fontSize="small" />;
    } else {
      return <TrendingFlatIcon color="action" fontSize="small" />;
    }
  };

  const getTrendColor = () => {
    if (!data.change) return 'text.secondary';
    return data.change > 0 ? 'success.main' : 'error.main';
  };

  return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Typography variant="h6" component="h3" gutterBottom noWrap>
          {title}
        </Typography>
        
        <Typography variant="h4" component="div" sx={{ mb: 1, fontWeight: 'bold' }}>
          {analyticsUtils.formatNumber(data.value, data.format)}
        </Typography>
        
        {data.change !== undefined && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            {getTrendIcon()}
            <Typography
              variant="body2"
              sx={{ color: getTrendColor() }}
            >
              {data.changePercentage !== undefined
                ? `${data.changePercentage > 0 ? '+' : ''}${data.changePercentage.toFixed(1)}%`
                : `${data.change > 0 ? '+' : ''}${analyticsUtils.formatNumber(data.change, data.format)}`
              }
            </Typography>
            <Typography variant="body2" color="text.secondary">
              from last period
            </Typography>
          </Box>
        )}
      </CardContent>
    </Card>
  );
};

const ChartWidget: React.FC<{ 
  data: ChartData; 
  title: string; 
  chartType: string;
  configuration: any;
}> = ({ data, title, chartType, configuration }) => {
  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: configuration?.showLegend ?? true,
        position: 'top' as const,
      },
      title: {
        display: false,
      },
      tooltip: {
        enabled: true,
      },
    },
    scales: chartType !== 'pie' && chartType !== 'doughnut' ? {
      x: {
        display: true,
      },
      y: {
        display: true,
        beginAtZero: true,
      },
    } : undefined,
  };

  const renderChart = () => {
    switch (chartType) {
      case 'line':
        return <Line data={data} options={chartOptions} />;
      case 'bar':
        return <Bar data={data} options={chartOptions} />;
      case 'pie':
        return <Pie data={data} options={chartOptions} />;
      case 'doughnut':
        return <Doughnut data={data} options={chartOptions} />;
      default:
        return <Bar data={data} options={chartOptions} />;
    }
  };

  return (
    <Card sx={{ height: '100%' }}>
      <CardContent sx={{ pb: 1 }}>
        <Typography variant="h6" component="h3" gutterBottom noWrap>
          {title}
        </Typography>
      </CardContent>
      
      <Box sx={{ height: 'calc(100% - 80px)', p: 1 }}>
        {renderChart()}
      </Box>
    </Card>
  );
};

const TableWidget: React.FC<{ data: TableData; title: string; configuration: any }> = ({ 
  data, 
  title, 
  configuration 
}) => {
  const limit = configuration?.limit || 10;
  const displayRows = data.rows.slice(0, limit);

  return (
    <Card sx={{ height: '100%' }}>
      <CardContent sx={{ pb: 1 }}>
        <Typography variant="h6" component="h3" gutterBottom noWrap>
          {title}
        </Typography>
      </CardContent>
      
      <Box sx={{ height: 'calc(100% - 80px)', overflow: 'auto' }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              {data.columns.map((column) => (
                <TableCell
                  key={column.id}
                  align={column.align || 'left'}
                  sx={{ fontWeight: 'bold' }}
                >
                  {column.label}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {displayRows.map((row, index) => (
              <TableRow key={index}>
                {data.columns.map((column) => (
                  <TableCell key={column.id} align={column.align || 'left'}>
                    {row[column.id]}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
    </Card>
  );
};

const GaugeWidget: React.FC<{ data: GaugeData; title: string; configuration: any }> = ({ 
  data, 
  title, 
  configuration 
}) => {
  const percentage = ((data.value - data.min) / (data.max - data.min)) * 100;
  const thresholds = configuration?.thresholds || [];
  
  const getColor = () => {
    for (const threshold of thresholds.reverse()) {
      if (data.value >= threshold.value) {
        return threshold.color;
      }
    }
    return '#2196f3';
  };

  return (
    <Card sx={{ height: '100%' }}>
      <CardContent sx={{ textAlign: 'center' }}>
        <Typography variant="h6" component="h3" gutterBottom noWrap>
          {title}
        </Typography>
        
        <Box sx={{ position: 'relative', display: 'inline-flex', mt: 2, mb: 2 }}>
          <CircularProgress
            variant="determinate"
            value={percentage}
            size={120}
            thickness={8}
            sx={{ color: getColor() }}
          />
          <Box
            sx={{
              top: 0,
              left: 0,
              bottom: 0,
              right: 0,
              position: 'absolute',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexDirection: 'column',
            }}
          >
            <Typography variant="h5" component="div" color="text.primary" fontWeight="bold">
              {data.value}
            </Typography>
            {data.unit && (
              <Typography variant="caption" color="text.secondary">
                {data.unit}
              </Typography>
            )}
          </Box>
        </Box>
        
        <Typography variant="body2" color="text.secondary">
          Range: {data.min} - {data.max} {data.unit || ''}
        </Typography>
      </CardContent>
    </Card>
  );
};

const ProgressWidget: React.FC<{ data: GaugeData; title: string; configuration: any }> = ({ 
  data, 
  title, 
  configuration 
}) => {
  const percentage = ((data.value - data.min) / (data.max - data.min)) * 100;
  const showPercentage = configuration?.showPercentage ?? true;

  return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Typography variant="h6" component="h3" gutterBottom noWrap>
          {title}
        </Typography>
        
        <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
          <Box sx={{ width: '100%', mr: 1 }}>
            <LinearProgress
              variant="determinate"
              value={percentage}
              sx={{ height: 10, borderRadius: 5 }}
            />
          </Box>
          {showPercentage && (
            <Box sx={{ minWidth: 35 }}>
              <Typography variant="body2" color="text.secondary">
                {Math.round(percentage)}%
              </Typography>
            </Box>
          )}
        </Box>
        
        <Typography variant="body2" color="text.secondary">
          {data.value} of {data.max} {data.unit || ''}
        </Typography>
      </CardContent>
    </Card>
  );
};

const ListWidget: React.FC<{ data: any[]; title: string; configuration: any }> = ({ 
  data, 
  title, 
  configuration 
}) => {
  const limit = configuration?.limit || 10;
  const displayItems = data.slice(0, limit);

  return (
    <Card sx={{ height: '100%' }}>
      <CardContent sx={{ pb: 1 }}>
        <Typography variant="h6" component="h3" gutterBottom noWrap>
          {title}
        </Typography>
      </CardContent>
      
      <Box sx={{ height: 'calc(100% - 80px)', overflow: 'auto', px: 2, pb: 2 }}>
        {displayItems.map((item, index) => (
          <Box
            key={index}
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              py: 1,
              borderBottom: index < displayItems.length - 1 ? 1 : 0,
              borderColor: 'divider',
            }}
          >
            <Typography variant="body2" noWrap sx={{ flex: 1 }}>
              {item.name || item.title || item.label}
            </Typography>
            
            {item.value && (
              <Typography variant="body2" color="text.secondary">
                {item.value}
              </Typography>
            )}
            
            {item.status && (
              <Chip
                label={item.status}
                size="small"
                color={
                  item.status === 'active' ? 'success' :
                  item.status === 'pending' ? 'warning' :
                  item.status === 'inactive' ? 'error' : 'default'
                }
              />
            )}
          </Box>
        ))}
      </Box>
    </Card>
  );
};

const WidgetSkeleton: React.FC = () => (
  <Card sx={{ height: '100%' }}>
    <CardContent>
      <Skeleton variant="text" width="60%" height={32} />
      <Skeleton variant="rectangular" width="100%" height="60%" sx={{ mt: 2 }} />
      <Skeleton variant="text" width="40%" height={20} sx={{ mt: 1 }} />
    </CardContent>
  </Card>
);

export const WidgetRenderer: React.FC<WidgetRendererProps> = ({
  widget,
  filters = {},
  isEditMode = false,
}) => {
  const [error, setError] = useState<string | null>(null);

  // Fetch widget data
  const { data, isLoading, error: queryError, refetch } = useQuery({
    queryKey: ['widgetData', widget.id, filters],
    queryFn: () => widgetApi.getWidgetData(widget.id, filters),
    refetchInterval: widget.refreshInterval ? widget.refreshInterval * 1000 : false,
    enabled: widget.isVisible && !isEditMode,
  });

  useEffect(() => {
    if (queryError) {
      setError('Failed to load widget data');
    } else {
      setError(null);
    }
  }, [queryError]);

  // Show skeleton while loading
  if (isLoading) {
    return <WidgetSkeleton />;
  }

  // Show error state
  if (error) {
    return (
      <Card sx={{ height: '100%' }}>
        <CardContent>
          <Typography variant="h6" component="h3" gutterBottom noWrap>
            {widget.title}
          </Typography>
          <Alert severity="error" sx={{ mt: 2 }}>
            {error}
          </Alert>
        </CardContent>
      </Card>
    );
  }

  // Show placeholder in edit mode
  if (isEditMode) {
    return (
      <Card sx={{ height: '100%', border: '2px dashed', borderColor: 'grey.300' }}>
        <CardContent sx={{ 
          display: 'flex', 
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          textAlign: 'center',
        }}>
          <Typography variant="h6" component="h3" gutterBottom>
            {widget.title}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {widget.description}
          </Typography>
          <Chip 
            label={widget.type.toUpperCase()} 
            size="small" 
            variant="outlined" 
            sx={{ mt: 1 }}
          />
        </CardContent>
      </Card>
    );
  }

  // Render based on widget type
  switch (widget.type) {
    case 'metric':
      return <MetricWidget data={data} title={widget.title} />;
    
    case 'chart':
      return (
        <ChartWidget
          data={data}
          title={widget.title}
          chartType={widget.configuration?.chartType || 'bar'}
          configuration={widget.configuration}
        />
      );
    
    case 'table':
      return (
        <TableWidget
          data={data}
          title={widget.title}
          configuration={widget.configuration}
        />
      );
    
    case 'gauge':
      return (
        <GaugeWidget
          data={data}
          title={widget.title}
          configuration={widget.configuration}
        />
      );
    
    case 'progress':
      return (
        <ProgressWidget
          data={data}
          title={widget.title}
          configuration={widget.configuration}
        />
      );
    
    case 'list':
      return (
        <ListWidget
          data={data}
          title={widget.title}
          configuration={widget.configuration}
        />
      );
    
    case 'map':
      // Map implementation would require additional libraries like MapBox or Google Maps
      return (
        <Card sx={{ height: '100%' }}>
          <CardContent>
            <Typography variant="h6" component="h3" gutterBottom>
              {widget.title}
            </Typography>
            <Alert severity="info">
              Map widget implementation requires additional setup
            </Alert>
          </CardContent>
        </Card>
      );
    
    case 'calendar':
      // Calendar implementation would require additional libraries
      return (
        <Card sx={{ height: '100%' }}>
          <CardContent>
            <Typography variant="h6" component="h3" gutterBottom>
              {widget.title}
            </Typography>
            <Alert severity="info">
              Calendar widget implementation requires additional setup
            </Alert>
          </CardContent>
        </Card>
      );
    
    default:
      return (
        <Card sx={{ height: '100%' }}>
          <CardContent>
            <Typography variant="h6" component="h3" gutterBottom>
              {widget.title}
            </Typography>
            <Alert severity="warning">
              Unknown widget type: {widget.type}
            </Alert>
          </CardContent>
        </Card>
      );
  }
};

export default WidgetRenderer;