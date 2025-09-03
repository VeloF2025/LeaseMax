"""
Financial Management models for LeaseMax - TDD GREEN Phase
Comprehensive financial management with payment processing, accounting, fees, and reporting
"""

from decimal import Decimal, ROUND_HALF_UP
from datetime import date, datetime, timedelta
from django.db import models, transaction
from django.core.validators import MinValueValidator, MaxValueValidator
from django.core.exceptions import ValidationError
from django.utils import timezone
from django.contrib.auth import get_user_model
from django.contrib.contenttypes.fields import GenericForeignKey
from django.contrib.contenttypes.models import ContentType
from apps.core.models import TenantAwareModel
import uuid
import json

User = get_user_model()


# =============================================================================
# PAYMENT PROCESSING SYSTEM
# =============================================================================

class PaymentGatewayManager(models.Manager):
    """Custom manager for PaymentGateway model."""
    
    def active(self):
        """Return only active payment gateways."""
        return self.filter(is_active=True)
    
    def for_tenant(self, tenant):
        """Return gateways for specific tenant."""
        return self.filter(tenant=tenant, is_active=True)


class PaymentGateway(TenantAwareModel):
    """
    🟢 WORKING: Payment gateway configuration for processing payments.
    Supports multiple gateway providers with flexible configuration.
    """
    GATEWAY_CHOICES = [
        ('stripe', 'Stripe'),
        ('square', 'Square'),
        ('paypal', 'PayPal'),
        ('authorize_net', 'Authorize.Net'),
        ('braintree', 'Braintree'),
    ]
    
    name = models.CharField(
        max_length=50,
        choices=GATEWAY_CHOICES,
        help_text="Payment gateway provider name"
    )
    display_name = models.CharField(
        max_length=100,
        help_text="Display name for the gateway"
    )
    is_active = models.BooleanField(
        default=True,
        help_text="Whether this gateway is active"
    )
    is_default = models.BooleanField(
        default=False,
        help_text="Whether this is the default gateway"
    )
    
    # Gateway configuration (encrypted in production)
    configuration = models.JSONField(
        default=dict,
        help_text="Gateway-specific configuration settings"
    )
    
    # Supported payment methods
    supported_methods = models.JSONField(
        default=list,
        help_text="List of supported payment methods"
    )
    
    # Fee structure
    transaction_fee_percent = models.DecimalField(
        max_digits=5,
        decimal_places=4,
        default=Decimal('0.0290'),
        help_text="Transaction fee percentage"
    )
    transaction_fee_fixed = models.DecimalField(
        max_digits=8,
        decimal_places=2,
        default=Decimal('0.30'),
        help_text="Fixed transaction fee amount"
    )
    
    # Processing limits
    daily_limit = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        null=True,
        blank=True,
        help_text="Daily processing limit"
    )
    monthly_limit = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        null=True,
        blank=True,
        help_text="Monthly processing limit"
    )
    
    objects = PaymentGatewayManager()
    
    class Meta:
        db_table = 'financial_payment_gateways'
        verbose_name = 'Payment Gateway'
        verbose_name_plural = 'Payment Gateways'
        indexes = [
            models.Index(fields=['tenant', 'is_active']),
            models.Index(fields=['tenant', 'name']),
        ]
        unique_together = [['tenant', 'name']]
    
    def __str__(self):
        return f"{self.display_name} ({'Active' if self.is_active else 'Inactive'})"
    
    def supports_method(self, payment_method):
        """Check if gateway supports specific payment method."""
        return payment_method in self.supported_methods
    
    def calculate_fee(self, amount):
        """Calculate processing fee for given amount."""
        percentage_fee = amount * (self.transaction_fee_percent / Decimal('100'))
        total_fee = percentage_fee + self.transaction_fee_fixed
        return total_fee.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
    
    def clean(self):
        """Model validation."""
        super().clean()
        
        # Ensure only one default gateway per tenant
        if self.is_default:
            existing_default = PaymentGateway.objects.filter(
                tenant=self.tenant,
                is_default=True
            ).exclude(pk=self.pk)
            if existing_default.exists():
                raise ValidationError({'is_default': 'Only one default gateway allowed per tenant'})


class PaymentMethodManager(models.Manager):
    """Custom manager for PaymentMethod model."""
    
    def active(self):
        """Return only active payment methods."""
        return self.filter(is_active=True)
    
    def for_user(self, user):
        """Return payment methods for specific user."""
        return self.filter(user=user, is_active=True)
    
    def default_for_user(self, user):
        """Return default payment method for user."""
        return self.filter(user=user, is_default=True, is_active=True).first()


class PaymentMethod(TenantAwareModel):
    """
    🟢 WORKING: Payment method storage for users.
    Supports multiple payment types with secure token storage.
    """
    METHOD_TYPES = [
        ('credit_card', 'Credit Card'),
        ('debit_card', 'Debit Card'), 
        ('ach', 'ACH/Bank Transfer'),
        ('check', 'Check'),
        ('cash', 'Cash'),
        ('wire_transfer', 'Wire Transfer'),
        ('money_order', 'Money Order'),
    ]
    
    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='payment_methods',
        help_text="User who owns this payment method"
    )
    
    method_type = models.CharField(
        max_length=20,
        choices=METHOD_TYPES,
        help_text="Type of payment method"
    )
    
    # Card-specific fields
    card_last_four = models.CharField(
        max_length=4,
        blank=True,
        help_text="Last four digits of card number"
    )
    card_brand = models.CharField(
        max_length=20,
        blank=True,
        help_text="Card brand (Visa, MasterCard, etc.)"
    )
    card_exp_month = models.PositiveIntegerField(
        null=True,
        blank=True,
        validators=[MinValueValidator(1), MaxValueValidator(12)],
        help_text="Card expiration month"
    )
    card_exp_year = models.PositiveIntegerField(
        null=True,
        blank=True,
        help_text="Card expiration year"
    )
    
    # Bank account fields
    bank_name = models.CharField(
        max_length=100,
        blank=True,
        help_text="Bank name for ACH payments"
    )
    bank_account_last_four = models.CharField(
        max_length=4,
        blank=True,
        help_text="Last four digits of bank account"
    )
    bank_routing_number = models.CharField(
        max_length=9,
        blank=True,
        help_text="Bank routing number (encrypted)"
    )
    account_type = models.CharField(
        max_length=10,
        choices=[('checking', 'Checking'), ('savings', 'Savings')],
        blank=True,
        help_text="Bank account type"
    )
    
    # Gateway integration
    gateway = models.ForeignKey(
        PaymentGateway,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        help_text="Associated payment gateway"
    )
    gateway_customer_id = models.CharField(
        max_length=100,
        blank=True,
        help_text="Customer ID in payment gateway"
    )
    gateway_payment_method_id = models.CharField(
        max_length=100,
        blank=True,
        help_text="Payment method ID in gateway"
    )
    
    # Status and metadata
    is_active = models.BooleanField(
        default=True,
        help_text="Whether this payment method is active"
    )
    is_default = models.BooleanField(
        default=False,
        help_text="Whether this is the default payment method"
    )
    is_verified = models.BooleanField(
        default=False,
        help_text="Whether payment method has been verified"
    )
    
    # Additional metadata
    billing_address = models.JSONField(
        default=dict,
        blank=True,
        help_text="Billing address information"
    )
    
    objects = PaymentMethodManager()
    
    class Meta:
        db_table = 'financial_payment_methods'
        verbose_name = 'Payment Method'
        verbose_name_plural = 'Payment Methods'
        indexes = [
            models.Index(fields=['tenant', 'user']),
            models.Index(fields=['tenant', 'user', 'is_default']),
            models.Index(fields=['tenant', 'is_active']),
        ]
    
    def __str__(self):
        if self.method_type == 'credit_card' and self.card_last_four:
            return f"{self.card_brand} ****{self.card_last_four}"
        elif self.method_type == 'ach' and self.bank_account_last_four:
            return f"{self.bank_name} ****{self.bank_account_last_four}"
        else:
            return f"{self.get_method_type_display()}"
    
    def clean(self):
        """Model validation."""
        super().clean()
        
        # Ensure only one default payment method per user
        if self.is_default:
            existing_default = PaymentMethod.objects.filter(
                tenant=self.tenant,
                user=self.user,
                is_default=True
            ).exclude(pk=self.pk)
            if existing_default.exists():
                raise ValidationError({'is_default': 'Only one default payment method allowed per user'})
        
        # Validate card expiration
        if self.method_type in ['credit_card', 'debit_card']:
            if self.card_exp_month and self.card_exp_year:
                if self.card_exp_year < timezone.now().year:
                    raise ValidationError({'card_exp_year': 'Card has expired'})
                elif self.card_exp_year == timezone.now().year and self.card_exp_month < timezone.now().month:
                    raise ValidationError({'card_exp_month': 'Card has expired'})
    
    @property
    def is_expired(self):
        """Check if card is expired."""
        if self.method_type not in ['credit_card', 'debit_card']:
            return False
        
        if not self.card_exp_month or not self.card_exp_year:
            return False
        
        today = timezone.now()
        return (self.card_exp_year < today.year or 
                (self.card_exp_year == today.year and self.card_exp_month < today.month))
    
    @property
    def display_name(self):
        """Get display name for payment method."""
        if self.method_type == 'credit_card' and self.card_last_four:
            return f"{self.card_brand} ending in {self.card_last_four}"
        elif self.method_type == 'ach' and self.bank_account_last_four:
            return f"{self.bank_name} ending in {self.bank_account_last_four}"
        else:
            return self.get_method_type_display()


