/**
 * LeaseMax Design System Style Guide
 * Interactive documentation of design tokens, components, and patterns
 */

import React, { useState } from 'react';
import {
  Box,
  Container,
  Typography,
  Paper,
  Grid,
  Card,
  CardContent,
  Button,
  Chip,
  Avatar,
  LinearProgress,
  Alert,
  Tabs,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Stack,
  Divider,
  IconButton,
  useTheme,
} from '@mui/material';
import {
  Palette as PaletteIcon,
  TextFormat as TypographyIcon,
  ViewModule as ComponentsIcon,
  Accessibility as AccessibilityIcon,
  Widgets as WidgetsIcon,
  ContentCopy as CopyIcon,
} from '@mui/icons-material';
import { LoadingSpinner } from '../common/LoadingSpinner';
import { customColors } from '../../theme/palette';

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

const TabPanel: React.FC<TabPanelProps> = ({ children, value, index }) => (
  <div
    role="tabpanel"
    hidden={value !== index}
    id={`style-guide-tabpanel-${index}`}
    aria-labelledby={`style-guide-tab-${index}`}
  >
    {value === index && <Box sx={{ pt: 3 }}>{children}</Box>}
  </div>
);

const ColorSwatch: React.FC<{
  color: string;
  name: string;
  description?: string;
  textColor?: string;
}> = ({ color, name, description, textColor = 'white' }) => {
  const copyToClipboard = () => {
    navigator.clipboard.writeText(color);
  };

  return (
    <Card sx={{ height: '100%' }}>
      <Box
        sx={{
          height: 120,
          bgcolor: color,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
        }}
      >
        <IconButton
          onClick={copyToClipboard}
          sx={{
            position: 'absolute',
            top: 8,
            right: 8,
            color: textColor,
            bgcolor: 'rgba(0,0,0,0.2)',
            '&:hover': { bgcolor: 'rgba(0,0,0,0.3)' },
          }}
          size="small"
        >
          <CopyIcon fontSize="small" />
        </IconButton>
        <Typography
          variant="body2"
          sx={{
            color: textColor,
            fontWeight: 600,
            textShadow: '0 1px 2px rgba(0,0,0,0.3)',
          }}
        >
          {color}
        </Typography>
      </Box>
      <CardContent>
        <Typography variant="subtitle2" fontWeight={600}>
          {name}
        </Typography>
        {description && (
          <Typography variant="caption" color="text.secondary">
            {description}
          </Typography>
        )}
      </CardContent>
    </Card>
  );
};

