"""
User URL patterns for LeaseMax.
"""
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import UserViewSet, UserSessionViewSet

app_name = 'users'
router = DefaultRouter()

# Register viewsets
router.register(r'', UserViewSet, basename='user')
router.register(r'sessions', UserSessionViewSet, basename='session')

urlpatterns = [
    path('', include(router.urls)),
]
