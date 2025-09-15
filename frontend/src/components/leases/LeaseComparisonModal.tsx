// 🟢 WORKING: Lease comparison modal for side-by-side lease analysis

import React from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Box,
  Grid,
  Card,
  CardContent,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
  Chip,
  Avatar,
  Alert,
  Paper
} from '@mui/material';
import {
  Close,
  Delete,
  CompareArrows,
  TrendingUp,
  TrendingDown,
  Remove as TrendingFlat
} from '@mui/icons-material';
import { format, differenceInDays } from 'date-fns';

import { LeaseStatusBadge } from './LeaseStatusBadge';
import type { Lease } from '@/types';

interface LeaseComparisonModalProps {
  leases: Lease[];
  open: boolean;
  onClose: () => void;
  onRemoveLease: (leaseId: number) => void;
}

interface ComparisonRow {
  label: string;
  values: Array<{
    value: string | number | React.ReactNode;
    highlight?: 'high' | 'low' | 'neutral';
  }>;
  format?: 'currency' | 'date' | 'number' | 'text';
}

export const LeaseComparisonModal: React.FC<LeaseComparisonModalProps> = ({
  leases,
  open,
  onClose,
  onRemoveLease
}) => {
  if (leases.length === 0) {
    return (
      <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
        <DialogTitle>Lease Comparison</DialogTitle>
        <DialogContent>
          <Alert severity="info">
            No leases selected for comparison. Add leases to compare their terms and conditions.
          </Alert>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Close</Button>
        </DialogActions>
      </Dialog>
    );
  }

  // Helper function to format values
  const formatValue = (value: any, format?: ComparisonRow['format']): string => {
    if (value === null || value === undefined) return '-';
    
    switch (format) {
      case 'currency':
        return typeof value === 'number' ? `$${value.toLocaleString()}` : value.toString();
      case 'date':
        return typeof value === 'string' ? format(new Date(value), 'MMM d, yyyy') : value.toString();
      case 'number':
        return typeof value === 'number' ? value.toLocaleString() : value.toString();
      default:
        return value.toString();
    }
  };

  // Helper function to determine highlight color for rent comparison
  const getRentHighlight = (rent: number, allRents: number[]): 'high' | 'low' | 'neutral' => {
    const max = Math.max(...allRents);
    const min = Math.min(...allRents);
    
    if (allRents.length === 1) return 'neutral';
    if (rent === max) return 'high';
    if (rent === min) return 'low';
    return 'neutral';
  };

  // Helper function to get trend icon
  const getTrendIcon = (highlight?: 'high' | 'low' | 'neutral') => {
    switch (highlight) {
      case 'high': return <TrendingUp color="error" fontSize="small" />;
      case 'low': return <TrendingDown color="success" fontSize="small" />;
      default: return <TrendingFlat color="action" fontSize="small" />;
    }
  };

  // Prepare comparison data
  const allRents = leases.map(lease => lease.rent);
  const allDeposits = leases.map(lease => lease.deposit);
  
  const comparisonRows: ComparisonRow[] = [
    {
      label: 'Lease ID',
      values: leases.map(lease => ({ value: lease.id })),
      format: 'number'
    },
    {
      label: 'Status',
      values: leases.map(lease => ({ 
        value: <LeaseStatusBadge status={lease.status} size="small" />
      }))
    },
    {
      label: 'Property',
      values: leases.map(lease => ({ 
        value: lease.unit?.property?.name || 'N/A'
      }))
    },
    {
      label: 'Unit',
      values: leases.map(lease => ({ 
        value: lease.unit?.unitNumber || 'N/A'
      }))
    },
    {
      label: 'Unit Type',
      values: leases.map(lease => ({ 
        value: lease.unit ? `${lease.unit.bedrooms}br/${lease.unit.bathrooms}ba` : 'N/A'
      }))
    },
    {
      label: 'Square Footage',
      values: leases.map(lease => ({ 
        value: lease.unit?.squareFootage || 0
      })),
      format: 'number'
    },
    {
      label: 'Tenant',
      values: leases.map(lease => ({ 
        value: `${lease.tenant.firstName} ${lease.tenant.lastName}`
      }))
    },
    {
      label: 'Monthly Rent',
      values: leases.map(lease => ({ 
        value: lease.rent,
        highlight: getRentHighlight(lease.rent, allRents)
      })),
      format: 'currency'
    },
    {
      label: 'Security Deposit',
      values: leases.map(lease => ({ 
        value: lease.deposit,
        highlight: lease.deposit === Math.max(...allDeposits) ? 'high' : 
                  lease.deposit === Math.min(...allDeposits) ? 'low' : 'neutral'
      })),
      format: 'currency'
    },
    {
      label: 'Start Date',
      values: leases.map(lease => ({ 
        value: lease.startDate
      })),
      format: 'date'
    },
    {
      label: 'End Date',
      values: leases.map(lease => ({ 
        value: lease.endDate
      })),
      format: 'date'
    },
    {
      label: 'Lease Duration',
      values: leases.map(lease => ({ 
        value: `${lease.terms.duration} months`
      }))
    },
    {
      label: 'Days Remaining',
      values: leases.map(lease => {
        const days = differenceInDays(new Date(lease.endDate), new Date());
        return {
          value: days > 0 ? `${days} days` : 'Expired',
          highlight: days <= 0 ? 'high' : days <= 30 ? 'low' : 'neutral'
        };
      })
    },
    {
      label: 'Renewal Option',
      values: leases.map(lease => ({ 
        value: lease.terms.renewalOption ? 'Available' : 'Not Available'
      }))
    },
    {
      label: 'Pet Policy',
      values: leases.map(lease => ({ 
        value: lease.terms.petPolicy.allowed ? 'Pets Allowed' : 'No Pets'
      }))
    },
    {
      label: 'Late Fee',
      values: leases.map(lease => ({ 
        value: `$${lease.terms.lateFeeAmount} (${lease.terms.lateFeePortion}%)`
      }))
    },
    {
      label: 'Total Value',
      values: leases.map(lease => {
        const total = lease.rent * lease.terms.duration;
        const allTotals = leases.map(l => l.rent * l.terms.duration);
        return {
          value: total,
          highlight: total === Math.max(...allTotals) ? 'high' : 
                    total === Math.min(...allTotals) ? 'low' : 'neutral'
        };
      }),
      format: 'currency'
    }
  ];

  return (
    <Dialog 
      open={open} 
      onClose={onClose} 
      maxWidth="xl" 
      fullWidth
      PaperProps={{
        sx: { height: '90vh' }
      }}
    >
      <DialogTitle sx={{ pb: 1 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center">
          <Box display="flex" alignItems="center" gap={2}>
            <CompareArrows color="primary" />
            <Box>
              <Typography variant="h6" component="div">
                Lease Comparison
              </Typography>
              <Typography variant="body2" color="textSecondary">
                Comparing {leases.length} lease{leases.length !== 1 ? 's' : ''}
              </Typography>
            </Box>
          </Box>
          <IconButton onClick={onClose} size="small">
            <Close />
          </IconButton>
        </Box>
      </DialogTitle>

      <DialogContent dividers sx={{ p: 0 }}>
        {/* Lease Headers */}
        <Box p={3} pb={0}>
          <Grid container spacing={2}>
            {leases.map((lease) => (
              <Grid item xs={12 / leases.length} key={lease.id}>
                <Card variant="outlined">
                  <CardContent sx={{ pb: '16px !important' }}>
                    <Box display="flex" justifyContent="space-between" alignItems="flex-start" mb={2}>
                      <Box>
                        <Typography variant="h6">
                          Lease #{lease.id}
                        </Typography>
                        <Typography variant="body2" color="textSecondary">
                          {lease.unit?.property?.name}
                        </Typography>
                      </Box>
                      <IconButton 
                        size="small"
                        onClick={() => onRemoveLease(lease.id)}
                        sx={{ color: 'error.main' }}
                      >
                        <Delete fontSize="small" />
                      </IconButton>
                    </Box>
                    
                    <Box display="flex" alignItems="center" gap={1} mb={2}>
                      <Avatar size="small">
                        {lease.tenant.firstName.charAt(0)}{lease.tenant.lastName.charAt(0)}
                      </Avatar>
                      <Box>
                        <Typography variant="body2" fontWeight="medium">
                          {lease.tenant.firstName} {lease.tenant.lastName}
                        </Typography>
                      </Box>
                    </Box>
                    
                    <LeaseStatusBadge status={lease.status} size="small" />
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        </Box>

        {/* Comparison Table */}
        <Box px={3}>
          <TableContainer component={Paper} variant="outlined">
            <Table stickyHeader size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 'bold', bgcolor: 'grey.50' }}>
                    Attribute
                  </TableCell>
                  {leases.map((lease, index) => (
                    <TableCell 
                      key={lease.id} 
                      align="center" 
                      sx={{ fontWeight: 'bold', bgcolor: 'grey.50' }}
                    >
                      Lease #{lease.id}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {comparisonRows.map((row, rowIndex) => (
                  <TableRow key={rowIndex} hover>
                    <TableCell 
                      component="th" 
                      scope="row"
                      sx={{ fontWeight: 'medium', bgcolor: 'grey.50' }}
                    >
                      {row.label}
                    </TableCell>
                    {row.values.map((cellData, cellIndex) => (
                      <TableCell key={cellIndex} align="center">
                        <Box 
                          display="flex" 
                          alignItems="center" 
                          justifyContent="center"
                          gap={1}
                          sx={{
                            color: cellData.highlight === 'high' ? 'error.main' :
                                   cellData.highlight === 'low' ? 'success.main' : 'inherit',
                            fontWeight: cellData.highlight !== 'neutral' ? 'medium' : 'normal'
                          }}
                        >
                          {React.isValidElement(cellData.value) 
                            ? cellData.value 
                            : formatValue(cellData.value, row.format)
                          }
                          {cellData.highlight && cellData.highlight !== 'neutral' && row.format === 'currency' && (
                            getTrendIcon(cellData.highlight)
                          )}
                        </Box>
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>

        {/* Summary Analysis */}
        <Box p={3} pt={2}>
          <Typography variant="h6" gutterBottom>
            Quick Analysis
          </Typography>
          
          <Grid container spacing={2}>
            <Grid item xs={12} md={4}>
              <Alert severity="info" icon={<TrendingUp />}>
                <Typography variant="body2" fontWeight="medium">
                  Highest Rent: ${Math.max(...allRents).toLocaleString()}/month
                </Typography>
              </Alert>
            </Grid>
            
            <Grid item xs={12} md={4}>
              <Alert severity="success" icon={<TrendingDown />}>
                <Typography variant="body2" fontWeight="medium">
                  Lowest Rent: ${Math.min(...allRents).toLocaleString()}/month
                </Typography>
              </Alert>
            </Grid>
            
            <Grid item xs={12} md={4}>
              <Alert severity="warning">
                <Typography variant="body2" fontWeight="medium">
                  Rent Difference: ${(Math.max(...allRents) - Math.min(...allRents)).toLocaleString()}/month
                </Typography>
              </Alert>
            </Grid>
          </Grid>
        </Box>
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose}>Close</Button>
        <Button variant="outlined" onClick={() => window.print()}>
          Print Comparison
        </Button>
      </DialogActions>
    </Dialog>
  );
};