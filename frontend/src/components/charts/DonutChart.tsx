// 🟢 WORKING: Reusable Donut Chart component with TypeScript integration
import React, { memo, useMemo } from 'react';
import { 
  PieChart, 
  Pie, 
  Cell, 
  Tooltip, 
  Legend, 
  ResponsiveContainer,
  LabelList
} from 'recharts';
import { Box, useTheme, alpha, Typography } from '@mui/material';

export interface DonutChartDataPoint {
  name: string;
  value: number;
  color?: string;
  [key: string]: any;
}

export interface DonutChartProps {
  data: DonutChartDataPoint[];
  height?: number;
  loading?: boolean;
  error?: string | null;
  showLegend?: boolean;
  showTooltip?: boolean;
  showLabels?: boolean;
  showPercentage?: boolean;
  innerRadius?: number;
  outerRadius?: number;
  centerContent?: React.ReactNode;
  colorPalette?: string[];
  labelFormatter?: (entry: DonutChartDataPoint) => string;
  tooltipFormatter?: (value: number, name: string, entry: DonutChartDataPoint) => [string, string];
  onSliceClick?: (data: DonutChartDataPoint, index: number) => void;
  animate?: boolean;
  animationDuration?: number;
  strokeWidth?: number;
  strokeColor?: string;
  legendPosition?: 'top' | 'bottom' | 'left' | 'right';
  totalLabel?: string;
  emptyMessage?: string;
}

const defaultColorPalette = [
  '#8884d8', '#82ca9d', '#ffc658', '#ff7300', '#00ff7f', 
  '#dc143c', '#00bfff', '#ff69b4', '#32cd32', '#ffd700',
  '#ff6347', '#4169e1', '#32cd32', '#ffd700', '#ff1493'
];

