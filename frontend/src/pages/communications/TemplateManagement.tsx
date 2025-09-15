// 🟢 WORKING: Template Management page for message and notification templates
import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  Grid,
  Card,
  CardContent,
  CardActions,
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
  Menu,
  List,
  ListItem,
  ListItemText,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Switch,
  FormControlLabel,
} from '@mui/material';
import {
  Add as AddIcon,
  Search as SearchIcon,
  FilterList as FilterIcon,
  Template as TemplateIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  FileCopy as CopyIcon,
  GetApp as ImportIcon,
  Publish as ExportIcon,
  Preview as PreviewIcon,
  MoreVert as MoreVertIcon,
  Code as CodeIcon,
  CheckCircle as ValidIcon,
  Error as ErrorIcon,
  ExpandMore as ExpandMoreIcon,
  Save as SaveIcon,
  Cancel as CancelIcon,
} from '@mui/icons-material';

import { MessageTemplate, TemplateVariable } from '../../types/communications';
import { 
  communicationTemplateService, 
  NotificationTemplate,
  CreateTemplateRequest,
} from '../../services/communication-template.service';
import RichTextEditor from '../../components/communications/RichTextEditor';

interface TemplateFilters {
  category: string;
  is_active: boolean | null;
  search: string;
}

const TemplateManagement: React.FC = () => {
  const [tabValue, setTabValue] = useState(0);
  const [messageTemplates, setMessageTemplates] = useState<MessageTemplate[]>([]);
  const [notificationTemplates, setNotificationTemplates] = useState<NotificationTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Filters
  const [filters, setFilters] = useState<TemplateFilters>({
    category: 'all',
    is_active: null,
    search: '',
  });

  // Template Dialog
  const [showTemplateDialog, setShowTemplateDialog] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<NotificationTemplate | null>(null);
  const [templateData, setTemplateData] = useState<CreateTemplateRequest>({
    name: '',
    category: 'general',
    description: '',
    subject_template: '',
    email_template: '',
    sms_template: '',
    push_template: '',
    in_app_template: '',
    available_variables: [],
    is_active: true,
  });

  // Preview and Validation
  const [showPreview, setShowPreview] = useState(false);
  const [previewChannel, setPreviewChannel] = useState<'email' | 'sms' | 'push' | 'in_app'>('email');
  const [previewContext, setPreviewContext] = useState<Record<string, any>>({});
  const [validationResult, setValidationResult] = useState<any>(null);

  // Available Variables
  const [availableVariables, setAvailableVariables] = useState<Array<{
    name: string;
    label: string;
    description: string;
    category: string;
    example: string;
  }>>([]);

  const loadTemplates = async () => {
    try {
      setLoading(true);
      setError(null);

      const [notificationResponse, variablesResponse] = await Promise.all([
        communicationTemplateService.getNotificationTemplates({
          ...filters,
          page: 1,
          page_size: 100,
        }),
        communicationTemplateService.getAvailableVariables(),
      ]);

      setNotificationTemplates(notificationResponse.results);
      setAvailableVariables(variablesResponse);

    } catch (err: any) {
      setError(err.message || 'Failed to load templates');
    } finally {
      setLoading(false);
    }
  };

  const resetTemplateData = () => {
    setTemplateData({
      name: '',
      category: 'general',
      description: '',
      subject_template: '',
      email_template: '',
      sms_template: '',
      push_template: '',
      in_app_template: '',
      available_variables: [],
      is_active: true,
    });
    setEditingTemplate(null);
    setValidationResult(null);
  };

  const handleCreateTemplate = () => {
    resetTemplateData();
    setShowTemplateDialog(true);
  };

  const handleEditTemplate = (template: NotificationTemplate) => {
    setEditingTemplate(template);
    setTemplateData({
      name: template.name,
      category: template.category,
      description: template.description || '',
      subject_template: template.subject_template,
      email_template: template.email_template,
      sms_template: template.sms_template,
      push_template: template.push_template,
      in_app_template: template.in_app_template,
      available_variables: template.available_variables,
      is_active: template.is_active,
    });
    setShowTemplateDialog(true);
  };

  const validateTemplate = async () => {
    try {
      const result = await communicationTemplateService.validateTemplate({
        subject_template: templateData.subject_template,
        email_template: templateData.email_template,
        sms_template: templateData.sms_template,
        push_template: templateData.push_template,
        in_app_template: templateData.in_app_template,
      });
      
      setValidationResult(result);
      return result.is_valid;
    } catch (err: any) {
      setError(err.message || 'Failed to validate template');
      return false;
    }
  };

  const handleSaveTemplate = async () => {
    if (!templateData.name.trim()) {
      setError('Template name is required');
      return;
    }

    // Validate template before saving
    const isValid = await validateTemplate();
    if (!isValid) {
      setError('Template validation failed. Please fix the errors and try again.');
      return;
    }

    try {
      setLoading(true);
      setError(null);

      if (editingTemplate) {
        const updatedTemplate = await communicationTemplateService.updateNotificationTemplate(
          editingTemplate.id,
          templateData
        );
        setNotificationTemplates(prev =>
          prev.map(t => t.id === editingTemplate.id ? updatedTemplate : t)
        );
        setSuccess('Template updated successfully');
      } else {
        const newTemplate = await communicationTemplateService.createNotificationTemplate(templateData);
        setNotificationTemplates(prev => [newTemplate, ...prev]);
        setSuccess('Template created successfully');
      }

      setShowTemplateDialog(false);
      resetTemplateData();

    } catch (err: any) {
      setError(err.message || 'Failed to save template');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteTemplate = async (templateId: string) => {
    if (!confirm('Are you sure you want to delete this template?')) return;

    try {
      await communicationTemplateService.deleteNotificationTemplate(templateId);
      setNotificationTemplates(prev => prev.filter(t => t.id !== templateId));
      setSuccess('Template deleted successfully');
    } catch (err: any) {
      setError(err.message || 'Failed to delete template');
    }
  };

  const handleDuplicateTemplate = async (template: NotificationTemplate) => {
    try {
      const duplicatedTemplate = await communicationTemplateService.duplicateTemplate(
        template.id,
        `${template.name} (Copy)`
      );
      setNotificationTemplates(prev => [duplicatedTemplate, ...prev]);
      setSuccess('Template duplicated successfully');
    } catch (err: any) {
      setError(err.message || 'Failed to duplicate template');
    }
  };

  const handlePreviewTemplate = async () => {
    if (!editingTemplate && !templateData.name) return;

    try {
      // Use current template data for preview
      const templateId = editingTemplate?.id || 'temp';
      
      // For now, we'll simulate preview functionality
      setShowPreview(true);
    } catch (err: any) {
      setError(err.message || 'Failed to preview template');
    }
  };

  const addVariable = (variableName: string) => {
    if (!templateData.available_variables.includes(variableName)) {
      setTemplateData(prev => ({
        ...prev,
        available_variables: [...prev.available_variables, variableName],
      }));
    }
  };

  const removeVariable = (variableName: string) => {
    setTemplateData(prev => ({
      ...prev,
      available_variables: prev.available_variables.filter(v => v !== variableName),
    }));
  };

  const renderTemplateCard = (template: NotificationTemplate) => {
    const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);

    return (
      <Card key={template.id} sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
        <CardContent sx={{ flexGrow: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', mb: 1 }}>
            <Typography variant="h6" gutterBottom>
              {template.name}
            </Typography>
            <IconButton
              size="small"
              onClick={(e) => setMenuAnchor(e.currentTarget)}
            >
              <MoreVertIcon />
            </IconButton>
            <Menu
              anchorEl={menuAnchor}
              open={Boolean(menuAnchor)}
              onClose={() => setMenuAnchor(null)}
            >
              <MenuItem onClick={() => { handleEditTemplate(template); setMenuAnchor(null); }}>
                <EditIcon sx={{ mr: 1 }} />
                Edit
              </MenuItem>
              <MenuItem onClick={() => { handleDuplicateTemplate(template); setMenuAnchor(null); }}>
                <CopyIcon sx={{ mr: 1 }} />
                Duplicate
              </MenuItem>
              <MenuItem onClick={() => { setMenuAnchor(null); }}>
                <ExportIcon sx={{ mr: 1 }} />
                Export
              </MenuItem>
              <MenuItem 
                onClick={() => { handleDeleteTemplate(template.id); setMenuAnchor(null); }}
                sx={{ color: 'error.main' }}
              >
                <DeleteIcon sx={{ mr: 1 }} />
                Delete
              </MenuItem>
            </Menu>
          </Box>

          <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
            <Chip
              label={template.category}
              size="small"
              color="primary"
              variant="outlined"
            />
            {template.is_active ? (
              <Chip label="Active" size="small" color="success" />
            ) : (
              <Chip label="Inactive" size="small" color="default" />
            )}
            {template.requires_approval && (
              <Chip label="Requires Approval" size="small" color="warning" variant="outlined" />
            )}
          </Box>

          {template.description && (
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              {template.description}
            </Typography>
          )}

          <Typography variant="body2" color="text.secondary">
            Variables: {template.available_variables.length}
          </Typography>
          
          <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
            Used {template.usage_count} times
            {template.last_used && ` • Last used ${new Date(template.last_used).toLocaleDateString()}`}
          </Typography>
        </CardContent>

        <CardActions>
          <Button
            size="small"
            startIcon={<EditIcon />}
            onClick={() => handleEditTemplate(template)}
          >
            Edit
          </Button>
          <Button
            size="small"
            startIcon={<PreviewIcon />}
            onClick={() => {
              setEditingTemplate(template);
              handlePreviewTemplate();
            }}
          >
            Preview
          </Button>
        </CardActions>
      </Card>
    );
  };

  const renderTemplateDialog = () => (
    <Dialog
      open={showTemplateDialog}
      onClose={() => setShowTemplateDialog(false)}
      maxWidth="lg"
      fullWidth
    >
      <DialogTitle>
        {editingTemplate ? 'Edit Template' : 'Create Template'}
      </DialogTitle>
      <DialogContent>
        <Grid container spacing={3}>
          {/* Basic Information */}
          <Grid item xs={12} md={6}>
            <TextField
              fullWidth
              label="Template Name"
              value={templateData.name}
              onChange={(e) => setTemplateData(prev => ({ ...prev, name: e.target.value }))}
              margin="dense"
            />
          </Grid>
          
          <Grid item xs={12} md={6}>
            <FormControl fullWidth margin="dense">
              <InputLabel>Category</InputLabel>
              <Select
                value={templateData.category}
                onChange={(e) => setTemplateData(prev => ({ ...prev, category: e.target.value as any }))}
                label="Category"
              >
                <MenuItem value="system">System</MenuItem>
                <MenuItem value="payment">Payment</MenuItem>
                <MenuItem value="lease">Lease</MenuItem>
                <MenuItem value="maintenance">Maintenance</MenuItem>
                <MenuItem value="reminder">Reminder</MenuItem>
                <MenuItem value="marketing">Marketing</MenuItem>
              </Select>
            </FormControl>
          </Grid>

          <Grid item xs={12}>
            <TextField
              fullWidth
              multiline
              rows={2}
              label="Description"
              value={templateData.description}
              onChange={(e) => setTemplateData(prev => ({ ...prev, description: e.target.value }))}
              margin="dense"
            />
          </Grid>

          {/* Template Content */}
          <Grid item xs={12}>
            <Accordion defaultExpanded>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Typography variant="h6">Email Template</Typography>
              </AccordionSummary>
              <AccordionDetails>
                <TextField
                  fullWidth
                  label="Subject Template"
                  value={templateData.subject_template}
                  onChange={(e) => setTemplateData(prev => ({ ...prev, subject_template: e.target.value }))}
                  margin="dense"
                  sx={{ mb: 2 }}
                />
                <RichTextEditor
                  value={templateData.email_template}
                  onChange={(content) => setTemplateData(prev => ({ ...prev, email_template: content }))}
                  placeholder="Enter email template content..."
                  minHeight={200}
                  templateVariables={availableVariables.map(v => ({ name: v.name, label: v.label }))}
                />
              </AccordionDetails>
            </Accordion>

            <Accordion>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Typography variant="h6">SMS Template</Typography>
              </AccordionSummary>
              <AccordionDetails>
                <TextField
                  fullWidth
                  multiline
                  rows={3}
                  label="SMS Template (160 characters max)"
                  value={templateData.sms_template}
                  onChange={(e) => setTemplateData(prev => ({ ...prev, sms_template: e.target.value }))}
                  inputProps={{ maxLength: 160 }}
                  helperText={`${templateData.sms_template.length}/160 characters`}
                />
              </AccordionDetails>
            </Accordion>

            <Accordion>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Typography variant="h6">Push Notification Template</Typography>
              </AccordionSummary>
              <AccordionDetails>
                <TextField
                  fullWidth
                  label="Push Notification Template"
                  value={templateData.push_template}
                  onChange={(e) => setTemplateData(prev => ({ ...prev, push_template: e.target.value }))}
                  inputProps={{ maxLength: 255 }}
                  helperText={`${templateData.push_template.length}/255 characters`}
                />
              </AccordionDetails>
            </Accordion>

            <Accordion>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Typography variant="h6">In-App Template</Typography>
              </AccordionSummary>
              <AccordionDetails>
                <TextField
                  fullWidth
                  multiline
                  rows={4}
                  label="In-App Template"
                  value={templateData.in_app_template}
                  onChange={(e) => setTemplateData(prev => ({ ...prev, in_app_template: e.target.value }))}
                />
              </AccordionDetails>
            </Accordion>
          </Grid>

          {/* Variables */}
          <Grid item xs={12}>
            <Typography variant="h6" gutterBottom>
              Template Variables
            </Typography>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 2 }}>
              {templateData.available_variables.map((variable) => (
                <Chip
                  key={variable}
                  label={variable}
                  onDelete={() => removeVariable(variable)}
                  size="small"
                />
              ))}
            </Box>
            
            <Accordion>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Typography>Available Variables</Typography>
              </AccordionSummary>
              <AccordionDetails>
                <List dense>
                  {availableVariables.map((variable) => (
                    <ListItem
                      key={variable.name}
                      button
                      onClick={() => addVariable(variable.name)}
                      disabled={templateData.available_variables.includes(variable.name)}
                    >
                      <ListItemText
                        primary={variable.label}
                        secondary={`{{${variable.name}}} - ${variable.description}`}
                      />
                    </ListItem>
                  ))}
                </List>
              </AccordionDetails>
            </Accordion>
          </Grid>

          {/* Settings */}
          <Grid item xs={12}>
            <FormControlLabel
              control={
                <Switch
                  checked={templateData.is_active}
                  onChange={(e) => setTemplateData(prev => ({ ...prev, is_active: e.target.checked }))}
                />
              }
              label="Active"
            />
          </Grid>

          {/* Validation Results */}
          {validationResult && (
            <Grid item xs={12}>
              <Alert
                severity={validationResult.is_valid ? 'success' : 'error'}
                icon={validationResult.is_valid ? <ValidIcon /> : <ErrorIcon />}
              >
                <Typography variant="subtitle2">
                  Template Validation {validationResult.is_valid ? 'Passed' : 'Failed'}
                </Typography>
                {validationResult.errors.length > 0 && (
                  <Box sx={{ mt: 1 }}>
                    <Typography variant="body2" fontWeight="medium">Errors:</Typography>
                    <ul>
                      {validationResult.errors.map((error: any, index: number) => (
                        <li key={index}>
                          <Typography variant="body2">
                            {error.field}: {error.error}
                          </Typography>
                        </li>
                      ))}
                    </ul>
                  </Box>
                )}
                {validationResult.warnings.length > 0 && (
                  <Box sx={{ mt: 1 }}>
                    <Typography variant="body2" fontWeight="medium">Warnings:</Typography>
                    <ul>
                      {validationResult.warnings.map((warning: any, index: number) => (
                        <li key={index}>
                          <Typography variant="body2">
                            {warning.field}: {warning.warning}
                          </Typography>
                        </li>
                      ))}
                    </ul>
                  </Box>
                )}
              </Alert>
            </Grid>
          )}
        </Grid>
      </DialogContent>
      <DialogActions>
        <Button onClick={validateTemplate} startIcon={<CodeIcon />}>
          Validate
        </Button>
        <Button onClick={handlePreviewTemplate} startIcon={<PreviewIcon />}>
          Preview
        </Button>
        <Button onClick={() => setShowTemplateDialog(false)} startIcon={<CancelIcon />}>
          Cancel
        </Button>
        <Button
          onClick={handleSaveTemplate}
          variant="contained"
          disabled={loading}
          startIcon={loading ? <CircularProgress size={16} /> : <SaveIcon />}
        >
          {editingTemplate ? 'Update' : 'Create'}
        </Button>
      </DialogActions>
    </Dialog>
  );

  useEffect(() => {
    loadTemplates();
  }, [filters]);

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
        <Typography variant="h4" component="h1">
          Template Management
        </Typography>
        <Box sx={{ display: 'flex', gap: 2 }}>
          <Button variant="outlined" startIcon={<ImportIcon />}>
            Import
          </Button>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={handleCreateTemplate}
          >
            Create Template
          </Button>
        </Box>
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
              placeholder="Search templates..."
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
          <Grid item xs={12} sm={3}>
            <FormControl fullWidth size="small">
              <InputLabel>Category</InputLabel>
              <Select
                value={filters.category}
                onChange={(e) => setFilters(prev => ({ ...prev, category: e.target.value }))}
                label="Category"
              >
                <MenuItem value="all">All Categories</MenuItem>
                <MenuItem value="system">System</MenuItem>
                <MenuItem value="payment">Payment</MenuItem>
                <MenuItem value="lease">Lease</MenuItem>
                <MenuItem value="maintenance">Maintenance</MenuItem>
                <MenuItem value="reminder">Reminder</MenuItem>
                <MenuItem value="marketing">Marketing</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={3}>
            <FormControl fullWidth size="small">
              <InputLabel>Status</InputLabel>
              <Select
                value={filters.is_active === null ? 'all' : (filters.is_active ? 'active' : 'inactive')}
                onChange={(e) => {
                  const value = e.target.value;
                  setFilters(prev => ({ 
                    ...prev, 
                    is_active: value === 'all' ? null : value === 'active' 
                  }));
                }}
                label="Status"
              >
                <MenuItem value="all">All</MenuItem>
                <MenuItem value="active">Active</MenuItem>
                <MenuItem value="inactive">Inactive</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={2}>
            <Typography variant="body2" color="text.secondary">
              {notificationTemplates.length} template{notificationTemplates.length !== 1 ? 's' : ''}
            </Typography>
          </Grid>
        </Grid>
      </Paper>

      {/* Templates Grid */}
      {loading && (
        <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
          <CircularProgress />
        </Box>
      )}

      {!loading && notificationTemplates.length === 0 && (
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
          <TemplateIcon sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
          <Typography variant="h6" gutterBottom>
            No templates found
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Create your first template to get started
          </Typography>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={handleCreateTemplate}
          >
            Create Template
          </Button>
        </Paper>
      )}

      <Grid container spacing={3}>
        {notificationTemplates.map((template) => (
          <Grid item xs={12} sm={6} md={4} key={template.id}>
            {renderTemplateCard(template)}
          </Grid>
        ))}
      </Grid>

      {renderTemplateDialog()}
    </Box>
  );
};

export default TemplateManagement;