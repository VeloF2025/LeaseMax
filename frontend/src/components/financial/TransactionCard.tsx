// 🟢 WORKING: Transaction card component for displaying financial transactions
import React from 'react';
import {
  Card,
  CardContent,
  Typography,
  Box,
  Chip,
  IconButton,
  Menu,
  MenuItem,
  Divider
} from '@mui/material';
import {
  MoreVert as MoreVertIcon,
  TrendingUp as IncomeIcon,
  TrendingDown as ExpenseIcon,
  SwapHoriz as TransferIcon,
  Receipt as ReceiptIcon,
  Edit as EditIcon,
  Delete as DeleteIcon
} from '@mui/icons-material';
import { Transaction, TransactionType } from '@/types/financial.types';
import { formatCurrency, formatDate } from '@/utils/format';

interface TransactionCardProps {
  transaction: Transaction;
  onEdit?: (transaction: Transaction) => void;
  onDelete?: (transaction: Transaction) => void;
  onViewReceipt?: (transaction: Transaction) => void;
  showActions?: boolean;
  compact?: boolean;
}

const transactionTypeConfig: Record<TransactionType, {
  icon: React.ComponentType;
  color: string;
  bgColor: string;
}> = {
  [TransactionType.INCOME]: {
    icon: IncomeIcon,
    color: '#2e7d32',
    bgColor: '#e8f5e8',
  },
  [TransactionType.EXPENSE]: {
    icon: ExpenseIcon,
    color: '#d32f2f',
    bgColor: '#ffeaea',
  },
  [TransactionType.TRANSFER]: {
    icon: TransferIcon,
    color: '#1976d2',
    bgColor: '#e3f2fd',
  },
};

const TransactionCard: React.FC<TransactionCardProps> = ({
  transaction,
  onEdit,
  onDelete,
  onViewReceipt,
  showActions = true,
  compact = false,
}) => {
  const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);
  const open = Boolean(anchorEl);

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleEdit = () => {
    onEdit?.(transaction);
    handleMenuClose();
  };

  const handleDelete = () => {
    onDelete?.(transaction);
    handleMenuClose();
  };

  const handleViewReceipt = () => {
    onViewReceipt?.(transaction);
    handleMenuClose();
  };

  const config = transactionTypeConfig[transaction.type];
  const IconComponent = config.icon;

  const amountDisplay = transaction.type === TransactionType.EXPENSE 
    ? `-${formatCurrency(transaction.amount)}`
    : formatCurrency(transaction.amount);

  return (
    <Card 
      sx={{ 
        mb: compact ? 1 : 2,
        '&:hover': {
          boxShadow: 2,
        },
      }}
    >
      <CardContent sx={{ pb: compact ? 1 : 2 }}>
        <Box display="flex" alignItems="flex-start" justifyContent="space-between">
          <Box display="flex" alignItems="center" flex={1}>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 40,
                height: 40,
                borderRadius: 1,
                backgroundColor: config.bgColor,
                color: config.color,
                mr: 2,
              }}
            >
              <IconComponent fontSize="small" />
            </Box>
            
            <Box flex={1}>
              <Typography
                variant={compact ? 'body2' : 'subtitle1'}
                fontWeight="medium"
                gutterBottom={!compact}
              >
                {transaction.description}
              </Typography>
              
              {!compact && (
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  {transaction.category} • {transaction.account_name}
                </Typography>
              )}
              
              <Box display="flex" alignItems="center" gap={1} flexWrap="wrap">
                <Typography variant="caption" color="text.secondary">
                  {formatDate(transaction.transaction_date)}
                </Typography>
                
                {transaction.reference_number && (
                  <>
                    <Typography variant="caption" color="text.secondary">•</Typography>
                    <Typography variant="caption" color="text.secondary">
                      Ref: {transaction.reference_number}
                    </Typography>
                  </>
                )}
                
                {transaction.tenant_id && (
                  <Chip
                    label="Tenant Payment"
                    size="small"
                    color="primary"
                    variant="outlined"
                    sx={{ height: 20, fontSize: '0.6rem' }}
                  />
                )}
                
                {transaction.property_id && (
                  <Chip
                    label="Property Expense"
                    size="small"
                    color="secondary"
                    variant="outlined"
                    sx={{ height: 20, fontSize: '0.6rem' }}
                  />
                )}
              </Box>
            </Box>
          </Box>

          <Box display="flex" alignItems="center" gap={1}>
            <Typography
              variant={compact ? 'body2' : 'h6'}
              fontWeight="bold"
              color={transaction.type === TransactionType.EXPENSE ? 'error.main' : 'success.main'}
            >
              {amountDisplay}
            </Typography>
            
            {showActions && (
              <IconButton
                size="small"
                onClick={handleMenuOpen}
                aria-label="More actions"
              >
                <MoreVertIcon fontSize="small" />
              </IconButton>
            )}
          </Box>
        </Box>

        {!compact && transaction.notes && (
          <>
            <Divider sx={{ my: 1 }} />
            <Typography variant="body2" color="text.secondary">
              {transaction.notes}
            </Typography>
          </>
        )}
      </CardContent>

      <Menu
        anchorEl={anchorEl}
        open={open}
        onClose={handleMenuClose}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
      >
        {onEdit && (
          <MenuItem onClick={handleEdit}>
            <EditIcon fontSize="small" sx={{ mr: 1 }} />
            Edit Transaction
          </MenuItem>
        )}
        
        {onViewReceipt && transaction.payment_id && (
          <MenuItem onClick={handleViewReceipt}>
            <ReceiptIcon fontSize="small" sx={{ mr: 1 }} />
            View Receipt
          </MenuItem>
        )}
        
        {onDelete && (
          <MenuItem onClick={handleDelete} sx={{ color: 'error.main' }}>
            <DeleteIcon fontSize="small" sx={{ mr: 1 }} />
            Delete
          </MenuItem>
        )}
      </Menu>
    </Card>
  );
};

export default TransactionCard;