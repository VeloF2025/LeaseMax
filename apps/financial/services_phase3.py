"""
Phase 3 Financial Services
Comprehensive financial management, payment processing, and treasury operations
"""

from decimal import Decimal, ROUND_HALF_UP
from datetime import datetime, timedelta
from typing import Dict, List, Optional, Tuple, Any
from django.db import transaction
from django.db.models import Q, Sum, Count, Avg
from django.utils import timezone
from django.core.exceptions import ValidationError
from django.contrib.auth import get_user_model
import logging
import hashlib
import requests
from apps.core.exceptions import BusinessRuleViolation

User = get_user_model()
logger = logging.getLogger(__name__)


# =============================================================================
# PAYMENT PROCESSING SERVICE
# =============================================================================

class PaymentProcessingService:
    """
    Handles payment processing with dual-control authorization and gateway integration.
    """
    
    def __init__(self):
        from apps.financial.models_phase3 import PaymentGateway, DualControlRule
        from apps.communications.services import NotificationOrchestrator
        self.gateway_service = PaymentGatewayService()
        self.audit_service = FinancialAuditService()
        self.notification_service = NotificationOrchestrator()
    
    @transaction.atomic
    def initiate_payment(self, payment_data: dict, initiator: User) -> 'Payment':
        """
        Initiate a payment with validation and dual-control checks.
        
        Args:
            payment_data: Payment details including amount, recipient, etc.
            initiator: User initiating the payment
            
        Returns:
            Payment instance
        """
        from apps.financial.models import Payment
        from apps.financial.models_phase3 import DualControlRule, PaymentApproval
        
        # Validate payment data
        self._validate_payment_data(payment_data)
        
        # Check daily limits
        if not self._check_daily_limits(payment_data['amount'], initiator):
            raise BusinessRuleViolation("Daily payment limit exceeded")
        
        # Create payment record
        payment = Payment.objects.create(
            tenant=initiator.tenant,
            amount=payment_data['amount'],
            currency=payment_data.get('currency', 'USD'),
            recipient_type=payment_data['recipient']['type'],
            recipient_id=payment_data['recipient']['id'],
            reference=payment_data.get('reference', ''),
            description=payment_data.get('description', ''),
            initiated_by=initiator,
            status='pending'
        )
        
        # Check dual-control requirements
        dual_control_rule = self._get_applicable_dual_control_rule(
            payment.amount,
            'payment',
            initiator.tenant
        )
        
        if dual_control_rule:
            payment.dual_control_required = True
            payment.save()
            
            # Create approval requests
            approvers = self._get_approvers(dual_control_rule, initiator)
            for approver in approvers[:dual_control_rule.required_approvals]:
                PaymentApproval.objects.create(
                    tenant=initiator.tenant,
                    payment=payment,
                    approver=approver,
                    expires_at=timezone.now() + timedelta(
                        hours=dual_control_rule.approval_timeout_hours
                    )
                )
            
            # Send notifications
            self._send_approval_notifications(payment, approvers)
        else:
            # Process immediately if no dual-control required
            self.process_payment(payment)
        
        # Create audit log
        self.audit_service.log_financial_operation(
            operation_type='payment',
            operation_id=str(payment.id),
            action='initiated',
            user=initiator,
            data={'amount': str(payment.amount), 'status': payment.status}
        )
        
        return payment
    
    @transaction.atomic
    def approve_payment(self, payment_id: str, approver: User, comments: str = '') -> 'Payment':
        """
        Approve a payment requiring dual-control.
        
        Args:
            payment_id: Payment ID to approve
            approver: User approving the payment
            comments: Optional approval comments
            
        Returns:
            Updated Payment instance
        """
        from apps.financial.models import Payment
        from apps.financial.models_phase3 import PaymentApproval
        
        payment = Payment.objects.select_for_update().get(id=payment_id)
        
        # Validate approval
        approval = PaymentApproval.objects.filter(
            payment=payment,
            approver=approver,
            status='pending'
        ).first()
        
        if not approval:
            raise ValidationError("No pending approval found for this user")
        
        if approval.expires_at < timezone.now():
            approval.status = 'expired'
            approval.save()
            raise ValidationError("Approval request has expired")
        
        # Record approval
        approval.approve(comments)
        
        # Check if all approvals complete
        pending_approvals = PaymentApproval.objects.filter(
            payment=payment,
            status='pending'
        ).count()
        
        if pending_approvals == 0:
            # All approvals complete, process payment
            self.process_payment(payment)
            
            # Notify initiator
            self.notification_service.send_notification(
                user_id=payment.initiated_by.id,
                notification={
                    'type': 'payment_approved',
                    'subject': 'Payment Approved',
                    'content': f'Your payment of {payment.amount} has been approved',
                    'priority': 'high'
                }
            )
        
        # Audit log
        self.audit_service.log_financial_operation(
            operation_type='payment',
            operation_id=str(payment.id),
            action='approved',
            user=approver,
            data={'comments': comments}
        )
        
        return payment
    
    def process_payment(self, payment: 'Payment') -> bool:
        """
        Process approved payment through payment gateway.
        
        Args:
            payment: Payment to process
            
        Returns:
            Success status
        """
        try:
            # Get payment gateway
            gateway = self.gateway_service.get_default_gateway(payment.tenant)
            
            # Process through gateway
            result = self.gateway_service.process_transaction(
                gateway,
                {
                    'amount': payment.amount,
                    'currency': payment.currency,
                    'reference': payment.reference,
                    'recipient': {
                        'type': payment.recipient_type,
                        'id': payment.recipient_id
                    }
                }
            )
            
            # Update payment status
            payment.status = 'completed' if result['success'] else 'failed'
            payment.gateway_reference = result.get('transaction_id', '')
            payment.processed_at = timezone.now()
            payment.save()
            
            # Create transaction record
            self._create_transaction_record(payment, result)
            
            return result['success']
            
        except Exception as e:
            logger.error(f"Payment processing failed: {e}")
            payment.status = 'failed'
            payment.error_message = str(e)
            payment.save()
            return False
    
    def _validate_payment_data(self, payment_data: dict):
        """Validate payment data structure and values."""
        required_fields = ['amount', 'recipient']
        for field in required_fields:
            if field not in payment_data:
                raise ValidationError(f"Missing required field: {field}")
        
        if payment_data['amount'] <= 0:
            raise ValidationError("Payment amount must be positive")
        
        if 'type' not in payment_data['recipient'] or 'id' not in payment_data['recipient']:
            raise ValidationError("Recipient must have type and id")
    
    def _check_daily_limits(self, amount: Decimal, user: User) -> bool:
        """Check if payment is within daily limits."""
        from apps.financial.models import Payment
        
        today_start = timezone.now().replace(hour=0, minute=0, second=0)
        today_total = Payment.objects.filter(
            initiated_by=user,
            created_at__gte=today_start,
            status__in=['pending', 'completed']
        ).aggregate(total=Sum('amount'))['total'] or 0
        
        # Get user's daily limit from settings
        daily_limit = getattr(user, 'daily_payment_limit', Decimal('50000'))
        
        return (today_total + amount) <= daily_limit
    
    def _get_applicable_dual_control_rule(self, amount: Decimal, operation_type: str, tenant) -> Optional['DualControlRule']:
        """Get applicable dual-control rule for the operation."""
        from apps.financial.models_phase3 import DualControlRule
        
        rules = DualControlRule.objects.filter(
            tenant=tenant,
            operation_type=operation_type,
            is_active=True
        ).order_by('-min_amount')
        
        for rule in rules:
            if rule.applies_to_amount(amount):
                return rule
        
        return None
    
    def _get_approvers(self, rule: 'DualControlRule', initiator: User) -> List[User]:
        """Get list of eligible approvers based on rule."""
        approvers = User.objects.filter(
            tenant=initiator.tenant,
            is_active=True
        )
        
        # Filter by roles if specified
        if rule.approver_roles:
            approvers = approvers.filter(role__in=rule.approver_roles)
        
        # Exclude initiator if required
        if rule.exclude_same_user:
            approvers = approvers.exclude(id=initiator.id)
        
        return list(approvers)
    
    def _send_approval_notifications(self, payment: 'Payment', approvers: List[User]):
        """Send notification to approvers."""
        for approver in approvers:
            self.notification_service.send_notification(
                user_id=approver.id,
                notification={
                    'type': 'payment_approval_required',
                    'subject': 'Payment Approval Required',
                    'content': f'A payment of {payment.amount} requires your approval',
                    'priority': 'high',
                    'action_url': f'/financial/payments/{payment.id}/approve'
                }
            )
    
    def _create_transaction_record(self, payment: 'Payment', result: dict):
        """Create transaction record for completed payment."""
        from apps.financial.models import Transaction
        
        Transaction.objects.create(
            tenant=payment.tenant,
            payment=payment,
            transaction_type='payment',
            amount=payment.amount,
            currency=payment.currency,
            status='completed' if result['success'] else 'failed',
            gateway_reference=result.get('transaction_id', ''),
            gateway_response=result,
            processed_at=timezone.now()
        )


