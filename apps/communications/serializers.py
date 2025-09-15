"""
Phase 3 Communication System Serializers
Comprehensive serializers for messaging, notifications, and template management
"""

from rest_framework import serializers
from django.contrib.auth import get_user_model
from django.utils import timezone
from django.db import transaction
from typing import Dict, Any, List
from .models import (
    Conversation, ConversationParticipant, Message, MessageRead,
    NotificationChannel, NotificationTemplate, Notification
)

User = get_user_model()


# =============================================================================
# CONVERSATION SERIALIZERS
# =============================================================================

class ConversationParticipantSerializer(serializers.ModelSerializer):
    """Serializer for conversation participants."""
    
    user_email = serializers.CharField(source='user.email', read_only=True)
    user_name = serializers.CharField(source='user.get_full_name', read_only=True)
    unread_count = serializers.SerializerMethodField()
    
    class Meta:
        model = ConversationParticipant
        fields = [
            'id', 'user', 'user_email', 'user_name', 'role',
            'joined_at', 'left_at', 'is_active', 'last_read_at',
            'can_send', 'can_delete', 'can_invite',
            'muted', 'muted_until', 'unread_count'
        ]
        read_only_fields = ['id', 'joined_at']
    
    def get_unread_count(self, obj: ConversationParticipant) -> int:
        """Get unread message count for participant."""
        return obj.conversation.get_unread_count(obj.user)


class MessageReadSerializer(serializers.ModelSerializer):
    """Serializer for message read receipts."""
    
    user_name = serializers.CharField(source='user.get_full_name', read_only=True)
    
    class Meta:
        model = MessageRead
        fields = ['user', 'user_name', 'read_at']
        read_only_fields = ['read_at']


class MessageSerializer(serializers.ModelSerializer):
    """Serializer for messages with read receipts."""
    
    sender_name = serializers.CharField(source='sender.get_full_name', read_only=True)
    content_decrypted = serializers.SerializerMethodField()
    read_receipts = MessageReadSerializer(source='messageread_set', many=True, read_only=True)
    reply_to_content = serializers.SerializerMethodField()
    
    class Meta:
        model = Message
        fields = [
            'id', 'message_id', 'conversation', 'sender', 'sender_name',
            'message_type', 'content', 'content_decrypted', 'content_encrypted',
            'attachments', 'is_edited', 'edited_at', 'is_deleted', 'deleted_at',
            'reply_to', 'reply_to_content', 'delivered_at', 'read_receipts',
            'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'message_id', 'sender', 'is_edited', 'edited_at',
            'is_deleted', 'deleted_at', 'delivered_at', 'created_at', 'updated_at'
        ]
    
    def get_content_decrypted(self, obj: Message) -> str:
        """Get decrypted content if encrypted."""
        if obj.content_encrypted:
            try:
                return obj.decrypt_content()
            except Exception:
                return "[Content unavailable]"
        return obj.content
    
    def get_reply_to_content(self, obj: Message) -> Dict[str, Any] | None:
        """Get reply-to message content."""
        if obj.reply_to:
            return {
                'message_id': str(obj.reply_to.message_id),
                'sender_name': obj.reply_to.sender.get_full_name() if obj.reply_to.sender else 'System',
                'content': obj.reply_to.decrypt_content() if obj.reply_to.content_encrypted else obj.reply_to.content,
                'created_at': obj.reply_to.created_at
            }
        return None


