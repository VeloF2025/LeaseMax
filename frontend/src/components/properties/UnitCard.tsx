/**
 * UnitCard Component
 * Displays unit information in a card format with status indicators
 */

import React, { memo } from 'react';
import {
  Card,
  CardContent,
  CardMedia,
  Typography,
  Box,
  Chip,
  IconButton,
  Menu,
  MenuItem,
  Stack,
  Avatar,
  Tooltip,
  LinearProgress,
  Skeleton,
} from '@mui/material';
import {
  MoreVert as MoreVertIcon,
  Bed as BedIcon,
  Bathtub as BathtubIcon,
  Square as SquareIcon,
  Person as PersonIcon,
  Build as MaintenanceIcon,
  CheckCircle as AvailableIcon,
  Schedule as ReservedIcon,
  Visibility as ViewIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  ContentCopy as CopyIcon,
  Receipt as LeaseIcon,
} from '@mui/icons-material';
import { Unit, UnitStatus } from '../../types/models';
import { formatCurrency, formatNumber } from '../../utils/format';
import { useTheme, alpha } from '@mui/material/styles';

// 🟢 WORKING: Unit card component props
interface UnitCardProps {
  unit: Unit;
  loading?: boolean;
  selected?: boolean;
  onSelect?: (unit: Unit) => void;
  onView?: (unit: Unit) => void;
  onEdit?: (unit: Unit) => void;
  onDelete?: (unit: Unit) => void;
  onCopy?: (unit: Unit) => void;
  onViewLease?: (unit: Unit) => void;
  showProperty?: boolean;
  compact?: boolean;
  className?: string;
}

// 🟢 WORKING: Unit status configuration
const unitStatusConfig = {
  [UnitStatus.AVAILABLE]: {
    label: 'Available',
    color: '#4caf50',
    backgroundColor: '#e8f5e8',
    icon: AvailableIcon,
  },
  [UnitStatus.OCCUPIED]: {
    label: 'Occupied',
    color: '#2196f3',
    backgroundColor: '#e3f2fd',
    icon: PersonIcon,
  },
  [UnitStatus.MAINTENANCE]: {
    label: 'Maintenance',
    color: '#ff9800',
    backgroundColor: '#fff3e0',
    icon: MaintenanceIcon,
  },
  [UnitStatus.RESERVED]: {
    label: 'Reserved',
    color: '#9c27b0',
    backgroundColor: '#f3e5f5',
    icon: ReservedIcon,
  },
} as const;