# =============================================================================
# TREASURY MANAGEMENT SERVICE
# =============================================================================

class TreasuryManagementService:
    """
    Manages bank accounts, reconciliation, and treasury operations.
    """
    
    def __init__(self):
        self.bank_integration = BankIntegrationService()
        self.audit_service = FinancialAuditService()
    
    @transaction.atomic
    def create_bank_account(self, account_data: dict, created_by: User) -> 'BankAccount':
        """
        Create and configure a bank account.
        
        Args:
            account_data: Bank account details
            created_by: User creating the account
            
        Returns:
            BankAccount instance
        """
        from apps.financial.models_phase3 import BankAccount
        
        # Encrypt sensitive data
        account_data['account_number_encrypted'] = self._encrypt_account_number(
            account_data.pop('account_number')
        )
        account_data['routing_number_encrypted'] = self._encrypt_account_number(
            account_data.pop('routing_number')
        )
        
        # Create account
        account = BankAccount.objects.create(
            tenant=created_by.tenant,
            **account_data
        )
        
        # Set up integration if configured
        if account.integration_provider != 'manual':
            self.bank_integration.setup_account_integration(account)
        
        # Audit log
        self.audit_service.log_financial_operation(
            operation_type='bank_account',
            operation_id=str(account.id),
            action='created',
            user=created_by,
            data={'account_name': account.account_name}
        )
        
        return account
    
    def sync_account_balance(self, account: 'BankAccount') -> Dict[str, Any]:
        """
        Sync account balance with bank.
        
        Args:
            account: BankAccount to sync
            
        Returns:
            Sync results
        """
        if account.integration_provider == 'manual':
            raise ValidationError("Manual accounts cannot be synced automatically")
        
        # Get balance from bank
        result = self.bank_integration.get_account_balance(account)
        
        if result['success']:
            account.current_balance = result['balance']
            account.available_balance = result['available_balance']
            account.last_synced = timezone.now()
            account.save()
        
        return result
    
    @transaction.atomic
    def reconcile_transactions(
        self,
        account: 'BankAccount',
        start_date: datetime,
        end_date: datetime
    ) -> Dict[str, Any]:
        """
        Reconcile bank transactions with internal records.
        
        Args:
            account: Bank account to reconcile
            start_date: Reconciliation start date
            end_date: Reconciliation end date
            
        Returns:
            Reconciliation results
        """
        from apps.financial.models import Transaction
        
        # Fetch bank transactions
        bank_transactions = self.bank_integration.get_transactions(
            account,
            start_date,
            end_date
        )
        
        # Get internal transactions
        internal_transactions = Transaction.objects.filter(
            tenant=account.tenant,
            bank_account=account,
            processed_at__range=(start_date, end_date)
        )
        
        # Match transactions
        matches = []
        discrepancies = []
        unmatched_bank = list(bank_transactions)
        unmatched_internal = list(internal_transactions)
        
        for bank_txn in bank_transactions:
            for internal_txn in internal_transactions:
                if self._transactions_match(bank_txn, internal_txn):
                    matches.append({
                        'bank': bank_txn,
                        'internal': internal_txn
                    })
                    internal_txn.reconciled = True
                    internal_txn.bank_reference = bank_txn['reference']
                    internal_txn.save()
                    
                    unmatched_bank.remove(bank_txn)
                    unmatched_internal.remove(internal_txn)
                    break
        
        # Identify discrepancies
        for txn in unmatched_bank:
            discrepancies.append({
                'type': 'bank_only',
                'transaction': txn,
                'action_required': 'Review and import'
            })
        
        for txn in unmatched_internal:
            discrepancies.append({
                'type': 'internal_only',
                'transaction': txn,
                'action_required': 'Verify with bank'
            })
        
        # Create reconciliation report
        report = self._create_reconciliation_report(
            account,
            start_date,
            end_date,
            matches,
            discrepancies
        )
        
        return {
            'matched': len(matches),
            'discrepancies': len(discrepancies),
            'report_id': report.id,
            'details': {
                'matches': matches,
                'discrepancies': discrepancies
            }
        }
    
    def _encrypt_account_number(self, account_number: str) -> str:
        """Encrypt account number for storage."""
        from cryptography.fernet import Fernet
        from django.conf import settings
        
        key = settings.ENCRYPTION_KEY.encode()
        f = Fernet(key)
        return f.encrypt(account_number.encode()).decode()
    
    def _transactions_match(self, bank_txn: dict, internal_txn: 'Transaction') -> bool:
        """Check if bank and internal transactions match."""
        # Match by amount and date within tolerance
        amount_match = abs(Decimal(str(bank_txn['amount'])) - internal_txn.amount) < Decimal('0.01')
        
        date_match = abs(
            (bank_txn['date'] - internal_txn.processed_at).total_seconds()
        ) < 86400  # Within 24 hours
        
        # Check reference if available
        reference_match = True
        if bank_txn.get('reference') and internal_txn.gateway_reference:
            reference_match = bank_txn['reference'] == internal_txn.gateway_reference
        
        return amount_match and date_match and reference_match
    
    def _create_reconciliation_report(
        self,
        account: 'BankAccount',
        start_date: datetime,
        end_date: datetime,
        matches: List[Dict],
        discrepancies: List[Dict]
    ) -> 'ReconciliationReport':
        """Create reconciliation report record."""
        from apps.financial.models import ReconciliationReport
        
        return ReconciliationReport.objects.create(
            tenant=account.tenant,
            bank_account=account,
            period_start=start_date,
            period_end=end_date,
            matched_count=len(matches),
            discrepancy_count=len(discrepancies),
            matches=matches,
            discrepancies=discrepancies,
            reconciled_at=timezone.now()
        )


