"""
Core permissions for LeaseMax.
"""
from rest_framework import permissions


class IsTenantUser(permissions.BasePermission):
    """
    Permission to check if user belongs to a tenant.
    """
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.tenant is not None
    
    def has_object_permission(self, request, view, obj):
        # Check if the object has a tenant attribute
        if hasattr(obj, 'tenant'):
            return obj.tenant == request.user.tenant
        return False


class IsTenantOwnerOrAdmin(permissions.BasePermission):
    """
    Permission for tenant owners and admins only.
    """
    def has_permission(self, request, view):
        return (
            request.user.is_authenticated and
            request.user.tenant is not None and
            request.user.role in ['OWNER', 'ADMIN']
        )


class IsTenantOwner(permissions.BasePermission):
    """
    Permission for tenant owners only.
    """
    def has_permission(self, request, view):
        return (
            request.user.is_authenticated and
            request.user.tenant is not None and
            request.user.role == 'OWNER'
        )


class IsSystemAdmin(permissions.BasePermission):
    """
    Permission for system administrators only.
    """
    def has_permission(self, request, view):
        return (
            request.user.is_authenticated and
            request.user.is_system_admin
        )


class IsTenantManagerOrAbove(permissions.BasePermission):
    """
    Permission for managers, admins, and owners.
    """
    def has_permission(self, request, view):
        return (
            request.user.is_authenticated and
            request.user.tenant is not None and
            request.user.role in ['MANAGER', 'ADMIN', 'OWNER']
        )


class CanModifyTenantData(permissions.BasePermission):
    """
    Permission to check if user can modify tenant data.
    """
    def has_permission(self, request, view):
        if not request.user.is_authenticated:
            return False
        
        if request.user.is_system_admin:
            return True
        
        if not request.user.tenant:
            return False
        
        # Check role-based permissions
        if request.method in permissions.SAFE_METHODS:
            return True
        
        return request.user.role in ['MANAGER', 'ADMIN', 'OWNER']
    
    def has_object_permission(self, request, view, obj):
        if request.user.is_system_admin:
            return True
        
        if hasattr(obj, 'tenant'):
            return obj.tenant == request.user.tenant
        
        return False


class CanViewTenantData(permissions.BasePermission):
    """
    Permission to view tenant data.
    """
    def has_permission(self, request, view):
        return (
            request.user.is_authenticated and 
            (request.user.tenant is not None or request.user.is_system_admin)
        )
    
    def has_object_permission(self, request, view, obj):
        if request.user.is_system_admin:
            return True
        
        if hasattr(obj, 'tenant'):
            return obj.tenant == request.user.tenant
        
        return False