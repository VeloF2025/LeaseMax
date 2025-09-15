// 🟢 WORKING: Reusable Area Chart component with TypeScript integration
import React, { memo, useMemo } from 'react';
import { 
  AreaChart as RechartsAreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer,
  Brush,
  ReferenceLine
} from 'recharts';
import { Box, useTheme, alpha } from '@mui/material';
import { format } from 'date-fns';

export interface AreaChartDataPoint {
  [key: string]: string | number | Date;
}

export interface AreaChartSeries {
  dataKey: string;
  name: string;
  color: string;
  fillOpacity?: number;
  strokeWidth?: number;
  strokeDasharray?: string;
  stackId?: string;
  connectNulls?: boolean;
}

export interface AreaChartProps {
  data: AreaChartDataPoint[];
  series: AreaChartSeries[];
  xAxisKey: string;
  height?: number;
  loading?: boolean;
  error?: string | null;
  showGrid?: boolean;
  showLegend?: boolean;
  showTooltip?: boolean;
  showBrush?: boolean;
  xAxisLabel?: string;
  yAxisLabel?: string;
  formatXAxis?: (value: any) => string;
  formatYAxis?: (value: any) => string;
  formatTooltip?: (value: any, name: string) => [string, string];
  referenceLines?: Array<{
    value: number;
    label?: string;
    color?: string;
    strokeDasharray?: string;
  }>;
  onAreaClick?: (data: any, event: any) => void;
  syncId?: string;
  margin?: {
    top?: number;
    right?: number;
    bottom?: number;
    left?: number;
  };
  animate?: boolean;
  animationDuration?: number;
  gradientStops?: Array<{
    offset: string;
    stopColor: string;
    stopOpacity: number;
  }>;
}

const defaultMargin = { top: 5, right: 30, left: 20, bottom: 5 };

