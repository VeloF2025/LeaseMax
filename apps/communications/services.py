"""
Phase 3 Communication System Services
External integrations for email, SMS, push notifications, and WebSocket messaging
"""

import logging
from typing import Dict, Any, List, Optional
from datetime import datetime
from django.conf import settings
from django.utils import timezone
from abc import ABC, abstractmethod
import json

logger = logging.getLogger(__name__)


# =============================================================================
# BASE SERVICE CLASSES
# =============================================================================

class NotificationService(ABC):
    """Abstract base class for notification services."""
    
    @abstractmethod
    def send(self, destination: str, message: str, **kwargs) -> Dict[str, Any]:
        """Send notification and return delivery result."""
        pass
    
    @abstractmethod
    def is_configured(self) -> bool:
        """Check if service is properly configured."""
        pass


class DeliveryResult:
    """Standardized delivery result."""
    
    def __init__(
        self, 
        success: bool, 
        message_id: Optional[str] = None,
        error: Optional[str] = None,
        metadata: Optional[Dict[str, Any]] = None
    ):
        self.success = success
        self.message_id = message_id
        self.error = error
        self.metadata = metadata or {}
        self.timestamp = timezone.now()


# =============================================================================
# EMAIL SERVICE (SendGrid Integration)
# =============================================================================

class EmailService(NotificationService):
    """
    SendGrid email service integration.
    """
    
    def __init__(self):
        self.api_key = getattr(settings, 'SENDGRID_API_KEY', None)
        self.from_email = getattr(settings, 'SENDGRID_FROM_EMAIL', 'noreply@leasemax.com')
        self.from_name = getattr(settings, 'SENDGRID_FROM_NAME', 'LeaseMax')
        self._client = None
    
    def is_configured(self) -> bool:
        """Check if SendGrid is configured."""
        return bool(self.api_key)
    
    @property
    def client(self):
        """Get SendGrid client instance."""
        if not self._client:
            if not self.is_configured():
                raise ValueError("SendGrid API key not configured")
            
            try:
                import sendgrid
                self._client = sendgrid.SendGridAPIClient(api_key=self.api_key)
            except ImportError:
                raise ImportError("SendGrid library not installed. Install with: pip install sendgrid")
        
        return self._client
    
    def send(
        self, 
        destination: str, 
        message: str, 
        subject: str = "",
        html_content: Optional[str] = None,
        template_id: Optional[str] = None,
        dynamic_data: Optional[Dict[str, Any]] = None,
        **kwargs
    ) -> DeliveryResult:
        """
        Send email via SendGrid.
        
        Args:
            destination: Recipient email address
            message: Plain text message content
            subject: Email subject line
            html_content: HTML message content (optional)
            template_id: SendGrid template ID (optional)
            dynamic_data: Template variables (optional)
        """
        if not self.is_configured():
            return DeliveryResult(
                success=False,
                error="SendGrid not configured"
            )
        
        try:
            from sendgrid.helpers.mail import Mail, To
            
            # Create recipient
            to_email = To(email=destination)
            
            # Create mail object
            if template_id:
                # Use dynamic template
                mail = Mail(
                    from_email=(self.from_email, self.from_name),
                    to_emails=to_email
                )
                mail.template_id = template_id
                if dynamic_data:
                    mail.dynamic_template_data = dynamic_data
            else:
                # Use regular content
                mail = Mail(
                    from_email=(self.from_email, self.from_name),
                    to_emails=to_email,
                    subject=subject,
                    plain_text_content=message,
                    html_content=html_content
                )
            
            # Send email
            response = self.client.send(mail)
            
            # Parse response
            if response.status_code in [200, 202]:
                message_id = response.headers.get('X-Message-Id')
                return DeliveryResult(
                    success=True,
                    message_id=message_id,
                    metadata={
                        'status_code': response.status_code,
                        'headers': dict(response.headers)
                    }
                )
            else:
                return DeliveryResult(
                    success=False,
                    error=f"SendGrid error: {response.status_code}",
                    metadata={'response_body': response.body}
                )
        
        except Exception as e:
            logger.error(f"SendGrid email sending failed: {str(e)}")
            return DeliveryResult(
                success=False,
                error=f"Email sending failed: {str(e)}"
            )
    
    def send_template(
        self,
        destination: str,
        template_id: str,
        dynamic_data: Dict[str, Any],
        **kwargs
    ) -> DeliveryResult:
        """Send email using SendGrid template."""
        return self.send(
            destination=destination,
            message="",  # Not used with templates
            template_id=template_id,
            dynamic_data=dynamic_data,
            **kwargs
        )


