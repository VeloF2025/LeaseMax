"""
Authentication serializers for LeaseMax.
"""
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from apps.users.models import User
from apps.tenants.models import Tenant


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    """
    Custom JWT token serializer with additional user info.
    """
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        
        # Add custom claims
        token['email'] = user.email
        token['first_name'] = user.first_name
        token['last_name'] = user.last_name
        token['role'] = user.role
        if user.tenant:
            token['tenant_id'] = str(user.tenant.tenant_id)
            token['tenant_name'] = user.tenant.name
        
        return token


class LoginSerializer(serializers.Serializer):
    """
    Serializer for user login.
    """
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)
    tenant_id = serializers.CharField(required=False)
    
    def validate(self, attrs):
        email = attrs.get('email')
        password = attrs.get('password')
        tenant_id = attrs.get('tenant_id')
        
        if email and password:
            # Authenticate user
            user = authenticate(
                request=self.context.get('request'),
                username=email,
                password=password
            )
            
            if not user:
                raise serializers.ValidationError('Invalid email or password.')
            
            if not user.is_active:
                raise serializers.ValidationError('User account is disabled.')
            
            # Check tenant if provided
            if tenant_id and user.tenant:
                if user.tenant.tenant_id != tenant_id:
                    raise serializers.ValidationError('User does not belong to this tenant.')
            
        else:
            raise serializers.ValidationError('Must include "email" and "password".')
        
        attrs['user'] = user
        return attrs


class UserRegistrationSerializer(serializers.ModelSerializer):
    """
    Serializer for user registration.
    """
    password = serializers.CharField(write_only=True, validators=[validate_password])
    password_confirm = serializers.CharField(write_only=True)
    tenant_id = serializers.CharField(required=False)
    invitation_token = serializers.UUIDField(required=False)
    
    class Meta:
        model = User
        fields = [
            'email', 'password', 'password_confirm',
            'first_name', 'last_name', 'phone',
            'tenant_id', 'invitation_token'
        ]
    
    def validate(self, attrs):
        if attrs['password'] != attrs['password_confirm']:
            raise serializers.ValidationError("Passwords don't match.")
        
        # Check if invitation token is provided
        invitation_token = attrs.get('invitation_token')
        if invitation_token:
            from apps.tenants.models import TenantInvitation
            try:
                invitation = TenantInvitation.objects.get(
                    token=invitation_token,
                    email=attrs['email']
                )
                if invitation.is_expired:
                    raise serializers.ValidationError("Invitation has expired.")
                if invitation.is_accepted:
                    raise serializers.ValidationError("Invitation has already been used.")
                attrs['tenant'] = invitation.tenant
                attrs['role'] = invitation.role
            except TenantInvitation.DoesNotExist:
                raise serializers.ValidationError("Invalid invitation token.")
        
        return attrs
    
    def create(self, validated_data):
        validated_data.pop('password_confirm')
        validated_data.pop('tenant_id', None)
        validated_data.pop('invitation_token', None)
        
        password = validated_data.pop('password')
        tenant = validated_data.pop('tenant', None)
        role = validated_data.pop('role', 'AGENT')
        
        user = User.objects.create_user(
            password=password,
            tenant=tenant,
            role=role,
            **validated_data
        )
        
        return user


class TenantRegistrationSerializer(serializers.ModelSerializer):
    """
    Serializer for tenant registration with owner user.
    """
    owner_email = serializers.EmailField()
    owner_password = serializers.CharField(write_only=True, validators=[validate_password])
    owner_first_name = serializers.CharField()
    owner_last_name = serializers.CharField()
    owner_phone = serializers.CharField(required=False)
    
    class Meta:
        model = Tenant
        fields = [
            'name', 'slug', 'email', 'phone',
            'address_line1', 'address_line2', 'city',
            'state_province', 'postal_code', 'country',
            'owner_email', 'owner_password',
            'owner_first_name', 'owner_last_name', 'owner_phone'
        ]
    
    def validate_owner_email(self, value):
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return value
    
    def validate_slug(self, value):
        if Tenant.objects.filter(slug=value).exists():
            raise serializers.ValidationError("A tenant with this slug already exists.")
        return value
    
    def create(self, validated_data):
        # Extract owner data
        owner_data = {
            'email': validated_data.pop('owner_email'),
            'password': validated_data.pop('owner_password'),
            'first_name': validated_data.pop('owner_first_name'),
            'last_name': validated_data.pop('owner_last_name'),
            'phone': validated_data.pop('owner_phone', ''),
        }
        
        # Create tenant
        tenant = Tenant.objects.create(**validated_data)
        
        # Create owner user
        owner = User.objects.create_user(
            email=owner_data['email'],
            password=owner_data['password'],
            first_name=owner_data['first_name'],
            last_name=owner_data['last_name'],
            phone=owner_data['phone'],
            tenant=tenant,
            role='OWNER',
            is_tenant_admin=True
        )
        
        return tenant


class PasswordResetRequestSerializer(serializers.Serializer):
    """
    Serializer for password reset request.
    """
    email = serializers.EmailField()
    
    def validate_email(self, value):
        """Check if user with this email exists."""
        if not User.objects.filter(email=value, is_active=True).exists():
            # Don't reveal if email exists for security
            pass
        return value


class PasswordResetConfirmSerializer(serializers.Serializer):
    """
    Serializer for password reset confirmation.
    """
    token = serializers.CharField()
    uid = serializers.CharField()
    new_password = serializers.CharField(write_only=True, validators=[validate_password])
    new_password_confirm = serializers.CharField(write_only=True)
    
    def validate(self, attrs):
        """Validate passwords match."""
        if attrs['new_password'] != attrs['new_password_confirm']:
            raise serializers.ValidationError("Passwords don't match.")
        return attrs


class ChangePasswordSerializer(serializers.Serializer):
    """
    Serializer for changing password for authenticated users.
    """
    current_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True, validators=[validate_password])
    new_password_confirm = serializers.CharField(write_only=True)
    
    def validate_current_password(self, value):
        """Check current password is correct."""
        user = self.context['request'].user
        if not user.check_password(value):
            raise serializers.ValidationError("Current password is incorrect.")
        return value
    
    def validate(self, attrs):
        """Validate new passwords match."""
        if attrs['new_password'] != attrs['new_password_confirm']:
            raise serializers.ValidationError("New passwords don't match.")
        return attrs


class UserProfileUpdateSerializer(serializers.ModelSerializer):
    """
    Serializer for updating user profile.
    """
    class Meta:
        model = User
        fields = [
            'first_name', 'last_name', 'phone', 'mobile',
            'job_title', 'department', 'avatar_url', 'preferences'
        ]


class UserSerializer(serializers.ModelSerializer):
    """
    Serializer for user details.
    """
    tenant_name = serializers.CharField(source='tenant.name', read_only=True)
    full_name = serializers.CharField(source='get_full_name', read_only=True)
    
    class Meta:
        model = User
        fields = [
            'id', 'email', 'first_name', 'last_name', 'full_name',
            'phone', 'mobile', 'job_title', 'department',
            'role', 'is_tenant_admin', 'is_active',
            'tenant', 'tenant_name', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']