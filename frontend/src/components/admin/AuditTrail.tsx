// 🟢 WORKING: Audit trail component with timeline display

import React, { useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  TextField,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  Avatar,
  Grid,
  Pagination,
  IconButton,
  Tooltip,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';
import {
  Timeline,
  TimelineItem,
  TimelineSeparator,
  TimelineConnector,
  TimelineContent,
  TimelineDot,
  TimelineOppositeContent,
} from '@mui/lab';
import {
  History,
  Search,
  FilterList,
  Download,
  Visibility,
  Refresh,
  DateRange,
  Person,
  Settings,
  Security,
  Build,
  Payment,
  Assignment,
} from '@mui/icons-material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useSnackbar } from 'notistack';
import { format } from 'date-fns';

import { authApi } from '@/services/api/authApi';
import { useAuth } from '@/hooks/auth/useAuth';
import { RoleGuard } from '@/components/auth/RoleGuard';
import type { AuditEntry } from '@/types';

interface AuditFilters {
  search: string;
  user?: number;
  action: string;
  resourceType: string;
  startDate?: Date;
  endDate?: Date;
  page: number;
  limit: number;
}

interface AuditDetailDialogProps {
  open: boolean;
  auditEntry: AuditEntry | null;
  onClose: () => void;
}

const AuditDetailDialog: React.FC<AuditDetailDialogProps> = ({
  open,
  auditEntry,
  onClose,
}) => {
  if (!auditEntry) return null;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Visibility />
          <Typography variant="h6">Audit Entry Details</Typography>
        </Box>
      </DialogTitle>
      <DialogContent>
        <Grid container spacing={3}>
          <Grid item xs={12} sm={6}>
            <Typography variant="subtitle2" color="text.secondary">
              User
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1 }}>
              <Avatar
                src={auditEntry.user.avatar}
                sx={{ width: 24, height: 24 }}
              >
                {auditEntry.user.firstName?.[0]}
              </Avatar>
              <Typography variant="body2">
                {auditEntry.user.firstName} {auditEntry.user.lastName}
              </Typography>
            </Box>
          </Grid>

          <Grid item xs={12} sm={6}>
            <Typography variant="subtitle2" color="text.secondary">
              Timestamp
            </Typography>
            <Typography variant="body2" sx={{ mt: 1 }}>
              {format(new Date(auditEntry.timestamp), 'MMM dd, yyyy HH:mm:ss')}
            </Typography>
          </Grid>

          <Grid item xs={12} sm={6}>
            <Typography variant="subtitle2" color="text.secondary">
              Action
            </Typography>
            <Typography variant="body2" sx={{ mt: 1 }}>
              {auditEntry.action}
            </Typography>
          </Grid>

          <Grid item xs={12} sm={6}>
            <Typography variant="subtitle2" color="text.secondary">
              Resource Type
            </Typography>
            <Typography variant="body2" sx={{ mt: 1 }}>
              {auditEntry.resourceType}
            </Typography>
          </Grid>

          <Grid item xs={12} sm={6}>
            <Typography variant="subtitle2" color="text.secondary">
              Resource ID
            </Typography>
            <Typography variant="body2" sx={{ mt: 1 }}>
              {auditEntry.resourceId || 'N/A'}
            </Typography>
          </Grid>

          <Grid item xs={12} sm={6}>
            <Typography variant="subtitle2" color="text.secondary">
              IP Address
            </Typography>
            <Typography variant="body2" sx={{ mt: 1 }}>
              {auditEntry.ipAddress}
            </Typography>
          </Grid>

          <Grid item xs={12}>
            <Typography variant="subtitle2" color="text.secondary">
              User Agent
            </Typography>
            <Typography variant="body2" sx={{ mt: 1, wordBreak: 'break-all' }}>
              {auditEntry.userAgent}
            </Typography>
          </Grid>

          <Grid item xs={12}>
            <Typography variant="subtitle2" color="text.secondary">
              Details
            </Typography>
            <Paper sx={{ mt: 1, p: 2, bgcolor: 'background.default' }}>
              <pre style={{ margin: 0, fontSize: '0.875rem', fontFamily: 'monospace' }}>
                {JSON.stringify(auditEntry.details, null, 2)}
              </pre>
            </Paper>
          </Grid>
        </Grid>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
};

