// 🟢 WORKING: Comprehensive tenant profile page with detailed information tabs
import React, { useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Avatar,
  Grid,
  Card,
  CardContent,
  Tabs,
  Tab,
  Button,
  IconButton,
  Tooltip,
  Chip,
  Divider,
  Stack,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  CircularProgress,
  Alert
} from '@mui/material';
import {
  Person,
  Edit,
  Phone,
  Email,
  Sms,
  Download,
  Add,
  Work,
  ContactPhone,
  Description,
  History,
  AttachMoney,
  Build,
  Message,
  Note,
  Warning
} from '@mui/icons-material';
import { useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSnackbar } from 'notistack';
import { format } from 'date-fns';

import { tenantService } from '../../services/tenant.service';
import { TenantUser, TenantNote, EmergencyContact } from '../../types/tenant';
import TenantStatusBadge from '../../components/tenants/TenantStatusBadge';
import PaymentHistoryChart from '../../components/tenants/PaymentHistoryChart';
import LeaseTimeline from '../../components/tenants/LeaseTimeline';
import EmergencyContactCard from '../../components/tenants/EmergencyContactCard';

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

const TabPanel: React.FC<TabPanelProps> = ({ children, value, index }) => (
  <div hidden={value !== index} style={{ paddingTop: '24px' }}>
    {value === index && children}
  </div>
);

