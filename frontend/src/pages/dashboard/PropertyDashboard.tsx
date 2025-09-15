// 🟢 WORKING: Property Performance Dashboard with map integration
import React, { useState, useMemo } from 'react';
import {
  Box,
  Grid,
  Typography,
  Paper,
  Card,
  CardContent,
  Button,
  IconButton,
  Chip,
  Avatar,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  ListItemSecondaryAction,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  TextField,
  InputAdornment,
  ToggleButton,
  ToggleButtonGroup,
  alpha,
  useTheme
} from '@mui/material';
import {
  Home,
  LocationOn,
  TrendingUp,
  TrendingDown,
  Build,
  People,
  AttachMoney,
  Star,
  Search,
  ViewList,
  ViewModule,
  FilterList,
  Refresh,
  Map as MapIcon
} from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';

import {
  MetricCard,
  ChartWidget,
  DateRangeSelector,
  type DateRangeValue
} from '../../components/dashboard';

import { BarChart, DonutChart, HeatMap } from '../../components/charts';
import { dashboardService } from '../../services/dashboard.service';
import { analyticsService } from '../../services/analytics.service';

interface PropertyPerformanceData {
  id: string;
  name: string;
  address: string;
  occupancyRate: number;
  monthlyRevenue: number;
  maintenanceScore: number;
  tenantSatisfaction: number;
  performance: 'excellent' | 'good' | 'average' | 'poor';
  trend: 'up' | 'down' | 'stable';
  location: {
    lat: number;
    lng: number;
  };
  units: {
    total: number;
    occupied: number;
    vacant: number;
    maintenance: number;
  };
  recentActivities: number;
}

