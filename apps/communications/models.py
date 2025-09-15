"""                                                    
Phase 3 Communication System Models
Comprehensive messaging, notifications, and template management
"""

from django.db import models
from django.contrib.auth import get_user_model
from django.core.validators import RegexValidator, MinLengthValidator
from django.core.exceptions import ValidationError
from django.utils import timezone
from apps.core.models import TenantAwareModel
import uuid
import hashlib
from cryptography.fernet import Fernet
from django.conf import settings

User = get_user_model()


# =============================================================================
# MESSAGING SYSTEM
# =============================================================================

class Conversation(TenantAwareModel):
    """
    Conversation container for messages between users.
    """
    CONVERSATION_TYPES = [
        ('direct', 'Direct Message'),
        ('group', 'Group Chat'),
        ('broadcast', 'Broadcast'),
        ('support', 'Support Ticket'),
    ]
    
    # Basic Information
    title = models.CharField(max_length=255, blank=True)
    conversation_type = models.CharField(max_length=20, choices=CONVERSATION_TYPES, default='direct')
    
    # Participants
    participants = models.ManyToManyField(User, through='ConversationParticipant')
    
    # Settings
    is_encrypted = models.BooleanField(default=False)
    allow_attachments = models.BooleanField(default=True)
    max_participants = models.IntegerField(null=True, blank=True)
    
    # Status
    is_active = models.BooleanField(default=True)
    is_archived = models.BooleanField(default=False)
    archived_at = models.DateTimeField(null=True, blank=True)
    
    # Metadata
    metadata = models.JSONField(default=dict, blank=True)
    last_message_at = models.DateTimeField(null=True, blank=True)
    message_count = models.IntegerField(default=0)
    
    class Meta:
        db_table = 'communication_conversations'
        indexes = [
            models.Index(fields=['tenant', 'is_active']),
            models.Index(fields=['last_message_at']),
        ]
    
    def __str__(self):
        return self.title or f"{self.get_conversation_type_display()} - {self.id}"
    
    def add_participant(self, user: User, role: str = 'member'):
        """Add a participant to the conversation."""
        if self.max_participants and self.participants.count() >= self.max_participants:
            raise ValidationError(f"Maximum participants ({self.max_participants}) reached")
        
        ConversationParticipant.objects.create(
            conversation=self,
            user=user,
            role=role
        )
    
    def get_unread_count(self, user: User) -> int:
        """Get unread message count for a user."""
        participant = self.conversationparticipant_set.filter(user=user).first()
        if not participant:
            return 0
        return self.messages.filter(created_at__gt=participant.last_read_at).count()


class ConversationParticipant(models.Model):
    """
    Participant in a conversation with role and permissions.
    """
    PARTICIPANT_ROLES = [
        ('owner', 'Owner'),
        ('admin', 'Admin'),
        ('member', 'Member'),
        ('viewer', 'Viewer'),
    ]
    
    conversation = models.ForeignKey(Conversation, on_delete=models.CASCADE)
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    role = models.CharField(max_length=20, choices=PARTICIPANT_ROLES, default='member')
    
    # Participation
    joined_at = models.DateTimeField(auto_now_add=True)
    left_at = models.DateTimeField(null=True, blank=True)
    is_active = models.BooleanField(default=True)
    
    # Read tracking
    last_read_at = models.DateTimeField(default=timezone.now)
    
    # Permissions
    can_send = models.BooleanField(default=True)
    can_delete = models.BooleanField(default=False)
    can_invite = models.BooleanField(default=False)
    
    # Notifications
    muted = models.BooleanField(default=False)
    muted_until = models.DateTimeField(null=True, blank=True)
    
    class Meta:
        db_table = 'communication_participants'
        unique_together = [['conversation', 'user']]
        indexes = [
            models.Index(fields=['user', 'is_active']),
        ]


