// 🟢 WORKING: Budget progress bar component
import React from 'react';
import {
  Box,
  Typography,
  LinearProgress,
  Tooltip,
  Chip
} from '@mui/material';
import {
  TrendingUp as TrendingUpIcon,
  TrendingDown as TrendingDownIcon,
  Warning as WarningIcon
} from '@mui/icons-material';
import { BudgetCategory } from '@/types/financial.types';
import { formatCurrency, formatPercentage } from '@/utils/format';

interface BudgetProgressBarProps {
  category: BudgetCategory;
  showDetails?: boolean;
  height?: number;
  showWarnings?: boolean;
  compact?: boolean;
}

const BudgetProgressBar: React.FC<BudgetProgressBarProps> = ({
  category,
  showDetails = true,
  height = 8,
  showWarnings = true,
  compact = false,
}) => {
  const utilizationPercentage = category.budgeted_amount > 0 
    ? (category.actual_amount / category.budgeted_amount) * 100 
    : 0;

  const remainingBudget = category.budgeted_amount - category.actual_amount;
  const isOverBudget = utilizationPercentage > 100;
  const isNearLimit = utilizationPercentage > 80 && !isOverBudget;

  // Determine color based on utilization
  const getProgressColor = (): 'primary' | 'warning' | 'error' | 'success' => {
    if (isOverBudget) return 'error';
    if (isNearLimit) return 'warning';
    if (utilizationPercentage > 60) return 'primary';
    return 'success';
  };

  const getVarianceColor = () => {
    if (category.variance > 0) return 'error.main';
    if (category.variance < 0) return 'success.main';
    return 'text.secondary';
  };

  const getVarianceIcon = () => {
    if (category.variance > 0) return <TrendingUpIcon fontSize="small" />;
    if (category.variance < 0) return <TrendingDownIcon fontSize="small" />;
    return null;
  };

  if (compact) {
    return (
      <Box>
        <Box display="flex" alignItems="center" justifyContent="space-between" mb={1}>
          <Typography variant="body2" fontWeight="medium">
            {category.name}
          </Typography>
          <Box display="flex" alignItems="center" gap={1}>
            <Typography variant="body2" color="text.secondary">
              {formatCurrency(category.actual_amount)} / {formatCurrency(category.budgeted_amount)}
            </Typography>
            {showWarnings && (isOverBudget || isNearLimit) && (
              <Tooltip title={isOverBudget ? 'Over budget' : 'Near budget limit'}>
                <WarningIcon 
                  fontSize="small" 
                  color={isOverBudget ? 'error' : 'warning'} 
                />
              </Tooltip>
            )}
          </Box>
        </Box>
        <LinearProgress
          variant="determinate"
          value={Math.min(utilizationPercentage, 100)}
          color={getProgressColor()}
          sx={{ height, borderRadius: height / 2 }}
        />
      </Box>
    );
  }

  return (
    <Box>
      {/* Header */}
      <Box display="flex" alignItems="center" justifyContent="space-between" mb={1}>
        <Box display="flex" alignItems="center" gap={1}>
          <Typography variant="subtitle1" fontWeight="bold">
            {category.name}
          </Typography>
          {showWarnings && (isOverBudget || isNearLimit) && (
            <Tooltip title={isOverBudget ? 'Over budget' : 'Near budget limit'}>
              <WarningIcon 
                fontSize="small" 
                color={isOverBudget ? 'error' : 'warning'} 
              />
            </Tooltip>
          )}
        </Box>

        <Chip
          label={`${formatPercentage(utilizationPercentage)}`}
          size="small"
          color={getProgressColor()}
          variant={isOverBudget ? 'filled' : 'outlined'}
        />
      </Box>

      {/* Progress Bar */}
      <Box mb={showDetails ? 2 : 1}>
        <LinearProgress
          variant="determinate"
          value={Math.min(utilizationPercentage, 100)}
          color={getProgressColor()}
          sx={{ 
            height, 
            borderRadius: height / 2,
            '& .MuiLinearProgress-bar': {
              borderRadius: height / 2,
            }
          }}
        />
        {isOverBudget && (
          <LinearProgress
            variant="determinate"
            value={100}
            color="error"
            sx={{ 
              height: height / 2, 
              borderRadius: height / 4,
              mt: 0.5,
              opacity: 0.5,
            }}
          />
        )}
      </Box>

      {showDetails && (
        <Box>
          {/* Budget Details */}
          <Box display="flex" justifyContent="space-between" mb={1}>
            <Box>
              <Typography variant="body2" color="text.secondary">
                Actual Spend
              </Typography>
              <Typography variant="body1" fontWeight="medium">
                {formatCurrency(category.actual_amount)}
              </Typography>
            </Box>
            
            <Box textAlign="right">
              <Typography variant="body2" color="text.secondary">
                Budgeted
              </Typography>
              <Typography variant="body1" fontWeight="medium">
                {formatCurrency(category.budgeted_amount)}
              </Typography>
            </Box>
          </Box>

          {/* Remaining/Overage */}
          <Box display="flex" justifyContent="space-between" mb={1}>
            <Box>
              <Typography variant="body2" color="text.secondary">
                {remainingBudget >= 0 ? 'Remaining' : 'Over Budget'}
              </Typography>
              <Typography 
                variant="body1" 
                fontWeight="medium"
                color={remainingBudget >= 0 ? 'success.main' : 'error.main'}
              >
                {formatCurrency(Math.abs(remainingBudget))}
              </Typography>
            </Box>

            {/* Variance */}
            {category.variance !== 0 && (
              <Box textAlign="right">
                <Typography variant="body2" color="text.secondary">
                  Variance
                </Typography>
                <Box display="flex" alignItems="center" justifyContent="flex-end">
                  {getVarianceIcon()}
                  <Typography
                    variant="body1"
                    fontWeight="medium"
                    color={getVarianceColor()}
                    ml={0.5}
                  >
                    {category.variance > 0 ? '+' : ''}{formatCurrency(category.variance)}
                  </Typography>
                </Box>
                <Typography variant="caption" color={getVarianceColor()}>
                  ({category.variance_percentage > 0 ? '+' : ''}{formatPercentage(category.variance_percentage)})
                </Typography>
              </Box>
            )}
          </Box>

          {/* Status Messages */}
          {isOverBudget && (
            <Box 
              p={1} 
              bgcolor="error.light" 
              borderRadius={1} 
              mb={1}
              sx={{ backgroundColor: 'error.light', color: 'error.contrastText' }}
            >
              <Typography variant="caption" fontWeight="medium">
                Budget exceeded by {formatCurrency(Math.abs(remainingBudget))}
              </Typography>
            </Box>
          )}

          {isNearLimit && !isOverBudget && (
            <Box 
              p={1} 
              bgcolor="warning.light" 
              borderRadius={1}
              sx={{ backgroundColor: 'warning.light', color: 'warning.contrastText' }}
            >
              <Typography variant="caption" fontWeight="medium">
                Approaching budget limit - {formatCurrency(remainingBudget)} remaining
              </Typography>
            </Box>
          )}
        </Box>
      )}
    </Box>
  );
};

export default BudgetProgressBar;