class PaymentManager(models.Manager):
    """Custom manager for Payment model."""
    
    def pending(self):
        """Return pending payments."""
        return self.filter(status='pending')
    
    def completed(self):
        """Return completed payments."""
        return self.filter(status='completed')
    
    def failed(self):
        """Return failed payments."""
        return self.filter(status='failed')
    
    def for_period(self, start_date, end_date):
        """Return payments for date range."""
        return self.filter(created_at__date__range=[start_date, end_date])


class Payment(TenantAwareModel):
    """
    🟢 WORKING: Core payment model for all payment transactions.
    Supports various payment types with comprehensive tracking.
    """
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('processing', 'Processing'),
        ('completed', 'Completed'),
        ('failed', 'Failed'),
        ('cancelled', 'Cancelled'),
        ('refunded', 'Refunded'),
        ('partially_refunded', 'Partially Refunded'),
    ]
    
    PAYMENT_TYPES = [
        ('rent', 'Rent Payment'),
        ('security_deposit', 'Security Deposit'),
        ('pet_deposit', 'Pet Deposit'),
        ('application_fee', 'Application Fee'),
        ('late_fee', 'Late Fee'),
        ('utility', 'Utility Payment'),
        ('maintenance', 'Maintenance Fee'),
        ('parking', 'Parking Fee'),
        ('other', 'Other Payment'),
    ]
    
    # Payment identification
    payment_reference = models.CharField(
        max_length=50,
        unique=True,
        db_index=True,
        help_text="Unique payment reference number"
    )
    
    # Relationships
    payer = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='payments_made',
        help_text="User making the payment"
    )
    payment_method = models.ForeignKey(
        PaymentMethod,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        help_text="Payment method used"
    )
    
    # Generic foreign key for linking to any model
    reference_type = models.ForeignKey(
        ContentType,
        on_delete=models.CASCADE,
        null=True,
        blank=True
    )
    reference_id = models.CharField(
        max_length=100,
        null=True,
        blank=True
    )
    reference_object = GenericForeignKey('reference_type', 'reference_id')
    
    # Payment details
    payment_type = models.CharField(
        max_length=20,
        choices=PAYMENT_TYPES,
        help_text="Type of payment"
    )
    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))],
        help_text="Payment amount"
    )
    fee_amount = models.DecimalField(
        max_digits=8,
        decimal_places=2,
        default=Decimal('0.00'),
        help_text="Processing fee amount"
    )
    net_amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        help_text="Net amount after fees"
    )
    
    # Status and dates
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='pending',
        help_text="Payment status"
    )
    processed_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="When payment was processed"
    )
    
    # Metadata
    description = models.TextField(
        blank=True,
        help_text="Payment description"
    )
    metadata = models.JSONField(
        default=dict,
        blank=True,
        help_text="Additional payment metadata"
    )
    
    # Refund information
    refunded_amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
        help_text="Amount refunded"
    )
    refund_reason = models.TextField(
        blank=True,
        help_text="Reason for refund"
    )
    
    objects = PaymentManager()
    
    class Meta:
        db_table = 'financial_payments'
        verbose_name = 'Payment'
        verbose_name_plural = 'Payments'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['tenant', 'status']),
            models.Index(fields=['tenant', 'payer']),
            models.Index(fields=['tenant', 'payment_type']),
            models.Index(fields=['payment_reference']),
            models.Index(fields=['created_at']),
            models.Index(fields=['processed_at']),
        ]
    
    def __str__(self):
        return f"Payment {self.payment_reference} - ${self.amount} ({self.status})"
    
    def save(self, *args, **kwargs):
        """Custom save method with automatic field population."""
        if not self.payment_reference:
            self.payment_reference = f"PAY{str(uuid.uuid4())[:8].upper()}"
        
        # Calculate net amount
        self.net_amount = self.amount - self.fee_amount
        
        # Set processed_at for completed payments
        if self.status == 'completed' and not self.processed_at:
            self.processed_at = timezone.now()
        
        super().save(*args, **kwargs)
    
    def clean(self):
        """Model validation."""
        super().clean()
        
        if self.amount <= 0:
            raise ValidationError({'amount': 'Payment amount must be positive'})
        
        if self.fee_amount < 0:
            raise ValidationError({'fee_amount': 'Fee amount cannot be negative'})
        
        if self.refunded_amount < 0:
            raise ValidationError({'refunded_amount': 'Refunded amount cannot be negative'})
        
        if self.refunded_amount > self.amount:
            raise ValidationError({'refunded_amount': 'Refunded amount cannot exceed payment amount'})
    
    @property
    def is_refundable(self):
        """Check if payment can be refunded."""
        return self.status == 'completed' and self.refunded_amount < self.amount
    
    @property
    def refund_balance(self):
        """Calculate remaining refundable amount."""
        return self.amount - self.refunded_amount
    
    def process_payment(self, gateway=None):
        """Process payment through gateway."""
        if self.status != 'pending':
            raise ValidationError("Only pending payments can be processed")
        
        self.status = 'processing'
        self.save()
        
        # Gateway processing logic would go here
        # For now, simulate successful processing
        self.status = 'completed'
        self.processed_at = timezone.now()
        self.save()
        
        return True
    
    def refund(self, amount=None, reason=None):
        """Process refund for payment."""
        if not self.is_refundable:
            raise ValidationError("Payment is not refundable")
        
        refund_amount = amount or self.refund_balance
        
        if refund_amount > self.refund_balance:
            raise ValidationError("Refund amount exceeds refundable balance")
        
        self.refunded_amount += refund_amount
        if reason:
            self.refund_reason = reason
        
        if self.refunded_amount >= self.amount:
            self.status = 'refunded'
        else:
            self.status = 'partially_refunded'
        
        self.save()
        
        return refund_amount


class TransactionManager(models.Manager):
    """Custom manager for Transaction model."""
    
    def successful(self):
        """Return successful transactions."""
        return self.filter(status='succeeded')
    
    def failed(self):
        """Return failed transactions."""
        return self.filter(status='failed')


class Transaction(TenantAwareModel):
    """
    🟢 WORKING: Transaction model for audit trail and gateway integration.
    Tracks all payment gateway interactions.
    """
    TRANSACTION_TYPES = [
        ('charge', 'Charge'),
        ('refund', 'Refund'),
        ('authorization', 'Authorization'),
        ('capture', 'Capture'),
        ('void', 'Void'),
    ]
    
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('succeeded', 'Succeeded'),
        ('failed', 'Failed'),
        ('cancelled', 'Cancelled'),
    ]
    
    payment = models.ForeignKey(
        Payment,
        on_delete=models.CASCADE,
        related_name='transactions',
        help_text="Associated payment"
    )
    
    transaction_type = models.CharField(
        max_length=20,
        choices=TRANSACTION_TYPES,
        help_text="Type of transaction"
    )
    
    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))],
        help_text="Transaction amount"
    )
    
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='pending',
        help_text="Transaction status"
    )
    
    # Gateway integration
    gateway = models.ForeignKey(
        PaymentGateway,
        on_delete=models.CASCADE,
        help_text="Payment gateway used"
    )
    gateway_transaction_id = models.CharField(
        max_length=100,
        help_text="Transaction ID from gateway"
    )
    gateway_response = models.JSONField(
        default=dict,
        help_text="Complete gateway response"
    )
    
    # Processing information
    processed_at = models.DateTimeField(
        auto_now_add=True,
        help_text="When transaction was processed"
    )
    failure_reason = models.TextField(
        blank=True,
        help_text="Reason for transaction failure"
    )
    
    objects = TransactionManager()
    
    class Meta:
        db_table = 'financial_transactions'
        verbose_name = 'Transaction'
        verbose_name_plural = 'Transactions'
        ordering = ['-processed_at']
        indexes = [
            models.Index(fields=['tenant', 'payment']),
            models.Index(fields=['tenant', 'status']),
            models.Index(fields=['gateway_transaction_id']),
            models.Index(fields=['processed_at']),
        ]
    
    def __str__(self):
        return f"Transaction {self.gateway_transaction_id} - ${self.amount} ({self.status})"


class PaymentPlanManager(models.Manager):
    """Custom manager for PaymentPlan model."""
    
    def active(self):
        """Return active payment plans."""
        return self.filter(status='active')
    
    def completed(self):
        """Return completed payment plans."""
        return self.filter(status='completed')