class Message(TenantAwareModel):
    """
    Individual message within a conversation.
    """
    MESSAGE_TYPES = [
        ('text', 'Text'),
        ('system', 'System'),
        ('notification', 'Notification'),
        ('attachment', 'Attachment'),
    ]
    
    # Identity
    message_id = models.UUIDField(default=uuid.uuid4, unique=True)
    conversation = models.ForeignKey(Conversation, on_delete=models.CASCADE, related_name='messages')
    
    # Sender
    sender = models.ForeignKey(User, on_delete=models.SET_NULL, null=True)
    message_type = models.CharField(max_length=20, choices=MESSAGE_TYPES, default='text')
    
    # Content
    content = models.TextField()
    content_encrypted = models.BooleanField(default=False)
    
    # Attachments
    attachments = models.JSONField(default=list, blank=True)
    
    # Status
    is_edited = models.BooleanField(default=False)
    edited_at = models.DateTimeField(null=True, blank=True)
    is_deleted = models.BooleanField(default=False)
    deleted_at = models.DateTimeField(null=True, blank=True)
    
    # Reply
    reply_to = models.ForeignKey('self', on_delete=models.SET_NULL, null=True, blank=True)
    
    # Delivery
    delivered_at = models.DateTimeField(null=True, blank=True)
    read_by = models.ManyToManyField(User, through='MessageRead', related_name='read_messages')
    
    class Meta:
        db_table = 'communication_messages'
        indexes = [
            models.Index(fields=['conversation', 'created_at']),
            models.Index(fields=['sender', 'created_at']),
        ]
        ordering = ['created_at']
    
    def encrypt_content(self):
        """Encrypt message content."""
        if not self.content_encrypted:
            encryption_key = getattr(settings, 'ENCRYPTION_KEY', None)
            if not encryption_key:
                # Skip encryption if no key is configured
                return
            try:
                key = encryption_key.encode()
                f = Fernet(key)
                self.content = f.encrypt(self.content.encode()).decode()
                self.content_encrypted = True
            except Exception:
                # If encryption fails, leave content as-is
                pass
    
    def decrypt_content(self) -> str:
        """Decrypt message content."""
        if self.content_encrypted:
            encryption_key = getattr(settings, 'ENCRYPTION_KEY', None)
            if not encryption_key:
                return "[Encrypted content - key not available]"
            try:
                key = encryption_key.encode()
                f = Fernet(key)
                return f.decrypt(self.content.encode()).decode()
            except Exception:
                return "[Encrypted content - decryption failed]"
        return self.content


class MessageRead(models.Model):
    """
    Track message read receipts.
    """
    message = models.ForeignKey(Message, on_delete=models.CASCADE)
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    read_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        db_table = 'communication_message_reads'
        unique_together = [['message', 'user']]


# =============================================================================
# NOTIFICATION SYSTEM
# =============================================================================

class NotificationChannel(TenantAwareModel):
    """
    User notification channel preferences.
    """
    CHANNEL_TYPES = [
        ('email', 'Email'),
        ('sms', 'SMS'),
        ('push', 'Push Notification'),
        ('in_app', 'In-App'),
        ('webhook', 'Webhook'),
    ]
    
    # Channel Information
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='notification_channels')
    channel_type = models.CharField(max_length=20, choices=CHANNEL_TYPES)
    
    # Destination
    destination = models.CharField(
        max_length=255,
        help_text="Email address, phone number, device token, or webhook URL"
    )
    
    # Verification
    is_verified = models.BooleanField(default=False)
    verification_code = models.CharField(max_length=10, blank=True)
    verified_at = models.DateTimeField(null=True, blank=True)
    
    # Status
    is_active = models.BooleanField(default=True)
    is_primary = models.BooleanField(default=False)
    
    # Preferences
    preferences = models.JSONField(
        default=dict,
        help_text="Channel-specific preferences"
    )
    
    # Delivery Settings
    quiet_hours_start = models.TimeField(null=True, blank=True)
    quiet_hours_end = models.TimeField(null=True, blank=True)
    timezone = models.CharField(max_length=50, default='UTC')
    
    class Meta:
        db_table = 'communication_notification_channels'
        unique_together = [['user', 'channel_type', 'destination']]
        indexes = [
            models.Index(fields=['user', 'channel_type', 'is_active']),
        ]
    
    def __str__(self):
        return f"{self.user} - {self.get_channel_type_display()} - {self.destination}"
    
    def send_verification(self):
        """Send verification code to channel."""
        import random
        self.verification_code = str(random.randint(100000, 999999))
        self.save()
        # Trigger verification sending task


