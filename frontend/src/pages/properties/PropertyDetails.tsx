/**
 * PropertyDetails Page
 * Comprehensive property details with tabbed interface and rich media support
 */

import React, { useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box,
  Paper,
  Typography,
  Stack,
  Button,
  IconButton,
  Tabs,
  Tab,
  Grid,
  Card,
  CardContent,
  CardActions,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  Divider,
  Chip,
  Avatar,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Alert,
  CircularProgress,
  Breadcrumbs,
  Link,
  Tooltip,
  Fab,
  Menu,
  MenuItem,
  Skeleton,
  Badge,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  LinearProgress,
} from '@mui/material';
import {
  ArrowBack as BackIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Share as ShareIcon,
  Print as PrintIcon,
  Favorite as FavoriteIcon,
  FavoriteBorder as FavoriteBorderIcon,
  LocationOn as LocationIcon,
  Home as HomeIcon,
  CalendarToday as CalendarIcon,
  AttachMoney as MoneyIcon,
  TrendingUp as TrendingUpIcon,
  Build as MaintenanceIcon,
  Description as DocumentIcon,
  PhotoLibrary as PhotoIcon,
  Map as MapIcon,
  MoreVert as MoreVertIcon,
  Person as PersonIcon,
  Business as BusinessIcon,
  Square as SquareIcon,
  Apartment as ApartmentIcon,
  Assessment as ReportsIcon,
  Schedule as ScheduleIcon,
  Receipt as ReceiptIcon,
  Security as SecurityIcon,
  Wifi as WifiIcon,
  LocalParking as ParkingIcon,
  Pool as PoolIcon,
  FitnessCenter as FitnessIcon,
  Pets as PetIcon,
} from '@mui/icons-material';

// Import our custom hooks and components
import {
  useProperty,
  usePropertyFinancials,
  usePropertyAnalytics,
  useDeleteProperty,
} from '../../hooks/useProperties';
import { useUnits } from '../../hooks/useUnits';
import { PropertyGallery } from '../../components/properties/PropertyGallery';
import { PropertyStatusBadge } from '../../components/properties/PropertyStatusBadge';
import { UnitCard } from '../../components/properties/UnitCard';
import { Property, Unit } from '../../types/models';
import { PropertyDetailsTab } from '../../types/property.types';
import { formatCurrency, formatDate, formatNumber, formatPercentage, formatAddress } from '../../utils/format';

// 🟢 WORKING: Tab panel component
interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

const TabPanel: React.FC<TabPanelProps> = ({ children, value, index }) => (
  <div role="tabpanel" hidden={value !== index}>
    {value === index && <Box sx={{ py: 3 }}>{children}</Box>}
  </div>
);

