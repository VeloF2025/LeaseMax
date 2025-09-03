# 🟢 WORKING: documents URL patterns
from django.urls import path, include
from rest_framework.routers import DefaultRouter

app_name = 'documents'
router = DefaultRouter()

urlpatterns = [
    path('documents/', include(router.urls)),
]
