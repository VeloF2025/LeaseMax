"""
Lease and LeasePayment models for LeaseMax - TDD GREEN Phase
Comprehensive lease management with payment tracking and multi-tenancy support.
"""

from decimal import Decimal
from datetime import date, timedelta
from django.db import models
from django.core.validators import MinValueValidator, MaxValueValidator
from django.core.exceptions import ValidationError
from django.utils import timezone
from apps.core.models import TenantAwareModel
import uuid


class LeaseManager(models.Manager):
    """Custom manager for Lease model with status-based filtering."""
    
    def active(self):
        """Return only active leases."""
        return self.filter(status='active')
    
    def expired(self):
        """Return expired leases."""
        return self.filter(status='expired')
    
    def expiring_soon(self, days=30):
        """Return leases expiring within specified days."""
        cutoff_date = timezone.now().date() + timedelta(days=days)
        return self.filter(
            status='active',
            end_date__lte=cutoff_date
        )


class Lease(TenantAwareModel):
    """
    🟢 WORKING: Lease model representing rental agreements between tenants and property owners.
    Includes comprehensive lease terms, payment tracking, and renewal management.
    """
    # Lease Identification
    lease_id = models.CharField(
        max_length=50,
        unique=True,
        db_index=True,
        help_text="Unique lease identifier"
    )
    
    # Relationships
    unit = models.ForeignKey(
        'properties.Unit',
        on_delete=models.CASCADE,
        related_name='leases',
        help_text="Unit being leased"
    )
    lessee = models.ForeignKey(
        'users.User',
        on_delete=models.CASCADE,
        related_name='leases_as_lessee',
        help_text="Tenant/lessee of the unit"
    )
    lead = models.ForeignKey(
        'crm.Lead',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='leases',
        help_text="Original lead that resulted in this lease"
    )
    
    # Lease Dates
    start_date = models.DateField(
        help_text="Lease start date"
    )
    end_date = models.DateField(
        help_text="Lease end date"
    )
    move_in_date = models.DateField(
        null=True,
        blank=True,
        help_text="Actual move-in date"
    )
    move_out_date = models.DateField(
        null=True,
        blank=True,
        help_text="Actual move-out date"
    )
    
    # Lease Type and Status
    LEASE_TYPES = [
        ('fixed', 'Fixed-term Lease'),
        ('month_to_month', 'Month-to-Month'),
        ('lease_to_own', 'Lease-to-Own'),
    ]
    lease_type = models.CharField(
        max_length=20,
        choices=LEASE_TYPES,
        default='fixed',
        help_text="Type of lease agreement"
    )
    
    STATUS_CHOICES = [
        ('draft', 'Draft'),
        ('active', 'Active'),
        ('expired', 'Expired'),
        ('terminated', 'Terminated'),
        ('renewed', 'Renewed'),
    ]
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='draft',
        help_text="Current lease status"
    )
    
    # Financial Terms
    monthly_rent = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))],
        help_text="Monthly rent amount"
    )
    security_deposit = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.00'))],
        default=Decimal('0.00'),
        help_text="Security deposit amount"
    )
    pet_deposit = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.00'))],
        default=Decimal('0.00'),
        help_text="Pet deposit amount"
    )
    
    # Payment Terms
    payment_due_day = models.PositiveIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(28)],
        default=1,
        help_text="Day of month rent is due"
    )
    late_fee_amount = models.DecimalField(
        max_digits=8,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.00'))],
        default=Decimal('0.00'),
        help_text="Late fee amount"
    )
    late_fee_grace_period = models.PositiveIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(30)],
        default=5,
        help_text="Grace period before late fees apply (days)"
    )
    
    # Lease Terms and Conditions (JSON for flexibility)
    lease_terms = models.JSONField(
        default=dict,
        blank=True,
        help_text="Additional lease terms and conditions"
    )
    
    # Renewal Information
    auto_renew = models.BooleanField(
        default=False,
        help_text="Automatically renew lease"
    )
    renewal_notice_days = models.PositiveIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(365)],
        default=60,
        help_text="Days notice required for renewal decision"
    )
    
    # Document Attachments
    # NOTE: This would typically be a separate DocumentAttachment model
    # For now, we'll use a simple text field for document references
    document_references = models.TextField(
        blank=True,
        help_text="References to lease documents"
    )
    
    # Additional Information
    notes = models.TextField(
        blank=True,
        help_text="Internal lease notes"
    )
    special_terms = models.TextField(
        blank=True,
        help_text="Special terms or conditions"
    )
    
    # Custom manager
    objects = LeaseManager()
    
    class Meta:
        db_table = 'leases'
        verbose_name = 'Lease'
        verbose_name_plural = 'Leases'
        ordering = ['-start_date']
        indexes = [
            models.Index(fields=['tenant', 'status']),
            models.Index(fields=['tenant', 'unit']),
            models.Index(fields=['tenant', 'lessee']),
            models.Index(fields=['lease_id']),
            models.Index(fields=['start_date', 'end_date']),
            models.Index(fields=['status', 'end_date']),
        ]
        unique_together = [['tenant', 'lease_id']]
    
    def __str__(self):
        """String representation of Lease."""
        lessee_name = self.lessee.get_full_name() if self.lessee else "Unknown"
        return f"Lease for {self.unit} - {lessee_name} ({self.start_date} to {self.end_date})"
    
    def save(self, *args, **kwargs):
        """Custom save method with validation and automatic field population."""
        # Generate lease_id if not provided
        if not self.lease_id:
            self.lease_id = f"LSE{str(uuid.uuid4())[:8].upper()}"
        
        # Set move_in_date to start_date if not provided
        if not self.move_in_date:
            self.move_in_date = self.start_date
        
        super().save(*args, **kwargs)
    
    def clean(self):
        """Model validation."""
        super().clean()
        
        # Validate dates
        if self.start_date and self.end_date:
            if self.end_date <= self.start_date:
                raise ValidationError({'end_date': 'End date must be after start date'})
        
        if self.move_in_date and self.start_date:
            if self.move_in_date < self.start_date:
                raise ValidationError({'move_in_date': 'Move-in date cannot be before lease start date'})
        
        # Validate financial terms
        if self.monthly_rent <= 0:
            raise ValidationError({'monthly_rent': 'Monthly rent must be positive'})
        
        if self.security_deposit < 0:
            raise ValidationError({'security_deposit': 'Security deposit cannot be negative'})
        
        if self.pet_deposit < 0:
            raise ValidationError({'pet_deposit': 'Pet deposit cannot be negative'})
        
        # Validate payment terms
        if self.payment_due_day < 1 or self.payment_due_day > 28:
            raise ValidationError({'payment_due_day': 'Payment due day must be between 1 and 28'})
        
        if self.late_fee_amount < 0:
            raise ValidationError({'late_fee_amount': 'Late fee amount cannot be negative'})
        
        # Validate renewal notice days
        if self.renewal_notice_days <= 0:
            raise ValidationError({'renewal_notice_days': 'Renewal notice days must be positive'})
    
    @property
    def is_active(self):
        """Check if lease is currently active."""
        if self.status != 'active':
            return False
        
        today = timezone.now().date()
        return self.start_date <= today <= self.end_date
    
    @property
    def is_expired(self):
        """Check if lease has expired."""
        if self.status == 'expired':
            return True
        
        today = timezone.now().date()
        return today > self.end_date
    
    @property
    def days_until_expiry(self):
        """Calculate days until lease expires."""
        if self.is_expired:
            return 0
        
        today = timezone.now().date()
        return (self.end_date - today).days
    
    @property
    def lease_duration_months(self):
        """Calculate lease duration in months."""
        if not self.start_date or not self.end_date:
            return 0
        
        # Approximate calculation
        days = (self.end_date - self.start_date).days
        return round(days / 30.44, 1)  # Average days per month
    
    def generate_rent_payments(self, create_payments=True):
        """
        Generate monthly rent payment records for the lease period.
        Returns list of payment data or creates LeasePayment objects.
        """
        payments = []
        current_date = self.start_date
        
        while current_date <= self.end_date:
            # Find the payment due date for this month
            try:
                due_date = current_date.replace(day=self.payment_due_day)
            except ValueError:
                # Handle edge case where due day doesn't exist in month (e.g., Feb 30)
                due_date = current_date.replace(day=28)
            
            # If due date is before start date, move to next month
            if due_date < self.start_date:
                if current_date.month == 12:
                    due_date = due_date.replace(year=current_date.year + 1, month=1)
                else:
                    due_date = due_date.replace(month=current_date.month + 1)
            
            payment_data = {
                'lease': self,
                'payment_type': 'rent',
                'amount_due': self.monthly_rent,
                'due_date': due_date,
                'status': 'pending',
            }
            
            if create_payments:
                # Create LeasePayment object
                from apps.leases.models import LeasePayment
                payment, created = LeasePayment.objects.get_or_create(
                    lease=self,
                    payment_type='rent',
                    due_date=due_date,
                    defaults=payment_data
                )
                payments.append(payment)
            else:
                payments.append(payment_data)
            
            # Move to next month
            if current_date.month == 12:
                current_date = current_date.replace(year=current_date.year + 1, month=1)
            else:
                current_date = current_date.replace(month=current_date.month + 1)
        
        return payments
    
    def create_renewal(self, new_end_date, new_monthly_rent=None, **kwargs):
        """
        Create a renewal lease based on current lease.
        """
        renewal_data = {
            'unit': self.unit,
            'lessee': self.lessee,
            'start_date': self.end_date,
            'end_date': new_end_date,
            'monthly_rent': new_monthly_rent or self.monthly_rent,
            'security_deposit': self.security_deposit,
            'pet_deposit': self.pet_deposit,
            'payment_due_day': self.payment_due_day,
            'late_fee_amount': self.late_fee_amount,
            'late_fee_grace_period': self.late_fee_grace_period,
            'lease_type': self.lease_type,
            'lease_terms': self.lease_terms.copy(),
            'auto_renew': self.auto_renew,
            'renewal_notice_days': self.renewal_notice_days,
            **kwargs
        }
        
        renewal_lease = Lease.objects.create(**renewal_data)
        
        # Mark current lease as renewed
        self.status = 'renewed'
        self.save()
        
        return renewal_lease
    
    def get_total_payments(self):
        """Calculate total payments received for this lease."""
        total = self.payments.aggregate(
            total=models.Sum('amount_paid')
        )['total']
        return total or Decimal('0.00')
    
    def get_outstanding_balance(self):
        """Calculate outstanding balance for this lease."""
        payments = self.payments.aggregate(
            total_due=models.Sum('amount_due'),
            total_paid=models.Sum('amount_paid')
        )
        total_due = payments['total_due'] or Decimal('0.00')
        total_paid = payments['total_paid'] or Decimal('0.00')
        return total_due - total_paid


