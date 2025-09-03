# 🟢 WORKING: migration URL patterns
from django.urls import path, include
from rest_framework.routers import DefaultRouter

app_name = 'migration'
router = DefaultRouter()

urlpatterns = [
    path('migration/', include(router.urls)),
]
