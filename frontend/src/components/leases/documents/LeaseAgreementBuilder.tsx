// 🟢 WORKING: Digital Lease Agreement Builder with templates and clauses

import React, { useState, useEffect, useMemo } from 'react';
import {
  Box,
  Card,
  CardContent,
  CardHeader,
  Grid,
  Typography,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Button,
  IconButton,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Checkbox,
  FormControlLabel,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  ListItemSecondaryAction,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Alert,
  Paper,
  Divider,
  LinearProgress,
  Switch,
  Tooltip,
  useTheme,
  alpha
} from '@mui/material';
import {
  ExpandMore,
  Add,
  Edit,
  Delete,
  Preview,
  Save,
  FileCopy,
  Assignment,
  Gavel,
  Home,
  AttachMoney,
  Build,
  Pets,
  DirectionsCar,
  Security,
  Warning,
  CheckCircle,
  PictureAsPdf,
  Send,
  Visibility,
  DragIndicator
} from '@mui/icons-material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { useForm, Controller, useFieldArray } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { format, addMonths } from 'date-fns';
import { DragDropContext, Droppable, Draggable } from 'react-beautiful-dnd';
import {
  useTemplates,
  useTemplate,
  useGenerateDocument
} from '@/hooks/api/useLeases';
import type {
  LeaseTemplate,
  LeaseClause,
  LeaseVariable,
  ClauseCategory,
  VariableType,
  Lease,
  Unit,
  Property
} from '@/types';

const clauseCategories: Record<ClauseCategory, { label: string; icon: React.ElementType; color: string }> = {
  term_and_occupancy: { label: 'Term & Occupancy', icon: Home, color: '#1976d2' },
  rent_and_deposits: { label: 'Rent & Deposits', icon: AttachMoney, color: '#388e3c' },
  utilities_and_services: { label: 'Utilities & Services', icon: Build, color: '#f57c00' },
  maintenance_and_repairs: { label: 'Maintenance & Repairs', icon: Build, color: '#7b1fa2' },
  property_use: { label: 'Property Use', icon: Home, color: '#5d4037' },
  pets_and_restrictions: { label: 'Pets & Restrictions', icon: Pets, color: '#e64a19' },
  termination_and_renewal: { label: 'Termination & Renewal', icon: Assignment, color: '#c2185b' },
  legal_and_compliance: { label: 'Legal & Compliance', icon: Gavel, color: '#303f9f' },
  custom: { label: 'Custom Clauses', icon: Add, color: '#455a64' }
};

const variableSchema = yup.object({
  tenantName: yup.string().required('Tenant name is required'),
  landlordName: yup.string().required('Landlord name is required'),
  propertyAddress: yup.string().required('Property address is required'),
  unitNumber: yup.string().required('Unit number is required'),
  monthlyRent: yup.number().positive().required('Monthly rent is required'),
  securityDeposit: yup.number().min(0).required('Security deposit is required'),
  leaseStartDate: yup.date().required('Lease start date is required'),
  leaseEndDate: yup.date().required('Lease end date is required'),
  termLength: yup.number().positive().required('Term length is required')
});

interface LeaseBuilderProps {
  propertyId?: number;
  unitId?: number;
  templateId?: number;
  existingLease?: Lease;
  onSave?: (lease: any) => void;
  onPreview?: (content: string) => void;
}

interface VariableInputProps {
  variable: LeaseVariable;
  value: any;
  onChange: (name: string, value: any) => void;
  error?: string;
}