const DonutChart: React.FC<DonutChartProps> = memo(({
  data,
  height = 400,
  loading = false,
  error = null,
  showLegend = true,
  showTooltip = true,
  showLabels = false,
  showPercentage = true,
  innerRadius = 60,
  outerRadius = 120,
  centerContent,
  colorPalette = defaultColorPalette,
  labelFormatter,
  tooltipFormatter,
  onSliceClick,
  animate = true,
  animationDuration = 1500,
  strokeWidth = 2,
  strokeColor,
  legendPosition = 'right',
  totalLabel = 'Total',
  emptyMessage = 'No data available'
}) => {
  const theme = useTheme();

  const processedData = useMemo(() => {
    if (!data || data.length === 0) return [];
    
    const total = data.reduce((sum, item) => sum + item.value, 0);
    
    return data.map((item, index) => ({
      ...item,
      color: item.color || colorPalette[index % colorPalette.length],
      percentage: total > 0 ? (item.value / total) * 100 : 0
    }));
  }, [data, colorPalette]);

  const totalValue = useMemo(() => {
    return processedData.reduce((sum, item) => sum + item.value, 0);
  }, [processedData]);

  const formatValue = useMemo(() => {
    return (value: number) => {
      if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
      if (value >= 1000) return `${(value / 1000).toFixed(1)}K`;
      return value.toLocaleString();
    };
  }, []);

  const customTooltip = useMemo(() => {
    if (!showTooltip) return false;
    
    return ({ active, payload }: any) => {
      if (!active || !payload?.length) return null;
      
      const data = payload[0].payload;

      return (
        <Box
          sx={{
            backgroundColor: alpha(theme.palette.background.paper, 0.95),
            border: `1px solid ${theme.palette.divider}`,
            borderRadius: theme.shape.borderRadius,
            padding: theme.spacing(1.5),
            boxShadow: theme.shadows[8],
            backdropFilter: 'blur(10px)',
            minWidth: 150
          }}
        >
          <Box sx={{ fontWeight: 'bold', mb: 0.5, color: theme.palette.text.primary }}>
            {data.name}
          </Box>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              fontSize: '0.875rem',
              color: theme.palette.text.secondary,
              mb: 0.5
            }}
          >
            <Box
              sx={{
                width: 12,
                height: 12,
                borderRadius: '50%',
                backgroundColor: data.color
              }}
            />
            <span>Value:</span>
            <span style={{ fontWeight: 'bold', color: theme.palette.text.primary }}>
              {tooltipFormatter ? 
                tooltipFormatter(data.value, data.name, data)[0] : 
                formatValue(data.value)
              }
            </span>
          </Box>
          {showPercentage && (
            <Box sx={{ fontSize: '0.875rem', color: theme.palette.text.secondary }}>
              Percentage: <span style={{ fontWeight: 'bold' }}>{data.percentage.toFixed(1)}%</span>
            </Box>
          )}
        </Box>
      );
    };
  }, [showTooltip, theme, formatValue, tooltipFormatter, showPercentage]);

  const customLabel = useMemo(() => {
    if (!showLabels) return false;
    
    return (entry: any) => {
      if (labelFormatter) {
        return labelFormatter(entry);
      }
      
      if (showPercentage) {
        return `${entry.percentage.toFixed(1)}%`;
      }
      
      return formatValue(entry.value);
    };
  }, [showLabels, labelFormatter, showPercentage, formatValue]);

  const centerContentElement = useMemo(() => {
    if (centerContent) {
      return centerContent;
    }
    
    if (totalValue > 0) {
      return (
        <Box
          sx={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            textAlign: 'center'
          }}
        >
          <Typography variant="h6" component="div" sx={{ fontWeight: 'bold' }}>
            {formatValue(totalValue)}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {totalLabel}
          </Typography>
        </Box>
      );
    }
    
    return null;
  }, [centerContent, totalValue, formatValue, totalLabel]);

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

  if (!processedData || processedData.length === 0) {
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
        {emptyMessage}
      </Box>
    );
  }

  return (
    <Box sx={{ width: '100%', height, position: 'relative' }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={processedData}
            cx="50%"
            cy="50%"
            labelLine={false}
            label={customLabel}
            outerRadius={outerRadius}
            innerRadius={innerRadius}
            fill="#8884d8"
            dataKey="value"
            stroke={strokeColor || theme.palette.background.paper}
            strokeWidth={strokeWidth}
            animationDuration={animate ? animationDuration : 0}
            onClick={onSliceClick}
          >
            {processedData.map((entry, index) => (
              <Cell 
                key={`cell-${index}`} 
                fill={entry.color}
                style={{ cursor: onSliceClick ? 'pointer' : 'default' }}
              />
            ))}
            {showLabels && (
              <LabelList
                dataKey="name"
                position="outside"
                fontSize={11}
                fill={theme.palette.text.secondary}
              />
            )}
          </Pie>
          
          {showTooltip && <Tooltip content={customTooltip} />}
          
          {showLegend && (
            <Legend 
              verticalAlign={legendPosition === 'top' || legendPosition === 'bottom' ? legendPosition : 'middle'}
              align={legendPosition === 'left' || legendPosition === 'right' ? legendPosition : 'center'}
              layout={legendPosition === 'left' || legendPosition === 'right' ? 'vertical' : 'horizontal'}
              iconType="circle"
              wrapperStyle={{ 
                fontSize: '12px',
                color: theme.palette.text.secondary,
                paddingTop: legendPosition === 'bottom' ? '20px' : '0',
                paddingBottom: legendPosition === 'top' ? '20px' : '0'
              }}
              formatter={(value: string, entry: any) => (
                <span style={{ color: theme.palette.text.primary }}>
                  {value} {showPercentage && `(${entry.payload.percentage.toFixed(1)}%)`}
                </span>
              )}
            />
          )}
        </PieChart>
      </ResponsiveContainer>
      
      {centerContentElement}
    </Box>
  );
});

DonutChart.displayName = 'DonutChart';

export default DonutChart;