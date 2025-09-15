// 🟢 WORKING: Comprehensive Unit Tests for Financial API
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { axiosApi } from './axiosConfig';
import { financialApi } from './financialApi';
import type {
  Transaction,
  PaymentProcessingRequest,
  InvoiceCreateRequest,
  ExpenseCreateRequest,
  BudgetCreateRequest,
  BankAccountCreateRequest,
  ReportGenerationRequest
} from '../../types';

// Mock axios
vi.mock('./axiosConfig', () => ({
  axiosApi: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn()
  }
}));

const mockedAxiosApi = vi.mocked(axiosApi);

describe('Financial API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Transaction API', () => {
    describe('getTransactions', () => {
      it('should fetch transactions with default parameters', async () => {
        const mockResponse = {
          data: {
            results: [
              {
                id: 1,
                accountId: 1,
                type: 'income',
                amount: 1000,
                description: 'Test transaction'
              }
            ],
            count: 1
          }
        };

        mockedAxiosApi.get.mockResolvedValueOnce(mockResponse);

        const result = await financialApi.transactions.getTransactions();

        expect(mockedAxiosApi.get).toHaveBeenCalledWith('/api/v1/financial/transactions/', {
          params: {}
        });
        expect(result).toEqual(mockResponse.data);
      });

      it('should fetch transactions with search parameters', async () => {
        const searchParams = {
          type: 'income' as const,
          dateFrom: '2023-01-01',
          dateTo: '2023-12-31',
          page: 1,
          pageSize: 25
        };

        const mockResponse = { data: { results: [], count: 0 } };
        mockedAxiosApi.get.mockResolvedValueOnce(mockResponse);

        await financialApi.transactions.getTransactions(searchParams);

        expect(mockedAxiosApi.get).toHaveBeenCalledWith('/api/v1/financial/transactions/', {
          params: searchParams
        });
      });

      it('should handle API errors', async () => {
        const errorResponse = { response: { data: { message: 'Server error' } } };
        mockedAxiosApi.get.mockRejectedValueOnce(errorResponse);

        await expect(financialApi.transactions.getTransactions())
          .rejects.toEqual(errorResponse);
      });
    });

    describe('createTransaction', () => {
      it('should create a new transaction', async () => {
        const transactionData = {
          accountId: 1,
          type: 'expense' as const,
          category: 'utilities',
          amount: 150.00,
          description: 'Electric bill',
          date: '2023-11-15',
          reference: 'INV-001',
          propertyId: 1,
          taxDeductible: true,
          isReconciled: false,
          isRecurring: false
        };

        const mockResponse = {
          data: {
            id: 123,
            ...transactionData,
            createdAt: '2023-11-15T10:00:00Z',
            updatedAt: '2023-11-15T10:00:00Z'
          }
        };

        mockedAxiosApi.post.mockResolvedValueOnce(mockResponse);

        const result = await financialApi.transactions.createTransaction(transactionData);

        expect(mockedAxiosApi.post).toHaveBeenCalledWith(
          '/api/v1/financial/transactions/',
          transactionData
        );
        expect(result.id).toBe(123);
        expect(result.amount).toBe(150.00);
      });

      it('should validate required fields', async () => {
        const invalidData = {
          // Missing required fields
          amount: 100
        };

        const errorResponse = {
          response: {
            data: { message: 'Validation failed', errors: ['accountId is required'] }
          }
        };
        mockedAxiosApi.post.mockRejectedValueOnce(errorResponse);

        await expect(financialApi.transactions.createTransaction(invalidData as any))
          .rejects.toEqual(errorResponse);
      });
    });

    describe('importTransactions', () => {
      it('should import transactions from file', async () => {
        const mockFile = new File(['transaction,data'], 'transactions.csv', { type: 'text/csv' });
        const mockResponse = {
          data: {
            imported: 5,
            skipped: 1,
            errors: []
          }
        };

        mockedAxiosApi.post.mockResolvedValueOnce(mockResponse);

        const result = await financialApi.transactions.importTransactions(mockFile);

        expect(mockedAxiosApi.post).toHaveBeenCalledWith(
          '/api/v1/financial/transactions/import/',
          expect.any(FormData),
          { headers: { 'Content-Type': 'multipart/form-data' } }
        );
        expect(result.imported).toBe(5);
      });
    });
  });

  describe('Payment API', () => {
    describe('processPayment', () => {
      it('should process a payment successfully', async () => {
        const paymentRequest: PaymentProcessingRequest = {
          amount: 1200.00,
          currency: 'USD',
          paymentMethod: 'credit_card',
          propertyId: 1,
          leaseId: 2,
          description: 'Monthly rent payment',
          autoCapture: true,
          savePaymentMethod: false
        };

        const mockResponse = {
          data: {
            id: 'pay_123',
            status: 'succeeded',
            amount: 1200.00,
            paymentMethod: 'credit_card',
            processed_at: '2023-11-15T10:00:00Z'
          }
        };

        mockedAxiosApi.post.mockResolvedValueOnce(mockResponse);

        const result = await financialApi.payments.processPayment(paymentRequest);

        expect(mockedAxiosApi.post).toHaveBeenCalledWith(
          '/api/v1/financial/payments/process/',
          paymentRequest
        );
        expect(result.status).toBe('succeeded');
        expect(result.amount).toBe(1200.00);
      });

      it('should handle payment failures', async () => {
        const paymentRequest: PaymentProcessingRequest = {
          amount: 1200.00,
          currency: 'USD',
          paymentMethod: 'credit_card',
          description: 'Monthly rent payment'
        };

        const errorResponse = {
          response: {
            data: { message: 'Payment failed', code: 'card_declined' }
          }
        };
        mockedAxiosApi.post.mockRejectedValueOnce(errorResponse);

        await expect(financialApi.payments.processPayment(paymentRequest))
          .rejects.toEqual(errorResponse);
      });
    });

    describe('createRecurringPayment', () => {
      it('should create a recurring payment', async () => {
        const recurringPaymentData = {
          amount: 1200.00,
          currency: 'USD',
          paymentMethod: 'auto_pay' as const,
          frequency: 'monthly' as const,
          interval: 1,
          dayOfMonth: 1,
          propertyId: 1,
          leaseId: 2,
          description: 'Monthly rent',
          isActive: true
        };

        const mockResponse = {
          data: {
            id: 'rp_123',
            ...recurringPaymentData,
            nextPaymentDate: '2023-12-01',
            createdAt: '2023-11-15T10:00:00Z'
          }
        };

        mockedAxiosApi.post.mockResolvedValueOnce(mockResponse);

        const result = await financialApi.payments.createRecurringPayment(recurringPaymentData);

        expect(mockedAxiosApi.post).toHaveBeenCalledWith(
          '/api/v1/financial/payments/recurring/',
          recurringPaymentData
        );
        expect(result.id).toBe('rp_123');
        expect(result.frequency).toBe('monthly');
      });
    });

    describe('retryPayment', () => {
      it('should retry a failed payment', async () => {
        const paymentId = 123;
        const mockResponse = {
          data: {
            id: paymentId,
            status: 'processing',
            retryAttempt: 1
          }
        };

        mockedAxiosApi.post.mockResolvedValueOnce(mockResponse);

        const result = await financialApi.payments.retryPayment(paymentId);

        expect(mockedAxiosApi.post).toHaveBeenCalledWith(
          `/api/v1/financial/payments/${paymentId}/retry/`
        );
        expect(result.status).toBe('processing');
        expect(result.retryAttempt).toBe(1);
      });
    });
  });

  describe('Invoice API', () => {
    describe('createInvoice', () => {
      it('should create a new invoice', async () => {
        const invoiceData: InvoiceCreateRequest = {
          type: 'rent',
          propertyId: 1,
          tenantId: 2,
          dueDate: '2023-12-01',
          items: [
            {
              description: 'Monthly rent',
              quantity: 1,
              unitPrice: 1200.00,
              totalPrice: 1200.00,
              taxRate: 0,
              taxAmount: 0
            }
          ],
          paymentTerms: {
            dueInDays: 30,
            lateFeePercentage: 5,
            lateFeeAmount: 50
          }
        };

        const mockResponse = {
          data: {
            id: 1,
            invoiceNumber: 'INV-001',
            status: 'draft',
            ...invoiceData,
            totalAmount: 1200.00,
            amountDue: 1200.00,
            createdAt: '2023-11-15T10:00:00Z'
          }
        };

        mockedAxiosApi.post.mockResolvedValueOnce(mockResponse);

        const result = await financialApi.invoices.createInvoice(invoiceData);

        expect(mockedAxiosApi.post).toHaveBeenCalledWith(
          '/api/v1/financial/invoices/',
          invoiceData
        );
        expect(result.invoiceNumber).toBe('INV-001');
        expect(result.totalAmount).toBe(1200.00);
      });

      it('should validate invoice items', async () => {
        const invalidInvoiceData: InvoiceCreateRequest = {
          type: 'rent',
          propertyId: 1,
          dueDate: '2023-12-01',
          items: [], // Empty items array
          paymentTerms: {
            dueInDays: 30,
            lateFeePercentage: 5,
            lateFeeAmount: 50
          }
        };

        const errorResponse = {
          response: {
            data: { message: 'Validation failed', errors: ['At least one item is required'] }
          }
        };
        mockedAxiosApi.post.mockRejectedValueOnce(errorResponse);

        await expect(financialApi.invoices.createInvoice(invalidInvoiceData))
          .rejects.toEqual(errorResponse);
      });
    });

    describe('sendInvoice', () => {
      it('should send an invoice', async () => {
        const invoiceId = 1;
        const email = 'tenant@example.com';
        const mockResponse = {
          data: {
            id: invoiceId,
            status: 'sent',
            lastSentDate: '2023-11-15T10:00:00Z',
            remindersSent: 1
          }
        };

        mockedAxiosApi.post.mockResolvedValueOnce(mockResponse);

        const result = await financialApi.invoices.sendInvoice(invoiceId, email);

        expect(mockedAxiosApi.post).toHaveBeenCalledWith(
          `/api/v1/financial/invoices/${invoiceId}/send/`,
          { email }
        );
        expect(result.status).toBe('sent');
        expect(result.remindersSent).toBe(1);
      });
    });

    describe('downloadInvoicePDF', () => {
      it('should download invoice as PDF', async () => {
        const invoiceId = 1;
        const mockBlob = new Blob(['PDF content'], { type: 'application/pdf' });

        mockedAxiosApi.get.mockResolvedValueOnce({ data: mockBlob });

        const result = await financialApi.invoices.downloadInvoicePDF(invoiceId);

        expect(mockedAxiosApi.get).toHaveBeenCalledWith(
          `/api/v1/financial/invoices/${invoiceId}/pdf/`,
          { responseType: 'blob' }
        );
        expect(result).toBe(mockBlob);
      });
    });
  });

  describe('Expense API', () => {
    describe('createExpense', () => {
      it('should create a new expense', async () => {
        const expenseData: ExpenseCreateRequest = {
          type: 'maintenance',
          category: 'operating',
          amount: 250.00,
          description: 'HVAC repair',
          date: '2023-11-15',
          propertyId: 1,
          taxDeductible: true,
          reimbursable: false,
          notes: 'Emergency repair'
        };

        const mockResponse = {
          data: {
            id: 1,
            ...expenseData,
            approvalStatus: 'pending',
            createdAt: '2023-11-15T10:00:00Z',
            updatedAt: '2023-11-15T10:00:00Z'
          }
        };

        mockedAxiosApi.post.mockResolvedValueOnce(mockResponse);

        const result = await financialApi.expenses.createExpense(expenseData);

        expect(mockedAxiosApi.post).toHaveBeenCalledWith(
          '/api/v1/financial/expenses/',
          expenseData
        );
        expect(result.id).toBe(1);
        expect(result.amount).toBe(250.00);
        expect(result.approvalStatus).toBe('pending');
      });

      it('should validate expense data', async () => {
        const invalidExpenseData = {
          // Missing required fields
          amount: 100
        };

        const errorResponse = {
          response: {
            data: { message: 'Validation failed', errors: ['type is required'] }
          }
        };
        mockedAxiosApi.post.mockRejectedValueOnce(errorResponse);

        await expect(financialApi.expenses.createExpense(invalidExpenseData as any))
          .rejects.toEqual(errorResponse);
      });
    });

    describe('uploadReceipt', () => {
      it('should upload a receipt for an expense', async () => {
        const expenseId = 1;
        const mockFile = new File(['receipt'], 'receipt.jpg', { type: 'image/jpeg' });
        const mockResponse = {
          data: {
            id: expenseId,
            receiptUrl: 'https://example.com/receipts/receipt.jpg'
          }
        };

        mockedAxiosApi.post.mockResolvedValueOnce(mockResponse);

        const result = await financialApi.expenses.uploadReceipt(expenseId, mockFile);

        expect(mockedAxiosApi.post).toHaveBeenCalledWith(
          `/api/v1/financial/expenses/${expenseId}/receipt/`,
          expect.any(FormData),
          { headers: { 'Content-Type': 'multipart/form-data' } }
        );
        expect(result.receiptUrl).toBeDefined();
      });
    });

    describe('processReceiptOCR', () => {
      it('should process receipt with OCR', async () => {
        const mockFile = new File(['receipt'], 'receipt.jpg', { type: 'image/jpeg' });
        const mockResponse = {
          data: {
            amount: 45.67,
            description: 'Office supplies',
            date: '2023-11-15',
            vendor: { id: 1, name: 'Office Depot' },
            confidence: 0.95
          }
        };

        mockedAxiosApi.post.mockResolvedValueOnce(mockResponse);

        const result = await financialApi.expenses.processReceiptOCR(mockFile);

        expect(mockedAxiosApi.post).toHaveBeenCalledWith(
          '/api/v1/financial/expenses/ocr/',
          expect.any(FormData),
          { headers: { 'Content-Type': 'multipart/form-data' } }
        );
        expect(result.amount).toBe(45.67);
        expect(result.confidence).toBe(0.95);
      });
    });
  });

  describe('Budget API', () => {
    describe('createBudget', () => {
      it('should create a new budget', async () => {
        const budgetData: BudgetCreateRequest = {
          name: '2024 Operating Budget',
          year: 2024,
          period: 'annual',
          type: 'operating',
          propertyId: 1,
          categories: [
            {
              name: 'Maintenance',
              budgetedAmount: 12000
            },
            {
              name: 'Utilities',
              budgetedAmount: 8000
            }
          ]
        };

        const mockResponse = {
          data: {
            id: 1,
            ...budgetData,
            status: 'draft',
            totalBudget: 20000,
            totalActual: 0,
            totalVariance: 20000,
            createdAt: '2023-11-15T10:00:00Z'
          }
        };

        mockedAxiosApi.post.mockResolvedValueOnce(mockResponse);

        const result = await financialApi.budgets.createBudget(budgetData);

        expect(mockedAxiosApi.post).toHaveBeenCalledWith(
          '/api/v1/financial/budgets/',
          budgetData
        );
        expect(result.id).toBe(1);
        expect(result.totalBudget).toBe(20000);
      });
    });

    describe('getBudgetAnalysis', () => {
      it('should get budget analysis', async () => {
        const budgetId = 1;
        const mockResponse = {
          data: {
            totalBudget: 20000,
            totalActual: 15000,
            totalVariance: 5000,
            variancePercent: 25,
            categoryAnalysis: [
              {
                category: 'Maintenance',
                budgeted: 12000,
                actual: 10000,
                variance: 2000,
                variancePercent: 16.7,
                trend: 'down',
                isOverBudget: false
              }
            ],
            monthlyBreakdown: [],
            projections: [],
            alerts: []
          }
        };

        mockedAxiosApi.get.mockResolvedValueOnce(mockResponse);

        const result = await financialApi.budgets.getBudgetAnalysis(budgetId);

        expect(mockedAxiosApi.get).toHaveBeenCalledWith(
          `/api/v1/financial/budgets/${budgetId}/analysis/`
        );
        expect(result.totalBudget).toBe(20000);
        expect(result.variancePercent).toBe(25);
      });
    });
  });

  describe('Dashboard API', () => {
    describe('getDashboardData', () => {
      it('should fetch dashboard data', async () => {
        const period = 'month';
        const mockResponse = {
          data: {
            summary: {
              totalRevenue: 50000,
              totalExpenses: 30000,
              netIncome: 20000,
              cashOnHand: 25000,
              accountsReceivable: 5000,
              accountsPayable: 3000,
              occupancyRate: 95,
              collectionRate: 98,
              averageRent: 1250,
              totalProperties: 10
            },
            revenueChart: {
              labels: ['Jan', 'Feb', 'Mar'],
              datasets: [{
                label: 'Revenue',
                data: [45000, 48000, 50000]
              }]
            },
            expenseChart: {
              labels: ['Jan', 'Feb', 'Mar'],
              datasets: [{
                label: 'Expenses',
                data: [25000, 28000, 30000]
              }]
            },
            propertyPerformance: [],
            recentTransactions: [],
            upcomingPayments: [],
            overdueInvoices: [],
            budgetAlerts: [],
            kpis: []
          }
        };

        mockedAxiosApi.get.mockResolvedValueOnce(mockResponse);

        const result = await financialApi.dashboard.getDashboardData(period);

        expect(mockedAxiosApi.get).toHaveBeenCalledWith('/api/v1/financial/dashboard/', {
          params: { period }
        });
        expect(result.summary.totalRevenue).toBe(50000);
        expect(result.summary.netIncome).toBe(20000);
      });
    });

    describe('getFinancialMetrics', () => {
      it('should fetch financial metrics', async () => {
        const propertyId = 1;
        const mockResponse = {
          data: {
            profitability: {
              grossProfitMargin: 40,
              netProfitMargin: 25,
              returnOnAssets: 12,
              returnOnEquity: 18,
              cashOnCashReturn: 8
            },
            liquidity: {
              currentRatio: 2.5,
              quickRatio: 1.8,
              cashRatio: 1.2,
              operatingCashFlowRatio: 1.5
            },
            efficiency: {
              assetTurnover: 0.8,
              receivablesTurnover: 12,
              inventoryTurnover: 0,
              operatingExpenseRatio: 60
            },
            leverage: {
              debtToAssets: 0.4,
              debtToEquity: 0.6,
              interestCoverageRatio: 8,
              debtServiceCoverageRatio: 3.2
            },
            valuation: {
              priceToBook: 1.5,
              priceToEarnings: 15,
              enterpriseValue: 1000000,
              capRate: 8
            }
          }
        };

        mockedAxiosApi.get.mockResolvedValueOnce(mockResponse);

        const result = await financialApi.dashboard.getFinancialMetrics(propertyId);

        expect(mockedAxiosApi.get).toHaveBeenCalledWith('/api/v1/financial/metrics/', {
          params: { property_id: propertyId }
        });
        expect(result.profitability.netProfitMargin).toBe(25);
        expect(result.valuation.capRate).toBe(8);
      });
    });
  });

  describe('Reports API', () => {
    describe('generateReport', () => {
      it('should generate a financial report', async () => {
        const reportRequest: ReportGenerationRequest = {
          name: 'Monthly P&L Report',
          type: 'profit_loss',
          parameters: {
            dateFrom: '2023-11-01',
            dateTo: '2023-11-30',
            propertyIds: [1, 2],
            compareToLastPeriod: true,
            includeBudget: false
          },
          saveReport: true
        };

        const mockResponse = {
          data: {
            id: 1,
            name: 'Monthly P&L Report',
            type: 'profit_loss',
            status: 'completed',
            data: {
              revenue: { total: 50000 },
              expenses: { total: 30000 },
              netIncome: 20000
            },
            generatedAt: '2023-11-15T10:00:00Z'
          }
        };

        mockedAxiosApi.post.mockResolvedValueOnce(mockResponse);

        const result = await financialApi.reports.generateReport(reportRequest);

        expect(mockedAxiosApi.post).toHaveBeenCalledWith(
          '/api/v1/financial/reports/generate/',
          reportRequest
        );
        expect(result.id).toBe(1);
        expect(result.status).toBe('completed');
      });
    });

    describe('exportReport', () => {
      it('should export report as PDF', async () => {
        const reportId = 1;
        const format = 'pdf';
        const mockBlob = new Blob(['PDF content'], { type: 'application/pdf' });

        mockedAxiosApi.get.mockResolvedValueOnce({ data: mockBlob });

        const result = await financialApi.reports.exportReport(reportId, format);

        expect(mockedAxiosApi.get).toHaveBeenCalledWith(
          `/api/v1/financial/reports/${reportId}/export/`,
          { params: { format }, responseType: 'blob' }
        );
        expect(result).toBe(mockBlob);
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle network errors', async () => {
      const networkError = new Error('Network Error');
      mockedAxiosApi.get.mockRejectedValueOnce(networkError);

      await expect(financialApi.transactions.getTransactions())
        .rejects.toThrow('Network Error');
    });

    it('should handle API validation errors', async () => {
      const validationError = {
        response: {
          status: 400,
          data: {
            message: 'Validation failed',
            errors: {
              amount: ['This field is required'],
              type: ['Invalid choice']
            }
          }
        }
      };
      
      mockedAxiosApi.post.mockRejectedValueOnce(validationError);

      await expect(financialApi.transactions.createTransaction({} as any))
        .rejects.toEqual(validationError);
    });

    it('should handle authorization errors', async () => {
      const authError = {
        response: {
          status: 401,
          data: { message: 'Unauthorized' }
        }
      };
      
      mockedAxiosApi.get.mockRejectedValueOnce(authError);

      await expect(financialApi.dashboard.getDashboardData())
        .rejects.toEqual(authError);
    });
  });
});

