/**
 * 🟢 WORKING: CostBreakdown component for displaying work order cost analysis
 * Shows detailed breakdown of labor, materials, and other costs with variance tracking
 */

import React from 'react';
import {
  Card,
  CardContent,
  CardHeader,
  Typography,
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Divider,
  Paper,
  LinearProgress,
  Alert,
  IconButton,
  Collapse
} from '@mui/material';
import {
  ExpandMore,
  ExpandLess,
  TrendingUp,
  TrendingDown,
  Remove as TrendingFlat,
  AttachMoney,
  Build,
  AccessTime,
  ShoppingCart
} from '@mui/icons-material';
import { WorkOrder, WorkOrderPart, LaborEntry } from '../../types/maintenance.types';

interface CostBreakdownData {
  labor: {
    estimated: number;
    actual: number;
    entries: LaborEntry[];
  };
  parts: {
    estimated: number;
    actual: number;
    entries: WorkOrderPart[];
  };
  other: {
    estimated: number;
    actual: number;
    description?: string;
  };
  total: {
    estimated: number;
    actual: number;
    variance: number;
    variancePercentage: number;
  };
}

interface CostBreakdownProps {
  workOrder: WorkOrder;
  costData?: CostBreakdownData;
  onUpdate?: () => void;
  expanded?: boolean;
  showVariance?: boolean;
  currency?: string;
}

