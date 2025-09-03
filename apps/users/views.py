"""
User views for LeaseMax.
"""
from rest_framework import viewsets, status, permissions
from rest_framework.decorators import action
from rest_framework.response import Response
from django.utils import timezone
from django.db.models import Count, Q
from datetime import timedelta

from apps.core.permissions import (
    IsTenantUser, IsTenantOwnerOrAdmin, IsTenantOwner, IsSystemAdmin,
    CanModifyTenantData, CanViewTenantData
)
from .models import User, UserSession
from .serializers import (
    UserSerializer, UserCreateSerializer, UserUpdateSerializer,
    UserAdminUpdateSerializer, UserSessionSerializer, UserStatsSerializer,
    PasswordChangeSerializer, UserProfileSerializer
)


class UserViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing users within a tenant.
    """
    serializer_class = UserSerializer
    permission_classes = [CanViewTenantData]
    filterset_fields = ['role', 'is_active', 'is_tenant_admin']
    search_fields = ['first_name', 'last_name', 'email', 'job_title']
    ordering_fields = ['first_name', 'last_name', 'email', 'created_at', 'last_login']
    ordering = ['-created_at']
    
    def get_queryset(self):
        """Filter users by tenant."""
        user = self.request.user
        
        if user.is_system_admin:
            return User.objects.all()
        elif user.tenant:
            return User.objects.filter(tenant=user.tenant)
        else:
            return User.objects.none()
    
    def get_permissions(self):
        """Get permissions based on action."""
        if self.action == 'create':
            permission_classes = [IsTenantOwnerOrAdmin]
        elif self.action in ['update', 'partial_update', 'destroy']:
            permission_classes = [CanModifyTenantData]
        elif self.action in ['deactivate', 'activate', 'change_role']:
            permission_classes = [IsTenantOwnerOrAdmin]
        else:
            permission_classes = [CanViewTenantData]
        
        return [permission() for permission in permission_classes]
    
    def get_serializer_class(self):
        """Get appropriate serializer class."""
        if self.action == 'create':
            return UserCreateSerializer
        elif self.action in ['update', 'partial_update']:
            # Check if user can perform admin updates
            if (self.request.user.is_tenant_admin or 
                self.request.user.role in ['OWNER', 'ADMIN'] or
                self.request.user.is_system_admin):
                return UserAdminUpdateSerializer
            return UserUpdateSerializer
        elif self.action == 'profile':
            return UserProfileSerializer
        return UserSerializer
    
    def perform_create(self, serializer):
        """Set tenant when creating user."""
        tenant = self.request.user.tenant if not self.request.user.is_system_admin else None
        serializer.save(tenant=tenant)
    
    def perform_update(self, serializer):
        """Handle user updates with permission checks."""
        user = self.get_object()
        current_user = self.request.user
        
        # Prevent non-owners from updating owner users
        if user.role == 'OWNER' and current_user.role != 'OWNER':
            if not current_user.is_system_admin:
                raise permissions.PermissionDenied(
                    "Only tenant owners can update owner accounts."
                )
        
        serializer.save()
    
    @action(detail=True, methods=['post'], permission_classes=[IsTenantOwnerOrAdmin])
    def deactivate(self, request, pk=None):
        """Deactivate user account."""
        user = self.get_object()
        
        if user == request.user:
            return Response(
                {'detail': 'You cannot deactivate your own account.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        if user.role == 'OWNER' and request.user.role != 'OWNER':
            return Response(
                {'detail': 'Only owners can deactivate owner accounts.'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        user.is_active = False
        user.save()
        
        return Response({'detail': 'User deactivated successfully.'})
    
    @action(detail=True, methods=['post'], permission_classes=[IsTenantOwnerOrAdmin])
    def activate(self, request, pk=None):
        """Activate user account."""
        user = self.get_object()
        user.is_active = True
        user.save()
        
        return Response({'detail': 'User activated successfully.'})
    
    @action(detail=True, methods=['post'], permission_classes=[IsTenantOwnerOrAdmin])
    def change_role(self, request, pk=None):
        """Change user role."""
        user = self.get_object()
        new_role = request.data.get('role')
        
        if not new_role:
            return Response(
                {'detail': 'Role is required.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Validate role
        valid_roles = [choice[0] for choice in User._meta.get_field('role').choices]
        if new_role not in valid_roles:
            return Response(
                {'detail': 'Invalid role.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Only owners can assign/remove owner role
        if (new_role == 'OWNER' or user.role == 'OWNER') and request.user.role != 'OWNER':
            if not request.user.is_system_admin:
                return Response(
                    {'detail': 'Only owners can assign/remove owner role.'},
                    status=status.HTTP_403_FORBIDDEN
                )
        
        user.role = new_role
        user.is_tenant_admin = new_role in ['OWNER', 'ADMIN']
        user.save()
        
        return Response({
            'detail': f'User role changed to {new_role}.',
            'user': UserSerializer(user).data
        })
    
    @action(detail=True, methods=['get'])
    def sessions(self, request, pk=None):
        """Get user sessions."""
        user = self.get_object()
        
        # Only allow users to see their own sessions or admins
        if user != request.user and not request.user.is_tenant_admin:
            if not request.user.is_system_admin:
                return Response(
                    {'detail': 'Permission denied.'},
                    status=status.HTTP_403_FORBIDDEN
                )
        
        sessions = UserSession.objects.filter(user=user, is_active=True)
        serializer = UserSessionSerializer(
            sessions, many=True, context={'request': request}
        )
        
        return Response(serializer.data)
    
    @action(detail=True, methods=['post'])
    def terminate_sessions(self, request, pk=None):
        """Terminate user sessions."""
        user = self.get_object()
        
        # Only allow users to terminate their own sessions or admins
        if user != request.user and not request.user.is_tenant_admin:
            if not request.user.is_system_admin:
                return Response(
                    {'detail': 'Permission denied.'},
                    status=status.HTTP_403_FORBIDDEN
                )
        
        session_id = request.data.get('session_id')
        
        if session_id:
            # Terminate specific session
            try:
                session = UserSession.objects.get(id=session_id, user=user)
                session.is_active = False
                session.save()
                return Response({'detail': 'Session terminated successfully.'})
            except UserSession.DoesNotExist:
                return Response(
                    {'detail': 'Session not found.'},
                    status=status.HTTP_404_NOT_FOUND
                )
        else:
            # Terminate all sessions except current (if it's the user themselves)
            sessions = UserSession.objects.filter(user=user, is_active=True)
            if user == request.user and hasattr(request, 'session'):
                sessions = sessions.exclude(session_key=request.session.session_key)
            
            sessions.update(is_active=False)
            
            return Response({'detail': 'Sessions terminated successfully.'})
    
    @action(detail=False, methods=['get'])
    def profile(self, request):
        """Get current user profile."""
        serializer = UserProfileSerializer(request.user)
        return Response(serializer.data)
    
    @action(detail=False, methods=['put', 'patch'])
    def update_profile(self, request):
        """Update current user profile."""
        serializer = UserUpdateSerializer(
            request.user,
            data=request.data,
            partial=request.method == 'PATCH'
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        
        return Response(UserProfileSerializer(request.user).data)
    
    @action(detail=False, methods=['post'])
    def change_password(self, request):
        """Change current user password."""
        serializer = PasswordChangeSerializer(
            data=request.data,
            context={'request': request}
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        
        return Response({'detail': 'Password changed successfully.'})
    
    @action(detail=False, methods=['get'], permission_classes=[IsTenantOwnerOrAdmin])
    def stats(self, request):
        """Get user statistics for tenant."""
        queryset = self.get_queryset()
        
        # Basic counts
        total_users = queryset.count()
        active_users = queryset.filter(is_active=True).count()
        inactive_users = queryset.filter(is_active=False).count()
        
        # Count by role
        role_counts = {}
        for role_choice in User._meta.get_field('role').choices:
            role_key = role_choice[0]
            role_counts[role_key] = queryset.filter(role=role_key).count()
        
        # Recent signups (last 30 days)
        thirty_days_ago = timezone.now() - timedelta(days=30)
        recent_signups = queryset.filter(created_at__gte=thirty_days_ago).count()
        
        # Last login summary
        week_ago = timezone.now() - timedelta(days=7)
        month_ago = timezone.now() - timedelta(days=30)
        
        last_login_summary = {
            'last_week': queryset.filter(last_login__gte=week_ago).count(),
            'last_month': queryset.filter(last_login__gte=month_ago).count(),
            'never_logged_in': queryset.filter(last_login__isnull=True).count()
        }
        
        stats = {
            'total_users': total_users,
            'active_users': active_users,
            'inactive_users': inactive_users,
            'by_role': role_counts,
            'recent_signups': recent_signups,
            'last_login_summary': last_login_summary
        }
        
        serializer = UserStatsSerializer(stats)
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'])
    def me(self, request):
        """Get current user information (alias for profile)."""
        return self.profile(request)


class UserSessionViewSet(viewsets.ReadOnlyModelViewSet):
    """
    ViewSet for viewing user sessions.
    """
    serializer_class = UserSessionSerializer
    permission_classes = [permissions.IsAuthenticated]
    
    def get_queryset(self):
        """Get sessions for current user only."""
        return UserSession.objects.filter(
            user=self.request.user,
            is_active=True
        ).order_by('-last_activity')
    
    @action(detail=True, methods=['post'])
    def terminate(self, request, pk=None):
        """Terminate specific session."""
        session = self.get_object()
        session.is_active = False
        session.save()
        
        return Response({'detail': 'Session terminated successfully.'})
    
    @action(detail=False, methods=['post'])
    def terminate_all(self, request):
        """Terminate all sessions except current."""
        sessions = self.get_queryset()
        
        # Don't terminate current session
        if hasattr(request, 'session'):
            sessions = sessions.exclude(session_key=request.session.session_key)
        
        sessions.update(is_active=False)
        
        return Response({'detail': 'All other sessions terminated successfully.'})