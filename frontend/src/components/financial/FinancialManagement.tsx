// 🟢 WORKING: Main Financial Management Component - Enterprise-Grade Financial System
import React, { useState } from 'react';
import {
  Box,
  Container,
  Tabs,
  Tab,
  Typography,
  Breadcrumbs,
  Link,
  Chip,
  Alert,
  Fade,
  useTheme,
  alpha
} from '@mui/material';
import {
  Dashboard,
  Payment,
  Receipt,
  TrendingUp,
  AccountBalance,
  Assessment,
  Schedule,
  Gavel
} from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';

// Import financial components
import FinancialDashboard from './dashboard/FinancialDashboard';
import PaymentProcessing from './payments/PaymentProcessing';
import InvoiceManagement from './invoices/InvoiceManagement';
import ExpenseTracking from './expenses/ExpenseTracking';
import FinancialReports from './reports/FinancialReports';
import { financialApi } from '../../services/api/financialApi';
import { FinancialSummary } from '../../types';

interface FinancialManagementProps {
  propertyId?: number;
}

type FinancialTab = 
  | 'dashboard' 
  | 'payments' 
  | 'invoices' 
  | 'expenses' 
  | 'reports' 
  | 'budgets' 
  | 'reconciliation' 
  | 'taxes';

const FinancialManagement: React.FC<FinancialManagementProps> = ({ propertyId }) => {
  const theme = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  
  // Get initial tab from URL or default to dashboard
  const getInitialTab = (): FinancialTab => {
    const path = location.pathname.split('/').pop();
    return (path as FinancialTab) || 'dashboard';
  };

  const [activeTab, setActiveTab] = useState<FinancialTab>(getInitialTab());

  // 🟢 WORKING: Fetch financial summary for alerts
  const { data: financialSummary } = useQuery({
    queryKey: ['financial-summary', propertyId],
    queryFn: () => financialApi.dashboard.getDashboardData('month'),
    refetchInterval: 60000 // Refresh every minute
  });

  const handleTabChange = (event: React.SyntheticEvent, newValue: FinancialTab) => {
    setActiveTab(newValue);
    // Update URL without full page reload
    navigate(`/financial/${newValue}`, { replace: true });
  };

  // 🟢 WORKING: Tab configuration with icons and badges
  const tabConfig = [
    {
      value: 'dashboard' as const,
      label: 'Dashboard',
      icon: <Dashboard />,
      badge: null,
      color: 'primary'
    },
    {
      value: 'payments' as const,
      label: 'Payments',
      icon: <Payment />,
      badge: financialSummary?.upcomingPayments?.length || 0,
      color: 'success'
    },
    {
      value: 'invoices' as const,
      label: 'Invoices',
      icon: <Receipt />,
      badge: financialSummary?.overdueInvoices?.length || 0,
      color: 'warning'
    },
    {
      value: 'expenses' as const,
      label: 'Expenses',
      icon: <TrendingUp />,
      badge: null,
      color: 'info'
    },
    {
      value: 'reports' as const,
      label: 'Reports',
      icon: <Assessment />,
      badge: null,
      color: 'secondary'
    },
    {
      value: 'budgets' as const,
      label: 'Budgets',
      icon: <Schedule />,
      badge: financialSummary?.budgetAlerts?.length || 0,
      color: 'error'
    },
    {
      value: 'reconciliation' as const,
      label: 'Reconciliation',
      icon: <AccountBalance />,
      badge: null,
      color: 'default'
    },
    {
      value: 'taxes' as const,
      label: 'Tax Reports',
      icon: <Gavel />,
      badge: null,
      color: 'default'
    }
  ];

  // 🟢 WORKING: Financial health alerts
  const getFinancialAlerts = () => {
    const alerts = [];
    
    if (financialSummary?.summary) {
      const { summary, overdueInvoices, budgetAlerts } = financialSummary;
      
      // Cash flow alert
      if (summary.cashOnHand < 10000) {
        alerts.push({
          severity: 'warning' as const,
          message: `Low cash balance: $${summary.cashOnHand.toLocaleString()}. Consider improving collections.`
        });
      }
      
      // Collection rate alert
      if (summary.collectionRate < 95) {
        alerts.push({
          severity: 'error' as const,
          message: `Collection rate is ${summary.collectionRate.toFixed(1)}%. Focus on overdue accounts.`
        });
      }
      
      // Overdue invoices alert
      if (overdueInvoices && overdueInvoices.length > 0) {
        const totalOverdue = overdueInvoices.reduce((sum, inv) => sum + (inv.totalAmount || 0), 0);
        alerts.push({
          severity: 'warning' as const,
          message: `${overdueInvoices.length} overdue invoices totaling $${totalOverdue.toLocaleString()}`
        });
      }
      
      // Budget alerts
      if (budgetAlerts && budgetAlerts.length > 0) {
        const highPriorityAlerts = budgetAlerts.filter(alert => alert.severity === 'high');
        if (highPriorityAlerts.length > 0) {
          alerts.push({
            severity: 'error' as const,
            message: `${highPriorityAlerts.length} critical budget alerts require attention`
          });
        }
      }
    }
    
    return alerts;
  };

  const alerts = getFinancialAlerts();

  return (
    <Container maxWidth="xl" sx={{ py: 3 }}>
      {/* Header with Breadcrumbs */}
      <Box sx={{ mb: 3 }}>
        <Breadcrumbs sx={{ mb: 2 }}>
          <Link underline="hover" color="inherit" href="/dashboard">
            Dashboard
          </Link>
          <Typography color="text.primary">Financial Management</Typography>
          {activeTab !== 'dashboard' && (
            <Typography color="text.primary">
              {tabConfig.find(tab => tab.value === activeTab)?.label}
            </Typography>
          )}
        </Breadcrumbs>
        
        <Typography variant="h4" component="h1" fontWeight="bold" gutterBottom>
          Financial Management System
        </Typography>
        
        {propertyId && (
          <Chip 
            label={`Property Filter: ${propertyId}`} 
            onDelete={() => {}} 
            variant="outlined" 
            color="primary"
            sx={{ mb: 2 }}
          />
        )}
      </Box>

      {/* Financial Health Alerts */}
      {alerts.length > 0 && (
        <Box sx={{ mb: 3 }}>
          {alerts.map((alert, index) => (
            <Fade in key={index}>
              <Alert 
                severity={alert.severity} 
                sx={{ 
                  mb: 1,
                  borderLeft: `4px solid ${theme.palette[alert.severity].main}`
                }}
              >
                {alert.message}
              </Alert>
            </Fade>
          ))}
        </Box>
      )}

      {/* Navigation Tabs */}
      <Box sx={{ 
        borderBottom: 1, 
        borderColor: 'divider',
        mb: 3,
        bgcolor: alpha(theme.palette.primary.main, 0.02),
        borderRadius: 1,
        p: 1
      }}>
        <Tabs 
          value={activeTab} 
          onChange={handleTabChange}
          variant="scrollable"
          scrollButtons="auto"
          sx={{
            '& .MuiTab-root': {
              minHeight: 64,
              textTransform: 'none',
              fontSize: '0.95rem',
              fontWeight: 500
            }
          }}
        >
          {tabConfig.map((tab) => (
            <Tab
              key={tab.value}
              value={tab.value}
              label={
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  {tab.icon}
                  <span>{tab.label}</span>
                  {tab.badge && tab.badge > 0 && (
                    <Chip 
                      label={tab.badge} 
                      size="small" 
                      color={tab.color as any}
                      sx={{ height: 20, fontSize: '0.75rem' }}
                    />
                  )}
                </Box>
              }
            />
          ))}
        </Tabs>
      </Box>

      {/* Tab Content */}
      <Fade in key={activeTab} timeout={300}>
        <Box>
          {activeTab === 'dashboard' && (
            <FinancialDashboard propertyId={propertyId} />
          )}
          
          {activeTab === 'payments' && (
            <PaymentProcessing propertyId={propertyId} />
          )}
          
          {activeTab === 'invoices' && (
            <InvoiceManagement propertyId={propertyId} />
          )}
          
          {activeTab === 'expenses' && (
            <ExpenseTracking propertyId={propertyId} />
          )}
          
          {activeTab === 'reports' && (
            <FinancialReports propertyId={propertyId} />
          )}
          
          {activeTab === 'budgets' && (
            <BudgetManagementPlaceholder />
          )}
          
          {activeTab === 'reconciliation' && (
            <BankReconciliationPlaceholder />
          )}
          
          {activeTab === 'taxes' && (
            <TaxReportsPlaceholder />
          )}
        </Box>
      </Fade>
    </Container>
  );
};

