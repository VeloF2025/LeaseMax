// 🟢 WORKING: Custom Report Generator with visual query interface

import React, { useState, useCallback, useMemo } from 'react';
import {
  Box,
  Container,
  Grid,
  Paper,
  Typography,
  Button,
  Stepper,
  Step,
  StepLabel,
  StepContent,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  IconButton,
  Card,
  CardContent,
  CardActions,
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
  Checkbox,
  Switch,
  FormControlLabel,
  Alert,
  Divider,
  Tooltip,
  Menu,
} from '@mui/material';
import {
  Add as AddIcon,
  Remove as RemoveIcon,
  Save as SaveIcon,
  PlayArrow as RunIcon,
  Download as DownloadIcon,
  Schedule as ScheduleIcon,
  Share as ShareIcon,
  Visibility as PreviewIcon,
  FilterList as FilterIcon,
  TableChart as TableIcon,
  Assessment as ChartIcon,
  Settings as SettingsIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSnackbar } from 'notistack';

import { QueryBuilder } from './QueryBuilder';
import { ColumnSelector } from './ColumnSelector';
import { FilterBuilder } from './FilterBuilder';
import { ReportPreview } from './ReportPreview';
import { ScheduleModal } from './ScheduleModal';
import { reportApi } from '@/services/api/analyticsApi';
import type { Report, ReportColumn, ReportFilter } from '@/types/analytics';

interface ReportGeneratorProps {
  reportId?: string;
  onSave?: (report: Report) => void;
  onCancel?: () => void;
}

const steps = [
  {
    label: 'Data Source',
    description: 'Select your data source and configure the query',
  },
  {
    label: 'Columns',
    description: 'Choose which columns to include in your report',
  },
  {
    label: 'Filters',
    description: 'Add filters to refine your data',
  },
  {
    label: 'Format',
    description: 'Configure report formatting and layout',
  },
  {
    label: 'Schedule',
    description: 'Set up automated report generation',
  },
];

const dataSources = [
  { id: 'properties', label: 'Properties', description: 'Property details and status' },
  { id: 'leases', label: 'Leases', description: 'Lease agreements and terms' },
  { id: 'tenants', label: 'Tenants', description: 'Tenant information and contacts' },
  { id: 'payments', label: 'Payments', description: 'Payment history and status' },
  { id: 'maintenance', label: 'Maintenance', description: 'Maintenance requests and work orders' },
  { id: 'financial', label: 'Financial', description: 'Income, expenses, and financial metrics' },
  { id: 'occupancy', label: 'Occupancy', description: 'Occupancy rates and statistics' },
];

