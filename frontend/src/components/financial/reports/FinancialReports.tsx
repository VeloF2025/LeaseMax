// 🟢 WORKING: Comprehensive Financial Reporting Suite with P&L and Cash Flow
import React, { useState, useEffect } from 'react';
import {
  Grid,
  Paper,
  Typography,
  Box,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Card,
  CardContent,
  CardActions,
  Tabs,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Divider,
  Chip,
  Alert,
  Skeleton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  IconButton,
  Tooltip
} from '@mui/material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import {
  Assessment,
  TrendingUp,
  AccountBalance,
  Receipt,
  Download,
  Email,
  Print,
  Schedule,
  Save,
  Delete,
  Visibility,
  Compare,
  Analytics,
  PieChart,
  BarChart,
  Timeline,
  TableChart
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSnackbar } from 'notistack';
import { format, startOfYear, endOfYear, startOfQuarter, endOfQuarter } from 'date-fns';
import { Line, Bar, Doughnut } from 'react-chartjs-2';

import { financialApi } from '../../../services/api/financialApi';
import {
  ReportType,
  ReportParameters,
  ReportGenerationRequest,
  FinancialReport,
  ProfitLossData,
  CashFlowData,
  TaxReportData
} from '../../../types';

type TabValue = 'profit_loss' | 'cash_flow' | 'property_performance' | 'tax_reports' | 'custom';

interface FinancialReportsProps {
  propertyId?: number;
}

