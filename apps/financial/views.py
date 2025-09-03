"""
Views for Financial Management module
Provides comprehensive API endpoints for all financial operations
"""

from django.shortcuts import get_object_or_404
from django.db.models import Sum, Q
from django.utils import timezone
from decimal import Decimal
from datetime import date, timedelta
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.filters import OrderingFilter, SearchFilter

from apps.financial.models import (
    # Payment Processing
    PaymentGateway, PaymentMethod, Payment, Transaction,
    PaymentPlan, AutoPayment,
    # Accounting
    ChartOfAccounts, GeneralLedger, FinancialPeriod,
    AccountReconciliation,
    # Fee Management
    Fee, FeeRule, FeeWaiver,
    # Billing and Invoicing
    Invoice, InvoiceItem, Statement, BulkBilling
)

from apps.financial.serializers import (
    # Payment Processing
    PaymentGatewaySerializer, PaymentMethodSerializer, PaymentSerializer,
    TransactionSerializer, PaymentPlanSerializer, AutoPaymentSerializer,
    # Accounting
    ChartOfAccountsSerializer, GeneralLedgerSerializer, FinancialPeriodSerializer,
    AccountReconciliationSerializer,
    # Fee Management
    FeeSerializer, FeeRuleSerializer, FeeWaiverSerializer,
    # Billing and Invoicing
    InvoiceSerializer, InvoiceItemSerializer, StatementSerializer, BulkBillingSerializer,
    # Reporting
    RentRollReportSerializer, IncomeStatementSerializer, CashFlowReportSerializer,
    AccountsReceivableAgingSerializer, FinancialSummarySerializer
)


# =============================================================================
# PAYMENT PROCESSING VIEWS
# =============================================================================

class PaymentGatewayViewSet(viewsets.ModelViewSet):
    """ViewSet for PaymentGateway management."""
    
    serializer_class = PaymentGatewaySerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, OrderingFilter]
    filterset_fields = ['is_active', 'name']
    ordering_fields = ['name', 'created_at']
    ordering = ['name']
    
    def get_queryset(self):
        return PaymentGateway.objects.filter(tenant=self.request.tenant)
    
    @action(detail=True, methods=['post'])
    def set_default(self, request, pk=None):
        """Set gateway as default."""
        gateway = self.get_object()
        
        # Remove default from other gateways
        PaymentGateway.objects.filter(
            tenant=request.tenant,
            is_default=True
        ).update(is_default=False)
        
        # Set this one as default
        gateway.is_default = True
        gateway.save()
        
        return Response({'status': 'Default gateway updated'})
    
    @action(detail=True, methods=['post'])
    def calculate_fee(self, request, pk=None):
        """Calculate processing fee for given amount."""
        gateway = self.get_object()
        amount = Decimal(request.data.get('amount', '0'))
        
        if amount <= 0:
            return Response(
                {'error': 'Amount must be positive'}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        
        fee = gateway.calculate_fee(amount)
        
        return Response({
            'amount': amount,
            'fee': fee,
            'net_amount': amount - fee
        })


class PaymentMethodViewSet(viewsets.ModelViewSet):
    """ViewSet for PaymentMethod management."""
    
    serializer_class = PaymentMethodSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, OrderingFilter]
    filterset_fields = ['method_type', 'is_active', 'is_default']
    ordering_fields = ['created_at', 'method_type']
    ordering = ['-created_at']
    
    def get_queryset(self):
        return PaymentMethod.objects.filter(
            tenant=self.request.tenant,
            user=self.request.user
        )
    
    @action(detail=True, methods=['post'])
    def set_default(self, request, pk=None):
        """Set payment method as default."""
        payment_method = self.get_object()
        
        # Remove default from other methods for this user
        PaymentMethod.objects.filter(
            tenant=request.tenant,
            user=request.user,
            is_default=True
        ).update(is_default=False)
        
        # Set this one as default
        payment_method.is_default = True
        payment_method.save()
        
        return Response({'status': 'Default payment method updated'})
    
    @action(detail=True, methods=['post'])
    def verify(self, request, pk=None):
        """Verify payment method."""
        payment_method = self.get_object()
        
        # Payment method verification logic would go here
        # For now, just mark as verified
        payment_method.is_verified = True
        payment_method.save()
        
        return Response({'status': 'Payment method verified'})