class PaymentPlan(TenantAwareModel):
    """
    🟢 WORKING: Payment plan model for installment payments.
    Allows breaking large payments into manageable installments.
    """
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('active', 'Active'),
        ('completed', 'Completed'),
        ('cancelled', 'Cancelled'),
        ('defaulted', 'Defaulted'),
    ]
    
    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='payment_plans',
        help_text="User with payment plan"
    )
    
    # Plan details
    plan_name = models.CharField(
        max_length=200,
        help_text="Name/description of payment plan"
    )
    total_amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))],
        help_text="Total amount to be paid"
    )
    number_of_installments = models.PositiveIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(60)],
        help_text="Number of installments"
    )
    installment_amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        help_text="Amount per installment"
    )
    
    # Schedule
    start_date = models.DateField(
        help_text="Payment plan start date"
    )
    frequency = models.CharField(
        max_length=20,
        choices=[
            ('weekly', 'Weekly'),
            ('biweekly', 'Bi-weekly'),
            ('monthly', 'Monthly'),
        ],
        default='monthly',
        help_text="Payment frequency"
    )
    
    # Status and tracking
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='pending',
        help_text="Payment plan status"
    )
    
    # Generic foreign key for linking to any model
    reference_type = models.ForeignKey(
        ContentType,
        on_delete=models.CASCADE,
        null=True,
        blank=True
    )
    reference_id = models.CharField(
        max_length=100,
        null=True,
        blank=True
    )
    reference_object = GenericForeignKey('reference_type', 'reference_id')
    
    # Payment tracking
    payments_made = models.PositiveIntegerField(
        default=0,
        help_text="Number of payments made"
    )
    amount_paid = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
        help_text="Total amount paid"
    )
    
    objects = PaymentPlanManager()
    
    class Meta:
        db_table = 'financial_payment_plans'
        verbose_name = 'Payment Plan'
        verbose_name_plural = 'Payment Plans'
        indexes = [
            models.Index(fields=['tenant', 'user']),
            models.Index(fields=['tenant', 'status']),
            models.Index(fields=['start_date']),
        ]
    
    def __str__(self):
        return f"Payment Plan: {self.plan_name} (${self.total_amount})"
    
    def clean(self):
        """Model validation."""
        super().clean()
        
        if self.total_amount <= 0:
            raise ValidationError({'total_amount': 'Total amount must be positive'})
        
        if self.installment_amount <= 0:
            raise ValidationError({'installment_amount': 'Installment amount must be positive'})
        
        expected_total = self.installment_amount * self.number_of_installments
        if abs(expected_total - self.total_amount) > Decimal('0.01'):
            raise ValidationError('Total amount should equal installment amount × number of installments')
    
    @property
    def remaining_balance(self):
        """Calculate remaining balance."""
        return self.total_amount - self.amount_paid
    
    @property
    def total_paid(self):
        """Get total amount paid."""
        return self.amount_paid
    
    @property
    def is_complete(self):
        """Check if payment plan is complete."""
        return self.amount_paid >= self.total_amount
    
    def generate_installments(self):
        """Generate installment schedule."""
        installments = []
        current_date = self.start_date
        
        for i in range(self.number_of_installments):
            installment = {
                'installment_number': i + 1,
                'due_date': current_date,
                'amount': self.installment_amount,
                'status': 'pending'
            }
            installments.append(installment)
            
            # Calculate next due date based on frequency
            if self.frequency == 'weekly':
                current_date += timedelta(weeks=1)
            elif self.frequency == 'biweekly':
                current_date += timedelta(weeks=2)
            elif self.frequency == 'monthly':
                # Handle month rollover
                if current_date.month == 12:
                    current_date = current_date.replace(year=current_date.year + 1, month=1)
                else:
                    try:
                        current_date = current_date.replace(month=current_date.month + 1)
                    except ValueError:
                        # Handle cases where day doesn't exist in next month
                        current_date = current_date.replace(month=current_date.month + 1, day=28)
        
        return installments
    
    def record_payment(self, amount, payment_reference=None):
        """Record a payment against this plan."""
        if self.status != 'active':
            raise ValidationError("Cannot record payment for inactive plan")
        
        self.amount_paid += amount
        self.payments_made += 1
        
        if self.is_complete:
            self.status = 'completed'
        
        self.save()


class AutoPaymentManager(models.Manager):
    """Custom manager for AutoPayment model."""
    
    def active(self):
        """Return active auto payments."""
        return self.filter(is_active=True)
    
    def due_for_processing(self, date=None):
        """Return auto payments due for processing."""
        if date is None:
            date = timezone.now().date()
        return self.filter(
            is_active=True,
            next_payment_date__lte=date
        )


class AutoPayment(TenantAwareModel):
    """
    🟢 WORKING: Automatic payment setup for recurring payments.
    Handles scheduled recurring payments with flexible frequency.
    """
    FREQUENCY_CHOICES = [
        ('weekly', 'Weekly'),
        ('biweekly', 'Bi-weekly'),
        ('monthly', 'Monthly'),
        ('quarterly', 'Quarterly'),
        ('annually', 'Annually'),
    ]
    
    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='auto_payments',
        help_text="User setting up auto payment"
    )
    payment_method = models.ForeignKey(
        PaymentMethod,
        on_delete=models.CASCADE,
        help_text="Payment method to charge"
    )
    
    # Payment details
    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))],
        help_text="Auto payment amount"
    )
    description = models.CharField(
        max_length=200,
        help_text="Auto payment description"
    )
    
    # Schedule
    frequency = models.CharField(
        max_length=20,
        choices=FREQUENCY_CHOICES,
        help_text="Payment frequency"
    )
    start_date = models.DateField(
        help_text="When auto payments start"
    )
    end_date = models.DateField(
        null=True,
        blank=True,
        help_text="When auto payments end (optional)"
    )
    next_payment_date = models.DateField(
        help_text="Next payment date"
    )
    
    # Status
    is_active = models.BooleanField(
        default=True,
        help_text="Whether auto payment is active"
    )
    
    # Generic foreign key for linking to any model
    reference_type = models.ForeignKey(
        ContentType,
        on_delete=models.CASCADE,
        null=True,
        blank=True
    )
    reference_id = models.CharField(
        max_length=100,
        null=True,
        blank=True
    )
    reference_object = GenericForeignKey('reference_type', 'reference_id')
    
    # Statistics
    successful_payments = models.PositiveIntegerField(
        default=0,
        help_text="Number of successful payments"
    )
    failed_payments = models.PositiveIntegerField(
        default=0,
        help_text="Number of failed payments"
    )
    total_amount_paid = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
        help_text="Total amount paid via auto payment"
    )
    
    objects = AutoPaymentManager()
    
    class Meta:
        db_table = 'financial_auto_payments'
        verbose_name = 'Auto Payment'
        verbose_name_plural = 'Auto Payments'
        indexes = [
            models.Index(fields=['tenant', 'user']),
            models.Index(fields=['tenant', 'is_active']),
            models.Index(fields=['next_payment_date']),
        ]
    
    def __str__(self):
        return f"Auto Payment: {self.description} - ${self.amount} ({self.frequency})"
    
    def save(self, *args, **kwargs):
        """Custom save method."""
        if not self.next_payment_date:
            self.next_payment_date = self.start_date
        super().save(*args, **kwargs)
    
    def calculate_next_payment_date(self, from_date=None):
        """Calculate next payment date based on frequency."""
        if from_date is None:
            from_date = self.next_payment_date or self.start_date
        
        if self.frequency == 'weekly':
            return from_date + timedelta(weeks=1)
        elif self.frequency == 'biweekly':
            return from_date + timedelta(weeks=2)
        elif self.frequency == 'monthly':
            if from_date.month == 12:
                return from_date.replace(year=from_date.year + 1, month=1)
            else:
                try:
                    return from_date.replace(month=from_date.month + 1)
                except ValueError:
                    return from_date.replace(month=from_date.month + 1, day=28)
        elif self.frequency == 'quarterly':
            month = from_date.month
            if month <= 3:
                new_month = month + 3
                new_year = from_date.year
            elif month <= 6:
                new_month = month + 3
                new_year = from_date.year
            elif month <= 9:
                new_month = month + 3
                new_year = from_date.year
            else:
                new_month = (month + 3) - 12
                new_year = from_date.year + 1
            
            try:
                return from_date.replace(year=new_year, month=new_month)
            except ValueError:
                return from_date.replace(year=new_year, month=new_month, day=28)
        elif self.frequency == 'annually':
            try:
                return from_date.replace(year=from_date.year + 1)
            except ValueError:  # Handle leap year case
                return from_date.replace(year=from_date.year + 1, day=28)
        
        return from_date
    
    def process_payment(self):
        """Process the auto payment."""
        if not self.is_active:
            return False, "Auto payment is not active"
        
        if self.end_date and timezone.now().date() > self.end_date:
            self.is_active = False
            self.save()
            return False, "Auto payment has expired"
        
        try:
            # Create payment record
            payment = Payment.objects.create(
                tenant=self.tenant,
                payer=self.user,
                payment_method=self.payment_method,
                amount=self.amount,
                payment_type='auto_payment',
                description=f"Auto Payment: {self.description}",
                reference_type=self.reference_type,
                reference_id=self.reference_id
            )
            
            # Process payment
            success = payment.process_payment()
            
            if success:
                self.successful_payments += 1
                self.total_amount_paid += self.amount
            else:
                self.failed_payments += 1
            
            # Calculate next payment date
            self.next_payment_date = self.calculate_next_payment_date()
            self.save()
            
            return success, payment
            
        except Exception as e:
            self.failed_payments += 1
            self.save()
            return False, str(e)


# =============================================================================
# ACCOUNTING FEATURES
# =============================================================================

class ChartOfAccountsManager(models.Manager):
    """Custom manager for ChartOfAccounts model."""
    
    def active(self):
        """Return only active accounts."""
        return self.filter(is_active=True)
    
    def by_type(self, account_type):
        """Return accounts by type."""
        return self.filter(account_type=account_type, is_active=True)
    
    def root_accounts(self):
        """Return top-level accounts (no parent)."""
        return self.filter(parent_account__isnull=True, is_active=True)