class NotificationTemplate(TenantAwareModel):
    """
    Reusable notification templates.
    """
    TEMPLATE_CATEGORIES = [
        ('system', 'System'),
        ('payment', 'Payment'),
        ('lease', 'Lease'),
        ('maintenance', 'Maintenance'),
        ('reminder', 'Reminder'),
        ('marketing', 'Marketing'),
    ]
    
    # Template Information
    name = models.CharField(max_length=100, unique=True)
    category = models.CharField(max_length=20, choices=TEMPLATE_CATEGORIES)
    description = models.TextField(blank=True)
    
    # Content Templates
    subject_template = models.CharField(max_length=255)
    email_template = models.TextField()
    sms_template = models.TextField(max_length=160)
    push_template = models.CharField(max_length=255)
    in_app_template = models.TextField()
    
    # Variables
    available_variables = models.JSONField(
        default=list,
        help_text="List of available template variables"
    )
    
    # Settings
    is_active = models.BooleanField(default=True)
    requires_approval = models.BooleanField(default=False)
    
    # Usage Tracking
    usage_count = models.IntegerField(default=0)
    last_used = models.DateTimeField(null=True, blank=True)
    
    class Meta:
        db_table = 'communication_notification_templates'
        indexes = [
            models.Index(fields=['tenant', 'category', 'is_active']),
        ]
    
    def render(self, channel: str, context: dict) -> str:
        """Render template for specific channel with context."""
        from django.template import Template, Context
        
        template_map = {
            'email': self.email_template,
            'sms': self.sms_template,
            'push': self.push_template,
            'in_app': self.in_app_template,
        }
        
        template_str = template_map.get(channel, '')
        template = Template(template_str)
        return template.render(Context(context))


class Notification(TenantAwareModel):
    """
    Individual notification instance.
    """
    NOTIFICATION_PRIORITY = [
        ('low', 'Low'),
        ('normal', 'Normal'),
        ('high', 'High'),
        ('urgent', 'Urgent'),
    ]
    
    NOTIFICATION_STATUS = [
        ('pending', 'Pending'),
        ('sent', 'Sent'),
        ('delivered', 'Delivered'),
        ('read', 'Read'),
        ('failed', 'Failed'),
    ]
    
    # Identity
    notification_id = models.UUIDField(default=uuid.uuid4, unique=True)
    
    # Recipient
    recipient = models.ForeignKey(User, on_delete=models.CASCADE, related_name='notifications')
    
    # Content
    subject = models.CharField(max_length=255)
    content = models.TextField()
    template = models.ForeignKey(
        NotificationTemplate,
        on_delete=models.SET_NULL,
        null=True,
        blank=True
    )
    
    # Metadata
    notification_type = models.CharField(max_length=50)
    priority = models.CharField(max_length=20, choices=NOTIFICATION_PRIORITY, default='normal')
    
    # Delivery
    channels = models.JSONField(
        default=list,
        help_text="List of channels to deliver through"
    )
    delivery_status = models.JSONField(
        default=dict,
        help_text="Status per channel"
    )
    
    # Status
    status = models.CharField(max_length=20, choices=NOTIFICATION_STATUS, default='pending')
    sent_at = models.DateTimeField(null=True, blank=True)
    delivered_at = models.DateTimeField(null=True, blank=True)
    read_at = models.DateTimeField(null=True, blank=True)
    
    # Scheduling
    scheduled_for = models.DateTimeField(null=True, blank=True)
    expires_at = models.DateTimeField(null=True, blank=True)
    
    # Actions
    action_url = models.URLField(blank=True)
    action_data = models.JSONField(default=dict, blank=True)
    
    # Tracking
    retry_count = models.IntegerField(default=0)
    max_retries = models.IntegerField(default=3)
    
    class Meta:
        db_table = 'communication_notifications'
        indexes = [
            models.Index(fields=['recipient', 'status', 'created_at']),
            models.Index(fields=['scheduled_for', 'status']),
            models.Index(fields=['priority', 'status']),
        ]
        ordering = ['-created_at']
    
    def __str__(self):
        return f"{self.subject} to {self.recipient}"
    
    def mark_as_read(self):
        """Mark notification as read."""
        self.status = 'read'
        self.read_at = timezone.now()
        self.save()
    
    def can_retry(self) -> bool:
        """Check if notification can be retried."""
        return self.retry_count < self.max_retries and self.status == 'failed'
