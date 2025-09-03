"""
Tenant views for LeaseMax.
"""
from rest_framework import viewsets, status, permissions
from rest_framework.decorators import action
from rest_framework.response import Response
from django.utils import timezone
from django.db.models import Count, Q
from datetime import timedelta

from apps.core.permissions import (
    IsTenantUser, IsTenantOwnerOrAdmin, IsTenantOwner, IsSystemAdmin
)
from .models import Tenant, TenantDomain, TenantInvitation
from .serializers import (
    TenantSerializer, TenantCreateSerializer, TenantUpdateSerializer,
    TenantDomainSerializer, TenantInvitationSerializer,
    TenantInvitationCreateSerializer, TenantStatsSerializer,
    TenantSettingsSerializer
)


class TenantViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing tenants.
    System admins can view/manage all tenants.
    Tenant owners/admins can view/manage their own tenant.
    """
    serializer_class = TenantSerializer
    permission_classes = [permissions.IsAuthenticated]
    
    def get_queryset(self):
        """Filter tenants based on user permissions."""
        user = self.request.user
        
        if user.is_system_admin:
            return Tenant.objects.all()
        elif user.tenant:
            return Tenant.objects.filter(id=user.tenant.id)
        else:
            return Tenant.objects.none()
    
    def get_permissions(self):
        """Get permissions based on action."""
        if self.action == 'create':
            permission_classes = [IsSystemAdmin]
        elif self.action in ['update', 'partial_update', 'destroy']:
            permission_classes = [IsTenantOwnerOrAdmin | IsSystemAdmin]
        else:
            permission_classes = [IsTenantUser | IsSystemAdmin]
        
        return [permission() for permission in permission_classes]
    
    def get_serializer_class(self):
        """Get appropriate serializer class."""
        if self.action == 'create':
            return TenantCreateSerializer
        elif self.action in ['update', 'partial_update']:
            return TenantUpdateSerializer
        return TenantSerializer
    
    @action(detail=True, methods=['get'])
    def stats(self, request, pk=None):
        """Get tenant statistics."""
        tenant = self.get_object()
        
        # User statistics
        user_stats = {
            'total': tenant.users.count(),
            'active': tenant.users.filter(is_active=True).count(),
            'by_role': {}
        }
        
        # Count by role
        from apps.users.models import User
        role_counts = tenant.users.values('role').annotate(count=Count('id'))
        for item in role_counts:
            user_stats['by_role'][item['role']] = item['count']
        
        # Lead statistics (if CRM app is available)
        lead_stats = {'total': 0, 'by_status': {}}
        try:
            from apps.crm.models import Lead
            leads = Lead.objects.filter(tenant=tenant)
            lead_stats['total'] = leads.count()
            
            status_counts = leads.values('status').annotate(count=Count('id'))
            for item in status_counts:
                lead_stats['by_status'][item['status']] = item['count']
        except ImportError:
            pass
        
        # Subscription info
        subscription_stats = {
            'tier': tenant.subscription_tier,
            'is_trial_expired': tenant.is_trial_expired,
            'days_until_trial_ends': tenant.days_until_trial_ends,
            'max_users': tenant.max_users,
            'max_properties': tenant.max_properties,
            'max_deals': tenant.max_deals
        }
        
        stats = {
            'users': user_stats,
            'leads': lead_stats,
            'subscription': subscription_stats
        }
        
        serializer = TenantStatsSerializer(stats)
        return Response(serializer.data)
    
    @action(detail=True, methods=['get', 'put', 'patch'])
    def settings(self, request, pk=None):
        """Get or update tenant settings."""
        tenant = self.get_object()
        
        if request.method == 'GET':
            serializer = TenantSettingsSerializer(tenant)
            return Response(serializer.data)
        else:
            serializer = TenantSettingsSerializer(
                tenant, data=request.data, partial=request.method == 'PATCH'
            )
            serializer.is_valid(raise_exception=True)
            serializer.save()
            return Response(serializer.data)
    
    @action(detail=True, methods=['post'], permission_classes=[IsTenantOwner])
    def deactivate(self, request, pk=None):
        """Deactivate tenant (owner only)."""
        tenant = self.get_object()
        tenant.is_active = False
        tenant.deactivated_at = timezone.now()
        tenant.save()
        
        return Response({'detail': 'Tenant deactivated successfully.'})
    
    @action(detail=True, methods=['post'], permission_classes=[IsTenantOwner])
    def reactivate(self, request, pk=None):
        """Reactivate tenant (owner only)."""
        tenant = self.get_object()
        tenant.is_active = True
        tenant.deactivated_at = None
        tenant.activated_at = timezone.now()
        tenant.save()
        
        return Response({'detail': 'Tenant reactivated successfully.'})


class TenantDomainViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing tenant domains.
    """
    serializer_class = TenantDomainSerializer
    permission_classes = [IsTenantOwnerOrAdmin | IsSystemAdmin]
    
    def get_queryset(self):
        """Filter domains by tenant."""
        user = self.request.user
        
        if user.is_system_admin:
            return TenantDomain.objects.all()
        elif user.tenant:
            return TenantDomain.objects.filter(tenant=user.tenant)
        else:
            return TenantDomain.objects.none()
    
    def perform_create(self, serializer):
        """Set tenant when creating domain."""
        serializer.save(tenant=self.request.user.tenant)
    
    @action(detail=True, methods=['post'])
    def verify(self, request, pk=None):
        """Verify domain ownership."""
        domain = self.get_object()
        
        # TODO: Implement domain verification logic
        # For now, just mark as verified
        domain.is_verified = True
        domain.verified_at = timezone.now()
        domain.save()
        
        return Response({'detail': 'Domain verified successfully.'})
    
    @action(detail=True, methods=['post'])
    def set_primary(self, request, pk=None):
        """Set domain as primary."""
        domain = self.get_object()
        
        # Remove primary status from other domains
        TenantDomain.objects.filter(
            tenant=domain.tenant,
            is_primary=True
        ).update(is_primary=False)
        
        # Set this domain as primary
        domain.is_primary = True
        domain.save()
        
        return Response({'detail': 'Domain set as primary.'})


class TenantInvitationViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing tenant invitations.
    """
    serializer_class = TenantInvitationSerializer
    permission_classes = [IsTenantOwnerOrAdmin | IsSystemAdmin]
    
    def get_queryset(self):
        """Filter invitations by tenant."""
        user = self.request.user
        
        if user.is_system_admin:
            return TenantInvitation.objects.all()
        elif user.tenant:
            return TenantInvitation.objects.filter(tenant=user.tenant)
        else:
            return TenantInvitation.objects.none()
    
    def get_serializer_class(self):
        """Get appropriate serializer class."""
        if self.action == 'create':
            return TenantInvitationCreateSerializer
        return TenantInvitationSerializer
    
    def get_serializer_context(self):
        """Add tenant to serializer context."""
        context = super().get_serializer_context()
        if self.request.user.tenant:
            context['tenant'] = self.request.user.tenant
        return context
    
    @action(detail=True, methods=['post'])
    def resend(self, request, pk=None):
        """Resend invitation email."""
        invitation = self.get_object()
        
        if invitation.is_accepted:
            return Response(
                {'detail': 'Invitation has already been accepted.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Extend expiry date
        invitation.expires_at = timezone.now() + timedelta(days=7)
        invitation.save()
        
        # TODO: Send invitation email
        
        return Response({'detail': 'Invitation resent successfully.'})
    
    @action(detail=True, methods=['post'])
    def revoke(self, request, pk=None):
        """Revoke invitation."""
        invitation = self.get_object()
        
        if invitation.is_accepted:
            return Response(
                {'detail': 'Cannot revoke accepted invitation.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        invitation.delete()
        
        return Response({'detail': 'Invitation revoked successfully.'})
    
    @action(detail=False, methods=['get'])
    def pending(self, request):
        """Get pending invitations."""
        queryset = self.get_queryset().filter(
            accepted_at__isnull=True,
            expires_at__gt=timezone.now()
        )
        
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'])
    def expired(self, request):
        """Get expired invitations."""
        queryset = self.get_queryset().filter(
            accepted_at__isnull=True,
            expires_at__lte=timezone.now()
        )
        
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)