// 🔴 TODO: Implement remaining financial components
const BudgetManagementPlaceholder: React.FC = () => (
  <Box sx={{ p: 4, textAlign: 'center' }}>
    <Schedule sx={{ fontSize: 64, color: 'action.disabled', mb: 2 }} />
    <Typography variant="h6" color="textSecondary" gutterBottom>
      Budget Management System
    </Typography>
    <Typography color="textSecondary">
      Comprehensive budget management with forecasting and variance analysis coming soon...
    </Typography>
    <Alert severity="info" sx={{ mt: 2 }}>
      Features include: Budget creation, variance analysis, forecasting, approval workflows, 
      and automated budget vs actual reporting.
    </Alert>
  </Box>
);

const BankReconciliationPlaceholder: React.FC = () => (
  <Box sx={{ p: 4, textAlign: 'center' }}>
    <AccountBalance sx={{ fontSize: 64, color: 'action.disabled', mb: 2 }} />
    <Typography variant="h6" color="textSecondary" gutterBottom>
      Bank Reconciliation
    </Typography>
    <Typography color="textSecondary">
      Automated bank reconciliation with transaction matching coming soon...
    </Typography>
    <Alert severity="info" sx={{ mt: 2 }}>
      Features include: Bank account integration, automated transaction import, 
      transaction matching, discrepancy identification, and reconciliation workflows.
    </Alert>
  </Box>
);

const TaxReportsPlaceholder: React.FC = () => (
  <Box sx={{ p: 4, textAlign: 'center' }}>
    <Gavel sx={{ fontSize: 64, color: 'action.disabled', mb: 2 }} />
    <Typography variant="h6" color="textSecondary" gutterBottom>
      Tax Reporting & Compliance
    </Typography>
    <Typography color="textSecondary">
      Comprehensive tax reporting and compliance tools coming soon...
    </Typography>
    <Alert severity="info" sx={{ mt: 2 }}>
      Features include: 1099 form generation, depreciation schedules, tax-deductible 
      expense tracking, quarterly summaries, and tax software integration.
    </Alert>
  </Box>
);

export default FinancialManagement;