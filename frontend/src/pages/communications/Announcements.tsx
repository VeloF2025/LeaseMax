// 🟢 WORKING: Announcements page with management capabilities
import React, { useState, useEffect } from 'react';
import {
  Box,
  Grid,
  Paper,
  Typography,
  Button,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Tabs,
  Tab,
  Alert,
  CircularProgress,
  InputAdornment,
  IconButton,
  Tooltip,
  Card,
  CardContent,
  Switch,
  FormControlLabel,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  Checkbox,
} from '@mui/material';
import {
  Add as AddIcon,
  Search as SearchIcon,
  FilterList as FilterIcon,
  Announcement as AnnouncementIcon,
  PushPin as PinIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Visibility as VisibilityIcon,
  Schedule as ScheduleIcon,
  Group as GroupIcon,
  Business as PropertyIcon,
  Home as UnitIcon,
  Send as SendIcon,
  Save as SaveIcon,
  Cancel as CancelIcon,
  Image as ImageIcon,
  AttachFile as AttachIcon,
} from '@mui/icons-material';
import { DateTimePicker } from '@mui/x-date-pickers/DateTimePicker';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';

import { Announcement } from '../../components/communications/AnnouncementCard';
import AnnouncementCard from '../../components/communications/AnnouncementCard';
import RichTextEditor from '../../components/communications/RichTextEditor';

interface AnnouncementFilters {
  status: 'all' | 'active' | 'expired' | 'draft';
  type: 'all' | 'maintenance' | 'policy' | 'event' | 'general' | 'emergency';
  priority: 'all' | 'low' | 'medium' | 'high' | 'urgent';
  search: string;
}

interface CreateAnnouncementData {
  title: string;
  content: string;
  type: 'maintenance' | 'policy' | 'event' | 'general' | 'emergency';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  expiresAt?: Date | null;
  isPinned: boolean;
  requiresAcknowledgment: boolean;
  targetAudience: {
    type: 'all' | 'tenants' | 'managers' | 'properties' | 'units';
    propertyIds?: string[];
    unitIds?: string[];
    userIds?: string[];
  };
  media: File[];
}

