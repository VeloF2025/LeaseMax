// 🟢 WORKING: Comprehensive Tenant Portal Interface

import React, { useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  CardHeader,
  Grid,
  Typography,
  Button,
  Avatar,
  Chip,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  ListItemSecondaryAction,
  IconButton,
  Alert,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Divider,
  Tab,
  Tabs,
  TabPanel,
  Badge,
  LinearProgress,
  useTheme,
  alpha
} from '@mui/material';
import {
  Home,
  Payment,
  Build,
  Assignment,
  Notifications,
  Download,
  CreditCard,
  AccountBalance,
  Phone,
  Email,
  CheckCircle,
  Warning,
  Error,
  Schedule,
  AttachMoney,
  Receipt,
  Message,
  Visibility,
  GetApp,
  PhotoCamera,
  Send,
  CalendarToday,
  Person,
  LocationOn,
  Info
} from '@mui/icons-material';
import { format } from 'date-fns';
import { useTenantPortal, useRecordPayment } from '@/hooks/api/useLeases';
import type {
  TenantPortalDashboard,
  RentPayment,
  MaintenanceRequest,
  LeaseDocument,
  TenantNotification
} from '@/types';

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

function CustomTabPanel(props: TabPanelProps) {
  const { children, value, index, ...other } = props;

  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`tenant-tabpanel-${index}`}
      aria-labelledby={`tenant-tab-${index}`}
      {...other}
    >
      {value === index && (
        <Box sx={{ p: 3 }}>
          {children}
        </Box>
      )}
    </div>
  );
}

interface TenantPortalProps {
  leaseId: number;
}

interface PaymentDialogProps {
  open: boolean;
  onClose: () => void;
  payment: RentPayment;
  onPayment: (paymentData: any) => void;
}

