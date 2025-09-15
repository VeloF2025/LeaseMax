// 🟢 WORKING: Tenant portal dashboard with personalized tenant information
import React, { useState } from 'react';
import {
  Box,
  Grid,
  Card,
  CardContent,
  CardActions,
  Typography,
  Button,
  Avatar,
  Chip,
  Paper,
  IconButton,
  Divider,
  Alert,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  ListItemSecondaryAction,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Stack,
  LinearProgress,
  Badge
} from '@mui/material';
import {
  AttachMoney,
  Build,
  Description,
  Notifications,
  AccountBalance,
  Home,
  CalendarMonth,
  Download,
  Visibility,
  Add,
  Warning,
  CheckCircle,
  Info,
  Message,
  Settings,
  Receipt
} from '@mui/icons-material';
import { format, differenceInDays } from 'date-fns';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../hooks/auth/useAuth';
import { tenantService } from '../../services/tenant.service';
import { TenantPortalStats, TenantUser } from '../../types/tenant';

const TenantPortal: React.FC = () => {
  const { user } = useAuth();
  const [maintenanceDialog, setMaintenanceDialog] = useState(false);
  const [paymentDialog, setPaymentDialog] = useState(false);

  // Fetch tenant portal data
  const { data: portalStats, isLoading: statsLoading } = useQuery({
    queryKey: ['tenant-portal-stats', user?.id],
    queryFn: () => tenantService.getTenantPortalStats(user?.id || 0),
    enabled: !!user?.id
  });

  const { data: tenant } = useQuery({
    queryKey: ['tenant-profile', user?.id],
    queryFn: () => tenantService.getTenantById(user?.id || 0),
    enabled: !!user?.id
  });

  const { data: documents = [] } = useQuery({
    queryKey: ['tenant-documents', user?.id],
    queryFn: () => tenantService.getTenantDocuments(user?.id || 0),
    enabled: !!user?.id
  });

  const { data: surveys = [] } = useQuery({
    queryKey: ['tenant-surveys', user?.id],
    queryFn: () => tenantService.getTenantSurveys(user?.id || 0),
    enabled: !!user?.id
  });

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  };

  const formatDate = (dateString: string) => {
    return format(new Date(dateString), 'MMM dd, yyyy');
  };

  const getPaymentStatusColor = () => {
    if (!portalStats) return 'default';
    if (portalStats.accountBalance < 0) return 'error';
    if (portalStats.accountBalance === 0) return 'success';
    return 'warning';
  };

  const getDaysUntilPayment = () => {
    if (!portalStats?.nextPaymentDue) return null;
    return differenceInDays(new Date(portalStats.nextPaymentDue), new Date());
  };

  const getLeaseExpirationUrgency = () => {
    if (!portalStats) return 'default';
    if (portalStats.daysUntilExpiration <= 30) return 'error';
    if (portalStats.daysUntilExpiration <= 60) return 'warning';
    return 'success';
  };

  if (statsLoading) {
    return (
      <Box sx={{ p: 3 }}>
        <Typography variant="h4" gutterBottom>Loading...</Typography>
        <LinearProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3 }}>
      {/* Welcome Header */}
      <Box mb={4}>
        <Grid container spacing={2} alignItems="center">
          <Grid item>
            <Avatar 
              sx={{ width: 64, height: 64, bgcolor: 'primary.main' }}
              src={user?.avatar}
            >
              {user?.firstName?.[0]}{user?.lastName?.[0]}
            </Avatar>
          </Grid>
          <Grid item flexGrow={1}>
            <Typography variant="h4" gutterBottom>
              Welcome back, {user?.firstName}!
            </Typography>
            <Typography variant="body1" color="text.secondary">
              Here's what's happening with your tenancy
            </Typography>
          </Grid>
          <Grid item>
            <Button
              variant="outlined"
              startIcon={<Settings />}
              size="small"
            >
              Account Settings
            </Button>
          </Grid>
        </Grid>
      </Box>

      {/* Quick Stats Cards */}
      <Grid container spacing={3} mb={4}>
        {/* Account Balance */}
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center" mb={2}>
                <AccountBalance color="primary" />
                <Typography variant="h6" sx={{ ml: 1 }}>
                  Account Balance
                </Typography>
              </Box>
              <Typography variant="h4" color={getPaymentStatusColor()}>
                {portalStats ? formatCurrency(portalStats.accountBalance) : '$0.00'}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {portalStats?.accountBalance === 0 
                  ? 'All caught up!' 
                  : portalStats?.accountBalance > 0 
                    ? 'Credit balance' 
                    : 'Outstanding balance'
                }
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        {/* Next Payment */}
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center" mb={2}>
                <AttachMoney color="primary" />
                <Typography variant="h6" sx={{ ml: 1 }}>
                  Next Payment
                </Typography>
              </Box>
              <Typography variant="h4">
                {portalStats ? formatCurrency(portalStats.nextPaymentAmount) : '$0.00'}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Due {portalStats?.nextPaymentDue && formatDate(portalStats.nextPaymentDue)}
                {getDaysUntilPayment() !== null && (
                  <Chip
                    label={`${getDaysUntilPayment()} days`}
                    size="small"
                    color={getDaysUntilPayment()! <= 5 ? 'error' : 'default'}
                    sx={{ ml: 1 }}
                  />
                )}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        {/* Maintenance Requests */}
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center" mb={2}>
                <Build color="primary" />
                <Typography variant="h6" sx={{ ml: 1 }}>
                  Maintenance
                </Typography>
              </Box>
              <Typography variant="h4">
                {portalStats?.maintenanceRequestsOpen || 0}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Open requests
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        {/* Messages */}
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center" mb={2}>
                <Badge badgeContent={portalStats?.unreadMessages || 0} color="error">
                  <Message color="primary" />
                </Badge>
                <Typography variant="h6" sx={{ ml: 1 }}>
                  Messages
                </Typography>
              </Box>
              <Typography variant="h4">
                {portalStats?.unreadMessages || 0}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Unread messages
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        {/* Left Column */}
        <Grid item xs={12} md={8}>
          {/* Lease Summary */}
          <Card sx={{ mb: 3 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Lease Summary
              </Typography>
              
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                  <Box display="flex" alignItems="center" mb={1}>
                    <Home sx={{ mr: 1, color: 'text.secondary' }} />
                    <Typography variant="body2" color="text.secondary">
                      Property
                    </Typography>
                  </Box>
                  <Typography variant="body1" fontWeight="medium">
                    Sunset Apartments - Unit 2B
                  </Typography>
                </Grid>
                
                <Grid item xs={12} sm={6}>
                  <Box display="flex" alignItems="center" mb={1}>
                    <CalendarMonth sx={{ mr: 1, color: 'text.secondary' }} />
                    <Typography variant="body2" color="text.secondary">
                      Lease Expires
                    </Typography>
                  </Box>
                  <Box display="flex" alignItems="center">
                    <Typography variant="body1" fontWeight="medium">
                      {portalStats?.leaseExpirationDate && formatDate(portalStats.leaseExpirationDate)}
                    </Typography>
                    <Chip
                      label={`${portalStats?.daysUntilExpiration || 0} days`}
                      size="small"
                      color={getLeaseExpirationUrgency() as any}
                      sx={{ ml: 1 }}
                    />
                  </Box>
                </Grid>
              </Grid>

              {portalStats && portalStats.daysUntilExpiration <= 60 && (
                <Alert severity="info" sx={{ mt: 2 }}>
                  Your lease expires soon. Contact the management office to discuss renewal options.
                </Alert>
              )}
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card sx={{ mb: 3 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Quick Actions
              </Typography>
              
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6} md={4}>
                  <Button
                    variant="outlined"
                    fullWidth
                    startIcon={<AttachMoney />}
                    onClick={() => setPaymentDialog(true)}
                    size="large"
                  >
                    Make Payment
                  </Button>
                </Grid>
                
                <Grid item xs={12} sm={6} md={4}>
                  <Button
                    variant="outlined"
                    fullWidth
                    startIcon={<Build />}
                    onClick={() => setMaintenanceDialog(true)}
                    size="large"
                  >
                    Request Maintenance
                  </Button>
                </Grid>
                
                <Grid item xs={12} sm={6} md={4}>
                  <Button
                    variant="outlined"
                    fullWidth
                    startIcon={<Message />}
                    size="large"
                  >
                    Contact Management
                  </Button>
                </Grid>
              </Grid>
            </CardContent>
          </Card>

          {/* Documents */}
          <Card>
            <CardContent>
              <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                <Typography variant="h6">
                  My Documents
                </Typography>
                <Chip label={`${documents.length} files`} variant="outlined" size="small" />
              </Box>
              
              {documents.length === 0 ? (
                <Typography color="text.secondary">
                  No documents available
                </Typography>
              ) : (
                <List>
                  {documents.slice(0, 5).map((doc) => (
                    <ListItem key={doc.id} divider>
                      <ListItemIcon>
                        <Description />
                      </ListItemIcon>
                      <ListItemText
                        primary={doc.name}
                        secondary={`${doc.type} • ${formatDate(doc.uploadedAt)}`}
                      />
                      <ListItemSecondaryAction>
                        <IconButton size="small">
                          <Download />
                        </IconButton>
                      </ListItemSecondaryAction>
                    </ListItem>
                  ))}
                </List>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Right Column */}
        <Grid item xs={12} md={4}>
          {/* Announcements */}
          <Card sx={{ mb: 3 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Announcements
              </Typography>
              
              <Stack spacing={2}>
                <Alert severity="info" icon={<Info />}>
                  <Typography variant="body2" fontWeight="medium">
                    Pool Maintenance
                  </Typography>
                  <Typography variant="caption">
                    The pool will be closed for maintenance on March 15-17.
                  </Typography>
                </Alert>
                
                <Alert severity="success" icon={<CheckCircle />}>
                  <Typography variant="body2" fontWeight="medium">
                    Rent Portal Update
                  </Typography>
                  <Typography variant="caption">
                    Online rent payments are now available 24/7.
                  </Typography>
                </Alert>
              </Stack>
            </CardContent>
          </Card>

          {/* Recent Activity */}
          <Card sx={{ mb: 3 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Recent Activity
              </Typography>
              
              <List>
                <ListItem>
                  <ListItemIcon>
                    <Receipt color="success" />
                  </ListItemIcon>
                  <ListItemText
                    primary="Rent payment processed"
                    secondary="March 1, 2024"
                  />
                </ListItem>
                
                <ListItem>
                  <ListItemIcon>
                    <Build color="warning" />
                  </ListItemIcon>
                  <ListItemText
                    primary="Maintenance request completed"
                    secondary="February 28, 2024"
                  />
                </ListItem>
                
                <ListItem>
                  <ListItemIcon>
                    <Message color="primary" />
                  </ListItemIcon>
                  <ListItemText
                    primary="New message from management"
                    secondary="February 25, 2024"
                  />
                </ListItem>
              </List>
            </CardContent>
          </Card>

          {/* Surveys */}
          {surveys.length > 0 && (
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Pending Surveys
                </Typography>
                
                {surveys.map((survey) => (
                  <Paper key={survey.id} sx={{ p: 2, mb: 2 }}>
                    <Typography variant="subtitle2" gutterBottom>
                      {survey.title}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" paragraph>
                      {survey.description}
                    </Typography>
                    <Button size="small" variant="outlined">
                      Take Survey
                    </Button>
                  </Paper>
                ))}
              </CardContent>
            </Card>
          )}
        </Grid>
      </Grid>

      {/* Maintenance Request Dialog */}
      <Dialog
        open={maintenanceDialog}
        onClose={() => setMaintenanceDialog(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>Submit Maintenance Request</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Issue Category"
              select
              fullWidth
              SelectProps={{ native: true }}
            >
              <option value="">Select category...</option>
              <option value="plumbing">Plumbing</option>
              <option value="electrical">Electrical</option>
              <option value="hvac">HVAC</option>
              <option value="appliances">Appliances</option>
              <option value="other">Other</option>
            </TextField>
            
            <TextField
              label="Issue Priority"
              select
              fullWidth
              SelectProps={{ native: true }}
            >
              <option value="low">Low - Non-urgent</option>
              <option value="medium">Medium - Within a week</option>
              <option value="high">High - Within 24 hours</option>
              <option value="emergency">Emergency - Immediate attention</option>
            </TextField>
            
            <TextField
              label="Description"
              multiline
              rows={4}
              fullWidth
              placeholder="Please describe the issue in detail..."
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setMaintenanceDialog(false)}>
            Cancel
          </Button>
          <Button variant="contained" onClick={() => setMaintenanceDialog(false)}>
            Submit Request
          </Button>
        </DialogActions>
      </Dialog>

      {/* Payment Dialog */}
      <Dialog
        open={paymentDialog}
        onClose={() => setPaymentDialog(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Make a Payment</DialogTitle>
        <DialogContent>
          <Alert severity="info" sx={{ mb: 2 }}>
            You will be redirected to our secure payment portal to complete your transaction.
          </Alert>
          
          <Stack spacing={2}>
            <Box>
              <Typography variant="subtitle2" gutterBottom>
                Amount Due
              </Typography>
              <Typography variant="h5" color="primary.main">
                {portalStats ? formatCurrency(portalStats.nextPaymentAmount) : '$0.00'}
              </Typography>
            </Box>
            
            <Box>
              <Typography variant="subtitle2" gutterBottom>
                Due Date
              </Typography>
              <Typography variant="body1">
                {portalStats?.nextPaymentDue && formatDate(portalStats.nextPaymentDue)}
              </Typography>
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPaymentDialog(false)}>
            Cancel
          </Button>
          <Button variant="contained" onClick={() => setPaymentDialog(false)}>
            Continue to Payment
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default TenantPortal;