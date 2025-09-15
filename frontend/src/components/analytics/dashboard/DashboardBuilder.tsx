// 🟢 WORKING: Analytics Dashboard Builder with drag-and-drop interface

import React, { useState, useCallback, useMemo } from 'react';
import {
  Box,
  Container,
  Grid,
  Paper,
  Typography,
  Button,
  IconButton,
  Toolbar,
  Tooltip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Switch,
  FormControlLabel,
  Chip,
  Menu,
  MenuItem,
  Divider,
  Alert,
} from '@mui/material';
import {
  Add as AddIcon,
  Save as SaveIcon,
  Preview as PreviewIcon,
  Share as ShareIcon,
  Settings as SettingsIcon,
  Delete as DeleteIcon,
  Copy as CopyIcon,
  Refresh as RefreshIcon,
  MoreVert as MoreVertIcon,
  Dashboard as DashboardIcon,
} from '@mui/icons-material';
import { Responsive, WidthProvider, Layout } from 'react-grid-layout';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSnackbar } from 'notistack';

import { WidgetLibrary } from './WidgetLibrary';
import { WidgetRenderer } from './WidgetRenderer';
import { WidgetEditor } from './WidgetEditor';
import { DashboardSettings } from './DashboardSettings';
import { FilterPanel } from './FilterPanel';
import { dashboardApi, widgetApi } from '@/services/api/analyticsApi';
import type { Dashboard, DashboardWidget, DashboardFilter } from '@/types/analytics';

import 'react-grid-layout/css/styles.css';
import 'react-resizable/css/styles.css';

const ResponsiveGridLayout = WidthProvider(Responsive);

interface DashboardBuilderProps {
  dashboardId?: string;
  initialData?: Dashboard;
  isEditing?: boolean;
  onSave?: (dashboard: Dashboard) => void;
  onCancel?: () => void;
}

