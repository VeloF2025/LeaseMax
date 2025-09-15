// 🟢 WORKING: Quick view modal for lease details

import React from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Box,
  Grid,
  Card,
  CardContent,
  Avatar,
  Chip,
  Divider,
  IconButton,
  List,
  ListItem,
  ListItemIcon,
  ListItemText
} from '@mui/material';
import {
  Close,
  Person,
  Home,
  Email,
  Phone,
  CalendarToday,
  AttachMoney,
  Description,
  Edit,
  Visibility,
  Print
} from '@mui/icons-material';
import { format } from 'date-fns';

import { LeaseStatusBadge } from './LeaseStatusBadge';
import { LeaseTermsDisplay } from './LeaseTermsDisplay';
import type { Lease } from '@/types';

interface LeaseQuickViewProps {
  lease: Lease;
  open: boolean;
  onClose: () => void;
  onEdit?: (lease: Lease) => void;
  onViewFull?: (lease: Lease) => void;
}

export const LeaseQuickView: React.FC<LeaseQuickViewProps> = ({
  lease,
  open,
  onClose,
  onEdit,
  onViewFull
}) => {
  return (
    <Dialog 
      open={open} 
      onClose={onClose} 
      maxWidth="md" 
      fullWidth
      PaperProps={{
        sx: { height: '80vh' }
      }}
    >
      <DialogTitle sx={{ pb: 1 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center">
          <Box>
            <Typography variant="h6" component="div">
              Lease #{lease.id} - Quick View
            </Typography>
            <Typography variant="body2" color="textSecondary">
              {lease.unit?.property?.name} • Unit {lease.unit?.unitNumber}
            </Typography>
          </Box>
          <Box display="flex" alignItems="center" gap={1}>
            <LeaseStatusBadge status={lease.status} size="small" />
            <IconButton onClick={onClose} size="small">
              <Close />
            </IconButton>
          </Box>
        </Box>
      </DialogTitle>

      <DialogContent dividers sx={{ p: 0 }}>
        <Box p={3}>
          <Grid container spacing={3}>
            {/* Tenant Information */}
            <Grid item xs={12} md={6}>
              <Card variant="outlined">
                <CardContent>
                  <Box display="flex" alignItems="center" gap={2} mb={2}>
                    <Avatar sx={{ width: 48, height: 48 }}>
                      {lease.tenant.firstName.charAt(0)}{lease.tenant.lastName.charAt(0)}
                    </Avatar>
                    <Box>
                      <Typography variant="h6">
                        {lease.tenant.firstName} {lease.tenant.lastName}
                      </Typography>
                      <Typography variant="body2" color="textSecondary">
                        Primary Tenant
                      </Typography>
                    </Box>
                  </Box>
                  
                  <List dense>
                    <ListItem sx={{ px: 0 }}>
                      <ListItemIcon sx={{ minWidth: 32 }}>
                        <Email fontSize="small" />
                      </ListItemIcon>
                      <ListItemText 
                        primary={lease.tenant.email}
                        primaryTypographyProps={{ variant: 'body2' }}
                      />
                    </ListItem>
                    
                    {lease.tenant.phone && (
                      <ListItem sx={{ px: 0 }}>
                        <ListItemIcon sx={{ minWidth: 32 }}>
                          <Phone fontSize="small" />
                        </ListItemIcon>
                        <ListItemText 
                          primary={lease.tenant.phone}
                          primaryTypographyProps={{ variant: 'body2' }}
                        />
                      </ListItem>
                    )}
                  </List>
                </CardContent>
              </Card>
            </Grid>

            {/* Property Information */}
            <Grid item xs={12} md={6}>
              <Card variant="outlined">
                <CardContent>
                  <Box display="flex" alignItems="center" gap={2} mb={2}>
                    <Avatar sx={{ width: 48, height: 48, bgcolor: 'primary.main' }}>
                      <Home />
                    </Avatar>
                    <Box>
                      <Typography variant="h6">
                        {lease.unit?.property?.name}
                      </Typography>
                      <Typography variant="body2" color="textSecondary">
                        Unit {lease.unit?.unitNumber}
                      </Typography>
                    </Box>
                  </Box>
                  
                  <Typography variant="body2" color="textSecondary" paragraph>
                    {lease.unit?.property?.address}
                  </Typography>
                  
                  <Box display="flex" gap={1} flexWrap="wrap">
                    <Chip 
                      label={`${lease.unit?.bedrooms || 0} bed`} 
                      size="small" 
                      variant="outlined" 
                    />
                    <Chip 
                      label={`${lease.unit?.bathrooms || 0} bath`} 
                      size="small" 
                      variant="outlined" 
                    />
                    {lease.unit?.squareFootage && (
                      <Chip 
                        label={`${lease.unit.squareFootage} sq ft`} 
                        size="small" 
                        variant="outlined" 
                      />
                    )}
                  </Box>
                </CardContent>
              </Card>
            </Grid>

            {/* Financial Summary */}
            <Grid item xs={12}>
              <Card variant="outlined">
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Financial Summary
                  </Typography>
                  
                  <Grid container spacing={3} textAlign="center">
                    <Grid item xs={3}>
                      <Typography variant="h4" color="primary" fontWeight="bold">
                        ${lease.rent.toLocaleString()}
                      </Typography>
                      <Typography variant="body2" color="textSecondary">
                        Monthly Rent
                      </Typography>
                    </Grid>
                    
                    <Grid item xs={3}>
                      <Typography variant="h4" color="success.main" fontWeight="bold">
                        ${lease.deposit.toLocaleString()}
                      </Typography>
                      <Typography variant="body2" color="textSecondary">
                        Security Deposit
                      </Typography>
                    </Grid>
                    
                    <Grid item xs={3}>
                      <Typography variant="h4" fontWeight="bold">
                        {lease.terms.duration}
                      </Typography>
                      <Typography variant="body2" color="textSecondary">
                        Months
                      </Typography>
                    </Grid>
                    
                    <Grid item xs={3}>
                      <Typography variant="h4" color="info.main" fontWeight="bold">
                        ${(lease.rent * lease.terms.duration).toLocaleString()}
                      </Typography>
                      <Typography variant="body2" color="textSecondary">
                        Total Value
                      </Typography>
                    </Grid>
                  </Grid>
                </CardContent>
              </Card>
            </Grid>

            {/* Lease Terms */}
            <Grid item xs={12}>
              <Card variant="outlined">
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Lease Terms
                  </Typography>
                  <LeaseTermsDisplay lease={lease} variant="summary" />
                </CardContent>
              </Card>
            </Grid>

            {/* Key Dates */}
            <Grid item xs={12} md={6}>
              <Card variant="outlined">
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Important Dates
                  </Typography>
                  
                  <List dense>
                    <ListItem sx={{ px: 0 }}>
                      <ListItemIcon sx={{ minWidth: 32 }}>
                        <CalendarToday fontSize="small" color="success" />
                      </ListItemIcon>
                      <ListItemText>
                        <Typography variant="body2" fontWeight="medium">
                          Lease Start
                        </Typography>
                        <Typography variant="body2" color="textSecondary">
                          {format(new Date(lease.startDate), 'MMMM d, yyyy')}
                        </Typography>
                      </ListItemText>
                    </ListItem>
                    
                    <ListItem sx={{ px: 0 }}>
                      <ListItemIcon sx={{ minWidth: 32 }}>
                        <CalendarToday fontSize="small" color="warning" />
                      </ListItemIcon>
                      <ListItemText>
                        <Typography variant="body2" fontWeight="medium">
                          Lease End
                        </Typography>
                        <Typography variant="body2" color="textSecondary">
                          {format(new Date(lease.endDate), 'MMMM d, yyyy')}
                        </Typography>
                      </ListItemText>
                    </ListItem>
                  </List>
                </CardContent>
              </Card>
            </Grid>

            {/* Additional Info */}
            <Grid item xs={12} md={6}>
              <Card variant="outlined">
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Additional Information
                  </Typography>
                  
                  <Box display="flex" flexDirection="column" gap={1}>
                    <Box display="flex" justifyContent="space-between" alignItems="center">
                      <Typography variant="body2">Renewals Available:</Typography>
                      <Chip 
                        label={lease.terms.renewalOption ? 'Yes' : 'No'}
                        color={lease.terms.renewalOption ? 'success' : 'error'}
                        size="small"
                      />
                    </Box>
                    
                    <Box display="flex" justifyContent="space-between" alignItems="center">
                      <Typography variant="body2">Pets Allowed:</Typography>
                      <Chip 
                        label={lease.terms.petPolicy.allowed ? 'Yes' : 'No'}
                        color={lease.terms.petPolicy.allowed ? 'info' : 'default'}
                        size="small"
                      />
                    </Box>
                    
                    <Box display="flex" justifyContent="space-between" alignItems="center">
                      <Typography variant="body2">Late Fee:</Typography>
                      <Typography variant="body2" fontWeight="medium">
                        ${lease.terms.lateFeeAmount} ({lease.terms.lateFeePortion}%)
                      </Typography>
                    </Box>

                    {lease.terms.earlyTerminationFee && (
                      <Box display="flex" justifyContent="space-between" alignItems="center">
                        <Typography variant="body2">Early Termination Fee:</Typography>
                        <Typography variant="body2" fontWeight="medium">
                          ${lease.terms.earlyTerminationFee.toLocaleString()}
                        </Typography>
                      </Box>
                    )}
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </Box>
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose}>
          Close
        </Button>
        
        <Button
          startIcon={<Print />}
          onClick={() => window.print()}
        >
          Print
        </Button>
        
        {onEdit && (
          <Button
            variant="outlined"
            startIcon={<Edit />}
            onClick={() => {
              onEdit(lease);
              onClose();
            }}
          >
            Edit Lease
          </Button>
        )}
        
        {onViewFull && (
          <Button
            variant="contained"
            startIcon={<Visibility />}
            onClick={() => {
              onViewFull(lease);
              onClose();
            }}
          >
            View Full Details
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};