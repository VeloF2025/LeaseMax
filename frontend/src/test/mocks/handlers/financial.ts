import { http, HttpResponse } from 'msw';

const baseUrl = 'http://127.0.0.1:8000/api';

const mockTransactions = [
  {
    id: 1,
    type: 'income',
    category: 'rent',
    amount: 2200.00,
    description: 'Monthly rent - Unit 101',
    date: '2024-01-01',
    property: 1,
    unit: 1,
    tenant: 1,
    status: 'completed',
    payment_method: 'bank_transfer',
    reference_number: 'REF001',
    created_at: '2024-01-01T00:00:00Z',
  },
  {
    id: 2,
    type: 'expense',
    category: 'maintenance',
    amount: 350.00,
    description: 'HVAC repair - Unit 102',
    date: '2024-01-05',
    property: 1,
    unit: 2,
    vendor: 1,
    status: 'completed',
    payment_method: 'check',
    reference_number: 'CHK001',
    created_at: '2024-01-05T00:00:00Z',
  },
];

const mockInvoices = [
  {
    id: 1,
    invoice_number: 'INV-2024-001',
    tenant: 1,
    unit: 1,
    amount: 2200.00,
    due_date: '2024-02-01',
    status: 'paid',
    line_items: [
      { description: 'Monthly Rent', amount: 2000.00 },
      { description: 'Parking Fee', amount: 200.00 },
    ],
    payment_date: '2024-01-28',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-28T00:00:00Z',
  },
  {
    id: 2,
    invoice_number: 'INV-2024-002',
    tenant: 2,
    unit: 2,
    amount: 1800.00,
    due_date: '2024-02-01',
    status: 'pending',
    line_items: [
      { description: 'Monthly Rent', amount: 1800.00 },
    ],
    payment_date: null,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
  },
];

const mockPayments = [
  {
    id: 1,
    invoice: 1,
    tenant: 1,
    amount: 2200.00,
    payment_date: '2024-01-28',
    payment_method: 'bank_transfer',
    reference_number: 'PAY001',
    status: 'completed',
    fees: 5.00,
    net_amount: 2195.00,
    created_at: '2024-01-28T00:00:00Z',
  },
];

const mockBudgets = [
  {
    id: 1,
    property: 1,
    year: 2024,
    categories: {
      maintenance: { budgeted: 12000, actual: 8500, remaining: 3500 },
      utilities: { budgeted: 8000, actual: 5200, remaining: 2800 },
      insurance: { budgeted: 3000, actual: 3000, remaining: 0 },
      marketing: { budgeted: 2000, actual: 1200, remaining: 800 },
    },
    total_budget: 25000,
    total_actual: 17900,
    total_remaining: 7100,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-15T00:00:00Z',
  },
];

const mockBankAccounts = [
  {
    id: 1,
    bank_name: 'First National Bank',
    account_name: 'Property Management Operating',
    account_number: '****1234',
    account_type: 'checking',
    balance: 45000.00,
    currency: 'USD',
    is_active: true,
    last_synced: '2024-01-15T12:00:00Z',
  },
  {
    id: 2,
    bank_name: 'Community Bank',
    account_name: 'Security Deposits',
    account_number: '****5678',
    account_type: 'savings',
    balance: 25000.00,
    currency: 'USD',
    is_active: true,
    last_synced: '2024-01-15T12:00:00Z',
  },
];

