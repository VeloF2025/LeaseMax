"""
Phase 3 Communication System Views
Comprehensive viewsets for messaging, notifications, and template management
"""

from rest_framework import viewsets, status, filters
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django_filters.rest_framework import DjangoFilterBackend
from django.db import transaction
from django.utils import timezone
from django.db.models import Q, Count, Prefetch
from django.shortcuts import get_object_or_404
from typing import Dict, Any, List

from apps.core.permissions import IsTenantUser
from apps.core.pagination import StandardResultsSetPagination
from .models import (
    Conversation, ConversationParticipant, Message, MessageRead,
    NotificationChannel, NotificationTemplate, Notification
)
from .serializers import (
    ConversationSerializer, MessageSerializer, SendMessageSerializer,
    NotificationChannelSerializer, NotificationTemplateSerializer,
    NotificationSerializer, BulkNotificationSerializer
)


# =============================================================================
# CONVERSATION VIEWSETS
# =============================================================================

class ConversationViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing conversations with messaging capabilities.
    """
    serializer_class = ConversationSerializer
    permission_classes = [IsAuthenticated, IsTenantUser]
    pagination_class = StandardResultsSetPagination
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['title']
    filterset_fields = ['conversation_type', 'is_active', 'is_archived']
    ordering_fields = ['created_at', 'last_message_at']
    ordering = ['-last_message_at']
    
    def get_queryset(self):
        """Get conversations for current user."""
        return Conversation.objects.filter(
            participants=self.request.user
        ).select_related('tenant').prefetch_related(
            Prefetch(
                'conversationparticipant_set',
                queryset=ConversationParticipant.objects.select_related('user')
            )
        ).distinct()
    
    def perform_create(self, serializer):
        """Create conversation with current user as owner."""
        conversation = serializer.save()
        # Add creator as owner
        conversation.add_participant(self.request.user, role='owner')
    
    @action(detail=True, methods=['post'])
    def add_participants(self, request, pk=None):
        """Add participants to conversation."""
        conversation = self.get_object()
        participant = conversation.conversationparticipant_set.filter(
            user=request.user, is_active=True
        ).first()
        
        if not participant or not participant.can_invite:
            return Response(
                {'error': 'Permission denied to add participants'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        user_ids = request.data.get('user_ids', [])
        role = request.data.get('role', 'member')
        
        if not user_ids:
            return Response(
                {'error': 'user_ids are required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        with transaction.atomic():
            added_users = []
            for user_id in user_ids:
                try:
                    from apps.users.models import User
                    user = User.objects.get(id=user_id, tenant=request.user.tenant)
                    conversation.add_participant(user, role=role)
                    added_users.append({
                        'id': str(user.id),
                        'email': user.email,
                        'name': user.get_full_name()
                    })
                except User.DoesNotExist:
                    continue
                except Exception as e:
                    return Response(
                        {'error': f'Error adding user {user_id}: {str(e)}'},
                        status=status.HTTP_400_BAD_REQUEST
                    )
        
        return Response({
            'message': f'Added {len(added_users)} participants',
            'added_users': added_users
        })
    
    @action(detail=True, methods=['post'])
    def mark_read(self, request, pk=None):
        """Mark conversation as read for current user."""
        conversation = self.get_object()
        participant = conversation.conversationparticipant_set.filter(
            user=request.user, is_active=True
        ).first()
        
        if not participant:
            return Response(
                {'error': 'Not a participant in this conversation'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        participant.last_read_at = timezone.now()
        participant.save()
        
        return Response({
            'message': 'Conversation marked as read',
            'last_read_at': participant.last_read_at
        })
    
    @action(detail=True, methods=['post'])
    def archive(self, request, pk=None):
        """Archive/unarchive conversation."""
        conversation = self.get_object()
        participant = conversation.conversationparticipant_set.filter(
            user=request.user, is_active=True
        ).first()
        
        if not participant or participant.role not in ['owner', 'admin']:
            return Response(
                {'error': 'Permission denied to archive conversation'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        archive = request.data.get('archive', True)
        conversation.is_archived = archive
        if archive:
            conversation.archived_at = timezone.now()
        else:
            conversation.archived_at = None
        conversation.save()
        
        action_text = 'archived' if archive else 'unarchived'
        return Response({
            'message': f'Conversation {action_text}',
            'is_archived': conversation.is_archived,
            'archived_at': conversation.archived_at
        })


class MessageViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing messages within conversations.
    """
    serializer_class = MessageSerializer
    permission_classes = [IsAuthenticated, IsTenantUser]
    pagination_class = StandardResultsSetPagination
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_fields = ['conversation', 'message_type', 'sender']
    ordering_fields = ['created_at']
    ordering = ['created_at']
    
    def get_queryset(self):
        """Get messages from conversations user participates in."""
        return Message.objects.filter(
            conversation__participants=self.request.user,
            is_deleted=False
        ).select_related(
            'conversation', 'sender', 'reply_to__sender'
        ).prefetch_related(
            'messageread_set__user'
        )
    
    @action(detail=False, methods=['post'])
    def send_message(self, request):
        """Send a new message to a conversation."""
        serializer = SendMessageSerializer(
            data=request.data,
            context={'request': request}
        )
        serializer.is_valid(raise_exception=True)
        
        data = serializer.validated_data
        conversation = get_object_or_404(
            Conversation,
            id=data['conversation_id'],
            participants=request.user
        )
        
        with transaction.atomic():
            message = Message.objects.create(
                conversation=conversation,
                sender=request.user,
                content=data['content'],
                message_type=data['message_type'],
                attachments=data.get('attachments', []),
                reply_to_id=data.get('reply_to_id')
            )
            
            # Encrypt if requested
            if data.get('encrypt_content') or conversation.is_encrypted:
                message.encrypt_content()
                message.save()
            
            # Update conversation stats
            conversation.last_message_at = timezone.now()
            conversation.message_count += 1
            conversation.save()
            
            # Mark as delivered
            message.delivered_at = timezone.now()
            message.save()
            
            # Auto-read for sender
            MessageRead.objects.get_or_create(
                message=message,
                user=request.user
            )
        
        # TODO: Trigger real-time notification via WebSocket
        # TODO: Send push notifications to participants
        
        return Response(
            MessageSerializer(message, context={'request': request}).data,
            status=status.HTTP_201_CREATED
        )
    
    @action(detail=True, methods=['patch'])
    def edit_message(self, request, pk=None):
        """Edit an existing message."""
        message = self.get_object()
        
        if message.sender != request.user:
            return Response(
                {'error': 'Can only edit your own messages'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        if message.is_deleted:
            return Response(
                {'error': 'Cannot edit deleted message'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        new_content = request.data.get('content')
        if not new_content:
            return Response(
                {'error': 'Content is required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        with transaction.atomic():
            message.content = new_content
            message.is_edited = True
            message.edited_at = timezone.now()
            
            # Re-encrypt if needed
            if message.content_encrypted:
                message.encrypt_content()
            
            message.save()
        
        return Response(
            MessageSerializer(message, context={'request': request}).data
        )
    
    @action(detail=True, methods=['delete'])
    def delete_message(self, request, pk=None):
        """Soft delete a message."""
        message = self.get_object()
        
        # Check permissions
        participant = message.conversation.conversationparticipant_set.filter(
            user=request.user, is_active=True
        ).first()
        
        can_delete = (
            message.sender == request.user or
            (participant and participant.can_delete)
        )
        
        if not can_delete:
            return Response(
                {'error': 'Permission denied to delete message'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        with transaction.atomic():
            message.is_deleted = True
            message.deleted_at = timezone.now()
            message.save()
            
            # Update conversation message count
            message.conversation.message_count = max(0, message.conversation.message_count - 1)
            message.conversation.save()
        
        return Response({'message': 'Message deleted'})
    
    @action(detail=True, methods=['post'])
    def read_receipts(self, request, pk=None):
        """Mark message as read and get read receipts."""
        message = self.get_object()
        
        # Mark as read for current user
        MessageRead.objects.get_or_create(
            message=message,
            user=request.user
        )
        
        # Return read receipts
        read_receipts = message.messageread_set.select_related('user').all()
        from .serializers import MessageReadSerializer
        serializer = MessageReadSerializer(read_receipts, many=True)
        
        return Response({
            'message': 'Message marked as read',
            'read_receipts': serializer.data
        })


# =============================================================================
# NOTIFICATION VIEWSETS
# =============================================================================

class NotificationViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing user notifications.
    """
    serializer_class = NotificationSerializer
    permission_classes = [IsAuthenticated, IsTenantUser]
    pagination_class = StandardResultsSetPagination
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_fields = ['status', 'priority', 'notification_type']
    ordering_fields = ['created_at', 'priority']
    ordering = ['-created_at']
    
    def get_queryset(self):
        """Get notifications for current user."""
        return Notification.objects.filter(
            recipient=self.request.user
        ).select_related('template')
    
    @action(detail=False, methods=['post'])
    def send_notification(self, request):
        """Send a notification to specific users."""
        data = request.data
        
        # Validate required fields
        required_fields = ['recipient_ids', 'subject', 'content', 'notification_type']
        for field in required_fields:
            if field not in data:
                return Response(
                    {'error': f'{field} is required'},
                    status=status.HTTP_400_BAD_REQUEST
                )
        
        from apps.users.models import User
        recipients = User.objects.filter(
            id__in=data['recipient_ids'],
            tenant=request.user.tenant
        )
        
        if not recipients.exists():
            return Response(
                {'error': 'No valid recipients found'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        notifications = []
        with transaction.atomic():
            for recipient in recipients:
                notification = Notification.objects.create(
                    recipient=recipient,
                    subject=data['subject'],
                    content=data['content'],
                    notification_type=data['notification_type'],
                    priority=data.get('priority', 'normal'),
                    channels=data.get('channels', ['in_app']),
                    action_url=data.get('action_url', ''),
                    action_data=data.get('action_data', {}),
                    scheduled_for=data.get('scheduled_for')
                )
                notifications.append(notification)
        
        # TODO: Trigger delivery via background task
        
        return Response({
            'message': f'Sent notification to {len(notifications)} recipients',
            'notification_ids': [str(n.notification_id) for n in notifications]
        }, status=status.HTTP_201_CREATED)
    
    @action(detail=False, methods=['post'])
    def bulk_send(self, request):
        """Send bulk notifications using templates."""
        serializer = BulkNotificationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        data = serializer.validated_data
        template = serializer.context['template']
        
        from apps.users.models import User
        recipients = User.objects.filter(
            id__in=data['recipient_ids'],
            tenant=request.user.tenant
        )
        
        notifications = []
        with transaction.atomic():
            for recipient in recipients:
                # Prepare context with recipient-specific data
                context = {
                    'user_name': recipient.get_full_name(),
                    'user_email': recipient.email,
                    **data['context_data']
                }
                
                # Render content for primary channel
                primary_channel = data['channels'][0]
                rendered_content = template.render(primary_channel, context)
                
                notification = Notification.objects.create(
                    recipient=recipient,
                    template=template,
                    subject=template.subject_template,
                    content=rendered_content,
                    notification_type=template.category,
                    priority=data['priority'],
                    channels=data['channels'],
                    scheduled_for=data.get('scheduled_for')
                )
                notifications.append(notification)
            
            # Update template usage
            template.usage_count += len(notifications)
            template.last_used = timezone.now()
            template.save()
        
        # TODO: Trigger delivery via background task
        
        return Response({
            'message': f'Scheduled {len(notifications)} notifications for delivery',
            'notification_ids': [str(n.notification_id) for n in notifications]
        }, status=status.HTTP_201_CREATED)
    
    @action(detail=True, methods=['post'])
    def mark_delivered(self, request, pk=None):
        """Mark notification as delivered."""
        notification = self.get_object()
        
        channel = request.data.get('channel')
        delivery_time = timezone.now()
        
        if channel:
            if not notification.delivery_status:
                notification.delivery_status = {}
            notification.delivery_status[channel] = {
                'status': 'delivered',
                'delivered_at': delivery_time.isoformat()
            }
        
        if notification.status == 'sent':
            notification.status = 'delivered'
            notification.delivered_at = delivery_time
        
        notification.save()
        
        return Response({
            'message': 'Notification marked as delivered',
            'delivered_at': notification.delivered_at
        })
    
    @action(detail=False, methods=['get'])
    def get_unread(self, request):
        """Get unread notifications count and list."""
        unread_notifications = self.get_queryset().filter(
            status__in=['pending', 'sent', 'delivered']
        )
        
        count = unread_notifications.count()
        recent_unread = unread_notifications[:10]
        
        serializer = self.get_serializer(recent_unread, many=True)
        
        return Response({
            'unread_count': count,
            'recent_notifications': serializer.data
        })
    
    @action(detail=True, methods=['post'])
    def mark_read(self, request, pk=None):
        """Mark notification as read."""
        notification = self.get_object()
        notification.mark_as_read()
        
        return Response({
            'message': 'Notification marked as read',
            'read_at': notification.read_at
        })


class NotificationChannelViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing user notification channels.
    """
    serializer_class = NotificationChannelSerializer
    permission_classes = [IsAuthenticated, IsTenantUser]
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['channel_type', 'is_verified', 'is_active']
    
    def get_queryset(self):
        """Get notification channels for current user."""
        return NotificationChannel.objects.filter(
            user=self.request.user
        )
    
    def perform_create(self, serializer):
        """Create notification channel for current user."""
        serializer.save(user=self.request.user)
    
    @action(detail=True, methods=['post'])
    def verify(self, request, pk=None):
        """Verify notification channel with code."""
        channel = self.get_object()
        verification_code = request.data.get('verification_code')
        
        if not verification_code:
            return Response(
                {'error': 'verification_code is required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        if channel.verification_code != verification_code:
            return Response(
                {'error': 'Invalid verification code'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        channel.is_verified = True
        channel.verified_at = timezone.now()
        channel.verification_code = ''
        channel.save()
        
        return Response({
            'message': 'Channel verified successfully',
            'verified_at': channel.verified_at
        })
    
    @action(detail=True, methods=['post'])
    def resend_verification(self, request, pk=None):
        """Resend verification code."""
        channel = self.get_object()
        
        if channel.is_verified:
            return Response(
                {'error': 'Channel is already verified'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        channel.send_verification()
        
        return Response({
            'message': 'Verification code sent'
        })


class NotificationTemplateViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing notification templates.
    """
    serializer_class = NotificationTemplateSerializer
    permission_classes = [IsAuthenticated, IsTenantUser]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    search_fields = ['name', 'description']
    filterset_fields = ['category', 'is_active']
    
    def get_queryset(self):
        """Get templates for current tenant."""
        return NotificationTemplate.objects.filter(
            tenant=self.request.user.tenant
        )
    
    @action(detail=True, methods=['post'])
    def test_render(self, request, pk=None):
        """Test template rendering with provided context."""
        template = self.get_object()
        context = request.data.get('context', {})
        channel = request.data.get('channel', 'email')
        
        try:
            rendered_content = template.render(channel, context)
            return Response({
                'rendered_content': rendered_content,
                'channel': channel
            })
        except Exception as e:
            return Response(
                {'error': f'Template rendering failed: {str(e)}'},
                status=status.HTTP_400_BAD_REQUEST
            )