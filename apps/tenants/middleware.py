"""
Multi-tenant middleware for LeaseMax.
"""
from django.http import Http404
from django.utils.deprecation import MiddlewareMixin
from .models import Tenant, TenantDomain
from django.core.exceptions import DisallowedHost


class TenantMiddleware(MiddlewareMixin):
    """
    Middleware to identify and set the current tenant based on the request.
    """
    
    def process_request(self, request):
        """
        Process the request to determine the current tenant.
        Sets request.tenant attribute.
        """
        # Get the hostname from the request
        hostname = self.get_hostname(request)
        
        # Try to find tenant by domain
        tenant = self.get_tenant_by_domain(hostname)
        
        # If not found by domain, try to extract from subdomain
        if not tenant:
            tenant = self.get_tenant_by_subdomain(hostname)
        
        # If still not found, try to get from header (for API requests)
        if not tenant:
            tenant = self.get_tenant_from_header(request)
        
        # Set the tenant on the request
        request.tenant = tenant
        
        # If tenant is required and not found, raise 404
        if not tenant and self.is_tenant_required(request):
            raise Http404("Tenant not found")
        
        return None
    
    def get_hostname(self, request):
        """
        Extract hostname from the request.
        """
        return request.get_host().split(':')[0].lower()
    
    def get_tenant_by_domain(self, hostname):
        """
        Get tenant by custom domain.
        """
        try:
            domain = TenantDomain.objects.select_related('tenant').get(
                domain=hostname,
                tenant__is_active=True
            )
            return domain.tenant
        except TenantDomain.DoesNotExist:
            return None
    
    def get_tenant_by_subdomain(self, hostname):
        """
        Get tenant by subdomain (e.g., tenant1.leasemax.com).
        """
        # Check if this is a subdomain pattern
        parts = hostname.split('.')
        if len(parts) > 2:  # Has subdomain
            subdomain = parts[0]
            try:
                return Tenant.objects.get(
                    slug=subdomain,
                    is_active=True
                )
            except Tenant.DoesNotExist:
                pass
        return None
    
    def get_tenant_from_header(self, request):
        """
        Get tenant from X-Tenant-ID header (for API requests).
        """
        tenant_id = request.META.get('HTTP_X_TENANT_ID')
        if tenant_id:
            try:
                return Tenant.objects.get(
                    tenant_id=tenant_id,
                    is_active=True
                )
            except Tenant.DoesNotExist:
                pass
        return None
    
    def is_tenant_required(self, request):
        """
        Check if tenant is required for this request.
        Some URLs (like login, registration) don't require a tenant.
        """
        # Public paths that don't require a tenant
        public_paths = [
            '/admin/',
            '/api/auth/register/',
            '/api/auth/login/',
            '/api/tenants/register/',
            '/static/',
            '/media/',
            '/health/',
        ]
        
        for path in public_paths:
            if request.path.startswith(path):
                return False
        
        return True


class TenantContextMiddleware(MiddlewareMixin):
    """
    Middleware to set tenant context for database queries.
    Ensures data isolation between tenants.
    """
    
    def process_request(self, request):
        """
        Set the tenant context for the request.
        """
        if hasattr(request, 'tenant') and request.tenant:
            # Store the tenant in thread-local storage
            # This will be used by models to filter queries
            _set_current_tenant(request.tenant)
        return None
    
    def process_response(self, request, response):
        """
        Clear the tenant context after the request.
        """
        _clear_current_tenant()
        return response
    
    def process_exception(self, request, exception):
        """
        Clear the tenant context if an exception occurs.
        """
        _clear_current_tenant()
        return None


# Thread-local storage for current tenant
import threading
_thread_locals = threading.local()


def _set_current_tenant(tenant):
    """Set the current tenant in thread-local storage."""
    _thread_locals.tenant = tenant


def _clear_current_tenant():
    """Clear the current tenant from thread-local storage."""
    if hasattr(_thread_locals, 'tenant'):
        del _thread_locals.tenant


def get_current_tenant():
    """Get the current tenant from thread-local storage."""
    return getattr(_thread_locals, 'tenant', None)