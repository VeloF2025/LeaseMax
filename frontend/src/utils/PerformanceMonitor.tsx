// React component for performance monitoring and debugging
import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Grid,
  Chip,
  Collapse,
  IconButton,
  LinearProgress,
} from '@mui/material';
import { ExpandMore, ExpandLess, Speed } from '@mui/icons-material';
import { webVitalsTracker, PerformanceMetrics } from './webVitals';

interface PerformanceMonitorProps {
  enabled?: boolean;
  position?: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
  showInProduction?: boolean;
}

const getScoreColor = (score: number, thresholds: { good: number; poor: number }) => {
  if (score <= thresholds.good) return 'success';
  if (score <= thresholds.poor) return 'warning';
  return 'error';
};

const getScoreText = (score: number, thresholds: { good: number; poor: number }) => {
  if (score <= thresholds.good) return 'Good';
  if (score <= thresholds.poor) return 'Needs Improvement';
  return 'Poor';
};

const PerformanceMonitor: React.FC<PerformanceMonitorProps> = ({
  enabled = process.env.NODE_ENV === 'development',
  position = 'bottom-right',
  showInProduction = false,
}) => {
  const [metrics, setMetrics] = useState<PerformanceMetrics>({});
  const [expanded, setExpanded] = useState(false);
  const [isVisible, setIsVisible] = useState(false);

  const shouldShow = enabled && (process.env.NODE_ENV === 'development' || showInProduction);

  useEffect(() => {
    if (!shouldShow) return;

    const updateMetrics = () => {
      setMetrics(webVitalsTracker.getMetrics());
    };

    // Initial load
    updateMetrics();
    
    // Update metrics periodically
    const interval = setInterval(updateMetrics, 2000);
    
    // Show monitor after initial load
    const timer = setTimeout(() => setIsVisible(true), 1000);

    return () => {
      clearInterval(interval);
      clearTimeout(timer);
    };
  }, [shouldShow]);

  const handleToggle = useCallback(() => {
    setExpanded(prev => !prev);
  }, []);

  if (!shouldShow || !isVisible) {
    return null;
  }

  const positionStyles = {
    'top-right': { top: 16, right: 16 },
    'top-left': { top: 16, left: 16 },
    'bottom-right': { bottom: 16, right: 16 },
    'bottom-left': { bottom: 16, left: 16 },
  };

  const thresholds = {
    fcp: { good: 1800, poor: 3000 },
    lcp: { good: 2500, poor: 4000 },
    fid: { good: 100, poor: 300 },
    cls: { good: 0.1, poor: 0.25 },
    ttfb: { good: 800, poor: 1800 },
  };

  const renderMetric = (label: string, value: number | undefined, unit: string, thresholdKey: keyof typeof thresholds) => {
    if (value === undefined) return null;

    const threshold = thresholds[thresholdKey];
    const color = getScoreColor(value, threshold);
    const text = getScoreText(value, threshold);

    return (
      <Grid item xs={12} sm={6} key={label}>
        <Box>
          <Typography variant="caption" color="text.secondary">
            {label}
          </Typography>
          <Box display="flex" alignItems="center" justifyContent="space-between">
            <Typography variant="h6" component="span">
              {value.toFixed(thresholdKey === 'cls' ? 3 : 0)}{unit}
            </Typography>
            <Chip
              label={text}
              size="small"
              color={color as 'success' | 'warning' | 'error'}
              variant="outlined"
            />
          </Box>
          <LinearProgress
            variant="determinate"
            value={Math.min((value / threshold.poor) * 100, 100)}
            color={color as 'success' | 'warning' | 'error'}
            sx={{ mt: 0.5, height: 4 }}
          />
        </Box>
      </Grid>
    );
  };

  const hasMetrics = Object.keys(metrics).length > 0;

  return (
    <Box
      sx={{
        position: 'fixed',
        ...positionStyles[position],
        zIndex: 9999,
        maxWidth: expanded ? 400 : 200,
        transition: 'max-width 0.3s ease-in-out',
      }}
    >
      <Card
        sx={{
          backgroundColor: 'rgba(0, 0, 0, 0.8)',
          color: 'white',
          backdropFilter: 'blur(8px)',
          border: '1px solid rgba(255, 255, 255, 0.1)',
        }}
      >
        <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
          <Box display="flex" alignItems="center" justifyContent="space-between">
            <Box display="flex" alignItems="center">
              <Speed sx={{ mr: 1, fontSize: 20 }} />
              <Typography variant="subtitle2">
                Performance
              </Typography>
            </Box>
            <IconButton
              size="small"
              onClick={handleToggle}
              sx={{ color: 'white', ml: 1 }}
            >
              {expanded ? <ExpandLess /> : <ExpandMore />}
            </IconButton>
          </Box>

          <Collapse in={expanded}>
            <Box mt={2}>
              {!hasMetrics ? (
                <Typography variant="caption" color="text.secondary">
                  Collecting metrics...
                </Typography>
              ) : (
                <Grid container spacing={2}>
                  {renderMetric('First Contentful Paint', metrics.fcp, 'ms', 'fcp')}
                  {renderMetric('Largest Contentful Paint', metrics.lcp, 'ms', 'lcp')}
                  {renderMetric('First Input Delay', metrics.fid, 'ms', 'fid')}
                  {renderMetric('Cumulative Layout Shift', metrics.cls, '', 'cls')}
                  {renderMetric('Time to First Byte', metrics.ttfb, 'ms', 'ttfb')}
                </Grid>
              )}
            </Box>
          </Collapse>

          {!expanded && hasMetrics && (
            <Box mt={1}>
              <Typography variant="caption">
                {Object.keys(metrics).length} metrics collected
              </Typography>
            </Box>
          )}
        </CardContent>
      </Card>
    </Box>
  );
};

export default PerformanceMonitor;