class LeasePaymentManager(models.Manager):
    """Custom manager for LeasePayment model with status-based filtering."""
    
    def pending(self):
        """Return only pending payments."""
        return self.filter(status='pending')
    
    def overdue(self):
        """Return overdue payments."""
        today = timezone.now().date()
        return self.filter(
            due_date__lt=today,
            status__in=['pending', 'partial']
        )
    
    def paid(self):
        """Return fully paid payments."""
        return self.filter(status='paid')


class LeasePayment(models.Model):
    """
    🟢 WORKING: LeasePayment model for tracking individual lease payments.
    Includes payment tracking, late fees, and multiple payment methods.
    """
    # Payment Identification
    payment_id = models.CharField(
        max_length=50,
        unique=True,
        db_index=True,
        help_text="Unique payment identifier"
    )
    
    # Relationship
    lease = models.ForeignKey(
        Lease,
        on_delete=models.CASCADE,
        related_name='payments',
        help_text="Associated lease"
    )
    
    # Payment Details
    PAYMENT_TYPES = [
        ('rent', 'Monthly Rent'),
        ('security_deposit', 'Security Deposit'),
        ('pet_deposit', 'Pet Deposit'),
        ('late_fee', 'Late Fee'),
        ('other', 'Other'),
    ]
    payment_type = models.CharField(
        max_length=20,
        choices=PAYMENT_TYPES,
        help_text="Type of payment"
    )
    
    # Financial Information
    amount_due = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))],
        help_text="Amount due for this payment"
    )
    amount_paid = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.00'))],
        default=Decimal('0.00'),
        help_text="Amount actually paid"
    )
    
    # Payment Dates
    due_date = models.DateField(
        help_text="Date payment is due"
    )
    payment_date = models.DateField(
        null=True,
        blank=True,
        help_text="Date payment was made"
    )
    
    # Payment Method and Status
    PAYMENT_METHODS = [
        ('bank_transfer', 'Bank Transfer'),
        ('credit_card', 'Credit Card'),
        ('cash', 'Cash'),
        ('check', 'Check'),
        ('online', 'Online Payment'),
    ]
    payment_method = models.CharField(
        max_length=20,
        choices=PAYMENT_METHODS,
        null=True,
        blank=True,
        help_text="Method of payment"
    )
    
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('partial', 'Partially Paid'),
        ('paid', 'Paid'),
        ('overdue', 'Overdue'),
        ('failed', 'Failed'),
    ]
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='pending',
        help_text="Payment status"
    )
    
    # Late Fee Information
    late_fee_applied = models.BooleanField(
        default=False,
        help_text="Whether late fee was applied"
    )
    late_fee_amount = models.DecimalField(
        max_digits=8,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.00'))],
        default=Decimal('0.00'),
        help_text="Late fee amount applied"
    )
    
    # Transaction Information
    transaction_id = models.CharField(
        max_length=100,
        null=True,
        blank=True,
        help_text="External transaction ID"
    )
    
    # Additional Information
    notes = models.TextField(
        blank=True,
        help_text="Payment notes"
    )
    
    # Timestamps
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    # Custom manager
    objects = LeasePaymentManager()
    
    class Meta:
        db_table = 'lease_payments'
        verbose_name = 'Lease Payment'
        verbose_name_plural = 'Lease Payments'
        ordering = ['-due_date']
        indexes = [
            models.Index(fields=['lease', 'status']),
            models.Index(fields=['lease', 'due_date']),
            models.Index(fields=['payment_id']),
            models.Index(fields=['due_date', 'status']),
            models.Index(fields=['payment_date']),
        ]
    
    def __str__(self):
        """String representation of LeasePayment."""
        return f"{self.payment_type.title()} - ${self.amount_due} due {self.due_date} ({self.status})"
    
    def save(self, *args, **kwargs):
        """Custom save method with validation and automatic field population."""
        # Generate payment_id if not provided
        if not self.payment_id:
            self.payment_id = f"PAY{str(uuid.uuid4())[:8].upper()}"
        
        # Update status based on payment amount
        if self.amount_paid >= self.amount_due:
            self.status = 'paid'
            if not self.payment_date:
                self.payment_date = timezone.now().date()
        elif self.amount_paid > 0:
            self.status = 'partial'
        else:
            # Check if overdue
            today = timezone.now().date()
            if self.due_date < today and self.status == 'pending':
                self.status = 'overdue'
        
        super().save(*args, **kwargs)
    
    def clean(self):
        """Model validation."""
        super().clean()
        
        # Validate financial amounts
        if self.amount_due <= 0:
            raise ValidationError({'amount_due': 'Amount due must be positive'})
        
        if self.amount_paid < 0:
            raise ValidationError({'amount_paid': 'Amount paid cannot be negative'})
        
        # Prevent overpayment (unless specifically allowed)
        if self.amount_paid > self.amount_due:
            raise ValidationError({'amount_paid': 'Amount paid cannot exceed amount due'})
        
        if self.late_fee_amount < 0:
            raise ValidationError({'late_fee_amount': 'Late fee amount cannot be negative'})
    
    @property
    def is_overdue(self):
        """Check if payment is overdue."""
        if self.status == 'paid':
            return False
        
        today = timezone.now().date()
        return self.due_date < today
    
    @property
    def days_overdue(self):
        """Calculate days payment is overdue."""
        if not self.is_overdue:
            return 0
        
        today = timezone.now().date()
        return (today - self.due_date).days
    
    @property
    def balance_due(self):
        """Calculate remaining balance due."""
        return self.amount_due - self.amount_paid
    
    def calculate_late_fee(self, use_lease_terms=True):
        """
        Calculate late fee for this payment.
        """
        if not self.is_overdue or self.status == 'paid':
            return Decimal('0.00')
        
        if use_lease_terms and self.lease:
            # Check if we're within grace period
            grace_period = self.lease.late_fee_grace_period
            if self.days_overdue <= grace_period:
                return Decimal('0.00')
            
            return self.lease.late_fee_amount
        
        # Default calculation if no lease terms
        return Decimal('50.00')  # Default late fee
    
    def apply_late_fee(self):
        """
        Apply late fee to this payment.
        """
        if self.late_fee_applied:
            return False  # Already applied
        
        late_fee = self.calculate_late_fee()
        if late_fee > 0:
            self.late_fee_applied = True
            self.late_fee_amount = late_fee
            self.amount_due += late_fee
            self.save()
            return True
        
        return False
    
    def mark_as_paid(self, amount=None, payment_date=None, payment_method=None, transaction_id=None):
        """
        Mark payment as paid with specified details.
        """
        self.amount_paid = amount or self.amount_due
        self.payment_date = payment_date or timezone.now().date()
        
        if payment_method:
            self.payment_method = payment_method
        
        if transaction_id:
            self.transaction_id = transaction_id
        
        self.status = 'paid'
        self.save()
    
    def get_payment_history(self):
        """
        Get payment history for this payment record.
        NOTE: This would typically involve a separate PaymentHistory model
        For now, this is a placeholder method.
        """
        return []