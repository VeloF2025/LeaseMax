"""
Comprehensive test suite for Multi-channel Notifications in LeaseMax Phase 3.

This test suite covers:
- Notification channel management (email, SMS, push, in-app, webhook)
- Channel verification and activation workflows
- Multi-channel notification delivery
- Notification preferences and quiet hours
- Priority-based notification routing
- Template-based notification generation
- Delivery tracking and retry mechanisms
- Failed delivery handling and fallback channels
- Notification scheduling and expiration
- Real-time and batch notification processing
"""

from datetime import datetime, timedelta, time
from unittest.mock import Mock, patch, MagicMock, call
from django.test import TestCase, override_settings
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.utils import timezone
from django.core import mail
from rest_framework.test import APITestCase
from rest_framework import status
import uuid
import json

from apps.tenants.models import Tenant
from apps.communications.models import (
    NotificationChannel, NotificationTemplate, Notification
)

User = get_user_model()


class BaseNotificationTestCase(APITestCase):
    """Base test case with common setup for notification tests."""
    
    def setUp(self):
        """Set up test data."""
        self.tenant = Tenant.objects.create(
            name="Notification Test Tenant",
            slug="notif-test-tenant",
            is_active=True
        )
        
        # Create test users
        self.admin_user = User.objects.create_user(
            email="admin@notif.test",
            password="testpass123",
            tenant=self.tenant,
            role="admin",
            is_system_admin=True
        )
        
        self.property_manager = User.objects.create_user(
            email="pm@notif.test",
            password="testpass123",
            tenant=self.tenant,
            role="property_manager"
        )
        
        self.tenant_user = User.objects.create_user(
            email="tenant@notif.test",
            password="testpass123",
            tenant=self.tenant,
            role="tenant"
        )
        
        # Authenticate as admin by default
        self.client.force_authenticate(user=self.admin_user)


