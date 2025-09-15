// 🟢 WORKING: Account balance card component
import React from 'react';
import {
  Card,
  CardContent,
  Typography,
  Box,
  IconButton,
  Chip,
  LinearProgress
} from '@mui/material';
import {
  AccountBalance as BankIcon,
  CreditCard as CardIcon,
  Savings as SavingsIcon,
  TrendingUp as TrendingUpIcon,
  TrendingDown as TrendingDownIcon,
  MoreVert as MoreVertIcon
} from '@mui/icons-material';
import { BankAccount, AccountType } from '@/types/financial.types';
import { formatCurrency, formatDate } from '@/utils/format';

interface AccountBalanceCardProps {
  account: BankAccount;
  trend?: {
    value: number;
    percentage: number;
    period: string;
  };
  onViewDetails?: (account: BankAccount) => void;
  onSync?: (account: BankAccount) => void;
  showActions?: boolean;
}

const accountTypeConfig: Record<AccountType, {
  icon: React.ComponentType;
  color: string;
  bgColor: string;
  label: string;
}> = {
  [AccountType.CHECKING]: {
    icon: BankIcon,
    color: '#1976d2',
    bgColor: '#e3f2fd',
    label: 'Checking',
  },
  [AccountType.SAVINGS]: {
    icon: SavingsIcon,
    color: '#388e3c',
    bgColor: '#e8f5e8',
    label: 'Savings',
  },
  [AccountType.CREDIT]: {
    icon: CardIcon,
    color: '#f57c00',
    bgColor: '#fff3e0',
    label: 'Credit',
  },
  [AccountType.LOAN]: {
    icon: BankIcon,
    color: '#d32f2f',
    bgColor: '#ffeaea',
    label: 'Loan',
  },
  [AccountType.INVESTMENT]: {
    icon: TrendingUpIcon,
    color: '#7b1fa2',
    bgColor: '#f3e5f5',
    label: 'Investment',
  },
};

const AccountBalanceCard: React.FC<AccountBalanceCardProps> = ({
  account,
  trend,
  onViewDetails,
  onSync,
  showActions = true,
}) => {
  const config = accountTypeConfig[account.account_type];
  const IconComponent = config.icon;

  const handleCardClick = () => {
    onViewDetails?.(account);
  };

  const handleSync = (e: React.MouseEvent) => {
    e.stopPropagation();
    onSync?.(account);
  };

  const isNegative = account.balance < 0;
  const balanceColor = account.account_type === AccountType.CREDIT 
    ? (account.balance < 0 ? 'success.main' : 'error.main')
    : (isNegative ? 'error.main' : 'text.primary');

  // Calculate sync status
  const lastSyncDate = new Date(account.last_sync);
  const now = new Date();
  const hoursSinceSync = (now.getTime() - lastSyncDate.getTime()) / (1000 * 60 * 60);
  const syncStatus = hoursSinceSync < 24 ? 'recent' : hoursSinceSync < 72 ? 'stale' : 'outdated';

  return (
    <Card
      sx={{
        cursor: onViewDetails ? 'pointer' : 'default',
        '&:hover': {
          boxShadow: onViewDetails ? 3 : 1,
        },
        transition: 'box-shadow 0.2s',
      }}
      onClick={handleCardClick}
    >
      <CardContent>
        <Box display="flex" alignItems="flex-start" justifyContent="space-between" mb={2}>
          <Box display="flex" alignItems="center">
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 48,
                height: 48,
                borderRadius: 2,
                backgroundColor: config.bgColor,
                color: config.color,
                mr: 2,
              }}
            >
              <IconComponent />
            </Box>
            
            <Box>
              <Typography variant="h6" fontWeight="bold">
                {account.account_name}
              </Typography>
              <Box display="flex" alignItems="center" gap={1}>
                <Chip
                  label={config.label}
                  size="small"
                  sx={{
                    backgroundColor: config.bgColor,
                    color: config.color,
                    fontSize: '0.7rem',
                    height: 20,
                  }}
                />
                {!account.is_active && (
                  <Chip
                    label="Inactive"
                    size="small"
                    color="error"
                    variant="outlined"
                    sx={{ fontSize: '0.7rem', height: 20 }}
                  />
                )}
              </Box>
            </Box>
          </Box>

          {showActions && (
            <IconButton size="small" onClick={(e) => e.stopPropagation()}>
              <MoreVertIcon fontSize="small" />
            </IconButton>
          )}
        </Box>

        <Box mb={2}>
          <Typography variant="body2" color="text.secondary" gutterBottom>
            Current Balance
          </Typography>
          <Typography
            variant="h4"
            fontWeight="bold"
            color={balanceColor}
            gutterBottom
          >
            {formatCurrency(account.balance)}
          </Typography>
        </Box>

        {trend && (
          <Box mb={2}>
            <Box display="flex" alignItems="center" justifyContent="space-between" mb={1}>
              <Typography variant="body2" color="text.secondary">
                {trend.period} Change
              </Typography>
              <Box display="flex" alignItems="center">
                {trend.value >= 0 ? (
                  <TrendingUpIcon fontSize="small" color="success" />
                ) : (
                  <TrendingDownIcon fontSize="small" color="error" />
                )}
                <Typography
                  variant="body2"
                  color={trend.value >= 0 ? 'success.main' : 'error.main'}
                  fontWeight="medium"
                  ml={0.5}
                >
                  {trend.percentage >= 0 ? '+' : ''}{trend.percentage.toFixed(1)}%
                </Typography>
              </Box>
            </Box>
            <Typography
              variant="body2"
              color={trend.value >= 0 ? 'success.main' : 'error.main'}
            >
              {trend.value >= 0 ? '+' : ''}{formatCurrency(trend.value)}
            </Typography>
          </Box>
        )}

        <Box display="flex" alignItems="center" justifyContent="space-between" mb={1}>
          <Typography variant="body2" color="text.secondary">
            {account.bank_name}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            ****{account.account_number.slice(-4)}
          </Typography>
        </Box>

        <Box display="flex" alignItems="center" justifyContent="space-between" mb={2}>
          <Box display="flex" alignItems="center">
            <Box
              sx={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                backgroundColor:
                  syncStatus === 'recent' ? 'success.main' :
                  syncStatus === 'stale' ? 'warning.main' : 'error.main',
                mr: 1,
              }}
            />
            <Typography variant="caption" color="text.secondary">
              Last sync: {formatDate(account.last_sync, 'MMM dd, HH:mm')}
            </Typography>
          </Box>
          
          {onSync && (
            <Typography
              variant="caption"
              color="primary"
              sx={{ cursor: 'pointer', '&:hover': { textDecoration: 'underline' } }}
              onClick={handleSync}
            >
              Sync Now
            </Typography>
          )}
        </Box>

        {/* Sync progress indicator */}
        {syncStatus !== 'recent' && (
          <Box>
            <LinearProgress
              variant="determinate"
              value={syncStatus === 'stale' ? 50 : 80}
              color={syncStatus === 'stale' ? 'warning' : 'error'}
              sx={{ height: 2, borderRadius: 1 }}
            />
            <Typography variant="caption" color="text.secondary" mt={0.5}>
              {syncStatus === 'stale' ? 'Sync recommended' : 'Sync required'}
            </Typography>
          </Box>
        )}
      </CardContent>
    </Card>
  );
};

export default AccountBalanceCard;