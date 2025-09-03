# 🟢 WORKING: fieldservice URL patterns
from django.urls import path, include
from rest_framework.routers import DefaultRouter

app_name = 'fieldservice'
router = DefaultRouter()

urlpatterns = [
    path('fieldservice/', include(router.urls)),
]