const Announcements: React.FC = () => {
  const [tabValue, setTabValue] = useState(0);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Filters
  const [filters, setFilters] = useState<AnnouncementFilters>({
    status: 'all',
    type: 'all',
    priority: 'all',
    search: '',
  });

  // Create/Edit Dialog
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [editingAnnouncement, setEditingAnnouncement] = useState<Announcement | null>(null);
  const [formData, setFormData] = useState<CreateAnnouncementData>({
    title: '',
    content: '',
    type: 'general',
    priority: 'medium',
    expiresAt: null,
    isPinned: false,
    requiresAcknowledgment: false,
    targetAudience: {
      type: 'all',
    },
    media: [],
  });

  // Mock properties and units for targeting
  const [properties] = useState([
    { id: '1', name: 'Sunset Apartments' },
    { id: '2', name: 'Ocean View Complex' },
  ]);

  const [units] = useState([
    { id: '1', number: 'A101', propertyName: 'Sunset Apartments' },
    { id: '2', number: 'B205', propertyName: 'Ocean View Complex' },
  ]);

  // Mock announcement data
  useEffect(() => {
    const mockAnnouncements: Announcement[] = [
      {
        id: '1',
        title: 'Scheduled Maintenance - Water System',
        content: '<p>We will be performing routine maintenance on the water system this weekend. Water may be interrupted for 2-3 hours on Saturday between 10 AM - 1 PM.</p>',
        type: 'maintenance',
        priority: 'high',
        authorId: '1',
        authorName: 'Property Manager',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        isPinned: true,
        isActive: true,
        targetAudience: {
          type: 'all',
        },
        analytics: {
          views: 45,
          acknowledgments: 32,
          shares: 3,
          totalTargetAudience: 50,
          viewRate: 0.9,
          acknowledgmentRate: 0.64,
        },
        requiresAcknowledgment: true,
        userHasViewed: true,
        userHasAcknowledged: false,
      },
      {
        id: '2',
        title: 'Community Event - Summer BBQ',
        content: '<p>Join us for our annual summer BBQ at the community center! Food, drinks, and entertainment for the whole family.</p><p>Date: July 15th, 2023<br>Time: 5:00 PM - 9:00 PM</p>',
        type: 'event',
        priority: 'medium',
        authorId: '1',
        authorName: 'Community Manager',
        createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
        updatedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
        isPinned: false,
        isActive: true,
        targetAudience: {
          type: 'tenants',
        },
        analytics: {
          views: 78,
          acknowledgments: 0,
          shares: 12,
          totalTargetAudience: 120,
          viewRate: 0.65,
          acknowledgmentRate: 0,
        },
        requiresAcknowledgment: false,
        userHasViewed: true,
      },
    ];

    setAnnouncements(mockAnnouncements);
  }, []);

  const resetForm = () => {
    setFormData({
      title: '',
      content: '',
      type: 'general',
      priority: 'medium',
      expiresAt: null,
      isPinned: false,
      requiresAcknowledgment: false,
      targetAudience: {
        type: 'all',
      },
      media: [],
    });
    setEditingAnnouncement(null);
  };

  const handleCreateAnnouncement = () => {
    resetForm();
    setShowCreateDialog(true);
  };

  const handleEditAnnouncement = (announcement: Announcement) => {
    setEditingAnnouncement(announcement);
    setFormData({
      title: announcement.title,
      content: announcement.content,
      type: announcement.type,
      priority: announcement.priority,
      expiresAt: announcement.expiresAt ? new Date(announcement.expiresAt) : null,
      isPinned: announcement.isPinned,
      requiresAcknowledgment: announcement.requiresAcknowledgment,
      targetAudience: announcement.targetAudience,
      media: [],
    });
    setShowCreateDialog(true);
  };

  const handleSaveAnnouncement = async () => {
    if (!formData.title.trim() || !formData.content.trim()) {
      setError('Title and content are required');
      return;
    }

    try {
      setLoading(true);
      setError(null);

      // Mock save operation
      const newAnnouncement: Announcement = {
        id: editingAnnouncement?.id || Date.now().toString(),
        title: formData.title,
        content: formData.content,
        type: formData.type,
        priority: formData.priority,
        authorId: 'current-user',
        authorName: 'Current User',
        createdAt: editingAnnouncement?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        expiresAt: formData.expiresAt?.toISOString(),
        isPinned: formData.isPinned,
        isActive: true,
        targetAudience: formData.targetAudience,
        requiresAcknowledgment: formData.requiresAcknowledgment,
        analytics: editingAnnouncement?.analytics || {
          views: 0,
          acknowledgments: 0,
          shares: 0,
          totalTargetAudience: 0,
          viewRate: 0,
          acknowledgmentRate: 0,
        },
        userHasViewed: false,
        userHasAcknowledged: false,
      };

      if (editingAnnouncement) {
        setAnnouncements(prev =>
          prev.map(a => a.id === editingAnnouncement.id ? newAnnouncement : a)
        );
        setSuccess('Announcement updated successfully');
      } else {
        setAnnouncements(prev => [newAnnouncement, ...prev]);
        setSuccess('Announcement created successfully');
      }

      setShowCreateDialog(false);
      resetForm();

    } catch (err: any) {
      setError(err.message || 'Failed to save announcement');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAnnouncement = async (announcementId: string) => {
    if (!confirm('Are you sure you want to delete this announcement?')) return;

    try {
      setAnnouncements(prev => prev.filter(a => a.id !== announcementId));
      setSuccess('Announcement deleted successfully');
    } catch (err: any) {
      setError('Failed to delete announcement');
    }
  };

  const handlePinAnnouncement = async (announcementId: string, pin: boolean) => {
    try {
      setAnnouncements(prev =>
        prev.map(a => a.id === announcementId ? { ...a, isPinned: pin } : a)
      );
      setSuccess(pin ? 'Announcement pinned' : 'Announcement unpinned');
    } catch (err: any) {
      setError('Failed to update announcement');
    }
  };

  const filteredAnnouncements = announcements.filter(announcement => {
    // Status filter
    if (filters.status === 'active' && !announcement.isActive) return false;
    if (filters.status === 'expired' && (!announcement.expiresAt || new Date(announcement.expiresAt) > new Date())) return false;
    
    // Type filter
    if (filters.type !== 'all' && announcement.type !== filters.type) return false;
    
    // Priority filter
    if (filters.priority !== 'all' && announcement.priority !== filters.priority) return false;
    
    // Search filter
    if (filters.search && !announcement.title.toLowerCase().includes(filters.search.toLowerCase()) &&
        !announcement.content.toLowerCase().includes(filters.search.toLowerCase())) return false;
    
    return true;
  });

  const renderCreateDialog = () => (
    <Dialog
      open={showCreateDialog}
      onClose={() => setShowCreateDialog(false)}
      maxWidth="md"
      fullWidth
    >
      <DialogTitle>
        {editingAnnouncement ? 'Edit Announcement' : 'Create Announcement'}
      </DialogTitle>
      <DialogContent>
        <Grid container spacing={3}>
          <Grid item xs={12}>
            <TextField
              fullWidth
              label="Title"
              value={formData.title}
              onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
              margin="dense"
            />
          </Grid>

          <Grid item xs={12} sm={6}>
            <FormControl fullWidth margin="dense">
              <InputLabel>Type</InputLabel>
              <Select
                value={formData.type}
                onChange={(e) => setFormData(prev => ({ ...prev, type: e.target.value as any }))}
                label="Type"
              >
                <MenuItem value="general">General</MenuItem>
                <MenuItem value="maintenance">Maintenance</MenuItem>
                <MenuItem value="policy">Policy</MenuItem>
                <MenuItem value="event">Event</MenuItem>
                <MenuItem value="emergency">Emergency</MenuItem>
              </Select>
            </FormControl>
          </Grid>

          <Grid item xs={12} sm={6}>
            <FormControl fullWidth margin="dense">
              <InputLabel>Priority</InputLabel>
              <Select
                value={formData.priority}
                onChange={(e) => setFormData(prev => ({ ...prev, priority: e.target.value as any }))}
                label="Priority"
              >
                <MenuItem value="low">Low</MenuItem>
                <MenuItem value="medium">Medium</MenuItem>
                <MenuItem value="high">High</MenuItem>
                <MenuItem value="urgent">Urgent</MenuItem>
              </Select>
            </FormControl>
          </Grid>

          <Grid item xs={12}>
            <Typography variant="subtitle1" gutterBottom>
              Content
            </Typography>
            <RichTextEditor
              value={formData.content}
              onChange={(content) => setFormData(prev => ({ ...prev, content }))}
              placeholder="Enter announcement content..."
              minHeight={200}
            />
          </Grid>

          <Grid item xs={12} sm={6}>
            <LocalizationProvider dateAdapter={AdapterDateFns}>
              <DateTimePicker
                label="Expires At (Optional)"
                value={formData.expiresAt}
                onChange={(date) => setFormData(prev => ({ ...prev, expiresAt: date }))}
                renderInput={(params) => <TextField {...params} fullWidth margin="dense" />}
                minDateTime={new Date()}
              />
            </LocalizationProvider>
          </Grid>

          <Grid item xs={12} sm={6}>
            <FormControl fullWidth margin="dense">
              <InputLabel>Target Audience</InputLabel>
              <Select
                value={formData.targetAudience.type}
                onChange={(e) => setFormData(prev => ({
                  ...prev,
                  targetAudience: { ...prev.targetAudience, type: e.target.value as any }
                }))}
                label="Target Audience"
              >
                <MenuItem value="all">All Users</MenuItem>
                <MenuItem value="tenants">Tenants Only</MenuItem>
                <MenuItem value="managers">Managers Only</MenuItem>
                <MenuItem value="properties">Specific Properties</MenuItem>
                <MenuItem value="units">Specific Units</MenuItem>
              </Select>
            </FormControl>
          </Grid>

          {/* Property/Unit Selection */}
          {formData.targetAudience.type === 'properties' && (
            <Grid item xs={12}>
              <Typography variant="subtitle2" gutterBottom>
                Select Properties
              </Typography>
              <List dense>
                {properties.map((property) => (
                  <ListItem key={property.id} dense button>
                    <ListItemIcon>
                      <Checkbox
                        checked={formData.targetAudience.propertyIds?.includes(property.id) || false}
                        onChange={(e) => {
                          const propertyIds = formData.targetAudience.propertyIds || [];
                          if (e.target.checked) {
                            setFormData(prev => ({
                              ...prev,
                              targetAudience: {
                                ...prev.targetAudience,
                                propertyIds: [...propertyIds, property.id]
                              }
                            }));
                          } else {
                            setFormData(prev => ({
                              ...prev,
                              targetAudience: {
                                ...prev.targetAudience,
                                propertyIds: propertyIds.filter(id => id !== property.id)
                              }
                            }));
                          }
                        }}
                      />
                    </ListItemIcon>
                    <ListItemText primary={property.name} />
                  </ListItem>
                ))}
              </List>
            </Grid>
          )}

          <Grid item xs={12}>
            <FormControlLabel
              control={
                <Switch
                  checked={formData.isPinned}
                  onChange={(e) => setFormData(prev => ({ ...prev, isPinned: e.target.checked }))}
                />
              }
              label="Pin this announcement"
            />
          </Grid>

          <Grid item xs={12}>
            <FormControlLabel
              control={
                <Switch
                  checked={formData.requiresAcknowledgment}
                  onChange={(e) => setFormData(prev => ({ ...prev, requiresAcknowledgment: e.target.checked }))}
                />
              }
              label="Require acknowledgment"
            />
          </Grid>
        </Grid>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => setShowCreateDialog(false)} startIcon={<CancelIcon />}>
          Cancel
        </Button>
        <Button
          onClick={handleSaveAnnouncement}
          variant="contained"
          disabled={loading}
          startIcon={loading ? <CircularProgress size={16} /> : <SaveIcon />}
        >
          {editingAnnouncement ? 'Update' : 'Create'}
        </Button>
      </DialogActions>
    </Dialog>
  );

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns}>
      <Box sx={{ p: 3 }}>
        {/* Header */}
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
          <Typography variant="h4" component="h1">
            Announcements
          </Typography>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={handleCreateAnnouncement}
          >
            Create Announcement
          </Button>
        </Box>

        {/* Alerts */}
        {error && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
            {error}
          </Alert>
        )}
        {success && (
          <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess(null)}>
            {success}
          </Alert>
        )}

        {/* Filters */}
        <Paper sx={{ p: 2, mb: 3 }}>
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} sm={4}>
              <TextField
                fullWidth
                size="small"
                placeholder="Search announcements..."
                value={filters.search}
                onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon />
                    </InputAdornment>
                  ),
                }}
              />
            </Grid>
            <Grid item xs={12} sm={2}>
              <FormControl fullWidth size="small">
                <InputLabel>Status</InputLabel>
                <Select
                  value={filters.status}
                  onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value as any }))}
                  label="Status"
                >
                  <MenuItem value="all">All</MenuItem>
                  <MenuItem value="active">Active</MenuItem>
                  <MenuItem value="expired">Expired</MenuItem>
                  <MenuItem value="draft">Draft</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={2}>
              <FormControl fullWidth size="small">
                <InputLabel>Type</InputLabel>
                <Select
                  value={filters.type}
                  onChange={(e) => setFilters(prev => ({ ...prev, type: e.target.value as any }))}
                  label="Type"
                >
                  <MenuItem value="all">All</MenuItem>
                  <MenuItem value="general">General</MenuItem>
                  <MenuItem value="maintenance">Maintenance</MenuItem>
                  <MenuItem value="policy">Policy</MenuItem>
                  <MenuItem value="event">Event</MenuItem>
                  <MenuItem value="emergency">Emergency</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={2}>
              <FormControl fullWidth size="small">
                <InputLabel>Priority</InputLabel>
                <Select
                  value={filters.priority}
                  onChange={(e) => setFilters(prev => ({ ...prev, priority: e.target.value as any }))}
                  label="Priority"
                >
                  <MenuItem value="all">All</MenuItem>
                  <MenuItem value="low">Low</MenuItem>
                  <MenuItem value="medium">Medium</MenuItem>
                  <MenuItem value="high">High</MenuItem>
                  <MenuItem value="urgent">Urgent</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={2}>
              <Typography variant="body2" color="text.secondary">
                {filteredAnnouncements.length} announcement{filteredAnnouncements.length !== 1 ? 's' : ''}
              </Typography>
            </Grid>
          </Grid>
        </Paper>

        {/* Announcements List */}
        <Box>
          {loading && (
            <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
              <CircularProgress />
            </Box>
          )}

          {!loading && filteredAnnouncements.length === 0 && (
            <Paper
              sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                p: 6,
                textAlign: 'center',
              }}
            >
              <AnnouncementIcon sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
              <Typography variant="h6" gutterBottom>
                No announcements found
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                {filters.search || filters.status !== 'all' || filters.type !== 'all' || filters.priority !== 'all'
                  ? 'Try adjusting your filters'
                  : 'Create your first announcement to get started'
                }
              </Typography>
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={handleCreateAnnouncement}
              >
                Create Announcement
              </Button>
            </Paper>
          )}

          {!loading && filteredAnnouncements.map((announcement) => (
            <AnnouncementCard
              key={announcement.id}
              announcement={announcement}
              onEdit={handleEditAnnouncement}
              onDelete={handleDeleteAnnouncement}
              onPin={handlePinAnnouncement}
              showAnalytics
            />
          ))}
        </Box>

        {renderCreateDialog()}
      </Box>
    </LocalizationProvider>
  );
};

export default Announcements;