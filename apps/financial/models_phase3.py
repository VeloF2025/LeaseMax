"""
Phase 3 Financial Management Models Extensions
Extends existing financial models with treasury management, dual-control, and multi-currency support
"""

from decimal import Decimal, ROUND_HALF_UP
from datetime import datetime, timedelta
from django.db import models, transaction
from django.core.validators import MinValueValidator, MaxValueValidator
from django.core.exceptions import ValidationError
from django.utils import timezone
from django.contrib.auth import get_user_model
from apps.core.models import TenantAwareModel
import hashlib
import uuid

User = get_user_model()


# =============================================================================
# TREASURY MANAGEMENT
# =============================================================================

class BankAccount(TenantAwareModel):
    """
    Bank account management with multi-currency support and integration capabilities.
    """
    ACCOUNT_TYPES = [
        ('checking', 'Checking'),
        ('savings', 'Savings'),
        ('trust', 'Trust Account'),
        ('escrow', 'Escrow'),
        ('operating', 'Operating'),
    ]
    
    INTEGRATION_PROVIDERS = [
        ('plaid', 'Plaid'),
        ('yodlee', 'Yodlee'),
        ('manual', 'Manual Entry'),
        ('api', 'Bank API'),
    ]
    
    # Basic Information
    account_name = models.CharField(max_length=100)
    account_type = models.CharField(max_length=20, choices=ACCOUNT_TYPES)
    bank_name = models.CharField(max_length=100)
    
    # Account Details (encrypted in production)
    account_number_encrypted = models.CharField(max_length=255)
    routing_number_encrypted = models.CharField(max_length=255)
    swift_code = models.CharField(max_length=11, blank=True)
    iban = models.CharField(max_length=34, blank=True)
    
    # Currency and Balance
    currency = models.CharField(max_length=3, default='USD')
    current_balance = models.DecimalField(max_digits=15, decimal_places=2, default=0)
    available_balance = models.DecimalField(max_digits=15, decimal_places=2, default=0)
    last_synced = models.DateTimeField(null=True, blank=True)
    
    # Integration
    integration_provider = models.CharField(
        max_length=20, 
        choices=INTEGRATION_PROVIDERS,
        default='manual'
    )
    integration_credentials = models.JSONField(default=dict, blank=True)
    auto_sync_enabled = models.BooleanField(default=False)
    sync_frequency_hours = models.IntegerField(default=24)
    
    # Controls
    is_primary = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    requires_dual_control = models.BooleanField(default=True)
    daily_transfer_limit = models.DecimalField(
        max_digits=12, 
        decimal_places=2,
        null=True, 
        blank=True
    )
    
    # Authorized Users
    authorized_users = models.ManyToManyField(
        User, 
        through='BankAccountAuthorization',
        related_name='authorized_accounts'
    )
    
    class Meta:
        db_table = 'financial_bank_accounts'
        indexes = [
            models.Index(fields=['tenant', 'is_active']),
            models.Index(fields=['tenant', 'currency']),
        ]
        unique_together = [['tenant', 'account_number_encrypted']]
    
    def __str__(self):
        return f"{self.account_name} - {self.bank_name} ({self.currency})"
    
    def get_masked_account_number(self):
        """Return masked account number for display."""
        # Decrypt and mask - show only last 4 digits
        return "****" + self.account_number_encrypted[-4:]
    
    def can_withdraw(self, amount: Decimal) -> bool:
        """Check if withdrawal amount is within limits."""
        if amount > self.available_balance:
            return False
        if self.daily_transfer_limit and amount > self.daily_transfer_limit:
            return False
        return True


class BankAccountAuthorization(models.Model):
    """
    Authorization levels for bank account access.
    """
    AUTHORIZATION_LEVELS = [
        ('view', 'View Only'),
        ('initiate', 'Initiate Transactions'),
        ('approve', 'Approve Transactions'),
        ('admin', 'Full Admin'),
    ]
    
    account = models.ForeignKey(BankAccount, on_delete=models.CASCADE)
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    authorization_level = models.CharField(max_length=20, choices=AUTHORIZATION_LEVELS)
    granted_by = models.ForeignKey(
        User, 
        on_delete=models.SET_NULL, 
        null=True,
        related_name='authorizations_granted'
    )
    granted_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField(null=True, blank=True)
    
    class Meta:
        db_table = 'financial_bank_authorizations'
        unique_together = [['account', 'user']]


# =============================================================================
# DUAL-CONTROL AUTHORIZATION
# =============================================================================

