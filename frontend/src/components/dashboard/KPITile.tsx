// 🟢 WORKING: KPITile component with TypeScript integration
import React, { memo, useMemo } from 'react';
import {
  Card,
  CardContent,
  Box,
  Typography,
  LinearProgress,
  Chip,
  IconButton,
  Menu,
  MenuItem,
  Tooltip,
  alpha,
  useTheme,
  Skeleton,
  CircularProgress
} from '@mui/material';
import {
  TrendingUp,
  TrendingDown,
  TrendingFlat,
  MoreVert,
  Info,
  Warning,
  Error,
  CheckCircle,
  Timeline,
  Speed
} from '@mui/icons-material';

export interface KPIData {
  id: string;
  name: string;
  value: number;
  target?: number;
  previousValue?: number;
  change?: number;
  changePercentage?: number;
  unit?: string;
  format?: 'number' | 'currency' | 'percentage' | 'ratio';
  trend?: 'up' | 'down' | 'flat';
  status?: 'good' | 'warning' | 'critical' | 'neutral';
  threshold?: {
    good: number;
    warning: number;
    critical: number;
  };
  category?: string;
  description?: string;
  lastUpdated?: Date;
  metadata?: Record<string, any>;
}

export interface KPITileProps {
  kpi: KPIData;
  size?: 'small' | 'medium' | 'large';
  variant?: 'default' | 'compact' | 'detailed';
  showTrend?: boolean;
  showProgress?: boolean;
  showTarget?: boolean;
  showChange?: boolean;
  showStatus?: boolean;
  showMenu?: boolean;
  loading?: boolean;
  error?: string | null;
  onClick?: (kpi: KPIData) => void;
  onMenuClick?: (action: string, kpi: KPIData) => void;
  animate?: boolean;
  refreshInterval?: number;
}

