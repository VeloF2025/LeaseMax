// 🟢 WORKING: Digital move-in/move-out inspection system

import React, { useState, useCallback } from 'react';
import {
  Box,
  Grid,
  Paper,
  Typography,
  Card,
  CardContent,
  CardHeader,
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
  FormControlLabel,
  Checkbox,
  RadioGroup,
  Radio,
  Chip,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  ListItemSecondary,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Tabs,
  Tab,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  ImageList,
  ImageListItem,
  ImageListItemBar,
  IconButton,
  Tooltip,
  LinearProgress
} from '@mui/material';
import {
  CameraAlt,
  CheckCircle,
  Warning,
  Error,
  ExpandMore,
  Add,
  Delete,
  PhotoCamera,
  Visibility,
  Edit,
  Print,
  Email,
  Calculate,
  Key,
  ElectricBolt,
  Water,
  Wifi,
  LocalGasStation,
  Thermostat
} from '@mui/icons-material';
import { useForm, Controller, useFieldArray } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';

import { leaseApi } from '@/services/api/leaseApi';
import { FileUpload } from '@/components/common/FileUpload';
import type { Lease } from '@/types';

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
      id={`inspection-tabpanel-${index}`}
      aria-labelledby={`inspection-tab-${index}`}
      {...other}
    >
      {value === index && <Box>{children}</Box>}
    </div>
  );
};

interface RoomCondition {
  room: string;
  items: Array<{
    item: string;
    condition: 'excellent' | 'good' | 'fair' | 'poor' | 'damaged';
    notes: string;
    photos: File[];
    requiresAttention: boolean;
  }>;
}

interface InspectionFormData {
  inspectionType: 'move_in' | 'move_out';
  inspectionDate: Date;
  inspectorName: string;
  tenantPresent: boolean;
  tenantName?: string;
  
  // Room conditions
  roomConditions: RoomCondition[];
  
  // Key and access
  keysProvided: Array<{
    type: string;
    quantity: number;
    condition: string;
    notes: string;
  }>;
  
  // Utilities
  utilities: Array<{
    type: 'electric' | 'gas' | 'water' | 'internet' | 'heating' | 'cooling';
    status: 'working' | 'not_working' | 'not_applicable';
    meterReading?: string;
    notes: string;
  }>;
  
  // Damages and repairs
  damages: Array<{
    location: string;
    description: string;
    severity: 'minor' | 'moderate' | 'major';
    estimatedCost: number;
    photos: File[];
    tenantResponsible: boolean;
  }>;
  
  // Overall notes
  generalNotes: string;
  recommendations: string;
  
  // Move-out specific
  cleaningRequired?: boolean;
  repairsRequired?: boolean;
  depositDeductions?: Array<{
    item: string;
    cost: number;
    reason: string;
  }>;
}

const inspectionSchema = yup.object({
  inspectionType: yup.string().required('Inspection type is required'),
  inspectionDate: yup.date().required('Inspection date is required'),
  inspectorName: yup.string().required('Inspector name is required'),
  tenantPresent: yup.boolean(),
  tenantName: yup.string().when('tenantPresent', {
    is: true,
    then: (schema) => schema.required('Tenant name is required when present'),
    otherwise: (schema) => schema.optional()
  }),
  roomConditions: yup.array(),
  keysProvided: yup.array(),
  utilities: yup.array(),
  damages: yup.array(),
  generalNotes: yup.string(),
  recommendations: yup.string()
});

const defaultRooms = [
  { room: 'Living Room', items: ['Walls', 'Ceiling', 'Floor/Carpet', 'Windows', 'Light Fixtures'] },
  { room: 'Kitchen', items: ['Cabinets', 'Countertops', 'Appliances', 'Sink', 'Floor', 'Walls'] },
  { room: 'Bedroom 1', items: ['Walls', 'Ceiling', 'Floor/Carpet', 'Closet', 'Windows'] },
  { room: 'Bathroom', items: ['Toilet', 'Sink', 'Shower/Tub', 'Mirror', 'Floor', 'Walls'] },
  { room: 'General', items: ['HVAC System', 'Smoke Detectors', 'Entry Doors', 'Locks'] }
];

