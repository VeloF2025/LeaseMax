"""
Tenant serializers for LeaseMax.
"""
from rest_framework import serializers
from django.utils import timezone
from .models import Tenant, TenantDomain, TenantInvitation


class TenantSerializer(serializers.ModelSerializer):
    """
    Serializer for Tenant model.
    """
    user_count = serializers.SerializerMethodField()
    is_trial_expired = serializers.ReadOnlyField()
    days_until_trial_ends = serializers.ReadOnlyField()
    primary_domain = serializers.SerializerMethodField()
    
    class Meta:
        model = Tenant
        fields = [
            'id', 'tenant_id', 'name', 'legal_name', 'slug',
            'email', 'phone', 'address_line1', 'address_line2',
            'city', 'state_province', 'postal_code', 'country',
            'subscription_tier', 'max_users', 'max_properties', 'max_deals',
            'is_white_label', 'primary_color', 'secondary_color',
            'logo_url', 'favicon_url', 'is_active', 'is_verified',
            'created_at', 'updated_at', 'activated_at', 'trial_ends_at',
            'user_count', 'is_trial_expired', 'days_until_trial_ends',
            'primary_domain', 'settings'
        ]
        read_only_fields = [
            'id', 'tenant_id', 'created_at', 'updated_at', 'activated_at',
            'user_count', 'is_trial_expired', 'days_until_trial_ends',
            'primary_domain'
        ]
    
    def get_user_count(self, obj):
        """Get active user count for tenant."""
        return obj.users.filter(is_active=True).count()
    
    def get_primary_domain(self, obj):
        """Get primary domain for tenant."""
        primary_domain = obj.domains.filter(is_primary=True).first()
        return primary_domain.domain if primary_domain else None


class TenantCreateSerializer(serializers.ModelSerializer):
    """
    Serializer for creating tenants.
    """
    class Meta:
        model = Tenant
        fields = [
            'name', 'legal_name', 'slug', 'email', 'phone',
            'address_line1', 'address_line2', 'city',
            'state_province', 'postal_code', 'country',
            'subscription_tier'
        ]
    
    def validate_slug(self, value):
        """Ensure slug is unique."""
        if Tenant.objects.filter(slug=value).exists():
            raise serializers.ValidationError("A tenant with this slug already exists.")
        return value


class TenantUpdateSerializer(serializers.ModelSerializer):
    """
    Serializer for updating tenant information.
    """
    class Meta:
        model = Tenant
        fields = [
            'name', 'legal_name', 'email', 'phone',
            'address_line1', 'address_line2', 'city',
            'state_province', 'postal_code', 'country',
            'is_white_label', 'primary_color', 'secondary_color',
            'logo_url', 'favicon_url', 'settings'
        ]


class TenantDomainSerializer(serializers.ModelSerializer):
    """
    Serializer for TenantDomain model.
    """
    class Meta:
        model = TenantDomain
        fields = [
            'id', 'domain', 'is_primary', 'is_verified', 'ssl_enabled',
            'created_at', 'verified_at'
        ]
        read_only_fields = ['id', 'created_at', 'verified_at']
    
    def validate_domain(self, value):
        """Validate domain format and uniqueness."""
        import re
        
        # Basic domain validation
        domain_pattern = r'^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$'
        if not re.match(domain_pattern, value):
            raise serializers.ValidationError("Invalid domain format.")
        
        # Check uniqueness
        if TenantDomain.objects.filter(domain=value).exists():
            raise serializers.ValidationError("This domain is already in use.")
        
        return value


class TenantInvitationSerializer(serializers.ModelSerializer):
    """
    Serializer for TenantInvitation model.
    """
    invited_by_name = serializers.CharField(source='invited_by.get_full_name', read_only=True)
    is_expired = serializers.ReadOnlyField()
    is_accepted = serializers.ReadOnlyField()
    
    class Meta:
        model = TenantInvitation
        fields = [
            'id', 'email', 'role', 'token', 'invited_by',
            'invited_by_name', 'created_at', 'expires_at',
            'accepted_at', 'is_expired', 'is_accepted'
        ]
        read_only_fields = [
            'id', 'token', 'created_at', 'expires_at', 'accepted_at',
            'invited_by_name', 'is_expired', 'is_accepted'
        ]


class TenantInvitationCreateSerializer(serializers.ModelSerializer):
    """
    Serializer for creating tenant invitations.
    """
    class Meta:
        model = TenantInvitation
        fields = ['email', 'role']
    
    def validate_email(self, value):
        """Check if user already exists or has pending invitation."""
        from apps.users.models import User
        
        # Get tenant from context
        tenant = self.context['tenant']
        
        # Check if user already exists in this tenant
        if User.objects.filter(email=value, tenant=tenant).exists():
            raise serializers.ValidationError("User with this email already exists in the tenant.")
        
        # Check for pending invitations
        if TenantInvitation.objects.filter(
            tenant=tenant,
            email=value,
            accepted_at__isnull=True
        ).filter(expires_at__gt=timezone.now()).exists():
            raise serializers.ValidationError("A pending invitation already exists for this email.")
        
        return value
    
    def create(self, validated_data):
        """Create invitation with expiry date."""
        validated_data['tenant'] = self.context['tenant']
        validated_data['invited_by'] = self.context['request'].user
        validated_data['expires_at'] = timezone.now() + timezone.timedelta(days=7)
        
        return super().create(validated_data)


class TenantStatsSerializer(serializers.Serializer):
    """
    Serializer for tenant statistics.
    """
    users = serializers.DictField()
    properties = serializers.DictField()
    deals = serializers.DictField()
    leads = serializers.DictField()
    revenue = serializers.DictField()
    subscription = serializers.DictField()


class TenantSettingsSerializer(serializers.ModelSerializer):
    """
    Serializer for tenant settings.
    """
    class Meta:
        model = Tenant
        fields = [
            'is_white_label', 'primary_color', 'secondary_color',
            'logo_url', 'favicon_url', 'settings'
        ]
    
    def validate_primary_color(self, value):
        """Validate hex color format."""
        import re
        if value and not re.match(r'^#[0-9a-fA-F]{6}$', value):
            raise serializers.ValidationError("Invalid hex color format.")
        return value
    
    def validate_secondary_color(self, value):
        """Validate hex color format."""
        import re
        if value and not re.match(r'^#[0-9a-fA-F]{6}$', value):
            raise serializers.ValidationError("Invalid hex color format.")
        return value