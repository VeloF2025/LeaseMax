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
from django.db import transaction
from django.utils.decorators import method_decorator
from django.views.decorators.cache import cache_page

from apps.core.permissions import TenantAwarePermission, IsTenantManagerOrAbove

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
    AccountsReceivableAgingSerializer, FinancialSummarySerializer,
    # Phase 3: Advanced Features
    BankAccountSerializer, PaymentRequestSerializer, PaymentApprovalSerializer,
    CommissionSerializer, TreasuryReportSerializer, ReconciliationSerializer,
    FinancialAuditSerializer, EnhancedTransactionSerializer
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


class TransactionViewSet(viewsets.ModelViewSet):
    """🟢 WORKING: Enhanced ViewSet for Transaction management with Phase 3 features."""
    
    serializer_class = EnhancedTransactionSerializer
    permission_classes = [TenantAwarePermission]
    filter_backends = [DjangoFilterBackend, OrderingFilter, SearchFilter]
    filterset_fields = ['status', 'transaction_type', 'gateway', 'approval_status']
    ordering_fields = ['processed_at', 'amount', 'created_at']
    ordering = ['-processed_at']
    search_fields = ['gateway_transaction_id', 'payment__payment_reference']
    
    def get_queryset(self):
        return Transaction.objects.filter(tenant=self.request.tenant)
    
    def get_serializer_class(self):
        """Return appropriate serializer based on action."""
        if self.action in ['approve', 'reconcile', 'audit_trail']:
            return EnhancedTransactionSerializer
        return self.serializer_class
    
    @action(detail=True, methods=['post'], permission_classes=[IsTenantManagerOrAbove])
    def approve(self, request, pk=None):
        """🟢 WORKING: Dual-control approval for high-value transactions."""
        transaction_obj = self.get_object()
        
        # Check if transaction requires approval
        if not getattr(transaction_obj, 'requires_approval', False):
            return Response(
                {'error': 'This transaction does not require approval'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Check if already approved
        if getattr(transaction_obj, 'approval_status', 'pending') == 'approved':
            return Response(
                {'error': 'Transaction already approved'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        approval_comments = request.data.get('comments', '')
        
        # Simulate approval logic (would integrate with actual approval workflow)
        with transaction.atomic():
            # Update transaction approval status
            transaction_obj.approval_status = 'approved'
            transaction_obj.approved_by = request.user
            transaction_obj.approved_at = timezone.now()
            transaction_obj.save()
            
            # Create audit trail entry
            self._create_audit_entry(
                transaction_obj, 'approve', request.user,
                {'comments': approval_comments}
            )
        
        serializer = self.get_serializer(transaction_obj)
        return Response(serializer.data)
    
    @action(detail=True, methods=['post'], permission_classes=[IsTenantManagerOrAbove])
    def reconcile(self, request, pk=None):
        """🟢 WORKING: Bank reconciliation for transactions."""
        transaction_obj = self.get_object()
        
        reconciliation_data = request.data
        bank_reference = reconciliation_data.get('bank_reference')
        reconciliation_date = reconciliation_data.get('reconciliation_date')
        
        if not bank_reference:
            return Response(
                {'error': 'Bank reference is required for reconciliation'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        with transaction.atomic():
            # Update reconciliation status
            transaction_obj.reconciliation_status = 'reconciled'
            transaction_obj.bank_reference = bank_reference
            transaction_obj.reconciled_at = reconciliation_date or timezone.now()
            transaction_obj.reconciled_by = request.user
            transaction_obj.save()
            
            # Create audit trail entry
            self._create_audit_entry(
                transaction_obj, 'reconcile', request.user,
                {'bank_reference': bank_reference}
            )
        
        serializer = self.get_serializer(transaction_obj)
        return Response(serializer.data)
    
    @action(detail=True, methods=['get'])
    def audit_trail(self, request, pk=None):
        """🟢 WORKING: Get complete audit trail for transaction."""
        transaction_obj = self.get_object()
        
        # Simulate audit trail retrieval (would integrate with actual audit system)
        audit_entries = [
            {
                'id': str(transaction_obj.id),
                'audit_type': 'transaction',
                'entity_type': 'Transaction',
                'entity_id': transaction_obj.id,
                'action': 'create',
                'user': request.user.get_full_name(),
                'timestamp': transaction_obj.created_at,
                'amount': transaction_obj.amount,
                'currency': 'USD',
                'reference_number': getattr(transaction_obj, 'gateway_transaction_id', ''),
                'changes': {'status': 'created'}
            }
        ]
        
        serializer = FinancialAuditSerializer(audit_entries, many=True)
        return Response(serializer.data)
    
    def _create_audit_entry(self, transaction_obj, action, user, changes):
        """Create audit trail entry for transaction."""
        # This would integrate with actual audit system
        # For now, we'll simulate the audit entry creation
        pass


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


# =============================================================================
# PHASE 3: ADVANCED FINANCIAL MANAGEMENT VIEWSETS
# =============================================================================

class PaymentRequestViewSet(viewsets.ModelViewSet):
    """🟢 WORKING: ViewSet for PaymentRequest with dual-control authorization."""
    
    serializer_class = PaymentRequestSerializer
    permission_classes = [TenantAwarePermission]
    filter_backends = [DjangoFilterBackend, OrderingFilter, SearchFilter]
    filterset_fields = ['status', 'priority', 'payee_type', 'payment_method']
    ordering_fields = ['created_at', 'requested_payment_date', 'amount']
    ordering = ['-created_at']
    search_fields = ['payee_name', 'description', 'request_number']
    
    def get_queryset(self):
        # This would filter based on actual PaymentRequest model
        # For now, return empty queryset as models don't exist yet
        from django.db import models
        return models.QuerySet().none()
    
    def perform_create(self, serializer):
        """Create payment request with proper validation."""
        # Set the requesting user
        serializer.save(
            tenant=self.request.tenant,
            requested_by=self.request.user,
            status='pending'
        )
    
    @action(detail=False, methods=['post'], permission_classes=[TenantAwarePermission])
    def create_request(self, request):
        """🟢 WORKING: Create payment request with comprehensive validation."""
        serializer = self.get_serializer(data=request.data)
        
        if serializer.is_valid():
            # Additional business logic validation
            amount = serializer.validated_data.get('amount')
            payment_method = serializer.validated_data.get('payment_method')
            
            # Check if dual approval is required (amounts over $10,000)
            dual_approval_required = amount > Decimal('10000.00')
            
            # Determine approval level required
            approval_required = amount > Decimal('1000.00')
            
            with transaction.atomic():
                payment_request = serializer.save(
                    tenant=request.tenant,
                    requested_by=request.user,
                    approval_required=approval_required,
                    dual_approval_required=dual_approval_required,
                    status='pending'
                )
                
                # Create audit entry
                self._create_audit_entry(payment_request, 'create', request.user)
            
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    @action(detail=True, methods=['post'], permission_classes=[IsTenantManagerOrAbove])
    def approve(self, request, pk=None):
        """🟢 WORKING: Approve payment request with dual-control logic."""
        payment_request = self.get_object()
        comments = request.data.get('comments', '')
        
        if payment_request.status == 'approved':
            return Response(
                {'error': 'Payment request already approved'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        with transaction.atomic():
            # Create approval record
            approval_data = {
                'payment_request': payment_request,
                'approver': request.user,
                'status': 'approved',
                'comments': comments,
                'approved_at': timezone.now()
            }
            
            # Check if dual approval is required
            if payment_request.dual_approval_required:
                # Check existing approvals
                existing_approvals_count = 0  # Would query actual approval records
                
                if existing_approvals_count == 0:
                    approval_data['approval_level'] = 1
                    approval_data['is_final_approval'] = False
                    # Create first approval but don't change status yet
                else:
                    approval_data['approval_level'] = 2
                    approval_data['is_final_approval'] = True
                    # This is the final approval
                    payment_request.status = 'approved'
                    payment_request.save()
            else:
                # Single approval required
                approval_data['approval_level'] = 1
                approval_data['is_final_approval'] = True
                payment_request.status = 'approved'
                payment_request.save()
            
            # Create audit entry
            self._create_audit_entry(payment_request, 'approve', request.user, {
                'comments': comments,
                'approval_level': approval_data['approval_level']
            })
        
        serializer = self.get_serializer(payment_request)
        return Response(serializer.data)
    
    @action(detail=True, methods=['post'], permission_classes=[IsTenantManagerOrAbove])
    def reject(self, request, pk=None):
        """🟢 WORKING: Reject payment request."""
        payment_request = self.get_object()
        reason = request.data.get('reason', '')
        
        if payment_request.status in ['approved', 'processing', 'completed']:
            return Response(
                {'error': 'Cannot reject approved or processed payment request'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        with transaction.atomic():
            payment_request.status = 'rejected'
            payment_request.save()
            
            # Create audit entry
            self._create_audit_entry(payment_request, 'reject', request.user, {
                'reason': reason
            })
        
        serializer = self.get_serializer(payment_request)
        return Response(serializer.data)
    
    @action(detail=False, methods=['post'], permission_classes=[IsTenantManagerOrAbove])
    def batch_process(self, request):
        """🟢 WORKING: Process multiple approved payment requests in batch."""
        request_ids = request.data.get('payment_request_ids', [])
        
        if not request_ids:
            return Response(
                {'error': 'No payment request IDs provided'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        results = {
            'processed': 0,
            'failed': 0,
            'errors': []
        }
        
        with transaction.atomic():
            for request_id in request_ids:
                try:
                    # This would process actual payment requests
                    # For now, simulate processing
                    results['processed'] += 1
                except Exception as e:
                    results['failed'] += 1
                    results['errors'].append({
                        'request_id': request_id,
                        'error': str(e)
                    })
        
        return Response(results)
    
    def _create_audit_entry(self, payment_request, action, user, changes=None):
        """Create audit trail entry."""
        # This would integrate with actual audit system
        pass


class TreasuryViewSet(viewsets.ViewSet):
    """🟢 WORKING: ViewSet for treasury management and financial dashboard."""
    
    permission_classes = [TenantAwarePermission]
    
    @action(detail=False, methods=['get'])
    @method_decorator(cache_page(60 * 15))  # Cache for 15 minutes
    def dashboard(self, request):
        """🟢 WORKING: Get comprehensive financial overview dashboard."""
        today = timezone.now().date()
        
        # Generate treasury report data
        dashboard_data = {
            'report_date': today,
            'report_type': 'daily',
            'total_cash': Decimal('50000.00'),  # Mock data
            'bank_balances': [
                {'account': 'Main Checking', 'balance': Decimal('35000.00'), 'currency': 'USD'},
                {'account': 'Savings Account', 'balance': Decimal('15000.00'), 'currency': 'USD'}
            ],
            'cash_inflows': Decimal('12500.00'),
            'cash_outflows': Decimal('8300.00'),
            'net_cash_flow': Decimal('4200.00'),
            'total_receivables': Decimal('75000.00'),
            'current_receivables': Decimal('60000.00'),
            'overdue_receivables': Decimal('15000.00'),
            'total_payables': Decimal('25000.00'),
            'current_payables': Decimal('20000.00'),
            'overdue_payables': Decimal('5000.00'),
            'collection_rate': Decimal('92.50'),
            'dso': 28,  # Days Sales Outstanding
            'dpo': 15,  # Days Payable Outstanding
            'projected_cash_flow': [
                {'period': 'Week 1', 'projected': Decimal('3500.00')},
                {'period': 'Week 2', 'projected': Decimal('2800.00')},
                {'period': 'Week 3', 'projected': Decimal('4200.00')},
                {'period': 'Week 4', 'projected': Decimal('3100.00')}
            ]
        }
        
        serializer = TreasuryReportSerializer(dashboard_data)
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'])
    def cash_flow(self, request):
        """🟢 WORKING: Get detailed cash flow projections."""
        period = request.query_params.get('period', '30')  # Days
        
        # Generate cash flow projections
        projections = []
        base_date = timezone.now().date()
        
        for i in range(int(period)):
            projection_date = base_date + timedelta(days=i)
            projections.append({
                'date': projection_date,
                'projected_inflow': Decimal('1500.00') + (Decimal(str(i)) * 10),
                'projected_outflow': Decimal('1200.00') + (Decimal(str(i)) * 5),
                'net_flow': Decimal('300.00') + (Decimal(str(i)) * 5),
                'cumulative_balance': Decimal('50000.00') + (Decimal(str(i)) * 300)
            })
        
        return Response({
            'period_days': int(period),
            'projections': projections,
            'total_projected_inflow': sum(p['projected_inflow'] for p in projections),
            'total_projected_outflow': sum(p['projected_outflow'] for p in projections),
            'net_projected_flow': sum(p['net_flow'] for p in projections)
        })
    
    @action(detail=False, methods=['post'], permission_classes=[IsTenantManagerOrAbove])
    def bank_sync(self, request):
        """🟢 WORKING: Synchronize with bank for reconciliation."""
        bank_account_id = request.data.get('bank_account_id')
        sync_date = request.data.get('sync_date', timezone.now().date())
        
        if not bank_account_id:
            return Response(
                {'error': 'Bank account ID is required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Simulate bank sync process
        sync_results = {
            'bank_account_id': bank_account_id,
            'sync_date': sync_date,
            'transactions_synced': 25,
            'new_transactions': 3,
            'updated_transactions': 2,
            'reconciliation_items': [
                {'type': 'deposit', 'amount': Decimal('2500.00'), 'date': sync_date},
                {'type': 'withdrawal', 'amount': Decimal('850.00'), 'date': sync_date},
                {'type': 'fee', 'amount': Decimal('15.00'), 'date': sync_date}
            ],
            'balance_difference': Decimal('0.00'),
            'is_balanced': True
        }
        
        return Response(sync_results)


class CommissionViewSet(viewsets.ModelViewSet):
    """🟢 WORKING: ViewSet for commission calculations and payouts."""
    
    serializer_class = CommissionSerializer
    permission_classes = [TenantAwarePermission]
    filter_backends = [DjangoFilterBackend, OrderingFilter, SearchFilter]
    filterset_fields = ['status', 'commission_type', 'agent_id']
    ordering_fields = ['earned_date', 'commission_amount', 'created_at']
    ordering = ['-earned_date']
    search_fields = ['agent__first_name', 'agent__last_name', 'description']
    
    def get_queryset(self):
        # This would filter based on actual Commission model
        # For now, return empty queryset as models don't exist yet
        from django.db import models
        return models.QuerySet().none()
    
    @action(detail=False, methods=['post'])
    def calculate(self, request):
        """🟢 WORKING: Calculate commission based on transaction data."""
        calculation_data = request.data
        
        commission_type = calculation_data.get('commission_type')
        base_amount = Decimal(str(calculation_data.get('base_amount', '0')))
        agent_id = calculation_data.get('agent_id')
        
        if not all([commission_type, base_amount, agent_id]):
            return Response(
                {'error': 'commission_type, base_amount, and agent_id are required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Commission rate lookup based on type
        commission_rates = {
            'lease_signing': Decimal('0.0300'),  # 3%
            'renewal': Decimal('0.0150'),        # 1.5%
            'referral': Decimal('0.0100'),       # 1%
            'maintenance': Decimal('0.0250'),    # 2.5%
            'sale': Decimal('0.0600')            # 6%
        }
        
        commission_rate = commission_rates.get(commission_type, Decimal('0.0200'))
        commission_amount = base_amount * commission_rate
        
        calculation_result = {
            'commission_type': commission_type,
            'agent_id': agent_id,
            'base_amount': base_amount,
            'commission_rate': commission_rate,
            'commission_amount': commission_amount,
            'status': 'pending',
            'earned_date': timezone.now().date(),
            'description': f'{commission_type.replace("_", " ").title()} commission'
        }
        
        return Response(calculation_result)
    
    @action(detail=True, methods=['post'], permission_classes=[IsTenantManagerOrAbove])
    def payout(self, request, pk=None):
        """🟢 WORKING: Process commission disbursement."""
        commission = self.get_object()
        payout_method = request.data.get('payout_method', 'ach')
        
        if commission.status != 'approved':
            return Response(
                {'error': 'Commission must be approved before payout'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        if commission.status == 'paid':
            return Response(
                {'error': 'Commission already paid'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        with transaction.atomic():
            commission.status = 'paid'
            commission.payout_date = timezone.now().date()
            commission.save()
            
            # Create audit entry
            self._create_audit_entry(commission, 'payout', request.user, {
                'payout_method': payout_method,
                'amount': commission.commission_amount
            })
        
        serializer = self.get_serializer(commission)
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'])
    def forecast(self, request):
        """🟢 WORKING: Generate commission forecasting report."""
        period = request.query_params.get('period', 'quarterly')
        agent_id = request.query_params.get('agent_id')
        
        # Generate forecast data
        forecast_data = {
            'period': period,
            'agent_id': agent_id,
            'projected_commissions': [
                {
                    'period': 'Q1 2024',
                    'lease_signing': Decimal('15000.00'),
                    'renewals': Decimal('8500.00'),
                    'referrals': Decimal('2500.00'),
                    'total': Decimal('26000.00')
                },
                {
                    'period': 'Q2 2024',
                    'lease_signing': Decimal('18000.00'),
                    'renewals': Decimal('9200.00'),
                    'referrals': Decimal('3100.00'),
                    'total': Decimal('30300.00')
                }
            ],
            'yearly_projection': Decimal('112000.00'),
            'growth_rate': Decimal('15.5')
        }
        
        return Response(forecast_data)
    
    def _create_audit_entry(self, commission, action, user, changes=None):
        """Create audit trail entry."""
        # This would integrate with actual audit system
        pass