export const financialHandlers = [
  // Transactions
  http.get(`${baseUrl}/financial/transactions/`, ({ request }) => {
    const url = new URL(request.url);
    const type = url.searchParams.get('type');
    const category = url.searchParams.get('category');
    const dateFrom = url.searchParams.get('date_from');
    const dateTo = url.searchParams.get('date_to');
    
    let filtered = mockTransactions;
    if (type) {
      filtered = filtered.filter(t => t.type === type);
    }
    if (category) {
      filtered = filtered.filter(t => t.category === category);
    }
    if (dateFrom) {
      filtered = filtered.filter(t => new Date(t.date) >= new Date(dateFrom));
    }
    if (dateTo) {
      filtered = filtered.filter(t => new Date(t.date) <= new Date(dateTo));
    }

    return HttpResponse.json({
      count: filtered.length,
      results: filtered,
    });
  }),

  http.get(`${baseUrl}/financial/transactions/:id/`, ({ params }) => {
    const transaction = mockTransactions.find(t => t.id === Number(params.id));
    if (!transaction) {
      return HttpResponse.json({ error: 'Transaction not found' }, { status: 404 });
    }
    return HttpResponse.json(transaction);
  }),

  http.post(`${baseUrl}/financial/transactions/`, async ({ request }) => {
    const data = await request.json() as any;
    const newTransaction = {
      id: mockTransactions.length + 1,
      status: 'pending',
      created_at: new Date().toISOString(),
      ...data,
    };
    mockTransactions.push(newTransaction);
    return HttpResponse.json(newTransaction, { status: 201 });
  }),

  // Invoices
  http.get(`${baseUrl}/financial/invoices/`, ({ request }) => {
    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    const tenant = url.searchParams.get('tenant');
    
    let filtered = mockInvoices;
    if (status) {
      filtered = filtered.filter(inv => inv.status === status);
    }
    if (tenant) {
      filtered = filtered.filter(inv => inv.tenant === Number(tenant));
    }

    return HttpResponse.json({
      count: filtered.length,
      results: filtered,
    });
  }),

  http.get(`${baseUrl}/financial/invoices/:id/`, ({ params }) => {
    const invoice = mockInvoices.find(inv => inv.id === Number(params.id));
    if (!invoice) {
      return HttpResponse.json({ error: 'Invoice not found' }, { status: 404 });
    }
    return HttpResponse.json(invoice);
  }),

  http.post(`${baseUrl}/financial/invoices/`, async ({ request }) => {
    const data = await request.json() as any;
    const newInvoice = {
      id: mockInvoices.length + 1,
      invoice_number: `INV-2024-${String(mockInvoices.length + 1).padStart(3, '0')}`,
      status: 'pending',
      payment_date: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      ...data,
    };
    mockInvoices.push(newInvoice);
    return HttpResponse.json(newInvoice, { status: 201 });
  }),

  http.put(`${baseUrl}/financial/invoices/:id/`, async ({ params, request }) => {
    const invoiceIndex = mockInvoices.findIndex(inv => inv.id === Number(params.id));
    if (invoiceIndex === -1) {
      return HttpResponse.json({ error: 'Invoice not found' }, { status: 404 });
    }
    
    const data = await request.json() as any;
    mockInvoices[invoiceIndex] = {
      ...mockInvoices[invoiceIndex],
      ...data,
      updated_at: new Date().toISOString(),
    };
    
    return HttpResponse.json(mockInvoices[invoiceIndex]);
  }),

  // Payments
  http.get(`${baseUrl}/financial/payments/`, ({ request }) => {
    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    const tenant = url.searchParams.get('tenant');
    
    let filtered = mockPayments;
    if (status) {
      filtered = filtered.filter(pay => pay.status === status);
    }
    if (tenant) {
      filtered = filtered.filter(pay => pay.tenant === Number(tenant));
    }

    return HttpResponse.json({
      count: filtered.length,
      results: filtered,
    });
  }),

  http.get(`${baseUrl}/financial/payments/:id/`, ({ params }) => {
    const payment = mockPayments.find(pay => pay.id === Number(params.id));
    if (!payment) {
      return HttpResponse.json({ error: 'Payment not found' }, { status: 404 });
    }
    return HttpResponse.json(payment);
  }),

  http.post(`${baseUrl}/financial/payments/`, async ({ request }) => {
    const data = await request.json() as any;
    const newPayment = {
      id: mockPayments.length + 1,
      status: 'processing',
      fees: 0,
      net_amount: data.amount,
      created_at: new Date().toISOString(),
      ...data,
    };
    mockPayments.push(newPayment);
    
    // Update invoice status
    if (data.invoice) {
      const invoiceIndex = mockInvoices.findIndex(inv => inv.id === data.invoice);
      if (invoiceIndex !== -1) {
        mockInvoices[invoiceIndex].status = 'paid';
        mockInvoices[invoiceIndex].payment_date = data.payment_date || new Date().toISOString().split('T')[0];
        mockInvoices[invoiceIndex].updated_at = new Date().toISOString();
      }
    }
    
    return HttpResponse.json(newPayment, { status: 201 });
  }),

  // Budgets
  http.get(`${baseUrl}/financial/budgets/`, ({ request }) => {
    const url = new URL(request.url);
    const property = url.searchParams.get('property');
    const year = url.searchParams.get('year');
    
    let filtered = mockBudgets;
    if (property) {
      filtered = filtered.filter(b => b.property === Number(property));
    }
    if (year) {
      filtered = filtered.filter(b => b.year === Number(year));
    }

    return HttpResponse.json({
      count: filtered.length,
      results: filtered,
    });
  }),

  http.get(`${baseUrl}/financial/budgets/:id/`, ({ params }) => {
    const budget = mockBudgets.find(b => b.id === Number(params.id));
    if (!budget) {
      return HttpResponse.json({ error: 'Budget not found' }, { status: 404 });
    }
    return HttpResponse.json(budget);
  }),

  http.post(`${baseUrl}/financial/budgets/`, async ({ request }) => {
    const data = await request.json() as any;
    const newBudget = {
      id: mockBudgets.length + 1,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      ...data,
    };
    mockBudgets.push(newBudget);
    return HttpResponse.json(newBudget, { status: 201 });
  }),

  http.put(`${baseUrl}/financial/budgets/:id/`, async ({ params, request }) => {
    const budgetIndex = mockBudgets.findIndex(b => b.id === Number(params.id));
    if (budgetIndex === -1) {
      return HttpResponse.json({ error: 'Budget not found' }, { status: 404 });
    }
    
    const data = await request.json() as any;
    mockBudgets[budgetIndex] = {
      ...mockBudgets[budgetIndex],
      ...data,
      updated_at: new Date().toISOString(),
    };
    
    return HttpResponse.json(mockBudgets[budgetIndex]);
  }),

  // Bank Accounts
  http.get(`${baseUrl}/financial/bank-accounts/`, () => {
    return HttpResponse.json({
      count: mockBankAccounts.length,
      results: mockBankAccounts,
    });
  }),

  http.get(`${baseUrl}/financial/bank-accounts/:id/`, ({ params }) => {
    const account = mockBankAccounts.find(acc => acc.id === Number(params.id));
    if (!account) {
      return HttpResponse.json({ error: 'Bank account not found' }, { status: 404 });
    }
    return HttpResponse.json(account);
  }),

  http.post(`${baseUrl}/financial/bank-accounts/`, async ({ request }) => {
    const data = await request.json() as any;
    const newAccount = {
      id: mockBankAccounts.length + 1,
      balance: 0,
      currency: 'USD',
      is_active: true,
      last_synced: new Date().toISOString(),
      ...data,
    };
    mockBankAccounts.push(newAccount);
    return HttpResponse.json(newAccount, { status: 201 });
  }),

  http.post(`${baseUrl}/financial/bank-accounts/:id/sync/`, ({ params }) => {
    const accountIndex = mockBankAccounts.findIndex(acc => acc.id === Number(params.id));
    if (accountIndex === -1) {
      return HttpResponse.json({ error: 'Bank account not found' }, { status: 404 });
    }
    
    mockBankAccounts[accountIndex].last_synced = new Date().toISOString();
    
    return HttpResponse.json({
      message: 'Account synced successfully',
      last_synced: mockBankAccounts[accountIndex].last_synced,
    });
  }),

  // Payment Processing
  http.post(`${baseUrl}/financial/payments/process/`, async ({ request }) => {
    const data = await request.json() as any;
    
    // Simulate payment processing
    const processedPayment = {
      id: `payment_${Date.now()}`,
      status: 'completed',
      amount: data.amount,
      fees: data.amount * 0.029, // 2.9% fee
      net_amount: data.amount * 0.971,
      transaction_id: `txn_${Date.now()}`,
      processed_at: new Date().toISOString(),
    };
    
    return HttpResponse.json(processedPayment, { status: 201 });
  }),

  // Financial Reports
  http.get(`${baseUrl}/financial/reports/`, ({ request }) => {
    const url = new URL(request.url);
    const type = url.searchParams.get('type');
    const period = url.searchParams.get('period');
    const property = url.searchParams.get('property');

    const totalIncome = mockTransactions
      .filter(t => t.type === 'income' && (!property || t.property === Number(property)))
      .reduce((sum, t) => sum + t.amount, 0);
    
    const totalExpenses = mockTransactions
      .filter(t => t.type === 'expense' && (!property || t.property === Number(property)))
      .reduce((sum, t) => sum + t.amount, 0);

    const baseReport = {
      total_income: totalIncome,
      total_expenses: totalExpenses,
      net_profit: totalIncome - totalExpenses,
      profit_margin: totalIncome > 0 ? ((totalIncome - totalExpenses) / totalIncome) * 100 : 0,
      period: period || 'current_month',
      generated_at: new Date().toISOString(),
    };

    if (type === 'income_statement') {
      return HttpResponse.json({
        ...baseReport,
        income_categories: {
          rent: mockTransactions.filter(t => t.type === 'income' && t.category === 'rent').reduce((sum, t) => sum + t.amount, 0),
          fees: mockTransactions.filter(t => t.type === 'income' && t.category === 'fees').reduce((sum, t) => sum + t.amount, 0),
          other: mockTransactions.filter(t => t.type === 'income' && !['rent', 'fees'].includes(t.category)).reduce((sum, t) => sum + t.amount, 0),
        },
        expense_categories: {
          maintenance: mockTransactions.filter(t => t.type === 'expense' && t.category === 'maintenance').reduce((sum, t) => sum + t.amount, 0),
          utilities: mockTransactions.filter(t => t.type === 'expense' && t.category === 'utilities').reduce((sum, t) => sum + t.amount, 0),
          insurance: mockTransactions.filter(t => t.type === 'expense' && t.category === 'insurance').reduce((sum, t) => sum + t.amount, 0),
          other: mockTransactions.filter(t => t.type === 'expense' && !['maintenance', 'utilities', 'insurance'].includes(t.category)).reduce((sum, t) => sum + t.amount, 0),
        },
      });
    }

    return HttpResponse.json(baseReport);
  }),

  http.get(`${baseUrl}/financial/reports/cash-flow/`, () => {
    const monthlyData = [];
    for (let i = 0; i < 12; i++) {
      const month = new Date();
      month.setMonth(month.getMonth() - i);
      const monthStr = month.toISOString().slice(0, 7);
      
      const income = Math.random() * 10000 + 15000;
      const expenses = Math.random() * 8000 + 8000;
      
      monthlyData.unshift({
        month: monthStr,
        income,
        expenses,
        net_cash_flow: income - expenses,
      });
    }
    
    return HttpResponse.json({
      monthly_data: monthlyData,
      summary: {
        total_income: monthlyData.reduce((sum, m) => sum + m.income, 0),
        total_expenses: monthlyData.reduce((sum, m) => sum + m.expenses, 0),
        average_monthly_income: monthlyData.reduce((sum, m) => sum + m.income, 0) / 12,
        average_monthly_expenses: monthlyData.reduce((sum, m) => sum + m.expenses, 0) / 12,
      },
    });
  }),

  // Recurring Transactions
  http.get(`${baseUrl}/financial/recurring/`, () => {
    const recurringTransactions = [
      {
        id: 1,
        type: 'income',
        category: 'rent',
        amount: 2200.00,
        description: 'Monthly rent collection',
        frequency: 'monthly',
        next_date: '2024-02-01',
        is_active: true,
      },
      {
        id: 2,
        type: 'expense',
        category: 'insurance',
        amount: 250.00,
        description: 'Property insurance premium',
        frequency: 'monthly',
        next_date: '2024-02-15',
        is_active: true,
      },
    ];
    
    return HttpResponse.json({
      count: recurringTransactions.length,
      results: recurringTransactions,
    });
  }),

  // Tax Reports
  http.get(`${baseUrl}/financial/reports/tax/`, ({ request }) => {
    const url = new URL(request.url);
    const year = url.searchParams.get('year') || '2024';
    
    return HttpResponse.json({
      year: Number(year),
      total_rental_income: 26400.00,
      deductible_expenses: {
        maintenance: 4200.00,
        utilities: 2400.00,
        insurance: 3000.00,
        property_taxes: 5500.00,
        depreciation: 8000.00,
        total: 23100.00,
      },
      net_rental_income: 3300.00,
      generated_at: new Date().toISOString(),
    });
  }),
];