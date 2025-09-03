"""
Authentication views for LeaseMax.
"""
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import logout
from django.utils import timezone
from datetime import timedelta

from apps.users.models import User
from apps.tenants.models import Tenant, TenantInvitation
from .models import PasswordResetToken
from .serializers import (
    CustomTokenObtainPairSerializer,
    LoginSerializer,
    UserRegistrationSerializer,
    TenantRegistrationSerializer,
    UserSerializer,
    PasswordResetRequestSerializer,
    PasswordResetConfirmSerializer,
    ChangePasswordSerializer,
    UserProfileUpdateSerializer
)


class CustomTokenObtainPairView(TokenObtainPairView):
    """
    Custom JWT token obtain view with additional user info.
    """
    serializer_class = CustomTokenObtainPairSerializer


class LoginView(APIView):
    """
    Login endpoint with email and password.
    """
    permission_classes = [AllowAny]
    
    def post(self, request):
        serializer = LoginSerializer(
            data=request.data,
            context={'request': request}
        )
        serializer.is_valid(raise_exception=True)
        
        user = serializer.validated_data['user']
        refresh = RefreshToken.for_user(user)
        
        # Add custom claims
        refresh['email'] = user.email
        refresh['first_name'] = user.first_name
        refresh['last_name'] = user.last_name
        refresh['role'] = user.role
        if user.tenant:
            refresh['tenant_id'] = str(user.tenant.tenant_id)
            refresh['tenant_name'] = user.tenant.name
        
        return Response({
            'refresh': str(refresh),
            'access': str(refresh.access_token),
            'user': UserSerializer(user).data
        })


class LogoutView(APIView):
    """
    Logout endpoint that blacklists the refresh token.
    """
    permission_classes = [AllowAny]
    
    def post(self, request):
        try:
            refresh_token = request.data.get('refresh')
            if refresh_token:
                token = RefreshToken(refresh_token)
                token.blacklist()
            logout(request)
            return Response(
                {'detail': 'Successfully logged out.'},
                status=status.HTTP_200_OK
            )
        except Exception as e:
            return Response(
                {'detail': 'Error logging out.'},
                status=status.HTTP_400_BAD_REQUEST
            )


class UserRegistrationView(APIView):
    """
    User registration endpoint.
    """
    permission_classes = [AllowAny]
    
    def post(self, request):
        serializer = UserRegistrationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        user = serializer.save()
        
        # Mark invitation as accepted if provided
        invitation_token = request.data.get('invitation_token')
        if invitation_token:
            try:
                invitation = TenantInvitation.objects.get(
                    token=invitation_token,
                    email=user.email
                )
                invitation.is_accepted = True
                invitation.accepted_at = timezone.now()
                invitation.accepted_by = user
                invitation.save()
            except TenantInvitation.DoesNotExist:
                pass
        
        # Generate tokens for automatic login
        refresh = RefreshToken.for_user(user)
        
        return Response({
            'user': UserSerializer(user).data,
            'refresh': str(refresh),
            'access': str(refresh.access_token),
        }, status=status.HTTP_201_CREATED)


class TenantRegistrationView(APIView):
    """
    Tenant registration endpoint with owner user creation.
    """
    permission_classes = [AllowAny]
    
    def post(self, request):
        serializer = TenantRegistrationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        tenant = serializer.save()
        
        # Get the owner user that was created
        owner = User.objects.get(
            email=request.data['owner_email'],
            tenant=tenant
        )
        
        # Generate tokens for automatic login
        refresh = RefreshToken.for_user(owner)
        
        return Response({
            'tenant': {
                'id': tenant.id,
                'tenant_id': tenant.tenant_id,
                'name': tenant.name,
                'slug': tenant.slug
            },
            'user': UserSerializer(owner).data,
            'refresh': str(refresh),
            'access': str(refresh.access_token),
        }, status=status.HTTP_201_CREATED)


@api_view(['GET'])
def current_user(request):
    """
    Get current authenticated user details.
    """
    serializer = UserSerializer(request.user)
    return Response(serializer.data)


class PasswordResetRequestView(APIView):
    """
    Request password reset token.
    """
    permission_classes = [AllowAny]
    
    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        email = serializer.validated_data['email']
        
        try:
            user = User.objects.get(email=email, is_active=True)
            
            # Create password reset token
            token = PasswordResetToken.objects.create(
                user=user,
                expires_at=timezone.now() + timedelta(hours=24)
            )
            
            # TODO: Send email with reset link
            # For now, return token in response (development only)
            return Response({
                'detail': 'Password reset instructions sent to your email.',
                'token': str(token.token)  # Remove in production
            })
            
        except User.DoesNotExist:
            # Don't reveal if user exists or not
            return Response({
                'detail': 'Password reset instructions sent to your email.'
            })


class PasswordResetConfirmView(APIView):
    """
    Reset password with token.
    """
    permission_classes = [AllowAny]
    
    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        token = serializer.validated_data['token']
        new_password = serializer.validated_data['new_password']
        
        try:
            reset_token = PasswordResetToken.objects.get(token=token)
            
            if reset_token.is_expired:
                return Response(
                    {'detail': 'Token has expired.'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            if reset_token.is_used:
                return Response(
                    {'detail': 'Token has already been used.'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            # Reset password
            user = reset_token.user
            user.set_password(new_password)
            user.save()
            
            # Mark token as used
            reset_token.used_at = timezone.now()
            reset_token.save()
            
            return Response({
                'detail': 'Password has been reset successfully.'
            })
            
        except PasswordResetToken.DoesNotExist:
            return Response(
                {'detail': 'Invalid token.'},
                status=status.HTTP_400_BAD_REQUEST
            )


class ChangePasswordView(APIView):
    """
    Change password for authenticated user.
    """
    def post(self, request):
        serializer = ChangePasswordSerializer(
            data=request.data,
            context={'request': request}
        )
        serializer.is_valid(raise_exception=True)
        
        # Set new password
        request.user.set_password(serializer.validated_data['new_password'])
        request.user.save()
        
        return Response({
            'detail': 'Password changed successfully.'
        })


class UserProfileView(APIView):
    """
    Get and update user profile.
    """
    def get(self, request):
        """Get current user profile."""
        serializer = UserSerializer(request.user)
        return Response(serializer.data)
    
    def put(self, request):
        """Update user profile."""
        serializer = UserProfileUpdateSerializer(
            request.user,
            data=request.data,
            partial=True
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        
        return Response(UserSerializer(request.user).data)


class UserSessionsView(APIView):
    """
    Manage user sessions.
    """
    def get(self, request):
        """Get active user sessions."""
        sessions = request.user.sessions.filter(is_active=True)
        session_data = []
        
        for session in sessions:
            session_data.append({
                'id': session.id,
                'ip_address': session.ip_address,
                'device_type': session.device_type,
                'created_at': session.created_at,
                'last_activity': session.last_activity,
                'is_current': session.session_key == request.session.session_key
            })
        
        return Response(session_data)
    
    def delete(self, request, session_id=None):
        """Terminate user session."""
        if session_id:
            # Terminate specific session
            try:
                session = request.user.sessions.get(id=session_id)
                session.is_active = False
                session.save()
                return Response({'detail': 'Session terminated successfully.'})
            except request.user.sessions.model.DoesNotExist:
                return Response(
                    {'detail': 'Session not found.'},
                    status=status.HTTP_404_NOT_FOUND
                )
        else:
            # Terminate all sessions except current
            request.user.sessions.exclude(
                session_key=request.session.session_key
            ).update(is_active=False)
            return Response({'detail': 'All other sessions terminated successfully.'})