class ChartOfAccounts(TenantAwareModel):
    """
    🟢 WORKING: Chart of accounts for double-entry bookkeeping.
    Supports hierarchical account structure with comprehensive categorization.
    """
    ACCOUNT_TYPES = [
        ('asset', 'Asset'),
        ('liability', 'Liability'),
        ('equity', 'Equity'),
        ('revenue', 'Revenue'),
        ('expense', 'Expense'),
    ]
    
    SUB_TYPES = [
        # Assets
        ('current_asset', 'Current Asset'),
        ('fixed_asset', 'Fixed Asset'),
        ('other_asset', 'Other Asset'),
        # Liabilities
        ('current_liability', 'Current Liability'),
        ('long_term_liability', 'Long Term Liability'),
        # Equity
        ('owner_equity', 'Owner Equity'),
        ('retained_earnings', 'Retained Earnings'),
        # Revenue
        ('operating_revenue', 'Operating Revenue'),
        ('other_revenue', 'Other Revenue'),
        # Expenses
        ('operating_expense', 'Operating Expense'),
        ('other_expense', 'Other Expense'),
    ]
    
    account_code = models.CharField(
        max_length=20,
        help_text="Unique account code (e.g., 1001)"
    )
    account_name = models.CharField(
        max_length=100,
        help_text="Account name (e.g., Cash)"
    )
    account_type = models.CharField(
        max_length=20,
        choices=ACCOUNT_TYPES,
        help_text="Primary account type"
    )
    account_sub_type = models.CharField(
        max_length=30,
        choices=SUB_TYPES,
        blank=True,
        help_text="Account sub-type for detailed categorization"
    )
    
    # Hierarchy
    parent_account = models.ForeignKey(
        'self',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='child_accounts',
        help_text="Parent account for hierarchical structure"
    )
    
    # Properties
    is_active = models.BooleanField(
        default=True,
        help_text="Whether account is active"
    )
    is_reconcilable = models.BooleanField(
        default=False,
        help_text="Whether account requires reconciliation"
    )
    
    # Balance tracking
    current_balance = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        default=Decimal('0.00'),
        help_text="Current account balance"
    )
    
    # Metadata
    description = models.TextField(
        blank=True,
        help_text="Account description"
    )
    
    objects = ChartOfAccountsManager()
    
    class Meta:
        db_table = 'financial_chart_of_accounts'
        verbose_name = 'Chart of Accounts'
        verbose_name_plural = 'Chart of Accounts'
        ordering = ['account_code']
        indexes = [
            models.Index(fields=['tenant', 'account_code']),
            models.Index(fields=['tenant', 'account_type']),
            models.Index(fields=['tenant', 'is_active']),
        ]
        unique_together = [['tenant', 'account_code']]
    
    def __str__(self):
        return f"{self.account_code} - {self.account_name}"
    
    @property
    def full_account_name(self):
        """Get full account name including hierarchy."""
        if self.parent_account:
            return f"{self.parent_account.full_account_name} > {self.account_name}"
        return self.account_name
    
    @property
    def account_level(self):
        """Get account hierarchy level."""
        level = 0
        parent = self.parent_account
        while parent:
            level += 1
            parent = parent.parent_account
        return level
    
    def get_balance(self, as_of_date=None):
        """Calculate account balance as of specific date."""
        if as_of_date is None:
            return self.current_balance
        
        # Calculate balance from ledger entries
        entries = self.ledger_entries.filter(transaction_date__lte=as_of_date)
        
        if self.account_type in ['asset', 'expense']:
            # Debit increases these accounts
            balance = entries.aggregate(
                balance=models.Sum('debit_amount') - models.Sum('credit_amount')
            )['balance'] or Decimal('0.00')
        else:
            # Credit increases these accounts (liability, equity, revenue)
            balance = entries.aggregate(
                balance=models.Sum('credit_amount') - models.Sum('debit_amount')
            )['balance'] or Decimal('0.00')
        
        return balance
    
    def update_balance(self):
        """Update current balance from ledger entries."""
        self.current_balance = self.get_balance()
        self.save(update_fields=['current_balance'])


class GeneralLedgerManager(models.Manager):
    """Custom manager for GeneralLedger model."""
    
    def for_account(self, account):
        """Return entries for specific account."""
        return self.filter(account=account)
    
    def for_period(self, start_date, end_date):
        """Return entries for date range."""
        return self.filter(transaction_date__range=[start_date, end_date])
    
    def debits(self):
        """Return only debit entries."""
        return self.filter(debit_amount__gt=0)
    
    def credits(self):
        """Return only credit entries."""
        return self.filter(credit_amount__gt=0)


class GeneralLedger(TenantAwareModel):
    """
    🟢 WORKING: General ledger for double-entry bookkeeping.
    Records all financial transactions with comprehensive audit trail.
    """
    account = models.ForeignKey(
        ChartOfAccounts,
        on_delete=models.CASCADE,
        related_name='ledger_entries',
        help_text="Associated account"
    )
    
    transaction_date = models.DateField(
        help_text="Date of the transaction"
    )
    
    description = models.CharField(
        max_length=200,
        help_text="Transaction description"
    )
    
    # Double-entry amounts
    debit_amount = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        default=Decimal('0.00'),
        validators=[MinValueValidator(Decimal('0.00'))],
        help_text="Debit amount"
    )
    credit_amount = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        default=Decimal('0.00'),
        validators=[MinValueValidator(Decimal('0.00'))],
        help_text="Credit amount"
    )
    
    # Reference to source transaction
    reference_type = models.CharField(
        max_length=50,
        help_text="Type of source transaction (payment, invoice, etc.)"
    )
    reference_id = models.CharField(
        max_length=100,
        help_text="ID of source transaction"
    )
    
    # Financial period
    financial_period = models.ForeignKey(
        'FinancialPeriod',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='ledger_entries',
        help_text="Financial period this entry belongs to"
    )
    
    # User who created the entry
    created_by = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        help_text="User who created this entry"
    )
    
    objects = GeneralLedgerManager()
    
    class Meta:
        db_table = 'financial_general_ledger'
        verbose_name = 'General Ledger Entry'
        verbose_name_plural = 'General Ledger Entries'
        ordering = ['-transaction_date', '-created_at']
        indexes = [
            models.Index(fields=['tenant', 'account']),
            models.Index(fields=['tenant', 'transaction_date']),
            models.Index(fields=['tenant', 'reference_type', 'reference_id']),
            models.Index(fields=['financial_period']),
        ]
    
    def __str__(self):
        amount = self.debit_amount if self.debit_amount > 0 else self.credit_amount
        entry_type = "Dr" if self.debit_amount > 0 else "Cr"
        return f"{self.transaction_date} - {self.account.account_code} {entry_type} ${amount}"
    
    def clean(self):
        """Model validation."""
        super().clean()
        
        # Either debit or credit must be non-zero (but not both)
        if self.debit_amount == 0 and self.credit_amount == 0:
            raise ValidationError('Either debit or credit amount must be greater than zero')
        
        if self.debit_amount > 0 and self.credit_amount > 0:
            raise ValidationError('Entry cannot have both debit and credit amounts')
    
    @property
    def amount(self):
        """Get the non-zero amount."""
        return self.debit_amount if self.debit_amount > 0 else self.credit_amount
    
    @property
    def entry_type(self):
        """Get entry type (debit or credit)."""
        return 'debit' if self.debit_amount > 0 else 'credit'


class FinancialPeriodManager(models.Manager):
    """Custom manager for FinancialPeriod model."""
    
    def open(self):
        """Return open periods."""
        return self.filter(status='open')
    
    def closed(self):
        """Return closed periods."""
        return self.filter(status='closed')
    
    def current(self):
        """Return current period."""
        today = timezone.now().date()
        return self.filter(
            start_date__lte=today,
            end_date__gte=today,
            status='open'
        ).first()


class FinancialPeriod(TenantAwareModel):
    """
    🟢 WORKING: Financial periods for accounting and reporting.
    Manages accounting periods with opening and closing procedures.
    """
    PERIOD_TYPES = [
        ('month', 'Monthly'),
        ('quarter', 'Quarterly'),
        ('year', 'Yearly'),
        ('custom', 'Custom Period'),
    ]
    
    STATUS_CHOICES = [
        ('open', 'Open'),
        ('closed', 'Closed'),
        ('locked', 'Locked'),
    ]
    
    period_name = models.CharField(
        max_length=100,
        help_text="Period name (e.g., 'Q1 2024', 'January 2024')"
    )
    
    start_date = models.DateField(
        help_text="Period start date"
    )
    end_date = models.DateField(
        help_text="Period end date"
    )
    
    period_type = models.CharField(
        max_length=20,
        choices=PERIOD_TYPES,
        help_text="Type of period"
    )
    
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='open',
        help_text="Period status"
    )
    
    # Period closing information
    closed_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="When period was closed"
    )
    closed_by = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        help_text="User who closed the period"
    )
    
    # Financial summaries (calculated when closing)
    total_revenue = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        default=Decimal('0.00'),
        help_text="Total revenue for period"
    )
    total_expenses = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        default=Decimal('0.00'),
        help_text="Total expenses for period"
    )
    net_income = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        default=Decimal('0.00'),
        help_text="Net income for period"
    )
    
    objects = FinancialPeriodManager()
    
    class Meta:
        db_table = 'financial_periods'
        verbose_name = 'Financial Period'
        verbose_name_plural = 'Financial Periods'
        ordering = ['-start_date']
        indexes = [
            models.Index(fields=['tenant', 'status']),
            models.Index(fields=['tenant', 'start_date', 'end_date']),
        ]
        unique_together = [['tenant', 'period_name']]
    
    def __str__(self):
        return f"{self.period_name} ({self.status})"
    
    def clean(self):
        """Model validation."""
        super().clean()
        
        if self.end_date <= self.start_date:
            raise ValidationError({'end_date': 'End date must be after start date'})
        
        # Check for overlapping periods
        overlapping = FinancialPeriod.objects.filter(
            tenant=self.tenant,
            start_date__lt=self.end_date,
            end_date__gt=self.start_date
        ).exclude(pk=self.pk)
        
        if overlapping.exists():
            raise ValidationError('Period overlaps with existing period')
    
    def is_open(self):
        """Check if period is open."""
        return self.status == 'open'
    
    def close_period(self, user=None):
        """Close the financial period."""
        if self.status != 'open':
            raise ValidationError("Only open periods can be closed")
        
        # Calculate period totals
        with transaction.atomic():
            entries = self.ledger_entries.all()
            
            # Calculate revenue (credit balances in revenue accounts)
            revenue_entries = entries.filter(
                account__account_type='revenue'
            )
            self.total_revenue = revenue_entries.aggregate(
                total=models.Sum('credit_amount') - models.Sum('debit_amount')
            )['total'] or Decimal('0.00')
            
            # Calculate expenses (debit balances in expense accounts)
            expense_entries = entries.filter(
                account__account_type='expense'
            )
            self.total_expenses = expense_entries.aggregate(
                total=models.Sum('debit_amount') - models.Sum('credit_amount')
            )['total'] or Decimal('0.00')
            
            # Calculate net income
            self.net_income = self.total_revenue - self.total_expenses
            
            # Update status
            self.status = 'closed'
            self.closed_at = timezone.now()
            if user:
                self.closed_by = user
            
            self.save()
    
    def reopen_period(self):
        """Reopen a closed period."""
        if self.status != 'closed':
            raise ValidationError("Only closed periods can be reopened")
        
        self.status = 'open'
        self.closed_at = None
        self.closed_by = None
        self.save()