export const ReportGenerator: React.FC<ReportGeneratorProps> = ({
  reportId,
  onSave,
  onCancel,
}) => {
  const { enqueueSnackbar } = useSnackbar();
  const queryClient = useQueryClient();

  // State
  const [activeStep, setActiveStep] = useState(0);
  const [report, setReport] = useState<Partial<Report>>({
    name: '',
    description: '',
    type: 'tabular',
    category: 'property',
    query: {
      dataSource: '',
      filters: [],
      groupBy: [],
      orderBy: [],
    },
    columns: [],
    parameters: [],
    format: {
      type: 'pdf',
    },
    status: 'draft',
    isTemplate: false,
  });
  
  const [previewData, setPreviewData] = useState<any>(null);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  // Fetch existing report
  const { data: existingReport, isLoading: reportLoading } = useQuery({
    queryKey: ['report', reportId],
    queryFn: () => reportApi.getReport(reportId!),
    enabled: !!reportId,
    onSuccess: (response) => {
      setReport(response.data);
    },
  });

  // Save report mutation
  const saveReportMutation = useMutation({
    mutationFn: (data: Partial<Report>) => {
      if (reportId) {
        return reportApi.updateReport(reportId, data);
      } else {
        return reportApi.createReport(data);
      }
    },
    onSuccess: (response) => {
      setReport(response.data);
      queryClient.invalidateQueries({ queryKey: ['reports'] });
      enqueueSnackbar('Report saved successfully', { variant: 'success' });
      
      if (onSave) {
        onSave(response.data);
      }
    },
    onError: () => {
      enqueueSnackbar('Failed to save report', { variant: 'error' });
    },
  });

  // Preview report mutation
  const previewReportMutation = useMutation({
    mutationFn: (data: Partial<Report>) =>
      reportApi.previewReport(data.id!, data.parameters),
    onSuccess: (response) => {
      setPreviewData(response.data);
      setShowPreview(true);
    },
    onError: () => {
      enqueueSnackbar('Failed to generate preview', { variant: 'error' });
    },
  });

  // Generate report mutation
  const generateReportMutation = useMutation({
    mutationFn: (reportId: string) =>
      reportApi.generateReport(reportId),
    onSuccess: () => {
      enqueueSnackbar('Report generation started', { variant: 'info' });
    },
    onError: () => {
      enqueueSnackbar('Failed to generate report', { variant: 'error' });
    },
  });

  // Handle step navigation
  const handleNext = () => {
    setActiveStep((prevStep) => prevStep + 1);
  };

  const handleBack = () => {
    setActiveStep((prevStep) => prevStep - 1);
  };

  const handleStepClick = (step: number) => {
    setActiveStep(step);
  };

  // Handle report updates
  const updateReport = useCallback((updates: Partial<Report>) => {
    setReport(prev => ({ ...prev, ...updates }));
  }, []);

  // Handle data source change
  const handleDataSourceChange = (dataSource: string) => {
    updateReport({
      query: {
        ...report.query!,
        dataSource,
      },
    });
  };

  // Handle column updates
  const handleColumnsChange = (columns: ReportColumn[]) => {
    updateReport({ columns });
  };

  // Handle filter updates
  const handleFiltersChange = (filters: ReportFilter[]) => {
    updateReport({
      query: {
        ...report.query!,
        filters,
      },
    });
  };

  // Handle save
  const handleSave = () => {
    if (!report.name?.trim()) {
      enqueueSnackbar('Please enter a report name', { variant: 'warning' });
      return;
    }

    if (!report.query?.dataSource) {
      enqueueSnackbar('Please select a data source', { variant: 'warning' });
      return;
    }

    saveReportMutation.mutate(report);
  };

  // Handle preview
  const handlePreview = () => {
    if (!report.id) {
      enqueueSnackbar('Please save the report first', { variant: 'warning' });
      return;
    }

    previewReportMutation.mutate(report);
  };

  // Handle generate
  const handleGenerate = () => {
    if (!report.id) {
      enqueueSnackbar('Please save the report first', { variant: 'warning' });
      return;
    }

    generateReportMutation.mutate(report.id);
  };

  // Validation
  const isStepComplete = (step: number): boolean => {
    switch (step) {
      case 0: // Data Source
        return !!report.query?.dataSource;
      case 1: // Columns
        return report.columns && report.columns.length > 0;
      case 2: // Filters
        return true; // Optional
      case 3: // Format
        return !!report.format?.type;
      case 4: // Schedule
        return true; // Optional
      default:
        return false;
    }
  };

  const canGenerate = report.name && report.query?.dataSource && report.columns && report.columns.length > 0;

  if (reportLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '50vh' }}>
        <Typography>Loading report...</Typography>
      </Box>
    );
  }

  return (
    <Container maxWidth="xl" sx={{ py: 2 }}>
      {/* Header */}
      <Paper sx={{ p: 2, mb: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box>
            <Typography variant="h5" gutterBottom>
              {reportId ? 'Edit Report' : 'Create New Report'}
            </Typography>
            
            <Box sx={{ display: 'flex', gap: 2, mt: 2 }}>
              <TextField
                label="Report Name"
                value={report.name || ''}
                onChange={(e) => updateReport({ name: e.target.value })}
                size="small"
                sx={{ minWidth: 300 }}
              />
              
              <FormControl size="small" sx={{ minWidth: 150 }}>
                <InputLabel>Category</InputLabel>
                <Select
                  value={report.category || ''}
                  onChange={(e) => updateReport({ category: e.target.value as any })}
                  label="Category"
                >
                  <MenuItem value="property">Property</MenuItem>
                  <MenuItem value="financial">Financial</MenuItem>
                  <MenuItem value="maintenance">Maintenance</MenuItem>
                  <MenuItem value="tenant">Tenant</MenuItem>
                  <MenuItem value="occupancy">Occupancy</MenuItem>
                  <MenuItem value="compliance">Compliance</MenuItem>
                </Select>
              </FormControl>
              
              <FormControl size="small" sx={{ minWidth: 120 }}>
                <InputLabel>Type</InputLabel>
                <Select
                  value={report.type || 'tabular'}
                  onChange={(e) => updateReport({ type: e.target.value as any })}
                  label="Type"
                >
                  <MenuItem value="tabular">Table</MenuItem>
                  <MenuItem value="chart">Chart</MenuItem>
                  <MenuItem value="summary">Summary</MenuItem>
                  <MenuItem value="detailed">Detailed</MenuItem>
                </Select>
              </FormControl>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button
              startIcon={<PreviewIcon />}
              onClick={handlePreview}
              disabled={!canGenerate || previewReportMutation.isPending}
            >
              Preview
            </Button>
            
            <Button
              variant="contained"
              startIcon={<SaveIcon />}
              onClick={handleSave}
              disabled={saveReportMutation.isPending}
            >
              Save
            </Button>
            
            <Button
              variant="contained"
              color="success"
              startIcon={<RunIcon />}
              onClick={handleGenerate}
              disabled={!canGenerate || generateReportMutation.isPending}
            >
              Generate
            </Button>

            {onCancel && (
              <Button onClick={onCancel}>
                Cancel
              </Button>
            )}
          </Box>
        </Box>
      </Paper>

      {/* Main Content */}
      <Grid container spacing={2}>
        {/* Steps Sidebar */}
        <Grid item xs={12} md={3}>
          <Paper sx={{ p: 2 }}>
            <Stepper activeStep={activeStep} orientation="vertical">
              {steps.map((step, index) => (
                <Step key={step.label} completed={isStepComplete(index)}>
                  <StepLabel
                    onClick={() => handleStepClick(index)}
                    sx={{ cursor: 'pointer' }}
                  >
                    {step.label}
                  </StepLabel>
                  <StepContent>
                    <Typography variant="body2" color="text.secondary">
                      {step.description}
                    </Typography>
                  </StepContent>
                </Step>
              ))}
            </Stepper>
          </Paper>
        </Grid>

        {/* Step Content */}
        <Grid item xs={12} md={9}>
          <Paper sx={{ p: 3, minHeight: '60vh' }}>
            {activeStep === 0 && (
              <Box>
                <Typography variant="h6" gutterBottom>
                  Select Data Source
                </Typography>
                
                <Grid container spacing={2}>
                  {dataSources.map((source) => (
                    <Grid item xs={12} sm={6} md={4} key={source.id}>
                      <Card
                        sx={{
                          cursor: 'pointer',
                          border: report.query?.dataSource === source.id ? 2 : 1,
                          borderColor: report.query?.dataSource === source.id ? 'primary.main' : 'grey.300',
                          '&:hover': {
                            boxShadow: 2,
                          },
                        }}
                        onClick={() => handleDataSourceChange(source.id)}
                      >
                        <CardContent>
                          <Typography variant="h6" gutterBottom>
                            {source.label}
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            {source.description}
                          </Typography>
                        </CardContent>
                      </Card>
                    </Grid>
                  ))}
                </Grid>

                {report.query?.dataSource && (
                  <Box sx={{ mt: 3 }}>
                    <QueryBuilder
                      dataSource={report.query.dataSource}
                      query={report.query}
                      onChange={(query) => updateReport({ query })}
                    />
                  </Box>
                )}
              </Box>
            )}

            {activeStep === 1 && (
              <ColumnSelector
                dataSource={report.query?.dataSource || ''}
                columns={report.columns || []}
                onChange={handleColumnsChange}
              />
            )}

            {activeStep === 2 && (
              <FilterBuilder
                dataSource={report.query?.dataSource || ''}
                filters={report.query?.filters || []}
                onChange={handleFiltersChange}
              />
            )}

            {activeStep === 3 && (
              <Box>
                <Typography variant="h6" gutterBottom>
                  Report Format & Layout
                </Typography>
                
                <Grid container spacing={3}>
                  <Grid item xs={12} md={6}>
                    <FormControl fullWidth>
                      <InputLabel>Export Format</InputLabel>
                      <Select
                        value={report.format?.type || 'pdf'}
                        onChange={(e) => updateReport({
                          format: { ...report.format, type: e.target.value as any }
                        })}
                        label="Export Format"
                      >
                        <MenuItem value="pdf">PDF</MenuItem>
                        <MenuItem value="excel">Excel</MenuItem>
                        <MenuItem value="csv">CSV</MenuItem>
                        <MenuItem value="json">JSON</MenuItem>
                      </Select>
                    </FormControl>
                  </Grid>

                  <Grid item xs={12} md={6}>
                    <FormControl fullWidth>
                      <InputLabel>Page Orientation</InputLabel>
                      <Select
                        value={report.format?.options?.orientation || 'portrait'}
                        onChange={(e) => updateReport({
                          format: {
                            ...report.format,
                            options: {
                              ...report.format?.options,
                              orientation: e.target.value as any
                            }
                          }
                        })}
                        label="Page Orientation"
                      >
                        <MenuItem value="portrait">Portrait</MenuItem>
                        <MenuItem value="landscape">Landscape</MenuItem>
                      </Select>
                    </FormControl>
                  </Grid>

                  <Grid item xs={12}>
                    <FormControlLabel
                      control={
                        <Switch
                          checked={report.format?.options?.includeCharts || false}
                          onChange={(e) => updateReport({
                            format: {
                              ...report.format,
                              options: {
                                ...report.format?.options,
                                includeCharts: e.target.checked
                              }
                            }
                          })}
                        />
                      }
                      label="Include Charts"
                    />
                  </Grid>
                </Grid>
              </Box>
            )}

            {activeStep === 4 && (
              <Box>
                <Typography variant="h6" gutterBottom>
                  Schedule & Distribution
                </Typography>
                
                <Button
                  variant="outlined"
                  startIcon={<ScheduleIcon />}
                  onClick={() => setShowScheduleModal(true)}
                  sx={{ mb: 2 }}
                >
                  Configure Schedule
                </Button>

                {report.schedule?.enabled && (
                  <Alert severity="info" sx={{ mt: 2 }}>
                    Report scheduled to run {report.schedule.frequency} at {report.schedule.time}
                  </Alert>
                )}
              </Box>
            )}

            {/* Navigation */}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 4, pt: 2, borderTop: 1, borderColor: 'divider' }}>
              <Button
                disabled={activeStep === 0}
                onClick={handleBack}
              >
                Back
              </Button>
              
              <Button
                variant="contained"
                onClick={handleNext}
                disabled={activeStep === steps.length - 1}
              >
                Next
              </Button>
            </Box>
          </Paper>
        </Grid>
      </Grid>

      {/* Schedule Modal */}
      <ScheduleModal
        open={showScheduleModal}
        onClose={() => setShowScheduleModal(false)}
        schedule={report.schedule}
        onSave={(schedule) => {
          updateReport({ schedule });
          setShowScheduleModal(false);
        }}
      />

      {/* Preview Modal */}
      <ReportPreview
        open={showPreview}
        onClose={() => setShowPreview(false)}
        data={previewData}
        report={report}
      />
    </Container>
  );
};

export default ReportGenerator;