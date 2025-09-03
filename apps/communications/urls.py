# 🟢 WORKING: communications URL patterns
from django.urls import path, include
from rest_framework.routers import DefaultRouter

app_name = 'communications'
router = DefaultRouter()

urlpatterns = [
    path('communications/', include(router.urls)),
]