export const DashboardBuilder: React.FC<DashboardBuilderProps> = ({
  dashboardId,
  initialData,
  isEditing = false,
  onSave,
  onCancel,
}) => {
  const { enqueueSnackbar } = useSnackbar();
  const queryClient = useQueryClient();

  // State
  const [isEditMode, setIsEditMode] = useState(isEditing);
  const [dashboard, setDashboard] = useState<Dashboard | null>(initialData || null);
  const [widgets, setWidgets] = useState<DashboardWidget[]>([]);
  const [layouts, setLayouts] = useState<{ [key: string]: Layout[] }>({});
  const [selectedWidget, setSelectedWidget] = useState<DashboardWidget | null>(null);
  const [showWidgetLibrary, setShowWidgetLibrary] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<Record<string, any>>({});
  const [menuAnchorEl, setMenuAnchorEl] = useState<null | HTMLElement>(null);

  // Fetch dashboard data
  const { data: dashboardData, isLoading: dashboardLoading } = useQuery({
    queryKey: ['dashboard', dashboardId],
    queryFn: () => dashboardApi.getDashboard(dashboardId!),
    enabled: !!dashboardId,
    onSuccess: (response) => {
      setDashboard(response.data);
      setWidgets(response.data.widgets);
      
      // Convert widgets to grid layout
      const layout = response.data.widgets.map(widget => ({
        i: widget.id,
        x: widget.position.x,
        y: widget.position.y,
        w: widget.position.width,
        h: widget.position.height,
        minW: 2,
        minH: 2,
      }));
      
      setLayouts({ lg: layout });
    },
  });

  // Save dashboard mutation
  const saveDashboardMutation = useMutation({
    mutationFn: (data: Partial<Dashboard>) => {
      if (dashboardId) {
        return dashboardApi.updateDashboard(dashboardId, data);
      } else {
        return dashboardApi.createDashboard(data);
      }
    },
    onSuccess: (response) => {
      setDashboard(response.data);
      queryClient.invalidateQueries({ queryKey: ['dashboards'] });
      enqueueSnackbar('Dashboard saved successfully', { variant: 'success' });
      
      if (onSave) {
        onSave(response.data);
      }
    },
    onError: (error) => {
      enqueueSnackbar('Failed to save dashboard', { variant: 'error' });
    },
  });

  // Create widget mutation
  const createWidgetMutation = useMutation({
    mutationFn: (data: Partial<DashboardWidget>) =>
      widgetApi.createWidget(dashboard!.id, data),
    onSuccess: (response) => {
      const newWidget = response.data;
      setWidgets(prev => [...prev, newWidget]);
      
      // Add to layout
      setLayouts(prev => ({
        ...prev,
        lg: [
          ...(prev.lg || []),
          {
            i: newWidget.id,
            x: 0,
            y: 0,
            w: newWidget.position.width,
            h: newWidget.position.height,
            minW: 2,
            minH: 2,
          },
        ],
      }));
      
      enqueueSnackbar('Widget added successfully', { variant: 'success' });
    },
    onError: () => {
      enqueueSnackbar('Failed to add widget', { variant: 'error' });
    },
  });

  // Update widget mutation
  const updateWidgetMutation = useMutation({
    mutationFn: ({ widgetId, data }: { widgetId: string; data: Partial<DashboardWidget> }) =>
      widgetApi.updateWidget(widgetId, data),
    onSuccess: (response) => {
      setWidgets(prev =>
        prev.map(w => w.id === response.data.id ? response.data : w)
      );
      enqueueSnackbar('Widget updated successfully', { variant: 'success' });
    },
    onError: () => {
      enqueueSnackbar('Failed to update widget', { variant: 'error' });
    },
  });

  // Delete widget mutation
  const deleteWidgetMutation = useMutation({
    mutationFn: (widgetId: string) => widgetApi.deleteWidget(widgetId),
    onSuccess: (_, widgetId) => {
      setWidgets(prev => prev.filter(w => w.id !== widgetId));
      setLayouts(prev => ({
        ...prev,
        lg: (prev.lg || []).filter(l => l.i !== widgetId),
      }));
      enqueueSnackbar('Widget deleted successfully', { variant: 'success' });
    },
    onError: () => {
      enqueueSnackbar('Failed to delete widget', { variant: 'error' });
    },
  });

  // Handle layout change
  const handleLayoutChange = useCallback((layout: Layout[], allLayouts: { [key: string]: Layout[] }) => {
    setLayouts(allLayouts);
    
    // Update widget positions
    if (isEditMode) {
      const updatedWidgets = widgets.map(widget => {
        const layoutItem = layout.find(l => l.i === widget.id);
        if (layoutItem) {
          return {
            ...widget,
            position: {
              x: layoutItem.x,
              y: layoutItem.y,
              width: layoutItem.w,
              height: layoutItem.h,
            },
          };
        }
        return widget;
      });
      setWidgets(updatedWidgets);
    }
  }, [widgets, isEditMode]);

  // Handle add widget
  const handleAddWidget = (widgetConfig: Partial<DashboardWidget>) => {
    if (!dashboard) return;

    createWidgetMutation.mutate({
      ...widgetConfig,
      position: {
        x: 0,
        y: 0,
        width: 4,
        height: 3,
      },
    });
    setShowWidgetLibrary(false);
  };

  // Handle edit widget
  const handleEditWidget = (widget: DashboardWidget) => {
    setSelectedWidget(widget);
  };

  // Handle update widget
  const handleUpdateWidget = (widgetId: string, data: Partial<DashboardWidget>) => {
    updateWidgetMutation.mutate({ widgetId, data });
    setSelectedWidget(null);
  };

  // Handle delete widget
  const handleDeleteWidget = (widgetId: string) => {
    if (window.confirm('Are you sure you want to delete this widget?')) {
      deleteWidgetMutation.mutate(widgetId);
    }
  };

  // Handle save dashboard
  const handleSaveDashboard = () => {
    if (!dashboard) return;

    saveDashboardMutation.mutate({
      ...dashboard,
      widgets,
      layout: {
        ...dashboard.layout,
        // Save current layout state
      },
    });
  };

  // Handle toggle edit mode
  const handleToggleEditMode = () => {
    setIsEditMode(!isEditMode);
    setSelectedWidget(null);
  };

  // Handle duplicate dashboard
  const handleDuplicateDashboard = async () => {
    if (!dashboard) return;

    try {
      const response = await dashboardApi.cloneDashboard(
        dashboard.id,
        `${dashboard.name} (Copy)`
      );
      enqueueSnackbar('Dashboard duplicated successfully', { variant: 'success' });
    } catch (error) {
      enqueueSnackbar('Failed to duplicate dashboard', { variant: 'error' });
    }
  };

  // Memoized grid items
  const gridItems = useMemo(() => {
    return widgets.map(widget => (
      <Paper
        key={widget.id}
        sx={{
          height: '100%',
          overflow: 'hidden',
          position: 'relative',
          border: isEditMode ? 2 : 0,
          borderColor: 'primary.main',
          borderStyle: 'dashed',
          '&:hover .widget-controls': {
            opacity: isEditMode ? 1 : 0,
          },
        }}
      >
        {/* Widget Controls */}
        {isEditMode && (
          <Box
            className="widget-controls"
            sx={{
              position: 'absolute',
              top: 8,
              right: 8,
              zIndex: 10,
              opacity: 0,
              transition: 'opacity 0.2s',
              bgcolor: 'rgba(255, 255, 255, 0.9)',
              borderRadius: 1,
              backdropFilter: 'blur(4px)',
            }}
          >
            <Tooltip title="Edit widget">
              <IconButton
                size="small"
                onClick={() => handleEditWidget(widget)}
              >
                <SettingsIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            
            <Tooltip title="Delete widget">
              <IconButton
                size="small"
                onClick={() => handleDeleteWidget(widget.id)}
                sx={{ color: 'error.main' }}
              >
                <DeleteIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Box>
        )}

        {/* Widget Content */}
        <WidgetRenderer
          widget={widget}
          filters={filters}
          isEditMode={isEditMode}
        />
      </Paper>
    ));
  }, [widgets, isEditMode, filters]);

  if (dashboardLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '50vh' }}>
        <Typography>Loading dashboard...</Typography>
      </Box>
    );
  }

  return (
    <Container maxWidth={false} sx={{ py: 2, height: '100vh', overflow: 'hidden' }}>
      {/* Toolbar */}
      <Paper sx={{ mb: 2 }}>
        <Toolbar>
          <DashboardIcon sx={{ mr: 2 }} />
          <Typography variant="h6" sx={{ flex: 1 }}>
            {dashboard?.name || 'New Dashboard'}
          </Typography>

          {/* Filter Toggle */}
          <Button
            startIcon={<RefreshIcon />}
            onClick={() => setShowFilters(!showFilters)}
            sx={{ mr: 1 }}
          >
            Filters
          </Button>

          {/* Edit Mode Toggle */}
          <FormControlLabel
            control={
              <Switch
                checked={isEditMode}
                onChange={handleToggleEditMode}
              />
            }
            label="Edit Mode"
            sx={{ mr: 2 }}
          />

          {/* Action Buttons */}
          {isEditMode && (
            <>
              <Button
                startIcon={<AddIcon />}
                onClick={() => setShowWidgetLibrary(true)}
                variant="contained"
                sx={{ mr: 1 }}
              >
                Add Widget
              </Button>

              <Button
                startIcon={<SaveIcon />}
                onClick={handleSaveDashboard}
                variant="contained"
                color="primary"
                disabled={saveDashboardMutation.isPending}
                sx={{ mr: 1 }}
              >
                Save
              </Button>
            </>
          )}

          <IconButton
            onClick={(e) => setMenuAnchorEl(e.currentTarget)}
          >
            <MoreVertIcon />
          </IconButton>
        </Toolbar>
      </Paper>

      {/* Filters Panel */}
      {showFilters && (
        <Paper sx={{ mb: 2, p: 2 }}>
          <FilterPanel
            filters={dashboard?.filters || []}
            values={filters}
            onChange={setFilters}
          />
        </Paper>
      )}

      {/* Dashboard Grid */}
      <Box sx={{ height: 'calc(100vh - 200px)', overflow: 'auto' }}>
        {widgets.length === 0 && isEditMode ? (
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              height: '100%',
              border: '2px dashed',
              borderColor: 'grey.300',
              borderRadius: 2,
              color: 'text.secondary',
            }}
          >
            <DashboardIcon sx={{ fontSize: 64, mb: 2, opacity: 0.5 }} />
            <Typography variant="h6" gutterBottom>
              Start building your dashboard
            </Typography>
            <Typography variant="body2" sx={{ mb: 2 }}>
              Add widgets from the library to visualize your data
            </Typography>
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => setShowWidgetLibrary(true)}
            >
              Add Your First Widget
            </Button>
          </Box>
        ) : (
          <ResponsiveGridLayout
            className="layout"
            layouts={layouts}
            onLayoutChange={handleLayoutChange}
            breakpoints={{ lg: 1200, md: 996, sm: 768, xs: 480, xxs: 0 }}
            cols={{ lg: 12, md: 10, sm: 6, xs: 4, xxs: 2 }}
            rowHeight={60}
            isDraggable={isEditMode}
            isResizable={isEditMode}
            margin={[16, 16]}
          >
            {gridItems}
          </ResponsiveGridLayout>
        )}
      </Box>

      {/* Widget Library Modal */}
      <WidgetLibrary
        open={showWidgetLibrary}
        onClose={() => setShowWidgetLibrary(false)}
        onAddWidget={handleAddWidget}
      />

      {/* Widget Editor Modal */}
      <WidgetEditor
        widget={selectedWidget}
        open={!!selectedWidget}
        onClose={() => setSelectedWidget(null)}
        onSave={handleUpdateWidget}
      />

      {/* Dashboard Settings Modal */}
      <DashboardSettings
        dashboard={dashboard}
        open={showSettings}
        onClose={() => setShowSettings(false)}
        onSave={(updatedDashboard) => {
          setDashboard(updatedDashboard);
          setShowSettings(false);
        }}
      />

      {/* Context Menu */}
      <Menu
        anchorEl={menuAnchorEl}
        open={Boolean(menuAnchorEl)}
        onClose={() => setMenuAnchorEl(null)}
      >
        <MenuItem onClick={() => {
          setShowSettings(true);
          setMenuAnchorEl(null);
        }}>
          <SettingsIcon sx={{ mr: 1 }} />
          Dashboard Settings
        </MenuItem>
        
        <MenuItem onClick={() => {
          handleDuplicateDashboard();
          setMenuAnchorEl(null);
        }}>
          <CopyIcon sx={{ mr: 1 }} />
          Duplicate Dashboard
        </MenuItem>
        
        <Divider />
        
        <MenuItem onClick={() => setMenuAnchorEl(null)}>
          <ShareIcon sx={{ mr: 1 }} />
          Share Dashboard
        </MenuItem>
        
        <MenuItem onClick={() => setMenuAnchorEl(null)}>
          <PreviewIcon sx={{ mr: 1 }} />
          Export as PDF
        </MenuItem>
      </Menu>
    </Container>
  );
};

export default DashboardBuilder;