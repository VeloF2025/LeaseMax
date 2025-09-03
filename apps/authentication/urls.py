"""
Authentication URL patterns for LeaseMax.
"""
from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from .views import (
    CustomTokenObtainPairView,
    LoginView,
    LogoutView,
    UserRegistrationView,
    TenantRegistrationView,
    current_user,
    PasswordResetRequestView,
    PasswordResetConfirmView,
    ChangePasswordView,
    UserProfileView,
    UserSessionsView
)

app_name = 'authentication'

urlpatterns = [
    # JWT Authentication
    path('token/', CustomTokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    
    # Session Authentication
    path('login/', LoginView.as_view(), name='login'),
    path('logout/', LogoutView.as_view(), name='logout'),
    
    # Registration
    path('register/', UserRegistrationView.as_view(), name='register'),
    path('register/tenant/', TenantRegistrationView.as_view(), name='register_tenant'),
    
    # User Management
    path('me/', current_user, name='current_user'),
    path('profile/', UserProfileView.as_view(), name='profile'),
    path('sessions/', UserSessionsView.as_view(), name='sessions'),
    path('sessions/<int:session_id>/', UserSessionsView.as_view(), name='session_detail'),
    
    # Password Management
    path('password/change/', ChangePasswordView.as_view(), name='change_password'),
    path('password/reset/', PasswordResetRequestView.as_view(), name='password_reset_request'),
    path('password/reset/confirm/', PasswordResetConfirmView.as_view(), name='password_reset_confirm'),
]
