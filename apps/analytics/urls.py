# 🟢 WORKING: analytics URL patterns
from django.urls import path, include
from rest_framework.routers import DefaultRouter

app_name = 'analytics'
router = DefaultRouter()

urlpatterns = [
    path('analytics/', include(router.urls)),
]