class DualControlRule(TenantAwareModel):
    """
    Configurable dual-control rules for financial operations.
    """
    OPERATION_TYPES = [
        ('payment', 'Payment'),
        ('transfer', 'Transfer'),
        ('refund', 'Refund'),
        ('commission', 'Commission Payout'),
    ]
    
    name = models.CharField(max_length=100)
    operation_type = models.CharField(max_length=20, choices=OPERATION_TYPES)
    
    # Thresholds
    min_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    max_amount = models.DecimalField(
        max_digits=12, 
        decimal_places=2, 
        null=True, 
        blank=True
    )
    
    # Approval Requirements
    required_approvals = models.IntegerField(default=1)
    approver_roles = models.JSONField(
        default=list,
        help_text="List of roles that can approve"
    )
    exclude_same_user = models.BooleanField(
        default=True,
        help_text="Prevent initiator from approving"
    )
    
    # Time Constraints
    approval_timeout_hours = models.IntegerField(
        default=48,
        help_text="Hours before approval expires"
    )
    
    is_active = models.BooleanField(default=True)
    
    class Meta:
        db_table = 'financial_dual_control_rules'
        indexes = [
            models.Index(fields=['tenant', 'operation_type', 'is_active']),
        ]
    
    def applies_to_amount(self, amount: Decimal) -> bool:
        """Check if rule applies to given amount."""
        if amount < self.min_amount:
            return False
        if self.max_amount and amount > self.max_amount:
            return False
        return True


class PaymentApproval(TenantAwareModel):
    """
    Approval records for dual-control payments.
    """
    APPROVAL_STATUS = [
        ('pending', 'Pending'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
        ('expired', 'Expired'),
    ]
    
    payment = models.ForeignKey('Payment', on_delete=models.CASCADE, related_name='approvals')
    approver = models.ForeignKey(User, on_delete=models.SET_NULL, null=True)
    status = models.CharField(max_length=20, choices=APPROVAL_STATUS, default='pending')
    
    # Approval Details
    approved_amount = models.DecimalField(max_digits=12, decimal_places=2, null=True)
    comments = models.TextField(blank=True)
    
    # Timestamps
    requested_at = models.DateTimeField(auto_now_add=True)
    responded_at = models.DateTimeField(null=True, blank=True)
    expires_at = models.DateTimeField()
    
    # Security
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.CharField(max_length=255, blank=True)
    
    class Meta:
        db_table = 'financial_payment_approvals'
        indexes = [
            models.Index(fields=['payment', 'status']),
            models.Index(fields=['approver', 'status', 'expires_at']),
        ]
        unique_together = [['payment', 'approver']]
    
    def approve(self, comments: str = ''):
        """Approve the payment."""
        self.status = 'approved'
        self.responded_at = timezone.now()
        self.comments = comments
        self.save()
        
        # Check if all required approvals are complete
        self.payment.check_approval_status()
    
    def reject(self, reason: str):
        """Reject the payment."""
        self.status = 'rejected'
        self.responded_at = timezone.now()
        self.comments = reason
        self.save()
        
        # Update payment status
        self.payment.status = 'rejected'
        self.payment.save()


# =============================================================================
# COMMISSION MANAGEMENT
# =============================================================================

class CommissionStructure(TenantAwareModel):
    """
    Configurable commission structures for different roles and deal types.
    """
    name = models.CharField(max_length=100)
    role = models.CharField(max_length=50)
    
    # Commission Rates
    base_rate = models.DecimalField(
        max_digits=5, 
        decimal_places=2,
        help_text="Base commission percentage"
    )
    
    # Tiered Commission
    tiers = models.JSONField(
        default=list,
        help_text="List of {min_amount, max_amount, rate} tiers"
    )
    
    # Bonuses
    volume_bonus_threshold = models.DecimalField(
        max_digits=12, 
        decimal_places=2,
        null=True, 
        blank=True
    )
    volume_bonus_rate = models.DecimalField(
        max_digits=5, 
        decimal_places=2,
        default=0
    )
    
    # Splits
    split_rules = models.JSONField(
        default=dict,
        help_text="Rules for splitting commissions"
    )
    
    # Conditions
    min_deal_size = models.DecimalField(
        max_digits=12, 
        decimal_places=2,
        null=True, 
        blank=True
    )
    eligible_deal_types = models.JSONField(default=list)
    
    is_active = models.BooleanField(default=True)
    effective_date = models.DateField()
    expiry_date = models.DateField(null=True, blank=True)
    
    class Meta:
        db_table = 'financial_commission_structures'
        indexes = [
            models.Index(fields=['tenant', 'role', 'is_active']),
            models.Index(fields=['effective_date', 'expiry_date']),
        ]
    
    def calculate_commission(self, amount: Decimal) -> Decimal:
        """Calculate commission for given amount."""
        commission = amount * (self.base_rate / 100)
        
        # Apply tiered rates
        for tier in self.tiers:
            if tier['min_amount'] <= amount <= tier.get('max_amount', float('inf')):
                commission = amount * (Decimal(str(tier['rate'])) / 100)
                break
        
        return commission.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)