const AreaChart: React.FC<AreaChartProps> = memo(({
  data,
  series,
  xAxisKey,
  height = 400,
  loading = false,
  error = null,
  showGrid = true,
  showLegend = true,
  showTooltip = true,
  showBrush = false,
  xAxisLabel,
  yAxisLabel,
  formatXAxis,
  formatYAxis,
  formatTooltip,
  referenceLines = [],
  onAreaClick,
  syncId,
  margin = defaultMargin,
  animate = true,
  animationDuration = 1500,
  gradientStops
}) => {
  const theme = useTheme();

  const chartData = useMemo(() => {
    if (!data || data.length === 0) return [];
    
    return data.map(item => ({
      ...item,
      [xAxisKey]: item[xAxisKey] instanceof Date 
        ? item[xAxisKey].getTime() 
        : item[xAxisKey]
    }));
  }, [data, xAxisKey]);

  const defaultFormatXAxis = useMemo(() => {
    if (formatXAxis) return formatXAxis;
    
    const firstValue = data?.[0]?.[xAxisKey];
    if (firstValue instanceof Date || (typeof firstValue === 'number' && firstValue > 1000000000)) {
      return (value: any) => format(new Date(value), 'MMM dd');
    }
    return (value: any) => String(value);
  }, [data, xAxisKey, formatXAxis]);

  const defaultFormatYAxis = useMemo(() => {
    if (formatYAxis) return formatYAxis;
    return (value: number) => {
      if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
      if (value >= 1000) return `${(value / 1000).toFixed(1)}K`;
      return value.toLocaleString();
    };
  }, [formatYAxis]);

  const customTooltip = useMemo(() => {
    if (!showTooltip) return false;
    
    return ({ active, payload, label }: any) => {
      if (!active || !payload?.length) return null;

      return (
        <Box
          sx={{
            backgroundColor: alpha(theme.palette.background.paper, 0.95),
            border: `1px solid ${theme.palette.divider}`,
            borderRadius: theme.shape.borderRadius,
            padding: theme.spacing(1.5),
            boxShadow: theme.shadows[8],
            backdropFilter: 'blur(10px)'
          }}
        >
          <Box sx={{ fontWeight: 'bold', mb: 0.5, color: theme.palette.text.primary }}>
            {defaultFormatXAxis(label)}
          </Box>
          {payload.map((entry: any, index: number) => (
            <Box
              key={index}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                fontSize: '0.875rem',
                color: theme.palette.text.secondary
              }}
            >
              <Box
                sx={{
                  width: 12,
                  height: 12,
                  borderRadius: '50%',
                  backgroundColor: entry.color
                }}
              />
              <span>{entry.name}:</span>
              <span style={{ fontWeight: 'bold', color: theme.palette.text.primary }}>
                {formatTooltip ? 
                  formatTooltip(entry.value, entry.name)[0] : 
                  defaultFormatYAxis(entry.value)
                }
              </span>
            </Box>
          ))}
        </Box>
      );
    };
  }, [showTooltip, theme, defaultFormatXAxis, defaultFormatYAxis, formatTooltip]);

  const gradientDefs = useMemo(() => {
    return series.map((seriesItem, index) => {
      const gradientId = `gradient-${seriesItem.dataKey}`;
      const color = seriesItem.color;
      
      const stops = gradientStops || [
        { offset: '5%', stopColor: color, stopOpacity: 0.8 },
        { offset: '95%', stopColor: color, stopOpacity: 0.1 }
      ];

      return (
        <linearGradient key={gradientId} id={gradientId} x1="0" y1="0" x2="0" y2="1">
          {stops.map((stop, stopIndex) => (
            <stop
              key={stopIndex}
              offset={stop.offset}
              stopColor={stop.stopColor}
              stopOpacity={stop.stopOpacity}
            />
          ))}
        </linearGradient>
      );
    });
  }, [series, gradientStops]);

  if (error) {
    return (
      <Box
        sx={{
          height,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: theme.palette.error.main,
          bgcolor: alpha(theme.palette.error.main, 0.1),
          borderRadius: theme.shape.borderRadius,
          border: `1px solid ${alpha(theme.palette.error.main, 0.3)}`
        }}
      >
        Error loading chart: {error}
      </Box>
    );
  }

  if (loading) {
    return (
      <Box
        sx={{
          height,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: theme.palette.text.secondary
        }}
      >
        Loading chart data...
      </Box>
    );
  }

  if (!chartData || chartData.length === 0) {
    return (
      <Box
        sx={{
          height,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: theme.palette.text.secondary,
          bgcolor: alpha(theme.palette.action.hover, 0.1),
          borderRadius: theme.shape.borderRadius,
          border: `1px dashed ${theme.palette.divider}`
        }}
      >
        No data available
      </Box>
    );
  }

  return (
    <Box sx={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <RechartsAreaChart
          data={chartData}
          margin={margin}
          syncId={syncId}
          onClick={onAreaClick}
        >
          <defs>
            {gradientDefs}
          </defs>
          
          {showGrid && (
            <CartesianGrid 
              strokeDasharray="3 3" 
              stroke={alpha(theme.palette.divider, 0.3)} 
            />
          )}
          
          <XAxis 
            dataKey={xAxisKey}
            tickFormatter={defaultFormatXAxis}
            stroke={theme.palette.text.secondary}
            fontSize={12}
            label={xAxisLabel ? { 
              value: xAxisLabel, 
              position: 'insideBottom', 
              offset: -10 
            } : undefined}
          />
          
          <YAxis 
            tickFormatter={defaultFormatYAxis}
            stroke={theme.palette.text.secondary}
            fontSize={12}
            label={yAxisLabel ? { 
              value: yAxisLabel, 
              angle: -90, 
              position: 'insideLeft' 
            } : undefined}
          />
          
          {showTooltip && <Tooltip content={customTooltip} />}
          
          {showLegend && (
            <Legend 
              wrapperStyle={{ 
                paddingTop: '20px',
                fontSize: '12px',
                color: theme.palette.text.secondary
              }}
            />
          )}
          
          {referenceLines.map((refLine, index) => (
            <ReferenceLine
              key={index}
              y={refLine.value}
              label={refLine.label}
              stroke={refLine.color || theme.palette.primary.main}
              strokeDasharray={refLine.strokeDasharray || "5 5"}
            />
          ))}
          
          {series.map((seriesItem, index) => (
            <Area
              key={seriesItem.dataKey}
              type="monotone"
              dataKey={seriesItem.dataKey}
              name={seriesItem.name}
              stroke={seriesItem.color}
              strokeWidth={seriesItem.strokeWidth || 2}
              strokeDasharray={seriesItem.strokeDasharray}
              fill={`url(#gradient-${seriesItem.dataKey})`}
              fillOpacity={seriesItem.fillOpacity ?? 1}
              stackId={seriesItem.stackId}
              connectNulls={seriesItem.connectNulls !== false}
              animationDuration={animate ? animationDuration : 0}
              animationBegin={animate ? index * 200 : 0}
              dot={{
                fill: seriesItem.color,
                strokeWidth: 0,
                r: 3
              }}
              activeDot={{ 
                r: 5, 
                fill: seriesItem.color,
                stroke: theme.palette.background.paper,
                strokeWidth: 2
              }}
            />
          ))}
          
          {showBrush && (
            <Brush
              dataKey={xAxisKey}
              height={30}
              stroke={theme.palette.primary.main}
              fill={alpha(theme.palette.primary.main, 0.1)}
            />
          )}
        </RechartsAreaChart>
      </ResponsiveContainer>
    </Box>
  );
});

AreaChart.displayName = 'AreaChart';

export default AreaChart;