# =============================================================================
# SMS SERVICE (Twilio Integration)
# =============================================================================

class SMSService(NotificationService):
    """
    Twilio SMS service integration.
    """
    
    def __init__(self):
        self.account_sid = getattr(settings, 'TWILIO_ACCOUNT_SID', None)
        self.auth_token = getattr(settings, 'TWILIO_AUTH_TOKEN', None)
        self.from_number = getattr(settings, 'TWILIO_FROM_NUMBER', None)
        self._client = None
    
    def is_configured(self) -> bool:
        """Check if Twilio is configured."""
        return bool(self.account_sid and self.auth_token and self.from_number)
    
    @property
    def client(self):
        """Get Twilio client instance."""
        if not self._client:
            if not self.is_configured():
                raise ValueError("Twilio credentials not configured")
            
            try:
                from twilio.rest import Client
                self._client = Client(self.account_sid, self.auth_token)
            except ImportError:
                raise ImportError("Twilio library not installed. Install with: pip install twilio")
        
        return self._client
    
    def send(
        self, 
        destination: str, 
        message: str, 
        media_urls: Optional[List[str]] = None,
        **kwargs
    ) -> DeliveryResult:
        """
        Send SMS via Twilio.
        
        Args:
            destination: Recipient phone number (E.164 format)
            message: SMS message content
            media_urls: List of media URLs for MMS (optional)
        """
        if not self.is_configured():
            return DeliveryResult(
                success=False,
                error="Twilio not configured"
            )
        
        # Validate message length
        if len(message) > 1600:
            return DeliveryResult(
                success=False,
                error="Message too long (max 1600 characters)"
            )
        
        try:
            # Format destination number
            if not destination.startswith('+'):
                destination = f'+1{destination}'  # Assume US number
            
            # Send SMS/MMS
            message_params = {
                'body': message,
                'from_': self.from_number,
                'to': destination
            }
            
            if media_urls:
                message_params['media_url'] = media_urls
            
            message_instance = self.client.messages.create(**message_params)
            
            return DeliveryResult(
                success=True,
                message_id=message_instance.sid,
                metadata={
                    'status': message_instance.status,
                    'direction': message_instance.direction,
                    'price': message_instance.price,
                    'price_unit': message_instance.price_unit
                }
            )
        
        except Exception as e:
            logger.error(f"Twilio SMS sending failed: {str(e)}")
            return DeliveryResult(
                success=False,
                error=f"SMS sending failed: {str(e)}"
            )
    
    def get_message_status(self, message_sid: str) -> Dict[str, Any]:
        """Get message delivery status from Twilio."""
        if not self.is_configured():
            return {'error': 'Twilio not configured'}
        
        try:
            message = self.client.messages(message_sid).fetch()
            return {
                'sid': message.sid,
                'status': message.status,
                'error_code': message.error_code,
                'error_message': message.error_message,
                'date_sent': message.date_sent,
                'date_updated': message.date_updated
            }
        except Exception as e:
            logger.error(f"Failed to fetch SMS status: {str(e)}")
            return {'error': str(e)}


# =============================================================================
# PUSH NOTIFICATION SERVICE (FCM/APNS)
# =============================================================================