const TenantProfile: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { enqueueSnackbar } = useSnackbar();
  const queryClient = useQueryClient();
  
  const [activeTab, setActiveTab] = useState(0);
  const [noteDialog, setNoteDialog] = useState({ open: false, note: null as TenantNote | null });
  const [contactDialog, setContactDialog] = useState({ open: false, contact: null as EmergencyContact | null });

  // Fetch tenant data
  const {
    data: tenant,
    isLoading: tenantLoading,
    error: tenantError
  } = useQuery({
    queryKey: ['tenant', id],
    queryFn: () => tenantService.getTenantById(Number(id)),
    enabled: !!id
  });

  // Fetch related data
  const { data: documents = [] } = useQuery({
    queryKey: ['tenant-documents', id],
    queryFn: () => tenantService.getTenantDocuments(Number(id)),
    enabled: !!id
  });

  const { data: leaseHistory = [] } = useQuery({
    queryKey: ['tenant-lease-history', id],
    queryFn: () => tenantService.getTenantLeaseHistory(Number(id)),
    enabled: !!id
  });

  const { data: paymentHistory = [] } = useQuery({
    queryKey: ['tenant-payment-history', id],
    queryFn: () => tenantService.getTenantPaymentHistory(Number(id)),
    enabled: !!id
  });

  const { data: emergencyContacts = [] } = useQuery({
    queryKey: ['tenant-emergency-contacts', id],
    queryFn: () => tenantService.getEmergencyContacts(Number(id)),
    enabled: !!id
  });

  const { data: notes = [] } = useQuery({
    queryKey: ['tenant-notes', id],
    queryFn: () => tenantService.getTenantNotes(Number(id)),
    enabled: !!id
  });

  const { data: communications = [] } = useQuery({
    queryKey: ['tenant-communications', id],
    queryFn: () => tenantService.getTenantCommunications(Number(id)),
    enabled: !!id
  });

  const { data: screening } = useQuery({
    queryKey: ['tenant-screening', id],
    queryFn: () => tenantService.getTenantScreening(Number(id)),
    enabled: !!id
  });

  // Mutations
  const addNoteMutation = useMutation({
    mutationFn: (note: Omit<TenantNote, 'id' | 'createdBy' | 'createdAt'>) =>
      tenantService.addTenantNote(Number(id), note),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenant-notes', id] });
      enqueueSnackbar('Note added successfully', { variant: 'success' });
      setNoteDialog({ open: false, note: null });
    }
  });

  // Utility functions
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  };

  const formatDate = (dateString: string) => {
    return format(new Date(dateString), 'MMM dd, yyyy');
  };

  const getInitials = (firstName: string, lastName: string) => {
    return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
  };

  const handleContact = (method: 'email' | 'phone' | 'sms') => {
    if (!tenant) return;
    
    switch (method) {
      case 'email':
        window.open(`mailto:${tenant.email}`, '_blank');
        break;
      case 'phone':
        if (tenant.phone) {
          window.open(`tel:${tenant.phone}`, '_blank');
        }
        break;
      case 'sms':
        if (tenant.phone) {
          window.open(`sms:${tenant.phone}`, '_blank');
        }
        break;
    }
  };

  const handleAddNote = (noteData: any) => {
    addNoteMutation.mutate({
      content: noteData.content,
      type: noteData.type || 'general',
      isPrivate: noteData.isPrivate || false,
      reminderDate: noteData.reminderDate
    });
  };

  if (tenantLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" height="400px">
        <CircularProgress />
      </Box>
    );
  }

  if (tenantError || !tenant) {
    return (
      <Box p={3}>
        <Alert severity="error">
          Failed to load tenant information. Please try again.
        </Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3 }}>
      {/* Header Section */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <Grid container spacing={3} alignItems="center">
          <Grid item>
            <Avatar
              src={tenant.avatar}
              sx={{ 
                width: 80, 
                height: 80,
                fontSize: '2rem',
                bgcolor: 'primary.main'
              }}
            >
              {!tenant.avatar && getInitials(tenant.firstName, tenant.lastName)}
            </Avatar>
          </Grid>
          
          <Grid item flexGrow={1}>
            <Box display="flex" alignItems="center" mb={1}>
              <Typography variant="h4" component="h1">
                {tenant.firstName} {tenant.lastName}
              </Typography>
              <Box ml={2}>
                <TenantStatusBadge 
                  type="general" 
                  status={tenant.isActive ? 'active' : 'inactive'} 
                />
              </Box>
            </Box>
            
            <Stack direction="row" spacing={2} alignItems="center" mb={2}>
              <Typography variant="body1" color="text.secondary">
                {tenant.email}
              </Typography>
              {tenant.phone && (
                <Typography variant="body1" color="text.secondary">
                  {tenant.phone}
                </Typography>
              )}
              <Typography variant="body2" color="text.secondary">
                Tenant since {formatDate(tenant.createdAt)}
              </Typography>
            </Stack>

            {tenant.lastLogin && (
              <Typography variant="body2" color="text.secondary">
                Last login: {formatDate(tenant.lastLogin)}
              </Typography>
            )}
          </Grid>
          
          <Grid item>
            <Stack direction="row" spacing={1}>
              <Tooltip title="Call">
                <IconButton 
                  onClick={() => handleContact('phone')}
                  disabled={!tenant.phone}
                  color="primary"
                >
                  <Phone />
                </IconButton>
              </Tooltip>
              
              <Tooltip title="Email">
                <IconButton 
                  onClick={() => handleContact('email')}
                  color="primary"
                >
                  <Email />
                </IconButton>
              </Tooltip>
              
              <Tooltip title="SMS">
                <IconButton 
                  onClick={() => handleContact('sms')}
                  disabled={!tenant.phone}
                  color="primary"
                >
                  <Sms />
                </IconButton>
              </Tooltip>
              
              <Button
                variant="outlined"
                startIcon={<Edit />}
                onClick={() => {/* Navigate to edit */}}
              >
                Edit
              </Button>
            </Stack>
          </Grid>
        </Grid>
      </Paper>

      {/* Tabs Navigation */}
      <Paper sx={{ mb: 3 }}>
        <Tabs
          value={activeTab}
          onChange={(_, newValue) => setActiveTab(newValue)}
          variant="scrollable"
          scrollButtons="auto"
        >
          <Tab icon={<Person />} label="Overview" />
          <Tab icon={<History />} label="Lease History" />
          <Tab icon={<AttachMoney />} label="Payments" />
          <Tab icon={<Build />} label="Maintenance" />
          <Tab icon={<Description />} label="Documents" />
          <Tab icon={<ContactPhone />} label="Contacts" />
          <Tab icon={<Message />} label="Communications" />
          <Tab icon={<Note />} label="Notes" />
        </Tabs>
      </Paper>

      {/* Tab Content */}
      <TabPanel value={activeTab} index={0}>
        {/* Overview Tab */}
        <Grid container spacing={3}>
          {/* Personal Information */}
          <Grid item xs={12} md={6}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Personal Information
                </Typography>
                <Stack spacing={2}>
                  <Box>
                    <Typography variant="body2" color="text.secondary">
                      Date of Birth
                    </Typography>
                    <Typography variant="body1">
                      {tenant.dateOfBirth ? formatDate(tenant.dateOfBirth) : 'Not provided'}
                    </Typography>
                  </Box>
                  
                  <Box>
                    <Typography variant="body2" color="text.secondary">
                      Email
                    </Typography>
                    <Typography variant="body1">{tenant.email}</Typography>
                  </Box>
                  
                  <Box>
                    <Typography variant="body2" color="text.secondary">
                      Phone
                    </Typography>
                    <Typography variant="body1">
                      {tenant.phone || 'Not provided'}
                    </Typography>
                  </Box>
                  
                  <Box>
                    <Typography variant="body2" color="text.secondary">
                      Account Status
                    </Typography>
                    <TenantStatusBadge 
                      type="general" 
                      status={tenant.isActive ? 'active' : 'inactive'} 
                    />
                  </Box>
                </Stack>
              </CardContent>
            </Card>
          </Grid>

          {/* Current Lease Information */}
          <Grid item xs={12} md={6}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Current Lease
                </Typography>
                {leaseHistory.find(lease => lease.status === 'active') ? (
                  <Stack spacing={2}>
                    {leaseHistory
                      .filter(lease => lease.status === 'active')
                      .map(lease => (
                        <Box key={lease.id}>
                          <Typography variant="body1" fontWeight="medium">
                            {lease.propertyName} - Unit {lease.unitNumber}
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            {formatCurrency(lease.monthlyRent)}/month
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            {formatDate(lease.startDate)} - {lease.endDate ? formatDate(lease.endDate) : 'Present'}
                          </Typography>
                          <Box mt={1}>
                            <TenantStatusBadge type="lease" status={lease.status} />
                          </Box>
                        </Box>
                      ))}
                  </Stack>
                ) : (
                  <Typography color="text.secondary">
                    No active lease
                  </Typography>
                )}
              </CardContent>
            </Card>
          </Grid>

          {/* Screening Information */}
          {screening && (
            <Grid item xs={12} md={6}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Screening Results
                  </Typography>
                  <Stack spacing={2}>
                    <Box>
                      <Typography variant="body2" color="text.secondary">
                        Credit Score
                      </Typography>
                      <Typography variant="body1">
                        {screening.creditScore || 'Not available'}
                      </Typography>
                    </Box>
                    
                    <Box>
                      <Typography variant="body2" color="text.secondary">
                        Background Check
                      </Typography>
                      <TenantStatusBadge 
                        type="screening" 
                        status={screening.backgroundCheckStatus} 
                      />
                    </Box>
                    
                    <Box>
                      <Typography variant="body2" color="text.secondary">
                        Overall Risk
                      </Typography>
                      <Chip
                        label={screening.overallRisk.toUpperCase()}
                        color={
                          screening.overallRisk === 'low' ? 'success' :
                          screening.overallRisk === 'medium' ? 'warning' : 'error'
                        }
                        size="small"
                      />
                    </Box>
                  </Stack>
                </CardContent>
              </Card>
            </Grid>
          )}

          {/* Quick Stats */}
          <Grid item xs={12} md={6}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Quick Stats
                </Typography>
                <Stack spacing={2}>
                  <Box display="flex" justifyContent="space-between">
                    <Typography variant="body2" color="text.secondary">
                      Total Leases
                    </Typography>
                    <Typography variant="body1" fontWeight="medium">
                      {leaseHistory.length}
                    </Typography>
                  </Box>
                  
                  <Box display="flex" justifyContent="space-between">
                    <Typography variant="body2" color="text.secondary">
                      Total Payments
                    </Typography>
                    <Typography variant="body1" fontWeight="medium">
                      {paymentHistory.length}
                    </Typography>
                  </Box>
                  
                  <Box display="flex" justifyContent="space-between">
                    <Typography variant="body2" color="text.secondary">
                      Documents
                    </Typography>
                    <Typography variant="body1" fontWeight="medium">
                      {documents.length}
                    </Typography>
                  </Box>
                  
                  <Box display="flex" justifyContent="space-between">
                    <Typography variant="body2" color="text.secondary">
                      Emergency Contacts
                    </Typography>
                    <Typography variant="body1" fontWeight="medium">
                      {emergencyContacts.length}
                    </Typography>
                  </Box>
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </TabPanel>

      <TabPanel value={activeTab} index={1}>
        {/* Lease History Tab */}
        <LeaseTimeline 
          leases={leaseHistory}
          onViewLease={(lease) => {/* Handle view lease */}}
        />
      </TabPanel>

      <TabPanel value={activeTab} index={2}>
        {/* Payments Tab */}
        <PaymentHistoryChart 
          payments={paymentHistory}
          chartType="line"
          showSummary={true}
          height={400}
        />
      </TabPanel>

      <TabPanel value={activeTab} index={3}>
        {/* Maintenance Tab */}
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Maintenance Requests
            </Typography>
            <Typography color="text.secondary">
              Maintenance request history will be displayed here.
            </Typography>
          </CardContent>
        </Card>
      </TabPanel>

      <TabPanel value={activeTab} index={4}>
        {/* Documents Tab */}
        <Card>
          <CardContent>
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
              <Typography variant="h6">
                Documents ({documents.length})
              </Typography>
              <Button variant="outlined" startIcon={<Add />}>
                Upload Document
              </Button>
            </Box>
            
            {documents.length === 0 ? (
              <Typography color="text.secondary">
                No documents uploaded yet.
              </Typography>
            ) : (
              <Grid container spacing={2}>
                {documents.map((doc) => (
                  <Grid item xs={12} sm={6} md={4} key={doc.id}>
                    <Paper sx={{ p: 2 }}>
                      <Typography variant="subtitle2" noWrap>
                        {doc.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {doc.type} • {formatDate(doc.uploadedAt)}
                      </Typography>
                      <Box display="flex" justifyContent="space-between" alignItems="center" mt={1}>
                        <TenantStatusBadge type="general" status={doc.verificationStatus} />
                        <IconButton size="small">
                          <Download />
                        </IconButton>
                      </Box>
                    </Paper>
                  </Grid>
                ))}
              </Grid>
            )}
          </CardContent>
        </Card>
      </TabPanel>

      <TabPanel value={activeTab} index={5}>
        {/* Emergency Contacts Tab */}
        <Card>
          <CardContent>
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
              <Typography variant="h6">
                Emergency Contacts ({emergencyContacts.length})
              </Typography>
              <Button variant="outlined" startIcon={<Add />}>
                Add Contact
              </Button>
            </Box>
            
            {emergencyContacts.length === 0 ? (
              <Typography color="text.secondary">
                No emergency contacts added yet.
              </Typography>
            ) : (
              <Grid container spacing={2}>
                {emergencyContacts.map((contact) => (
                  <Grid item xs={12} sm={6} md={4} key={contact.id}>
                    <EmergencyContactCard
                      contact={contact}
                      onEdit={() => setContactDialog({ open: true, contact })}
                      onCall={(phone) => window.open(`tel:${phone}`, '_blank')}
                      onEmail={(email) => window.open(`mailto:${email}`, '_blank')}
                    />
                  </Grid>
                ))}
              </Grid>
            )}
          </CardContent>
        </Card>
      </TabPanel>

      <TabPanel value={activeTab} index={6}>
        {/* Communications Tab */}
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Communication History ({communications.length})
            </Typography>
            <Typography color="text.secondary">
              Communication history will be displayed here.
            </Typography>
          </CardContent>
        </Card>
      </TabPanel>

      <TabPanel value={activeTab} index={7}>
        {/* Notes Tab */}
        <Card>
          <CardContent>
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
              <Typography variant="h6">
                Notes ({notes.length})
              </Typography>
              <Button 
                variant="outlined" 
                startIcon={<Add />}
                onClick={() => setNoteDialog({ open: true, note: null })}
              >
                Add Note
              </Button>
            </Box>
            
            {notes.length === 0 ? (
              <Typography color="text.secondary">
                No notes added yet.
              </Typography>
            ) : (
              <Stack spacing={2}>
                {notes.map((note) => (
                  <Paper key={note.id} sx={{ p: 2 }}>
                    <Box display="flex" justifyContent="space-between" alignItems="flex-start" mb={1}>
                      <Chip 
                        label={note.type} 
                        size="small" 
                        color={note.type === 'warning' ? 'warning' : 'default'}
                      />
                      <Typography variant="caption" color="text.secondary">
                        {formatDate(note.createdAt)} by {note.createdBy}
                      </Typography>
                    </Box>
                    <Typography variant="body2">
                      {note.content}
                    </Typography>
                  </Paper>
                ))}
              </Stack>
            )}
          </CardContent>
        </Card>
      </TabPanel>

      {/* Add Note Dialog */}
      <Dialog
        open={noteDialog.open}
        onClose={() => setNoteDialog({ open: false, note: null })}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Add Note</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Note Content"
              multiline
              rows={4}
              fullWidth
              variant="outlined"
            />
            {/* Add more fields as needed */}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setNoteDialog({ open: false, note: null })}>
            Cancel
          </Button>
          <Button variant="contained" onClick={() => {/* Handle add note */}}>
            Add Note
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default TenantProfile;