// 🟢 WORKING: Unit card component
export const UnitCard: React.FC<UnitCardProps> = memo(({
  unit,
  loading = false,
  selected = false,
  onSelect,
  onView,
  onEdit,
  onDelete,
  onCopy,
  onViewLease,
  showProperty = false,
  compact = false,
  className,
}) => {
  const theme = useTheme();
  const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);
  
  const statusConfig = unitStatusConfig[unit.status];
  const StatusIcon = statusConfig?.icon || AvailableIcon;
  
  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    event.stopPropagation();
    setAnchorEl(event.currentTarget);
  };
  
  const handleMenuClose = () => {
    setAnchorEl(null);
  };
  
  const handleCardClick = () => {
    if (onSelect) {
      onSelect(unit);
    } else if (onView) {
      onView(unit);
    }
  };
  
  const handleAction = (action: () => void) => {
    return (event: React.MouseEvent) => {
      event.stopPropagation();
      handleMenuClose();
      action();
    };
  };
  
  // 🟢 WORKING: Get primary image
  const primaryImage = unit.images?.find(img => img.isPrimary) || unit.images?.[0];
  
  if (loading) {
    return (
      <Card className={className} sx={{ maxWidth: compact ? 300 : 350 }}>
        <Skeleton variant="rectangular" height={compact ? 120 : 160} />
        <CardContent>
          <Skeleton variant="text" height={24} width="60%" />
          <Skeleton variant="text" height={20} width="80%" />
          <Box sx={{ mt: 1 }}>
            <Skeleton variant="text" height={20} width="100%" />
          </Box>
        </CardContent>
      </Card>
    );
  }
  
  return (
    <Card
      className={className}
      onClick={handleCardClick}
      sx={{
        maxWidth: compact ? 300 : 350,
        cursor: onSelect || onView ? 'pointer' : 'default',
        position: 'relative',
        border: selected ? `2px solid ${theme.palette.primary.main}` : undefined,
        '&:hover': {
          boxShadow: theme.shadows[4],
          transform: 'translateY(-2px)',
        },
        transition: 'all 0.2s ease-in-out',
      }}
    >
      {/* Unit Image */}
      <CardMedia
        component="img"
        height={compact ? 120 : 160}
        image={primaryImage?.url || '/placeholder-unit.jpg'}
        alt={`Unit ${unit.unitNumber}`}
        sx={{
          objectFit: 'cover',
          bgcolor: 'grey.200',
        }}
      />
      
      {/* Status Badge */}
      <Box sx={{ position: 'absolute', top: 8, left: 8 }}>
        <Chip
          icon={<StatusIcon />}
          label={statusConfig.label}
          size="small"
          sx={{
            backgroundColor: alpha(statusConfig.color, 0.9),
            color: 'white',
            fontWeight: 600,
            '& .MuiChip-icon': {
              color: 'white',
            },
          }}
        />
      </Box>
      
      <CardContent sx={{ pb: compact ? 1 : 2 }}>
        {/* Unit Header */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
          <Typography variant={compact ? "subtitle1" : "h6"} component="h3" sx={{ fontWeight: 600 }}>
            Unit {unit.unitNumber}
          </Typography>
          <IconButton size="small" onClick={handleMenuOpen}>
            <MoreVertIcon />
          </IconButton>
        </Box>
        
        {/* Unit Specifications */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <BedIcon fontSize="small" color="action" />
            <Typography variant="body2" sx={{ ml: 0.5 }}>
              {unit.bedrooms} bed{unit.bedrooms !== 1 ? 's' : ''}
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <BathtubIcon fontSize="small" color="action" />
            <Typography variant="body2" sx={{ ml: 0.5 }}>
              {unit.bathrooms} bath{unit.bathrooms !== 1 ? 's' : ''}
            </Typography>
          </Box>
        </Box>
        
        {/* Size */}
        <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
          <SquareIcon fontSize="small" color="action" />
          <Typography variant="body2" sx={{ ml: 0.5 }}>
            {formatNumber(unit.size.value)} {unit.size.unit}
          </Typography>
        </Box>
        
        {/* Floor */}
        {unit.floor !== undefined && (
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            Floor {unit.floor}
          </Typography>
        )}
        
        {/* Pricing */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: compact ? 0 : 1 }}>
          <Box>
            <Typography variant="body2" color="text.secondary">
              Rent:
            </Typography>
            <Typography variant="body1" sx={{ fontWeight: 600 }}>
              {formatCurrency(unit.rent.amount, unit.rent.currency)}/mo
            </Typography>
          </Box>
          <Box sx={{ textAlign: 'right' }}>
            <Typography variant="body2" color="text.secondary">
              Deposit:
            </Typography>
            <Typography variant="body2">
              {formatCurrency(unit.deposit.amount, unit.deposit.currency)}
            </Typography>
          </Box>
        </Box>
        
        {/* Current Lease Info */}
        {unit.currentLease && !compact && (
          <Box sx={{ mt: 1, p: 1, bgcolor: 'background.default', borderRadius: 1 }}>
            <Typography variant="caption" color="text.secondary">
              Current Lease
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', mt: 0.5 }}>
              <Avatar sx={{ width: 20, height: 20, fontSize: '0.7rem', mr: 1 }}>
                {unit.currentLease.tenants?.[0]?.firstName?.[0] || 'T'}
              </Avatar>
              <Typography variant="body2">
                {unit.currentLease.tenants?.[0]?.firstName} {unit.currentLease.tenants?.[0]?.lastName}
              </Typography>
            </Box>
            <Typography variant="caption" color="text.secondary">
              Until {new Date(unit.currentLease.endDate).toLocaleDateString()}
            </Typography>
          </Box>
        )}
        
        {/* Features (if not compact) */}
        {!compact && unit.features && unit.features.length > 0 && (
          <Box sx={{ mt: 1 }}>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
              {unit.features.slice(0, 3).map((feature) => (
                <Chip
                  key={feature}
                  label={feature}
                  size="small"
                  variant="outlined"
                  sx={{ fontSize: '0.7rem', height: 20 }}
                />
              ))}
              {unit.features.length > 3 && (
                <Tooltip title={`${unit.features.length - 3} more features`}>
                  <Chip
                    label={`+${unit.features.length - 3}`}
                    size="small"
                    variant="outlined"
                    sx={{ fontSize: '0.7rem', height: 20 }}
                  />
                </Tooltip>
              )}
            </Box>
          </Box>
        )}
      </CardContent>
      
      {/* Actions Menu */}
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleMenuClose}
        onClick={(e) => e.stopPropagation()}
      >
        {onView && (
          <MenuItem onClick={handleAction(() => onView(unit))}>
            <ViewIcon fontSize="small" sx={{ mr: 1 }} />
            View Details
          </MenuItem>
        )}
        {onEdit && (
          <MenuItem onClick={handleAction(() => onEdit(unit))}>
            <EditIcon fontSize="small" sx={{ mr: 1 }} />
            Edit Unit
          </MenuItem>
        )}
        {onCopy && (
          <MenuItem onClick={handleAction(() => onCopy(unit))}>
            <CopyIcon fontSize="small" sx={{ mr: 1 }} />
            Copy Unit
          </MenuItem>
        )}
        {onViewLease && unit.currentLease && (
          <MenuItem onClick={handleAction(() => onViewLease(unit))}>
            <LeaseIcon fontSize="small" sx={{ mr: 1 }} />
            View Lease
          </MenuItem>
        )}
        {onDelete && (
          <MenuItem 
            onClick={handleAction(() => onDelete(unit))}
            sx={{ color: 'error.main' }}
          >
            <DeleteIcon fontSize="small" sx={{ mr: 1 }} />
            Delete Unit
          </MenuItem>
        )}
      </Menu>
    </Card>
  );
});

// 🟢 WORKING: Unit status badge component
export const UnitStatusBadge: React.FC<{ status: UnitStatus; size?: 'small' | 'medium' }> = ({
  status,
  size = 'small',
}) => {
  const config = unitStatusConfig[status];
  const StatusIcon = config.icon;
  
  return (
    <Chip
      icon={<StatusIcon />}
      label={config.label}
      size={size}
      sx={{
        color: config.color,
        backgroundColor: config.backgroundColor,
        fontWeight: 600,
        '& .MuiChip-icon': {
          color: config.color,
        },
      }}
    />
  );
};

// 🟢 WORKING: Helper functions
export const getUnitStatusColor = (status: UnitStatus): string => {
  return unitStatusConfig[status]?.color || '#9e9e9e';
};

export const getUnitStatusLabel = (status: UnitStatus): string => {
  return unitStatusConfig[status]?.label || status;
};

export const isUnitAvailable = (unit: Unit): boolean => {
  return unit.status === UnitStatus.AVAILABLE;
};

UnitCard.displayName = 'UnitCard';