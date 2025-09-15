"""
URL configuration for Financial Management module
"""

from django.urls import path, include
from rest_framework.routers import DefaultRouter

from apps.financial.views import (
    # Payment Processing
    PaymentGatewayViewSet, PaymentMethodViewSet, PaymentViewSet,
    TransactionViewSet, PaymentPlanViewSet, AutoPaymentViewSet,
    # Accounting
    ChartOfAccountsViewSet, GeneralLedgerViewSet, FinancialPeriodViewSet,
    AccountReconciliationViewSet,
    # Fee Management
    FeeViewSet, FeeRuleViewSet, FeeWaiverViewSet,
    # Billing and Invoicing
    InvoiceViewSet, StatementViewSet, BulkBillingViewSet,
    # Reporting
    FinancialReportViewSet,
    # Phase 3: Advanced Features
    PaymentRequestViewSet, TreasuryViewSet, CommissionViewSet
)

app_name = 'financial'

# Create router and register ViewSets
router = DefaultRouter()

# Payment Processing
router.register(r'gateways', PaymentGatewayViewSet, basename='gateway')
router.register(r'payment-methods', PaymentMethodViewSet, basename='payment-method')
router.register(r'payments', PaymentViewSet, basename='payment')
router.register(r'transactions', TransactionViewSet, basename='transaction')
router.register(r'payment-plans', PaymentPlanViewSet, basename='payment-plan')
router.register(r'auto-payments', AutoPaymentViewSet, basename='auto-payment')

# Accounting
router.register(r'chart-of-accounts', ChartOfAccountsViewSet, basename='chart-of-accounts')
router.register(r'ledger', GeneralLedgerViewSet, basename='ledger')
router.register(r'periods', FinancialPeriodViewSet, basename='period')
router.register(r'reconciliations', AccountReconciliationViewSet, basename='reconciliation')

# Fee Management
router.register(r'fees', FeeViewSet, basename='fee')
router.register(r'fee-rules', FeeRuleViewSet, basename='fee-rule')
router.register(r'fee-waivers', FeeWaiverViewSet, basename='fee-waiver')

# Billing and Invoicing
router.register(r'invoices', InvoiceViewSet, basename='invoice')
router.register(r'statements', StatementViewSet, basename='statement')
router.register(r'bulk-billing', BulkBillingViewSet, basename='bulk-billing')

# Reporting
router.register(r'reports', FinancialReportViewSet, basename='report')

# Phase 3: Advanced Financial Management
router.register(r'payment-requests', PaymentRequestViewSet, basename='payment-request')
router.register(r'treasury', TreasuryViewSet, basename='treasury')
router.register(r'commissions', CommissionViewSet, basename='commission')

urlpatterns = [
    path('', include(router.urls)),
]