class AccountReconciliationManager(models.Manager):
    """Custom manager for AccountReconciliation model."""
    
    def pending(self):
        """Return pending reconciliations."""
        return self.filter(status='pending')
    
    def reconciled(self):
        """Return reconciled accounts."""
        return self.filter(status='reconciled')


class AccountReconciliation(TenantAwareModel):
    """
    🟢 WORKING: Account reconciliation for matching book and bank balances.
    Tracks reconciliation process with detailed variance analysis.
    """
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('in_progress', 'In Progress'),
        ('reconciled', 'Reconciled'),
        ('rejected', 'Rejected'),
    ]
    
    account = models.ForeignKey(
        ChartOfAccounts,
        on_delete=models.CASCADE,
        related_name='reconciliations',
        help_text="Account being reconciled"
    )
    
    reconciliation_date = models.DateField(
        help_text="Date of reconciliation"
    )
    
    # Balances
    book_balance = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        help_text="Balance per books"
    )
    bank_balance = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        help_text="Balance per bank statement"
    )
    adjusted_book_balance = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        null=True,
        blank=True,
        help_text="Adjusted book balance after reconciliation"
    )
    
    # Reconciliation details
    outstanding_deposits = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        default=Decimal('0.00'),
        help_text="Outstanding deposits in transit"
    )
    outstanding_checks = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        default=Decimal('0.00'),
        help_text="Outstanding checks"
    )
    bank_fees = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        default=Decimal('0.00'),
        help_text="Bank fees not recorded"
    )
    interest_earned = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        default=Decimal('0.00'),
        help_text="Interest earned not recorded"
    )
    
    # Status and workflow
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='pending',
        help_text="Reconciliation status"
    )
    
    # Audit trail
    reconciled_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="When reconciliation was completed"
    )
    reconciled_by = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        help_text="User who completed reconciliation"
    )
    
    # Notes and documentation
    notes = models.TextField(
        blank=True,
        help_text="Reconciliation notes and explanations"
    )
    
    objects = AccountReconciliationManager()
    
    class Meta:
        db_table = 'financial_account_reconciliations'
        verbose_name = 'Account Reconciliation'
        verbose_name_plural = 'Account Reconciliations'
        ordering = ['-reconciliation_date']
        indexes = [
            models.Index(fields=['tenant', 'account']),
            models.Index(fields=['tenant', 'status']),
            models.Index(fields=['reconciliation_date']),
        ]
    
    def __str__(self):
        return f"Reconciliation {self.account.account_code} - {self.reconciliation_date}"
    
    @property
    def difference(self):
        """Calculate difference between book and bank balance."""
        return self.book_balance - self.bank_balance
    
    @property
    def is_balanced(self):
        """Check if reconciliation balances."""
        return abs(self.difference) < Decimal('0.01')
    
    def calculate_adjusted_balance(self):
        """Calculate adjusted book balance."""
        adjusted = self.book_balance
        adjusted += self.outstanding_deposits
        adjusted -= self.outstanding_checks
        adjusted -= self.bank_fees
        adjusted += self.interest_earned
        return adjusted
    
    def mark_as_reconciled(self, user=None):
        """Mark reconciliation as complete."""
        if self.status == 'reconciled':
            return
        
        self.adjusted_book_balance = self.calculate_adjusted_balance()
        self.status = 'reconciled'
        self.reconciled_at = timezone.now()
        if user:
            self.reconciled_by = user
        
        self.save()
        
        # Update account balance if needed
        if abs(self.difference) > Decimal('0.01'):
            self.account.current_balance = self.adjusted_book_balance
            self.account.save(update_fields=['current_balance'])


# =============================================================================
# FEE MANAGEMENT
# =============================================================================

class FeeManager(models.Manager):
    """Custom manager for Fee model."""
    
    def active(self):
        """Return only active fees."""
        return self.filter(is_active=True)
    
    def by_type(self, fee_type):
        """Return fees by type."""
        return self.filter(fee_type=fee_type, is_active=True)
    
    def recurring(self):
        """Return recurring fees."""
        return self.filter(is_recurring=True, is_active=True)
    
    def one_time(self):
        """Return one-time fees."""
        return self.filter(is_recurring=False, is_active=True)


class Fee(TenantAwareModel):
    """
    🟢 WORKING: Fee model for various types of charges.
    Supports one-time and recurring fees with flexible calculation rules.
    """
    FEE_TYPES = [
        ('application', 'Application Fee'),
        ('security_deposit', 'Security Deposit'),
        ('pet', 'Pet Fee'),
        ('parking', 'Parking Fee'),
        ('storage', 'Storage Fee'),
        ('utility', 'Utility Fee'),
        ('maintenance', 'Maintenance Fee'),
        ('amenity', 'Amenity Fee'),
        ('late', 'Late Fee'),
        ('returned_check', 'Returned Check Fee'),
        ('key_replacement', 'Key Replacement'),
        ('cleaning', 'Cleaning Fee'),
        ('damage', 'Damage Fee'),
        ('admin', 'Administrative Fee'),
        ('other', 'Other Fee'),
    ]
    
    RECURRENCE_PERIODS = [
        ('weekly', 'Weekly'),
        ('biweekly', 'Bi-weekly'),
        ('monthly', 'Monthly'),
        ('quarterly', 'Quarterly'),
        ('annually', 'Annually'),
    ]
    
    fee_name = models.CharField(
        max_length=100,
        help_text="Name of the fee"
    )
    fee_type = models.CharField(
        max_length=30,
        choices=FEE_TYPES,
        help_text="Type of fee"
    )
    
    # Amount and calculation
    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.00'))],
        help_text="Fee amount"
    )
    
    # Recurring fee properties
    is_recurring = models.BooleanField(
        default=False,
        help_text="Whether this fee recurs"
    )
    recurrence_period = models.CharField(
        max_length=20,
        choices=RECURRENCE_PERIODS,
        blank=True,
        help_text="How often the fee recurs"
    )
    
    # Proration
    is_prorated = models.BooleanField(
        default=False,
        help_text="Whether fee can be prorated"
    )
    proration_method = models.CharField(
        max_length=20,
        choices=[
            ('daily', 'Daily Proration'),
            ('monthly', 'Monthly Proration'),
        ],
        default='daily',
        blank=True,
        help_text="Method for proration calculation"
    )
    
    # Usage-based fees
    is_usage_based = models.BooleanField(
        default=False,
        help_text="Whether fee is based on usage"
    )
    usage_unit = models.CharField(
        max_length=20,
        blank=True,
        help_text="Unit of measurement for usage (kWh, gallons, etc.)"
    )
    
    # Tax settings
    is_taxable = models.BooleanField(
        default=False,
        help_text="Whether fee is subject to tax"
    )
    tax_rate = models.DecimalField(
        max_digits=5,
        decimal_places=4,
        default=Decimal('0.0000'),
        help_text="Tax rate for this fee"
    )
    
    # Status and metadata
    is_active = models.BooleanField(
        default=True,
        help_text="Whether fee is active"
    )
    is_mandatory = models.BooleanField(
        default=False,
        help_text="Whether fee is mandatory"
    )
    
    description = models.TextField(
        blank=True,
        help_text="Fee description"
    )
    
    # Accounting integration
    revenue_account = models.ForeignKey(
        ChartOfAccounts,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        help_text="Revenue account for this fee"
    )
    
    objects = FeeManager()
    
    class Meta:
        db_table = 'financial_fees'
        verbose_name = 'Fee'
        verbose_name_plural = 'Fees'
        ordering = ['fee_name']
        indexes = [
            models.Index(fields=['tenant', 'fee_type']),
            models.Index(fields=['tenant', 'is_active']),
            models.Index(fields=['tenant', 'is_recurring']),
        ]
        unique_together = [['tenant', 'fee_name']]
    
    def __str__(self):
        return f"{self.fee_name} - ${self.amount}"
    
    def clean(self):
        """Model validation."""
        super().clean()
        
        if self.is_recurring and not self.recurrence_period:
            raise ValidationError({'recurrence_period': 'Recurrence period required for recurring fees'})
        
        if self.is_usage_based and not self.usage_unit:
            raise ValidationError({'usage_unit': 'Usage unit required for usage-based fees'})
        
        if self.tax_rate < 0 or self.tax_rate > 1:
            raise ValidationError({'tax_rate': 'Tax rate must be between 0 and 100%'})
    
    def calculate_prorated_amount(self, days_used, total_days):
        """Calculate prorated fee amount."""
        if not self.is_prorated:
            return self.amount
        
        if total_days == 0:
            return Decimal('0.00')
        
        prorated_amount = (self.amount * days_used) / total_days
        return prorated_amount.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
    
    def calculate_usage_fee(self, usage_quantity):
        """Calculate usage-based fee amount."""
        if not self.is_usage_based:
            return self.amount
        
        total_amount = self.amount * Decimal(str(usage_quantity))
        return total_amount.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
    
    def calculate_tax(self, base_amount=None):
        """Calculate tax amount for this fee."""
        if not self.is_taxable:
            return Decimal('0.00')
        
        if base_amount is None:
            base_amount = self.amount
        
        tax_amount = base_amount * self.tax_rate
        return tax_amount.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
    
    def calculate_total_amount(self, usage_quantity=None, days_used=None, total_days=None):
        """Calculate total fee amount including tax."""
        base_amount = self.amount
        
        # Apply usage calculation
        if self.is_usage_based and usage_quantity is not None:
            base_amount = self.calculate_usage_fee(usage_quantity)
        
        # Apply proration
        if self.is_prorated and days_used is not None and total_days is not None:
            base_amount = self.calculate_prorated_amount(days_used, total_days)
        
        # Calculate tax
        tax_amount = self.calculate_tax(base_amount)
        
        return base_amount + tax_amount