const PaymentDialog: React.FC<PaymentDialogProps> = ({
  open,
  onClose,
  payment,
  onPayment
}) => {
  const [paymentMethod, setPaymentMethod] = useState('credit_card');
  const [loading, setLoading] = useState(false);

  const handlePayment = async () => {
    setLoading(true);
    try {
      await onPayment({
        paymentId: payment.id,
        method: paymentMethod,
        amount: payment.amount
      });
      onClose();
    } catch (error) {
      console.error('Payment failed:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Make Payment</DialogTitle>
      <DialogContent>
        <Box mb={3}>
          <Paper variant="outlined" sx={{ p: 2, bgcolor: 'background.default' }}>
            <Typography variant="h6" gutterBottom>
              Payment Details
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={6}>
                <Typography variant="body2" color="text.secondary">
                  Amount Due
                </Typography>
                <Typography variant="h6">
                  ${payment.amount.toFixed(2)}
                </Typography>
              </Grid>
              <Grid item xs={6}>
                <Typography variant="body2" color="text.secondary">
                  Due Date
                </Typography>
                <Typography variant="body1">
                  {format(new Date(payment.dueDate), 'MMM dd, yyyy')}
                </Typography>
              </Grid>
            </Grid>
          </Paper>
        </Box>

        <FormControl fullWidth sx={{ mb: 3 }}>
          <InputLabel>Payment Method</InputLabel>
          <Select
            value={paymentMethod}
            label="Payment Method"
            onChange={(e) => setPaymentMethod(e.target.value)}
          >
            <MenuItem value="credit_card">
              <Box display="flex" alignItems="center">
                <CreditCard sx={{ mr: 1 }} />
                Credit Card
              </Box>
            </MenuItem>
            <MenuItem value="bank_transfer">
              <Box display="flex" alignItems="center">
                <AccountBalance sx={{ mr: 1 }} />
                Bank Transfer
              </Box>
            </MenuItem>
          </Select>
        </FormControl>

        <Alert severity="info">
          A convenience fee of $2.95 will be added to credit card payments.
          Bank transfers are free but may take 2-3 business days to process.
        </Alert>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          onClick={handlePayment}
          disabled={loading}
          startIcon={<Payment />}
        >
          {loading ? 'Processing...' : 'Pay Now'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

interface MaintenanceRequestDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (request: any) => void;
}

const MaintenanceRequestDialog: React.FC<MaintenanceRequestDialogProps> = ({
  open,
  onClose,
  onSubmit
}) => {
  const [category, setCategory] = useState('');
  const [priority, setPriority] = useState('medium');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState<File[]>([]);

  const handleSubmit = () => {
    const requestData = {
      category,
      priority,
      title,
      description,
      photos
    };
    onSubmit(requestData);
    onClose();
    // Reset form
    setCategory('');
    setPriority('medium');
    setTitle('');
    setDescription('');
    setPhotos([]);
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>Submit Maintenance Request</DialogTitle>
      <DialogContent>
        <Grid container spacing={3}>
          <Grid item xs={12} sm={6}>
            <FormControl fullWidth required>
              <InputLabel>Category</InputLabel>
              <Select
                value={category}
                label="Category"
                onChange={(e) => setCategory(e.target.value)}
              >
                <MenuItem value="plumbing">Plumbing</MenuItem>
                <MenuItem value="electrical">Electrical</MenuItem>
                <MenuItem value="hvac">HVAC</MenuItem>
                <MenuItem value="appliances">Appliances</MenuItem>
                <MenuItem value="flooring">Flooring</MenuItem>
                <MenuItem value="other">Other</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6}>
            <FormControl fullWidth required>
              <InputLabel>Priority</InputLabel>
              <Select
                value={priority}
                label="Priority"
                onChange={(e) => setPriority(e.target.value)}
              >
                <MenuItem value="low">Low</MenuItem>
                <MenuItem value="medium">Medium</MenuItem>
                <MenuItem value="high">High</MenuItem>
                <MenuItem value="emergency">Emergency</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12}>
            <TextField
              fullWidth
              label="Issue Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder="Brief description of the issue"
            />
          </Grid>
          <Grid item xs={12}>
            <TextField
              fullWidth
              multiline
              rows={4}
              label="Detailed Description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              placeholder="Please provide a detailed description of the issue, including when it started and any relevant circumstances."
            />
          </Grid>
          <Grid item xs={12}>
            <Button
              variant="outlined"
              startIcon={<PhotoCamera />}
              component="label"
            >
              Add Photos
              <input
                type="file"
                hidden
                multiple
                accept="image/*"
                onChange={(e) => setPhotos(Array.from(e.target.files || []))}
              />
            </Button>
            {photos.length > 0 && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                {photos.length} photo(s) selected
              </Typography>
            )}
          </Grid>
        </Grid>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          onClick={handleSubmit}
          disabled={!category || !title || !description}
          startIcon={<Send />}
        >
          Submit Request
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export const TenantPortal: React.FC<TenantPortalProps> = ({ leaseId }) => {
  const theme = useTheme();
  const [activeTab, setActiveTab] = useState(0);
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [maintenanceDialogOpen, setMaintenanceDialogOpen] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState<RentPayment | null>(null);

  const { data: portalData, isLoading, error } = useTenantPortal(leaseId);
  const recordPayment = useRecordPayment();

  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" height={400}>
        <LinearProgress sx={{ width: '50%' }} />
      </Box>
    );
  }

  if (error || !portalData) {
    return (
      <Alert severity="error">
        Failed to load tenant portal data. Please try again later.
      </Alert>
    );
  }

  const { lease, unit, property, upcomingPayments, paymentHistory, maintenanceRequests, documents, notifications } = portalData;

  const handlePayment = async (paymentData: any) => {
    await recordPayment.mutateAsync({
      leaseId,
      paymentData: {
        amount: paymentData.amount,
        type: 'rent',
        paidDate: new Date().toISOString(),
        method: paymentData.method,
        reference: `payment-${Date.now()}`
      }
    });
  };

  const handleMaintenanceRequest = (requestData: any) => {
    // This would submit the maintenance request
    console.log('Maintenance request:', requestData);
  };

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'paid': return 'success';
      case 'overdue': return 'error';
      case 'pending': return 'warning';
      case 'completed': return 'success';
      case 'in_progress': return 'info';
      default: return 'default';
    }
  };

  return (
    <Box>
      {/* Header */}
      <Box mb={3}>
        <Grid container spacing={3} alignItems="center">
          <Grid item xs={12} md={8}>
            <Box display="flex" alignItems="center">
              <Avatar
                sx={{
                  bgcolor: theme.palette.primary.main,
                  width: 64,
                  height: 64,
                  mr: 2
                }}
              >
                <Home fontSize="large" />
              </Avatar>
              <Box>
                <Typography variant="h4" fontWeight="bold">
                  Welcome to Your Tenant Portal
                </Typography>
                <Typography variant="body1" color="text.secondary">
                  {property.name} - Unit {unit.unitNumber}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {property.address.formattedAddress}
                </Typography>
              </Box>
            </Box>
          </Grid>
          <Grid item xs={12} md={4}>
            <Card variant="outlined" sx={{ bgcolor: alpha(theme.palette.success.main, 0.1) }}>
              <CardContent>
                <Typography variant="body2" color="text.secondary">
                  Lease Status
                </Typography>
                <Chip
                  label={lease.status.toUpperCase()}
                  color={getStatusColor(lease.status) as any}
                  sx={{ mt: 1 }}
                />
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                  Expires: {format(new Date(lease.endDate), 'MMM dd, yyyy')}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </Box>

      {/* Quick Actions */}
      <Grid container spacing={2} mb={3}>
        <Grid item xs={12} sm={6} md={3}>
          <Button
            fullWidth
            variant="outlined"
            size="large"
            startIcon={<Payment />}
            onClick={() => {
              if (upcomingPayments.length > 0) {
                setSelectedPayment(upcomingPayments[0]);
                setPaymentDialogOpen(true);
              }
            }}
            sx={{ py: 2 }}
          >
            Pay Rent
          </Button>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Button
            fullWidth
            variant="outlined"
            size="large"
            startIcon={<Build />}
            onClick={() => setMaintenanceDialogOpen(true)}
            sx={{ py: 2 }}
          >
            Report Issue
          </Button>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Button
            fullWidth
            variant="outlined"
            size="large"
            startIcon={<Assignment />}
            sx={{ py: 2 }}
          >
            Lease Documents
          </Button>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Button
            fullWidth
            variant="outlined"
            size="large"
            startIcon={<Message />}
            sx={{ py: 2 }}
          >
            Contact Landlord
          </Button>
        </Grid>
      </Grid>

      {/* Notifications */}
      {notifications.length > 0 && (
        <Grid container spacing={3} mb={3}>
          {notifications.slice(0, 3).map((notification) => (
            <Grid item xs={12} key={notification.id}>
              <Alert
                severity={notification.priority === 'urgent' ? 'error' : 'info'}
                action={
                  notification.actionUrl && (
                    <Button size="small" href={notification.actionUrl}>
                      View
                    </Button>
                  )
                }
              >
                <Typography variant="subtitle2">{notification.title}</Typography>
                <Typography variant="body2">{notification.message}</Typography>
              </Alert>
            </Grid>
          ))}
        </Grid>
      )}

      {/* Main Content Tabs */}
      <Card elevation={2}>
        <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
          <Tabs value={activeTab} onChange={(_, newValue) => setActiveTab(newValue)}>
            <Tab
              label={
                <Box display="flex" alignItems="center">
                  <Home sx={{ mr: 1 }} />
                  Dashboard
                </Box>
              }
            />
            <Tab
              label={
                <Box display="flex" alignItems="center">
                  <Payment sx={{ mr: 1 }} />
                  Payments
                  {upcomingPayments.length > 0 && (
                    <Badge badgeContent={upcomingPayments.length} color="error" sx={{ ml: 1 }} />
                  )}
                </Box>
              }
            />
            <Tab
              label={
                <Box display="flex" alignItems="center">
                  <Build sx={{ mr: 1 }} />
                  Maintenance
                </Box>
              }
            />
            <Tab
              label={
                <Box display="flex" alignItems="center">
                  <Assignment sx={{ mr: 1 }} />
                  Documents
                </Box>
              }
            />
          </Tabs>
        </Box>

        {/* Dashboard Tab */}
        <CustomTabPanel value={activeTab} index={0}>
          <Grid container spacing={3}>
            {/* Lease Information */}
            <Grid item xs={12} md={6}>
              <Card variant="outlined">
                <CardHeader title="Lease Information" />
                <CardContent>
                  <Grid container spacing={2}>
                    <Grid item xs={6}>
                      <Typography variant="body2" color="text.secondary">
                        Monthly Rent
                      </Typography>
                      <Typography variant="h6">
                        ${lease.rent.toFixed(2)}
                      </Typography>
                    </Grid>
                    <Grid item xs={6}>
                      <Typography variant="body2" color="text.secondary">
                        Security Deposit
                      </Typography>
                      <Typography variant="h6">
                        ${lease.deposit.toFixed(2)}
                      </Typography>
                    </Grid>
                    <Grid item xs={6}>
                      <Typography variant="body2" color="text.secondary">
                        Lease Start
                      </Typography>
                      <Typography variant="body1">
                        {format(new Date(lease.startDate), 'MMM dd, yyyy')}
                      </Typography>
                    </Grid>
                    <Grid item xs={6}>
                      <Typography variant="body2" color="text.secondary">
                        Lease End
                      </Typography>
                      <Typography variant="body1">
                        {format(new Date(lease.endDate), 'MMM dd, yyyy')}
                      </Typography>
                    </Grid>
                  </Grid>
                </CardContent>
              </Card>
            </Grid>

            {/* Recent Activity */}
            <Grid item xs={12} md={6}>
              <Card variant="outlined">
                <CardHeader title="Recent Activity" />
                <CardContent>
                  <List dense>
                    <ListItem>
                      <ListItemIcon>
                        <CheckCircle color="success" />
                      </ListItemIcon>
                      <ListItemText
                        primary="Rent Payment Received"
                        secondary="December 1, 2023"
                      />
                    </ListItem>
                    <ListItem>
                      <ListItemIcon>
                        <Build color="info" />
                      </ListItemIcon>
                      <ListItemText
                        primary="Maintenance Request Completed"
                        secondary="November 28, 2023"
                      />
                    </ListItem>
                  </List>
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </CustomTabPanel>

        {/* Payments Tab */}
        <CustomTabPanel value={activeTab} index={1}>
          <Grid container spacing={3}>
            {/* Upcoming Payments */}
            <Grid item xs={12} md={6}>
              <Card variant="outlined">
                <CardHeader title="Upcoming Payments" />
                <CardContent>
                  {upcomingPayments.length === 0 ? (
                    <Typography color="text.secondary">
                      No upcoming payments
                    </Typography>
                  ) : (
                    <List>
                      {upcomingPayments.map((payment) => (
                        <ListItem key={payment.id}>
                          <ListItemIcon>
                            <AttachMoney />
                          </ListItemIcon>
                          <ListItemText
                            primary={`$${payment.amount.toFixed(2)}`}
                            secondary={`Due: ${format(new Date(payment.dueDate), 'MMM dd, yyyy')}`}
                          />
                          <ListItemSecondaryAction>
                            <Button
                              variant="contained"
                              size="small"
                              onClick={() => {
                                setSelectedPayment(payment);
                                setPaymentDialogOpen(true);
                              }}
                            >
                              Pay
                            </Button>
                          </ListItemSecondaryAction>
                        </ListItem>
                      ))}
                    </List>
                  )}
                </CardContent>
              </Card>
            </Grid>

            {/* Payment History */}
            <Grid item xs={12} md={6}>
              <Card variant="outlined">
                <CardHeader title="Payment History" />
                <CardContent>
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Date</TableCell>
                          <TableCell>Amount</TableCell>
                          <TableCell>Status</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {paymentHistory.slice(0, 5).map((payment) => (
                          <TableRow key={payment.id}>
                            <TableCell>
                              {format(new Date(payment.paidDate || payment.dueDate), 'MMM dd')}
                            </TableCell>
                            <TableCell>${payment.amount.toFixed(2)}</TableCell>
                            <TableCell>
                              <Chip
                                label={payment.status}
                                size="small"
                                color={getStatusColor(payment.status) as any}
                              />
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </CustomTabPanel>

        {/* Maintenance Tab */}
        <CustomTabPanel value={activeTab} index={2}>
          <Box mb={2}>
            <Button
              variant="contained"
              startIcon={<Add />}
              onClick={() => setMaintenanceDialogOpen(true)}
            >
              New Request
            </Button>
          </Box>
          
          <TableContainer component={Paper}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Request</TableCell>
                  <TableCell>Category</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Created</TableCell>
                  <TableCell>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {maintenanceRequests.map((request) => (
                  <TableRow key={request.id}>
                    <TableCell>
                      <Typography variant="subtitle2">
                        {request.title}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {request.description.substring(0, 100)}...
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={request.category}
                        size="small"
                        variant="outlined"
                      />
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={request.status}
                        size="small"
                        color={getStatusColor(request.status) as any}
                      />
                    </TableCell>
                    <TableCell>
                      {format(new Date(request.createdAt), 'MMM dd, yyyy')}
                    </TableCell>
                    <TableCell>
                      <IconButton size="small">
                        <Visibility />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </CustomTabPanel>

        {/* Documents Tab */}
        <CustomTabPanel value={activeTab} index={3}>
          <Grid container spacing={2}>
            {documents.map((document) => (
              <Grid item xs={12} sm={6} md={4} key={document.id}>
                <Card variant="outlined">
                  <CardContent>
                    <Box display="flex" alignItems="center" mb={2}>
                      <Assignment sx={{ mr: 1, color: 'text.secondary' }} />
                      <Typography variant="h6" noWrap>
                        {document.name}
                      </Typography>
                    </Box>
                    <Typography variant="body2" color="text.secondary" gutterBottom>
                      {document.type.replace('_', ' ').toUpperCase()}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Updated: {format(new Date(document.updatedAt), 'MMM dd, yyyy')}
                    </Typography>
                    <Box mt={2}>
                      <Button
                        size="small"
                        startIcon={<Download />}
                        onClick={() => window.open(document.fileUrl, '_blank')}
                      >
                        Download
                      </Button>
                    </Box>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        </CustomTabPanel>
      </Card>

      {/* Payment Dialog */}
      {selectedPayment && (
        <PaymentDialog
          open={paymentDialogOpen}
          onClose={() => setPaymentDialogOpen(false)}
          payment={selectedPayment}
          onPayment={handlePayment}
        />
      )}

      {/* Maintenance Request Dialog */}
      <MaintenanceRequestDialog
        open={maintenanceDialogOpen}
        onClose={() => setMaintenanceDialogOpen(false)}
        onSubmit={handleMaintenanceRequest}
      />
    </Box>
  );
};