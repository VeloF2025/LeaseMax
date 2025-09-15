// 🟢 WORKING: Component for displaying lease terms in a formatted layout

import React from 'react';
import {
  Box,
  Grid,
  Typography,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableRow,
  Paper,
  Divider,
  List,
  ListItem,
  ListItemIcon,
  ListItemText
} from '@mui/material';
import {
  CalendarToday,
  AttachMoney,
  Pets,
  Warning,
  CheckCircle,
  Cancel
} from '@mui/icons-material';
import { format } from 'date-fns';

import type { Lease } from '@/types';

interface LeaseTermsDisplayProps {
  lease: Lease;
  variant?: 'detailed' | 'summary' | 'compact';
}

export const LeaseTermsDisplay: React.FC<LeaseTermsDisplayProps> = ({
  lease,
  variant = 'detailed'
}) => {
  const renderBasicInfo = () => (
    <Grid container spacing={3}>
      <Grid item xs={12} md={6}>
        <Typography variant="h6" gutterBottom>
          Lease Period
        </Typography>
        <Box display="flex" alignItems="center" gap={1} mb={1}>
          <CalendarToday fontSize="small" color="action" />
          <Typography variant="body1">
            {format(new Date(lease.startDate), 'MMMM d, yyyy')} - {format(new Date(lease.endDate), 'MMMM d, yyyy')}
          </Typography>
        </Box>
        <Typography variant="body2" color="textSecondary">
          Duration: {lease.terms.duration} months
        </Typography>
      </Grid>

      <Grid item xs={12} md={6}>
        <Typography variant="h6" gutterBottom>
          Financial Terms
        </Typography>
        <Box display="flex" alignItems="center" gap={1} mb={1}>
          <AttachMoney fontSize="small" color="action" />
          <Typography variant="body1">
            ${lease.rent.toLocaleString()}/month
          </Typography>
        </Box>
        <Typography variant="body2" color="textSecondary">
          Security Deposit: ${lease.deposit.toLocaleString()}
        </Typography>
      </Grid>
    </Grid>
  );

  const renderDetailedTerms = () => (
    <Box>
      <Typography variant="h6" gutterBottom sx={{ mt: 3 }}>
        Lease Terms & Conditions
      </Typography>
      
      <TableContainer component={Paper} variant="outlined">
        <Table>
          <TableBody>
            <TableRow>
              <TableCell component="th" scope="row" sx={{ fontWeight: 'medium' }}>
                Renewal Option
              </TableCell>
              <TableCell>
                {lease.terms.renewalOption ? (
                  <Chip icon={<CheckCircle />} label="Available" color="success" size="small" />
                ) : (
                  <Chip icon={<Cancel />} label="Not Available" color="error" size="small" />
                )}
              </TableCell>
            </TableRow>
            
            <TableRow>
              <TableCell component="th" scope="row" sx={{ fontWeight: 'medium' }}>
                Late Fee Policy
              </TableCell>
              <TableCell>
                <Box>
                  <Typography variant="body2">
                    ${lease.terms.lateFeeAmount} ({lease.terms.lateFeePortion}% of rent)
                  </Typography>
                  <Typography variant="caption" color="textSecondary">
                    Applied after 5-day grace period
                  </Typography>
                </Box>
              </TableCell>
            </TableRow>
            
            <TableRow>
              <TableCell component="th" scope="row" sx={{ fontWeight: 'medium' }}>
                Pet Policy
              </TableCell>
              <TableCell>
                <Box display="flex" alignItems="center" gap={1}>
                  <Pets fontSize="small" />
                  <Box>
                    <Typography variant="body2">
                      {lease.terms.petPolicy.allowed ? 'Pets Allowed' : 'No Pets'}
                    </Typography>
                    {lease.terms.petPolicy.allowed && (
                      <Box>
                        {lease.terms.petPolicy.deposit && (
                          <Typography variant="caption" color="textSecondary">
                            Pet Deposit: ${lease.terms.petPolicy.deposit}
                          </Typography>
                        )}
                        {lease.terms.petPolicy.monthlyFee && (
                          <Typography variant="caption" color="textSecondary" display="block">
                            Monthly Pet Fee: ${lease.terms.petPolicy.monthlyFee}
                          </Typography>
                        )}
                        {lease.terms.petPolicy.restrictions && (
                          <Typography variant="caption" color="textSecondary" display="block">
                            Restrictions: {lease.terms.petPolicy.restrictions}
                          </Typography>
                        )}
                      </Box>
                    )}
                  </Box>
                </Box>
              </TableCell>
            </TableRow>
            
            {lease.terms.earlyTerminationFee && (
              <TableRow>
                <TableCell component="th" scope="row" sx={{ fontWeight: 'medium' }}>
                  Early Termination Fee
                </TableCell>
                <TableCell>
                  <Typography variant="body2">
                    ${lease.terms.earlyTerminationFee.toLocaleString()}
                  </Typography>
                </TableCell>
              </TableRow>
            )}
            
            {lease.terms.specialTerms && (
              <TableRow>
                <TableCell component="th" scope="row" sx={{ fontWeight: 'medium' }}>
                  Special Terms
                </TableCell>
                <TableCell>
                  <Typography variant="body2">
                    {lease.terms.specialTerms}
                  </Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );

  const renderCompactSummary = () => (
    <List dense>
      <ListItem>
        <ListItemIcon>
          <CalendarToday fontSize="small" />
        </ListItemIcon>
        <ListItemText
          primary="Lease Term"
          secondary={`${format(new Date(lease.startDate), 'MMM yyyy')} - ${format(new Date(lease.endDate), 'MMM yyyy')} (${lease.terms.duration} months)`}
        />
      </ListItem>
      
      <ListItem>
        <ListItemIcon>
          <AttachMoney fontSize="small" />
        </ListItemIcon>
        <ListItemText
          primary="Rent & Deposit"
          secondary={`$${lease.rent.toLocaleString()}/mo • $${lease.deposit.toLocaleString()} deposit`}
        />
      </ListItem>
      
      <ListItem>
        <ListItemIcon>
          <Pets fontSize="small" />
        </ListItemIcon>
        <ListItemText
          primary="Pet Policy"
          secondary={lease.terms.petPolicy.allowed ? 'Pets Allowed' : 'No Pets'}
        />
      </ListItem>
      
      <ListItem>
        <ListItemIcon>
          <Warning fontSize="small" />
        </ListItemIcon>
        <ListItemText
          primary="Late Fee"
          secondary={`$${lease.terms.lateFeeAmount} (${lease.terms.lateFeePortion}% of rent)`}
        />
      </ListItem>
    </List>
  );

  if (variant === 'compact') {
    return renderCompactSummary();
  }

  return (
    <Box>
      {renderBasicInfo()}
      
      {variant === 'detailed' && renderDetailedTerms()}
      
      {variant === 'summary' && (
        <Box mt={3}>
          <Typography variant="h6" gutterBottom>
            Key Terms Summary
          </Typography>
          <Box display="flex" flexWrap="wrap" gap={1}>
            <Chip 
              label={`${lease.terms.duration} months`} 
              color="primary" 
              variant="outlined" 
            />
            <Chip 
              label={lease.terms.renewalOption ? 'Renewable' : 'Non-renewable'} 
              color={lease.terms.renewalOption ? 'success' : 'warning'}
              variant="outlined" 
            />
            <Chip 
              label={lease.terms.petPolicy.allowed ? 'Pets OK' : 'No Pets'} 
              color={lease.terms.petPolicy.allowed ? 'info' : 'default'}
              variant="outlined" 
            />
            <Chip 
              label={`$${lease.terms.lateFeeAmount} late fee`} 
              color="warning"
              variant="outlined" 
            />
          </Box>
        </Box>
      )}
    </Box>
  );
};