class FeeRuleManager(models.Manager):
    """Custom manager for FeeRule model."""
    
    def active(self):
        """Return only active fee rules."""
        return self.filter(is_active=True)
    
    def for_event(self, event_type):
        """Return rules for specific trigger event."""
        return self.filter(trigger_event=event_type, is_active=True)


class FeeRule(TenantAwareModel):
    """
    🟢 WORKING: Fee rule for automated fee application.
    Defines conditions and actions for automatic fee charging.
    """
    TRIGGER_EVENTS = [
        ('payment_overdue', 'Payment Overdue'),
        ('lease_renewal', 'Lease Renewal'),
        ('early_termination', 'Early Termination'),
        ('returned_payment', 'Returned Payment'),
        ('maintenance_request', 'Maintenance Request'),
        ('lease_signing', 'Lease Signing'),
        ('move_in', 'Move In'),
        ('move_out', 'Move Out'),
        ('pet_added', 'Pet Added'),
        ('parking_assigned', 'Parking Assigned'),
        ('utility_usage', 'Utility Usage Threshold'),
        ('other', 'Other Event'),
    ]
    
    rule_name = models.CharField(
        max_length=100,
        help_text="Name of the fee rule"
    )
    
    trigger_event = models.CharField(
        max_length=30,
        choices=TRIGGER_EVENTS,
        help_text="Event that triggers this rule"
    )
    
    # Fee to apply
    fee = models.ForeignKey(
        Fee,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        help_text="Fee to apply (if not using dynamic amount)"
    )
    fee_amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        null=True,
        blank=True,
        help_text="Dynamic fee amount (overrides fee.amount)"
    )
    
    # Rule conditions (JSON for flexibility)
    conditions = models.JSONField(
        default=dict,
        help_text="Conditions that must be met for rule to apply"
    )
    
    # Grace period and timing
    grace_period_days = models.PositiveIntegerField(
        default=0,
        help_text="Grace period before rule applies"
    )
    max_applications = models.PositiveIntegerField(
        null=True,
        blank=True,
        help_text="Maximum times this rule can be applied (optional)"
    )
    
    # Status and metadata
    is_active = models.BooleanField(
        default=True,
        help_text="Whether rule is active"
    )
    priority = models.PositiveIntegerField(
        default=1,
        help_text="Rule priority (higher number = higher priority)"
    )
    
    description = models.TextField(
        blank=True,
        help_text="Rule description"
    )
    
    # Statistics
    times_applied = models.PositiveIntegerField(
        default=0,
        help_text="Number of times rule has been applied"
    )
    total_fees_generated = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        default=Decimal('0.00'),
        help_text="Total fees generated by this rule"
    )
    
    objects = FeeRuleManager()
    
    class Meta:
        db_table = 'financial_fee_rules'
        verbose_name = 'Fee Rule'
        verbose_name_plural = 'Fee Rules'
        ordering = ['-priority', 'rule_name']
        indexes = [
            models.Index(fields=['tenant', 'trigger_event']),
            models.Index(fields=['tenant', 'is_active']),
            models.Index(fields=['priority']),
        ]
        unique_together = [['tenant', 'rule_name']]
    
    def __str__(self):
        return f"{self.rule_name} ({self.trigger_event})"
    
    def evaluate_conditions(self, context_data):
        """
        Evaluate rule conditions against provided context data.
        
        Args:
            context_data: Dict containing data to evaluate against conditions
            
        Returns:
            bool: True if all conditions are met
        """
        if not self.conditions:
            return True
        
        for field, condition in self.conditions.items():
            if field not in context_data:
                return False
            
            value = context_data[field]
            
            if isinstance(condition, dict):
                # Complex condition with operators
                for operator, expected in condition.items():
                    if operator == 'eq' and value != expected:
                        return False
                    elif operator == 'gt' and value <= expected:
                        return False
                    elif operator == 'gte' and value < expected:
                        return False
                    elif operator == 'lt' and value >= expected:
                        return False
                    elif operator == 'lte' and value > expected:
                        return False
                    elif operator == 'in' and value not in expected:
                        return False
                    elif operator == 'not_in' and value in expected:
                        return False
            else:
                # Simple equality condition
                if value != condition:
                    return False
        
        return True
    
    def can_apply(self, context_data):
        """
        Check if rule can be applied given current context.
        
        Args:
            context_data: Dict containing context for evaluation
            
        Returns:
            tuple: (can_apply: bool, reason: str)
        """
        if not self.is_active:
            return False, "Rule is not active"
        
        if self.max_applications and self.times_applied >= self.max_applications:
            return False, f"Rule has reached maximum applications ({self.max_applications})"
        
        if not self.evaluate_conditions(context_data):
            return False, "Rule conditions not met"
        
        # Check grace period if applicable
        if self.grace_period_days > 0:
            # This would need additional logic based on trigger event
            # For now, assume grace period is handled by caller
            pass
        
        return True, "Rule can be applied"
    
    def apply_rule(self, context_data, user=None):
        """
        Apply the fee rule and create appropriate records.
        
        Args:
            context_data: Context data for rule application
            user: User applying the rule
            
        Returns:
            tuple: (success: bool, result: dict)
        """
        can_apply, reason = self.can_apply(context_data)
        if not can_apply:
            return False, {'error': reason}
        
        try:
            # Determine fee amount
            if self.fee_amount:
                amount = self.fee_amount
                fee_name = self.rule_name
            elif self.fee:
                amount = self.fee.amount
                fee_name = self.fee.fee_name
            else:
                return False, {'error': 'No fee or fee amount specified'}
            
            # Update statistics
            self.times_applied += 1
            self.total_fees_generated += amount
            self.save(update_fields=['times_applied', 'total_fees_generated'])
            
            return True, {
                'amount': amount,
                'fee_name': fee_name,
                'rule_applied': self.rule_name
            }
            
        except Exception as e:
            return False, {'error': str(e)}


class FeeWaiverManager(models.Manager):
    """Custom manager for FeeWaiver model."""
    
    def approved(self):
        """Return approved waivers."""
        return self.filter(status='approved')
    
    def pending(self):
        """Return pending waivers."""
        return self.filter(status='pending')


