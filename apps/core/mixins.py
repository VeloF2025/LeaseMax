"""
Core mixins for LeaseMax.
"""
from django.db import models
from rest_framework import status
from rest_framework.response import Response


class TenantQuerysetMixin:
    """
    Mixin to filter querysets by the user's tenant.
    """
    
    def get_queryset(self):
        """
        Filter queryset by the user's tenant.
        """
        queryset = super().get_queryset()
        user = self.request.user
        
        # If user is authenticated and has a tenant, filter by tenant
        if user.is_authenticated and hasattr(user, 'tenant') and user.tenant:
            if hasattr(queryset.model, 'tenant'):
                queryset = queryset.filter(tenant=user.tenant)
        
        return queryset


class TenantCreateMixin:
    """
    Mixin to automatically set tenant on object creation.
    """
    
    def perform_create(self, serializer):
        """
        Save the object with the user's tenant.
        """
        user = self.request.user
        if hasattr(user, 'tenant') and user.tenant:
            serializer.save(tenant=user.tenant)
        else:
            serializer.save()


class TenantUpdateMixin:
    """
    Mixin to ensure users can only update objects in their tenant.
    """
    
    def perform_update(self, serializer):
        """
        Update the object, ensuring it belongs to the user's tenant.
        """
        instance = self.get_object()
        user = self.request.user
        
        # Check if object belongs to user's tenant
        if hasattr(instance, 'tenant') and hasattr(user, 'tenant'):
            if instance.tenant != user.tenant:
                raise PermissionDenied("You don't have permission to update this object.")
        
        serializer.save()


class BulkCreateMixin:
    """
    Mixin for bulk creation of objects.
    """
    
    def create(self, request, *args, **kwargs):
        """
        Handle bulk creation if data is a list.
        """
        is_bulk = isinstance(request.data, list)
        
        if not is_bulk:
            return super().create(request, *args, **kwargs)
        
        serializer = self.get_serializer(data=request.data, many=True)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class AuditMixin:
    """
    Mixin to track creation and modification of objects.
    """
    
    def perform_create(self, serializer):
        """
        Save the object with audit fields.
        """
        user = self.request.user
        serializer.save(created_by=user, modified_by=user)
    
    def perform_update(self, serializer):
        """
        Update the object with audit fields.
        """
        user = self.request.user
        serializer.save(modified_by=user)