class PushNotificationService(NotificationService):
    """
    Firebase Cloud Messaging (FCM) push notification service.
    """
    
    def __init__(self):
        self.server_key = getattr(settings, 'FCM_SERVER_KEY', None)
        self.project_id = getattr(settings, 'FCM_PROJECT_ID', None)
        self._fcm_client = None
    
    def is_configured(self) -> bool:
        """Check if FCM is configured."""
        return bool(self.server_key)
    
    @property
    def fcm_client(self):
        """Get FCM client instance."""
        if not self._fcm_client:
            if not self.is_configured():
                raise ValueError("FCM server key not configured")
            
            try:
                from pyfcm import FCMNotification
                self._fcm_client = FCMNotification(api_key=self.server_key)
            except ImportError:
                raise ImportError("PyFCM library not installed. Install with: pip install pyfcm")
        
        return self._fcm_client
    
    def send(
        self,
        destination: str,
        message: str,
        title: Optional[str] = None,
        data: Optional[Dict[str, Any]] = None,
        image_url: Optional[str] = None,
        **kwargs
    ) -> DeliveryResult:
        """
        Send push notification via FCM.
        
        Args:
            destination: Device token or topic name
            message: Notification body
            title: Notification title
            data: Custom data payload
            image_url: Image URL for rich notifications
        """
        if not self.is_configured():
            return DeliveryResult(
                success=False,
                error="FCM not configured"
            )
        
        try:
            # Prepare notification data
            notification_data = {
                'registration_id': destination,
                'message_title': title or 'LeaseMax',
                'message_body': message,
                'data_message': data or {}
            }
            
            # Add image if provided
            if image_url:
                notification_data['message_icon'] = image_url
            
            # Send notification
            result = self.fcm_client.notify_single_device(**notification_data)
            
            if result.get('success'):
                return DeliveryResult(
                    success=True,
                    message_id=result.get('message_id'),
                    metadata=result
                )
            else:
                return DeliveryResult(
                    success=False,
                    error=result.get('failure_reason', 'Unknown FCM error'),
                    metadata=result
                )
        
        except Exception as e:
            logger.error(f"FCM push notification sending failed: {str(e)}")
            return DeliveryResult(
                success=False,
                error=f"Push notification failed: {str(e)}"
            )
    
    def send_to_multiple(
        self,
        device_tokens: List[str],
        message: str,
        title: Optional[str] = None,
        data: Optional[Dict[str, Any]] = None,
        **kwargs
    ) -> List[DeliveryResult]:
        """Send push notification to multiple devices."""
        if not self.is_configured():
            return [DeliveryResult(success=False, error="FCM not configured")] * len(device_tokens)
        
        try:
            result = self.fcm_client.notify_multiple_devices(
                registration_ids=device_tokens,
                message_title=title or 'LeaseMax',
                message_body=message,
                data_message=data or {}
            )
            
            results = []
            for i, token in enumerate(device_tokens):
                success = result.get('success', 0) > i
                results.append(DeliveryResult(
                    success=success,
                    message_id=result.get('message_id') if success else None,
                    error=None if success else "Delivery failed"
                ))
            
            return results
        
        except Exception as e:
            logger.error(f"FCM bulk push notification failed: {str(e)}")
            return [DeliveryResult(success=False, error=str(e))] * len(device_tokens)


# =============================================================================
# WEBSOCKET SERVICE
# =============================================================================

class WebSocketService:
    """
    WebSocket service for real-time messaging.
    """
    
    def __init__(self):
        self.redis_url = getattr(settings, 'REDIS_URL', 'redis://localhost:6379/1')
        self._redis_client = None
    
    def is_configured(self) -> bool:
        """Check if Redis is configured for WebSocket."""
        return bool(self.redis_url)
    
    @property
    def redis_client(self):
        """Get Redis client for pub/sub."""
        if not self._redis_client:
            try:
                import redis
                self._redis_client = redis.from_url(self.redis_url)
            except ImportError:
                raise ImportError("Redis library not installed. Install with: pip install redis")
        
        return self._redis_client
    
    def send_to_user(self, user_id: str, message_type: str, data: Dict[str, Any]) -> bool:
        """Send real-time message to specific user."""
        if not self.is_configured():
            logger.warning("Redis not configured for WebSocket")
            return False
        
        try:
            channel = f"user_{user_id}"
            payload = {
                'type': message_type,
                'data': data,
                'timestamp': timezone.now().isoformat()
            }
            
            self.redis_client.publish(channel, json.dumps(payload))
            return True
        
        except Exception as e:
            logger.error(f"WebSocket message sending failed: {str(e)}")
            return False
    
    def send_to_conversation(self, conversation_id: str, message_data: Dict[str, Any]) -> bool:
        """Send real-time message to conversation participants."""
        if not self.is_configured():
            logger.warning("Redis not configured for WebSocket")
            return False
        
        try:
            channel = f"conversation_{conversation_id}"
            payload = {
                'type': 'new_message',
                'data': message_data,
                'timestamp': timezone.now().isoformat()
            }
            
            self.redis_client.publish(channel, json.dumps(payload))
            return True
        
        except Exception as e:
            logger.error(f"WebSocket conversation message failed: {str(e)}")
            return False
    
    def notify_typing(self, conversation_id: str, user_id: str, is_typing: bool) -> bool:
        """Send typing indicator to conversation."""
        if not self.is_configured():
            return False
        
        try:
            channel = f"conversation_{conversation_id}"
            payload = {
                'type': 'typing_indicator',
                'data': {
                    'user_id': user_id,
                    'is_typing': is_typing
                },
                'timestamp': timezone.now().isoformat()
            }
            
            self.redis_client.publish(channel, json.dumps(payload))
            return True
        
        except Exception as e:
            logger.error(f"WebSocket typing indicator failed: {str(e)}")
            return False