# =============================================================================
# COMMISSION CALCULATION SERVICE
# =============================================================================

class CommissionCalculationService:
    """
    Handles commission calculations, adjustments, and payouts.
    """
    
    def __init__(self):
        self.payment_service = PaymentProcessingService()
        self.audit_service = FinancialAuditService()
    
    @transaction.atomic
    def calculate_commission(
        self,
        deal: 'Deal',
        user: User,
        calculation_date: Optional[datetime] = None
    ) -> 'Commission':
        """
        Calculate commission for a deal.
        
        Args:
            deal: Deal to calculate commission for
            user: User earning the commission
            calculation_date: Date of calculation (defaults to now)
            
        Returns:
            Commission instance
        """
        from apps.financial.models_phase3 import Commission, CommissionStructure
        
        # Get applicable commission structure
        structure = self._get_applicable_structure(user, deal, calculation_date)
        if not structure:
            raise ValidationError(f"No commission structure found for {user}")
        
        # Calculate base commission
        commission_amount = structure.calculate_commission(deal.amount)
        
        # Apply volume bonus if applicable
        if self._eligible_for_volume_bonus(user, structure):
            bonus = deal.amount * (structure.volume_bonus_rate / 100)
            commission_amount += bonus
        
        # Handle splits
        splits = self._calculate_splits(deal, structure, commission_amount)
        
        # Create commission record
        commission = Commission.objects.create(
            tenant=user.tenant,
            user=user,
            structure=structure,
            deal=deal,
            deal_amount=deal.amount,
            commission_rate=structure.base_rate,
            commission_amount=commission_amount,
            final_amount=commission_amount,
            period_start=deal.closed_date,
            period_end=deal.closed_date,
            calculation_details={
                'base_rate': str(structure.base_rate),
                'volume_bonus': str(structure.volume_bonus_rate) if self._eligible_for_volume_bonus(user, structure) else '0',
                'splits': splits
            }
        )
        
        # Create split commissions
        for split in splits:
            Commission.objects.create(
                tenant=user.tenant,
                user=split['user'],
                structure=structure,
                deal=deal,
                deal_amount=deal.amount,
                commission_rate=split['rate'],
                commission_amount=split['amount'],
                final_amount=split['amount'],
                period_start=deal.closed_date,
                period_end=deal.closed_date,
                calculation_details={'split_from': user.id}
            )
        
        return commission
    
    def process_commission_payout(
        self,
        commissions: List['Commission'],
        payment_method: str = 'ach'
    ) -> Dict[str, Any]:
        """
        Process payout for approved commissions.
        
        Args:
            commissions: List of commissions to pay out
            payment_method: Payment method to use
            
        Returns:
            Payout results
        """
        from apps.financial.models import Payment
        
        results = {
            'successful': [],
            'failed': [],
            'total_amount': Decimal('0')
        }
        
        # Group commissions by user
        user_commissions = {}
        for commission in commissions:
            if commission.status != 'approved':
                continue
            
            if commission.user not in user_commissions:
                user_commissions[commission.user] = []
            user_commissions[commission.user].append(commission)
        
        # Process payouts
        for user, user_comms in user_commissions.items():
            total_amount = sum(c.final_amount for c in user_comms)
            
            # Create payment
            payment_data = {
                'amount': total_amount,
                'recipient': {
                    'type': 'user',
                    'id': user.id
                },
                'reference': f"COMM-{datetime.now().strftime('%Y%m%d')}-{user.id}",
                'description': f"Commission payout for {len(user_comms)} deals"
            }
            
            try:
                payment = self.payment_service.initiate_payment(
                    payment_data,
                    user  # Self-initiated for approved commissions
                )
                
                # Link commissions to payment
                for commission in user_comms:
                    commission.payment = payment
                    commission.status = 'paid'
                    commission.paid_at = timezone.now()
                    commission.save()
                
                results['successful'].append({
                    'user': user,
                    'amount': total_amount,
                    'payment_id': payment.id
                })
                results['total_amount'] += total_amount
                
            except Exception as e:
                logger.error(f"Commission payout failed for {user}: {e}")
                results['failed'].append({
                    'user': user,
                    'amount': total_amount,
                    'error': str(e)
                })
        
        return results
    
    def _get_applicable_structure(
        self,
        user: User,
        deal: 'Deal',
        calculation_date: Optional[datetime]
    ) -> Optional['CommissionStructure']:
        """Get applicable commission structure for user and deal."""
        from apps.financial.models_phase3 import CommissionStructure
        
        date = calculation_date or timezone.now().date()
        
        structures = CommissionStructure.objects.filter(
            tenant=user.tenant,
            role=user.role,
            is_active=True,
            effective_date__lte=date
        ).filter(
            Q(expiry_date__isnull=True) | Q(expiry_date__gte=date)
        )
        
        # Filter by deal type if specified
        for structure in structures:
            if not structure.eligible_deal_types or deal.type in structure.eligible_deal_types:
                if not structure.min_deal_size or deal.amount >= structure.min_deal_size:
                    return structure
        
        return None
    
    def _eligible_for_volume_bonus(self, user: User, structure: 'CommissionStructure') -> bool:
        """Check if user is eligible for volume bonus."""
        if not structure.volume_bonus_threshold:
            return False
        
        # Calculate total volume for current period
        from apps.deals.models import Deal
        
        current_month_start = timezone.now().replace(day=1, hour=0, minute=0, second=0)
        total_volume = Deal.objects.filter(
            tenant=user.tenant,
            owner=user,
            status='closed',
            closed_date__gte=current_month_start
        ).aggregate(total=Sum('amount'))['total'] or 0
        
        return total_volume >= structure.volume_bonus_threshold
    
    def _calculate_splits(
        self,
        deal: 'Deal',
        structure: 'CommissionStructure',
        total_amount: Decimal
    ) -> List[Dict[str, Any]]:
        """Calculate commission splits based on rules."""
        splits = []
        
        if not structure.split_rules:
            return splits
        
        # Example split rules implementation
        for rule in structure.split_rules.get('rules', []):
            if rule['type'] == 'manager':
                # Split with manager
                manager = deal.owner.manager
                if manager:
                    split_amount = total_amount * Decimal(str(rule['percentage'])) / 100
                    splits.append({
                        'user': manager,
                        'rate': rule['percentage'],
                        'amount': split_amount
                    })
        
        return splits