class PaymentViewSet(viewsets.ModelViewSet):
    """ViewSet for Payment management."""
    
    serializer_class = PaymentSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, OrderingFilter, SearchFilter]
    filterset_fields = ['status', 'payment_type', 'payer']
    search_fields = ['payment_reference', 'description']
    ordering_fields = ['created_at', 'processed_at', 'amount']
    ordering = ['-created_at']
    
    def get_queryset(self):
        return Payment.objects.filter(tenant=self.request.tenant)
    
    @action(detail=True, methods=['post'])
    def process(self, request, pk=None):
        """Process a payment."""
        payment = self.get_object()
        
        try:
            success = payment.process_payment()
            if success:
                return Response({
                    'status': 'Payment processed successfully',
                    'payment_reference': payment.payment_reference
                })
            else:
                return Response(
                    {'error': 'Payment processing failed'},
                    status=status.HTTP_400_BAD_REQUEST
                )
        except Exception as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_400_BAD_REQUEST
            )
    
    @action(detail=True, methods=['post'])
    def refund(self, request, pk=None):
        """Refund a payment."""
        payment = self.get_object()
        amount = request.data.get('amount')
        reason = request.data.get('reason')
        
        try:
            refunded_amount = payment.refund(amount=amount, reason=reason)
            return Response({
                'status': 'Refund processed',
                'refunded_amount': refunded_amount,
                'remaining_balance': payment.refund_balance
            })
        except Exception as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_400_BAD_REQUEST
            )


class TransactionViewSet(viewsets.ReadOnlyModelViewSet):
    """ViewSet for Transaction viewing (read-only)."""
    
    serializer_class = TransactionSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, OrderingFilter]
    filterset_fields = ['status', 'transaction_type', 'gateway']
    ordering_fields = ['processed_at', 'amount']
    ordering = ['-processed_at']
    
    def get_queryset(self):
        return Transaction.objects.filter(tenant=self.request.tenant)


class PaymentPlanViewSet(viewsets.ModelViewSet):
    """ViewSet for PaymentPlan management."""
    
    serializer_class = PaymentPlanSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, OrderingFilter]
    filterset_fields = ['status', 'user', 'frequency']
    ordering_fields = ['created_at', 'start_date', 'total_amount']
    ordering = ['-created_at']
    
    def get_queryset(self):
        return PaymentPlan.objects.filter(tenant=self.request.tenant)
    
    @action(detail=True, methods=['get'])
    def installments(self, request, pk=None):
        """Get payment plan installments."""
        payment_plan = self.get_object()
        installments = payment_plan.generate_installments()
        
        return Response({
            'payment_plan': payment_plan.id,
            'installments': installments
        })
    
    @action(detail=True, methods=['post'])
    def record_payment(self, request, pk=None):
        """Record a payment against the plan."""
        payment_plan = self.get_object()
        amount = Decimal(request.data.get('amount', '0'))
        
        if amount <= 0:
            return Response(
                {'error': 'Amount must be positive'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        try:
            payment_plan.record_payment(amount)
            return Response({
                'status': 'Payment recorded',
                'remaining_balance': payment_plan.remaining_balance,
                'is_complete': payment_plan.is_complete
            })
        except Exception as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_400_BAD_REQUEST
            )


class AutoPaymentViewSet(viewsets.ModelViewSet):
    """ViewSet for AutoPayment management."""
    
    serializer_class = AutoPaymentSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, OrderingFilter]
    filterset_fields = ['is_active', 'frequency', 'user']
    ordering_fields = ['created_at', 'next_payment_date']
    ordering = ['-created_at']
    
    def get_queryset(self):
        return AutoPayment.objects.filter(tenant=self.request.tenant)
    
    @action(detail=True, methods=['post'])
    def process_payment(self, request, pk=None):
        """Process auto payment manually."""
        auto_payment = self.get_object()
        
        success, result = auto_payment.process_payment()
        
        if success:
            return Response({
                'status': 'Auto payment processed',
                'payment': result.payment_reference if hasattr(result, 'payment_reference') else None
            })
        else:
            return Response(
                {'error': result},
                status=status.HTTP_400_BAD_REQUEST
            )


# =============================================================================
# ACCOUNTING VIEWS
# =============================================================================

