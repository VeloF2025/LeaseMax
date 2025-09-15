// 🟢 WORKING: ChartWidget component with TypeScript integration
import React, { memo, useState, useMemo } from 'react';
import {
  Card,
  CardContent,
  CardHeader,
  Box,
  Typography,
  IconButton,
  Menu,
  MenuItem,
  CircularProgress,
  Alert,
  alpha,
  useTheme,
  Divider,
  Chip,
  Tooltip
} from '@mui/material';
import {
  MoreVert,
  Fullscreen,
  GetApp,
  Refresh,
  Settings,
  ZoomIn,
  InfoOutlined
} from '@mui/icons-material';
import { LineChart, BarChart, DonutChart, AreaChart, HeatMap } from '../charts';
import type {
  LineChartProps,
  BarChartProps,
  DonutChartProps,
  AreaChartProps,
  HeatMapProps
} from '../charts';

export interface ChartWidgetProps {
  id: string;
  title: string;
  subtitle?: string;
  chartType: 'line' | 'bar' | 'donut' | 'area' | 'heatmap';
  data: any[];
  chartProps?: Partial<LineChartProps & BarChartProps & DonutChartProps & AreaChartProps & HeatMapProps>;
  height?: number;
  loading?: boolean;
  error?: string | null;
  lastUpdated?: Date;
  refreshInterval?: number;
  showMenu?: boolean;
  showFullscreen?: boolean;
  showExport?: boolean;
  showRefresh?: boolean;
  showSettings?: boolean;
  onFullscreen?: () => void;
  onExport?: (format: 'png' | 'pdf' | 'csv') => void;
  onRefresh?: () => void;
  onSettings?: () => void;
  onMenuClick?: (action: string) => void;
  insight?: {
    type: 'info' | 'warning' | 'success' | 'error';
    message: string;
  };
  annotations?: Array<{
    x?: number | string;
    y?: number;
    text: string;
    color?: string;
  }>;
  showLegend?: boolean;
  legendPosition?: 'top' | 'bottom' | 'left' | 'right';
  animate?: boolean;
  responsive?: boolean;
}

