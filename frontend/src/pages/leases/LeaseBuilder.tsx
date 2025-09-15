// 🟢 WORKING: Comprehensive lease agreement builder with templates and dynamic forms

import React, { useState, useCallback, useMemo } from 'react';
import {
  Box,
  Grid,
  Paper,
  Typography,
  Button,
  Card,
  CardContent,
  CardActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  ListItemSecondary,
  Checkbox,
  FormControlLabel,
  Divider,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Tabs,
  Tab,
  IconButton,
  Tooltip,
  Alert,
  Switch,
  Accordion,
  AccordionSummary,
  AccordionDetails
} from '@mui/material';
import {
  Add,
  Edit,
  Delete,
  Preview,
  Save,
  Print,
  Download,
  Upload,
  Compare,
  History,
  ExpandMore,
  DragIndicator,
  Visibility,
  VisibilityOff,
  Code,
  ContentCopy
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, Controller, useFieldArray } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { DragDropContext, Droppable, Draggable } from 'react-beautiful-dnd';

import { templateApi, documentApi } from '@/services/api/leaseApi';
import type { 
  LeaseTemplate, 
  LeaseClause, 
  LeaseVariable, 
  PropertyType,
  ClauseCategory,
  VariableType 
} from '@/types';

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

const TabPanel: React.FC<TabPanelProps> = ({ children, value, index, ...other }) => {
  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`simple-tabpanel-${index}`}
      aria-labelledby={`simple-tab-${index}`}
      {...other}
    >
      {value === index && <Box sx={{ p: 3 }}>{children}</Box>}
    </div>
  );
};

const templateSchema = yup.object({
  name: yup.string().required('Template name is required'),
  description: yup.string(),
  propertyType: yup.string().required('Property type is required'),
  jurisdiction: yup.string().required('Jurisdiction is required'),
  clauses: yup.array().of(
    yup.object({
      title: yup.string().required('Clause title is required'),
      content: yup.string().required('Clause content is required'),
      category: yup.string().required('Category is required'),
      isRequired: yup.boolean(),
      isCustomizable: yup.boolean(),
      order: yup.number(),
      variables: yup.array().of(yup.string())
    })
  ),
  variables: yup.array().of(
    yup.object({
      name: yup.string().required('Variable name is required'),
      type: yup.string().required('Variable type is required'),
      label: yup.string().required('Variable label is required'),
      description: yup.string(),
      defaultValue: yup.string(),
      options: yup.array().of(yup.string()),
      isRequired: yup.boolean()
    })
  )
});

const PROPERTY_TYPES: PropertyType[] = ['residential', 'commercial', 'mixed_use'];
const CLAUSE_CATEGORIES: ClauseCategory[] = [
  'basic_terms',
  'rent_payment',
  'security_deposit',
  'maintenance',
  'utilities',
  'pets',
  'occupancy',
  'termination',
  'legal'
];
const VARIABLE_TYPES: VariableType[] = ['text', 'number', 'date', 'boolean', 'select', 'multiselect'];

interface TemplateFormData extends Omit<LeaseTemplate, 'id' | 'isActive' | 'version' | 'createdBy'> {}

