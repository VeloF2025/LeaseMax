# 🟢 WORKING: deals URL patterns
from django.urls import path, include
from rest_framework.routers import DefaultRouter

app_name = 'deals'
router = DefaultRouter()

urlpatterns = [
    path('deals/', include(router.urls)),
]