class ChartOfAccountsViewSet(viewsets.ModelViewSet):
    """ViewSet for ChartOfAccounts management."""
    
    serializer_class = ChartOfAccountsSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, OrderingFilter, SearchFilter]
    filterset_fields = ['account_type', 'is_active', 'parent_account']
    search_fields = ['account_code', 'account_name']
    ordering_fields = ['account_code', 'account_name', 'created_at']
    ordering = ['account_code']
    
    def get_queryset(self):
        return ChartOfAccounts.objects.filter(tenant=self.request.tenant)
    
    @action(detail=True, methods=['post'])
    def update_balance(self, request, pk=None):
        """Update account balance."""
        account = self.get_object()
        account.update_balance()
        
        return Response({
            'status': 'Balance updated',
            'current_balance': account.current_balance
        })
    
    @action(detail=True, methods=['get'])
    def balance_history(self, request, pk=None):
        """Get account balance history."""
        account = self.get_object()
        days = int(request.query_params.get('days', 30))
        
        # This would typically query historical balance data
        # For now, return current balance
        return Response({
            'account': account.id,
            'current_balance': account.current_balance,
            'as_of_date': timezone.now().date()
        })


class GeneralLedgerViewSet(viewsets.ModelViewSet):
    """ViewSet for GeneralLedger entries."""
    
    serializer_class = GeneralLedgerSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, OrderingFilter, SearchFilter]
    filterset_fields = ['account', 'reference_type', 'financial_period']
    search_fields = ['description', 'reference_id']
    ordering_fields = ['transaction_date', 'created_at']
    ordering = ['-transaction_date', '-created_at']
    
    def get_queryset(self):
        return GeneralLedger.objects.filter(tenant=self.request.tenant)


class FinancialPeriodViewSet(viewsets.ModelViewSet):
    """ViewSet for FinancialPeriod management."""
    
    serializer_class = FinancialPeriodSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, OrderingFilter]
    filterset_fields = ['status', 'period_type']
    ordering_fields = ['start_date', 'created_at']
    ordering = ['-start_date']
    
    def get_queryset(self):
        return FinancialPeriod.objects.filter(tenant=self.request.tenant)
    
    @action(detail=True, methods=['post'])
    def close_period(self, request, pk=None):
        """Close a financial period."""
        period = self.get_object()
        
        try:
            period.close_period(user=request.user)
            return Response({
                'status': 'Period closed',
                'total_revenue': period.total_revenue,
                'total_expenses': period.total_expenses,
                'net_income': period.net_income
            })
        except Exception as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_400_BAD_REQUEST
            )
    
    @action(detail=True, methods=['post'])
    def reopen_period(self, request, pk=None):
        """Reopen a financial period."""
        period = self.get_object()
        
        try:
            period.reopen_period()
            return Response({'status': 'Period reopened'})
        except Exception as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_400_BAD_REQUEST
            )


class AccountReconciliationViewSet(viewsets.ModelViewSet):
    """ViewSet for AccountReconciliation management."""
    
    serializer_class = AccountReconciliationSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, OrderingFilter]
    filterset_fields = ['status', 'account']
    ordering_fields = ['reconciliation_date', 'created_at']
    ordering = ['-reconciliation_date']
    
    def get_queryset(self):
        return AccountReconciliation.objects.filter(tenant=self.request.tenant)
    
    @action(detail=True, methods=['post'])
    def mark_reconciled(self, request, pk=None):
        """Mark reconciliation as complete."""
        reconciliation = self.get_object()
        
        try:
            reconciliation.mark_as_reconciled(user=request.user)
            return Response({
                'status': 'Reconciliation completed',
                'adjusted_balance': reconciliation.adjusted_book_balance
            })
        except Exception as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_400_BAD_REQUEST
            )


# =============================================================================
# FEE MANAGEMENT VIEWS
# =============================================================================

class FeeViewSet(viewsets.ModelViewSet):
    """ViewSet for Fee management."""
    
    serializer_class = FeeSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, OrderingFilter, SearchFilter]
    filterset_fields = ['fee_type', 'is_active', 'is_recurring']
    search_fields = ['fee_name', 'description']
    ordering_fields = ['fee_name', 'amount', 'created_at']
    ordering = ['fee_name']
    
    def get_queryset(self):
        return Fee.objects.filter(tenant=self.request.tenant)
    
    @action(detail=True, methods=['post'])
    def calculate_amount(self, request, pk=None):
        """Calculate fee amount with various options."""
        fee = self.get_object()
        
        # Get calculation parameters
        usage_quantity = request.data.get('usage_quantity')
        days_used = request.data.get('days_used')
        total_days = request.data.get('total_days')
        
        total_amount = fee.calculate_total_amount(
            usage_quantity=usage_quantity,
            days_used=days_used,
            total_days=total_days
        )
        
        return Response({
            'base_amount': fee.amount,
            'calculated_amount': total_amount,
            'includes_tax': fee.is_taxable
        })