// 🟢 WORKING: Property details page component
const PropertyDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  
  // 🟢 WORKING: Component state
  const [currentTab, setCurrentTab] = useState(0);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [actionMenuAnchor, setActionMenuAnchor] = useState<null | HTMLElement>(null);
  const [isFavorited, setIsFavorited] = useState(false);
  const [editMode, setEditMode] = useState(false);
  
  const propertyId = id!;
  
  // 🟢 WORKING: API hooks
  const {
    data: property,
    isLoading: propertyLoading,
    error: propertyError,
    refetch: refetchProperty,
  } = useProperty(propertyId);
  
  const {
    data: unitsResponse,
    isLoading: unitsLoading,
  } = useUnits(propertyId);
  
  const {
    data: financials,
    isLoading: financialsLoading,
  } = usePropertyFinancials(propertyId);
  
  const {
    data: analytics,
    isLoading: analyticsLoading,
  } = usePropertyAnalytics(propertyId);
  
  const deletePropertyMutation = useDeleteProperty();
  
  // 🟢 WORKING: Get units data
  const units = unitsResponse?.results || [];
  
  // 🟢 WORKING: Tab configuration
  const tabs: PropertyDetailsTab[] = [
    {
      key: 'overview',
      label: 'Overview',
      icon: HomeIcon,
    },
    {
      key: 'units',
      label: 'Units',
      icon: ApartmentIcon,
      badge: units.length > 0 ? units.length.toString() : undefined,
    },
    {
      key: 'financials',
      label: 'Financials',
      icon: MoneyIcon,
    },
    {
      key: 'maintenance',
      label: 'Maintenance',
      icon: MaintenanceIcon,
    },
    {
      key: 'documents',
      label: 'Documents',
      icon: DocumentIcon,
    },
    {
      key: 'location',
      label: 'Location',
      icon: MapIcon,
    },
  ];
  
  // 🟢 WORKING: Calculate metrics
  const occupancyMetrics = useMemo(() => {
    if (!units.length) return { occupancyRate: 0, availableUnits: 0, occupiedUnits: 0 };
    
    const occupiedCount = units.filter(unit => unit.status === 'OCCUPIED').length;
    const availableCount = units.filter(unit => unit.status === 'AVAILABLE').length;
    const occupancyRate = (occupiedCount / units.length) * 100;
    
    return {
      occupancyRate,
      availableUnits: availableCount,
      occupiedUnits: occupiedCount,
    };
  }, [units]);
  
  // 🟢 WORKING: Event handlers
  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setCurrentTab(newValue);
  };
  
  const handleDeleteProperty = async () => {
    try {
      await deletePropertyMutation.mutateAsync(propertyId);
      navigate('/properties');
    } catch (error) {
      // Error handled by mutation
    } finally {
      setDeleteDialogOpen(false);
    }
  };
  
  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: property?.name,
        text: `Check out this property: ${property?.name}`,
        url: window.location.href,
      });
    } else {
      navigator.clipboard.writeText(window.location.href);
      // TODO: Show success message
    }
  };
  
  const handlePrint = () => {
    window.print();
  };
  
  const handleToggleFavorite = () => {
    setIsFavorited(!isFavorited);
    // TODO: Save to backend
  };
  
  // 🟢 WORKING: Loading state
  if (propertyLoading) {
    return (
      <Box sx={{ p: 3 }}>
        <Skeleton variant="rectangular" height={200} sx={{ mb: 3 }} />
        <Skeleton variant="text" height={40} width={300} sx={{ mb: 2 }} />
        <Skeleton variant="text" height={24} width={200} sx={{ mb: 3 }} />
        <Grid container spacing={3}>
          {Array.from({ length: 6 }).map((_, index) => (
            <Grid item xs={12} md={6} key={index}>
              <Skeleton variant="rectangular" height={120} />
            </Grid>
          ))}
        </Grid>
      </Box>
    );
  }
  
  // 🟢 WORKING: Error state
  if (propertyError || !property) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert
          severity="error"
          action={
            <Button onClick={() => refetchProperty()}>
              Retry
            </Button>
          }
        >
          {propertyError ? (propertyError as Error).message : 'Property not found'}
        </Alert>
      </Box>
    );
  }
  
  return (
    <Box sx={{ pb: 8 }}>
      {/* Breadcrumbs */}
      <Box sx={{ p: 3, pb: 0 }}>
        <Breadcrumbs>
          <Link color="inherit" href="/properties" onClick={() => navigate('/properties')}>
            Properties
          </Link>
          <Typography color="text.primary">{property.name}</Typography>
        </Breadcrumbs>
      </Box>
      
      {/* Header */}
      <Box sx={{ position: 'relative' }}>
        {/* Hero Image */}
        <Box sx={{ height: 300, bgcolor: 'grey.200', position: 'relative' }}>
          {property.images && property.images.length > 0 ? (
            <img
              src={property.images.find(img => img.isPrimary)?.url || property.images[0]?.url}
              alt={property.name}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
              }}
            />
          ) : (
            <Box sx={{
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              bgcolor: 'grey.300',
            }}>
              <PhotoIcon sx={{ fontSize: 64, color: 'grey.500' }} />
            </Box>
          )}
          
          {/* Header Actions */}
          <Box sx={{ position: 'absolute', top: 16, left: 16 }}>
            <IconButton
              onClick={() => navigate('/properties')}
              sx={{ bgcolor: 'background.paper', '&:hover': { bgcolor: 'background.paper' } }}
            >
              <BackIcon />
            </IconButton>
          </Box>
          
          <Box sx={{ position: 'absolute', top: 16, right: 16 }}>
            <Stack direction="row" spacing={1}>
              <IconButton
                onClick={handleToggleFavorite}
                sx={{ bgcolor: 'background.paper', '&:hover': { bgcolor: 'background.paper' } }}
              >
                {isFavorited ? <FavoriteIcon color="error" /> : <FavoriteBorderIcon />}
              </IconButton>
              <IconButton
                onClick={handleShare}
                sx={{ bgcolor: 'background.paper', '&:hover': { bgcolor: 'background.paper' } }}
              >
                <ShareIcon />
              </IconButton>
              <IconButton
                onClick={(e) => setActionMenuAnchor(e.currentTarget)}
                sx={{ bgcolor: 'background.paper', '&:hover': { bgcolor: 'background.paper' } }}
              >
                <MoreVertIcon />
              </IconButton>
            </Stack>
          </Box>
        </Box>
        
        {/* Property Info Card */}
        <Paper
          sx={{
            mx: 3,
            mt: -4,
            p: 3,
            position: 'relative',
            zIndex: 1,
            boxShadow: 3,
          }}
        >
          <Grid container spacing={3} alignItems="center">
            <Grid item xs={12} md={8}>
              <Stack spacing={2}>
                <Box>
                  <Typography variant="h4" component="h1" gutterBottom>
                    {property.name}
                  </Typography>
                  <Stack direction="row" spacing={1} flexWrap="wrap" gap={1}>
                    <PropertyStatusBadge status={property.status} />
                    <Chip
                      label={property.type.replace('_', ' ')}
                      variant="outlined"
                      size="small"
                    />
                  </Stack>
                </Box>
                
                <Stack direction="row" alignItems="center" spacing={2}>
                  <LocationIcon color="action" />
                  <Typography variant="body1" color="text.secondary">
                    {formatAddress(property.address)}
                  </Typography>
                </Stack>
                
                {property.description && (
                  <Typography variant="body2" color="text.secondary">
                    {property.description}
                  </Typography>
                )}
              </Stack>
            </Grid>
            
            <Grid item xs={12} md={4}>
              <Stack spacing={2}>
                <Card variant="outlined">
                  <CardContent sx={{ textAlign: 'center' }}>
                    <Typography variant="h4" color="primary" gutterBottom>
                      {formatPercentage(occupancyMetrics.occupancyRate)}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Occupancy Rate
                    </Typography>
                  </CardContent>
                </Card>
                
                <Stack direction="row" spacing={2}>
                  <Button
                    variant="contained"
                    startIcon={<EditIcon />}
                    onClick={() => navigate(`/properties/${propertyId}/edit`)}
                    fullWidth
                  >
                    Edit
                  </Button>
                  <Button
                    variant="outlined"
                    onClick={handlePrint}
                  >
                    <PrintIcon />
                  </Button>
                </Stack>
              </Stack>
            </Grid>
          </Grid>
        </Paper>
      </Box>
      
      {/* Tabs */}
      <Box sx={{ px: 3, mt: 3 }}>
        <Paper>
          <Tabs
            value={currentTab}
            onChange={handleTabChange}
            variant="scrollable"
            scrollButtons="auto"
          >
            {tabs.map((tab, index) => {
              const IconComponent = tab.icon;
              return (
                <Tab
                  key={tab.key}
                  icon={<IconComponent />}
                  label={
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      {tab.label}
                      {tab.badge && (
                        <Badge badgeContent={tab.badge} color="primary" />
                      )}
                    </Box>
                  }
                  iconPosition="start"
                  sx={{ minHeight: 72 }}
                />
              );
            })}
          </Tabs>
          
          {/* Tab Panels */}
          
          {/* Overview Tab */}
          <TabPanel value={currentTab} index={0}>
            <Grid container spacing={3}>
              {/* Property Metrics */}
              <Grid item xs={12} md={8}>
                <Grid container spacing={2}>
                  <Grid item xs={6} sm={3}>
                    <Card>
                      <CardContent sx={{ textAlign: 'center' }}>
                        <Typography variant="h5" color="primary">
                          {units.length}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Total Units
                        </Typography>
                      </CardContent>
                    </Card>
                  </Grid>
                  <Grid item xs={6} sm={3}>
                    <Card>
                      <CardContent sx={{ textAlign: 'center' }}>
                        <Typography variant="h5" color="success.main">
                          {occupancyMetrics.occupiedUnits}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Occupied
                        </Typography>
                      </CardContent>
                    </Card>
                  </Grid>
                  <Grid item xs={6} sm={3}>
                    <Card>
                      <CardContent sx={{ textAlign: 'center' }}>
                        <Typography variant="h5" color="warning.main">
                          {occupancyMetrics.availableUnits}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Available
                        </Typography>
                      </CardContent>
                    </Card>
                  </Grid>
                  <Grid item xs={6} sm={3}>
                    <Card>
                      <CardContent sx={{ textAlign: 'center' }}>
                        <Typography variant="h5">
                          {property.yearBuilt || 'N/A'}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Year Built
                        </Typography>
                      </CardContent>
                    </Card>
                  </Grid>
                </Grid>
                
                {/* Property Details */}
                <Card sx={{ mt: 3 }}>
                  <CardContent>
                    <Typography variant="h6" gutterBottom>
                      Property Details
                    </Typography>
                    <Grid container spacing={2}>
                      <Grid item xs={6}>
                        <List dense>
                          <ListItem>
                            <ListItemIcon><HomeIcon /></ListItemIcon>
                            <ListItemText
                              primary="Type"
                              secondary={property.type.replace('_', ' ')}
                            />
                          </ListItem>
                          <ListItem>
                            <ListItemIcon><SquareIcon /></ListItemIcon>
                            <ListItemText
                              primary="Size"
                              secondary={property.size ? `${formatNumber(property.size.value)} ${property.size.unit}` : 'N/A'}
                            />
                          </ListItem>
                        </List>
                      </Grid>
                      <Grid item xs={6}>
                        <List dense>
                          <ListItem>
                            <ListItemIcon><CalendarIcon /></ListItemIcon>
                            <ListItemText
                              primary="Last Updated"
                              secondary={formatDate(property.updatedAt)}
                            />
                          </ListItem>
                          <ListItem>
                            <ListItemIcon><PersonIcon /></ListItemIcon>
                            <ListItemText
                              primary="Manager"
                              secondary={property.manager ? `${property.manager.firstName} ${property.manager.lastName}` : 'Unassigned'}
                            />
                          </ListItem>
                        </List>
                      </Grid>
                    </Grid>
                  </CardContent>
                </Card>
                
                {/* Amenities */}
                {property.amenities && property.amenities.length > 0 && (
                  <Card sx={{ mt: 3 }}>
                    <CardContent>
                      <Typography variant="h6" gutterBottom>
                        Amenities
                      </Typography>
                      <Stack direction="row" spacing={1} flexWrap="wrap" gap={1}>
                        {property.amenities.map((amenity) => (
                          <Chip
                            key={amenity.id}
                            label={amenity.name}
                            variant="outlined"
                            size="small"
                          />
                        ))}
                      </Stack>
                    </CardContent>
                  </Card>
                )}
              </Grid>
              
              {/* Property Images */}
              <Grid item xs={12} md={4}>
                <Card>
                  <CardContent>
                    <Typography variant="h6" gutterBottom>
                      Photos ({property.images?.length || 0})
                    </Typography>
                    {property.images && property.images.length > 0 ? (
                      <PropertyGallery
                        images={property.images}
                        columns={1}
                        maxHeight={300}
                        compact
                      />
                    ) : (
                      <Box
                        sx={{
                          height: 200,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          bgcolor: 'grey.100',
                          borderRadius: 1,
                        }}
                      >
                        <Typography color="text.secondary">
                          No photos available
                        </Typography>
                      </Box>
                    )}
                  </CardContent>
                </Card>
              </Grid>
            </Grid>
          </TabPanel>
          
          {/* Units Tab */}
          <TabPanel value={currentTab} index={1}>
            <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="h6">
                Units ({units.length})
              </Typography>
              <Button
                variant="contained"
                onClick={() => navigate(`/properties/${propertyId}/units/new`)}
              >
                Add Unit
              </Button>
            </Box>
            
            {unitsLoading ? (
              <Grid container spacing={3}>
                {Array.from({ length: 6 }).map((_, index) => (
                  <Grid item xs={12} sm={6} md={4} key={index}>
                    <Skeleton variant="rectangular" height={200} />
                  </Grid>
                ))}
              </Grid>
            ) : units.length > 0 ? (
              <Grid container spacing={3}>
                {units.map((unit) => (
                  <Grid item xs={12} sm={6} md={4} key={unit.id}>
                    <UnitCard
                      unit={unit}
                      onView={() => navigate(`/properties/${propertyId}/units/${unit.id}`)}
                      onEdit={() => navigate(`/properties/${propertyId}/units/${unit.id}/edit`)}
                    />
                  </Grid>
                ))}
              </Grid>
            ) : (
              <Paper sx={{ p: 6, textAlign: 'center' }}>
                <ApartmentIcon sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
                <Typography variant="h6" gutterBottom>
                  No Units Added
                </Typography>
                <Typography color="text.secondary" sx={{ mb: 3 }}>
                  Start by adding your first unit to this property
                </Typography>
                <Button
                  variant="contained"
                  onClick={() => navigate(`/properties/${propertyId}/units/new`)}
                >
                  Add First Unit
                </Button>
              </Paper>
            )}
          </TabPanel>
          
          {/* Financials Tab */}
          <TabPanel value={currentTab} index={2}>
            {financialsLoading ? (
              <Grid container spacing={3}>
                {Array.from({ length: 4 }).map((_, index) => (
                  <Grid item xs={12} md={6} key={index}>
                    <Skeleton variant="rectangular" height={150} />
                  </Grid>
                ))}
              </Grid>
            ) : (
              <Grid container spacing={3}>
                <Grid item xs={12} md={6}>
                  <Card>
                    <CardContent>
                      <Typography variant="h6" gutterBottom>
                        Revenue Summary
                      </Typography>
                      <Typography variant="h4" color="success.main" gutterBottom>
                        {formatCurrency(financials?.totalIncome?.amount || 0, financials?.totalIncome?.currency)}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Total Monthly Income
                      </Typography>
                    </CardContent>
                  </Card>
                </Grid>
                <Grid item xs={12} md={6}>
                  <Card>
                    <CardContent>
                      <Typography variant="h6" gutterBottom>
                        Expense Summary
                      </Typography>
                      <Typography variant="h4" color="error.main" gutterBottom>
                        {formatCurrency(financials?.totalExpenses?.amount || 0, financials?.totalExpenses?.currency)}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Total Monthly Expenses
                      </Typography>
                    </CardContent>
                  </Card>
                </Grid>
                <Grid item xs={12}>
                  <Card>
                    <CardContent>
                      <Typography variant="h6" gutterBottom>
                        Net Operating Income
                      </Typography>
                      <Typography
                        variant="h4"
                        color={financials?.netIncome?.amount && financials.netIncome.amount > 0 ? 'success.main' : 'error.main'}
                        gutterBottom
                      >
                        {formatCurrency(financials?.netIncome?.amount || 0, financials?.netIncome?.currency)}
                      </Typography>
                    </CardContent>
                  </Card>
                </Grid>
              </Grid>
            )}
          </TabPanel>
          
          {/* Maintenance Tab */}
          <TabPanel value={currentTab} index={3}>
            <Typography variant="h6" gutterBottom>
              Maintenance History
            </Typography>
            <Alert severity="info">
              Maintenance management features will be available in the next phase.
            </Alert>
          </TabPanel>
          
          {/* Documents Tab */}
          <TabPanel value={currentTab} index={4}>
            <Typography variant="h6" gutterBottom>
              Property Documents
            </Typography>
            <Alert severity="info">
              Document management features will be available in the next phase.
            </Alert>
          </TabPanel>
          
          {/* Location Tab */}
          <TabPanel value={currentTab} index={5}>
            <Typography variant="h6" gutterBottom>
              Location & Map
            </Typography>
            <Card>
              <CardContent>
                <Typography variant="subtitle1" gutterBottom>
                  Address
                </Typography>
                <Typography variant="body1" sx={{ mb: 2 }}>
                  {formatAddress(property.address)}
                </Typography>
                <Alert severity="info">
                  Interactive map features will be available in the next phase.
                </Alert>
              </CardContent>
            </Card>
          </TabPanel>
        </Paper>
      </Box>
      
      {/* Action Menu */}
      <Menu
        anchorEl={actionMenuAnchor}
        open={Boolean(actionMenuAnchor)}
        onClose={() => setActionMenuAnchor(null)}
      >
        <MenuItem onClick={handlePrint}>
          <PrintIcon sx={{ mr: 1 }} />
          Print Details
        </MenuItem>
        <MenuItem onClick={handleShare}>
          <ShareIcon sx={{ mr: 1 }} />
          Share Property
        </MenuItem>
        <MenuItem onClick={() => setDeleteDialogOpen(true)} sx={{ color: 'error.main' }}>
          <DeleteIcon sx={{ mr: 1 }} />
          Delete Property
        </MenuItem>
      </Menu>
      
      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)}>
        <DialogTitle>Delete Property</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to delete "{property.name}"? This action cannot be undone and will also delete all associated units and data.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialogOpen(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleDeleteProperty}
            color="error"
            variant="contained"
            disabled={deletePropertyMutation.isPending}
          >
            Delete Property
          </Button>
        </DialogActions>
      </Dialog>
      
      {/* Floating Edit Button (Mobile) */}
      <Fab
        color="primary"
        sx={{
          position: 'fixed',
          bottom: 24,
          right: 24,
          display: { xs: 'flex', md: 'none' },
        }}
        onClick={() => navigate(`/properties/${propertyId}/edit`)}
      >
        <EditIcon />
      </Fab>
    </Box>
  );
};

export default PropertyDetails;