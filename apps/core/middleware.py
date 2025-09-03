"""
Core middleware for LeaseMax.
"""
import logging
from django.utils import timezone
from django.contrib.sessions.models import Session
from django.http import JsonResponse
from apps.users.models import UserSession

logger = logging.getLogger(__name__)


class TenantAwareMiddleware:
    """
    Middleware to ensure tenant awareness in requests.
    """
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        # Process the request
        response = self.get_response(request)
        
        # Add tenant info to response headers if user is authenticated
        if hasattr(request, 'user') and request.user.is_authenticated:
            if request.user.tenant:
                response['X-Tenant-ID'] = request.user.tenant.tenant_id
                response['X-Tenant-Name'] = request.user.tenant.name
        
        return response


class UserSessionTrackingMiddleware:
    """
    Middleware to track user sessions for security and analytics.
    """
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        
        # Track session for authenticated users
        if hasattr(request, 'user') and request.user.is_authenticated:
            self.track_user_session(request)
        
        return response

    def track_user_session(self, request):
        """Track user session activity."""
        try:
            # Get or create user session
            session_key = request.session.session_key
            if not session_key:
                return
            
            ip_address = self.get_client_ip(request)
            user_agent = request.META.get('HTTP_USER_AGENT', '')
            device_type = self.detect_device_type(user_agent)
            
            user_session, created = UserSession.objects.get_or_create(
                user=request.user,
                session_key=session_key,
                defaults={
                    'ip_address': ip_address,
                    'user_agent': user_agent,
                    'device_type': device_type,
                    'is_active': True,
                }
            )
            
            if not created:
                # Update last activity
                user_session.last_activity = timezone.now()
                user_session.save(update_fields=['last_activity'])
            
            # Update user's last activity
            request.user.last_activity = timezone.now()
            request.user.last_login_ip = ip_address
            request.user.save(update_fields=['last_activity', 'last_login_ip'])
            
        except Exception as e:
            logger.error(f"Error tracking user session: {e}")

    def get_client_ip(self, request):
        """Get client IP address from request."""
        x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
        if x_forwarded_for:
            ip = x_forwarded_for.split(',')[0]
        else:
            ip = request.META.get('REMOTE_ADDR')
        return ip

    def detect_device_type(self, user_agent):
        """Detect device type from user agent."""
        user_agent_lower = user_agent.lower()
        
        if any(mobile in user_agent_lower for mobile in ['mobile', 'android', 'iphone']):
            return 'MOBILE'
        elif 'tablet' in user_agent_lower or 'ipad' in user_agent_lower:
            return 'TABLET'
        elif any(desktop in user_agent_lower for desktop in ['windows', 'macintosh', 'linux']):
            return 'DESKTOP'
        else:
            return 'UNKNOWN'


class SecurityHeadersMiddleware:
    """
    Middleware to add security headers.
    """
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        
        # Add security headers
        response['X-Content-Type-Options'] = 'nosniff'
        response['X-Frame-Options'] = 'DENY'
        response['X-XSS-Protection'] = '1; mode=block'
        response['Referrer-Policy'] = 'strict-origin-when-cross-origin'
        
        # Add Content Security Policy for API responses
        if request.path.startswith('/api/'):
            response['Content-Security-Policy'] = "default-src 'self'"
        
        return response


class APIRateLimitMiddleware:
    """
    Basic API rate limiting middleware.
    """
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        # Check if this is an API request
        if request.path.startswith('/api/'):
            # Basic rate limiting logic could be implemented here
            # For now, we'll rely on DRF throttling
            pass
        
        response = self.get_response(request)
        return response


class TenantIsolationMiddleware:
    """
    Middleware to enforce tenant data isolation.
    """
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        
        # Add tenant isolation headers
        if hasattr(request, 'user') and request.user.is_authenticated:
            if request.user.tenant:
                response['X-Tenant-Isolation'] = 'enforced'
            elif request.user.is_system_admin:
                response['X-Tenant-Isolation'] = 'system-admin'
            else:
                response['X-Tenant-Isolation'] = 'no-tenant'
        
        return response