class FeeRuleViewSet(viewsets.ModelViewSet):
    """ViewSet for FeeRule management."""
    
    serializer_class = FeeRuleSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, OrderingFilter, SearchFilter]
    filterset_fields = ['trigger_event', 'is_active']
    search_fields = ['rule_name', 'description']
    ordering_fields = ['priority', 'rule_name', 'created_at']
    ordering = ['-priority', 'rule_name']
    
    def get_queryset(self):
        return FeeRule.objects.filter(tenant=self.request.tenant)
    
    @action(detail=True, methods=['post'])
    def evaluate(self, request, pk=None):
        """Evaluate rule conditions."""
        rule = self.get_object()
        context_data = request.data.get('context', {})
        
        can_apply, reason = rule.can_apply(context_data)
        
        return Response({
            'can_apply': can_apply,
            'reason': reason,
            'conditions_met': rule.evaluate_conditions(context_data)
        })
    
    @action(detail=True, methods=['post'])
    def apply_rule(self, request, pk=None):
        """Apply fee rule."""
        rule = self.get_object()
        context_data = request.data.get('context', {})
        
        success, result = rule.apply_rule(context_data, user=request.user)
        
        if success:
            return Response({
                'status': 'Rule applied successfully',
                'result': result
            })
        else:
            return Response(
                {'error': result.get('error', 'Rule application failed')},
                status=status.HTTP_400_BAD_REQUEST
            )


class FeeWaiverViewSet(viewsets.ModelViewSet):
    """ViewSet for FeeWaiver management."""
    
    serializer_class = FeeWaiverSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, OrderingFilter]
    filterset_fields = ['status', 'waiver_type', 'fee', 'user']
    ordering_fields = ['created_at', 'approved_at']
    ordering = ['-created_at']
    
    def get_queryset(self):
        return FeeWaiver.objects.filter(tenant=self.request.tenant)
    
    @action(detail=True, methods=['post'])
    def approve(self, request, pk=None):
        """Approve fee waiver."""
        waiver = self.get_object()
        
        try:
            waiver.approve_waiver(authorized_by=request.user)
            return Response({'status': 'Waiver approved'})
        except Exception as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_400_BAD_REQUEST
            )
    
    @action(detail=True, methods=['post'])
    def reject(self, request, pk=None):
        """Reject fee waiver."""
        waiver = self.get_object()
        reason = request.data.get('reason')
        
        try:
            waiver.reject_waiver(reason=reason)
            return Response({'status': 'Waiver rejected'})
        except Exception as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_400_BAD_REQUEST
            )


# =============================================================================
# BILLING AND INVOICING VIEWS
# =============================================================================

class InvoiceViewSet(viewsets.ModelViewSet):
    """ViewSet for Invoice management."""
    
    serializer_class = InvoiceSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, OrderingFilter, SearchFilter]
    filterset_fields = ['status', 'customer']
    search_fields = ['invoice_number', 'bill_to_name']
    ordering_fields = ['invoice_date', 'due_date', 'total_amount']
    ordering = ['-invoice_date']
    
    def get_queryset(self):
        return Invoice.objects.filter(tenant=self.request.tenant)
    
    @action(detail=True, methods=['post'])
    def send(self, request, pk=None):
        """Send invoice to customer."""
        invoice = self.get_object()
        
        try:
            invoice.send_invoice()
            return Response({'status': 'Invoice sent'})
        except Exception as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_400_BAD_REQUEST
            )
    
    @action(detail=True, methods=['post'])
    def add_payment(self, request, pk=None):
        """Add payment to invoice."""
        invoice = self.get_object()
        amount = Decimal(request.data.get('amount', '0'))
        
        if amount <= 0:
            return Response(
                {'error': 'Amount must be positive'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        try:
            invoice.add_payment(amount)
            return Response({
                'status': 'Payment added',
                'balance_due': invoice.balance_due
            })
        except Exception as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_400_BAD_REQUEST
            )
    
    @action(detail=False, methods=['get'])
    def overdue(self, request):
        """Get overdue invoices."""
        overdue_invoices = self.get_queryset().filter(
            due_date__lt=timezone.now().date(),
            status__in=['sent', 'partial']
        )
        
        serializer = self.get_serializer(overdue_invoices, many=True)
        return Response(serializer.data)


class StatementViewSet(viewsets.ModelViewSet):
    """ViewSet for Statement management."""
    
    serializer_class = StatementSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, OrderingFilter]
    filterset_fields = ['customer', 'is_sent']
    ordering_fields = ['statement_date', 'created_at']
    ordering = ['-statement_date']
    
    def get_queryset(self):
        return Statement.objects.filter(tenant=self.request.tenant)
    
    @action(detail=True, methods=['post'])
    def send(self, request, pk=None):
        """Send statement to customer."""
        statement = self.get_object()
        statement.send_statement()
        
        return Response({'status': 'Statement sent'})


