// 🟢 WORKING: Financial Reports with standard statements
import React, { useState } from 'react';
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TextField,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Tabs,
  Tab
} from '@mui/material';
import {
  Download as DownloadIcon,
  Print as PrintIcon,
  Schedule as ScheduleIcon,
  Assessment as ReportIcon
} from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import { financialReportsService } from '@/services/financial-reports.service';
import { formatCurrency, formatDate } from '@/utils/format';
import { ReportDateRange } from '@/types/financial.types';

const FinancialReports: React.FC = () => {
  const [activeTab, setActiveTab] = useState(0);
  const [dateRange, setDateRange] = useState<ReportDateRange>({
    start_date: new Date(new Date().getFullYear(), 0, 1).toISOString().split('T')[0],
    end_date: new Date().toISOString().split('T')[0],
    period_type: 'monthly'
  });

  // Fetch P&L Statement
  const { data: profitLossData } = useQuery({
    queryKey: ['profit-loss', dateRange],
    queryFn: () => financialReportsService.getProfitLossStatement(dateRange),
    enabled: activeTab === 0,
  });

  // Fetch Balance Sheet
  const { data: balanceSheetData } = useQuery({
    queryKey: ['balance-sheet', dateRange.end_date],
    queryFn: () => financialReportsService.getBalanceSheet(dateRange.end_date),
    enabled: activeTab === 1,
  });

  const handleTabChange = (_: React.SyntheticEvent, newValue: number) => {
    setActiveTab(newValue);
  };

  const renderProfitLoss = () => (
    <TableContainer component={Paper}>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell><strong>Profit & Loss Statement</strong></TableCell>
            <TableCell align="right"><strong>Amount</strong></TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {profitLossData && (
            <>
              <TableRow>
                <TableCell><strong>Revenue</strong></TableCell>
                <TableCell align="right"></TableCell>
              </TableRow>
              <TableRow>
                <TableCell sx={{ pl: 4 }}>Rent Income</TableCell>
                <TableCell align="right">{formatCurrency(profitLossData.revenue.rent_income)}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell sx={{ pl: 4 }}>Late Fees</TableCell>
                <TableCell align="right">{formatCurrency(profitLossData.revenue.late_fees)}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell sx={{ pl: 4 }}>Other Income</TableCell>
                <TableCell align="right">{formatCurrency(profitLossData.revenue.other_income)}</TableCell>
              </TableRow>
              <TableRow sx={{ backgroundColor: 'grey.100' }}>
                <TableCell><strong>Total Revenue</strong></TableCell>
                <TableCell align="right"><strong>{formatCurrency(profitLossData.revenue.total_revenue)}</strong></TableCell>
              </TableRow>
              
              <TableRow>
                <TableCell><strong>Expenses</strong></TableCell>
                <TableCell align="right"></TableCell>
              </TableRow>
              {Object.entries(profitLossData.expenses).map(([key, value]) => {
                if (key === 'total_expenses') return null;
                return (
                  <TableRow key={key}>
                    <TableCell sx={{ pl: 4 }}>{key.replace('_', ' ').toUpperCase()}</TableCell>
                    <TableCell align="right">{formatCurrency(value as number)}</TableCell>
                  </TableRow>
                );
              })}
              <TableRow sx={{ backgroundColor: 'grey.100' }}>
                <TableCell><strong>Total Expenses</strong></TableCell>
                <TableCell align="right"><strong>{formatCurrency(profitLossData.expenses.total_expenses)}</strong></TableCell>
              </TableRow>
              
              <TableRow sx={{ backgroundColor: 'primary.light', color: 'primary.contrastText' }}>
                <TableCell><strong>Net Income</strong></TableCell>
                <TableCell align="right"><strong>{formatCurrency(profitLossData.net_income)}</strong></TableCell>
              </TableRow>
            </>
          )}
        </TableBody>
      </Table>
    </TableContainer>
  );

  const renderBalanceSheet = () => (
    <TableContainer component={Paper}>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell><strong>Balance Sheet</strong></TableCell>
            <TableCell align="right"><strong>Amount</strong></TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {balanceSheetData && (
            <>
              <TableRow>
                <TableCell><strong>Assets</strong></TableCell>
                <TableCell align="right"></TableCell>
              </TableRow>
              <TableRow>
                <TableCell sx={{ pl: 4 }}>Cash</TableCell>
                <TableCell align="right">{formatCurrency(balanceSheetData.assets.cash)}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell sx={{ pl: 4 }}>Accounts Receivable</TableCell>
                <TableCell align="right">{formatCurrency(balanceSheetData.assets.accounts_receivable)}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell sx={{ pl: 4 }}>Security Deposits</TableCell>
                <TableCell align="right">{formatCurrency(balanceSheetData.assets.security_deposits)}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell sx={{ pl: 4 }}>Property Value</TableCell>
                <TableCell align="right">{formatCurrency(balanceSheetData.assets.property_value)}</TableCell>
              </TableRow>
              <TableRow sx={{ backgroundColor: 'grey.100' }}>
                <TableCell><strong>Total Assets</strong></TableCell>
                <TableCell align="right"><strong>{formatCurrency(balanceSheetData.assets.total_assets)}</strong></TableCell>
              </TableRow>
              
              <TableRow>
                <TableCell><strong>Liabilities</strong></TableCell>
                <TableCell align="right"></TableCell>
              </TableRow>
              <TableRow>
                <TableCell sx={{ pl: 4 }}>Accounts Payable</TableCell>
                <TableCell align="right">{formatCurrency(balanceSheetData.liabilities.accounts_payable)}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell sx={{ pl: 4 }}>Security Deposits Liability</TableCell>
                <TableCell align="right">{formatCurrency(balanceSheetData.liabilities.security_deposits_liability)}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell sx={{ pl: 4 }}>Loans Payable</TableCell>
                <TableCell align="right">{formatCurrency(balanceSheetData.liabilities.loans_payable)}</TableCell>
              </TableRow>
              <TableRow sx={{ backgroundColor: 'grey.100' }}>
                <TableCell><strong>Total Liabilities</strong></TableCell>
                <TableCell align="right"><strong>{formatCurrency(balanceSheetData.liabilities.total_liabilities)}</strong></TableCell>
              </TableRow>
              
              <TableRow>
                <TableCell><strong>Equity</strong></TableCell>
                <TableCell align="right"></TableCell>
              </TableRow>
              <TableRow>
                <TableCell sx={{ pl: 4 }}>Owner's Equity</TableCell>
                <TableCell align="right">{formatCurrency(balanceSheetData.equity.owners_equity)}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell sx={{ pl: 4 }}>Retained Earnings</TableCell>
                <TableCell align="right">{formatCurrency(balanceSheetData.equity.retained_earnings)}</TableCell>
              </TableRow>
              <TableRow sx={{ backgroundColor: 'primary.light' }}>
                <TableCell><strong>Total Equity</strong></TableCell>
                <TableCell align="right"><strong>{formatCurrency(balanceSheetData.equity.total_equity)}</strong></TableCell>
              </TableRow>
            </>
          )}
        </TableBody>
      </Table>
    </TableContainer>
  );

  return (
    <Box p={3}>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" fontWeight="bold">
          Financial Reports
        </Typography>
        
        <Box display="flex" gap={2}>
          <TextField
            size="small"
            type="date"
            label="Start Date"
            value={dateRange.start_date}
            onChange={(e) => setDateRange(prev => ({ ...prev, start_date: e.target.value }))}
            InputLabelProps={{ shrink: true }}
          />
          
          <TextField
            size="small"
            type="date"
            label="End Date"
            value={dateRange.end_date}
            onChange={(e) => setDateRange(prev => ({ ...prev, end_date: e.target.value }))}
            InputLabelProps={{ shrink: true }}
          />

          <Button startIcon={<PrintIcon />} variant="outlined">
            Print
          </Button>
          
          <Button startIcon={<DownloadIcon />} variant="contained">
            Export PDF
          </Button>
        </Box>
      </Box>

      <Card>
        <CardContent>
          <Tabs value={activeTab} onChange={handleTabChange} sx={{ mb: 3 }}>
            <Tab label="Profit & Loss" />
            <Tab label="Balance Sheet" />
            <Tab label="Cash Flow" />
            <Tab label="Rent Roll" />
            <Tab label="A/R Aging" />
          </Tabs>

          {activeTab === 0 && renderProfitLoss()}
          {activeTab === 1 && renderBalanceSheet()}
          {activeTab === 2 && (
            <Typography variant="body1" color="text.secondary" textAlign="center" py={4}>
              Cash Flow Statement - Coming Soon
            </Typography>
          )}
          {activeTab === 3 && (
            <Typography variant="body1" color="text.secondary" textAlign="center" py={4}>
              Rent Roll Report - Coming Soon
            </Typography>
          )}
          {activeTab === 4 && (
            <Typography variant="body1" color="text.secondary" textAlign="center" py={4}>
              Accounts Receivable Aging - Coming Soon
            </Typography>
          )}
        </CardContent>
      </Card>
    </Box>
  );
};

export default FinancialReports;