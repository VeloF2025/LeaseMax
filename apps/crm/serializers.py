"""
CRM serializers for LeaseMax.
"""
from rest_framework import serializers
from .models import Lead


class LeadSerializer(serializers.ModelSerializer):
    """
    Serializer for Lead model.
    """
    assigned_to_name = serializers.CharField(
        source='assigned_to.get_full_name',
        read_only=True
    )
    days_since_created = serializers.SerializerMethodField()
    
    class Meta:
        model = Lead
        fields = [
            'id', 'lead_id', 'tenant',
            'first_name', 'last_name', 'email', 'phone',
            'source', 'status', 'property_interest',
            'budget_min', 'budget_max', 'message',
            'assigned_to', 'assigned_to_name',
            'last_contacted', 'converted_at',
            'days_since_created', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'lead_id', 'tenant', 'created_at', 'updated_at']
    
    def get_days_since_created(self, obj):
        """Calculate days since lead was created."""
        from django.utils import timezone
        delta = timezone.now() - obj.created_at
        return delta.days


class LeadCreateSerializer(serializers.ModelSerializer):
    """
    Serializer for creating leads.
    """
    class Meta:
        model = Lead
        fields = [
            'first_name', 'last_name', 'email', 'phone',
            'source', 'property_interest',
            'budget_min', 'budget_max', 'message'
        ]
    
    def validate_email(self, value):
        """Check for duplicate emails within the tenant."""
        request = self.context.get('request')
        if request and request.user.tenant:
            existing = Lead.objects.filter(
                tenant=request.user.tenant,
                email=value
            ).exists()
            if existing:
                raise serializers.ValidationError(
                    "A lead with this email already exists."
                )
        return value


class PublicLeadCaptureSerializer(serializers.Serializer):
    """
    Serializer for public lead capture forms.
    """
    # Tenant identification
    tenant_id = serializers.CharField(required=False)
    tenant_slug = serializers.CharField(required=False)
    
    # Lead information
    first_name = serializers.CharField(max_length=100)
    last_name = serializers.CharField(max_length=100, required=False, allow_blank=True)
    email = serializers.EmailField()
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True)
    
    # Lead details
    source = serializers.ChoiceField(
        choices=['WEBSITE', 'REFERRAL', 'SOCIAL_MEDIA'],
        default='WEBSITE'
    )
    property_interest = serializers.CharField(
        max_length=500,
        required=False,
        allow_blank=True,
        help_text="Property or unit the lead is interested in"
    )
    message = serializers.CharField(
        required=False,
        allow_blank=True,
        help_text="Message from the lead"
    )
    
    def validate(self, attrs):
        """Ensure either tenant_id or tenant_slug is provided."""
        if not attrs.get('tenant_id') and not attrs.get('tenant_slug'):
            raise serializers.ValidationError(
                "Either tenant_id or tenant_slug must be provided."
            )
        return attrs