const ChartWidget: React.FC<ChartWidgetProps> = memo(({
  id,
  title,
  subtitle,
  chartType,
  data,
  chartProps = {},
  height = 300,
  loading = false,
  error = null,
  lastUpdated,
  refreshInterval,
  showMenu = true,
  showFullscreen = true,
  showExport = true,
  showRefresh = true,
  showSettings = false,
  onFullscreen,
  onExport,
  onRefresh,
  onSettings,
  onMenuClick,
  insight,
  annotations = [],
  showLegend = true,
  legendPosition = 'bottom',
  animate = true,
  responsive = true
}) => {
  const theme = useTheme();
  const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const handleMenuOpen = (event: React.MouseEvent<HTMLButtonElement>) => {
    setMenuAnchor(event.currentTarget);
  };

  const handleMenuClose = () => {
    setMenuAnchor(null);
  };

  const handleMenuAction = (action: string) => {
    handleMenuClose();
    switch (action) {
      case 'fullscreen':
        setIsFullscreen(true);
        onFullscreen?.();
        break;
      case 'refresh':
        onRefresh?.();
        break;
      case 'settings':
        onSettings?.();
        break;
      case 'export-png':
        onExport?.('png');
        break;
      case 'export-pdf':
        onExport?.('pdf');
        break;
      case 'export-csv':
        onExport?.('csv');
        break;
      default:
        onMenuClick?.(action);
    }
  };

  const renderChart = useMemo(() => {
    const commonProps = {
      data,
      height,
      loading,
      error,
      showLegend,
      animate,
      ...chartProps
    };

    switch (chartType) {
      case 'line':
        return <LineChart {...(commonProps as LineChartProps)} />;
      case 'bar':
        return <BarChart {...(commonProps as BarChartProps)} />;
      case 'donut':
        return <DonutChart {...(commonProps as DonutChartProps)} />;
      case 'area':
        return <AreaChart {...(commonProps as AreaChartProps)} />;
      case 'heatmap':
        return <HeatMap {...(commonProps as HeatMapProps)} />;
      default:
        return (
          <Box
            sx={{
              height,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'text.secondary'
            }}
          >
            Unsupported chart type: {chartType}
          </Box>
        );
    }
  }, [chartType, data, height, loading, error, showLegend, animate, chartProps]);

  const formatLastUpdated = (date: Date) => {
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  };

  return (
    <Card
      sx={{
        height: 'fit-content',
        minHeight: height + 100,
        position: 'relative',
        transition: theme.transitions.create(['transform', 'box-shadow']),
        '&:hover': {
          transform: 'translateY(-1px)',
          boxShadow: theme.shadows[4]
        }
      }}
    >
      <CardHeader
        title={
          <Typography variant="h6" component="div" sx={{ fontWeight: 600 }}>
            {title}
          </Typography>
        }
        subheader={
          <Box display="flex" alignItems="center" gap={1} flexWrap="wrap">
            {subtitle && (
              <Typography variant="body2" color="text.secondary">
                {subtitle}
              </Typography>
            )}
            {lastUpdated && (
              <Chip
                label={formatLastUpdated(lastUpdated)}
                size="small"
                variant="outlined"
                sx={{ fontSize: '0.7rem', height: 20 }}
              />
            )}
            {refreshInterval && (
              <Chip
                label={`Auto-refresh: ${refreshInterval}s`}
                size="small"
                color="primary"
                variant="outlined"
                sx={{ fontSize: '0.7rem', height: 20 }}
              />
            )}
          </Box>
        }
        action={
          showMenu && (
            <IconButton onClick={handleMenuOpen} size="small">
              <MoreVert />
            </IconButton>
          )
        }
        sx={{ pb: 1 }}
      />

      {insight && (
        <Box px={2} pb={1}>
          <Alert 
            severity={insight.type} 
            variant="outlined"
            sx={{ fontSize: '0.875rem' }}
            icon={<InfoOutlined fontSize="small" />}
          >
            {insight.message}
          </Alert>
        </Box>
      )}

      <Divider />

      <CardContent sx={{ pt: 2, pb: 2 }}>
        {loading && (
          <Box
            sx={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              zIndex: 2
            }}
          >
            <CircularProgress />
          </Box>
        )}

        <Box 
          sx={{ 
            opacity: loading ? 0.3 : 1,
            transition: theme.transitions.create('opacity'),
            position: 'relative'
          }}
        >
          {renderChart}

          {/* Annotations overlay */}
          {annotations.length > 0 && (
            <Box sx={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}>
              {annotations.map((annotation, index) => (
                <Tooltip key={index} title={annotation.text} placement="top">
                  <Box
                    sx={{
                      position: 'absolute',
                      top: annotation.y ? `${annotation.y}%` : '10%',
                      left: annotation.x ? `${annotation.x}%` : '10%',
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      bgcolor: annotation.color || theme.palette.warning.main,
                      border: `2px solid ${theme.palette.background.paper}`,
                      cursor: 'help',
                      boxShadow: theme.shadows[2]
                    }}
                  />
                </Tooltip>
              ))}
            </Box>
          )}
        </Box>
      </CardContent>

      {/* Menu */}
      <Menu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor)}
        onClose={handleMenuClose}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
      >
        {showFullscreen && (
          <MenuItem onClick={() => handleMenuAction('fullscreen')}>
            <Fullscreen fontSize="small" sx={{ mr: 1 }} />
            Full Screen
          </MenuItem>
        )}
        
        {showRefresh && (
          <MenuItem onClick={() => handleMenuAction('refresh')}>
            <Refresh fontSize="small" sx={{ mr: 1 }} />
            Refresh Data
          </MenuItem>
        )}

        {showExport && [
          <Divider key="divider" />,
          <MenuItem key="export-png" onClick={() => handleMenuAction('export-png')}>
            <GetApp fontSize="small" sx={{ mr: 1 }} />
            Export as PNG
          </MenuItem>,
          <MenuItem key="export-pdf" onClick={() => handleMenuAction('export-pdf')}>
            <GetApp fontSize="small" sx={{ mr: 1 }} />
            Export as PDF
          </MenuItem>,
          <MenuItem key="export-csv" onClick={() => handleMenuAction('export-csv')}>
            <GetApp fontSize="small" sx={{ mr: 1 }} />
            Export Data (CSV)
          </MenuItem>
        ]}

        {showSettings && [
          <Divider key="settings-divider" />,
          <MenuItem key="settings" onClick={() => handleMenuAction('settings')}>
            <Settings fontSize="small" sx={{ mr: 1 }} />
            Chart Settings
          </MenuItem>
        ]}
      </Menu>

      {/* Data quality indicator */}
      {data && data.length > 0 && (
        <Box
          sx={{
            position: 'absolute',
            bottom: 8,
            right: 8,
            display: 'flex',
            alignItems: 'center',
            gap: 0.5,
            bgcolor: alpha(theme.palette.background.paper, 0.8),
            borderRadius: 1,
            px: 1,
            py: 0.5,
            fontSize: '0.7rem'
          }}
        >
          <Box
            sx={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              bgcolor: error ? theme.palette.error.main : theme.palette.success.main
            }}
          />
          <Typography variant="caption" color="text.secondary">
            {data.length} points
          </Typography>
        </Box>
      )}
    </Card>
  );
});

ChartWidget.displayName = 'ChartWidget';

export default ChartWidget;