export const LeaseBuilder: React.FC = () => {
  const [activeTab, setActiveTab] = useState(0);
  const [selectedTemplate, setSelectedTemplate] = useState<LeaseTemplate | null>(null);
  const [previewMode, setPreviewMode] = useState(false);
  const [variableDialogOpen, setVariableDialogOpen] = useState(false);
  const [clauseDialogOpen, setClauseDialogOpen] = useState(false);
  const [compareTemplates, setCompareTemplates] = useState<LeaseTemplate[]>([]);

  const queryClient = useQueryClient();

  const { control, handleSubmit, watch, setValue, reset, getValues } = useForm<TemplateFormData>({
    resolver: yupResolver(templateSchema),
    defaultValues: {
      name: '',
      description: '',
      propertyType: 'residential',
      jurisdiction: '',
      clauses: [],
      variables: []
    }
  });

  const { fields: clauseFields, append: appendClause, remove: removeClause, move: moveClause } = useFieldArray({
    control,
    name: 'clauses'
  });

  const { fields: variableFields, append: appendVariable, remove: removeVariable } = useFieldArray({
    control,
    name: 'variables'
  });

  // Fetch templates
  const { data: templates, isLoading: templatesLoading } = useQuery({
    queryKey: ['lease-templates'],
    queryFn: () => templateApi.getTemplates()
  });

  // Save template mutation
  const saveTemplateMutation = useMutation({
    mutationFn: (data: TemplateFormData) => 
      selectedTemplate 
        ? templateApi.updateTemplate(selectedTemplate.id, data)
        : templateApi.createTemplate(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lease-templates'] });
    }
  });

  // Generate document mutation
  const generateDocumentMutation = useMutation({
    mutationFn: ({ templateId, variables }: { templateId: number; variables: Record<string, any> }) =>
      documentApi.generateDocument(1, { // Mock lease ID
        type: 'lease_agreement',
        templateId,
        variables
      })
  });

  const handleTemplateSelect = useCallback((template: LeaseTemplate) => {
    setSelectedTemplate(template);
    reset({
      name: template.name,
      description: template.description,
      propertyType: template.propertyType,
      jurisdiction: template.jurisdiction,
      clauses: template.clauses,
      variables: template.variables
    });
  }, [reset]);

  const handleClauseReorder = useCallback((result: any) => {
    if (!result.destination) return;
    
    moveClause(result.source.index, result.destination.index);
  }, [moveClause]);

  const handleAddClause = useCallback(() => {
    appendClause({
      id: Date.now(),
      title: '',
      content: '',
      category: 'basic_terms',
      isRequired: false,
      isCustomizable: true,
      order: clauseFields.length,
      variables: []
    });
    setClauseDialogOpen(true);
  }, [appendClause, clauseFields.length]);

  const handleAddVariable = useCallback(() => {
    appendVariable({
      name: '',
      type: 'text',
      label: '',
      description: '',
      defaultValue: '',
      options: [],
      isRequired: false
    });
    setVariableDialogOpen(true);
  }, [appendVariable]);

  const handleSave = useCallback(async (data: TemplateFormData) => {
    await saveTemplateMutation.mutateAsync(data);
  }, [saveTemplateMutation]);

  const handlePreview = useCallback(() => {
    setPreviewMode(!previewMode);
  }, [previewMode]);

  const insertVariable = useCallback((variableName: string, clauseIndex: number) => {
    const currentContent = watch(`clauses.${clauseIndex}.content`);
    setValue(`clauses.${clauseIndex}.content`, `${currentContent}{{${variableName}}}`);
  }, [watch, setValue]);

  const renderTemplateSelector = () => (
    <Grid container spacing={2}>
      <Grid item xs={12}>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
          <Typography variant="h6">Select Template</Typography>
          <Button variant="outlined" onClick={() => setSelectedTemplate(null)}>
            Create New Template
          </Button>
        </Box>
      </Grid>
      
      {templates?.map((template) => (
        <Grid item xs={12} md={6} lg={4} key={template.id}>
          <Card 
            sx={{ 
              cursor: 'pointer',
              border: selectedTemplate?.id === template.id ? 2 : 1,
              borderColor: selectedTemplate?.id === template.id ? 'primary.main' : 'divider'
            }}
            onClick={() => handleTemplateSelect(template)}
          >
            <CardContent>
              <Typography variant="h6" gutterBottom>
                {template.name}
              </Typography>
              <Typography variant="body2" color="textSecondary" gutterBottom>
                {template.description}
              </Typography>
              <Box display="flex" gap={1} mt={2}>
                <Chip label={template.propertyType} size="small" />
                <Chip label={template.jurisdiction} size="small" variant="outlined" />
              </Box>
              <Typography variant="caption" display="block" mt={1}>
                Version {template.version} • {template.clauses.length} clauses
              </Typography>
            </CardContent>
            <CardActions>
              <Button size="small" startIcon={<Edit />}>
                Edit
              </Button>
              <Button size="small" startIcon={<ContentCopy />}>
                Duplicate
              </Button>
              <Button 
                size="small" 
                startIcon={<Compare />}
                onClick={(e) => {
                  e.stopPropagation();
                  setCompareTemplates(prev => [...prev, template]);
                }}
              >
                Compare
              </Button>
            </CardActions>
          </Card>
        </Grid>
      ))}
    </Grid>
  );

  const renderTemplateForm = () => (
    <form onSubmit={handleSubmit(handleSave)}>
      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <Controller
            name="name"
            control={control}
            render={({ field, fieldState }) => (
              <TextField
                {...field}
                fullWidth
                label="Template Name"
                error={!!fieldState.error}
                helperText={fieldState.error?.message}
              />
            )}
          />
        </Grid>

        <Grid item xs={12} md={6}>
          <Controller
            name="jurisdiction"
            control={control}
            render={({ field, fieldState }) => (
              <TextField
                {...field}
                fullWidth
                label="Jurisdiction"
                placeholder="e.g., California, New York"
                error={!!fieldState.error}
                helperText={fieldState.error?.message}
              />
            )}
          />
        </Grid>

        <Grid item xs={12} md={6}>
          <FormControl fullWidth>
            <InputLabel>Property Type</InputLabel>
            <Controller
              name="propertyType"
              control={control}
              render={({ field }) => (
                <Select {...field} label="Property Type">
                  {PROPERTY_TYPES.map((type) => (
                    <MenuItem key={type} value={type}>
                      {type.replace('_', ' ').toUpperCase()}
                    </MenuItem>
                  ))}
                </Select>
              )}
            />
          </FormControl>
        </Grid>

        <Grid item xs={12}>
          <Controller
            name="description"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                fullWidth
                label="Description"
                multiline
                rows={3}
                placeholder="Describe the purpose and scope of this template..."
              />
            )}
          />
        </Grid>
      </Grid>
    </form>
  );

  const renderClauseEditor = () => (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h6">Lease Clauses</Typography>
        <Button variant="contained" startIcon={<Add />} onClick={handleAddClause}>
          Add Clause
        </Button>
      </Box>

      <DragDropContext onDragEnd={handleClauseReorder}>
        <Droppable droppableId="clauses">
          {(provided) => (
            <div {...provided.droppableProps} ref={provided.innerRef}>
              {clauseFields.map((clause, index) => (
                <Draggable key={clause.id} draggableId={clause.id.toString()} index={index}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.draggableProps}
                      style={{
                        ...provided.draggableProps.style,
                        marginBottom: 16
                      }}
                    >
                      <Accordion
                        sx={{
                          border: 1,
                          borderColor: 'divider',
                          '&:before': { display: 'none' },
                          boxShadow: snapshot.isDragging ? 3 : 1
                        }}
                      >
                        <AccordionSummary
                          expandIcon={<ExpandMore />}
                          sx={{ '& .MuiAccordionSummary-content': { alignItems: 'center' } }}
                        >
                          <Box display="flex" alignItems="center" gap={2} width="100%">
                            <IconButton
                              {...provided.dragHandleProps}
                              size="small"
                              sx={{ cursor: 'grab' }}
                            >
                              <DragIndicator />
                            </IconButton>
                            
                            <Box flex={1}>
                              <Typography variant="subtitle1" fontWeight="medium">
                                {watch(`clauses.${index}.title`) || `Clause ${index + 1}`}
                              </Typography>
                              <Chip 
                                label={watch(`clauses.${index}.category`)} 
                                size="small" 
                                sx={{ mt: 0.5 }}
                              />
                            </Box>

                            <Box display="flex" gap={1}>
                              {watch(`clauses.${index}.isRequired`) && (
                                <Chip label="Required" color="error" size="small" />
                              )}
                              {watch(`clauses.${index}.isCustomizable`) && (
                                <Chip label="Customizable" color="info" size="small" />
                              )}
                            </Box>

                            <IconButton
                              onClick={(e) => {
                                e.stopPropagation();
                                removeClause(index);
                              }}
                              color="error"
                              size="small"
                            >
                              <Delete />
                            </IconButton>
                          </Box>
                        </AccordionSummary>
                        
                        <AccordionDetails>
                          <Grid container spacing={3}>
                            <Grid item xs={12} md={6}>
                              <Controller
                                name={`clauses.${index}.title`}
                                control={control}
                                render={({ field, fieldState }) => (
                                  <TextField
                                    {...field}
                                    fullWidth
                                    label="Clause Title"
                                    error={!!fieldState.error}
                                    helperText={fieldState.error?.message}
                                  />
                                )}
                              />
                            </Grid>

                            <Grid item xs={12} md={6}>
                              <FormControl fullWidth>
                                <InputLabel>Category</InputLabel>
                                <Controller
                                  name={`clauses.${index}.category`}
                                  control={control}
                                  render={({ field }) => (
                                    <Select {...field} label="Category">
                                      {CLAUSE_CATEGORIES.map((category) => (
                                        <MenuItem key={category} value={category}>
                                          {category.replace('_', ' ').toUpperCase()}
                                        </MenuItem>
                                      ))}
                                    </Select>
                                  )}
                                />
                              </FormControl>
                            </Grid>

                            <Grid item xs={12}>
                              <Controller
                                name={`clauses.${index}.content`}
                                control={control}
                                render={({ field, fieldState }) => (
                                  <Box>
                                    <TextField
                                      {...field}
                                      fullWidth
                                      label="Clause Content"
                                      multiline
                                      rows={4}
                                      error={!!fieldState.error}
                                      helperText={fieldState.error?.message || "Use {{variable_name}} to insert dynamic content"}
                                    />
                                    <Box mt={1} display="flex" flexWrap="wrap" gap={1}>
                                      {variableFields.map((variable, varIndex) => (
                                        <Button
                                          key={variable.id}
                                          size="small"
                                          variant="outlined"
                                          onClick={() => insertVariable(variable.name, index)}
                                          startIcon={<Code />}
                                        >
                                          {variable.label || variable.name}
                                        </Button>
                                      ))}
                                    </Box>
                                  </Box>
                                )}
                              />
                            </Grid>

                            <Grid item xs={12}>
                              <Box display="flex" gap={2}>
                                <Controller
                                  name={`clauses.${index}.isRequired`}
                                  control={control}
                                  render={({ field }) => (
                                    <FormControlLabel
                                      control={<Checkbox {...field} checked={field.value} />}
                                      label="Required Clause"
                                    />
                                  )}
                                />
                                
                                <Controller
                                  name={`clauses.${index}.isCustomizable`}
                                  control={control}
                                  render={({ field }) => (
                                    <FormControlLabel
                                      control={<Checkbox {...field} checked={field.value} />}
                                      label="Customizable"
                                    />
                                  )}
                                />
                              </Box>
                            </Grid>
                          </Grid>
                        </AccordionDetails>
                      </Accordion>
                    </div>
                  )}
                </Draggable>
              ))}
              {provided.placeholder}
            </div>
          )}
        </Droppable>
      </DragDropContext>
    </Box>
  );

  const renderVariableEditor = () => (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h6">Template Variables</Typography>
        <Button variant="contained" startIcon={<Add />} onClick={handleAddVariable}>
          Add Variable
        </Button>
      </Box>

      <Grid container spacing={2}>
        {variableFields.map((variable, index) => (
          <Grid item xs={12} key={variable.id}>
            <Card variant="outlined">
              <CardContent>
                <Grid container spacing={3}>
                  <Grid item xs={12} md={3}>
                    <Controller
                      name={`variables.${index}.name`}
                      control={control}
                      render={({ field, fieldState }) => (
                        <TextField
                          {...field}
                          fullWidth
                          label="Variable Name"
                          placeholder="e.g., tenant_name"
                          error={!!fieldState.error}
                          helperText={fieldState.error?.message}
                        />
                      )}
                    />
                  </Grid>

                  <Grid item xs={12} md={3}>
                    <Controller
                      name={`variables.${index}.label`}
                      control={control}
                      render={({ field, fieldState }) => (
                        <TextField
                          {...field}
                          fullWidth
                          label="Display Label"
                          placeholder="e.g., Tenant Name"
                          error={!!fieldState.error}
                          helperText={fieldState.error?.message}
                        />
                      )}
                    />
                  </Grid>

                  <Grid item xs={12} md={2}>
                    <FormControl fullWidth>
                      <InputLabel>Type</InputLabel>
                      <Controller
                        name={`variables.${index}.type`}
                        control={control}
                        render={({ field }) => (
                          <Select {...field} label="Type">
                            {VARIABLE_TYPES.map((type) => (
                              <MenuItem key={type} value={type}>
                                {type.toUpperCase()}
                              </MenuItem>
                            ))}
                          </Select>
                        )}
                      />
                    </FormControl>
                  </Grid>

                  <Grid item xs={12} md={3}>
                    <Controller
                      name={`variables.${index}.defaultValue`}
                      control={control}
                      render={({ field }) => (
                        <TextField
                          {...field}
                          fullWidth
                          label="Default Value"
                        />
                      )}
                    />
                  </Grid>

                  <Grid item xs={12} md={1}>
                    <Box display="flex" alignItems="center" justifyContent="center" height="100%">
                      <IconButton
                        onClick={() => removeVariable(index)}
                        color="error"
                      >
                        <Delete />
                      </IconButton>
                    </Box>
                  </Grid>

                  <Grid item xs={12}>
                    <Controller
                      name={`variables.${index}.description`}
                      control={control}
                      render={({ field }) => (
                        <TextField
                          {...field}
                          fullWidth
                          label="Description"
                          placeholder="Help text for users filling out this variable"
                          size="small"
                        />
                      )}
                    />
                  </Grid>

                  {watch(`variables.${index}.type`) === 'select' && (
                    <Grid item xs={12}>
                      <Alert severity="info">
                        For select variables, add options in the format: option1,option2,option3
                      </Alert>
                    </Grid>
                  )}
                </Grid>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>
    </Box>
  );

  const renderPreview = () => {
    const templateData = getValues();
    
    return (
      <Box>
        <Paper sx={{ p: 4, minHeight: '800px', fontFamily: 'Times New Roman, serif' }}>
          <Typography variant="h4" align="center" gutterBottom>
            LEASE AGREEMENT
          </Typography>
          
          <Typography variant="subtitle1" align="center" gutterBottom>
            {templateData.name}
          </Typography>

          <Divider sx={{ my: 3 }} />

          {templateData.clauses.map((clause, index) => (
            <Box key={index} mb={3}>
              <Typography variant="h6" gutterBottom sx={{ textTransform: 'uppercase' }}>
                {index + 1}. {clause.title}
              </Typography>
              <Typography variant="body1" sx={{ textAlign: 'justify', lineHeight: 1.6 }}>
                {clause.content}
              </Typography>
            </Box>
          ))}

          <Box mt={6}>
            <Grid container spacing={6}>
              <Grid item xs={6}>
                <Box>
                  <Typography variant="body1" gutterBottom>
                    LANDLORD:
                  </Typography>
                  <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 1, height: 40 }} />
                  <Typography variant="caption">Signature</Typography>
                  <Box sx={{ borderBottom: 1, borderColor: 'divider', mt: 2, mb: 1, height: 20 }} />
                  <Typography variant="caption">Date</Typography>
                </Box>
              </Grid>
              
              <Grid item xs={6}>
                <Box>
                  <Typography variant="body1" gutterBottom>
                    TENANT:
                  </Typography>
                  <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 1, height: 40 }} />
                  <Typography variant="caption">Signature</Typography>
                  <Box sx={{ borderBottom: 1, borderColor: 'divider', mt: 2, mb: 1, height: 20 }} />
                  <Typography variant="caption">Date</Typography>
                </Box>
              </Grid>
            </Grid>
          </Box>
        </Paper>
      </Box>
    );
  };

  return (
    <Box p={3}>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" component="h1" fontWeight="bold">
          Lease Agreement Builder
        </Typography>
        
        <Box display="flex" gap={2}>
          <Button
            variant="outlined"
            startIcon={previewMode ? <VisibilityOff /> : <Visibility />}
            onClick={handlePreview}
          >
            {previewMode ? 'Exit Preview' : 'Preview'}
          </Button>
          
          {!previewMode && (
            <>
              <Button variant="outlined" startIcon={<Save />} onClick={handleSubmit(handleSave)}>
                Save Template
              </Button>
              <Button variant="outlined" startIcon={<Download />}>
                Export PDF
              </Button>
              <Button variant="contained" startIcon={<Print />}>
                Print
              </Button>
            </>
          )}
        </Box>
      </Box>

      {previewMode ? (
        renderPreview()
      ) : (
        <Paper>
          <Tabs
            value={activeTab}
            onChange={(_, newValue) => setActiveTab(newValue)}
            aria-label="lease builder tabs"
          >
            <Tab label="Templates" />
            <Tab label="Basic Info" />
            <Tab label="Clauses" />
            <Tab label="Variables" />
            <Tab label="Version History" />
          </Tabs>

          <TabPanel value={activeTab} index={0}>
            {renderTemplateSelector()}
          </TabPanel>

          <TabPanel value={activeTab} index={1}>
            {renderTemplateForm()}
          </TabPanel>

          <TabPanel value={activeTab} index={2}>
            {renderClauseEditor()}
          </TabPanel>

          <TabPanel value={activeTab} index={3}>
            {renderVariableEditor()}
          </TabPanel>

          <TabPanel value={activeTab} index={4}>
            <Alert severity="info">
              Version history functionality coming soon. This will allow you to track changes and revert to previous versions of your templates.
            </Alert>
          </TabPanel>
        </Paper>
      )}
    </Box>
  );
};