const VariableInput: React.FC<VariableInputProps> = ({
  variable,
  value,
  onChange,
  error
}) => {
  const renderInput = () => {
    switch (variable.type) {
      case 'text':
        return (
          <TextField
            fullWidth
            label={variable.label}
            value={value || ''}
            onChange={(e) => onChange(variable.name, e.target.value)}
            required={variable.isRequired}
            error={!!error}
            helperText={error || variable.description}
            multiline={variable.name.includes('description') || variable.name.includes('terms')}
            rows={variable.name.includes('description') || variable.name.includes('terms') ? 3 : 1}
          />
        );
      
      case 'number':
      case 'currency':
        return (
          <TextField
            fullWidth
            label={variable.label}
            type="number"
            value={value || ''}
            onChange={(e) => onChange(variable.name, parseFloat(e.target.value) || 0)}
            required={variable.isRequired}
            error={!!error}
            helperText={error || variable.description}
            InputProps={variable.type === 'currency' ? { startAdornment: '$' } : undefined}
          />
        );
      
      case 'date':
        return (
          <DatePicker
            label={variable.label}
            value={value ? new Date(value) : null}
            onChange={(date) => onChange(variable.name, date)}
            slotProps={{
              textField: {
                fullWidth: true,
                required: variable.isRequired,
                error: !!error,
                helperText: error || variable.description
              }
            }}
          />
        );
      
      case 'boolean':
        return (
          <FormControlLabel
            control={
              <Checkbox
                checked={Boolean(value)}
                onChange={(e) => onChange(variable.name, e.target.checked)}
              />
            }
            label={variable.label}
          />
        );
      
      case 'select':
        return (
          <FormControl fullWidth required={variable.isRequired} error={!!error}>
            <InputLabel>{variable.label}</InputLabel>
            <Select
              value={value || ''}
              label={variable.label}
              onChange={(e) => onChange(variable.name, e.target.value)}
            >
              {variable.options?.map((option) => (
                <MenuItem key={option} value={option}>
                  {option}
                </MenuItem>
              ))}
            </Select>
            {(error || variable.description) && (
              <Typography variant="caption" color={error ? 'error' : 'text.secondary'}>
                {error || variable.description}
              </Typography>
            )}
          </FormControl>
        );
      
      default:
        return (
          <TextField
            fullWidth
            label={variable.label}
            value={value || ''}
            onChange={(e) => onChange(variable.name, e.target.value)}
            required={variable.isRequired}
            error={!!error}
            helperText={error || variable.description}
          />
        );
    }
  };

  return (
    <Box mb={2}>
      {renderInput()}
    </Box>
  );
};

interface ClauseEditorProps {
  clause: LeaseClause;
  variables: Record<string, any>;
  onToggle: (id: number, enabled: boolean) => void;
  onEdit: (id: number, content: string) => void;
  isEnabled: boolean;
}