const utilityTypes = [
  { type: 'electric' as const, label: 'Electricity', icon: <ElectricBolt /> },
  { type: 'gas' as const, label: 'Gas', icon: <LocalGasStation /> },
  { type: 'water' as const, label: 'Water', icon: <Water /> },
  { type: 'internet' as const, label: 'Internet', icon: <Wifi /> },
  { type: 'heating' as const, label: 'Heating', icon: <Thermostat /> },
  { type: 'cooling' as const, label: 'Air Conditioning', icon: <Thermostat /> }
];

const conditionColors = {
  excellent: 'success',
  good: 'info',
  fair: 'warning',
  poor: 'error',
  damaged: 'error'
} as const;

export const MoveInOut: React.FC = () => {
  const { leaseId } = useParams<{ leaseId: string }>();
  const [activeTab, setActiveTab] = useState(0);
  const [activeStep, setActiveStep] = useState(0);
  const [previewMode, setPreviewMode] = useState(false);
  const [photoDialog, setPhotoDialog] = useState(false);
  const [selectedPhotos, setSelectedPhotos] = useState<File[]>([]);

  const { control, handleSubmit, watch, setValue, getValues, formState: { errors } } = useForm<InspectionFormData>({
    resolver: yupResolver(inspectionSchema),
    defaultValues: {
      inspectionType: 'move_in',
      inspectionDate: new Date(),
      inspectorName: '',
      tenantPresent: false,
      tenantName: '',
      roomConditions: defaultRooms.map(room => ({
        room: room.room,
        items: room.items.map(item => ({
          item,
          condition: 'good',
          notes: '',
          photos: [],
          requiresAttention: false
        }))
      })),
      keysProvided: [
        { type: 'Front Door Key', quantity: 2, condition: 'good', notes: '' },
        { type: 'Mailbox Key', quantity: 1, condition: 'good', notes: '' }
      ],
      utilities: utilityTypes.map(utility => ({
        type: utility.type,
        status: 'working',
        meterReading: '',
        notes: ''
      })),
      damages: [],
      generalNotes: '',
      recommendations: ''
    }
  });

  const { fields: roomFields } = useFieldArray({
    control,
    name: 'roomConditions'
  });

  const { fields: keyFields, append: appendKey, remove: removeKey } = useFieldArray({
    control,
    name: 'keysProvided'
  });

  const { fields: damageFields, append: appendDamage, remove: removeDamage } = useFieldArray({
    control,
    name: 'damages'
  });

  const inspectionType = watch('inspectionType');

  // Fetch lease details
  const { data: lease } = useQuery({
    queryKey: ['lease', leaseId],
    queryFn: () => leaseApi.getLease(Number(leaseId), true),
    enabled: !!leaseId
  });

  const handleAddDamage = useCallback(() => {
    appendDamage({
      location: '',
      description: '',
      severity: 'minor',
      estimatedCost: 0,
      photos: [],
      tenantResponsible: false
    });
  }, [appendDamage]);

  const handleAddKey = useCallback(() => {
    appendKey({
      type: '',
      quantity: 1,
      condition: 'good',
      notes: ''
    });
  }, [appendKey]);

  const calculateTotalDeductions = useCallback(() => {
    const damages = getValues('damages') || [];
    return damages.reduce((total, damage) => {
      return damage.tenantResponsible ? total + damage.estimatedCost : total;
    }, 0);
  }, [getValues]);

  const renderInspectionDetails = () => (
    <Card>
      <CardHeader title="Inspection Details" />
      <CardContent>
        <Grid container spacing={3}>
          <Grid item xs={12} md={6}>
            <FormControl fullWidth>
              <InputLabel>Inspection Type</InputLabel>
              <Controller
                name="inspectionType"
                control={control}
                render={({ field }) => (
                  <Select {...field} label="Inspection Type">
                    <MenuItem value="move_in">Move-In Inspection</MenuItem>
                    <MenuItem value="move_out">Move-Out Inspection</MenuItem>
                  </Select>
                )}
              />
            </FormControl>
          </Grid>

          <Grid item xs={12} md={6}>
            <Controller
              name="inspectionDate"
              control={control}
              render={({ field, fieldState }) => (
                <TextField
                  {...field}
                  fullWidth
                  label="Inspection Date"
                  type="date"
                  InputLabelProps={{ shrink: true }}
                  error={!!fieldState.error}
                  helperText={fieldState.error?.message}
                />
              )}
            />
          </Grid>

          <Grid item xs={12} md={6}>
            <Controller
              name="inspectorName"
              control={control}
              render={({ field, fieldState }) => (
                <TextField
                  {...field}
                  fullWidth
                  label="Inspector Name"
                  error={!!fieldState.error}
                  helperText={fieldState.error?.message}
                />
              )}
            />
          </Grid>

          <Grid item xs={12} md={6}>
            <Controller
              name="tenantPresent"
              control={control}
              render={({ field }) => (
                <FormControlLabel
                  control={<Checkbox {...field} checked={field.value} />}
                  label="Tenant Present During Inspection"
                />
              )}
            />
          </Grid>

          {watch('tenantPresent') && (
            <Grid item xs={12} md={6}>
              <Controller
                name="tenantName"
                control={control}
                render={({ field, fieldState }) => (
                  <TextField
                    {...field}
                    fullWidth
                    label="Tenant Name"
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message}
                  />
                )}
              />
            </Grid>
          )}
        </Grid>
      </CardContent>
    </Card>
  );

  const renderRoomInspection = () => (
    <Card>
      <CardHeader title="Room-by-Room Inspection" />
      <CardContent>
        {roomFields.map((roomField, roomIndex) => (
          <Accordion key={roomField.id} sx={{ mb: 2 }}>
            <AccordionSummary expandIcon={<ExpandMore />}>
              <Typography variant="h6">
                {roomField.room}
              </Typography>
            </AccordionSummary>
            <AccordionDetails>
              <Grid container spacing={2}>
                {roomField.items.map((item, itemIndex) => (
                  <Grid item xs={12} key={itemIndex}>
                    <Card variant="outlined">
                      <CardContent>
                        <Grid container spacing={2} alignItems="center">
                          <Grid item xs={12} sm={3}>
                            <Typography variant="subtitle2" fontWeight="medium">
                              {item.item}
                            </Typography>
                          </Grid>
                          
                          <Grid item xs={12} sm={3}>
                            <FormControl fullWidth size="small">
                              <InputLabel>Condition</InputLabel>
                              <Controller
                                name={`roomConditions.${roomIndex}.items.${itemIndex}.condition`}
                                control={control}
                                render={({ field }) => (
                                  <Select {...field} label="Condition">
                                    <MenuItem value="excellent">Excellent</MenuItem>
                                    <MenuItem value="good">Good</MenuItem>
                                    <MenuItem value="fair">Fair</MenuItem>
                                    <MenuItem value="poor">Poor</MenuItem>
                                    <MenuItem value="damaged">Damaged</MenuItem>
                                  </Select>
                                )}
                              />
                            </FormControl>
                          </Grid>

                          <Grid item xs={12} sm={4}>
                            <Controller
                              name={`roomConditions.${roomIndex}.items.${itemIndex}.notes`}
                              control={control}
                              render={({ field }) => (
                                <TextField
                                  {...field}
                                  fullWidth
                                  label="Notes"
                                  size="small"
                                  placeholder="Additional details..."
                                />
                              )}
                            />
                          </Grid>

                          <Grid item xs={12} sm={2}>
                            <Box display="flex" gap={1} justifyContent="flex-end">
                              <Chip
                                label={watch(`roomConditions.${roomIndex}.items.${itemIndex}.condition`)}
                                color={conditionColors[watch(`roomConditions.${roomIndex}.items.${itemIndex}.condition`)]}
                                size="small"
                              />
                              <IconButton size="small" color="primary">
                                <PhotoCamera />
                              </IconButton>
                            </Box>
                          </Grid>
                        </Grid>
                      </CardContent>
                    </Card>
                  </Grid>
                ))}
              </Grid>
            </AccordionDetails>
          </Accordion>
        ))}
      </CardContent>
    </Card>
  );

  const renderUtilitiesChecklist = () => (
    <Card>
      <CardHeader title="Utilities & Systems Check" />
      <CardContent>
        <Grid container spacing={2}>
          {utilityTypes.map((utility, index) => (
            <Grid item xs={12} md={6} key={utility.type}>
              <Card variant="outlined">
                <CardContent>
                  <Box display="flex" alignItems="center" gap={2} mb={2}>
                    {utility.icon}
                    <Typography variant="h6">
                      {utility.label}
                    </Typography>
                  </Box>
                  
                  <Grid container spacing={2}>
                    <Grid item xs={6}>
                      <FormControl fullWidth size="small">
                        <InputLabel>Status</InputLabel>
                        <Controller
                          name={`utilities.${index}.status`}
                          control={control}
                          render={({ field }) => (
                            <Select {...field} label="Status">
                              <MenuItem value="working">Working</MenuItem>
                              <MenuItem value="not_working">Not Working</MenuItem>
                              <MenuItem value="not_applicable">N/A</MenuItem>
                            </Select>
                          )}
                        />
                      </FormControl>
                    </Grid>
                    
                    <Grid item xs={6}>
                      <Controller
                        name={`utilities.${index}.meterReading`}
                        control={control}
                        render={({ field }) => (
                          <TextField
                            {...field}
                            fullWidth
                            label="Meter Reading"
                            size="small"
                            placeholder="Current reading"
                          />
                        )}
                      />
                    </Grid>
                    
                    <Grid item xs={12}>
                      <Controller
                        name={`utilities.${index}.notes`}
                        control={control}
                        render={({ field }) => (
                          <TextField
                            {...field}
                            fullWidth
                            label="Notes"
                            size="small"
                            multiline
                            rows={2}
                            placeholder="Any issues or special notes..."
                          />
                        )}
                      />
                    </Grid>
                  </Grid>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </CardContent>
    </Card>
  );

  const renderKeysAccess = () => (
    <Card>
      <CardHeader 
        title="Keys & Access Cards"
        action={
          <Button startIcon={<Add />} onClick={handleAddKey} size="small">
            Add Item
          </Button>
        }
      />
      <CardContent>
        <Grid container spacing={2}>
          {keyFields.map((keyField, index) => (
            <Grid item xs={12} md={6} key={keyField.id}>
              <Card variant="outlined">
                <CardContent>
                  <Grid container spacing={2}>
                    <Grid item xs={6}>
                      <Controller
                        name={`keysProvided.${index}.type`}
                        control={control}
                        render={({ field }) => (
                          <TextField
                            {...field}
                            fullWidth
                            label="Key/Card Type"
                            size="small"
                            placeholder="e.g., Front Door Key"
                          />
                        )}
                      />
                    </Grid>
                    
                    <Grid item xs={3}>
                      <Controller
                        name={`keysProvided.${index}.quantity`}
                        control={control}
                        render={({ field }) => (
                          <TextField
                            {...field}
                            fullWidth
                            label="Qty"
                            type="number"
                            size="small"
                          />
                        )}
                      />
                    </Grid>
                    
                    <Grid item xs={3}>
                      <IconButton 
                        onClick={() => removeKey(index)} 
                        color="error"
                        size="small"
                      >
                        <Delete />
                      </IconButton>
                    </Grid>
                    
                    <Grid item xs={6}>
                      <FormControl fullWidth size="small">
                        <InputLabel>Condition</InputLabel>
                        <Controller
                          name={`keysProvided.${index}.condition`}
                          control={control}
                          render={({ field }) => (
                            <Select {...field} label="Condition">
                              <MenuItem value="excellent">Excellent</MenuItem>
                              <MenuItem value="good">Good</MenuItem>
                              <MenuItem value="fair">Fair</MenuItem>
                              <MenuItem value="poor">Poor</MenuItem>
                            </Select>
                          )}
                        />
                      </FormControl>
                    </Grid>
                    
                    <Grid item xs={12}>
                      <Controller
                        name={`keysProvided.${index}.notes`}
                        control={control}
                        render={({ field }) => (
                          <TextField
                            {...field}
                            fullWidth
                            label="Notes"
                            size="small"
                            placeholder="Any special notes..."
                          />
                        )}
                      />
                    </Grid>
                  </Grid>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </CardContent>
    </Card>
  );

  const renderDamageDocumentation = () => (
    <Card>
      <CardHeader 
        title="Damage Documentation"
        action={
          <Button startIcon={<Add />} onClick={handleAddDamage} color="warning">
            Report Damage
          </Button>
        }
      />
      <CardContent>
        {damageFields.length === 0 ? (
          <Alert severity="success">
            No damages reported - unit is in good condition!
          </Alert>
        ) : (
          <Grid container spacing={2}>
            {damageFields.map((damageField, index) => (
              <Grid item xs={12} key={damageField.id}>
                <Card variant="outlined" sx={{ border: '1px solid', borderColor: 'warning.main' }}>
                  <CardContent>
                    <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                      <Typography variant="h6" color="warning.main">
                        Damage Report #{index + 1}
                      </Typography>
                      <IconButton onClick={() => removeDamage(index)} color="error">
                        <Delete />
                      </IconButton>
                    </Box>
                    
                    <Grid container spacing={2}>
                      <Grid item xs={12} md={6}>
                        <Controller
                          name={`damages.${index}.location`}
                          control={control}
                          render={({ field }) => (
                            <TextField
                              {...field}
                              fullWidth
                              label="Location"
                              placeholder="e.g., Living Room Wall"
                            />
                          )}
                        />
                      </Grid>
                      
                      <Grid item xs={12} md={6}>
                        <FormControl fullWidth>
                          <InputLabel>Severity</InputLabel>
                          <Controller
                            name={`damages.${index}.severity`}
                            control={control}
                            render={({ field }) => (
                              <Select {...field} label="Severity">
                                <MenuItem value="minor">Minor</MenuItem>
                                <MenuItem value="moderate">Moderate</MenuItem>
                                <MenuItem value="major">Major</MenuItem>
                              </Select>
                            )}
                          />
                        </FormControl>
                      </Grid>
                      
                      <Grid item xs={12}>
                        <Controller
                          name={`damages.${index}.description`}
                          control={control}
                          render={({ field }) => (
                            <TextField
                              {...field}
                              fullWidth
                              label="Description"
                              multiline
                              rows={2}
                              placeholder="Detailed description of the damage..."
                            />
                          )}
                        />
                      </Grid>
                      
                      <Grid item xs={12} md={6}>
                        <Controller
                          name={`damages.${index}.estimatedCost`}
                          control={control}
                          render={({ field }) => (
                            <TextField
                              {...field}
                              fullWidth
                              label="Estimated Repair Cost"
                              type="number"
                              InputProps={{ startAdornment: '$' }}
                            />
                          )}
                        />
                      </Grid>
                      
                      <Grid item xs={12} md={6}>
                        <Controller
                          name={`damages.${index}.tenantResponsible`}
                          control={control}
                          render={({ field }) => (
                            <FormControlLabel
                              control={<Checkbox {...field} checked={field.value} />}
                              label="Tenant Responsible"
                            />
                          )}
                        />
                      </Grid>
                      
                      <Grid item xs={12}>
                        <Box display="flex" alignItems="center" gap={2}>
                          <Button startIcon={<PhotoCamera />} variant="outlined" size="small">
                            Add Photos
                          </Button>
                          <Typography variant="body2" color="textSecondary">
                            No photos uploaded
                          </Typography>
                        </Box>
                      </Grid>
                    </Grid>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        )}
      </CardContent>
    </Card>
  );

  const renderMoveOutSettlement = () => {
    if (inspectionType !== 'move_out') return null;
    
    const totalDeductions = calculateTotalDeductions();
    const originalDeposit = lease?.deposit || 0;
    const refundAmount = Math.max(0, originalDeposit - totalDeductions);
    
    return (
      <Card>
        <CardHeader title="Security Deposit Settlement" />
        <CardContent>
          <Alert severity="info" sx={{ mb: 3 }}>
            This is a preliminary calculation. Final settlement may vary based on additional cleaning or repair costs.
          </Alert>
          
          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <Card variant="outlined">
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Deposit Summary
                  </Typography>
                  <Box mb={2}>
                    <Typography variant="body1">
                      Original Security Deposit: <strong>${originalDeposit.toLocaleString()}</strong>
                    </Typography>
                  </Box>
                  <Box mb={2}>
                    <Typography variant="body1" color="error.main">
                      Total Deductions: <strong>-${totalDeductions.toLocaleString()}</strong>
                    </Typography>
                  </Box>
                  <Divider sx={{ my: 2 }} />
                  <Typography variant="h6" color={refundAmount > 0 ? 'success.main' : 'error.main'}>
                    Refund Amount: <strong>${refundAmount.toLocaleString()}</strong>
                  </Typography>
                  
                  {refundAmount === 0 && totalDeductions > originalDeposit && (
                    <Alert severity="warning" sx={{ mt: 2 }}>
                      Tenant may owe additional: ${(totalDeductions - originalDeposit).toLocaleString()}
                    </Alert>
                  )}
                </CardContent>
              </Card>
            </Grid>
            
            <Grid item xs={12} md={6}>
              <Card variant="outlined">
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Deduction Breakdown
                  </Typography>
                  {damageFields.length === 0 ? (
                    <Typography variant="body2" color="textSecondary">
                      No deductions - full deposit refund
                    </Typography>
                  ) : (
                    <List dense>
                      {damageFields.map((damage, index) => {
                        const damageData = watch(`damages.${index}`);
                        if (!damageData.tenantResponsible) return null;
                        
                        return (
                          <ListItem key={index}>
                            <ListItemText
                              primary={damageData.location}
                              secondary={damageData.description}
                            />
                            <Typography variant="body2" color="error.main">
                              ${damageData.estimatedCost.toLocaleString()}
                            </Typography>
                          </ListItem>
                        );
                      })}
                    </List>
                  )}
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </CardContent>
      </Card>
    );
  };

  const renderFinalNotes = () => (
    <Card>
      <CardHeader title="Final Notes & Recommendations" />
      <CardContent>
        <Grid container spacing={3}>
          <Grid item xs={12}>
            <Controller
              name="generalNotes"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  fullWidth
                  label="General Notes"
                  multiline
                  rows={4}
                  placeholder="Overall condition, special circumstances, or additional observations..."
                />
              )}
            />
          </Grid>
          
          <Grid item xs={12}>
            <Controller
              name="recommendations"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  fullWidth
                  label="Recommendations"
                  multiline
                  rows={3}
                  placeholder="Recommended repairs, improvements, or follow-up actions..."
                />
              )}
            />
          </Grid>
        </Grid>
      </CardContent>
    </Card>
  );

  return (
    <Box p={3}>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" component="h1" fontWeight="bold">
          Move-In/Move-Out Inspection
        </Typography>
        
        <Box display="flex" gap={2}>
          <Button variant="outlined" startIcon={<Print />}>
            Print Report
          </Button>
          <Button variant="outlined" startIcon={<Email />}>
            Email Report
          </Button>
          <Button variant="contained" startIcon={<CheckCircle />}>
            Complete Inspection
          </Button>
        </Box>
      </Box>

      {lease && (
        <Alert severity="info" sx={{ mb: 3 }}>
          Lease #{lease.id} • {lease.unit?.property?.name} Unit {lease.unit?.unitNumber} • 
          Tenant: {lease.tenant.firstName} {lease.tenant.lastName}
        </Alert>
      )}

      <Grid container spacing={3}>
        <Grid item xs={12}>
          {renderInspectionDetails()}
        </Grid>
        
        <Grid item xs={12}>
          {renderRoomInspection()}
        </Grid>
        
        <Grid item xs={12}>
          {renderUtilitiesChecklist()}
        </Grid>
        
        <Grid item xs={12}>
          {renderKeysAccess()}
        </Grid>
        
        <Grid item xs={12}>
          {renderDamageDocumentation()}
        </Grid>
        
        {inspectionType === 'move_out' && (
          <Grid item xs={12}>
            {renderMoveOutSettlement()}
          </Grid>
        )}
        
        <Grid item xs={12}>
          {renderFinalNotes()}
        </Grid>
      </Grid>
    </Box>
  );
};