class FeeWaiver(TenantAwareModel):
    """
    🟢 WORKING: Fee waiver for reducing or eliminating fees.
    Supports partial and full waivers with approval workflow.
    """
    WAIVER_TYPES = [
        ('full', 'Full Waiver'),
        ('partial', 'Partial Waiver'),
        ('percentage', 'Percentage Waiver'),
    ]
    
    STATUS_CHOICES = [
        ('pending', 'Pending Approval'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
        ('expired', 'Expired'),
    ]
    
    fee = models.ForeignKey(
        Fee,
        on_delete=models.CASCADE,
        related_name='waivers',
        help_text="Fee being waived"
    )
    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='fee_waivers',
        help_text="User receiving the waiver"
    )
    
    waiver_type = models.CharField(
        max_length=20,
        choices=WAIVER_TYPES,
        help_text="Type of waiver"
    )
    
    # Waiver amounts
    waiver_amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        null=True,
        blank=True,
        help_text="Fixed waiver amount (for partial waiver)"
    )
    waiver_percentage = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal('0.00')), MaxValueValidator(Decimal('100.00'))],
        help_text="Waiver percentage (for percentage waiver)"
    )
    
    # Approval workflow
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='pending',
        help_text="Waiver status"
    )
    reason = models.TextField(
        help_text="Reason for waiver request"
    )
    
    # Authorization
    authorized_by = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='authorized_waivers',
        help_text="User who authorized the waiver"
    )
    approved_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="When waiver was approved"
    )
    
    # Validity
    valid_from = models.DateField(
        null=True,
        blank=True,
        help_text="Waiver valid from date"
    )
    valid_until = models.DateField(
        null=True,
        blank=True,
        help_text="Waiver expiration date"
    )
    
    # Usage tracking
    times_used = models.PositiveIntegerField(
        default=0,
        help_text="Number of times waiver has been used"
    )
    total_amount_waived = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
        help_text="Total amount waived"
    )
    
    objects = FeeWaiverManager()
    
    class Meta:
        db_table = 'financial_fee_waivers'
        verbose_name = 'Fee Waiver'
        verbose_name_plural = 'Fee Waivers'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['tenant', 'user']),
            models.Index(fields=['tenant', 'fee']),
            models.Index(fields=['tenant', 'status']),
            models.Index(fields=['valid_from', 'valid_until']),
        ]
    
    def __str__(self):
        return f"Waiver for {self.fee.fee_name} - {self.user.get_full_name()} ({self.status})"
    
    def save(self, *args, **kwargs):
        """Custom save method."""
        if self.status == 'approved' and not self.approved_at:
            self.approved_at = timezone.now()
        super().save(*args, **kwargs)
    
    def clean(self):
        """Model validation."""
        super().clean()
        
        if self.waiver_type == 'partial' and not self.waiver_amount:
            raise ValidationError({'waiver_amount': 'Waiver amount required for partial waiver'})
        
        if self.waiver_type == 'percentage' and not self.waiver_percentage:
            raise ValidationError({'waiver_percentage': 'Waiver percentage required for percentage waiver'})
        
        if self.valid_from and self.valid_until and self.valid_until <= self.valid_from:
            raise ValidationError({'valid_until': 'Valid until date must be after valid from date'})
    
    @property
    def is_active(self):
        """Check if waiver is currently active."""
        if self.status != 'approved':
            return False
        
        today = timezone.now().date()
        
        if self.valid_from and today < self.valid_from:
            return False
        
        if self.valid_until and today > self.valid_until:
            return False
        
        return True
    
    @property
    def effective_fee_amount(self):
        """Calculate effective fee amount after waiver."""
        if not self.is_active:
            return self.fee.amount
        
        if self.waiver_type == 'full':
            return Decimal('0.00')
        elif self.waiver_type == 'partial':
            return max(Decimal('0.00'), self.fee.amount - self.waiver_amount)
        elif self.waiver_type == 'percentage':
            waiver_amount = self.fee.amount * (self.waiver_percentage / Decimal('100'))
            return max(Decimal('0.00'), self.fee.amount - waiver_amount)
        
        return self.fee.amount
    
    @property
    def waiver_amount_calculated(self):
        """Calculate actual waiver amount."""
        if not self.is_active:
            return Decimal('0.00')
        
        return self.fee.amount - self.effective_fee_amount
    
    def approve_waiver(self, authorized_by=None):
        """Approve the waiver."""
        if self.status != 'pending':
            raise ValidationError("Only pending waivers can be approved")
        
        self.status = 'approved'
        self.approved_at = timezone.now()
        if authorized_by:
            self.authorized_by = authorized_by
        
        self.save()
    
    def reject_waiver(self, reason=None):
        """Reject the waiver."""
        if self.status != 'pending':
            raise ValidationError("Only pending waivers can be rejected")
        
        self.status = 'rejected'
        if reason:
            self.reason = f"{self.reason}\n\nRejection reason: {reason}"
        
        self.save()
    
    def use_waiver(self, amount_used=None):
        """Record usage of the waiver."""
        if not self.is_active:
            raise ValidationError("Waiver is not active")
        
        if amount_used is None:
            amount_used = self.waiver_amount_calculated
        
        self.times_used += 1
        self.total_amount_waived += amount_used
        self.save(update_fields=['times_used', 'total_amount_waived'])


# =============================================================================
# BILLING AND INVOICING
# =============================================================================

class InvoiceManager(models.Manager):
    """Custom manager for Invoice model."""
    
    def draft(self):
        """Return draft invoices."""
        return self.filter(status='draft')
    
    def sent(self):
        """Return sent invoices."""
        return self.filter(status='sent')
    
    def paid(self):
        """Return paid invoices."""
        return self.filter(status='paid')
    
    def overdue(self):
        """Return overdue invoices."""
        today = timezone.now().date()
        return self.filter(
            due_date__lt=today,
            status__in=['sent', 'partial']
        )
    
    def for_period(self, start_date, end_date):
        """Return invoices for date range."""
        return self.filter(invoice_date__range=[start_date, end_date])


class Invoice(TenantAwareModel):
    """
    🟢 WORKING: Invoice model for billing customers.
    Supports line items, tax calculations, and payment tracking.
    """
    STATUS_CHOICES = [
        ('draft', 'Draft'),
        ('sent', 'Sent'),
        ('partial', 'Partially Paid'),
        ('paid', 'Paid'),
        ('overdue', 'Overdue'),
        ('cancelled', 'Cancelled'),
    ]
    
    # Invoice identification
    invoice_number = models.CharField(
        max_length=50,
        unique=True,
        db_index=True,
        help_text="Unique invoice number"
    )
    
    # Customer relationship
    customer = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='invoices',
        help_text="Customer being billed"
    )
    
    # Generic foreign key for linking to any model (lease, property, etc.)
    reference_type = models.ForeignKey(
        ContentType,
        on_delete=models.CASCADE,
        null=True,
        blank=True
    )
    reference_id = models.CharField(
        max_length=100,
        null=True,
        blank=True
    )
    reference_object = GenericForeignKey('reference_type', 'reference_id')
    
    # Invoice dates
    invoice_date = models.DateField(
        help_text="Date invoice was created"
    )
    due_date = models.DateField(
        help_text="Payment due date"
    )
    
    # Financial amounts
    subtotal = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
        help_text="Subtotal before tax"
    )
    tax_amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal('0.00'),
        help_text="Total tax amount"
    )
    discount_amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal('0.00'),
        help_text="Discount amount"
    )
    total_amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        help_text="Total invoice amount"
    )
    amount_paid = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
        help_text="Amount paid towards invoice"
    )
    
    # Status and metadata
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='draft',
        help_text="Invoice status"
    )
    
    # Billing information
    bill_to_name = models.CharField(
        max_length=200,
        help_text="Bill to name"
    )
    bill_to_address = models.JSONField(
        default=dict,
        help_text="Billing address"
    )
    
    # Payment information
    payment_terms = models.CharField(
        max_length=50,
        default='Net 30',
        help_text="Payment terms"
    )
    
    # Timestamps
    sent_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="When invoice was sent"
    )
    paid_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="When invoice was fully paid"
    )
    
    # Notes
    notes = models.TextField(
        blank=True,
        help_text="Invoice notes"
    )
    
    objects = InvoiceManager()
    
    class Meta:
        db_table = 'financial_invoices'
        verbose_name = 'Invoice'
        verbose_name_plural = 'Invoices'
        ordering = ['-invoice_date']
        indexes = [
            models.Index(fields=['tenant', 'customer']),
            models.Index(fields=['tenant', 'status']),
            models.Index(fields=['invoice_number']),
            models.Index(fields=['invoice_date']),
            models.Index(fields=['due_date']),
        ]
        unique_together = [['tenant', 'invoice_number']]
    
    def __str__(self):
        return f"Invoice {self.invoice_number} - ${self.total_amount} ({self.status})"
    
    def save(self, *args, **kwargs):
        """Custom save method with automatic field population."""
        # Generate invoice number if not provided
        if not self.invoice_number:
            self.invoice_number = self.generate_invoice_number()
        
        # Set bill_to_name if not provided
        if not self.bill_to_name:
            self.bill_to_name = self.customer.get_full_name()
        
        # Calculate total amount
        self.total_amount = self.subtotal + self.tax_amount - self.discount_amount
        
        # Update status based on payment
        if self.amount_paid >= self.total_amount and self.total_amount > 0:
            self.status = 'paid'
            if not self.paid_at:
                self.paid_at = timezone.now()
        elif self.amount_paid > 0:
            self.status = 'partial'
        
        super().save(*args, **kwargs)
    
    def generate_invoice_number(self):
        """Generate unique invoice number."""
        today = timezone.now().date()
        prefix = f"INV{today.strftime('%Y%m')}"
        
        # Get last invoice number for this month
        last_invoice = Invoice.objects.filter(
            tenant=self.tenant,
            invoice_number__startswith=prefix
        ).order_by('-invoice_number').first()
        
        if last_invoice:
            # Extract sequence number and increment
            try:
                last_seq = int(last_invoice.invoice_number[-4:])
                new_seq = last_seq + 1
            except (ValueError, IndexError):
                new_seq = 1
        else:
            new_seq = 1
        
        return f"{prefix}{new_seq:04d}"
    
    @property
    def balance_due(self):
        """Calculate remaining balance due."""
        return self.total_amount - self.amount_paid
    
    @property
    def is_overdue(self):
        """Check if invoice is overdue."""
        if self.status == 'paid':
            return False
        return timezone.now().date() > self.due_date
    
    @property
    def days_overdue(self):
        """Calculate days invoice is overdue."""
        if not self.is_overdue:
            return 0
        return (timezone.now().date() - self.due_date).days
    
    def calculate_totals(self):
        """Calculate invoice totals from line items."""
        items = self.items.all()
        
        self.subtotal = items.aggregate(
            total=models.Sum('total_price')
        )['total'] or Decimal('0.00')
        
        # Calculate tax (simplified - would need more complex tax logic)
        self.tax_amount = Decimal('0.00')  # Placeholder
        
        self.total_amount = self.subtotal + self.tax_amount - self.discount_amount
        
        self.save(update_fields=['subtotal', 'tax_amount', 'total_amount'])
    
    def send_invoice(self):
        """Send invoice to customer."""
        if self.status != 'draft':
            raise ValidationError("Only draft invoices can be sent")
        
        self.status = 'sent'
        self.sent_at = timezone.now()
        self.save(update_fields=['status', 'sent_at'])
    
    def mark_as_paid(self, amount=None, payment_date=None):
        """Mark invoice as paid."""
        self.amount_paid = amount or self.total_amount
        self.status = 'paid'
        self.paid_at = payment_date or timezone.now()
        self.save(update_fields=['amount_paid', 'status', 'paid_at'])
    
    def add_payment(self, amount, payment_date=None):
        """Add a payment to the invoice."""
        self.amount_paid += amount
        
        if self.amount_paid >= self.total_amount:
            self.status = 'paid'
            self.paid_at = payment_date or timezone.now()
        else:
            self.status = 'partial'
        
        self.save(update_fields=['amount_paid', 'status', 'paid_at'])