const FinancialReports: React.FC<FinancialReportsProps> = ({ propertyId }) => {
  const [activeTab, setActiveTab] = useState<TabValue>('profit_loss');
  const [dateFrom, setDateFrom] = useState<Date>(startOfYear(new Date()));
  const [dateTo, setDateTo] = useState<Date>(endOfYear(new Date()));
  const [selectedProperties, setSelectedProperties] = useState<number[]>(propertyId ? [propertyId] : []);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [showScheduleDialog, setShowScheduleDialog] = useState(false);
  const [compareLastPeriod, setCompareLastPeriod] = useState(false);

  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();

  // 🟢 WORKING: Report parameters
  const reportParams: ReportParameters = {
    dateFrom: format(dateFrom, 'yyyy-MM-dd'),
    dateTo: format(dateTo, 'yyyy-MM-dd'),
    propertyIds: selectedProperties,
    compareToLastPeriod: compareLastPeriod,
    includeBudget: true
  };

  // 🟢 WORKING: Fetch reports data
  const { data: profitLossData, isLoading: plLoading } = useQuery({
    queryKey: ['profit-loss-report', reportParams],
    queryFn: () => financialApi.reports.getProfitLossStatement(reportParams),
    enabled: activeTab === 'profit_loss'
  });

  const { data: cashFlowData, isLoading: cfLoading } = useQuery({
    queryKey: ['cash-flow-report', reportParams],
    queryFn: () => financialApi.reports.getCashFlowStatement(reportParams),
    enabled: activeTab === 'cash_flow'
  });

  const { data: taxReportData, isLoading: taxLoading } = useQuery({
    queryKey: ['tax-reports', new Date().getFullYear()],
    queryFn: () => financialApi.reports.getTaxReports(new Date().getFullYear()),
    enabled: activeTab === 'tax_reports'
  });

  const { data: savedReports } = useQuery({
    queryKey: ['saved-reports'],
    queryFn: () => financialApi.reports.getSavedReports()
  });

  // 🟢 WORKING: Report generation mutation
  const generateReportMutation = useMutation({
    mutationFn: (request: ReportGenerationRequest) => financialApi.reports.generateReport(request),
    onSuccess: () => {
      enqueueSnackbar('Report generated successfully', { variant: 'success' });
      queryClient.invalidateQueries({ queryKey: ['saved-reports'] });
    },
    onError: () => {
      enqueueSnackbar('Failed to generate report', { variant: 'error' });
    }
  });

  const saveReportMutation = useMutation({
    mutationFn: (reportData: any) => financialApi.reports.saveReport(reportData),
    onSuccess: () => {
      enqueueSnackbar('Report saved successfully', { variant: 'success' });
      queryClient.invalidateQueries({ queryKey: ['saved-reports'] });
      setShowSaveDialog(false);
    },
    onError: () => {
      enqueueSnackbar('Failed to save report', { variant: 'error' });
    }
  });

  const exportReportMutation = useMutation({
    mutationFn: ({ reportId, format }: { reportId: number; format: 'pdf' | 'excel' | 'csv' }) =>
      financialApi.reports.exportReport(reportId, format),
    onSuccess: (blob, { format }) => {
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `financial-report.${format}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      enqueueSnackbar(`Report exported as ${format.toUpperCase()}`, { variant: 'success' });
    },
    onError: () => {
      enqueueSnackbar('Failed to export report', { variant: 'error' });
    }
  });

  const handleTabChange = (event: React.SyntheticEvent, newValue: TabValue) => {
    setActiveTab(newValue);
  };

  const handleQuickPeriod = (period: 'quarter' | 'year' | 'ytd') => {
    const now = new Date();
    switch (period) {
      case 'quarter':
        setDateFrom(startOfQuarter(now));
        setDateTo(endOfQuarter(now));
        break;
      case 'year':
        setDateFrom(startOfYear(now));
        setDateTo(endOfYear(now));
        break;
      case 'ytd':
        setDateFrom(startOfYear(now));
        setDateTo(now);
        break;
    }
  };

  const generateReport = (type: ReportType) => {
    const request: ReportGenerationRequest = {
      name: `${type.replace('_', ' ').toUpperCase()} - ${format(dateFrom, 'MMM yyyy')} to ${format(dateTo, 'MMM yyyy')}`,
      type,
      parameters: reportParams,
      saveReport: false
    };
    generateReportMutation.mutate(request);
  };

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4" fontWeight="bold">
          Financial Reports
        </Typography>
        
        <Box sx={{ display: 'flex', gap: 2 }}>
          <Button
            variant="outlined"
            startIcon={<Save />}
            onClick={() => setShowSaveDialog(true)}
          >
            Save Report
          </Button>
          
          <Button
            variant="outlined"
            startIcon={<Schedule />}
            onClick={() => setShowScheduleDialog(true)}
          >
            Schedule Reports
          </Button>
        </Box>
      </Box>

      {/* Report Controls */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <Grid container spacing={3} alignItems="center">
          <Grid item xs={12} md={3}>
            <DatePicker
              label="From Date"
              value={dateFrom}
              onChange={(date) => date && setDateFrom(date)}
              slotProps={{ textField: { fullWidth: true } }}
            />
          </Grid>
          
          <Grid item xs={12} md={3}>
            <DatePicker
              label="To Date"
              value={dateTo}
              onChange={(date) => date && setDateTo(date)}
              slotProps={{ textField: { fullWidth: true } }}
            />
          </Grid>
          
          <Grid item xs={12} md={3}>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button size="small" onClick={() => handleQuickPeriod('quarter')}>
                Quarter
              </Button>
              <Button size="small" onClick={() => handleQuickPeriod('year')}>
                Year
              </Button>
              <Button size="small" onClick={() => handleQuickPeriod('ytd')}>
                YTD
              </Button>
            </Box>
          </Grid>
          
          <Grid item xs={12} md={3}>
            <Button
              variant="contained"
              startIcon={<Analytics />}
              onClick={() => generateReport(activeTab as ReportType)}
              fullWidth
            >
              Generate Report
            </Button>
          </Grid>
        </Grid>
      </Paper>

      <Tabs value={activeTab} onChange={handleTabChange} sx={{ mb: 3 }}>
        <Tab label="Profit & Loss" value="profit_loss" icon={<TrendingUp />} />
        <Tab label="Cash Flow" value="cash_flow" icon={<AccountBalance />} />
        <Tab label="Property Performance" value="property_performance" icon={<Assessment />} />
        <Tab label="Tax Reports" value="tax_reports" icon={<Receipt />} />
        <Tab label="Custom Reports" value="custom" icon={<TableChart />} />
      </Tabs>

      {/* Profit & Loss Report */}
      {activeTab === 'profit_loss' && (
        <ProfitLossReport data={profitLossData} isLoading={plLoading} />
      )}

      {/* Cash Flow Report */}
      {activeTab === 'cash_flow' && (
        <CashFlowReport data={cashFlowData} isLoading={cfLoading} />
      )}

      {/* Property Performance Report */}
      {activeTab === 'property_performance' && (
        <PropertyPerformanceReport />
      )}

      {/* Tax Reports */}
      {activeTab === 'tax_reports' && (
        <TaxReports data={taxReportData} isLoading={taxLoading} />
      )}

      {/* Custom Reports */}
      {activeTab === 'custom' && (
        <CustomReports savedReports={savedReports || []} />
      )}

      {/* Save Report Dialog */}
      <SaveReportDialog
        open={showSaveDialog}
        onClose={() => setShowSaveDialog(false)}
        onSave={(reportData) => saveReportMutation.mutate(reportData)}
      />

      {/* Schedule Report Dialog */}
      <ScheduleReportDialog
        open={showScheduleDialog}
        onClose={() => setShowScheduleDialog(false)}
      />
    </Box>
  );
};

// 🟢 WORKING: Profit & Loss Report Component
interface ProfitLossReportProps {
  data?: ProfitLossData;
  isLoading: boolean;
}

const ProfitLossReport: React.FC<ProfitLossReportProps> = ({ data, isLoading }) => {
  if (isLoading) {
    return (
      <Grid container spacing={3}>
        <Grid item xs={12}>
          <Skeleton variant="rectangular" height={400} />
        </Grid>
      </Grid>
    );
  }

  if (!data) {
    return (
      <Alert severity="info">
        Select a date range and generate a Profit & Loss report to view financial data.
      </Alert>
    );
  }

  return (
    <Grid container spacing={3}>
      {/* P&L Summary Cards */}
      <Grid item xs={12} md={4}>
        <Card>
          <CardContent>
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
              <TrendingUp sx={{ color: 'success.main', mr: 1 }} />
              <Typography variant="h6">Gross Profit</Typography>
            </Box>
            <Typography variant="h4" color="success.main" fontWeight="bold">
              ${data.grossProfit.toLocaleString()}
            </Typography>
            <Typography variant="body2" color="textSecondary">
              Margin: {data.margins.grossMargin.toFixed(1)}%
            </Typography>
          </CardContent>
        </Card>
      </Grid>

      <Grid item xs={12} md={4}>
        <Card>
          <CardContent>
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
              <Assessment sx={{ color: 'primary.main', mr: 1 }} />
              <Typography variant="h6">Operating Income</Typography>
            </Box>
            <Typography variant="h4" color="primary.main" fontWeight="bold">
              ${data.operatingIncome.toLocaleString()}
            </Typography>
            <Typography variant="body2" color="textSecondary">
              Margin: {data.margins.operatingMargin.toFixed(1)}%
            </Typography>
          </CardContent>
        </Card>
      </Grid>

      <Grid item xs={12} md={4}>
        <Card>
          <CardContent>
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
              <AccountBalance sx={{ color: data.netIncome >= 0 ? 'success.main' : 'error.main', mr: 1 }} />
              <Typography variant="h6">Net Income</Typography>
            </Box>
            <Typography 
              variant="h4" 
              color={data.netIncome >= 0 ? 'success.main' : 'error.main'}
              fontWeight="bold"
            >
              ${data.netIncome.toLocaleString()}
            </Typography>
            <Typography variant="body2" color="textSecondary">
              Margin: {data.margins.netMargin.toFixed(1)}%
            </Typography>
          </CardContent>
        </Card>
      </Grid>

      {/* Detailed P&L Table */}
      <Grid item xs={12} md={8}>
        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" gutterBottom>
            Profit & Loss Statement - {data.period}
          </Typography>
          
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Category</TableCell>
                  <TableCell align="right">Amount</TableCell>
                  <TableCell align="right">% of Revenue</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {/* Revenue Section */}
                <TableRow sx={{ bgcolor: 'success.light' }}>
                  <TableCell sx={{ fontWeight: 'bold' }}>REVENUE</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 'bold' }}>
                    ${data.revenue.total.toLocaleString()}
                  </TableCell>
                  <TableCell align="right" sx={{ fontWeight: 'bold' }}>100.0%</TableCell>
                </TableRow>
                
                {data.revenue.categories.map((category) => (
                  <TableRow key={category.name}>
                    <TableCell sx={{ pl: 4 }}>{category.name}</TableCell>
                    <TableCell align="right">${category.amount.toLocaleString()}</TableCell>
                    <TableCell align="right">{category.percentage.toFixed(1)}%</TableCell>
                  </TableRow>
                ))}

                <TableRow>
                  <TableCell colSpan={3}><Divider /></TableCell>
                </TableRow>

                {/* Expenses Section */}
                <TableRow sx={{ bgcolor: 'error.light' }}>
                  <TableCell sx={{ fontWeight: 'bold' }}>EXPENSES</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 'bold' }}>
                    ${data.expenses.total.toLocaleString()}
                  </TableCell>
                  <TableCell align="right" sx={{ fontWeight: 'bold' }}>
                    {((data.expenses.total / data.revenue.total) * 100).toFixed(1)}%
                  </TableCell>
                </TableRow>
                
                {data.expenses.categories.map((category) => (
                  <TableRow key={category.name}>
                    <TableCell sx={{ pl: 4 }}>{category.name}</TableCell>
                    <TableCell align="right">${category.amount.toLocaleString()}</TableCell>
                    <TableCell align="right">{category.percentage.toFixed(1)}%</TableCell>
                  </TableRow>
                ))}

                <TableRow>
                  <TableCell colSpan={3}><Divider /></TableCell>
                </TableRow>

                {/* Net Income */}
                <TableRow sx={{ bgcolor: data.netIncome >= 0 ? 'success.light' : 'error.light' }}>
                  <TableCell sx={{ fontWeight: 'bold' }}>NET INCOME</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 'bold' }}>
                    ${data.netIncome.toLocaleString()}
                  </TableCell>
                  <TableCell align="right" sx={{ fontWeight: 'bold' }}>
                    {data.margins.netMargin.toFixed(1)}%
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      </Grid>

      {/* Revenue vs Expenses Chart */}
      <Grid item xs={12} md={4}>
        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" gutterBottom>Revenue vs Expenses</Typography>
          <ProfitLossChart data={data} />
        </Paper>
      </Grid>
    </Grid>
  );
};

// 🟢 WORKING: Cash Flow Report Component
interface CashFlowReportProps {
  data?: CashFlowData;
  isLoading: boolean;
}

const CashFlowReport: React.FC<CashFlowReportProps> = ({ data, isLoading }) => {
  if (isLoading) {
    return <Skeleton variant="rectangular" height={400} />;
  }

  if (!data) {
    return (
      <Alert severity="info">
        Select a date range and generate a Cash Flow report to view cash flow analysis.
      </Alert>
    );
  }

  return (
    <Grid container spacing={3}>
      {/* Cash Flow Summary */}
      <Grid item xs={12} md={4}>
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>Cash Flow Summary</Typography>
            
            <Box sx={{ mb: 2 }}>
              <Typography variant="body2" color="textSecondary">Beginning Cash</Typography>
              <Typography variant="h6" fontWeight="bold">
                ${data.beginningCash.toLocaleString()}
              </Typography>
            </Box>
            
            <Box sx={{ mb: 2 }}>
              <Typography variant="body2" color="textSecondary">Net Cash Flow</Typography>
              <Typography 
                variant="h6" 
                fontWeight="bold"
                color={data.netCashFlow >= 0 ? 'success.main' : 'error.main'}
              >
                ${data.netCashFlow.toLocaleString()}
              </Typography>
            </Box>
            
            <Box>
              <Typography variant="body2" color="textSecondary">Ending Cash</Typography>
              <Typography variant="h6" fontWeight="bold">
                ${data.endingCash.toLocaleString()}
              </Typography>
            </Box>
          </CardContent>
        </Card>
      </Grid>

      {/* Cash Flow Table */}
      <Grid item xs={12} md={8}>
        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" gutterBottom>
            Cash Flow Statement - {data.period}
          </Typography>
          
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Cash Flow Category</TableCell>
                  <TableCell align="right">Amount</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {/* Operating Cash Flow */}
                <TableRow sx={{ bgcolor: 'primary.light' }}>
                  <TableCell sx={{ fontWeight: 'bold' }}>OPERATING ACTIVITIES</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 'bold' }}>
                    ${data.operatingCashFlow.reduce((sum, item) => sum + item.amount, 0).toLocaleString()}
                  </TableCell>
                </TableRow>
                
                {data.operatingCashFlow.map((item) => (
                  <TableRow key={item.category}>
                    <TableCell sx={{ pl: 4 }}>{item.category}</TableCell>
                    <TableCell align="right">${item.amount.toLocaleString()}</TableCell>
                  </TableRow>
                ))}

                {/* Investing Cash Flow */}
                <TableRow sx={{ bgcolor: 'warning.light' }}>
                  <TableCell sx={{ fontWeight: 'bold' }}>INVESTING ACTIVITIES</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 'bold' }}>
                    ${data.investingCashFlow.reduce((sum, item) => sum + item.amount, 0).toLocaleString()}
                  </TableCell>
                </TableRow>
                
                {data.investingCashFlow.map((item) => (
                  <TableRow key={item.category}>
                    <TableCell sx={{ pl: 4 }}>{item.category}</TableCell>
                    <TableCell align="right">${item.amount.toLocaleString()}</TableCell>
                  </TableRow>
                ))}

                {/* Financing Cash Flow */}
                <TableRow sx={{ bgcolor: 'info.light' }}>
                  <TableCell sx={{ fontWeight: 'bold' }}>FINANCING ACTIVITIES</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 'bold' }}>
                    ${data.financingCashFlow.reduce((sum, item) => sum + item.amount, 0).toLocaleString()}
                  </TableCell>
                </TableRow>
                
                {data.financingCashFlow.map((item) => (
                  <TableRow key={item.category}>
                    <TableCell sx={{ pl: 4 }}>{item.category}</TableCell>
                    <TableCell align="right">${item.amount.toLocaleString()}</TableCell>
                  </TableRow>
                ))}

                <TableRow>
                  <TableCell colSpan={2}><Divider /></TableCell>
                </TableRow>

                {/* Net Cash Flow */}
                <TableRow sx={{ bgcolor: data.netCashFlow >= 0 ? 'success.light' : 'error.light' }}>
                  <TableCell sx={{ fontWeight: 'bold' }}>NET CASH FLOW</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 'bold' }}>
                    ${data.netCashFlow.toLocaleString()}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      </Grid>
    </Grid>
  );
};

// 🟢 WORKING: P&L Chart Component
interface ProfitLossChartProps {
  data: ProfitLossData;
}

const ProfitLossChart: React.FC<ProfitLossChartProps> = ({ data }) => {
  const chartData = {
    labels: ['Revenue', 'Expenses', 'Net Income'],
    datasets: [{
      data: [data.revenue.total, data.expenses.total, Math.abs(data.netIncome)],
      backgroundColor: [
        'rgba(76, 175, 80, 0.8)',
        'rgba(244, 67, 54, 0.8)',
        data.netIncome >= 0 ? 'rgba(33, 150, 243, 0.8)' : 'rgba(255, 152, 0, 0.8)'
      ],
      borderWidth: 1
    }]
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false
      },
      tooltip: {
        callbacks: {
          label: (context: any) => {
            const label = context.label;
            const value = context.parsed;
            return `${label}: $${value.toLocaleString()}`;
          }
        }
      }
    }
  };

  return <Doughnut data={chartData} options={options} height={200} />;
};

// 🔴 TODO: Implement remaining report components
const PropertyPerformanceReport: React.FC = () => {
  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h6">Property Performance Report</Typography>
      <Typography color="textSecondary">Property performance report implementation in progress...</Typography>
    </Paper>
  );
};

const TaxReports: React.FC<any> = ({ data, isLoading }) => {
  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h6">Tax Reports</Typography>
      <Typography color="textSecondary">Tax reports implementation in progress...</Typography>
    </Paper>
  );
};

const CustomReports: React.FC<any> = ({ savedReports }) => {
  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h6">Custom Reports</Typography>
      <Typography color="textSecondary">Custom reports implementation in progress...</Typography>
    </Paper>
  );
};

const SaveReportDialog: React.FC<any> = ({ open, onClose, onSave }) => {
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Save Report</DialogTitle>
      <DialogContent>
        <TextField
          fullWidth
          label="Report Name"
          margin="normal"
        />
        <TextField
          fullWidth
          label="Description"
          multiline
          rows={3}
          margin="normal"
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={onSave}>Save</Button>
      </DialogActions>
    </Dialog>
  );
};

const ScheduleReportDialog: React.FC<any> = ({ open, onClose }) => {
  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>Schedule Reports</DialogTitle>
      <DialogContent>
        <Typography color="textSecondary">
          Report scheduling implementation in progress...
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
};

export default FinancialReports;