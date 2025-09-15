// 🟢 WORKING: Reusable Bar Chart component with TypeScript integration
import React, { memo, useMemo } from 'react';
import { 
  BarChart as RechartsBarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer,
  Cell,
  LabelList
} from 'recharts';
import { Box, useTheme, alpha } from '@mui/material';

export interface BarChartDataPoint {
  [key: string]: string | number;
}

export interface BarChartSeries {
  dataKey: string;
  name: string;
  color: string;
  stackId?: string;
  showLabel?: boolean;
  labelPosition?: 'top' | 'middle' | 'bottom' | 'insideStart' | 'insideEnd';
}

export interface BarChartProps {
  data: BarChartDataPoint[];
  series: BarChartSeries[];
  xAxisKey: string;
  height?: number;
  loading?: boolean;
  error?: string | null;
  showGrid?: boolean;
  showLegend?: boolean;
  showTooltip?: boolean;
  orientation?: 'horizontal' | 'vertical';
  xAxisLabel?: string;
  yAxisLabel?: string;
  formatXAxis?: (value: any) => string;
  formatYAxis?: (value: any) => string;
  formatTooltip?: (value: any, name: string) => [string, string];
  barSize?: number;
  barGap?: number;
  barCategoryGap?: number;
  onBarClick?: (data: any, event: any) => void;
  colorPalette?: string[];
  margin?: {
    top?: number;
    right?: number;
    bottom?: number;
    left?: number;
  };
  animate?: boolean;
  animationDuration?: number;
}

const defaultMargin = { top: 5, right: 30, left: 20, bottom: 5 };

const defaultColorPalette = [
  '#8884d8', '#82ca9d', '#ffc658', '#ff7300', '#00ff7f', 
  '#dc143c', '#00bfff', '#ff69b4', '#32cd32', '#ffd700'
];

const BarChart: React.FC<BarChartProps> = memo(({
  data,
  series,
  xAxisKey,
  height = 400,
  loading = false,
  error = null,
  showGrid = true,
  showLegend = true,
  showTooltip = true,
  orientation = 'vertical',
  xAxisLabel,
  yAxisLabel,
  formatXAxis,
  formatYAxis,
  formatTooltip,
  barSize,
  barGap = 4,
  barCategoryGap = '20%',
  onBarClick,
  colorPalette = defaultColorPalette,
  margin = defaultMargin,
  animate = true,
  animationDuration = 1500
}) => {
  const theme = useTheme();

  const chartData = useMemo(() => {
    if (!data || data.length === 0) return [];
    return data;
  }, [data]);

  const defaultFormatXAxis = useMemo(() => {
    if (formatXAxis) return formatXAxis;
    return (value: any) => {
      if (typeof value === 'string' && value.length > 10) {
        return value.substring(0, 10) + '...';
      }
      return String(value);
    };
  }, [formatXAxis]);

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

  const renderCustomLabel = (entry: any, labelPosition: string = 'top') => {
    if (labelPosition === 'top') {
      return defaultFormatYAxis(entry.value);
    }
    return entry.value;
  };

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

  const ChartComponent = orientation === 'horizontal' ? 
    require('recharts').BarChart : RechartsBarChart;

  return (
    <Box sx={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <ChartComponent
          data={chartData}
          margin={margin}
          barGap={barGap}
          barCategoryGap={barCategoryGap}
          layout={orientation === 'horizontal' ? 'vericalLayout' : undefined}
          onClick={onBarClick}
        >
          {showGrid && (
            <CartesianGrid 
              strokeDasharray="3 3" 
              stroke={alpha(theme.palette.divider, 0.3)} 
            />
          )}
          
          {orientation === 'horizontal' ? (
            <>
              <XAxis 
                type="number"
                tickFormatter={defaultFormatYAxis}
                stroke={theme.palette.text.secondary}
                fontSize={12}
                label={yAxisLabel ? { 
                  value: yAxisLabel, 
                  position: 'insideBottom', 
                  offset: -10 
                } : undefined}
              />
              <YAxis 
                type="category"
                dataKey={xAxisKey}
                tickFormatter={defaultFormatXAxis}
                stroke={theme.palette.text.secondary}
                fontSize={12}
                width={80}
                label={xAxisLabel ? { 
                  value: xAxisLabel, 
                  angle: -90, 
                  position: 'insideLeft' 
                } : undefined}
              />
            </>
          ) : (
            <>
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
            </>
          )}
          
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
          
          {series.map((seriesItem, seriesIndex) => (
            <Bar
              key={seriesItem.dataKey}
              dataKey={seriesItem.dataKey}
              name={seriesItem.name}
              fill={seriesItem.color}
              stackId={seriesItem.stackId}
              maxBarSize={barSize}
              animationDuration={animate ? animationDuration : 0}
              animationBegin={animate ? seriesIndex * 200 : 0}
            >
              {series.length === 1 && (
                chartData.map((entry, index) => (
                  <Cell 
                    key={`cell-${index}`} 
                    fill={colorPalette[index % colorPalette.length]} 
                  />
                ))
              )}
              
              {seriesItem.showLabel && (
                <LabelList 
                  dataKey={seriesItem.dataKey}
                  position={seriesItem.labelPosition || 'top'}
                  formatter={renderCustomLabel}
                  fontSize={11}
                  fill={theme.palette.text.secondary}
                />
              )}
            </Bar>
          ))}
        </ChartComponent>
      </ResponsiveContainer>
    </Box>
  );
});

BarChart.displayName = 'BarChart';

export default BarChart;