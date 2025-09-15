// 🟢 WORKING: MetricCard component with TypeScript integration
import React, { memo } from 'react';
import {
  Card,
  CardContent,
  Box,
  Typography,
  IconButton,
  Chip,
  alpha,
  useTheme,
  Skeleton,
  Tooltip
} from '@mui/material';
import {
  TrendingUp,
  TrendingDown,
  TrendingFlat,
  MoreVert,
  InfoOutlined
} from '@mui/icons-material';

export interface MetricCardProps {
  title: string;
  value: string | number;
  previousValue?: string | number;
  change?: number;
  changeType?: 'percentage' | 'absolute';
  trend?: 'up' | 'down' | 'flat';
  color?: 'primary' | 'secondary' | 'success' | 'error' | 'warning' | 'info';
  icon?: React.ReactNode;
  suffix?: string;
  prefix?: string;
  description?: string;
  loading?: boolean;
  error?: string | null;
  onClick?: () => void;
  onMenuClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  showMenu?: boolean;
  size?: 'small' | 'medium' | 'large';
  variant?: 'default' | 'outlined' | 'gradient';
  animate?: boolean;
  target?: number;
  targetLabel?: string;
  status?: 'good' | 'warning' | 'critical' | 'neutral';
}

const MetricCard: React.FC<MetricCardProps> = memo(({
  title,
  value,
  previousValue,
  change,
  changeType = 'percentage',
  trend,
  color = 'primary',
  icon,
  suffix = '',
  prefix = '',
  description,
  loading = false,
  error = null,
  onClick,
  onMenuClick,
  showMenu = false,
  size = 'medium',
  variant = 'default',
  animate = true,
  target,
  targetLabel = 'Target',
  status = 'neutral'
}) => {
  const theme = useTheme();

  const cardHeight = {
    small: 120,
    medium: 160,
    large: 200
  };

  const iconSize = {
    small: 32,
    medium: 40,
    large: 48
  };

  const valueSize = {
    small: 'h6',
    medium: 'h5',
    large: 'h4'
  } as const;

  const formatValue = (val: string | number) => {
    if (typeof val === 'number') {
      if (val >= 1000000) return `${(val / 1000000).toFixed(1)}M`;
      if (val >= 1000) return `${(val / 1000).toFixed(1)}K`;
      return val.toLocaleString();
    }
    return val;
  };

  const getTrendIcon = () => {
    switch (trend) {
      case 'up':
        return <TrendingUp fontSize="small" />;
      case 'down':
        return <TrendingDown fontSize="small" />;
      case 'flat':
        return <TrendingFlat fontSize="small" />;
      default:
        return null;
    }
  };

  const getTrendColor = () => {
    switch (trend) {
      case 'up':
        return theme.palette.success.main;
      case 'down':
        return theme.palette.error.main;
      case 'flat':
        return theme.palette.text.secondary;
      default:
        return theme.palette.text.secondary;
    }
  };

  const getStatusColor = () => {
    switch (status) {
      case 'good':
        return theme.palette.success.main;
      case 'warning':
        return theme.palette.warning.main;
      case 'critical':
        return theme.palette.error.main;
      default:
        return theme.palette.text.secondary;
    }
  };

  const getCardStyles = () => {
    const baseStyles = {
      height: cardHeight[size],
      cursor: onClick ? 'pointer' : 'default',
      position: 'relative' as const,
      transition: animate ? theme.transitions.create(['transform', 'box-shadow']) : 'none',
      '&:hover': onClick ? {
        transform: 'translateY(-2px)',
        boxShadow: theme.shadows[8]
      } : {}
    };

    switch (variant) {
      case 'outlined':
        return {
          ...baseStyles,
          border: `2px solid ${theme.palette[color].main}`,
          backgroundColor: alpha(theme.palette[color].main, 0.02)
        };
      case 'gradient':
        return {
          ...baseStyles,
          background: `linear-gradient(135deg, ${theme.palette[color].main} 0%, ${alpha(theme.palette[color].main, 0.6)} 100%)`,
          color: theme.palette[color].contrastText
        };
      default:
        return baseStyles;
    }
  };

  const targetProgress = target && typeof value === 'number' ? (value / target) * 100 : 0;

  if (error) {
    return (
      <Card sx={getCardStyles()}>
        <CardContent sx={{ p: 2, display: 'flex', flexDirection: 'column', height: '100%' }}>
          <Box display="flex" alignItems="center" color="error.main">
            <InfoOutlined fontSize="small" sx={{ mr: 1 }} />
            <Typography variant="body2">Error loading metric</Typography>
          </Box>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card sx={getCardStyles()} onClick={onClick}>
      <CardContent sx={{ p: 2, display: 'flex', flexDirection: 'column', height: '100%' }}>
        {/* Header */}
        <Box display="flex" alignItems="flex-start" justifyContent="space-between" mb={1}>
          <Box display="flex" alignItems="center" gap={1} flex={1}>
            {icon && (
              <Box
                sx={{
                  width: iconSize[size],
                  height: iconSize[size],
                  borderRadius: 1,
                  bgcolor: alpha(theme.palette[color].main, 0.1),
                  color: theme.palette[color].main,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: iconSize[size] / 2
                }}
              >
                {icon}
              </Box>
            )}
            
            <Box flex={1}>
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{
                  fontWeight: 500,
                  lineHeight: 1.2,
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden'
                }}
              >
                {title}
              </Typography>
            </Box>
          </Box>

          {showMenu && (
            <IconButton size="small" onClick={onMenuClick} sx={{ ml: 1 }}>
              <MoreVert fontSize="small" />
            </IconButton>
          )}
        </Box>

        {/* Value */}
        <Box flex={1} display="flex" flexDirection="column" justifyContent="center">
          {loading ? (
            <Skeleton variant="text" height={40} width="80%" />
          ) : (
            <Typography
              variant={valueSize[size]}
              component="div"
              sx={{
                fontWeight: 700,
                color: variant === 'gradient' ? 'inherit' : theme.palette.text.primary,
                lineHeight: 1,
                mb: 0.5
              }}
            >
              {prefix}{formatValue(value)}{suffix}
            </Typography>
          )}

          {/* Change indicator */}
          {change !== undefined && !loading && (
            <Box display="flex" alignItems="center" gap={0.5} mb={1}>
              {getTrendIcon() && (
                <Box color={getTrendColor()} display="flex" alignItems="center">
                  {getTrendIcon()}
                </Box>
              )}
              <Typography
                variant="body2"
                color={getTrendColor()}
                sx={{ fontWeight: 600 }}
              >
                {change > 0 ? '+' : ''}{change.toFixed(1)}
                {changeType === 'percentage' ? '%' : ''}
              </Typography>
              {previousValue && (
                <Typography variant="caption" color="text.secondary">
                  vs {formatValue(previousValue)}
                </Typography>
              )}
            </Box>
          )}

          {/* Target progress */}
          {target && typeof value === 'number' && !loading && (
            <Box mb={1}>
              <Box display="flex" justifyContent="space-between" alignItems="center" mb={0.5}>
                <Typography variant="caption" color="text.secondary">
                  {targetLabel}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {targetProgress.toFixed(1)}%
                </Typography>
              </Box>
              <Box
                sx={{
                  height: 4,
                  bgcolor: alpha(theme.palette[color].main, 0.1),
                  borderRadius: 2,
                  overflow: 'hidden'
                }}
              >
                <Box
                  sx={{
                    height: '100%',
                    width: `${Math.min(100, targetProgress)}%`,
                    bgcolor: getStatusColor(),
                    transition: animate ? theme.transitions.create('width') : 'none'
                  }}
                />
              </Box>
            </Box>
          )}

          {/* Description */}
          {description && (
            <Tooltip title={description} placement="bottom-start">
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                  lineHeight: 1.2
                }}
              >
                {description}
              </Typography>
            </Tooltip>
          )}

          {/* Status chip */}
          {status !== 'neutral' && !loading && (
            <Box mt={1}>
              <Chip
                label={status.charAt(0).toUpperCase() + status.slice(1)}
                size="small"
                sx={{
                  bgcolor: alpha(getStatusColor(), 0.1),
                  color: getStatusColor(),
                  fontWeight: 600,
                  height: 20,
                  fontSize: '0.65rem'
                }}
              />
            </Box>
          )}
        </Box>
      </CardContent>
    </Card>
  );
});

MetricCard.displayName = 'MetricCard';

export default MetricCard;