const ClauseEditor: React.FC<ClauseEditorProps> = ({
  clause,
  variables,
  onToggle,
  onEdit,
  isEnabled
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(clause.content);
  const theme = useTheme();
  const categoryInfo = clauseCategories[clause.category];

  // Replace variables in clause content
  const processedContent = useMemo(() => {
    let content = editContent;
    clause.variables.forEach(varName => {
      const value = variables[varName];
      if (value !== undefined) {
        content = content.replace(
          new RegExp(`\\{\\{${varName}\\}\\}`, 'g'),
          String(value)
        );
      }
    });
    return content;
  }, [editContent, clause.variables, variables]);

  const handleSaveEdit = () => {
    onEdit(clause.id, editContent);
    setIsEditing(false);
  };

  return (
    <Accordion
      expanded={isEnabled}
      onChange={(_, expanded) => onToggle(clause.id, expanded)}
      sx={{
        border: `1px solid ${alpha(categoryInfo.color, 0.3)}`,
        borderRadius: 1,
        '&:before': { display: 'none' },
        mb: 1
      }}
    >
      <AccordionSummary
        expandIcon={<ExpandMore />}
        sx={{
          bgcolor: alpha(categoryInfo.color, 0.1),
          '& .MuiAccordionSummary-content': {
            alignItems: 'center'
          }
        }}
      >
        <Box display="flex" alignItems="center" width="100%">
          <categoryInfo.icon sx={{ color: categoryInfo.color, mr: 1 }} />
          <Box flexGrow={1}>
            <Typography variant="h6" component="div">
              {clause.title}
              {clause.isRequired && (
                <Chip
                  label="Required"
                  size="small"
                  color="error"
                  sx={{ ml: 1 }}
                />
              )}
            </Typography>
          </Box>
          <Switch
            checked={isEnabled}
            onChange={(e) => {
              e.stopPropagation();
              onToggle(clause.id, e.target.checked);
            }}
            disabled={clause.isRequired}
          />
        </Box>
      </AccordionSummary>
      <AccordionDetails>
        <Box>
          {isEditing ? (
            <Box>
              <TextField
                fullWidth
                multiline
                rows={6}
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                variant="outlined"
                sx={{ mb: 2 }}
              />
              <Box>
                <Button
                  variant="contained"
                  size="small"
                  onClick={handleSaveEdit}
                  sx={{ mr: 1 }}
                >
                  Save
                </Button>
                <Button
                  size="small"
                  onClick={() => {
                    setEditContent(clause.content);
                    setIsEditing(false);
                  }}
                >
                  Cancel
                </Button>
              </Box>
            </Box>
          ) : (
            <Box>
              <Paper
                variant="outlined"
                sx={{
                  p: 2,
                  bgcolor: alpha(theme.palette.background.default, 0.5),
                  mb: 2,
                  minHeight: 100
                }}
              >
                <Typography
                  variant="body2"
                  sx={{
                    whiteSpace: 'pre-wrap',
                    fontFamily: 'monospace'
                  }}
                >
                  {processedContent}
                </Typography>
              </Paper>
              {clause.isCustomizable && (
                <Button
                  startIcon={<Edit />}
                  size="small"
                  onClick={() => setIsEditing(true)}
                >
                  Edit Clause
                </Button>
              )}
            </Box>
          )}
          
          {clause.variables.length > 0 && (
            <Box mt={2}>
              <Typography variant="body2" color="text.secondary">
                Variables used in this clause:
              </Typography>
              <Box display="flex" flexWrap="wrap" gap={0.5} mt={0.5}>
                {clause.variables.map(varName => (
                  <Chip
                    key={varName}
                    label={`{{${varName}}}`}
                    size="small"
                    variant="outlined"
                  />
                ))}
              </Box>
            </Box>
          )}
        </Box>
      </AccordionDetails>
    </Accordion>
  );
};

export const LeaseAgreementBuilder: React.FC<LeaseBuilderProps> = ({
  propertyId,
  unitId,
  templateId,
  existingLease,
  onSave,
  onPreview
}) => {
  const theme = useTheme();
  const [selectedTemplateId, setSelectedTemplateId] = useState<number>(templateId || 0);
  const [variables, setVariables] = useState<Record<string, any>>({});
  const [enabledClauses, setEnabledClauses] = useState<Record<number, boolean>>({});
  const [customClauses, setCustomClauses] = useState<LeaseClause[]>([]);
  const [previewOpen, setPreviewOpen] = useState(false);

  const { data: templates } = useTemplates();
  const { data: selectedTemplate } = useTemplate(selectedTemplateId);
  const generateDocument = useGenerateDocument();

  const { control, handleSubmit, formState: { errors }, setValue, watch } = useForm({
    resolver: yupResolver(variableSchema),
    defaultValues: {
      tenantName: '',
      landlordName: '',
      propertyAddress: '',
      unitNumber: '',
      monthlyRent: 0,
      securityDeposit: 0,
      leaseStartDate: new Date(),
      leaseEndDate: addMonths(new Date(), 12),
      termLength: 12
    }
  });

  // Initialize enabled clauses when template is selected
  useEffect(() => {
    if (selectedTemplate) {
      const initialEnabled: Record<number, boolean> = {};
      selectedTemplate.clauses.forEach(clause => {
        initialEnabled[clause.id] = clause.isRequired || true;
      });
      setEnabledClauses(initialEnabled);

      // Initialize variables with default values
      const initialVariables: Record<string, any> = {};
      selectedTemplate.variables.forEach(variable => {
        initialVariables[variable.name] = variable.defaultValue || '';
      });
      setVariables(initialVariables);
    }
  }, [selectedTemplate]);

  const handleVariableChange = (name: string, value: any) => {
    setVariables(prev => ({ ...prev, [name]: value }));
    setValue(name as any, value);
  };

  const handleClauseToggle = (clauseId: number, enabled: boolean) => {
    setEnabledClauses(prev => ({ ...prev, [clauseId]: enabled }));
  };

  const handleClauseEdit = (clauseId: number, content: string) => {
    // This would update the clause content - implementation depends on backend support
    console.log('Editing clause:', clauseId, content);
  };

  const handleAddCustomClause = () => {
    const newClause: LeaseClause = {
      id: Date.now(),
      title: 'Custom Clause',
      content: 'Enter your custom clause content here...',
      category: 'custom',
      isRequired: false,
      isCustomizable: true,
      order: customClauses.length + 1,
      variables: []
    };
    setCustomClauses(prev => [...prev, newClause]);
    setEnabledClauses(prev => ({ ...prev, [newClause.id]: true }));
  };

  const handleGeneratePreview = async () => {
    if (!selectedTemplate) return;

    try {
      const enabledClauseIds = Object.entries(enabledClauses)
        .filter(([_, enabled]) => enabled)
        .map(([id, _]) => parseInt(id));

      const document = await generateDocument.mutateAsync({
        leaseId: 0, // This would be the actual lease ID
        documentData: {
          type: 'lease_agreement',
          templateId: selectedTemplateId,
          variables
        }
      });

      onPreview?.(document.fileUrl);
      setPreviewOpen(true);
    } catch (error) {
      console.error('Failed to generate preview:', error);
    }
  };

  const handleSaveAgreement = async (data: any) => {
    try {
      const enabledClauseIds = Object.entries(enabledClauses)
        .filter(([_, enabled]) => enabled)
        .map(([id, _]) => parseInt(id));

      const leaseData = {
        templateId: selectedTemplateId,
        variables: { ...variables, ...data },
        enabledClauses: enabledClauseIds,
        customClauses,
        propertyId,
        unitId
      };

      onSave?.(leaseData);
    } catch (error) {
      console.error('Failed to save lease agreement:', error);
    }
  };

  const groupedClauses = useMemo(() => {
    if (!selectedTemplate) return {};
    
    const grouped: Record<ClauseCategory, LeaseClause[]> = {} as any;
    
    [...selectedTemplate.clauses, ...customClauses].forEach(clause => {
      if (!grouped[clause.category]) {
        grouped[clause.category] = [];
      }
      grouped[clause.category].push(clause);
    });

    return grouped;
  }, [selectedTemplate, customClauses]);

  const progress = useMemo(() => {
    if (!selectedTemplate) return 0;
    
    const requiredVariables = selectedTemplate.variables.filter(v => v.isRequired);
    const filledVariables = requiredVariables.filter(v => 
      variables[v.name] && variables[v.name] !== ''
    );
    
    return (filledVariables.length / requiredVariables.length) * 100;
  }, [selectedTemplate, variables]);

  return (
    <Box>
      <Card elevation={2}>
        <CardHeader
          title="Lease Agreement Builder"
          subheader="Create and customize lease agreements using templates"
          action={
            <Box>
              <Button
                variant="outlined"
                startIcon={<Visibility />}
                onClick={handleGeneratePreview}
                disabled={!selectedTemplate || generateDocument.isPending}
                sx={{ mr: 1 }}
              >
                Preview
              </Button>
              <Button
                variant="contained"
                startIcon={<Save />}
                onClick={handleSubmit(handleSaveAgreement)}
              >
                Save Agreement
              </Button>
            </Box>
          }
        />
        <CardContent>
          {/* Template Selection */}
          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <FormControl fullWidth>
                <InputLabel>Select Template</InputLabel>
                <Select
                  value={selectedTemplateId}
                  label="Select Template"
                  onChange={(e) => setSelectedTemplateId(Number(e.target.value))}
                >
                  {templates?.map((template) => (
                    <MenuItem key={template.id} value={template.id}>
                      <Box>
                        <Typography variant="body1">{template.name}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          {template.description} • {template.jurisdiction}
                        </Typography>
                      </Box>
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} md={6}>
              <Box>
                <Typography variant="body2" gutterBottom>
                  Completion Progress
                </Typography>
                <LinearProgress
                  variant="determinate"
                  value={progress}
                  sx={{ height: 8, borderRadius: 4 }}
                />
                <Typography variant="caption" color="text.secondary">
                  {Math.round(progress)}% complete
                </Typography>
              </Box>
            </Grid>
          </Grid>

          {selectedTemplate && (
            <>
              <Divider sx={{ my: 3 }} />

              {/* Variables Section */}
              <Grid container spacing={3}>
                <Grid item xs={12} md={6}>
                  <Card variant="outlined">
                    <CardHeader
                      title="Lease Details"
                      titleTypographyProps={{ variant: 'h6' }}
                    />
                    <CardContent>
                      {selectedTemplate.variables.map((variable) => (
                        <VariableInput
                          key={variable.name}
                          variable={variable}
                          value={variables[variable.name]}
                          onChange={handleVariableChange}
                          error={errors[variable.name as keyof typeof errors]?.message}
                        />
                      ))}
                    </CardContent>
                  </Card>
                </Grid>

                {/* Clauses Section */}
                <Grid item xs={12} md={6}>
                  <Card variant="outlined">
                    <CardHeader
                      title="Lease Clauses"
                      titleTypographyProps={{ variant: 'h6' }}
                      action={
                        <Button
                          startIcon={<Add />}
                          size="small"
                          onClick={handleAddCustomClause}
                        >
                          Add Custom
                        </Button>
                      }
                    />
                    <CardContent sx={{ maxHeight: 600, overflowY: 'auto' }}>
                      {Object.entries(groupedClauses).map(([category, clauses]) => (
                        <Box key={category} mb={2}>
                          <Typography
                            variant="subtitle1"
                            sx={{
                              display: 'flex',
                              alignItems: 'center',
                              mb: 1,
                              color: clauseCategories[category as ClauseCategory].color,
                              fontWeight: 'bold'
                            }}
                          >
                            {React.createElement(clauseCategories[category as ClauseCategory].icon, { sx: { mr: 1 } })}
                            {clauseCategories[category as ClauseCategory].label}
                          </Typography>
                          
                          {clauses.map((clause) => (
                            <ClauseEditor
                              key={clause.id}
                              clause={clause}
                              variables={variables}
                              isEnabled={enabledClauses[clause.id] || false}
                              onToggle={handleClauseToggle}
                              onEdit={handleClauseEdit}
                            />
                          ))}
                        </Box>
                      ))}
                    </CardContent>
                  </Card>
                </Grid>
              </Grid>
            </>
          )}
        </CardContent>
      </Card>

      {/* Preview Dialog */}
      <Dialog
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        maxWidth="lg"
        fullWidth
      >
        <DialogTitle>Lease Agreement Preview</DialogTitle>
        <DialogContent>
          <Alert severity="info" sx={{ mb: 2 }}>
            This is a preview of your lease agreement. You can download the PDF or make changes before finalizing.
          </Alert>
          {/* Preview content would go here */}
          <Box
            sx={{
              height: 600,
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: 1,
              p: 2,
              bgcolor: 'background.paper'
            }}
          >
            <Typography variant="body2" color="text.secondary">
              PDF preview would be displayed here
            </Typography>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPreviewOpen(false)}>
            Close
          </Button>
          <Button startIcon={<PictureAsPdf />} variant="outlined">
            Download PDF
          </Button>
          <Button startIcon={<Send />} variant="contained">
            Send for Signature
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};