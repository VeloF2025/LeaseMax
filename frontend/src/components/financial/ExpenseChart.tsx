// 🟢 WORKING: Expense chart component for visualizing expense data
import React from 'react';
import { Box, Typography, useTheme } from '@mui/material';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import { ExpenseData, ExpenseCategory } from '@/types/financial.types';
import { formatCurrency, formatPercentage } from '@/utils/format';

interface ExpenseChartProps {
  data: ExpenseData[];
  chartType?: 'pie' | 'bar';
  title?: string;
  height?: number;
  showLegend?: boolean;
  showTooltip?: boolean;
}

const EXPENSE_CATEGORY_COLORS: Record<ExpenseCategory, string> = {
  [ExpenseCategory.MAINTENANCE]: '#1976d2',
  [ExpenseCategory.UTILITIES]: '#388e3c',
  [ExpenseCategory.INSURANCE]: '#f57c00',
  [ExpenseCategory.PROPERTY_TAXES]: '#d32f2f',
  [ExpenseCategory.MANAGEMENT_FEES]: '#7b1fa2',
  [ExpenseCategory.LEGAL_PROFESSIONAL]: '#303f9f',
  [ExpenseCategory.MARKETING]: '#c2185b',
  [ExpenseCategory.OFFICE_SUPPLIES]: '#00796b',
  [ExpenseCategory.TRAVEL]: '#5d4037',
  [ExpenseCategory.EQUIPMENT]: '#455a64',
  [ExpenseCategory.REPAIRS]: '#e64a19',
  [ExpenseCategory.LANDSCAPING]: '#689f38',
  [ExpenseCategory.CLEANING]: '#0097a7',
  [ExpenseCategory.OTHER]: '#616161',
};

const CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  [ExpenseCategory.MAINTENANCE]: 'Maintenance',
  [ExpenseCategory.UTILITIES]: 'Utilities',
  [ExpenseCategory.INSURANCE]: 'Insurance',
  [ExpenseCategory.PROPERTY_TAXES]: 'Property Taxes',
  [ExpenseCategory.MANAGEMENT_FEES]: 'Management Fees',
  [ExpenseCategory.LEGAL_PROFESSIONAL]: 'Legal & Professional',
  [ExpenseCategory.MARKETING]: 'Marketing',
  [ExpenseCategory.OFFICE_SUPPLIES]: 'Office Supplies',
  [ExpenseCategory.TRAVEL]: 'Travel',
  [ExpenseCategory.EQUIPMENT]: 'Equipment',
  [ExpenseCategory.REPAIRS]: 'Repairs',
  [ExpenseCategory.LANDSCAPING]: 'Landscaping',
  [ExpenseCategory.CLEANING]: 'Cleaning',
  [ExpenseCategory.OTHER]: 'Other',
};

interface CustomTooltipProps {
  active?: boolean;
  payload?: any[];
  label?: string;
}

const CustomTooltip: React.FC<CustomTooltipProps> = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <Box
        sx={{
          bgcolor: 'background.paper',
          border: 1,
          borderColor: 'divider',
          borderRadius: 1,
          p: 2,
          boxShadow: 2,
        }}
      >
        <Typography variant="subtitle2" gutterBottom>
          {CATEGORY_LABELS[data.category as ExpenseCategory]}
        </Typography>
        <Typography variant="body2" color="primary">
          Amount: {formatCurrency(data.amount)}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Percentage: {formatPercentage(data.percentage)}
        </Typography>
      </Box>
    );
  }
  return null;
};

const ExpenseChart: React.FC<ExpenseChartProps> = ({
  data,
  chartType = 'pie',
  title,
  height = 300,
  showLegend = true,
  showTooltip = true,
}) => {
  const theme = useTheme();

  // Prepare data for charts
  const chartData = data.map(item => ({
    ...item,
    name: CATEGORY_LABELS[item.category],
    color: EXPENSE_CATEGORY_COLORS[item.category],
  }));

  const renderPieChart = () => (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Pie
          data={chartData}
          cx="50%"
          cy="50%"
          innerRadius={60}
          outerRadius={120}
          paddingAngle={2}
          dataKey="amount"
        >
          {chartData.map((entry, index) => (
            <Cell key={`cell-${index}`} fill={entry.color} />
          ))}
        </Pie>
        {showTooltip && <Tooltip content={<CustomTooltip />} />}
        {showLegend && (
          <Legend
            verticalAlign="bottom"
            height={36}
            iconType="circle"
            wrapperStyle={{
              paddingTop: '20px',
              fontSize: '12px',
            }}
            formatter={(value: string, entry: any) => (
              <span style={{ color: theme.palette.text.secondary }}>
                {value} ({formatPercentage(entry.payload.percentage)})
              </span>
            )}
          />
        )}
      </PieChart>
    </ResponsiveContainer>
  );

  const renderBarChart = () => (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={chartData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={theme.palette.divider} />
        <XAxis
          dataKey="name"
          tick={{ fontSize: 12, fill: theme.palette.text.secondary }}
          angle={-45}
          textAnchor="end"
          height={80}
        />
        <YAxis
          tick={{ fontSize: 12, fill: theme.palette.text.secondary }}
          tickFormatter={(value) => formatCurrency(value, { minimumFractionDigits: 0 })}
        />
        {showTooltip && <Tooltip content={<CustomTooltip />} />}
        <Bar dataKey="amount" radius={[4, 4, 0, 0]}>
          {chartData.map((entry, index) => (
            <Cell key={`cell-${index}`} fill={entry.color} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );

  if (!data || data.length === 0) {
    return (
      <Box
        display="flex"
        alignItems="center"
        justifyContent="center"
        height={height}
        bgcolor="background.default"
        borderRadius={1}
      >
        <Typography variant="body2" color="text.secondary">
          No expense data available
        </Typography>
      </Box>
    );
  }

  return (
    <Box>
      {title && (
        <Typography variant="h6" gutterBottom align="center" color="text.primary">
          {title}
        </Typography>
      )}
      
      {chartType === 'pie' ? renderPieChart() : renderBarChart()}

      {/* Summary Statistics */}
      <Box mt={2} display="flex" justifyContent="space-around" textAlign="center">
        <Box>
          <Typography variant="body2" color="text.secondary">
            Total Categories
          </Typography>
          <Typography variant="h6" color="primary">
            {data.length}
          </Typography>
        </Box>
        <Box>
          <Typography variant="body2" color="text.secondary">
            Total Amount
          </Typography>
          <Typography variant="h6" color="primary">
            {formatCurrency(data.reduce((sum, item) => sum + item.amount, 0))}
          </Typography>
        </Box>
        <Box>
          <Typography variant="body2" color="text.secondary">
            Top Category
          </Typography>
          <Typography variant="h6" color="primary" noWrap>
            {data.length > 0 ? CATEGORY_LABELS[data[0].category] : 'N/A'}
          </Typography>
        </Box>
      </Box>
    </Box>
  );
};

export default ExpenseChart;