# =============================================================================
# SUPPORTING SERVICES
# =============================================================================

class PaymentGatewayService:
    """Manages payment gateway integrations."""
    
    def get_default_gateway(self, tenant) -> 'PaymentGateway':
        """Get default payment gateway for tenant."""
        from apps.financial.models import PaymentGateway
        
        gateway = PaymentGateway.objects.filter(
            tenant=tenant,
            is_default=True,
            is_active=True
        ).first()
        
        if not gateway:
            gateway = PaymentGateway.objects.filter(
                tenant=tenant,
                is_active=True
            ).first()
        
        if not gateway:
            raise ValidationError("No active payment gateway configured")
        
        return gateway
    
    def process_transaction(self, gateway: 'PaymentGateway', transaction_data: dict) -> Dict[str, Any]:
        """Process transaction through gateway."""
        # Gateway-specific implementation
        if gateway.name == 'stripe':
            return self._process_stripe_transaction(gateway, transaction_data)
        elif gateway.name == 'square':
            return self._process_square_transaction(gateway, transaction_data)
        else:
            raise NotImplementedError(f"Gateway {gateway.name} not implemented")
    
    def _process_stripe_transaction(self, gateway: 'PaymentGateway', data: dict) -> Dict[str, Any]:
        """Process Stripe transaction."""
        import stripe
        stripe.api_key = gateway.configuration.get('secret_key')
        
        try:
            charge = stripe.Charge.create(
                amount=int(data['amount'] * 100),  # Convert to cents
                currency=data['currency'].lower(),
                description=data.get('reference', ''),
                metadata={'reference': data.get('reference', '')}
            )
            
            return {
                'success': True,
                'transaction_id': charge.id,
                'status': charge.status,
                'response': charge
            }
        except stripe.error.StripeError as e:
            return {
                'success': False,
                'error': str(e),
                'response': None
            }
    
    def _process_square_transaction(self, gateway: 'PaymentGateway', data: dict) -> Dict[str, Any]:
        """Process Square transaction."""
        # Square implementation
        pass


