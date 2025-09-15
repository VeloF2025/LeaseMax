"""
Phase 3 Communication System URLs
URL routing for messaging, notifications, and template management
"""

from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    ConversationViewSet,
    MessageViewSet,
    NotificationViewSet,
    NotificationChannelViewSet,
    NotificationTemplateViewSet
)

# Create router for viewsets
router = DefaultRouter()
router.register('conversations', ConversationViewSet, basename='conversation')
router.register('messages', MessageViewSet, basename='message')
router.register('notifications', NotificationViewSet, basename='notification')
router.register('notification-channels', NotificationChannelViewSet, basename='notification-channel')
router.register('notification-templates', NotificationTemplateViewSet, basename='notification-template')

app_name = 'communications'

urlpatterns = [
    # Include router URLs
    path('', include(router.urls)),
    
    # Additional custom endpoints can be added here if needed
    # For example:
    # path('webhook/sms-status/', SMSStatusWebhookView.as_view(), name='sms-status-webhook'),
    # path('webhook/email-events/', EmailEventWebhookView.as_view(), name='email-events-webhook'),
]
