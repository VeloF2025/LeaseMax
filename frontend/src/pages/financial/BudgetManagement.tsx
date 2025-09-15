// 🟢 WORKING: Budget Management with planning and tracking
import React, { useState } from 'react';
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  Button,
  TextField,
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
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Chip,
  LinearProgress
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  TrendingUp as TrendingUpIcon,
  TrendingDown as TrendingDownIcon
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, Controller, useFieldArray } from 'react-hook-form';

import { budgetService } from '@/services/budget.service';
import BudgetProgressBar from '@/components/financial/BudgetProgressBar';
import { Budget, BudgetFormData, ExpenseCategory } from '@/types/financial.types';
import { formatCurrency, formatPercentage } from '@/utils/format';

const BudgetManagement: React.FC = () => {
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [budgetDialogOpen, setBudgetDialogOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);

  const queryClient = useQueryClient();

  const { control, handleSubmit, reset, watch } = useForm<BudgetFormData>({
    defaultValues: {
      name: '',
      year: new Date().getFullYear(),
      property_id: '',
      categories: [],
      total_budgeted_income: 0,
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'categories',
  });

  // Fetch budgets
  const { data: budgetsData, isLoading } = useQuery({
    queryKey: ['budgets', selectedYear],
    queryFn: () => budgetService.getBudgets(1, 10, undefined, selectedYear),
  });

  // Create/Update budget mutation
  const createBudgetMutation = useMutation({
    mutationFn: (data: BudgetFormData) => 
      editingBudget 
        ? budgetService.updateBudget(editingBudget.id, data)
        : budgetService.createBudget(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['budgets'] });
      handleCloseBudgetDialog();
    },
  });

  const handleNewBudget = () => {
    setEditingBudget(null);
    reset({
      name: `${selectedYear} Budget`,
      year: selectedYear,
      property_id: '',
      categories: Object.values(ExpenseCategory).map(category => ({
        category,
        budgeted_amount: 0,
      })),
      total_budgeted_income: 0,
    });
    setBudgetDialogOpen(true);
  };

  const handleEditBudget = (budget: Budget) => {
    setEditingBudget(budget);
    reset({
      name: budget.name,
      year: budget.year,
      property_id: budget.property_id || '',
      categories: budget.categories.map(cat => ({
        category: cat.category,
        budgeted_amount: cat.budgeted_amount,
      })),
      total_budgeted_income: budget.total_budgeted_income,
    });
    setBudgetDialogOpen(true);
  };

  const handleCloseBudgetDialog = () => {
    setBudgetDialogOpen(false);
    setEditingBudget(null);
    reset();
  };

  const onSubmit = (data: BudgetFormData) => {
    createBudgetMutation.mutate(data);
  };

  const budgets = budgetsData?.results || [];

  return (
    <Box p={3}>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" fontWeight="bold">
          Budget Management
        </Typography>
        
        <Box display="flex" gap={2} alignItems="center">
          <FormControl size="small" sx={{ minWidth: 120 }}>
            <InputLabel>Year</InputLabel>
            <Select
              value={selectedYear}
              label="Year"
              onChange={(e) => setSelectedYear(e.target.value as number)}
            >
              {[2023, 2024, 2025, 2026].map(year => (
                <MenuItem key={year} value={year}>{year}</MenuItem>
              ))}
            </Select>
          </FormControl>

          <Button
            startIcon={<AddIcon />}
            onClick={handleNewBudget}
            variant="contained"
          >
            Create Budget
          </Button>
        </Box>
      </Box>

      {/* Budgets Grid */}
      <Grid container spacing={3}>
        {budgets.map((budget) => (
          <Grid item xs={12} lg={6} key={budget.id}>
            <Card>
              <CardContent>
                <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                  <Typography variant="h6" fontWeight="bold">
                    {budget.name}
                  </Typography>
                  <Box display="flex" gap={1}>
                    <Chip 
                      label={budget.status} 
                      color={budget.status === 'active' ? 'success' : 'default'}
                      size="small" 
                    />
                    <Button
                      size="small"
                      startIcon={<EditIcon />}
                      onClick={() => handleEditBudget(budget)}
                    >
                      Edit
                    </Button>
                  </Box>
                </Box>

                {/* Budget Summary */}
                <Grid container spacing={2} mb={3}>
                  <Grid item xs={6}>
                    <Box textAlign="center" p={1}>
                      <Typography variant="caption" color="text.secondary">
                        Budgeted Income
                      </Typography>
                      <Typography variant="h6" color="success.main">
                        {formatCurrency(budget.total_budgeted_income)}
                      </Typography>
                    </Box>
                  </Grid>
                  <Grid item xs={6}>
                    <Box textAlign="center" p={1}>
                      <Typography variant="caption" color="text.secondary">
                        Actual Income
                      </Typography>
                      <Typography variant="h6" color="success.main">
                        {formatCurrency(budget.total_actual_income)}
                      </Typography>
                    </Box>
                  </Grid>
                  <Grid item xs={6}>
                    <Box textAlign="center" p={1}>
                      <Typography variant="caption" color="text.secondary">
                        Budgeted Expenses
                      </Typography>
                      <Typography variant="h6" color="error.main">
                        {formatCurrency(budget.total_budgeted_expenses)}
                      </Typography>
                    </Box>
                  </Grid>
                  <Grid item xs={6}>
                    <Box textAlign="center" p={1}>
                      <Typography variant="caption" color="text.secondary">
                        Actual Expenses
                      </Typography>
                      <Typography variant="h6" color="error.main">
                        {formatCurrency(budget.total_actual_expenses)}
                      </Typography>
                    </Box>
                  </Grid>
                </Grid>

                {/* Net Income */}
                <Box display="flex" justifyContent="space-between" alignItems="center" mb={3} p={2} bgcolor="grey.100" borderRadius={1}>
                  <Box>
                    <Typography variant="body2" color="text.secondary">
                      Net Income (Budgeted)
                    </Typography>
                    <Typography variant="h6" fontWeight="bold">
                      {formatCurrency(budget.net_budgeted)}
                    </Typography>
                  </Box>
                  <Box textAlign="right">
                    <Typography variant="body2" color="text.secondary">
                      Net Income (Actual)
                    </Typography>
                    <Box display="flex" alignItems="center" justifyContent="flex-end">
                      {budget.net_actual >= budget.net_budgeted ? (
                        <TrendingUpIcon fontSize="small" color="success" />
                      ) : (
                        <TrendingDownIcon fontSize="small" color="error" />
                      )}
                      <Typography variant="h6" fontWeight="bold" ml={0.5}>
                        {formatCurrency(budget.net_actual)}
                      </Typography>
                    </Box>
                  </Box>
                </Box>

                {/* Category Progress Bars */}
                <Typography variant="subtitle2" gutterBottom>
                  Category Performance
                </Typography>
                {budget.categories.slice(0, 5).map((category) => (
                  <Box key={category.id} mb={2}>
                    <BudgetProgressBar 
                      category={category} 
                      compact={true}
                    />
                  </Box>
                ))}
                {budget.categories.length > 5 && (
                  <Typography variant="caption" color="text.secondary">
                    ...and {budget.categories.length - 5} more categories
                  </Typography>
                )}
              </CardContent>
            </Card>
          </Grid>
        ))}

        {budgets.length === 0 && !isLoading && (
          <Grid item xs={12}>
            <Card>
              <CardContent sx={{ textAlign: 'center', py: 6 }}>
                <Typography variant="h6" color="text.secondary" gutterBottom>
                  No budgets found for {selectedYear}
                </Typography>
                <Typography variant="body2" color="text.secondary" mb={3}>
                  Create your first budget to start tracking financial performance
                </Typography>
                <Button
                  variant="contained"
                  startIcon={<AddIcon />}
                  onClick={handleNewBudget}
                >
                  Create Budget
                </Button>
              </CardContent>
            </Card>
          </Grid>
        )}
      </Grid>

      {/* Budget Creation/Edit Dialog */}
      <Dialog open={budgetDialogOpen} onClose={handleCloseBudgetDialog} maxWidth="md" fullWidth>
        <DialogTitle>
          {editingBudget ? 'Edit Budget' : 'Create New Budget'}
        </DialogTitle>
        
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogContent>
            <Grid container spacing={2} mb={3}>
              <Grid item xs={12} sm={6}>
                <Controller
                  name="name"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      label="Budget Name"
                      required
                    />
                  )}
                />
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <Controller
                  name="year"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      type="number"
                      label="Budget Year"
                      required
                      inputProps={{ min: 2020, max: 2030 }}
                    />
                  )}
                />
              </Grid>

              <Grid item xs={12}>
                <Controller
                  name="total_budgeted_income"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      type="number"
                      label="Total Budgeted Income"
                      required
                      inputProps={{ step: 0.01, min: 0 }}
                    />
                  )}
                />
              </Grid>
            </Grid>

            <Typography variant="h6" gutterBottom>
              Expense Categories
            </Typography>
            
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Category</TableCell>
                    <TableCell>Budgeted Amount</TableCell>
                    <TableCell>% of Income</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {fields.map((field, index) => (
                    <TableRow key={field.id}>
                      <TableCell>
                        {field.category.replace('_', ' ')}
                      </TableCell>
                      <TableCell>
                        <Controller
                          name={`categories.${index}.budgeted_amount`}
                          control={control}
                          render={({ field }) => (
                            <TextField
                              {...field}
                              type="number"
                              size="small"
                              inputProps={{ step: 0.01, min: 0 }}
                              sx={{ width: 150 }}
                            />
                          )}
                        />
                      </TableCell>
                      <TableCell>
                        {(() => {
                          const amount = watch(`categories.${index}.budgeted_amount`) || 0;
                          const income = watch('total_budgeted_income') || 1;
                          const percentage = (amount / income) * 100;
                          return formatPercentage(percentage);
                        })()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </DialogContent>

          <DialogActions>
            <Button onClick={handleCloseBudgetDialog}>
              Cancel
            </Button>
            <Button 
              type="submit" 
              variant="contained"
              disabled={createBudgetMutation.isPending}
            >
              {createBudgetMutation.isPending 
                ? 'Saving...' 
                : editingBudget 
                  ? 'Update Budget' 
                  : 'Create Budget'
              }
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {isLoading && <LinearProgress />}
    </Box>
  );
};

export default BudgetManagement;