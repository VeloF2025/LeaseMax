"""
Lease Management Serializers for LeaseMax - Phase 2
Comprehensive serializers for leases, payments, and documents with tenant isolation.
"""

from rest_framework import serializers
from decimal import Decimal
from datetime import date, timedelta
from django.db import transaction, models
from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils import timezone
from apps.leases.models import Lease, LeasePayment
from apps.documents.models import Document, DocumentCategory
from apps.users.models import User
from apps.properties.models import Unit


class PaymentScheduleSerializer(serializers.ModelSerializer):
    """Serializer for lease payment schedule items."""
    
    is_overdue = serializers.ReadOnlyField()
    days_overdue = serializers.ReadOnlyField()
    balance_due = serializers.ReadOnlyField()
    
    class Meta:
        model = LeasePayment
        fields = [
            'id', 'payment_id', 'payment_type', 'amount_due', 'amount_paid',
            'due_date', 'payment_date', 'payment_method', 'status',
            'late_fee_applied', 'late_fee_amount', 'transaction_id',
            'notes', 'is_overdue', 'days_overdue', 'balance_due',
            'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'payment_id', 'created_at', 'updated_at']
    
    def validate_amount_due(self, value):
        """Ensure amount due is positive."""
        if value <= Decimal('0'):
            raise serializers.ValidationError("Amount due must be positive.")
        return value
    
    def validate_amount_paid(self, value):
        """Ensure amount paid is non-negative and not greater than amount due."""
        if value < Decimal('0'):
            raise serializers.ValidationError("Amount paid cannot be negative.")
        
        # Check against amount_due if it exists in the data
        if 'amount_due' in self.initial_data:
            amount_due = Decimal(str(self.initial_data['amount_due']))
            if value > amount_due:
                raise serializers.ValidationError("Amount paid cannot exceed amount due.")
        
        return value


class LeaseDocumentSerializer(serializers.ModelSerializer):
    """Serializer for lease-related documents."""
    
    category_name = serializers.CharField(source='category.name', read_only=True)
    uploaded_by_name = serializers.CharField(source='uploaded_by.get_full_name', read_only=True)
    file_url = serializers.CharField(source='file.url', read_only=True)
    is_expired = serializers.ReadOnlyField()
    
    class Meta:
        model = Document
        fields = [
            'id', 'title', 'description', 'category', 'category_name',
            'file', 'file_url', 'file_name', 'file_size', 'file_type',
            'status', 'is_confidential', 'uploaded_by', 'uploaded_by_name',
            'expires_at', 'is_expired', 'tags', 'metadata', 'notes',
            'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'file_name', 'file_size', 'file_type', 'file_hash',
            'created_at', 'updated_at'
        ]
    
    def validate_category(self, value):
        """Ensure category belongs to the same tenant."""
        request = self.context.get('request')
        if request and request.user.tenant != value.tenant:
            raise serializers.ValidationError("Category must belong to your tenant.")
        return value


class LeaseSerializer(serializers.ModelSerializer):
    """Comprehensive serializer for lease details with payment schedules."""
    
    # Read-only computed fields
    is_active = serializers.ReadOnlyField()
    is_expired = serializers.ReadOnlyField()
    days_until_expiry = serializers.ReadOnlyField()
    lease_duration_months = serializers.ReadOnlyField()
    
    # Related object fields
    unit_number = serializers.CharField(source='unit.unit_number', read_only=True)
    unit_address = serializers.CharField(source='unit.property_ref.full_address', read_only=True)
    lessee_name = serializers.CharField(source='lessee.get_full_name', read_only=True)
    lessee_email = serializers.CharField(source='lessee.email', read_only=True)
    
    # Nested serializers
    payments = PaymentScheduleSerializer(many=True, read_only=True)
    
    # Financial summary fields
    total_payments = serializers.SerializerMethodField()
    outstanding_balance = serializers.SerializerMethodField()
    
    class Meta:
        model = Lease
        fields = [
            'id', 'lease_id', 'unit', 'unit_number', 'unit_address',
            'lessee', 'lessee_name', 'lessee_email', 'lead',
            'start_date', 'end_date', 'move_in_date', 'move_out_date',
            'lease_type', 'status', 'monthly_rent', 'security_deposit', 'pet_deposit',
            'payment_due_day', 'late_fee_amount', 'late_fee_grace_period',
            'lease_terms', 'auto_renew', 'renewal_notice_days',
            'document_references', 'notes', 'special_terms',
            'is_active', 'is_expired', 'days_until_expiry', 'lease_duration_months',
            'total_payments', 'outstanding_balance', 'payments',
            'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'lease_id', 'created_at', 'updated_at']
    
    def get_total_payments(self, obj):
        """Calculate total payments received."""
        return str(obj.get_total_payments())
    
    def get_outstanding_balance(self, obj):
        """Calculate outstanding balance."""
        return str(obj.get_outstanding_balance())
    
    def validate_monthly_rent(self, value):
        """Ensure monthly rent is positive."""
        if value <= Decimal('0'):
            raise serializers.ValidationError("Monthly rent must be positive.")
        return value
    
    def validate(self, data):
        """Cross-field validation."""
        # Validate date logic
        if data.get('start_date') and data.get('end_date'):
            if data['end_date'] <= data['start_date']:
                raise serializers.ValidationError({
                    'end_date': 'End date must be after start date.'
                })
        
        if data.get('move_in_date') and data.get('start_date'):
            if data['move_in_date'] < data['start_date']:
                raise serializers.ValidationError({
                    'move_in_date': 'Move-in date cannot be before lease start date.'
                })
        
        # Validate payment due day
        if data.get('payment_due_day'):
            if not (1 <= data['payment_due_day'] <= 28):
                raise serializers.ValidationError({
                    'payment_due_day': 'Payment due day must be between 1 and 28.'
                })
        
        return data


class LeaseCreateSerializer(LeaseSerializer):
    """Serializer for creating new leases with validation."""
    
    # Additional fields for creation
    generate_payments = serializers.BooleanField(
        default=True,
        write_only=True,
        help_text="Whether to automatically generate payment schedule"
    )
    
    class Meta(LeaseSerializer.Meta):
        fields = LeaseSerializer.Meta.fields + ['generate_payments']
    
    def validate_unit(self, value):
        """Ensure unit is available and belongs to the same tenant."""
        request = self.context.get('request')
        
        # Check tenant isolation
        if request and request.user.tenant != value.tenant:
            raise serializers.ValidationError("Unit must belong to your tenant.")
        
        # Check if unit is available
        if not value.is_available:
            raise serializers.ValidationError("Unit is not available for lease.")
        
        # Check for overlapping active leases
        start_date = self.initial_data.get('start_date')
        end_date = self.initial_data.get('end_date')
        
        if start_date and end_date:
            overlapping_leases = Lease.objects.filter(
                unit=value,
                status='active'
            ).filter(
                models.Q(start_date__lte=end_date) & models.Q(end_date__gte=start_date)
            ).exclude(
                pk=self.instance.pk if self.instance else None
            )
            
            if overlapping_leases.exists():
                raise serializers.ValidationError(
                    "Unit has overlapping active lease for the specified dates."
                )
        
        return value
    
    def validate_lessee(self, value):
        """Ensure lessee belongs to the same tenant."""
        request = self.context.get('request')
        if request and request.user.tenant != value.tenant:
            raise serializers.ValidationError("Lessee must belong to your tenant.")
        return value
    
    @transaction.atomic
    def create(self, validated_data):
        """Create lease with payment schedule generation."""
        generate_payments = validated_data.pop('generate_payments', True)
        
        # Set tenant from request context
        validated_data['tenant'] = self.context['request'].user.tenant
        
        # Create the lease
        lease = Lease.objects.create(**validated_data)
        
        # Generate payment schedule if requested
        if generate_payments:
            lease.generate_rent_payments(create_payments=True)
        
        # Update unit status
        lease.unit.status = 'occupied'
        lease.unit.save()
        
        return lease


class LeaseUpdateSerializer(LeaseSerializer):
    """Serializer for updating lease details."""
    
    class Meta(LeaseSerializer.Meta):
        # Restrict some fields that shouldn't change after creation
        read_only_fields = LeaseSerializer.Meta.read_only_fields + [
            'unit', 'lessee', 'start_date'  # Core lease details shouldn't change
        ]
    
    def validate_status(self, value):
        """Validate status transitions."""
        if self.instance:
            current_status = self.instance.status
            
            # Define allowed status transitions
            allowed_transitions = {
                'draft': ['active', 'terminated'],
                'active': ['expired', 'terminated', 'renewed'],
                'expired': ['renewed'],
                'terminated': [],  # No transitions from terminated
                'renewed': []  # No transitions from renewed
            }
            
            if value not in allowed_transitions.get(current_status, []):
                raise serializers.ValidationError(
                    f"Cannot change status from '{current_status}' to '{value}'."
                )
        
        return value


class LeaseRenewalSerializer(serializers.Serializer):
    """Serializer for handling lease renewals."""
    
    new_end_date = serializers.DateField(
        help_text="New end date for the renewed lease"
    )
    new_monthly_rent = serializers.DecimalField(
        max_digits=10,
        decimal_places=2,
        required=False,
        help_text="New monthly rent amount (optional)"
    )
    security_deposit_adjustment = serializers.DecimalField(
        max_digits=10,
        decimal_places=2,
        required=False,
        default=Decimal('0.00'),
        help_text="Adjustment to security deposit (can be negative)"
    )
    lease_terms_updates = serializers.JSONField(
        required=False,
        help_text="Updates to lease terms and conditions"
    )
    notes = serializers.CharField(
        required=False,
        help_text="Notes about the renewal"
    )
    generate_payments = serializers.BooleanField(
        default=True,
        help_text="Whether to generate payment schedule for renewed lease"
    )
    
    def validate_new_end_date(self, value):
        """Ensure new end date is after current lease end date."""
        lease = self.context.get('lease')
        if lease and value <= lease.end_date:
            raise serializers.ValidationError(
                "New end date must be after current lease end date."
            )
        return value
    
    def validate_new_monthly_rent(self, value):
        """Ensure new monthly rent is positive if provided."""
        if value is not None and value <= Decimal('0'):
            raise serializers.ValidationError("Monthly rent must be positive.")
        return value
    
    @transaction.atomic
    def create_renewal(self, lease):
        """Create a renewal lease based on the current lease."""
        validated_data = self.validated_data
        
        # Calculate new security deposit
        new_security_deposit = lease.security_deposit + validated_data.get(
            'security_deposit_adjustment', Decimal('0.00')
        )
        
        # Merge lease terms
        new_lease_terms = lease.lease_terms.copy()
        if validated_data.get('lease_terms_updates'):
            new_lease_terms.update(validated_data['lease_terms_updates'])
        
        # Add renewal notes
        renewal_notes = f"Renewed from lease {lease.lease_id}"
        if validated_data.get('notes'):
            renewal_notes += f". {validated_data['notes']}"
        
        # Create renewal lease
        renewal_lease = lease.create_renewal(
            new_end_date=validated_data['new_end_date'],
            new_monthly_rent=validated_data.get('new_monthly_rent'),
            security_deposit=new_security_deposit,
            lease_terms=new_lease_terms,
            notes=renewal_notes
        )
        
        # Generate payment schedule if requested
        if validated_data.get('generate_payments', True):
            renewal_lease.generate_rent_payments(create_payments=True)
        
        return renewal_lease


class LeaseTerminationSerializer(serializers.Serializer):
    """Serializer for handling early lease terminations."""
    
    termination_date = serializers.DateField(
        help_text="Date of termination"
    )
    termination_reason = serializers.CharField(
        max_length=500,
        help_text="Reason for termination"
    )
    termination_fee = serializers.DecimalField(
        max_digits=10,
        decimal_places=2,
        required=False,
        default=Decimal('0.00'),
        help_text="Early termination fee"
    )
    security_deposit_returned = serializers.DecimalField(
        max_digits=10,
        decimal_places=2,
        required=False,
        help_text="Amount of security deposit returned"
    )
    final_charges = serializers.JSONField(
        required=False,
        help_text="Final charges and deductions"
    )
    notice_period_satisfied = serializers.BooleanField(
        default=False,
        help_text="Whether required notice period was satisfied"
    )
    
    def validate_termination_date(self, value):
        """Validate termination date logic."""
        lease = self.context.get('lease')
        if not lease:
            return value
        
        # Cannot terminate before lease start
        if value < lease.start_date:
            raise serializers.ValidationError(
                "Termination date cannot be before lease start date."
            )
        
        # Cannot terminate after lease end (use normal expiry instead)
        if value >= lease.end_date:
            raise serializers.ValidationError(
                "Termination date must be before lease end date for early termination."
            )
        
        return value
    
    def validate_security_deposit_returned(self, value):
        """Validate security deposit return amount."""
        if value is None:
            return value
        
        lease = self.context.get('lease')
        if lease and value > lease.security_deposit:
            raise serializers.ValidationError(
                "Returned amount cannot exceed original security deposit."
            )
        
        return value
    
    @transaction.atomic
    def terminate_lease(self, lease):
        """Terminate the lease and handle related operations."""
        validated_data = self.validated_data
        
        # Update lease status and dates
        lease.status = 'terminated'
        lease.move_out_date = validated_data['termination_date']
        
        # Add termination details to notes
        termination_info = {
            'termination_date': validated_data['termination_date'].isoformat(),
            'termination_reason': validated_data['termination_reason'],
            'termination_fee': str(validated_data.get('termination_fee', Decimal('0.00'))),
            'security_deposit_returned': str(validated_data.get('security_deposit_returned', Decimal('0.00'))),
            'notice_period_satisfied': validated_data.get('notice_period_satisfied', False),
            'final_charges': validated_data.get('final_charges', {})
        }
        
        existing_notes = lease.notes or ''
        termination_notes = f"TERMINATED: {validated_data['termination_reason']}"
        lease.notes = f"{existing_notes}\n{termination_notes}" if existing_notes else termination_notes
        
        # Store termination details in lease_terms
        lease.lease_terms['termination_details'] = termination_info
        
        lease.save()
        
        # Update unit status to available
        lease.unit.status = 'available'
        lease.unit.available_date = validated_data['termination_date']
        lease.unit.save()
        
        # Create termination fee payment if applicable
        if validated_data.get('termination_fee', Decimal('0.00')) > 0:
            LeasePayment.objects.create(
                lease=lease,
                payment_type='other',
                amount_due=validated_data['termination_fee'],
                due_date=validated_data['termination_date'],
                notes=f"Early termination fee - {validated_data['termination_reason']}"
            )
        
        return lease