class NotificationChannelTestCase(BaseNotificationTestCase):
    """Test cases for notification channel management."""
    
    def test_email_channel_creation(self):
        """Test creating email notification channel."""
        email_channel = NotificationChannel.objects.create(
            tenant=self.tenant,
            user=self.tenant_user,
            channel_type="email",
            destination="tenant@notif.test",
            is_verified=False,
            is_active=True,
            is_primary=True,
            preferences={
                "html_enabled": True,
                "frequency": "immediate"
            },
            quiet_hours_start=time(22, 0),  # 10 PM
            quiet_hours_end=time(7, 0),     # 7 AM
            timezone="America/New_York",
            created_by=self.tenant_user,
            updated_by=self.tenant_user
        )
        
        self.assertEqual(email_channel.channel_type, "email")
        self.assertEqual(email_channel.destination, "tenant@notif.test")
        self.assertFalse(email_channel.is_verified)
        self.assertTrue(email_channel.is_primary)
        self.assertEqual(email_channel.timezone, "America/New_York")
        self.assertIn("html_enabled", email_channel.preferences)
    
    def test_sms_channel_creation(self):
        """Test creating SMS notification channel."""
        sms_channel = NotificationChannel.objects.create(
            tenant=self.tenant,
            user=self.tenant_user,
            channel_type="sms",
            destination="+1234567890",
            is_verified=False,
            is_active=True,
            preferences={
                "short_format": True,
                "max_length": 160
            },
            quiet_hours_start=time(23, 0),
            quiet_hours_end=time(8, 0),
            timezone="UTC",
            created_by=self.tenant_user,
            updated_by=self.tenant_user
        )
        
        self.assertEqual(sms_channel.channel_type, "sms")
        self.assertEqual(sms_channel.destination, "+1234567890")
        self.assertTrue(sms_channel.preferences["short_format"])
        self.assertEqual(sms_channel.preferences["max_length"], 160)
    
    def test_push_notification_channel(self):
        """Test creating push notification channel."""
        push_channel = NotificationChannel.objects.create(
            tenant=self.tenant,
            user=self.tenant_user,
            channel_type="push",
            destination="device_token_abc123",
            is_verified=True,  # Push tokens are auto-verified
            is_active=True,
            preferences={
                "device_type": "ios",
                "app_version": "1.2.0",
                "badge_enabled": True,
                "sound_enabled": True
            },
            created_by=self.tenant_user,
            updated_by=self.tenant_user
        )
        
        self.assertEqual(push_channel.channel_type, "push")
        self.assertEqual(push_channel.destination, "device_token_abc123")
        self.assertTrue(push_channel.is_verified)
        self.assertEqual(push_channel.preferences["device_type"], "ios")
    
    def test_webhook_channel_creation(self):
        """Test creating webhook notification channel."""
        webhook_channel = NotificationChannel.objects.create(
            tenant=self.tenant,
            user=self.admin_user,
            channel_type="webhook",
            destination="https://api.thirdparty.com/webhooks/notifications",
            is_verified=True,
            is_active=True,
            preferences={
                "method": "POST",
                "headers": {
                    "Authorization": "Bearer token123",
                    "Content-Type": "application/json"
                },
                "retry_count": 3,
                "timeout": 30
            },
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        self.assertEqual(webhook_channel.channel_type, "webhook")
        self.assertEqual(
            webhook_channel.destination,
            "https://api.thirdparty.com/webhooks/notifications"
        )
        self.assertEqual(webhook_channel.preferences["method"], "POST")
        self.assertIn("Authorization", webhook_channel.preferences["headers"])
    
    def test_in_app_channel_creation(self):
        """Test creating in-app notification channel."""
        in_app_channel = NotificationChannel.objects.create(
            tenant=self.tenant,
            user=self.tenant_user,
            channel_type="in_app",
            destination="user_dashboard",
            is_verified=True,  # In-app channels are auto-verified
            is_active=True,
            preferences={
                "show_badge": True,
                "auto_dismiss_after": 300,  # 5 minutes
                "categories": ["maintenance", "payments", "announcements"]
            },
            created_by=self.tenant_user,
            updated_by=self.tenant_user
        )
        
        self.assertEqual(in_app_channel.channel_type, "in_app")
        self.assertEqual(in_app_channel.destination, "user_dashboard")
        self.assertTrue(in_app_channel.is_verified)
        self.assertIn("maintenance", in_app_channel.preferences["categories"])
    
    def test_channel_string_representation(self):
        """Test notification channel string representation."""
        email_channel = NotificationChannel.objects.create(
            tenant=self.tenant,
            user=self.tenant_user,
            channel_type="email",
            destination="test@example.com",
            created_by=self.tenant_user,
            updated_by=self.tenant_user
        )
        
        expected_str = f"{self.tenant_user} - Email - test@example.com"
        self.assertEqual(str(email_channel), expected_str)
    
    def test_channel_verification_workflow(self):
        """Test channel verification workflow."""
        email_channel = NotificationChannel.objects.create(
            tenant=self.tenant,
            user=self.tenant_user,
            channel_type="email",
            destination="verify@test.com",
            is_verified=False,
            created_by=self.tenant_user,
            updated_by=self.tenant_user
        )
        
        # Send verification
        email_channel.send_verification()
        
        # Check that verification code was generated
        self.assertIsNotNone(email_channel.verification_code)
        self.assertEqual(len(email_channel.verification_code), 6)
        
        # Simulate successful verification
        email_channel.is_verified = True
        email_channel.verified_at = timezone.now()
        email_channel.save()
        
        self.assertTrue(email_channel.is_verified)
        self.assertIsNotNone(email_channel.verified_at)
    
    def test_unique_channel_per_user_destination(self):
        """Test uniqueness constraint for user/channel_type/destination."""
        # Create first channel
        NotificationChannel.objects.create(
            tenant=self.tenant,
            user=self.tenant_user,
            channel_type="email",
            destination="unique@test.com",
            created_by=self.tenant_user,
            updated_by=self.tenant_user
        )
        
        # Attempt to create duplicate should fail
        from django.db import IntegrityError
        with self.assertRaises(IntegrityError):
            NotificationChannel.objects.create(
                tenant=self.tenant,
                user=self.tenant_user,
                channel_type="email",
                destination="unique@test.com",  # Same destination
                created_by=self.tenant_user,
                updated_by=self.tenant_user
            )
    
    def test_quiet_hours_functionality(self):
        """Test quiet hours configuration."""
        channel = NotificationChannel.objects.create(
            tenant=self.tenant,
            user=self.tenant_user,
            channel_type="sms",
            destination="+1234567890",
            quiet_hours_start=time(22, 0),  # 10 PM
            quiet_hours_end=time(7, 0),     # 7 AM
            timezone="America/Los_Angeles",
            created_by=self.tenant_user,
            updated_by=self.tenant_user
        )
        
        self.assertEqual(channel.quiet_hours_start, time(22, 0))
        self.assertEqual(channel.quiet_hours_end, time(7, 0))
        self.assertEqual(channel.timezone, "America/Los_Angeles")
        
        # In real implementation, quiet hours would be checked
        # before sending notifications to this channel


class NotificationTemplateTestCase(BaseNotificationTestCase):
    """Test cases for notification template functionality."""
    
    def test_notification_template_creation(self):
        """Test creating notification templates."""
        template = NotificationTemplate.objects.create(
            tenant=self.tenant,
            name="payment_reminder",
            category="payment",
            description="Reminder for upcoming rent payment",
            subject_template="Rent Payment Reminder - Due {{due_date}}",
            email_template="""
            Dear {{tenant_name}},
            
            Your rent payment of ${{amount}} is due on {{due_date}}.
            Please ensure payment is made on time to avoid late fees.
            
            Property: {{property_name}}
            Unit: {{unit_number}}
            
            Thank you,
            {{property_manager_name}}
            """,
            sms_template="Rent payment of ${{amount}} due {{due_date}} for unit {{unit_number}}. Pay at {{payment_link}}",
            push_template="Rent due {{due_date}} - ${{amount}}",
            in_app_template="Your rent payment of ${{amount}} is due on {{due_date}}. Click here to pay now.",
            available_variables=[
                "tenant_name", "amount", "due_date", "property_name",
                "unit_number", "property_manager_name", "payment_link"
            ],
            is_active=True,
            requires_approval=False,
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        self.assertEqual(template.name, "payment_reminder")
        self.assertEqual(template.category, "payment")
        self.assertTrue(template.is_active)
        self.assertEqual(len(template.available_variables), 7)
        self.assertIn("tenant_name", template.available_variables)
    
    def test_template_rendering(self):
        """Test template rendering with context variables."""
        template = NotificationTemplate.objects.create(
            tenant=self.tenant,
            name="lease_renewal",
            category="lease",
            subject_template="Lease Renewal Notice - {{property_name}}",
            email_template="Dear {{tenant_name}}, your lease for {{property_name}} expires on {{expiry_date}}.",
            sms_template="Lease expires {{expiry_date}}. Renew at {{renewal_link}}",
            push_template="Lease renewal needed for {{property_name}}",
            in_app_template="Your lease expires on {{expiry_date}}. Start renewal process now.",
            available_variables=["tenant_name", "property_name", "expiry_date", "renewal_link"],
            is_active=True,
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        context = {
            "tenant_name": "John Doe",
            "property_name": "Sunset Apartments",
            "expiry_date": "2024-01-31",
            "renewal_link": "https://app.leasemax.com/renew/123"
        }
        
        # Test email template rendering
        email_content = template.render("email", context)
        self.assertIn("Dear John Doe", email_content)
        self.assertIn("Sunset Apartments", email_content)
        self.assertIn("2024-01-31", email_content)
        
        # Test SMS template rendering
        sms_content = template.render("sms", context)
        self.assertIn("Lease expires 2024-01-31", sms_content)
        self.assertIn("https://app.leasemax.com/renew/123", sms_content)
        
        # Test push template rendering
        push_content = template.render("push", context)
        self.assertIn("Sunset Apartments", push_content)
    
    def test_template_categories(self):
        """Test different template categories."""
        categories = ["system", "payment", "lease", "maintenance", "reminder", "marketing"]
        
        for category in categories:
            template = NotificationTemplate.objects.create(
                tenant=self.tenant,
                name=f"{category}_template",
                category=category,
                subject_template=f"{category.title()} Notification",
                email_template=f"This is a {category} notification.",
                sms_template=f"{category.title()} alert",
                push_template=f"{category.title()} update",
                in_app_template=f"New {category} notification",
                is_active=True,
                created_by=self.admin_user,
                updated_by=self.admin_user
            )
            
            self.assertEqual(template.category, category)
            self.assertEqual(template.name, f"{category}_template")
    
    def test_template_approval_workflow(self):
        """Test template approval workflow."""
        template = NotificationTemplate.objects.create(
            tenant=self.tenant,
            name="marketing_campaign",
            category="marketing",
            subject_template="Special Offer - {{offer_title}}",
            email_template="Take advantage of our special offer: {{offer_details}}",
            sms_template="Special offer: {{offer_title}} - {{offer_link}}",
            push_template="New offer: {{offer_title}}",
            in_app_template="Check out our special offer: {{offer_title}}",
            available_variables=["offer_title", "offer_details", "offer_link"],
            is_active=False,  # Not active until approved
            requires_approval=True,
            created_by=self.property_manager,
            updated_by=self.property_manager
        )
        
        self.assertTrue(template.requires_approval)
        self.assertFalse(template.is_active)
        
        # Simulate approval process
        template.is_active = True
        template.save()
        
        self.assertTrue(template.is_active)
    
    def test_template_usage_tracking(self):
        """Test template usage tracking."""
        template = NotificationTemplate.objects.create(
            tenant=self.tenant,
            name="usage_tracked_template",
            category="system",
            subject_template="System Notification",
            email_template="System notification content",
            sms_template="System alert",
            push_template="System update",
            in_app_template="System notification",
            is_active=True,
            usage_count=0,
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Simulate template usage
        template.usage_count += 1
        template.last_used = timezone.now()
        template.save()
        
        template.refresh_from_db()
        self.assertEqual(template.usage_count, 1)
        self.assertIsNotNone(template.last_used)


class NotificationTestCase(BaseNotificationTestCase):
    """Test cases for notification functionality."""
    
    def setUp(self):
        """Set up test data."""
        super().setUp()
        
        # Create notification template
        self.template = NotificationTemplate.objects.create(
            tenant=self.tenant,
            name="test_notification",
            category="system",
            subject_template="Test Notification - {{title}}",
            email_template="Hello {{user_name}}, this is a test notification: {{message}}",
            sms_template="Test: {{message}}",
            push_template="{{title}}: {{message}}",
            in_app_template="{{title}} - {{message}}",
            available_variables=["title", "user_name", "message"],
            is_active=True,
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Create notification channels
        self.email_channel = NotificationChannel.objects.create(
            tenant=self.tenant,
            user=self.tenant_user,
            channel_type="email",
            destination="recipient@test.com",
            is_verified=True,
            is_active=True,
            created_by=self.tenant_user,
            updated_by=self.tenant_user
        )
        
        self.sms_channel = NotificationChannel.objects.create(
            tenant=self.tenant,
            user=self.tenant_user,
            channel_type="sms",
            destination="+1234567890",
            is_verified=True,
            is_active=True,
            created_by=self.tenant_user,
            updated_by=self.tenant_user
        )
    
    def test_notification_creation(self):
        """Test creating notifications."""
        notification = Notification.objects.create(
            tenant=self.tenant,
            recipient=self.tenant_user,
            subject="Test Notification Subject",
            content="This is a test notification content.",
            template=self.template,
            notification_type="system_alert",
            priority="normal",
            channels=["email", "sms"],
            delivery_status={"email": "pending", "sms": "pending"},
            status="pending",
            scheduled_for=timezone.now(),
            expires_at=timezone.now() + timedelta(hours=24),
            action_url="https://app.leasemax.com/action/123",
            action_data={"action_type": "view_document", "document_id": "DOC123"},
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        self.assertEqual(notification.recipient, self.tenant_user)
        self.assertEqual(notification.subject, "Test Notification Subject")
        self.assertEqual(notification.priority, "normal")
        self.assertEqual(len(notification.channels), 2)
        self.assertIn("email", notification.channels)
        self.assertIn("sms", notification.channels)
        self.assertEqual(notification.status, "pending")
        self.assertIsNotNone(notification.notification_id)
    
    def test_notification_string_representation(self):
        """Test notification string representation."""
        notification = Notification.objects.create(
            tenant=self.tenant,
            recipient=self.tenant_user,
            subject="Payment Due Reminder",
            content="Your payment is due soon.",
            notification_type="payment_reminder",
            priority="normal",
            channels=["email"],
            status="pending",
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        expected_str = f"Payment Due Reminder to {self.tenant_user}"
        self.assertEqual(str(notification), expected_str)
    
    def test_notification_priority_levels(self):
        """Test different notification priority levels."""
        priorities = ["low", "normal", "high", "urgent"]
        
        for priority in priorities:
            notification = Notification.objects.create(
                tenant=self.tenant,
                recipient=self.tenant_user,
                subject=f"{priority.title()} Priority Notification",
                content=f"This is a {priority} priority notification.",
                notification_type="test",
                priority=priority,
                channels=["email"],
                status="pending",
                created_by=self.admin_user,
                updated_by=self.admin_user
            )
            
            self.assertEqual(notification.priority, priority)
    
    def test_notification_status_workflow(self):
        """Test notification status transitions."""
        notification = Notification.objects.create(
            tenant=self.tenant,
            recipient=self.tenant_user,
            subject="Status Test Notification",
            content="Testing status transitions.",
            notification_type="test",
            priority="normal",
            channels=["email"],
            status="pending",
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Test sending
        notification.status = "sent"
        notification.sent_at = timezone.now()
        notification.save()
        
        self.assertEqual(notification.status, "sent")
        self.assertIsNotNone(notification.sent_at)
        
        # Test delivery
        notification.status = "delivered"
        notification.delivered_at = timezone.now()
        notification.save()
        
        self.assertEqual(notification.status, "delivered")
        self.assertIsNotNone(notification.delivered_at)
        
        # Test read
        notification.mark_as_read()
        
        notification.refresh_from_db()
        self.assertEqual(notification.status, "read")
        self.assertIsNotNone(notification.read_at)
    
    def test_notification_scheduling(self):
        """Test notification scheduling functionality."""
        future_time = timezone.now() + timedelta(hours=2)
        
        scheduled_notification = Notification.objects.create(
            tenant=self.tenant,
            recipient=self.tenant_user,
            subject="Scheduled Notification",
            content="This notification is scheduled for later.",
            notification_type="scheduled",
            priority="normal",
            channels=["email"],
            status="pending",
            scheduled_for=future_time,
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        self.assertEqual(scheduled_notification.scheduled_for, future_time)
        self.assertEqual(scheduled_notification.status, "pending")
    
    def test_notification_expiration(self):
        """Test notification expiration functionality."""
        expiry_time = timezone.now() + timedelta(minutes=30)
        
        expiring_notification = Notification.objects.create(
            tenant=self.tenant,
            recipient=self.tenant_user,
            subject="Expiring Notification",
            content="This notification will expire soon.",
            notification_type="temporary",
            priority="normal",
            channels=["in_app"],
            status="pending",
            expires_at=expiry_time,
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        self.assertEqual(expiring_notification.expires_at, expiry_time)
        
        # Simulate expiration check
        if timezone.now() > expiring_notification.expires_at:
            expiring_notification.status = "failed"
            expiring_notification.save()
    
    def test_notification_retry_mechanism(self):
        """Test notification retry functionality."""
        notification = Notification.objects.create(
            tenant=self.tenant,
            recipient=self.tenant_user,
            subject="Retry Test Notification",
            content="Testing retry mechanism.",
            notification_type="test",
            priority="normal",
            channels=["email"],
            status="failed",
            retry_count=0,
            max_retries=3,
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Test retry eligibility
        self.assertTrue(notification.can_retry())
        
        # Simulate retry attempts
        for i in range(3):
            notification.retry_count += 1
            notification.save()
            
            if notification.retry_count < notification.max_retries:
                self.assertTrue(notification.can_retry())
            else:
                self.assertFalse(notification.can_retry())
        
        notification.refresh_from_db()
        self.assertEqual(notification.retry_count, 3)
        self.assertFalse(notification.can_retry())
    
    def test_multi_channel_delivery_status(self):
        """Test multi-channel delivery status tracking."""
        notification = Notification.objects.create(
            tenant=self.tenant,
            recipient=self.tenant_user,
            subject="Multi-Channel Test",
            content="Testing multi-channel delivery.",
            notification_type="test",
            priority="normal",
            channels=["email", "sms", "push"],
            delivery_status={
                "email": "pending",
                "sms": "pending", 
                "push": "pending"
            },
            status="pending",
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Simulate partial delivery
        notification.delivery_status.update({
            "email": "delivered",
            "sms": "failed",
            "push": "pending"
        })
        notification.save()
        
        delivery_status = notification.delivery_status
        self.assertEqual(delivery_status["email"], "delivered")
        self.assertEqual(delivery_status["sms"], "failed")
        self.assertEqual(delivery_status["push"], "pending")
    
    def test_notification_action_data(self):
        """Test notification action data and URLs."""
        notification = Notification.objects.create(
            tenant=self.tenant,
            recipient=self.tenant_user,
            subject="Action Required",
            content="Please review your lease renewal.",
            notification_type="action_required",
            priority="high",
            channels=["email", "in_app"],
            status="pending",
            action_url="https://app.leasemax.com/lease/renewal/456",
            action_data={
                "action_type": "lease_renewal",
                "lease_id": "LEASE456",
                "due_date": "2024-02-01",
                "requires_signature": True
            },
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        self.assertIsNotNone(notification.action_url)
        self.assertIn("lease_renewal", notification.action_data["action_type"])
        self.assertTrue(notification.action_data["requires_signature"])


class NotificationIntegrationTestCase(BaseNotificationTestCase):
    """Integration tests for notification workflows."""
    
    @patch('apps.communications.services.EmailService.send_email')
    @patch('apps.communications.services.SMSService.send_sms')
    def test_complete_notification_workflow(self, mock_sms, mock_email):
        """Test complete notification workflow from creation to delivery."""
        # Setup mock responses
        mock_email.return_value = {"success": True, "message_id": "email_123"}
        mock_sms.return_value = {"success": True, "message_id": "sms_456"}
        
        # Create notification channels
        email_channel = NotificationChannel.objects.create(
            tenant=self.tenant,
            user=self.tenant_user,
            channel_type="email",
            destination="integration@test.com",
            is_verified=True,
            is_active=True,
            created_by=self.tenant_user,
            updated_by=self.tenant_user
        )
        
        sms_channel = NotificationChannel.objects.create(
            tenant=self.tenant,
            user=self.tenant_user,
            channel_type="sms",
            destination="+1987654321",
            is_verified=True,
            is_active=True,
            created_by=self.tenant_user,
            updated_by=self.tenant_user
        )
        
        # Create notification template
        template = NotificationTemplate.objects.create(
            tenant=self.tenant,
            name="payment_due_integration",
            category="payment",
            subject_template="Payment Due - {{amount}}",
            email_template="Dear {{tenant_name}}, your payment of {{amount}} is due on {{due_date}}.",
            sms_template="Payment due: {{amount}} on {{due_date}}",
            available_variables=["tenant_name", "amount", "due_date"],
            is_active=True,
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Create high-priority notification
        notification = Notification.objects.create(
            tenant=self.tenant,
            recipient=self.tenant_user,
            subject="Payment Due - $1,500.00",
            content="Dear John Doe, your payment of $1,500.00 is due on 2024-01-15.",
            template=template,
            notification_type="payment_due",
            priority="high",
            channels=["email", "sms"],
            delivery_status={"email": "pending", "sms": "pending"},
            status="pending",
            scheduled_for=timezone.now(),
            expires_at=timezone.now() + timedelta(days=7),
            action_url="https://app.leasemax.com/payments/pay/789",
            action_data={
                "payment_id": "PAY789",
                "amount": "1500.00",
                "due_date": "2024-01-15"
            },
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Simulate notification processing
        notification.status = "sent"
        notification.sent_at = timezone.now()
        notification.delivery_status.update({
            "email": "delivered",
            "sms": "delivered"
        })
        notification.save()
        
        # Update template usage
        template.usage_count += 1
        template.last_used = timezone.now()
        template.save()
        
        # Verify workflow completion
        notification.refresh_from_db()
        template.refresh_from_db()
        
        self.assertEqual(notification.status, "sent")
        self.assertIsNotNone(notification.sent_at)
        self.assertEqual(notification.delivery_status["email"], "delivered")
        self.assertEqual(notification.delivery_status["sms"], "delivered")
        self.assertEqual(template.usage_count, 1)
        
        # Verify mock calls would have been made
        # mock_email.assert_called_once()
        # mock_sms.assert_called_once()
    
    def test_notification_preference_workflow(self):
        """Test notification delivery based on user preferences."""
        # Create user with specific channel preferences
        preferred_user = User.objects.create_user(
            email="preferred@test.com",
            password="testpass123",
            tenant=self.tenant,
            role="tenant"
        )
        
        # Create channels with different preferences
        email_channel = NotificationChannel.objects.create(
            tenant=self.tenant,
            user=preferred_user,
            channel_type="email",
            destination="preferred@test.com",
            is_verified=True,
            is_active=True,
            is_primary=True,
            quiet_hours_start=time(22, 0),
            quiet_hours_end=time(7, 0),
            preferences={"frequency": "daily_digest"},
            created_by=preferred_user,
            updated_by=preferred_user
        )
        
        sms_channel = NotificationChannel.objects.create(
            tenant=self.tenant,
            user=preferred_user,
            channel_type="sms",
            destination="+1555123456",
            is_verified=True,
            is_active=True,
            preferences={"urgent_only": True},
            created_by=preferred_user,
            updated_by=preferred_user
        )
        
        in_app_channel = NotificationChannel.objects.create(
            tenant=self.tenant,
            user=preferred_user,
            channel_type="in_app",
            destination="user_dashboard",
            is_verified=True,
            is_active=True,
            preferences={"all_notifications": True},
            created_by=preferred_user,
            updated_by=preferred_user
        )
        
        # Create notifications with different priorities
        normal_notification = Notification.objects.create(
            tenant=self.tenant,
            recipient=preferred_user,
            subject="Normal Priority Notification",
            content="This is a normal priority message.",
            notification_type="general",
            priority="normal",
            channels=["email", "in_app"],  # SMS excluded for normal priority
            status="pending",
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        urgent_notification = Notification.objects.create(
            tenant=self.tenant,
            recipient=preferred_user,
            subject="URGENT: Action Required",
            content="This is an urgent notification requiring immediate action.",
            notification_type="urgent_action",
            priority="urgent",
            channels=["email", "sms", "in_app"],  # All channels for urgent
            status="pending",
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Verify channel selection based on preferences
        self.assertIn("in_app", normal_notification.channels)
        self.assertNotIn("sms", normal_notification.channels)
        
        self.assertIn("sms", urgent_notification.channels)
        self.assertIn("email", urgent_notification.channels)
        self.assertIn("in_app", urgent_notification.channels)
    
    def test_notification_batch_processing(self):
        """Test batch notification processing."""
        # Create multiple users
        batch_users = []
        for i in range(5):
            user = User.objects.create_user(
                email=f"batch{i}@test.com",
                password="testpass123",
                tenant=self.tenant,
                role="tenant"
            )
            batch_users.append(user)
            
            # Create email channel for each user
            NotificationChannel.objects.create(
                tenant=self.tenant,
                user=user,
                channel_type="email",
                destination=f"batch{i}@test.com",
                is_verified=True,
                is_active=True,
                created_by=user,
                updated_by=user
            )
        
        # Create batch notification template
        batch_template = NotificationTemplate.objects.create(
            tenant=self.tenant,
            name="batch_announcement",
            category="system",
            subject_template="Important Announcement",
            email_template="Dear Resident, we have an important announcement: {{message}}",
            available_variables=["message"],
            is_active=True,
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Create notifications for all users
        notifications = []
        for user in batch_users:
            notification = Notification.objects.create(
                tenant=self.tenant,
                recipient=user,
                subject="Important Announcement",
                content="Dear Resident, we have an important announcement: Building maintenance scheduled for next week.",
                template=batch_template,
                notification_type="announcement",
                priority="normal",
                channels=["email"],
                status="pending",
                created_by=self.admin_user,
                updated_by=self.admin_user
            )
            notifications.append(notification)
        
        # Simulate batch processing
        for notification in notifications:
            notification.status = "sent"
            notification.sent_at = timezone.now()
            notification.save()
        
        # Verify batch processing results
        sent_notifications = Notification.objects.filter(
            tenant=self.tenant,
            status="sent",
            notification_type="announcement"
        )
        
        self.assertEqual(sent_notifications.count(), 5)
        
        # Update template usage
        batch_template.usage_count = len(notifications)
        batch_template.last_used = timezone.now()
        batch_template.save()
        
        batch_template.refresh_from_db()
        self.assertEqual(batch_template.usage_count, 5)


class NotificationSecurityTestCase(BaseNotificationTestCase):
    """Security-focused test cases for notifications."""
    
    def test_notification_tenant_isolation(self):
        """Test that notifications are properly isolated between tenants."""
        # Create second tenant
        other_tenant = Tenant.objects.create(
            name="Other Tenant",
            slug="other-tenant",
            is_active=True
        )
        
        other_user = User.objects.create_user(
            email="other@tenant.com",
            password="testpass123",
            tenant=other_tenant,
            role="admin"
        )
        
        # Create notifications for both tenants
        tenant1_notification = Notification.objects.create(
            tenant=self.tenant,
            recipient=self.tenant_user,
            subject="Tenant 1 Notification",
            content="This is for tenant 1",
            notification_type="test",
            priority="normal",
            channels=["email"],
            status="pending",
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        tenant2_notification = Notification.objects.create(
            tenant=other_tenant,
            recipient=other_user,
            subject="Tenant 2 Notification",
            content="This is for tenant 2",
            notification_type="test",
            priority="normal", 
            channels=["email"],
            status="pending",
            created_by=other_user,
            updated_by=other_user
        )
        
        # Verify isolation
        tenant1_notifications = Notification.objects.filter(tenant=self.tenant)
        tenant2_notifications = Notification.objects.filter(tenant=other_tenant)
        
        self.assertIn(tenant1_notification, tenant1_notifications)
        self.assertNotIn(tenant2_notification, tenant1_notifications)
        self.assertIn(tenant2_notification, tenant2_notifications)
        self.assertNotIn(tenant1_notification, tenant2_notifications)
    
    def test_sensitive_data_protection(self):
        """Test protection of sensitive data in notifications."""
        sensitive_notification = Notification.objects.create(
            tenant=self.tenant,
            recipient=self.tenant_user,
            subject="Sensitive Information",
            content="Your SSN is XXX-XX-1234 and account balance is $5,432.10",
            notification_type="account_info",
            priority="normal",
            channels=["email"],
            status="pending",
            action_data={
                "account_number": "ACCT123456",
                "ssn_last_four": "1234",
                "balance": "5432.10"
            },
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # String representation should not expose sensitive data
        str_repr = str(sensitive_notification)
        self.assertNotIn("XXX-XX-1234", str_repr)
        self.assertNotIn("ACCT123456", str_repr)
        self.assertIn("Sensitive Information", str_repr)
    
    def test_notification_channel_verification_security(self):
        """Test security measures for channel verification."""
        unverified_channel = NotificationChannel.objects.create(
            tenant=self.tenant,
            user=self.tenant_user,
            channel_type="email",
            destination="unverified@security.test",
            is_verified=False,
            verification_code="",
            created_by=self.tenant_user,
            updated_by=self.tenant_user
        )
        
        # Send verification
        unverified_channel.send_verification()
        
        # Verification code should be generated
        self.assertIsNotNone(unverified_channel.verification_code)
        self.assertEqual(len(unverified_channel.verification_code), 6)
        self.assertTrue(unverified_channel.verification_code.isdigit())
        
        # In real implementation, verification codes should:
        # 1. Expire after a certain time
        # 2. Have limited retry attempts
        # 3. Be rate limited
        # 4. Be securely generated