export const AuditTrail: React.FC = () => {
  const { user } = useAuth();
  const { enqueueSnackbar } = useSnackbar();

  const [filters, setFilters] = useState<AuditFilters>({
    search: '',
    action: 'all',
    resourceType: 'all',
    page: 1,
    limit: 20,
  });

  const [selectedEntry, setSelectedEntry] = useState<AuditEntry | null>(null);
  const [detailDialogOpen, setDetailDialogOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'table' | 'timeline'>('table');

  // Fetch audit entries query
  const { data: auditData, isLoading, error } = useQuery({
    queryKey: ['audit', filters],
    queryFn: () => authApi.getAuditEntries({
      page: filters.page,
      limit: filters.limit,
      user: filters.user,
      action: filters.action !== 'all' ? filters.action : undefined,
      resourceType: filters.resourceType !== 'all' ? filters.resourceType : undefined,
      startDate: filters.startDate?.toISOString(),
      endDate: filters.endDate?.toISOString(),
    }),
    enabled: !!user,
    staleTime: 30000, // 30 seconds
  });

  // Export audit entries mutation
  const exportAuditMutation = useMutation({
    mutationFn: (format: 'csv' | 'json') => authApi.exportAuditEntries({
      user: filters.user,
      action: filters.action !== 'all' ? filters.action : undefined,
      resourceType: filters.resourceType !== 'all' ? filters.resourceType : undefined,
      startDate: filters.startDate?.toISOString(),
      endDate: filters.endDate?.toISOString(),
      format,
    }),
    onSuccess: (blob, format) => {
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `audit-trail.${format}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      enqueueSnackbar('Audit trail exported successfully', { variant: 'success' });
    },
    onError: (error: any) => {
      enqueueSnackbar(error.message || 'Failed to export audit trail', { variant: 'error' });
    },
  });

  const handleFilterChange = (key: keyof AuditFilters, value: any) => {
    setFilters(prev => ({
      ...prev,
      [key]: value,
      page: key !== 'page' ? 1 : value, // Reset page when other filters change
    }));
  };

  const handleExport = (format: 'csv' | 'json') => {
    exportAuditMutation.mutate(format);
  };

  const handleViewDetails = (entry: AuditEntry) => {
    setSelectedEntry(entry);
    setDetailDialogOpen(true);
  };

  const getActionIcon = (action: string) => {
    if (action.includes('login') || action.includes('auth')) return <Security />;
    if (action.includes('create') || action.includes('add')) return <Assignment />;
    if (action.includes('update') || action.includes('modify')) return <Settings />;
    if (action.includes('delete') || action.includes('remove')) return <Build />;
    if (action.includes('payment')) return <Payment />;
    return <History />;
  };

  const getActionColor = (action: string) => {
    if (action.includes('delete') || action.includes('remove')) return 'error';
    if (action.includes('create') || action.includes('add')) return 'success';
    if (action.includes('update') || action.includes('modify')) return 'warning';
    return 'primary';
  };

  if (error) {
    return (
      <Alert severity="error">
        Failed to load audit trail. Please try again later.
      </Alert>
    );
  }

  return (
    <RoleGuard allowedRoles={['admin', 'manager']}>
      <LocalizationProvider dateAdapter={AdapterDateFns}>
        <Box>
          <Box sx={{ display: 'flex', justifyContent: 'between', alignItems: 'center', mb: 3 }}>
            <Typography variant="h4" component="h1">
              Audit Trail
            </Typography>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button
                variant={viewMode === 'table' ? 'contained' : 'outlined'}
                onClick={() => setViewMode('table')}
              >
                Table View
              </Button>
              <Button
                variant={viewMode === 'timeline' ? 'contained' : 'outlined'}
                onClick={() => setViewMode('timeline')}
              >
                Timeline View
              </Button>
              <Button
                variant="outlined"
                startIcon={<Download />}
                onClick={() => handleExport('csv')}
                disabled={exportAuditMutation.isPending}
              >
                Export CSV
              </Button>
              <Button
                variant="outlined"
                startIcon={<Download />}
                onClick={() => handleExport('json')}
                disabled={exportAuditMutation.isPending}
              >
                Export JSON
              </Button>
            </Box>
          </Box>

          {/* Filters */}
          <Card sx={{ mb: 3 }}>
            <CardContent>
              <Grid container spacing={2} alignItems="center">
                <Grid item xs={12} md={3}>
                  <TextField
                    fullWidth
                    placeholder="Search audit entries..."
                    value={filters.search}
                    onChange={(e) => handleFilterChange('search', e.target.value)}
                    InputProps={{
                      startAdornment: <Search sx={{ mr: 1, color: 'action.active' }} />,
                    }}
                  />
                </Grid>

                <Grid item xs={12} sm={6} md={2}>
                  <FormControl fullWidth>
                    <InputLabel>Action</InputLabel>
                    <Select
                      value={filters.action}
                      label="Action"
                      onChange={(e) => handleFilterChange('action', e.target.value)}
                    >
                      <MenuItem value="all">All Actions</MenuItem>
                      <MenuItem value="login">Login</MenuItem>
                      <MenuItem value="create">Create</MenuItem>
                      <MenuItem value="update">Update</MenuItem>
                      <MenuItem value="delete">Delete</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>

                <Grid item xs={12} sm={6} md={2}>
                  <FormControl fullWidth>
                    <InputLabel>Resource</InputLabel>
                    <Select
                      value={filters.resourceType}
                      label="Resource"
                      onChange={(e) => handleFilterChange('resourceType', e.target.value)}
                    >
                      <MenuItem value="all">All Resources</MenuItem>
                      <MenuItem value="user">User</MenuItem>
                      <MenuItem value="property">Property</MenuItem>
                      <MenuItem value="lease">Lease</MenuItem>
                      <MenuItem value="maintenance">Maintenance</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>

                <Grid item xs={12} sm={6} md={2}>
                  <DatePicker
                    label="Start Date"
                    value={filters.startDate}
                    onChange={(date) => handleFilterChange('startDate', date)}
                    slotProps={{
                      textField: { fullWidth: true, size: 'medium' }
                    }}
                  />
                </Grid>

                <Grid item xs={12} sm={6} md={2}>
                  <DatePicker
                    label="End Date"
                    value={filters.endDate}
                    onChange={(date) => handleFilterChange('endDate', date)}
                    slotProps={{
                      textField: { fullWidth: true, size: 'medium' }
                    }}
                  />
                </Grid>

                <Grid item xs={12} md={1}>
                  <Button
                    variant="outlined"
                    fullWidth
                    startIcon={<Refresh />}
                    onClick={() => {
                      setFilters({
                        search: '',
                        action: 'all',
                        resourceType: 'all',
                        page: 1,
                        limit: 20,
                      });
                    }}
                  >
                    Reset
                  </Button>
                </Grid>
              </Grid>
            </CardContent>
          </Card>

          {/* Content */}
          {viewMode === 'table' ? (
            <Card>
              <TableContainer>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>User</TableCell>
                      <TableCell>Action</TableCell>
                      <TableCell>Resource</TableCell>
                      <TableCell>Timestamp</TableCell>
                      <TableCell>IP Address</TableCell>
                      <TableCell align="right">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {isLoading ? (
                      Array.from({ length: 5 }).map((_, index) => (
                        <TableRow key={index}>
                          <TableCell colSpan={6}>Loading...</TableCell>
                        </TableRow>
                      ))
                    ) : auditData?.results?.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} align="center" sx={{ py: 4 }}>
                          <Typography color="text.secondary">
                            No audit entries found matching your criteria
                          </Typography>
                        </TableCell>
                      </TableRow>
                    ) : (
                      auditData?.results?.map((entry) => (
                        <TableRow key={entry.id}>
                          <TableCell>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <Avatar
                                src={entry.user.avatar}
                                sx={{ width: 32, height: 32 }}
                              >
                                {entry.user.firstName?.[0]}
                              </Avatar>
                              <Box>
                                <Typography variant="body2">
                                  {entry.user.firstName} {entry.user.lastName}
                                </Typography>
                                <Typography variant="caption" color="text.secondary">
                                  {entry.user.email}
                                </Typography>
                              </Box>
                            </Box>
                          </TableCell>
                          <TableCell>
                            <Chip
                              icon={getActionIcon(entry.action)}
                              label={entry.action}
                              size="small"
                              color={getActionColor(entry.action)}
                              variant="outlined"
                            />
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2">
                              {entry.resourceType}
                              {entry.resourceId && (
                                <Typography variant="caption" color="text.secondary" sx={{ ml: 1 }}>
                                  #{entry.resourceId}
                                </Typography>
                              )}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2">
                              {format(new Date(entry.timestamp), 'MMM dd, yyyy HH:mm:ss')}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
                              {entry.ipAddress}
                            </Typography>
                          </TableCell>
                          <TableCell align="right">
                            <Tooltip title="View Details">
                              <IconButton
                                onClick={() => handleViewDetails(entry)}
                                size="small"
                              >
                                <Visibility />
                              </IconButton>
                            </Tooltip>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TableContainer>

              {auditData && auditData.count > filters.limit && (
                <Box sx={{ display: 'flex', justifyContent: 'center', p: 2 }}>
                  <Pagination
                    count={Math.ceil(auditData.count / filters.limit)}
                    page={filters.page}
                    onChange={(_, page) => handleFilterChange('page', page)}
                    color="primary"
                  />
                </Box>
              )}
            </Card>
          ) : (
            <Card>
              <CardContent>
                <Timeline>
                  {auditData?.results?.map((entry, index) => (
                    <TimelineItem key={entry.id}>
                      <TimelineOppositeContent sx={{ m: 'auto 0' }} variant="body2" color="text.secondary">
                        {format(new Date(entry.timestamp), 'MMM dd, HH:mm')}
                      </TimelineOppositeContent>
                      <TimelineSeparator>
                        <TimelineDot color={getActionColor(entry.action)}>
                          {getActionIcon(entry.action)}
                        </TimelineDot>
                        {index < (auditData.results.length - 1) && <TimelineConnector />}
                      </TimelineSeparator>
                      <TimelineContent sx={{ py: '12px', px: 2 }}>
                        <Card variant="outlined" sx={{ p: 2 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                            <Avatar
                              src={entry.user.avatar}
                              sx={{ width: 24, height: 24 }}
                            >
                              {entry.user.firstName?.[0]}
                            </Avatar>
                            <Typography variant="body2" fontWeight="medium">
                              {entry.user.firstName} {entry.user.lastName}
                            </Typography>
                            <Chip
                              label={entry.action}
                              size="small"
                              color={getActionColor(entry.action)}
                              variant="outlined"
                            />
                          </Box>
                          <Typography variant="body2" color="text.secondary">
                            {entry.resourceType} {entry.resourceId && `#${entry.resourceId}`}
                          </Typography>
                          <Button
                            size="small"
                            onClick={() => handleViewDetails(entry)}
                            sx={{ mt: 1 }}
                          >
                            View Details
                          </Button>
                        </Card>
                      </TimelineContent>
                    </TimelineItem>
                  ))}
                </Timeline>
              </CardContent>
            </Card>
          )}

          <AuditDetailDialog
            open={detailDialogOpen}
            auditEntry={selectedEntry}
            onClose={() => setDetailDialogOpen(false)}
          />
        </Box>
      </LocalizationProvider>
    </RoleGuard>
  );
};