class BulkBillingViewSet(viewsets.ModelViewSet):
    """ViewSet for BulkBilling management."""
    
    serializer_class = BulkBillingSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, OrderingFilter]
    filterset_fields = ['status']
    ordering_fields = ['created_at', 'billing_date']
    ordering = ['-created_at']
    
    def get_queryset(self):
        return BulkBilling.objects.filter(tenant=self.request.tenant)
    
    @action(detail=True, methods=['post'])
    def execute(self, request, pk=None):
        """Execute bulk billing operation."""
        bulk_billing = self.get_object()
        
        try:
            bulk_billing.execute_billing()
            return Response({'status': 'Bulk billing started'})
        except Exception as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_400_BAD_REQUEST
            )


# =============================================================================
# FINANCIAL REPORTING VIEWS
# =============================================================================

class FinancialReportViewSet(viewsets.ViewSet):
    """ViewSet for financial reporting."""
    
    permission_classes = [IsAuthenticated]
    
    @action(detail=False, methods=['get'])
    def summary(self, request):
        """Get financial summary dashboard."""
        # This would implement comprehensive financial dashboard
        # For now, return basic summary
        
        today = timezone.now().date()
        current_month_start = today.replace(day=1)
        
        summary_data = {
            'total_revenue': Decimal('0.00'),
            'total_expenses': Decimal('0.00'),
            'net_income': Decimal('0.00'),
            'accounts_receivable': Decimal('0.00'),
            'cash_balance': Decimal('0.00'),
            'outstanding_invoices_count': 0,
            'overdue_invoices_count': 0,
            'pending_payments_count': 0,
            'collection_rate': Decimal('0.00'),
            'recent_payments': [],
            'recent_invoices': [],
            'revenue_trend': [],
            'expense_trend': []
        }
        
        serializer = FinancialSummarySerializer(summary_data)
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'])
    def rent_roll(self, request):
        """Generate rent roll report."""
        # This would implement rent roll report logic
        rent_roll_data = []
        
        serializer = RentRollReportSerializer(rent_roll_data, many=True)
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'])
    def income_statement(self, request):
        """Generate income statement."""
        # This would implement income statement logic
        income_data = {
            'period_name': 'Current Month',
            'start_date': timezone.now().date().replace(day=1),
            'end_date': timezone.now().date(),
            'total_revenue': Decimal('0.00'),
            'total_expenses': Decimal('0.00'),
            'net_income': Decimal('0.00'),
            'revenue_breakdown': {},
            'expense_breakdown': {}
        }
        
        serializer = IncomeStatementSerializer(income_data)
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'])
    def cash_flow(self, request):
        """Generate cash flow report."""
        # This would implement cash flow report logic
        cash_flow_data = {
            'period_name': 'Current Month',
            'start_date': timezone.now().date().replace(day=1),
            'end_date': timezone.now().date(),
            'opening_balance': Decimal('0.00'),
            'cash_inflows': Decimal('0.00'),
            'cash_outflows': Decimal('0.00'),
            'net_cash_flow': Decimal('0.00'),
            'closing_balance': Decimal('0.00'),
            'inflow_breakdown': {},
            'outflow_breakdown': {}
        }
        
        serializer = CashFlowReportSerializer(cash_flow_data)
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'])
    def ar_aging(self, request):
        """Generate accounts receivable aging report."""
        # This would implement AR aging logic
        ar_data = []
        
        serializer = AccountsReceivableAgingSerializer(ar_data, many=True)
        return Response(serializer.data)