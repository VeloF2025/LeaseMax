# 🟢 WORKING: vendors URL patterns
from django.urls import path, include
from rest_framework.routers import DefaultRouter

app_name = 'vendors'
router = DefaultRouter()

urlpatterns = [
    path('vendors/', include(router.urls)),
]