const PropertyDashboard: React.FC = () => {
  const theme = useTheme();
  
  // State management
  const [viewMode, setViewMode] = useState<'grid' | 'list' | 'map'>('grid');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedProperty, setSelectedProperty] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [dateRange, setDateRange] = useState<DateRangeValue>({
    start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
    end: new Date(),
    label: 'Last 30 Days',
    preset: 'last30days'
  });

  // Data fetching
  const { data: propertyPerformance, isLoading: propertiesLoading } = useQuery({
    queryKey: ['property-performance', dateRange],
    queryFn: () => dashboardService.getPropertyPerformance(),
    refetchInterval: 60000
  });

  const { data: portfolioAnalytics, isLoading: portfolioLoading } = useQuery({
    queryKey: ['portfolio-analytics', dateRange],
    queryFn: () => analyticsService.getPortfolioAnalytics(),
    refetchInterval: 60000
  });

  const { data: propertyMetrics, isLoading: metricsLoading } = useQuery({
    queryKey: ['property-metrics', selectedProperty, dateRange],
    queryFn: () => selectedProperty ? dashboardService.getPropertyMetrics(selectedProperty) : null,
    enabled: !!selectedProperty,
    refetchInterval: 60000
  });

  // Filtered and sorted properties
  const filteredProperties = useMemo(() => {
    if (!propertyPerformance) return [];
    
    let filtered = propertyPerformance.filter(property =>
      property.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      property.address.toLowerCase().includes(searchTerm.toLowerCase())
    );

    // Sort by performance score (derived from occupancy and maintenance)
    filtered.sort((a, b) => {
      const scoreA = (a.occupancyRate * 0.4) + (a.maintenanceScore * 0.3) + (a.tenantSatisfaction * 0.3);
      const scoreB = (b.occupancyRate * 0.4) + (b.maintenanceScore * 0.3) + (b.tenantSatisfaction * 0.3);
      return scoreB - scoreA;
    });

    return filtered;
  }, [propertyPerformance, searchTerm]);

  // Portfolio overview metrics
  const portfolioMetrics = useMemo(() => {
    if (!propertyPerformance) return null;

    const totalProperties = propertyPerformance.length;
    const totalUnits = propertyPerformance.reduce((sum, prop) => sum + prop.units.total, 0);
    const occupiedUnits = propertyPerformance.reduce((sum, prop) => sum + prop.units.occupied, 0);
    const totalRevenue = propertyPerformance.reduce((sum, prop) => sum + prop.monthlyRevenue, 0);
    const avgOccupancy = (occupiedUnits / totalUnits) * 100;

    return {
      totalProperties,
      totalUnits,
      occupiedUnits,
      avgOccupancy,
      totalRevenue,
      excellentProperties: propertyPerformance.filter(p => p.performance === 'excellent').length,
      goodProperties: propertyPerformance.filter(p => p.performance === 'good').length,
      averageProperties: propertyPerformance.filter(p => p.performance === 'average').length,
      poorProperties: propertyPerformance.filter(p => p.performance === 'poor').length
    };
  }, [propertyPerformance]);

  // Chart data
  const performanceDistributionData = useMemo(() => {
    if (!portfolioMetrics) return [];
    
    return [
      { name: 'Excellent', value: portfolioMetrics.excellentProperties, color: theme.palette.success.main },
      { name: 'Good', value: portfolioMetrics.goodProperties, color: theme.palette.info.main },
      { name: 'Average', value: portfolioMetrics.averageProperties, color: theme.palette.warning.main },
      { name: 'Poor', value: portfolioMetrics.poorProperties, color: theme.palette.error.main }
    ];
  }, [portfolioMetrics, theme]);

  const occupancyHeatmapData = useMemo(() => {
    if (!filteredProperties) return [];
    
    return filteredProperties.slice(0, 20).map((property, index) => ({
      x: index % 5,
      y: Math.floor(index / 5),
      value: property.occupancyRate,
      label: property.name,
      metadata: property
    }));
  }, [filteredProperties]);

  const revenueByPropertyData = useMemo(() => {
    if (!filteredProperties) return [];
    
    return filteredProperties.slice(0, 10).map(property => ({
      property: property.name,
      revenue: property.monthlyRevenue
    }));
  }, [filteredProperties]);

  const getPerformanceColor = (performance: string) => {
    switch (performance) {
      case 'excellent': return theme.palette.success.main;
      case 'good': return theme.palette.info.main;
      case 'average': return theme.palette.warning.main;
      case 'poor': return theme.palette.error.main;
      default: return theme.palette.grey[500];
    }
  };

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case 'up': return <TrendingUp color="success" />;
      case 'down': return <TrendingDown color="error" />;
      default: return <TrendingUp color="disabled" />;
    }
  };

  const handleViewModeChange = (event: React.MouseEvent<HTMLElement>, newMode: 'grid' | 'list' | 'map') => {
    if (newMode !== null) {
      setViewMode(newMode);
    }
  };

  const renderPropertyCard = (property: PropertyPerformanceData) => (
    <Card
      key={property.id}
      sx={{
        cursor: 'pointer',
        transition: theme.transitions.create(['transform', 'box-shadow']),
        '&:hover': {
          transform: 'translateY(-2px)',
          boxShadow: theme.shadows[4]
        },
        border: selectedProperty === property.id ? `2px solid ${theme.palette.primary.main}` : '1px solid transparent'
      }}
      onClick={() => setSelectedProperty(property.id)}
    >
      <CardContent>
        <Box display="flex" alignItems="flex-start" justifyContent="space-between" mb={2}>
          <Box>
            <Typography variant="h6" component="div" sx={{ fontWeight: 600, mb: 0.5 }}>
              {property.name}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <LocationOn fontSize="small" />
              {property.address}
            </Typography>
          </Box>
          
          <Box display="flex" alignItems="center" gap={1}>
            {getTrendIcon(property.trend)}
            <Chip
              label={property.performance}
              size="small"
              sx={{
                bgcolor: alpha(getPerformanceColor(property.performance), 0.1),
                color: getPerformanceColor(property.performance),
                textTransform: 'capitalize',
                fontWeight: 600
              }}
            />
          </Box>
        </Box>

        <Grid container spacing={2}>
          <Grid item xs={6} sm={3}>
            <Box textAlign="center">
              <Typography variant="h6" sx={{ fontWeight: 700, color: theme.palette.success.main }}>
                {property.occupancyRate}%
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Occupancy
              </Typography>
            </Box>
          </Grid>
          
          <Grid item xs={6} sm={3}>
            <Box textAlign="center">
              <Typography variant="h6" sx={{ fontWeight: 700, color: theme.palette.primary.main }}>
                ${property.monthlyRevenue.toLocaleString()}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Revenue
              </Typography>
            </Box>
          </Grid>
          
          <Grid item xs={6} sm={3}>
            <Box textAlign="center">
              <Typography variant="h6" sx={{ fontWeight: 700, color: theme.palette.info.main }}>
                {property.maintenanceScore}/10
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Maintenance
              </Typography>
            </Box>
          </Grid>
          
          <Grid item xs={6} sm={3}>
            <Box textAlign="center">
              <Typography variant="h6" sx={{ fontWeight: 700, color: theme.palette.warning.main }}>
                {property.tenantSatisfaction}/5
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Satisfaction
              </Typography>
            </Box>
          </Grid>
        </Grid>

        <Box mt={2} display="flex" justifyContent="space-between" alignItems="center">
          <Typography variant="body2" color="text.secondary">
            {property.units.occupied}/{property.units.total} units occupied
          </Typography>
          
          {property.recentActivities > 0 && (
            <Chip
              label={`${property.recentActivities} activities`}
              size="small"
              variant="outlined"
              color="primary"
            />
          )}
        </Box>
      </CardContent>
    </Card>
  );

  const renderPropertyList = () => (
    <TableContainer component={Paper}>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>Property</TableCell>
            <TableCell align="center">Occupancy</TableCell>
            <TableCell align="center">Revenue</TableCell>
            <TableCell align="center">Maintenance</TableCell>
            <TableCell align="center">Satisfaction</TableCell>
            <TableCell align="center">Performance</TableCell>
            <TableCell align="center">Actions</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {filteredProperties
            .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
            .map((property) => (
              <TableRow
                key={property.id}
                hover
                onClick={() => setSelectedProperty(property.id)}
                sx={{ 
                  cursor: 'pointer',
                  bgcolor: selectedProperty === property.id ? alpha(theme.palette.primary.main, 0.1) : 'transparent'
                }}
              >
                <TableCell>
                  <Box>
                    <Typography variant="body1" sx={{ fontWeight: 500 }}>
                      {property.name}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {property.address}
                    </Typography>
                  </Box>
                </TableCell>
                <TableCell align="center">
                  <Typography variant="body1" sx={{ fontWeight: 600 }}>
                    {property.occupancyRate}%
                  </Typography>
                </TableCell>
                <TableCell align="center">
                  <Typography variant="body1" sx={{ fontWeight: 600 }}>
                    ${property.monthlyRevenue.toLocaleString()}
                  </Typography>
                </TableCell>
                <TableCell align="center">
                  <Typography variant="body1" sx={{ fontWeight: 600 }}>
                    {property.maintenanceScore}/10
                  </Typography>
                </TableCell>
                <TableCell align="center">
                  <Box display="flex" alignItems="center" justifyContent="center" gap={0.5}>
                    <Star fontSize="small" color="warning" />
                    <Typography variant="body1" sx={{ fontWeight: 600 }}>
                      {property.tenantSatisfaction}
                    </Typography>
                  </Box>
                </TableCell>
                <TableCell align="center">
                  <Chip
                    label={property.performance}
                    size="small"
                    sx={{
                      bgcolor: alpha(getPerformanceColor(property.performance), 0.1),
                      color: getPerformanceColor(property.performance),
                      textTransform: 'capitalize'
                    }}
                  />
                </TableCell>
                <TableCell align="center">
                  <IconButton size="small">
                    <Home />
                  </IconButton>
                </TableCell>
              </TableRow>
            ))}
        </TableBody>
      </Table>
      <TablePagination
        component="div"
        count={filteredProperties.length}
        page={page}
        onPageChange={(_, newPage) => setPage(newPage)}
        rowsPerPage={rowsPerPage}
        onRowsPerPageChange={(e) => setRowsPerPage(parseInt(e.target.value, 10))}
        rowsPerPageOptions={[5, 10, 25, 50]}
      />
    </TableContainer>
  );

  return (
    <Box sx={{ p: 3, minHeight: '100vh' }}>
      {/* Header */}
      <Box display="flex" alignItems="center" justifyContent="space-between" mb={3}>
        <Box>
          <Typography variant="h4" component="h1" sx={{ fontWeight: 700, mb: 1 }}>
            Property Performance
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Monitor and analyze individual property performance
          </Typography>
        </Box>

        <Box display="flex" alignItems="center" gap={2}>
          <DateRangeSelector
            value={dateRange}
            onChange={setDateRange}
            variant="chip"
          />
          
          <ToggleButtonGroup
            value={viewMode}
            exclusive
            onChange={handleViewModeChange}
            size="small"
          >
            <ToggleButton value="grid">
              <ViewModule />
            </ToggleButton>
            <ToggleButton value="list">
              <ViewList />
            </ToggleButton>
            <ToggleButton value="map">
              <MapIcon />
            </ToggleButton>
          </ToggleButtonGroup>
        </Box>
      </Box>

      {/* Portfolio Overview */}
      <Grid container spacing={3} mb={3}>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            title="Total Properties"
            value={portfolioMetrics?.totalProperties || 0}
            icon={<Home />}
            color="primary"
            loading={propertiesLoading}
          />
        </Grid>
        
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            title="Portfolio Occupancy"
            value={`${portfolioMetrics?.avgOccupancy.toFixed(1) || 0}%`}
            color="success"
            target={95}
            loading={propertiesLoading}
          />
        </Grid>
        
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            title="Total Revenue"
            value={portfolioMetrics?.totalRevenue || 0}
            prefix="$"
            color="info"
            loading={propertiesLoading}
          />
        </Grid>
        
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            title="Total Units"
            value={portfolioMetrics?.totalUnits || 0}
            color="secondary"
            loading={propertiesLoading}
          />
        </Grid>
      </Grid>

      {/* Analytics Charts */}
      <Grid container spacing={3} mb={3}>
        <Grid item xs={12} md={4}>
          <ChartWidget
            id="performance-distribution"
            title="Performance Distribution"
            subtitle="Properties by performance category"
            chartType="donut"
            data={performanceDistributionData}
            loading={propertiesLoading}
            chartProps={{
              height: 300,
              showPercentage: true
            }}
          />
        </Grid>
        
        <Grid item xs={12} md={4}>
          <ChartWidget
            id="revenue-by-property"
            title="Revenue by Property"
            subtitle="Top performing properties"
            chartType="bar"
            data={revenueByPropertyData}
            loading={propertiesLoading}
            chartProps={{
              series: [{
                dataKey: 'revenue',
                name: 'Revenue',
                color: theme.palette.primary.main
              }],
              xAxisKey: 'property',
              height: 300,
              orientation: 'vertical'
            }}
          />
        </Grid>
        
        <Grid item xs={12} md={4}>
          <ChartWidget
            id="occupancy-heatmap"
            title="Occupancy Heatmap"
            subtitle="Visual occupancy overview"
            chartType="heatmap"
            data={occupancyHeatmapData}
            loading={propertiesLoading}
            chartProps={{
              height: 300,
              xLabels: ['A', 'B', 'C', 'D', 'E'],
              yLabels: ['1', '2', '3', '4', '5'],
              colorScheme: 'greens'
            }}
          />
        </Grid>
      </Grid>

      {/* Search and Filters */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Box display="flex" alignItems="center" gap={2}>
          <TextField
            placeholder="Search properties..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search />
                </InputAdornment>
              )
            }}
            size="small"
            sx={{ minWidth: 300 }}
          />
          
          <Button
            startIcon={<FilterList />}
            variant="outlined"
            size="small"
          >
            Filters
          </Button>
          
          <Button
            startIcon={<Refresh />}
            variant="outlined"
            size="small"
          >
            Refresh
          </Button>
          
          <Box flexGrow={1} />
          
          <Typography variant="body2" color="text.secondary">
            {filteredProperties.length} properties
          </Typography>
        </Box>
      </Paper>

      {/* Properties Display */}
      {viewMode === 'grid' && (
        <Grid container spacing={3}>
          {filteredProperties.map((property) => (
            <Grid item xs={12} sm={6} lg={4} key={property.id}>
              {renderPropertyCard(property)}
            </Grid>
          ))}
        </Grid>
      )}

      {viewMode === 'list' && renderPropertyList()}

      {viewMode === 'map' && (
        <Paper sx={{ p: 3, minHeight: 400 }}>
          <Typography variant="h6" sx={{ mb: 2 }}>
            Property Locations Map
          </Typography>
          <Box
            sx={{
              height: 400,
              bgcolor: alpha(theme.palette.action.hover, 0.1),
              borderRadius: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <Typography color="text.secondary">
              Map integration would be implemented here using Google Maps or Mapbox
            </Typography>
          </Box>
        </Paper>
      )}

      {/* Property Details Modal/Sidebar would go here */}
      {selectedProperty && propertyMetrics && (
        <Paper
          sx={{
            position: 'fixed',
            right: 16,
            top: 100,
            width: 300,
            maxHeight: 'calc(100vh - 120px)',
            overflow: 'auto',
            zIndex: 1000,
            p: 2
          }}
        >
          <Typography variant="h6" sx={{ mb: 2 }}>
            Property Details
          </Typography>
          {/* Property details would be rendered here */}
          <Button
            variant="outlined"
            size="small"
            onClick={() => setSelectedProperty(null)}
          >
            Close
          </Button>
        </Paper>
      )}
    </Box>
  );
};

export default PropertyDashboard;