"""
URL configuration for leasemax project.
"""
from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static
from drf_spectacular.views import SpectacularAPIView, SpectacularRedocView, SpectacularSwaggerView

# API version prefix
API_V1 = 'api/v1/'

urlpatterns = [
    path('admin/', admin.site.urls),
    
    # API Documentation
    path('api/schema/', SpectacularAPIView.as_view(), name='schema'),
    path('api/docs/', SpectacularSwaggerView.as_view(url_name='schema'), name='swagger-ui'),
    path('api/redoc/', SpectacularRedocView.as_view(url_name='schema'), name='redoc'),
    
    # API endpoints
    path(f'{API_V1}auth/', include('apps.authentication.urls')),
    path(f'{API_V1}users/', include('apps.users.urls')),
    path(f'{API_V1}tenants/', include('apps.tenants.urls')),
    path(f'{API_V1}crm/', include('apps.crm.urls')),
    path(f'{API_V1}properties/', include('apps.properties.urls')),
    path(f'{API_V1}leases/', include('apps.leases.urls')),
    path(f'{API_V1}maintenance/', include('apps.maintenance.urls')),
    path(f'{API_V1}financial/', include('apps.financial.urls')),
    path(f'{API_V1}documents/', include('apps.documents.urls')),
    path(f'{API_V1}analytics/', include('apps.analytics.urls')),
    path(f'{API_V1}communications/', include('apps.communications.urls'))
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)