const KPITile: React.FC<KPITileProps> = memo(({
  kpi,
  size = 'medium',
  variant = 'default',
  showTrend = true,
  showProgress = true,
  showTarget = true,
  showChange = true,
  showStatus = true,
  showMenu = false,
  loading = false,
  error = null,
  onClick,
  onMenuClick,
  animate = true,
  refreshInterval
}) => {
  const theme = useTheme();
  const [menuAnchor, setMenuAnchor] = React.useState<null | HTMLElement>(null);

  const tileHeight = {
    small: 120,
    medium: 160,
    large: 200
  };

  const valueSize = {
    small: 'h6',
    medium: 'h5',
    large: 'h4'
  } as const;

  const formatValue = useMemo(() => {
    return (value: number) => {
      const { format: kpiFormat, unit } = kpi;
      
      switch (kpiFormat) {
        case 'currency':
          return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD',
            minimumFractionDigits: 0,
            maximumFractionDigits: 0
          }).format(value);
        case 'percentage':
          return `${value.toFixed(1)}%`;
        case 'ratio':
          return `${value.toFixed(2)}:1`;
        default:
          let formatted;
          if (value >= 1000000) {
            formatted = `${(value / 1000000).toFixed(1)}M`;
          } else if (value >= 1000) {
            formatted = `${(value / 1000).toFixed(1)}K`;
          } else {
            formatted = value.toLocaleString();
          }
          return unit ? `${formatted} ${unit}` : formatted;
      }
    };
  }, [kpi]);

  const trendInfo = useMemo(() => {
    if (!kpi.trend && !kpi.change && !kpi.changePercentage) return null;
    
    const trend = kpi.trend || (kpi.change && kpi.change > 0 ? 'up' : kpi.change && kpi.change < 0 ? 'down' : 'flat');
    const change = kpi.changePercentage || kpi.change || 0;
    
    const trendConfig = {
      up: {
        icon: <TrendingUp fontSize="small" />,
        color: theme.palette.success.main,
        label: 'Increasing'
      },
      down: {
        icon: <TrendingDown fontSize="small" />,
        color: theme.palette.error.main,
        label: 'Decreasing'
      },
      flat: {
        icon: <TrendingFlat fontSize="small" />,
        color: theme.palette.text.secondary,
        label: 'Stable'
      }
    };

    return {
      ...trendConfig[trend],
      change: Math.abs(change),
      changeText: kpi.changePercentage 
        ? `${change > 0 ? '+' : ''}${change.toFixed(1)}%`
        : `${change > 0 ? '+' : ''}${formatValue(change)}`
    };
  }, [kpi, theme, formatValue]);

  const statusInfo = useMemo(() => {
    let status = kpi.status;
    
    // Auto-determine status based on thresholds if not provided
    if (!status && kpi.threshold) {
      const { good, warning, critical } = kpi.threshold;
      if (kpi.value >= good) {
        status = 'good';
      } else if (kpi.value >= warning) {
        status = 'warning';
      } else if (kpi.value >= critical) {
        status = 'critical';
      } else {
        status = 'critical';
      }
    }

    const statusConfig = {
      good: {
        icon: <CheckCircle fontSize="small" />,
        color: theme.palette.success.main,
        bgcolor: alpha(theme.palette.success.main, 0.1),
        label: 'Good'
      },
      warning: {
        icon: <Warning fontSize="small" />,
        color: theme.palette.warning.main,
        bgcolor: alpha(theme.palette.warning.main, 0.1),
        label: 'Warning'
      },
      critical: {
        icon: <Error fontSize="small" />,
        color: theme.palette.error.main,
        bgcolor: alpha(theme.palette.error.main, 0.1),
        label: 'Critical'
      },
      neutral: {
        icon: <Info fontSize="small" />,
        color: theme.palette.info.main,
        bgcolor: alpha(theme.palette.info.main, 0.1),
        label: 'Neutral'
      }
    };

    return status ? statusConfig[status] : null;
  }, [kpi, theme]);

  const progressPercentage = useMemo(() => {
    if (!kpi.target || kpi.target === 0) return 0;
    return Math.min((kpi.value / kpi.target) * 100, 100);
  }, [kpi.value, kpi.target]);

  const handleMenuOpen = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    setMenuAnchor(event.currentTarget);
  };

  const handleMenuClose = () => {
    setMenuAnchor(null);
  };

  const handleMenuAction = (action: string) => {
    handleMenuClose();
    onMenuClick?.(action, kpi);
  };

  const handleTileClick = () => {
    if (onClick && !loading) {
      onClick(kpi);
    }
  };

  if (error) {
    return (
      <Card
        sx={{
          height: tileHeight[size],
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: theme.palette.error.main,
          bgcolor: alpha(theme.palette.error.main, 0.1),
          border: `1px solid ${alpha(theme.palette.error.main, 0.3)}`
        }}
      >
        <Box textAlign="center">
          <Error sx={{ fontSize: 32, mb: 1 }} />
          <Typography variant="body2">
            Error loading KPI
          </Typography>
        </Box>
      </Card>
    );
  }

  return (
    <Card
      sx={{
        height: tileHeight[size],
        cursor: onClick && !loading ? 'pointer' : 'default',
        transition: animate ? theme.transitions.create(['transform', 'box-shadow']) : 'none',
        '&:hover': onClick && !loading ? {
          transform: 'translateY(-2px)',
          boxShadow: theme.shadows[4]
        } : {},
        position: 'relative',
        overflow: 'hidden'
      }}
      onClick={handleTileClick}
    >
      <CardContent sx={{ p: 2, height: '100%', display: 'flex', flexDirection: 'column' }}>
        {/* Header */}
        <Box display="flex" alignItems="flex-start" justifyContent="space-between" mb={1}>
          <Box flex={1}>
            <Typography
              variant={size === 'small' ? 'body2' : 'subtitle1'}
              color="text.secondary"
              sx={{
                fontWeight: 500,
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden'
              }}
            >
              {kpi.name}
            </Typography>
            
            {kpi.category && (
              <Chip
                label={kpi.category}
                size="small"
                variant="outlined"
                sx={{ 
                  mt: 0.5, 
                  height: 16, 
                  fontSize: '0.6rem' 
                }}
              />
            )}
          </Box>

          {showMenu && (
            <IconButton size="small" onClick={handleMenuOpen}>
              <MoreVert fontSize="small" />
            </IconButton>
          )}
        </Box>

        {/* Main Value */}
        <Box flex={1} display="flex" flexDirection="column" justifyContent="center">
          {loading ? (
            <Skeleton variant="text" height={size === 'large' ? 48 : size === 'medium' ? 40 : 32} width="80%" />
          ) : (
            <Typography
              variant={valueSize[size]}
              component="div"
              sx={{
                fontWeight: 700,
                color: statusInfo?.color || theme.palette.text.primary,
                lineHeight: 1.1,
                mb: 0.5
              }}
            >
              {formatValue(kpi.value)}
            </Typography>
          )}

          {/* Target Progress */}
          {showTarget && showProgress && kpi.target && !loading && (
            <Box mb={1}>
              <Box display="flex" justifyContent="space-between" alignItems="center" mb={0.5}>
                <Typography variant="caption" color="text.secondary">
                  Target: {formatValue(kpi.target)}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {progressPercentage.toFixed(0)}%
                </Typography>
              </Box>
              <LinearProgress
                variant="determinate"
                value={progressPercentage}
                sx={{
                  height: 4,
                  borderRadius: 2,
                  bgcolor: alpha(theme.palette.action.hover, 0.1),
                  '& .MuiLinearProgress-bar': {
                    bgcolor: statusInfo?.color || theme.palette.primary.main,
                    borderRadius: 2,
                    transition: animate ? theme.transitions.create('width') : 'none'
                  }
                }}
              />
            </Box>
          )}

          {/* Change/Trend */}
          {showChange && showTrend && trendInfo && !loading && (
            <Box display="flex" alignItems="center" gap={0.5} mb={1}>
              <Box color={trendInfo.color} display="flex" alignItems="center">
                {trendInfo.icon}
              </Box>
              <Typography
                variant="body2"
                color={trendInfo.color}
                sx={{ fontWeight: 600 }}
              >
                {trendInfo.changeText}
              </Typography>
              {kpi.previousValue && (
                <Typography variant="caption" color="text.secondary">
                  vs {formatValue(kpi.previousValue)}
                </Typography>
              )}
            </Box>
          )}
        </Box>

        {/* Footer */}
        <Box display="flex" alignItems="center" justifyContent="space-between">
          {/* Status */}
          {showStatus && statusInfo && !loading && (
            <Chip
              icon={statusInfo.icon}
              label={statusInfo.label}
              size="small"
              sx={{
                height: 20,
                fontSize: '0.65rem',
                bgcolor: statusInfo.bgcolor,
                color: statusInfo.color,
                '& .MuiChip-icon': {
                  fontSize: '0.7rem'
                }
              }}
            />
          )}

          {/* Last Updated */}
          {kpi.lastUpdated && (
            <Typography variant="caption" color="text.secondary">
              {kpi.lastUpdated.toLocaleTimeString()}
            </Typography>
          )}

          {/* Refresh Indicator */}
          {refreshInterval && (
            <Tooltip title={`Auto-refresh: ${refreshInterval}s`}>
              <Box display="flex" alignItems="center" gap={0.5}>
                <CircularProgress size={12} thickness={6} />
                <Typography variant="caption" color="text.secondary">
                  {refreshInterval}s
                </Typography>
              </Box>
            </Tooltip>
          )}
        </Box>

        {/* Description Tooltip */}
        {kpi.description && (
          <Tooltip title={kpi.description} placement="top">
            <Info
              sx={{
                position: 'absolute',
                top: 8,
                right: showMenu ? 40 : 8,
                fontSize: 16,
                color: alpha(theme.palette.text.secondary, 0.5),
                '&:hover': {
                  color: theme.palette.text.secondary
                }
              }}
            />
          </Tooltip>
        )}
      </CardContent>

      {/* Background Pattern (for visual interest) */}
      {variant === 'detailed' && (
        <Box
          sx={{
            position: 'absolute',
            top: 0,
            right: 0,
            width: 60,
            height: 60,
            opacity: 0.05,
            background: `radial-gradient(circle, ${statusInfo?.color || theme.palette.primary.main} 0%, transparent 70%)`
          }}
        />
      )}

      {/* Menu */}
      <Menu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor)}
        onClose={handleMenuClose}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
      >
        <MenuItem onClick={() => handleMenuAction('view')}>
          <Timeline sx={{ mr: 1, fontSize: 16 }} />
          View Trend
        </MenuItem>
        <MenuItem onClick={() => handleMenuAction('details')}>
          <Info sx={{ mr: 1, fontSize: 16 }} />
          View Details
        </MenuItem>
        <MenuItem onClick={() => handleMenuAction('configure')}>
          <Speed sx={{ mr: 1, fontSize: 16 }} />
          Configure
        </MenuItem>
      </Menu>
    </Card>
  );
});

KPITile.displayName = 'KPITile';

export default KPITile;