class InvoiceItem(TenantAwareModel):
    """
    🟢 WORKING: Invoice line item model.
    Represents individual charges on an invoice.
    """
    invoice = models.ForeignKey(
        Invoice,
        on_delete=models.CASCADE,
        related_name='items',
        help_text="Parent invoice"
    )
    
    # Item details
    description = models.CharField(
        max_length=200,
        help_text="Item description"
    )
    quantity = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal('1.00'),
        validators=[MinValueValidator(Decimal('0.01'))],
        help_text="Quantity"
    )
    unit_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.00'))],
        help_text="Price per unit"
    )
    total_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        help_text="Total line item price"
    )
    
    # Optional fee reference
    fee = models.ForeignKey(
        Fee,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        help_text="Associated fee (if applicable)"
    )
    
    # Tax information
    is_taxable = models.BooleanField(
        default=False,
        help_text="Whether item is taxable"
    )
    tax_rate = models.DecimalField(
        max_digits=5,
        decimal_places=4,
        default=Decimal('0.0000'),
        help_text="Tax rate for this item"
    )
    tax_amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal('0.00'),
        help_text="Tax amount for this item"
    )
    
    class Meta:
        db_table = 'financial_invoice_items'
        verbose_name = 'Invoice Item'
        verbose_name_plural = 'Invoice Items'
        ordering = ['id']
        indexes = [
            models.Index(fields=['tenant', 'invoice']),
        ]
    
    def __str__(self):
        return f"{self.description} - ${self.total_price}"
    
    def save(self, *args, **kwargs):
        """Custom save method with automatic calculation."""
        # Calculate total price
        self.total_price = self.quantity * self.unit_price
        
        # Calculate tax
        if self.is_taxable and self.tax_rate > 0:
            self.tax_amount = self.total_price * self.tax_rate
            self.total_price += self.tax_amount
        
        super().save(*args, **kwargs)
        
        # Update invoice totals
        if self.invoice_id:
            self.invoice.calculate_totals()
    
    def clean(self):
        """Model validation."""
        super().clean()
        
        if self.quantity <= 0:
            raise ValidationError({'quantity': 'Quantity must be positive'})
        
        if self.unit_price < 0:
            raise ValidationError({'unit_price': 'Unit price cannot be negative'})


class StatementManager(models.Manager):
    """Custom manager for Statement model."""
    
    def for_customer(self, customer):
        """Return statements for specific customer."""
        return self.filter(customer=customer)
    
    def for_period(self, start_date, end_date):
        """Return statements for date range."""
        return self.filter(statement_date__range=[start_date, end_date])


class Statement(TenantAwareModel):
    """
    🟢 WORKING: Monthly statement model for customer account summary.
    Shows charges, payments, and balance for a period.
    """
    # Statement identification
    statement_number = models.CharField(
        max_length=50,
        unique=True,
        db_index=True,
        help_text="Unique statement number"
    )
    
    customer = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='statements',
        help_text="Customer for this statement"
    )
    
    # Statement period
    statement_date = models.DateField(
        help_text="Statement date"
    )
    period_start = models.DateField(
        help_text="Statement period start"
    )
    period_end = models.DateField(
        help_text="Statement period end"
    )
    
    # Balance information
    opening_balance = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
        help_text="Opening balance"
    )
    charges = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
        help_text="Total charges for period"
    )
    payments = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
        help_text="Total payments for period"
    )
    adjustments = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
        help_text="Adjustments for period"
    )
    closing_balance = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        help_text="Closing balance"
    )
    
    # Status
    is_sent = models.BooleanField(
        default=False,
        help_text="Whether statement has been sent"
    )
    sent_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="When statement was sent"
    )
    
    objects = StatementManager()
    
    class Meta:
        db_table = 'financial_statements'
        verbose_name = 'Statement'
        verbose_name_plural = 'Statements'
        ordering = ['-statement_date']
        indexes = [
            models.Index(fields=['tenant', 'customer']),
            models.Index(fields=['tenant', 'statement_date']),
            models.Index(fields=['statement_number']),
        ]
        unique_together = [['tenant', 'statement_number']]
    
    def __str__(self):
        return f"Statement {self.statement_number} - {self.customer.get_full_name()}"
    
    def save(self, *args, **kwargs):
        """Custom save method with automatic field population."""
        # Generate statement number if not provided
        if not self.statement_number:
            self.statement_number = self.generate_statement_number()
        
        # Calculate closing balance
        self.closing_balance = self.calculate_closing_balance()
        
        super().save(*args, **kwargs)
    
    def generate_statement_number(self):
        """Generate unique statement number."""
        date_str = self.statement_date.strftime('%Y%m')
        prefix = f"STMT{date_str}"
        
        # Get last statement number for this month
        last_statement = Statement.objects.filter(
            tenant=self.tenant,
            statement_number__startswith=prefix
        ).order_by('-statement_number').first()
        
        if last_statement:
            try:
                last_seq = int(last_statement.statement_number[-4:])
                new_seq = last_seq + 1
            except (ValueError, IndexError):
                new_seq = 1
        else:
            new_seq = 1
        
        return f"{prefix}{new_seq:04d}"
    
    def calculate_closing_balance(self):
        """Calculate closing balance."""
        return self.opening_balance + self.charges - self.payments + self.adjustments
    
    def send_statement(self):
        """Send statement to customer."""
        self.is_sent = True
        self.sent_at = timezone.now()
        self.save(update_fields=['is_sent', 'sent_at'])


class BulkBillingManager(models.Manager):
    """Custom manager for BulkBilling model."""
    
    def pending(self):
        """Return pending bulk billing operations."""
        return self.filter(status='pending')
    
    def processing(self):
        """Return processing bulk billing operations."""
        return self.filter(status='processing')
    
    def completed(self):
        """Return completed bulk billing operations."""
        return self.filter(status='completed')


class BulkBilling(TenantAwareModel):
    """
    🟢 WORKING: Bulk billing operations for mass invoice generation.
    Handles batch processing of invoices with progress tracking.
    """
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('processing', 'Processing'),
        ('completed', 'Completed'),
        ('failed', 'Failed'),
        ('cancelled', 'Cancelled'),
    ]
    
    # Bulk billing identification
    billing_name = models.CharField(
        max_length=200,
        help_text="Name/description of bulk billing operation"
    )
    billing_date = models.DateField(
        help_text="Date of bulk billing"
    )
    
    # Billing criteria
    billing_criteria = models.JSONField(
        default=dict,
        help_text="Criteria for selecting customers to bill"
    )
    
    # Status and progress
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='pending',
        help_text="Bulk billing status"
    )
    
    # Results tracking
    total_customers = models.PositiveIntegerField(
        default=0,
        help_text="Total customers to bill"
    )
    total_invoices = models.PositiveIntegerField(
        default=0,
        help_text="Total invoices generated"
    )
    successful_count = models.PositiveIntegerField(
        default=0,
        help_text="Number of successful invoices"
    )
    failed_count = models.PositiveIntegerField(
        default=0,
        help_text="Number of failed invoices"
    )
    total_amount = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        default=Decimal('0.00'),
        help_text="Total amount of all invoices"
    )
    
    # Processing information
    started_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="When bulk billing started"
    )
    completed_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="When bulk billing completed"
    )
    
    # User who initiated
    initiated_by = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        help_text="User who initiated bulk billing"
    )
    
    # Error tracking
    errors = models.JSONField(
        default=list,
        blank=True,
        help_text="List of errors encountered during processing"
    )
    
    objects = BulkBillingManager()
    
    class Meta:
        db_table = 'financial_bulk_billing'
        verbose_name = 'Bulk Billing'
        verbose_name_plural = 'Bulk Billing Operations'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['tenant', 'status']),
            models.Index(fields=['tenant', 'billing_date']),
        ]
    
    def __str__(self):
        return f"Bulk Billing: {self.billing_name} ({self.status})"
    
    def execute_billing(self):
        """Execute the bulk billing operation."""
        if self.status != 'pending':
            raise ValidationError("Only pending bulk billing can be executed")
        
        self.status = 'processing'
        self.started_at = timezone.now()
        self.save(update_fields=['status', 'started_at'])
        
        # This would be implemented as a background task
        # For now, just update status
        return True
    
    def mark_as_completed(self, successful_count=0, failed_count=0, total_amount=None):
        """Mark bulk billing as completed."""
        self.status = 'completed'
        self.completed_at = timezone.now()
        self.successful_count = successful_count
        self.failed_count = failed_count
        self.total_invoices = successful_count + failed_count
        
        if total_amount is not None:
            self.total_amount = total_amount
        
        self.save(update_fields=[
            'status', 'completed_at', 'successful_count', 
            'failed_count', 'total_invoices', 'total_amount'
        ])
    
    def add_error(self, customer_id, error_message):
        """Add an error to the error list."""
        error_entry = {
            'customer_id': str(customer_id),
            'error': error_message,
            'timestamp': timezone.now().isoformat()
        }
        self.errors.append(error_entry)
        self.save(update_fields=['errors'])
    
    @property
    def success_rate(self):
        """Calculate success rate percentage."""
        if self.total_invoices == 0:
            return Decimal('0.00')
        
        rate = (self.successful_count / self.total_invoices) * 100
        return Decimal(str(rate)).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
    
    @property
    def progress_percentage(self):
        """Calculate progress percentage."""
        if self.total_customers == 0:
            return Decimal('0.00')
        
        processed = self.successful_count + self.failed_count
        progress = (processed / self.total_customers) * 100
        return Decimal(str(progress)).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)