class ConversationSerializer(serializers.ModelSerializer):
    """Serializer for conversations with participants and last message."""
    
    participants = ConversationParticipantSerializer(
        source='conversationparticipant_set',
        many=True,
        read_only=True
    )
    last_message = serializers.SerializerMethodField()
    participant_count = serializers.SerializerMethodField()
    my_unread_count = serializers.SerializerMethodField()
    
    class Meta:
        model = Conversation
        fields = [
            'id', 'title', 'conversation_type', 'participants',
            'is_encrypted', 'allow_attachments', 'max_participants',
            'is_active', 'is_archived', 'archived_at',
            'metadata', 'last_message_at', 'message_count',
            'last_message', 'participant_count', 'my_unread_count',
            'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'last_message_at', 'message_count', 'created_at', 'updated_at'
        ]
    
    def get_last_message(self, obj: Conversation) -> Dict[str, Any] | None:
        """Get the last message in conversation."""
        last_message = obj.messages.filter(is_deleted=False).last()
        if last_message:
            return {
                'message_id': str(last_message.message_id),
                'sender_name': last_message.sender.get_full_name() if last_message.sender else 'System',
                'content': last_message.decrypt_content() if last_message.content_encrypted else last_message.content,
                'message_type': last_message.message_type,
                'created_at': last_message.created_at
            }
        return None
    
    def get_participant_count(self, obj: Conversation) -> int:
        """Get active participant count."""
        return obj.participants.filter(conversationparticipant__is_active=True).count()
    
    def get_my_unread_count(self, obj: Conversation) -> int:
        """Get unread count for current user."""
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return obj.get_unread_count(request.user)
        return 0


class SendMessageSerializer(serializers.Serializer):
    """Serializer for sending messages."""
    
    conversation_id = serializers.UUIDField()
    content = serializers.CharField(max_length=10000)
    message_type = serializers.ChoiceField(
        choices=Message.MESSAGE_TYPES,
        default='text'
    )
    attachments = serializers.JSONField(required=False, default=list)
    reply_to_id = serializers.UUIDField(required=False)
    encrypt_content = serializers.BooleanField(default=False)
    
    def validate_conversation_id(self, value):
        """Validate conversation exists and user can send."""
        try:
            conversation = Conversation.objects.get(id=value)
            request = self.context.get('request')
            if request and request.user.is_authenticated:
                participant = conversation.conversationparticipant_set.filter(
                    user=request.user,
                    is_active=True
                ).first()
                if not participant or not participant.can_send:
                    raise serializers.ValidationError("Cannot send messages to this conversation")
        except Conversation.DoesNotExist:
            raise serializers.ValidationError("Conversation not found")
        return value
    
    def validate_reply_to_id(self, value):
        """Validate reply-to message exists."""
        if value:
            try:
                Message.objects.get(message_id=value)
            except Message.DoesNotExist:
                raise serializers.ValidationError("Reply-to message not found")
        return value
    
    def validate_attachments(self, value):
        """Validate attachments format."""
        if not isinstance(value, list):
            raise serializers.ValidationError("Attachments must be a list")
        for attachment in value:
            if not isinstance(attachment, dict):
                raise serializers.ValidationError("Each attachment must be an object")
            required_fields = ['name', 'url', 'type']
            if not all(field in attachment for field in required_fields):
                raise serializers.ValidationError(f"Attachments must have fields: {required_fields}")
        return value


# =============================================================================
# NOTIFICATION SERIALIZERS
# =============================================================================

class NotificationChannelSerializer(serializers.ModelSerializer):
    """Serializer for notification channels with preferences."""
    
    class Meta:
        model = NotificationChannel
        fields = [
            'id', 'user', 'channel_type', 'destination',
            'is_verified', 'verified_at', 'is_active', 'is_primary',
            'preferences', 'quiet_hours_start', 'quiet_hours_end',
            'timezone', 'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'is_verified', 'verified_at', 'created_at', 'updated_at'
        ]
    
    def validate_destination(self, value):
        """Validate destination format based on channel type."""
        channel_type = self.initial_data.get('channel_type')
        
        if channel_type == 'email':
            from django.core.validators import validate_email
            from django.core.exceptions import ValidationError as DjangoValidationError
            try:
                validate_email(value)
            except DjangoValidationError:
                raise serializers.ValidationError("Invalid email address")
        
        elif channel_type == 'sms':
            import re
            if not re.match(r'^\+?1?\d{9,15}$', value):
                raise serializers.ValidationError("Invalid phone number format")
        
        elif channel_type == 'webhook':
            from django.core.validators import URLValidator
            from django.core.exceptions import ValidationError as DjangoValidationError
            try:
                URLValidator()(value)
            except DjangoValidationError:
                raise serializers.ValidationError("Invalid webhook URL")
        
        return value
    
    def create(self, validated_data):
        """Create notification channel with verification."""
        channel = super().create(validated_data)
        # Send verification for email/sms channels
        if channel.channel_type in ['email', 'sms']:
            channel.send_verification()
        else:
            channel.is_verified = True
            channel.verified_at = timezone.now()
            channel.save()
        return channel