class BankIntegrationService:
    """Handles bank account integrations."""
    
    def setup_account_integration(self, account: 'BankAccount'):
        """Set up bank account integration."""
        if account.integration_provider == 'plaid':
            self._setup_plaid_integration(account)
        elif account.integration_provider == 'yodlee':
            self._setup_yodlee_integration(account)
    
    def get_account_balance(self, account: 'BankAccount') -> Dict[str, Any]:
        """Get current account balance from bank."""
        if account.integration_provider == 'plaid':
            return self._get_plaid_balance(account)
        elif account.integration_provider == 'yodlee':
            return self._get_yodlee_balance(account)
        else:
            return {'success': False, 'error': 'Integration not supported'}
    
    def get_transactions(
        self,
        account: 'BankAccount',
        start_date: datetime,
        end_date: datetime
    ) -> List[Dict[str, Any]]:
        """Get transactions from bank."""
        if account.integration_provider == 'plaid':
            return self._get_plaid_transactions(account, start_date, end_date)
        elif account.integration_provider == 'yodlee':
            return self._get_yodlee_transactions(account, start_date, end_date)
        else:
            return []
    
    def _setup_plaid_integration(self, account: 'BankAccount'):
        """Set up Plaid integration."""
        # Plaid setup implementation
        pass
    
    def _get_plaid_balance(self, account: 'BankAccount') -> Dict[str, Any]:
        """Get balance from Plaid."""
        # Plaid balance implementation
        pass
    
    def _get_plaid_transactions(
        self,
        account: 'BankAccount',
        start_date: datetime,
        end_date: datetime
    ) -> List[Dict[str, Any]]:
        """Get transactions from Plaid."""
        # Plaid transactions implementation
        pass
    
    def _setup_yodlee_integration(self, account: 'BankAccount'):
        """Set up Yodlee integration."""
        # Yodlee setup implementation
        pass
    
    def _get_yodlee_balance(self, account: 'BankAccount') -> Dict[str, Any]:
        """Get balance from Yodlee."""
        # Yodlee balance implementation
        pass
    
    def _get_yodlee_transactions(
        self,
        account: 'BankAccount',
        start_date: datetime,
        end_date: datetime
    ) -> List[Dict[str, Any]]:
        """Get transactions from Yodlee."""
        # Yodlee transactions implementation
        pass


class FinancialAuditService:
    """Manages financial audit trails."""
    
    def log_financial_operation(
        self,
        operation_type: str,
        operation_id: str,
        action: str,
        user: User,
        data: Optional[Dict[str, Any]] = None
    ):
        """Log financial operation for audit trail."""
        from apps.financial.models_phase3 import FinancialAuditLog
        
        # Get request context if available
        from django.contrib.auth.models import AnonymousUser
        request = getattr(user, '_request', None)
        
        FinancialAuditLog.objects.create(
            tenant=user.tenant if not isinstance(user, AnonymousUser) else None,
            operation_type=operation_type,
            operation_id=operation_id,
            action=action,
            user=user if not isinstance(user, AnonymousUser) else None,
            ip_address=request.META.get('REMOTE_ADDR', '') if request else '',
            user_agent=request.META.get('HTTP_USER_AGENT', '') if request else '',
            session_id=request.session.session_key if request and hasattr(request, 'session') else '',
            metadata=data or {}
        )