// 🟢 WORKING: Integration Tests
describe('Financial API Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Payment Flow Integration', () => {
    it('should process payment and update related invoice', async () => {
      // Mock invoice fetch
      const invoiceResponse = {
        data: {
          id: 1,
          status: 'sent',
          totalAmount: 1200,
          amountDue: 1200
        }
      };
      mockedAxiosApi.get.mockResolvedValueOnce(invoiceResponse);

      // Mock payment processing
      const paymentResponse = {
        data: {
          id: 'pay_123',
          status: 'succeeded',
          amount: 1200,
          invoiceId: 1
        }
      };
      mockedAxiosApi.post.mockResolvedValueOnce(paymentResponse);

      // Mock invoice update
      const updatedInvoiceResponse = {
        data: {
          id: 1,
          status: 'paid',
          amountDue: 0
        }
      };
      mockedAxiosApi.post.mockResolvedValueOnce(updatedInvoiceResponse);

      // Process payment
      const paymentRequest: PaymentProcessingRequest = {
        amount: 1200,
        currency: 'USD',
        paymentMethod: 'credit_card',
        invoiceId: 1,
        description: 'Invoice payment'
      };

      const paymentResult = await financialApi.payments.processPayment(paymentRequest);
      expect(paymentResult.status).toBe('succeeded');

      // Update invoice
      const invoiceUpdateResult = await financialApi.invoices.markAsPaid(1, {
        paymentId: paymentResult.id
      });
      expect(invoiceUpdateResult.status).toBe('paid');
    });
  });

  describe('Expense and Budget Integration', () => {
    it('should create expense and update budget variance', async () => {
      // Mock expense creation
      const expenseResponse = {
        data: {
          id: 1,
          amount: 500,
          category: 'maintenance',
          budgetId: 1
        }
      };
      mockedAxiosApi.post.mockResolvedValueOnce(expenseResponse);

      // Mock budget analysis
      const budgetAnalysisResponse = {
        data: {
          totalBudget: 10000,
          totalActual: 5500,
          totalVariance: 4500,
          variancePercent: 45
        }
      };
      mockedAxiosApi.get.mockResolvedValueOnce(budgetAnalysisResponse);

      // Create expense
      const expenseData: ExpenseCreateRequest = {
        type: 'maintenance',
        category: 'operating',
        amount: 500,
        description: 'Plumbing repair',
        date: '2023-11-15',
        budgetId: 1
      };

      const expenseResult = await financialApi.expenses.createExpense(expenseData);
      expect(expenseResult.amount).toBe(500);

      // Get updated budget analysis
      const budgetResult = await financialApi.budgets.getBudgetAnalysis(1);
      expect(budgetResult.totalActual).toBe(5500);
      expect(budgetResult.variancePercent).toBe(45);
    });
  });
});

export {};