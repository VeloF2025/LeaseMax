// 🟢 WORKING: Reusable HeatMap component with TypeScript integration
import React, { memo, useMemo } from 'react';
import { Box, useTheme, alpha, Tooltip, Typography } from '@mui/material';

export interface HeatMapDataPoint {
  x: string | number;
  y: string | number;
  value: number;
  label?: string;
  metadata?: Record<string, any>;
}

export interface HeatMapProps {
  data: HeatMapDataPoint[];
  xLabels: string[];
  yLabels: string[];
  width?: number;
  height?: number;
  cellSize?: number;
  loading?: boolean;
  error?: string | null;
  colorScheme?: 'blues' | 'greens' | 'reds' | 'viridis' | 'plasma' | 'custom';
  customColors?: string[];
  showLabels?: boolean;
  showValues?: boolean;
  formatValue?: (value: number) => string;
  formatTooltip?: (data: HeatMapDataPoint) => string;
  onCellClick?: (data: HeatMapDataPoint) => void;
  onCellHover?: (data: HeatMapDataPoint | null) => void;
  margin?: {
    top?: number;
    right?: number;
    bottom?: number;
    left?: number;
  };
  animate?: boolean;
  emptyMessage?: string;
  minValue?: number;
  maxValue?: number;
}

const colorSchemes = {
  blues: ['#f7fbff', '#deebf7', '#c6dbef', '#9ecae1', '#6baed6', '#4292c6', '#2171b5', '#08519c', '#08306b'],
  greens: ['#f7fcf5', '#e5f5e0', '#c7e9c0', '#a1d99b', '#74c476', '#41ab5d', '#238b45', '#006d2c', '#00441b'],
  reds: ['#fff5f0', '#fee0d2', '#fcbba1', '#fc9272', '#fb6a4a', '#ef3b2c', '#cb181d', '#a50f15', '#67000d'],
  viridis: ['#440154', '#482777', '#3f4a8a', '#31678e', '#26838f', '#1f9d8a', '#6cce5a', '#b6de2b', '#fee825'],
  plasma: ['#0d0887', '#4c02a1', '#7e03a8', '#a82296', '#cc4778', '#e56b5d', '#f89441', '#fdc328', '#f0f921']
};

const defaultMargin = { top: 20, right: 20, bottom: 40, left: 60 };