class NotificationTemplateSerializer(serializers.ModelSerializer):
    """Serializer for notification templates."""
    
    rendered_preview = serializers.SerializerMethodField()
    
    class Meta:
        model = NotificationTemplate
        fields = [
            'id', 'name', 'category', 'description',
            'subject_template', 'email_template', 'sms_template',
            'push_template', 'in_app_template', 'available_variables',
            'is_active', 'requires_approval', 'usage_count', 'last_used',
            'rendered_preview', 'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'usage_count', 'last_used', 'created_at', 'updated_at'
        ]
    
    def get_rendered_preview(self, obj: NotificationTemplate) -> Dict[str, str]:
        """Get rendered template previews with sample data."""
        sample_context = {
            'user_name': 'John Doe',
            'property_name': 'Sample Property',
            'amount': '$1,200.00',
            'date': timezone.now().strftime('%B %d, %Y')
        }
        
        previews = {}
        for channel in ['email', 'sms', 'push', 'in_app']:
            try:
                previews[channel] = obj.render(channel, sample_context)
            except Exception as e:
                previews[channel] = f"Preview error: {str(e)}"
        
        return previews


class NotificationSerializer(serializers.ModelSerializer):
    """Serializer for notifications with tracking."""
    
    recipient_name = serializers.CharField(source='recipient.get_full_name', read_only=True)
    template_name = serializers.CharField(source='template.name', read_only=True)
    can_retry = serializers.SerializerMethodField()
    
    class Meta:
        model = Notification
        fields = [
            'id', 'notification_id', 'recipient', 'recipient_name',
            'subject', 'content', 'template', 'template_name',
            'notification_type', 'priority', 'channels', 'delivery_status',
            'status', 'sent_at', 'delivered_at', 'read_at',
            'scheduled_for', 'expires_at', 'action_url', 'action_data',
            'retry_count', 'max_retries', 'can_retry',
            'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'notification_id', 'delivery_status', 'status',
            'sent_at', 'delivered_at', 'read_at', 'retry_count',
            'created_at', 'updated_at'
        ]
    
    def get_can_retry(self, obj: Notification) -> bool:
        """Check if notification can be retried."""
        return obj.can_retry()


class BulkNotificationSerializer(serializers.Serializer):
    """Serializer for sending bulk notifications."""
    
    template_id = serializers.UUIDField()
    recipient_ids = serializers.ListField(
        child=serializers.UUIDField(),
        min_length=1,
        max_length=1000
    )
    context_data = serializers.JSONField(default=dict)
    channels = serializers.ListField(
        child=serializers.ChoiceField(choices=[
            ('email', 'Email'),
            ('sms', 'SMS'),
            ('push', 'Push'),
            ('in_app', 'In-App')
        ]),
        default=['in_app']
    )
    priority = serializers.ChoiceField(
        choices=Notification.NOTIFICATION_PRIORITY,
        default='normal'
    )
    scheduled_for = serializers.DateTimeField(required=False)
    
    def validate_template_id(self, value):
        """Validate template exists and is active."""
        try:
            template = NotificationTemplate.objects.get(id=value, is_active=True)
            self.context['template'] = template
        except NotificationTemplate.DoesNotExist:
            raise serializers.ValidationError("Template not found or inactive")
        return value
    
    def validate_recipient_ids(self, value):
        """Validate all recipients exist."""
        existing_users = User.objects.filter(id__in=value).values_list('id', flat=True)
        missing_users = set(value) - set(existing_users)
        if missing_users:
            raise serializers.ValidationError(f"Users not found: {list(missing_users)}")
        return value
    
    def validate_scheduled_for(self, value):
        """Validate scheduled time is in future."""
        if value and value <= timezone.now():
            raise serializers.ValidationError("Scheduled time must be in the future")
        return value