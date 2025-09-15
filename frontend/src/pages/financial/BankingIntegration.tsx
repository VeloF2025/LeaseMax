// 🟢 WORKING: Banking Integration interface placeholder
import React, { useState } from 'react';
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  Button,
  Alert,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  LinearProgress
} from '@mui/material';
import {
  AccountBalance as BankIcon,
  Sync as SyncIcon,
  Add as AddIcon,
  Settings as SettingsIcon,
  Security as SecurityIcon
} from '@mui/icons-material';
import AccountBalanceCard from '@/components/financial/AccountBalanceCard';
import { BankAccount, AccountType, Transaction } from '@/types/financial.types';
import { formatCurrency, formatDate } from '@/utils/format';

const BankingIntegration: React.FC = () => {
  const [isConnecting, setIsConnecting] = useState(false);

  // Mock data for demonstration
  const mockAccounts: BankAccount[] = [
    {
      id: '1',
      account_name: 'Main Operating Account',
      account_type: AccountType.CHECKING,
      account_number: '****1234',
      bank_name: 'First National Bank',
      balance: 45678.90,
      currency: 'USD',
      is_active: true,
      last_sync: new Date().toISOString(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    {
      id: '2',
      account_name: 'Property Reserve Fund',
      account_type: AccountType.SAVINGS,
      account_number: '****5678',
      bank_name: 'Community Credit Union',
      balance: 125000.00,
      currency: 'USD',
      is_active: true,
      last_sync: new Date(Date.now() - 86400000).toISOString(), // 1 day ago
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
  ];

  const mockTransactions: Transaction[] = [
    {
      id: '1',
      amount: 1200.00,
      currency: 'USD',
      type: 'income',
      category: 'Rent',
      description: 'Monthly rent - Unit 101',
      account_id: '1',
      account_name: 'Main Operating Account',
      transaction_date: new Date().toISOString().split('T')[0],
      tenant_id: 'tenant_1',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    {
      id: '2',
      amount: 250.00,
      currency: 'USD',
      type: 'expense',
      category: 'Maintenance',
      description: 'Plumbing repair - Unit 203',
      account_id: '1',
      account_name: 'Main Operating Account',
      transaction_date: new Date(Date.now() - 86400000).toISOString().split('T')[0],
      property_id: 'property_1',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
  ];

  const handleConnectBank = () => {
    setIsConnecting(true);
    // Simulate connection process
    setTimeout(() => {
      setIsConnecting(false);
      // In real implementation, this would redirect to Plaid or similar service
      alert('Banking integration coming soon! This will connect to services like Plaid for secure bank account linking.');
    }, 2000);
  };

  const handleSyncAccount = (account: BankAccount) => {
    console.log('Syncing account:', account.account_name);
    // TODO: Implement actual sync functionality
    alert(`Syncing ${account.account_name}...`);
  };

  return (
    <Box p={3}>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" fontWeight="bold">
          Banking Integration
        </Typography>
        
        <Box display="flex" gap={2}>
          <Button
            startIcon={<SettingsIcon />}
            variant="outlined"
          >
            Settings
          </Button>
          
          <Button
            startIcon={<AddIcon />}
            onClick={handleConnectBank}
            variant="contained"
            disabled={isConnecting}
          >
            {isConnecting ? 'Connecting...' : 'Connect Bank Account'}
          </Button>
        </Box>
      </Box>

      {/* Integration Status */}
      <Alert severity="info" sx={{ mb: 3 }}>
        <Typography variant="body2">
          <strong>Banking Integration Status:</strong> Demo Mode - Connect your bank accounts for automatic transaction import and reconciliation.
          Integration with services like Plaid, Yodlee, or direct bank APIs coming soon.
        </Typography>
      </Alert>

      {/* Security Notice */}
      <Card sx={{ mb: 3, bgcolor: 'primary.light', color: 'primary.contrastText' }}>
        <CardContent>
          <Box display="flex" alignItems="center" gap={2}>
            <SecurityIcon />
            <Box>
              <Typography variant="h6" gutterBottom>
                Bank-Level Security
              </Typography>
              <Typography variant="body2">
                All banking connections use 256-bit encryption and read-only access. We never store your banking credentials.
                Your data is protected with the same security standards used by major financial institutions.
              </Typography>
            </Box>
          </Box>
        </CardContent>
      </Card>

      {/* Connected Accounts */}
      <Typography variant="h5" gutterBottom>
        Connected Accounts
      </Typography>
      
      <Grid container spacing={3} mb={4}>
        {mockAccounts.map((account) => (
          <Grid item xs={12} md={6} key={account.id}>
            <AccountBalanceCard
              account={account}
              trend={{
                value: account.account_type === AccountType.CHECKING ? 2500 : 5000,
                percentage: account.account_type === AccountType.CHECKING ? 5.8 : 4.2,
                period: 'This Month'
              }}
              onSync={handleSyncAccount}
              showActions={true}
            />
          </Grid>
        ))}
      </Grid>

      {/* Recent Transactions */}
      <Card>
        <CardContent>
          <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
            <Typography variant="h6">
              Recent Bank Transactions
            </Typography>
            <Button startIcon={<SyncIcon />} size="small">
              Sync All
            </Button>
          </Box>

          {isConnecting && <LinearProgress sx={{ mb: 2 }} />}
          
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Date</TableCell>
                  <TableCell>Description</TableCell>
                  <TableCell>Category</TableCell>
                  <TableCell>Account</TableCell>
                  <TableCell align="right">Amount</TableCell>
                  <TableCell>Status</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {mockTransactions.map((transaction) => (
                  <TableRow key={transaction.id} hover>
                    <TableCell>
                      {formatDate(transaction.transaction_date)}
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" fontWeight="medium">
                        {transaction.description}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={transaction.category}
                        size="small"
                        variant="outlined"
                        color={transaction.type === 'income' ? 'success' : 'default'}
                      />
                    </TableCell>
                    <TableCell>{transaction.account_name}</TableCell>
                    <TableCell align="right">
                      <Typography
                        variant="body2"
                        fontWeight="bold"
                        color={transaction.type === 'expense' ? 'error.main' : 'success.main'}
                      >
                        {transaction.type === 'expense' ? '-' : '+'}
                        {formatCurrency(transaction.amount)}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip
                        label="Synced"
                        size="small"
                        color="success"
                        variant="outlined"
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          {mockTransactions.length === 0 && (
            <Box textAlign="center" py={4}>
              <Typography variant="body1" color="text.secondary">
                No transactions available. Connect a bank account to see transactions.
              </Typography>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Integration Features */}
      <Grid container spacing={3} sx={{ mt: 2 }}>
        <Grid item xs={12} md={4}>
          <Card>
            <CardContent textAlign="center">
              <BankIcon color="primary" sx={{ fontSize: 48, mb: 1 }} />
              <Typography variant="h6" gutterBottom>
                Automatic Import
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Transactions are automatically imported and categorized from your connected accounts.
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        
        <Grid item xs={12} md={4}>
          <Card>
            <CardContent textAlign="center">
              <SyncIcon color="primary" sx={{ fontSize: 48, mb: 1 }} />
              <Typography variant="h6" gutterBottom>
                Real-time Sync
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Account balances and transactions are synchronized in real-time with your bank.
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        
        <Grid item xs={12} md={4}>
          <Card>
            <CardContent textAlign="center">
              <SecurityIcon color="primary" sx={{ fontSize: 48, mb: 1 }} />
              <Typography variant="h6" gutterBottom>
                Secure Connection
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Bank-level security with read-only access and encrypted data transmission.
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};

export default BankingIntegration;