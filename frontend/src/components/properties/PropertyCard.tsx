/**
 * PropertyCard Component
 * Displays property information in a card format with customizable display options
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
  Badge,
  Avatar,
  Tooltip,
  Skeleton,
} from '@mui/material';
import {
  MoreVert as MoreVertIcon,
  LocationOn as LocationIcon,
  Home as HomeIcon,
  Bathtub as BathtubIcon,
  Bed as BedIcon,
  Square as SquareIcon,
  Visibility as ViewIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Compare as CompareIcon,
  Share as ShareIcon,
  Favorite as FavoriteIcon,
  FavoriteBorder as FavoriteBorderIcon,
} from '@mui/icons-material';
import { Property } from '../../types/models';
import { PropertyCardConfig } from '../../types/property.types';
import { PropertyStatusBadge } from './PropertyStatusBadge';
import { formatCurrency, formatNumber } from '../../utils/format';
import { useTheme } from '@mui/material/styles';

// 🟢 WORKING: Property card component props
interface PropertyCardProps {
  property: Property;
  config?: Partial<PropertyCardConfig>;
  loading?: boolean;
  selected?: boolean;
  onSelect?: (property: Property) => void;
  onView?: (property: Property) => void;
  onEdit?: (property: Property) => void;
  onDelete?: (property: Property) => void;
  onCompare?: (property: Property) => void;
  onShare?: (property: Property) => void;
  onFavorite?: (property: Property) => void;
  isFavorited?: boolean;
  isInComparison?: boolean;
  className?: string;
}

// 🟢 WORKING: Default card configuration
const defaultConfig: PropertyCardConfig = {
  showImages: true,
  showPricing: true,
  showUnits: true,
  showAmenities: true,
  showLocation: true,
  showStatus: true,
  showActions: true,
  maxAmenities: 3,
  imageHeight: 200,
};

// 🟢 WORKING: Property card component
export const PropertyCard: React.FC<PropertyCardProps> = memo(({
  property,
  config = {},
  loading = false,
  selected = false,
  onSelect,
  onView,
  onEdit,
  onDelete,
  onCompare,
  onShare,
  onFavorite,
  isFavorited = false,
  isInComparison = false,
  className,
}) => {
  const theme = useTheme();
  const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);
  
  const finalConfig = { ...defaultConfig, ...config };
  
  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    event.stopPropagation();
    setAnchorEl(event.currentTarget);
  };
  
  const handleMenuClose = () => {
    setAnchorEl(null);
  };
  
  const handleCardClick = () => {
    if (onSelect) {
      onSelect(property);
    } else if (onView) {
      onView(property);
    }
  };
  
  const handleAction = (action: () => void) => {
    return (event: React.MouseEvent) => {
      event.stopPropagation();
      handleMenuClose();
      action();
    };
  };
  
  // 🟢 WORKING: Calculate property metrics
  const totalUnits = property.units?.length || 0;
  const availableUnits = property.units?.filter(unit => unit.status === 'AVAILABLE').length || 0;
  const occupancyRate = totalUnits > 0 ? ((totalUnits - availableUnits) / totalUnits) * 100 : 0;
  
  const averageRent = property.units && property.units.length > 0
    ? property.units.reduce((sum, unit) => sum + (unit.rent?.amount || 0), 0) / property.units.length
    : 0;
  
  // 🟢 WORKING: Get primary image
  const primaryImage = property.images?.find(img => img.isPrimary) || property.images?.[0];
  
  // 🟢 WORKING: Get displayed amenities
  const displayedAmenities = property.amenities?.slice(0, finalConfig.maxAmenities) || [];
  const remainingAmenities = (property.amenities?.length || 0) - displayedAmenities.length;
  
  if (loading) {
    return (
      <Card className={className} sx={{ maxWidth: 400 }}>
        <Skeleton variant="rectangular" height={finalConfig.imageHeight} />
        <CardContent>
          <Skeleton variant="text" height={32} width="80%" />
          <Skeleton variant="text" height={24} width="60%" />
          <Box sx={{ mt: 2 }}>
            <Skeleton variant="text" height={20} width="100%" />
            <Skeleton variant="text" height={20} width="70%" />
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
        maxWidth: 400,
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
      {/* Status and Favorite Badge */}
      <Box sx={{ position: 'absolute', top: 8, left: 8, zIndex: 1 }}>
        {finalConfig.showStatus && <PropertyStatusBadge status={property.status} />}
      </Box>
      
      <Box sx={{ position: 'absolute', top: 8, right: 8, zIndex: 1 }}>
        {onFavorite && (
          <IconButton
            size="small"
            onClick={(e) => {
              e.stopPropagation();
              onFavorite(property);
            }}
            sx={{
              bgcolor: 'rgba(255, 255, 255, 0.9)',
              '&:hover': { bgcolor: 'rgba(255, 255, 255, 1)' },
            }}
          >
            {isFavorited ? (
              <FavoriteIcon color="error" />
            ) : (
              <FavoriteBorderIcon />
            )}
          </IconButton>
        )}
      </Box>
      
      {/* Comparison Badge */}
      {isInComparison && (
        <Box sx={{ position: 'absolute', top: 8, right: 56, zIndex: 1 }}>
          <Badge
            badgeContent={<CompareIcon fontSize="small" />}
            color="primary"
            sx={{
              '& .MuiBadge-badge': {
                bgcolor: theme.palette.primary.main,
                borderRadius: '50%',
                width: 24,
                height: 24,
                minWidth: 24,
              },
            }}
          />
        </Box>
      )}
      
      {/* Property Image */}
      {finalConfig.showImages && (
        <CardMedia
          component="img"
          height={finalConfig.imageHeight}
          image={primaryImage?.url || '/placeholder-property.jpg'}
          alt={property.name}
          sx={{
            objectFit: 'cover',
            bgcolor: 'grey.200',
          }}
        />
      )}
      
      <CardContent sx={{ pb: 2 }}>
        {/* Property Title */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
          <Typography variant="h6" component="h3" sx={{ fontWeight: 600, flex: 1 }}>
            {property.name}
          </Typography>
          {finalConfig.showActions && (
            <IconButton size="small" onClick={handleMenuOpen}>
              <MoreVertIcon />
            </IconButton>
          )}
        </Box>
        
        {/* Property Type */}
        <Chip
          label={property.type.replace('_', ' ')}
          size="small"
          color="primary"
          variant="outlined"
          sx={{ mb: 1 }}
        />
        
        {/* Location */}
        {finalConfig.showLocation && (
          <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
            <LocationIcon fontSize="small" color="action" />
            <Typography variant="body2" color="text.secondary" sx={{ ml: 0.5 }}>
              {property.address.city}, {property.address.state}
            </Typography>
          </Box>
        )}
        
        {/* Property Metrics */}
        {finalConfig.showUnits && totalUnits > 0 && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center' }}>
              <HomeIcon fontSize="small" color="action" />
              <Typography variant="body2" sx={{ ml: 0.5 }}>
                {totalUnits} units
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center' }}>
              <Typography variant="body2" color="text.secondary">
                {Math.round(occupancyRate)}% occupied
              </Typography>
            </Box>
          </Box>
        )}
        
        {/* Property Size */}
        {property.size && (
          <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
            <SquareIcon fontSize="small" color="action" />
            <Typography variant="body2" sx={{ ml: 0.5 }}>
              {formatNumber(property.size.value)} {property.size.unit}
            </Typography>
          </Box>
        )}
        
        {/* Pricing */}
        {finalConfig.showPricing && averageRent > 0 && (
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
            <Typography variant="body2" color="text.secondary">
              Avg. Rent:
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {formatCurrency(averageRent, property.units?.[0]?.rent?.currency || 'USD')}/mo
            </Typography>
          </Box>
        )}
        
        {/* Amenities */}
        {finalConfig.showAmenities && displayedAmenities.length > 0 && (
          <Box sx={{ mt: 1 }}>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
              {displayedAmenities.map((amenity) => (
                <Chip
                  key={amenity.id}
                  label={amenity.name}
                  size="small"
                  variant="outlined"
                  sx={{ fontSize: '0.7rem', height: 24 }}
                />
              ))}
              {remainingAmenities > 0 && (
                <Tooltip title={`${remainingAmenities} more amenities`}>
                  <Chip
                    label={`+${remainingAmenities}`}
                    size="small"
                    variant="outlined"
                    sx={{ fontSize: '0.7rem', height: 24 }}
                  />
                </Tooltip>
              )}
            </Box>
          </Box>
        )}
        
        {/* Property Manager */}
        {property.manager && (
          <Box sx={{ display: 'flex', alignItems: 'center', mt: 1 }}>
            <Avatar
              sx={{ width: 24, height: 24, fontSize: '0.75rem' }}
              src={property.manager.avatar}
            >
              {property.manager.firstName[0]}{property.manager.lastName[0]}
            </Avatar>
            <Typography variant="body2" color="text.secondary" sx={{ ml: 1 }}>
              {property.manager.firstName} {property.manager.lastName}
            </Typography>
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
          <MenuItem onClick={handleAction(() => onView(property))}>
            <ViewIcon fontSize="small" sx={{ mr: 1 }} />
            View Details
          </MenuItem>
        )}
        {onEdit && (
          <MenuItem onClick={handleAction(() => onEdit(property))}>
            <EditIcon fontSize="small" sx={{ mr: 1 }} />
            Edit Property
          </MenuItem>
        )}
        {onCompare && (
          <MenuItem onClick={handleAction(() => onCompare(property))}>
            <CompareIcon fontSize="small" sx={{ mr: 1 }} />
            {isInComparison ? 'Remove from Compare' : 'Add to Compare'}
          </MenuItem>
        )}
        {onShare && (
          <MenuItem onClick={handleAction(() => onShare(property))}>
            <ShareIcon fontSize="small" sx={{ mr: 1 }} />
            Share Property
          </MenuItem>
        )}
        {onDelete && (
          <MenuItem 
            onClick={handleAction(() => onDelete(property))}
            sx={{ color: 'error.main' }}
          >
            <DeleteIcon fontSize="small" sx={{ mr: 1 }} />
            Delete Property
          </MenuItem>
        )}
      </Menu>
    </Card>
  );
});

PropertyCard.displayName = 'PropertyCard';