# =============================================================================
# NOTIFICATION DELIVERY ORCHESTRATOR
# =============================================================================

class NotificationDeliveryService:
    """
    Orchestrator for multi-channel notification delivery.
    """
    
    def __init__(self):
        self.email_service = EmailService()
        self.sms_service = SMSService()
        self.push_service = PushNotificationService()
        self.websocket_service = WebSocketService()
    
    def deliver_notification(
        self,
        notification_id: str,
        channels: List[str],
        destinations: Dict[str, str],
        content: Dict[str, str],
        metadata: Optional[Dict[str, Any]] = None
    ) -> Dict[str, DeliveryResult]:
        """
        Deliver notification across multiple channels.
        
        Args:
            notification_id: Unique notification identifier
            channels: List of delivery channels ['email', 'sms', 'push', 'in_app']
            destinations: Channel destinations {'email': 'user@example.com', 'sms': '+1234567890'}
            content: Channel-specific content {'email': 'Email body', 'sms': 'SMS text'}
            metadata: Additional delivery metadata
        """
        results = {}
        
        for channel in channels:
            destination = destinations.get(channel)
            message = content.get(channel, content.get('default', ''))
            
            if not destination or not message:
                results[channel] = DeliveryResult(
                    success=False,
                    error=f"Missing destination or content for {channel}"
                )
                continue
            
            # Deliver via appropriate service
            if channel == 'email' and self.email_service.is_configured():
                subject = content.get('subject', 'Notification from LeaseMax')
                html_content = content.get('html', None)
                results[channel] = self.email_service.send(
                    destination=destination,
                    message=message,
                    subject=subject,
                    html_content=html_content
                )
            
            elif channel == 'sms' and self.sms_service.is_configured():
                results[channel] = self.sms_service.send(
                    destination=destination,
                    message=message
                )
            
            elif channel == 'push' and self.push_service.is_configured():
                title = content.get('title', 'LeaseMax')
                data = metadata or {}
                results[channel] = self.push_service.send(
                    destination=destination,
                    message=message,
                    title=title,
                    data=data
                )
            
            elif channel == 'in_app':
                # For in-app notifications, we just mark as successful
                # since they're stored in the database
                success = self.websocket_service.send_to_user(
                    user_id=destinations.get('user_id', ''),
                    message_type='notification',
                    data={
                        'notification_id': notification_id,
                        'message': message,
                        'metadata': metadata or {}
                    }
                )
                results[channel] = DeliveryResult(
                    success=success,
                    message_id=notification_id if success else None
                )
            
            else:
                results[channel] = DeliveryResult(
                    success=False,
                    error=f"Channel {channel} not configured or unsupported"
                )
        
        return results


# =============================================================================
# SERVICE INSTANCES
# =============================================================================

# Global service instances
email_service = EmailService()
sms_service = SMSService()
push_service = PushNotificationService()
websocket_service = WebSocketService()
delivery_service = NotificationDeliveryService()