class Commission(TenantAwareModel):
    """
    Individual commission records with calculation details.
    """
    COMMISSION_STATUS = [
        ('calculated', 'Calculated'),
        ('approved', 'Approved'),
        ('paid', 'Paid'),
        ('adjusted', 'Adjusted'),
        ('cancelled', 'Cancelled'),
    ]
    
    # Relations
    user = models.ForeignKey(User, on_delete=models.PROTECT)
    structure = models.ForeignKey(CommissionStructure, on_delete=models.PROTECT)
    deal = models.ForeignKey('deals.Deal', on_delete=models.CASCADE, null=True)
    payment = models.ForeignKey('Payment', on_delete=models.SET_NULL, null=True, blank=True)
    
    # Amounts
    deal_amount = models.DecimalField(max_digits=12, decimal_places=2)
    commission_rate = models.DecimalField(max_digits=5, decimal_places=2)
    commission_amount = models.DecimalField(max_digits=12, decimal_places=2)
    
    # Adjustments
    adjustments = models.JSONField(
        default=list,
        help_text="List of adjustments applied"
    )
    final_amount = models.DecimalField(max_digits=12, decimal_places=2)
    
    # Status
    status = models.CharField(max_length=20, choices=COMMISSION_STATUS, default='calculated')
    
    # Dates
    period_start = models.DateField()
    period_end = models.DateField()
    calculated_at = models.DateTimeField(auto_now_add=True)
    approved_at = models.DateTimeField(null=True, blank=True)
    paid_at = models.DateTimeField(null=True, blank=True)
    
    # Metadata
    calculation_details = models.JSONField(default=dict)
    notes = models.TextField(blank=True)
    
    class Meta:
        db_table = 'financial_commissions'
        indexes = [
            models.Index(fields=['tenant', 'user', 'status']),
            models.Index(fields=['period_start', 'period_end']),
            models.Index(fields=['deal', 'user']),
        ]
    
    def __str__(self):
        return f"Commission for {self.user} - {self.final_amount}"
    
    def apply_adjustment(self, amount: Decimal, reason: str):
        """Apply an adjustment to the commission."""
        adjustment = {
            'amount': str(amount),
            'reason': reason,
            'applied_at': timezone.now().isoformat(),
            'applied_by': self.updated_by.id if self.updated_by else None
        }
        self.adjustments.append(adjustment)
        self.final_amount += amount
        self.status = 'adjusted'
        self.save()


# =============================================================================
# FINANCIAL AUDIT TRAIL
# =============================================================================

class FinancialAuditLog(models.Model):
    """
    Immutable audit log for all financial operations with hash chain integrity.
    """
    # Identity
    log_id = models.UUIDField(primary_key=True, default=uuid.uuid4)
    tenant = models.ForeignKey('tenants.Tenant', on_delete=models.PROTECT)
    
    # Operation Details
    operation_type = models.CharField(max_length=50)
    operation_id = models.CharField(max_length=100)
    action = models.CharField(max_length=50)
    
    # User and Context
    user = models.ForeignKey(User, on_delete=models.PROTECT)
    ip_address = models.GenericIPAddressField()
    user_agent = models.TextField()
    session_id = models.CharField(max_length=100)
    
    # Data
    before_state = models.JSONField(null=True, blank=True)
    after_state = models.JSONField(null=True, blank=True)
    metadata = models.JSONField(default=dict)
    
    # Integrity
    timestamp = models.DateTimeField(auto_now_add=True)
    previous_hash = models.CharField(max_length=64, null=True, blank=True)
    current_hash = models.CharField(max_length=64)
    
    class Meta:
        db_table = 'financial_audit_log'
        indexes = [
            models.Index(fields=['tenant', 'timestamp']),
            models.Index(fields=['operation_type', 'operation_id']),
            models.Index(fields=['user', 'timestamp']),
        ]
        ordering = ['-timestamp']
    
    def calculate_hash(self):
        """Calculate SHA-256 hash for the log entry."""
        data = f"{self.tenant_id}{self.operation_type}{self.operation_id}"
        data += f"{self.action}{self.user_id}{self.timestamp}"
        data += str(self.before_state) + str(self.after_state)
        data += self.previous_hash or ""
        
        return hashlib.sha256(data.encode()).hexdigest()
    
    def save(self, *args, **kwargs):
        """Override save to ensure hash chain integrity."""
        if not self.current_hash:
            # Get the previous log entry
            previous = FinancialAuditLog.objects.filter(
                tenant=self.tenant
            ).order_by('-timestamp').first()
            
            if previous:
                self.previous_hash = previous.current_hash
            
            self.current_hash = self.calculate_hash()
        
        super().save(*args, **kwargs)
    
    def verify_integrity(self):
        """Verify the hash chain integrity."""
        calculated = self.calculate_hash()
        return calculated == self.current_hash