const TypographyScale: React.FC = () => {
  const theme = useTheme();
  
  const typographyVariants = [
    { variant: 'h1', label: 'Heading 1', description: 'Page titles, main headers' },
    { variant: 'h2', label: 'Heading 2', description: 'Section headers' },
    { variant: 'h3', label: 'Heading 3', description: 'Subsection headers' },
    { variant: 'h4', label: 'Heading 4', description: 'Component headers' },
    { variant: 'h5', label: 'Heading 5', description: 'Small headers' },
    { variant: 'h6', label: 'Heading 6', description: 'Micro headers' },
    { variant: 'subtitle1', label: 'Subtitle 1', description: 'Large subtitles' },
    { variant: 'subtitle2', label: 'Subtitle 2', description: 'Small subtitles' },
    { variant: 'body1', label: 'Body 1', description: 'Default body text' },
    { variant: 'body2', label: 'Body 2', description: 'Secondary body text' },
    { variant: 'button', label: 'Button', description: 'Button labels' },
    { variant: 'caption', label: 'Caption', description: 'Small text, captions' },
    { variant: 'overline', label: 'Overline', description: 'Labels, categories' },
  ];

  return (
    <TableContainer component={Paper}>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>Variant</TableCell>
            <TableCell>Example</TableCell>
            <TableCell>Font Size</TableCell>
            <TableCell>Line Height</TableCell>
            <TableCell>Use Case</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {typographyVariants.map(({ variant, label, description }) => {
            const styles = theme.typography[variant as keyof typeof theme.typography];
            return (
              <TableRow key={variant}>
                <TableCell>
                  <Typography variant="body2" fontFamily="monospace">
                    {variant}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography variant={variant as any}>
                    {label}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="body2">
                    {typeof styles === 'object' ? styles.fontSize : 'N/A'}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="body2">
                    {typeof styles === 'object' ? styles.lineHeight : 'N/A'}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="body2" color="text.secondary">
                    {description}
                  </Typography>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
};

const ComponentShowcase: React.FC = () => {
  return (
    <Grid container spacing={3}>
      {/* Buttons */}
      <Grid item xs={12} md={6}>
        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" gutterBottom>
            Buttons
          </Typography>
          <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
            <Button variant="contained">Primary</Button>
            <Button variant="outlined">Secondary</Button>
            <Button variant="text">Text</Button>
            <Button variant="contained" disabled>
              Disabled
            </Button>
          </Stack>
        </Paper>
      </Grid>

      {/* Status Indicators */}
      <Grid item xs={12} md={6}>
        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" gutterBottom>
            Status Chips
          </Typography>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <Chip label="Active" color="success" />
            <Chip label="Pending" color="warning" />
            <Chip label="Error" color="error" />
            <Chip label="Info" color="info" />
            <Chip label="Default" />
          </Stack>
        </Paper>
      </Grid>

      {/* Loading States */}
      <Grid item xs={12} md={6}>
        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" gutterBottom>
            Loading States
          </Typography>
          <Stack spacing={2}>
            <LoadingSpinner variant="circular" size="small" />
            <LoadingSpinner variant="linear" />
            <LinearProgress variant="determinate" value={65} />
          </Stack>
        </Paper>
      </Grid>

      {/* Alerts */}
      <Grid item xs={12} md={6}>
        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" gutterBottom>
            Alerts
          </Typography>
          <Stack spacing={2}>
            <Alert severity="success">Success message</Alert>
            <Alert severity="warning">Warning message</Alert>
            <Alert severity="error">Error message</Alert>
            <Alert severity="info">Info message</Alert>
          </Stack>
        </Paper>
      </Grid>
    </Grid>
  );
};

const AccessibilityGuide: React.FC = () => {
  return (
    <Stack spacing={3}>
      <Paper sx={{ p: 3 }}>
        <Typography variant="h6" gutterBottom>
          WCAG 2.1 AA Compliance
        </Typography>
        <Grid container spacing={2}>
          <Grid item xs={12} sm={6}>
            <Typography variant="subtitle2" gutterBottom>
              Color Contrast Ratios
            </Typography>
            <Stack spacing={1}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="body2">Normal text:</Typography>
                <Typography variant="body2" fontWeight={600}>
                  4.5:1 minimum
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="body2">Large text:</Typography>
                <Typography variant="body2" fontWeight={600}>
                  3:1 minimum
                </Typography>
              </Box>
            </Stack>
          </Grid>
          <Grid item xs={12} sm={6}>
            <Typography variant="subtitle2" gutterBottom>
              Focus Management
            </Typography>
            <Stack spacing={1}>
              <Typography variant="body2">• Visible focus indicators</Typography>
              <Typography variant="body2">• Logical tab order</Typography>
              <Typography variant="body2">• Keyboard navigation</Typography>
              <Typography variant="body2">• Focus trapping in modals</Typography>
            </Stack>
          </Grid>
        </Grid>
      </Paper>

      <Paper sx={{ p: 3 }}>
        <Typography variant="h6" gutterBottom>
          Screen Reader Support
        </Typography>
        <Grid container spacing={2}>
          <Grid item xs={12} sm={6}>
            <Typography variant="subtitle2" gutterBottom>
              ARIA Labels
            </Typography>
            <Stack spacing={1}>
              <Typography variant="body2">• aria-label for elements</Typography>
              <Typography variant="body2">• aria-describedby for help text</Typography>
              <Typography variant="body2">• role attributes</Typography>
              <Typography variant="body2">• aria-live regions</Typography>
            </Stack>
          </Grid>
          <Grid item xs={12} sm={6}>
            <Typography variant="subtitle2" gutterBottom>
              Semantic HTML
            </Typography>
            <Stack spacing={1}>
              <Typography variant="body2">• Proper heading hierarchy</Typography>
              <Typography variant="body2">• Form labels and fieldsets</Typography>
              <Typography variant="body2">• Landmark regions</Typography>
              <Typography variant="body2">• Alternative text for images</Typography>
            </Stack>
          </Grid>
        </Grid>
      </Paper>
    </Stack>
  );
};

export const StyleGuide: React.FC = () => {
  const theme = useTheme();
  const [tabValue, setTabValue] = useState(0);

  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
  };

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      <Typography variant="h3" component="h1" gutterBottom fontWeight={700}>
        LeaseMax Design System
      </Typography>
      <Typography variant="body1" color="text.secondary" paragraph>
        Comprehensive style guide and component library for consistent UI/UX across the application.
      </Typography>

      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
        <Tabs value={tabValue} onChange={handleTabChange} aria-label="Style guide tabs">
          <Tab
            icon={<PaletteIcon />}
            iconPosition="start"
            label="Colors"
            id="style-guide-tab-0"
            aria-controls="style-guide-tabpanel-0"
          />
          <Tab
            icon={<TypographyIcon />}
            iconPosition="start"
            label="Typography"
            id="style-guide-tab-1"
            aria-controls="style-guide-tabpanel-1"
          />
          <Tab
            icon={<ComponentsIcon />}
            iconPosition="start"
            label="Components"
            id="style-guide-tab-2"
            aria-controls="style-guide-tabpanel-2"
          />
          <Tab
            icon={<AccessibilityIcon />}
            iconPosition="start"
            label="Accessibility"
            id="style-guide-tab-3"
            aria-controls="style-guide-tabpanel-3"
          />
        </Tabs>
      </Box>

      <TabPanel value={tabValue} index={0}>
        <Stack spacing={4}>
          {/* Primary Palette */}
          <Box>
            <Typography variant="h5" gutterBottom fontWeight={600}>
              Primary Palette
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6} md={3}>
                <ColorSwatch
                  color={theme.palette.primary.main}
                  name="Primary"
                  description="Main brand color, primary actions"
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <ColorSwatch
                  color={theme.palette.secondary.main}
                  name="Secondary"
                  description="Secondary actions, accents"
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <ColorSwatch
                  color={theme.palette.success.main}
                  name="Success"
                  description="Success states, positive feedback"
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <ColorSwatch
                  color={theme.palette.error.main}
                  name="Error"
                  description="Error states, critical actions"
                />
              </Grid>
            </Grid>
          </Box>

          {/* Semantic Colors */}
          <Box>
            <Typography variant="h5" gutterBottom fontWeight={600}>
              Semantic Colors
            </Typography>
            <Grid container spacing={2}>
              {Object.entries(customColors.semantic).map(([key, value]) => (
                <Grid item xs={12} sm={6} md={3} key={key}>
                  <ColorSwatch
                    color={value}
                    name={key.charAt(0).toUpperCase() + key.slice(1)}
                    description={`${key} related content`}
                  />
                </Grid>
              ))}
            </Grid>
          </Box>

          {/* Grey Scale */}
          <Box>
            <Typography variant="h5" gutterBottom fontWeight={600}>
              Grey Scale
            </Typography>
            <Grid container spacing={1}>
              {Object.entries(theme.palette.grey).map(([key, value]) => (
                <Grid item xs={6} sm={4} md={2} key={key}>
                  <ColorSwatch
                    color={value}
                    name={`Grey ${key}`}
                    textColor={parseInt(key) > 500 ? 'white' : 'black'}
                  />
                </Grid>
              ))}
            </Grid>
          </Box>
        </Stack>
      </TabPanel>

      <TabPanel value={tabValue} index={1}>
        <Stack spacing={4}>
          <Typography variant="h5" gutterBottom fontWeight={600}>
            Typography Scale
          </Typography>
          <TypographyScale />
          
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Font Family
            </Typography>
            <Typography variant="body1" paragraph>
              <strong>Primary:</strong> Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Inter provides excellent readability across all screen sizes and weights, 
              with fallbacks to system fonts for optimal performance.
            </Typography>
          </Paper>
        </Stack>
      </TabPanel>

      <TabPanel value={tabValue} index={2}>
        <Stack spacing={4}>
          <Typography variant="h5" gutterBottom fontWeight={600}>
            Component Library
          </Typography>
          <ComponentShowcase />
        </Stack>
      </TabPanel>

      <TabPanel value={tabValue} index={3}>
        <Stack spacing={4}>
          <Typography variant="h5" gutterBottom fontWeight={600}>
            Accessibility Guidelines
          </Typography>
          <AccessibilityGuide />
        </Stack>
      </TabPanel>
    </Container>
  );
};

export default StyleGuide;