const CostBreakdown: React.FC<CostBreakdownProps> = ({
  workOrder,
  costData,
  onUpdate,
  expanded = true,
  showVariance = true,
  currency = 'USD'
}) => {
  const [isExpanded, setIsExpanded] = React.useState(expanded);
  const [showDetails, setShowDetails] = React.useState(false);

  // Default cost data if not provided
  const defaultCostData: CostBreakdownData = {
    labor: {
      estimated: 0,
      actual: 0,
      entries: []
    },
    parts: {
      estimated: 0,
      actual: 0,
      entries: []
    },
    other: {
      estimated: 0,
      actual: 0
    },
    total: {
      estimated: workOrder.estimated_cost || 0,
      actual: workOrder.actual_cost || 0,
      variance: (workOrder.actual_cost || 0) - (workOrder.estimated_cost || 0),
      variancePercentage: workOrder.estimated_cost 
        ? (((workOrder.actual_cost || 0) - workOrder.estimated_cost) / workOrder.estimated_cost) * 100
        : 0
    }
  };

  const data = costData || defaultCostData;

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 2
    }).format(amount);
  };

  const getVarianceIcon = (variance: number) => {
    if (variance > 0) return <TrendingUp color="error" />;
    if (variance < 0) return <TrendingDown color="success" />;
    return <TrendingFlat color="action" />;
  };

  const getVarianceColor = (variance: number) => {
    if (Math.abs(variance) < 0.05) return 'success'; // Within 5%
    if (Math.abs(variance) < 0.15) return 'warning'; // Within 15%
    return 'error'; // Over 15%
  };

  const getBudgetUtilization = () => {
    if (!data.total.estimated) return 0;
    return Math.min((data.total.actual / data.total.estimated) * 100, 100);
  };

  return (
    <Card>
      <CardHeader
        title="Cost Breakdown"
        action={
          <IconButton onClick={() => setIsExpanded(!isExpanded)}>
            {isExpanded ? <ExpandLess /> : <ExpandMore />}
          </IconButton>
        }
        sx={{ pb: 1 }}
      />

      <Collapse in={isExpanded}>
        <CardContent>
          {/* Summary */}
          <Box sx={{ mb: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="h6" color="primary">
                Total Cost
              </Typography>
              <Box sx={{ textAlign: 'right' }}>
                <Typography variant="h5" sx={{ fontWeight: 600 }}>
                  {formatCurrency(data.total.actual || data.total.estimated)}
                </Typography>
                {data.total.estimated > 0 && showVariance && (
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, justifyContent: 'flex-end' }}>
                    {getVarianceIcon(data.total.variance)}
                    <Typography variant="body2" color={data.total.variance >= 0 ? 'error.main' : 'success.main'}>
                      {data.total.variance >= 0 ? '+' : ''}{formatCurrency(data.total.variance)}
                      {' '}({data.total.variancePercentage >= 0 ? '+' : ''}{data.total.variancePercentage.toFixed(1)}%)
                    </Typography>
                  </Box>
                )}
              </Box>
            </Box>

            {/* Budget Utilization */}
            {data.total.estimated > 0 && (
              <Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                  <Typography variant="body2" color="text.secondary">
                    Budget Utilization
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {getBudgetUtilization().toFixed(1)}%
                  </Typography>
                </Box>
                <LinearProgress
                  variant="determinate"
                  value={getBudgetUtilization()}
                  color={getVarianceColor(data.total.variancePercentage / 100)}
                  sx={{ height: 8, borderRadius: 4 }}
                />
              </Box>
            )}
          </Box>

          {/* Variance Alert */}
          {showVariance && Math.abs(data.total.variancePercentage) > 15 && (
            <Alert 
              severity={data.total.variance > 0 ? 'error' : 'success'}
              sx={{ mb: 2 }}
            >
              <Typography variant="body2">
                {data.total.variance > 0 
                  ? `Project is over budget by ${formatCurrency(Math.abs(data.total.variance))} (${Math.abs(data.total.variancePercentage).toFixed(1)}%)`
                  : `Project is under budget by ${formatCurrency(Math.abs(data.total.variance))} (${Math.abs(data.total.variancePercentage).toFixed(1)}%)`
                }
              </Typography>
            </Alert>
          )}

          {/* Cost Categories */}
          <Box sx={{ mb: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                Cost Categories
              </Typography>
              <IconButton size="small" onClick={() => setShowDetails(!showDetails)}>
                {showDetails ? <ExpandLess /> : <ExpandMore />}
              </IconButton>
            </Box>

            {/* Category Summary */}
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 2, mb: 2 }}>
              <Paper variant="outlined" sx={{ p: 2, textAlign: 'center' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 1 }}>
                  <AccessTime color="primary" sx={{ mr: 1 }} />
                  <Typography variant="subtitle2">Labor</Typography>
                </Box>
                <Typography variant="h6" color="primary">
                  {formatCurrency(data.labor.actual || data.labor.estimated)}
                </Typography>
                {showVariance && data.labor.estimated > 0 && (
                  <Typography variant="caption" color="text.secondary">
                    vs {formatCurrency(data.labor.estimated)} est.
                  </Typography>
                )}
              </Paper>

              <Paper variant="outlined" sx={{ p: 2, textAlign: 'center' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 1 }}>
                  <Build color="secondary" sx={{ mr: 1 }} />
                  <Typography variant="subtitle2">Parts</Typography>
                </Box>
                <Typography variant="h6" color="secondary">
                  {formatCurrency(data.parts.actual || data.parts.estimated)}
                </Typography>
                {showVariance && data.parts.estimated > 0 && (
                  <Typography variant="caption" color="text.secondary">
                    vs {formatCurrency(data.parts.estimated)} est.
                  </Typography>
                )}
              </Paper>

              <Paper variant="outlined" sx={{ p: 2, textAlign: 'center' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 1 }}>
                  <ShoppingCart color="info" sx={{ mr: 1 }} />
                  <Typography variant="subtitle2">Other</Typography>
                </Box>
                <Typography variant="h6" color="info">
                  {formatCurrency(data.other.actual || data.other.estimated)}
                </Typography>
                {showVariance && data.other.estimated > 0 && (
                  <Typography variant="caption" color="text.secondary">
                    vs {formatCurrency(data.other.estimated)} est.
                  </Typography>
                )}
              </Paper>
            </Box>

            {/* Detailed Breakdown */}
            <Collapse in={showDetails}>
              <Box sx={{ mt: 2 }}>
                {/* Labor Details */}
                {data.labor.entries.length > 0 && (
                  <>
                    <Typography variant="subtitle2" sx={{ mb: 1 }}>
                      Labor Details
                    </Typography>
                    <TableContainer component={Paper} variant="outlined" sx={{ mb: 2 }}>
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell>Technician</TableCell>
                            <TableCell align="right">Hours</TableCell>
                            <TableCell align="right">Rate</TableCell>
                            <TableCell align="right">Total</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {data.labor.entries.map((entry) => (
                            <TableRow key={entry.id}>
                              <TableCell>
                                {entry.technician.first_name} {entry.technician.last_name}
                              </TableCell>
                              <TableCell align="right">{entry.hours.toFixed(2)}</TableCell>
                              <TableCell align="right">{formatCurrency(entry.hourly_rate)}</TableCell>
                              <TableCell align="right">{formatCurrency(entry.total_cost)}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  </>
                )}

                {/* Parts Details */}
                {data.parts.entries.length > 0 && (
                  <>
                    <Typography variant="subtitle2" sx={{ mb: 1 }}>
                      Parts & Materials
                    </Typography>
                    <TableContainer component={Paper} variant="outlined" sx={{ mb: 2 }}>
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell>Part</TableCell>
                            <TableCell>Part Number</TableCell>
                            <TableCell align="right">Qty</TableCell>
                            <TableCell align="right">Unit Cost</TableCell>
                            <TableCell align="right">Total</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {data.parts.entries.map((part) => (
                            <TableRow key={part.id}>
                              <TableCell>{part.part_name}</TableCell>
                              <TableCell>{part.part_number || '-'}</TableCell>
                              <TableCell align="right">{part.quantity}</TableCell>
                              <TableCell align="right">{formatCurrency(part.unit_cost)}</TableCell>
                              <TableCell align="right">{formatCurrency(part.total_cost)}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  </>
                )}
              </Box>
            </Collapse>
          </Box>

          {/* Cost Comparison */}
          {showVariance && (data.total.estimated > 0 || data.total.actual > 0) && (
            <>
              <Divider sx={{ my: 2 }} />
              <Box>
                <Typography variant="subtitle1" sx={{ mb: 2, fontWeight: 600 }}>
                  Estimated vs Actual
                </Typography>
                <TableContainer component={Paper} variant="outlined">
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Category</TableCell>
                        <TableCell align="right">Estimated</TableCell>
                        <TableCell align="right">Actual</TableCell>
                        <TableCell align="right">Variance</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      <TableRow>
                        <TableCell>Labor</TableCell>
                        <TableCell align="right">{formatCurrency(data.labor.estimated)}</TableCell>
                        <TableCell align="right">{formatCurrency(data.labor.actual)}</TableCell>
                        <TableCell align="right">
                          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 0.5 }}>
                            {getVarianceIcon(data.labor.actual - data.labor.estimated)}
                            {formatCurrency(data.labor.actual - data.labor.estimated)}
                          </Box>
                        </TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Parts</TableCell>
                        <TableCell align="right">{formatCurrency(data.parts.estimated)}</TableCell>
                        <TableCell align="right">{formatCurrency(data.parts.actual)}</TableCell>
                        <TableCell align="right">
                          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 0.5 }}>
                            {getVarianceIcon(data.parts.actual - data.parts.estimated)}
                            {formatCurrency(data.parts.actual - data.parts.estimated)}
                          </Box>
                        </TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Other</TableCell>
                        <TableCell align="right">{formatCurrency(data.other.estimated)}</TableCell>
                        <TableCell align="right">{formatCurrency(data.other.actual)}</TableCell>
                        <TableCell align="right">
                          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 0.5 }}>
                            {getVarianceIcon(data.other.actual - data.other.estimated)}
                            {formatCurrency(data.other.actual - data.other.estimated)}
                          </Box>
                        </TableCell>
                      </TableRow>
                      <TableRow sx={{ backgroundColor: 'grey.50' }}>
                        <TableCell sx={{ fontWeight: 600 }}>Total</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 600 }}>
                          {formatCurrency(data.total.estimated)}
                        </TableCell>
                        <TableCell align="right" sx={{ fontWeight: 600 }}>
                          {formatCurrency(data.total.actual)}
                        </TableCell>
                        <TableCell align="right">
                          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 0.5 }}>
                            {getVarianceIcon(data.total.variance)}
                            <Typography
                              sx={{ 
                                fontWeight: 600,
                                color: data.total.variance >= 0 ? 'error.main' : 'success.main'
                              }}
                            >
                              {formatCurrency(data.total.variance)}
                            </Typography>
                          </Box>
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </TableContainer>
              </Box>
            </>
          )}
        </CardContent>
      </Collapse>
    </Card>
  );
};

export default CostBreakdown;