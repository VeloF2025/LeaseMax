"""
User serializers for LeaseMax.
"""
from rest_framework import serializers
from django.contrib.auth.password_validation import validate_password
from .models import User, UserSession


class UserSerializer(serializers.ModelSerializer):
    """
    Serializer for User model.
    """
    tenant_name = serializers.CharField(source='tenant.name', read_only=True)
    full_name = serializers.CharField(source='get_full_name', read_only=True)
    short_name = serializers.CharField(source='get_short_name', read_only=True)
    
    class Meta:
        model = User
        fields = [
            'id', 'email', 'first_name', 'last_name', 'full_name', 'short_name',
            'phone', 'mobile', 'job_title', 'department', 'avatar_url',
            'role', 'is_tenant_admin', 'is_active', 'is_verified',
            'tenant', 'tenant_name', 'last_login', 'last_activity',
            'created_at', 'updated_at', 'preferences'
        ]
        read_only_fields = [
            'id', 'full_name', 'short_name', 'tenant_name',
            'last_login', 'created_at', 'updated_at'
        ]


class UserCreateSerializer(serializers.ModelSerializer):
    """
    Serializer for creating users.
    """
    password = serializers.CharField(write_only=True, validators=[validate_password])
    password_confirm = serializers.CharField(write_only=True)
    
    class Meta:
        model = User
        fields = [
            'email', 'password', 'password_confirm',
            'first_name', 'last_name', 'phone', 'mobile',
            'job_title', 'department', 'role'
        ]
    
    def validate(self, attrs):
        """Validate passwords match."""
        if attrs['password'] != attrs['password_confirm']:
            raise serializers.ValidationError("Passwords don't match.")
        return attrs
    
    def validate_email(self, value):
        """Check if email is unique within tenant."""
        request = self.context.get('request')
        if request and request.user.tenant:
            if User.objects.filter(
                email=value, 
                tenant=request.user.tenant
            ).exists():
                raise serializers.ValidationError(
                    "A user with this email already exists in your tenant."
                )
        return value
    
    def create(self, validated_data):
        """Create user with tenant context."""
        validated_data.pop('password_confirm')
        password = validated_data.pop('password')
        
        # Get tenant from request
        request = self.context.get('request')
        tenant = request.user.tenant if request else None
        
        user = User.objects.create_user(
            password=password,
            tenant=tenant,
            **validated_data
        )
        
        return user


class UserUpdateSerializer(serializers.ModelSerializer):
    """
    Serializer for updating user information.
    """
    class Meta:
        model = User
        fields = [
            'first_name', 'last_name', 'phone', 'mobile',
            'job_title', 'department', 'avatar_url', 'preferences'
        ]


class UserAdminUpdateSerializer(serializers.ModelSerializer):
    """
    Serializer for admin/owner to update user information.
    """
    class Meta:
        model = User
        fields = [
            'first_name', 'last_name', 'phone', 'mobile',
            'job_title', 'department', 'role', 'is_tenant_admin',
            'is_active', 'avatar_url', 'preferences'
        ]
    
    def validate_role(self, value):
        """Validate role assignment."""
        request = self.context.get('request')
        user = request.user if request else None
        
        # Only owners can assign owner role
        if value == 'OWNER' and user.role != 'OWNER':
            raise serializers.ValidationError(
                "Only tenant owners can assign owner role."
            )
        
        return value


class UserSessionSerializer(serializers.ModelSerializer):
    """
    Serializer for UserSession model.
    """
    is_current = serializers.SerializerMethodField()
    
    class Meta:
        model = UserSession
        fields = [
            'id', 'session_key', 'ip_address', 'user_agent',
            'device_type', 'is_active', 'is_current',
            'created_at', 'last_activity'
        ]
        read_only_fields = ['session_key']
    
    def get_is_current(self, obj):
        """Check if this is the current session."""
        request = self.context.get('request')
        if request and hasattr(request, 'session'):
            return obj.session_key == request.session.session_key
        return False


class UserStatsSerializer(serializers.Serializer):
    """
    Serializer for user statistics.
    """
    total_users = serializers.IntegerField()
    active_users = serializers.IntegerField()
    inactive_users = serializers.IntegerField()
    by_role = serializers.DictField()
    recent_signups = serializers.IntegerField()
    last_login_summary = serializers.DictField()


class PasswordChangeSerializer(serializers.Serializer):
    """
    Serializer for password change.
    """
    current_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True, validators=[validate_password])
    new_password_confirm = serializers.CharField(write_only=True)
    
    def validate_current_password(self, value):
        """Check current password."""
        user = self.context['request'].user
        if not user.check_password(value):
            raise serializers.ValidationError("Current password is incorrect.")
        return value
    
    def validate(self, attrs):
        """Validate new passwords match."""
        if attrs['new_password'] != attrs['new_password_confirm']:
            raise serializers.ValidationError("New passwords don't match.")
        return attrs
    
    def save(self):
        """Save new password."""
        user = self.context['request'].user
        user.set_password(self.validated_data['new_password'])
        user.save()
        return user


class UserProfileSerializer(serializers.ModelSerializer):
    """
    Serializer for user profile (read-only).
    """
    tenant_info = serializers.SerializerMethodField()
    permissions = serializers.SerializerMethodField()
    
    class Meta:
        model = User
        fields = [
            'id', 'email', 'first_name', 'last_name',
            'phone', 'mobile', 'job_title', 'department',
            'avatar_url', 'role', 'is_tenant_admin',
            'tenant_info', 'permissions', 'preferences',
            'last_login', 'last_activity', 'created_at'
        ]
    
    def get_tenant_info(self, obj):
        """Get tenant information."""
        if obj.tenant:
            return {
                'id': obj.tenant.id,
                'tenant_id': obj.tenant.tenant_id,
                'name': obj.tenant.name,
                'slug': obj.tenant.slug,
                'subscription_tier': obj.tenant.subscription_tier
            }
        return None
    
    def get_permissions(self, obj):
        """Get user permissions summary."""
        return {
            'can_manage_users': obj.has_tenant_permission('manage_users'),
            'can_manage_tenant': obj.has_tenant_permission('manage_tenant'),
            'can_view': obj.has_tenant_permission('view'),
            'can_create': obj.has_tenant_permission('create'),
            'can_edit': obj.has_tenant_permission('edit'),
            'can_delete': obj.has_tenant_permission('delete'),
            'is_owner': obj.is_tenant_owner,
            'is_admin': obj.is_tenant_admin,
            'is_system_admin': obj.is_system_admin
        }