const HeatMap: React.FC<HeatMapProps> = memo(({
  data,
  xLabels,
  yLabels,
  width,
  height,
  cellSize = 40,
  loading = false,
  error = null,
  colorScheme = 'blues',
  customColors,
  showLabels = true,
  showValues = false,
  formatValue,
  formatTooltip,
  onCellClick,
  onCellHover,
  margin = defaultMargin,
  animate = true,
  emptyMessage = 'No data available',
  minValue,
  maxValue
}) => {
  const theme = useTheme();

  const { processedData, valueRange } = useMemo(() => {
    if (!data || data.length === 0) {
      return { processedData: [], valueRange: { min: 0, max: 1 } };
    }

    const values = data.map(d => d.value);
    const min = minValue ?? Math.min(...values);
    const max = maxValue ?? Math.max(...values);

    const processed = data.map(item => ({
      ...item,
      normalizedValue: max > min ? (item.value - min) / (max - min) : 0
    }));

    return {
      processedData: processed,
      valueRange: { min, max }
    };
  }, [data, minValue, maxValue]);

  const colors = useMemo(() => {
    if (customColors) return customColors;
    return colorSchemes[colorScheme] || colorSchemes.blues;
  }, [colorScheme, customColors]);

  const getColor = useMemo(() => {
    return (normalizedValue: number) => {
      const colorIndex = Math.floor(normalizedValue * (colors.length - 1));
      const clampedIndex = Math.max(0, Math.min(colors.length - 1, colorIndex));
      return colors[clampedIndex];
    };
  }, [colors]);

  const chartWidth = width || (xLabels.length * cellSize + margin.left + margin.right);
  const chartHeight = height || (yLabels.length * cellSize + margin.top + margin.bottom);

  const defaultFormatValue = useMemo(() => {
    if (formatValue) return formatValue;
    return (value: number) => {
      if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
      if (value >= 1000) return `${(value / 1000).toFixed(1)}K`;
      if (value % 1 === 0) return value.toString();
      return value.toFixed(1);
    };
  }, [formatValue]);

  const getCellData = (x: string | number, y: string | number) => {
    return processedData.find(d => d.x === x && d.y === y);
  };

  if (error) {
    return (
      <Box
        sx={{
          width: chartWidth,
          height: chartHeight,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: theme.palette.error.main,
          bgcolor: alpha(theme.palette.error.main, 0.1),
          borderRadius: theme.shape.borderRadius,
          border: `1px solid ${alpha(theme.palette.error.main, 0.3)}`
        }}
      >
        Error loading heatmap: {error}
      </Box>
    );
  }

  if (loading) {
    return (
      <Box
        sx={{
          width: chartWidth,
          height: chartHeight,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: theme.palette.text.secondary
        }}
      >
        Loading heatmap...
      </Box>
    );
  }

  if (!processedData || processedData.length === 0) {
    return (
      <Box
        sx={{
          width: chartWidth,
          height: chartHeight,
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
    <Box sx={{ width: chartWidth, height: chartHeight, position: 'relative' }}>
      <svg width={chartWidth} height={chartHeight}>
        {/* Y-axis labels */}
        {showLabels && yLabels.map((label, index) => (
          <text
            key={`y-${index}`}
            x={margin.left - 10}
            y={margin.top + index * cellSize + cellSize / 2}
            textAnchor="end"
            dominantBaseline="middle"
            fontSize="12"
            fill={theme.palette.text.secondary}
          >
            {label}
          </text>
        ))}

        {/* X-axis labels */}
        {showLabels && xLabels.map((label, index) => (
          <text
            key={`x-${index}`}
            x={margin.left + index * cellSize + cellSize / 2}
            y={chartHeight - margin.bottom + 15}
            textAnchor="middle"
            dominantBaseline="hanging"
            fontSize="12"
            fill={theme.palette.text.secondary}
            transform={`rotate(-45, ${margin.left + index * cellSize + cellSize / 2}, ${chartHeight - margin.bottom + 15})`}
          >
            {label}
          </text>
        ))}

        {/* Heatmap cells */}
        {yLabels.map((yLabel, yIndex) =>
          xLabels.map((xLabel, xIndex) => {
            const cellData = getCellData(xLabel, yLabel);
            const cellValue = cellData?.value || 0;
            const normalizedValue = cellData?.normalizedValue || 0;
            const cellColor = cellData ? getColor(normalizedValue) : alpha(theme.palette.action.disabled, 0.1);

            return (
              <g key={`cell-${xIndex}-${yIndex}`}>
                <Tooltip
                  title={formatTooltip ? formatTooltip(cellData || { x: xLabel, y: yLabel, value: cellValue }) : 
                    `${yLabel} - ${xLabel}: ${defaultFormatValue(cellValue)}`}
                  placement="top"
                >
                  <rect
                    x={margin.left + xIndex * cellSize}
                    y={margin.top + yIndex * cellSize}
                    width={cellSize - 1}
                    height={cellSize - 1}
                    fill={cellColor}
                    stroke={theme.palette.background.paper}
                    strokeWidth={1}
                    style={{
                      cursor: onCellClick ? 'pointer' : 'default',
                      transition: animate ? 'fill 0.3s ease' : 'none'
                    }}
                    onClick={() => cellData && onCellClick?.(cellData)}
                    onMouseEnter={() => onCellHover?.(cellData || null)}
                    onMouseLeave={() => onCellHover?.(null)}
                  />
                </Tooltip>

                {/* Cell values */}
                {showValues && cellData && (
                  <text
                    x={margin.left + xIndex * cellSize + cellSize / 2}
                    y={margin.top + yIndex * cellSize + cellSize / 2}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize="10"
                    fill={normalizedValue > 0.5 ? 'white' : theme.palette.text.primary}
                    style={{ pointerEvents: 'none' }}
                  >
                    {defaultFormatValue(cellValue)}
                  </text>
                )}
              </g>
            );
          })
        )}
      </svg>

      {/* Color scale legend */}
      <Box
        sx={{
          position: 'absolute',
          top: 10,
          right: 10,
          display: 'flex',
          flexDirection: 'column',
          gap: 0.5
        }}
      >
        <Typography variant="caption" color="text.secondary">
          {defaultFormatValue(valueRange.max)}
        </Typography>
        
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
          {colors.slice().reverse().map((color, index) => (
            <Box
              key={index}
              sx={{
                width: 20,
                height: 4,
                backgroundColor: color
              }}
            />
          ))}
        </Box>
        
        <Typography variant="caption" color="text.secondary">
          {defaultFormatValue(valueRange.min)}
        </Typography>
      </Box>
    </Box>
  );
});

HeatMap.displayName = 'HeatMap';

export default HeatMap;