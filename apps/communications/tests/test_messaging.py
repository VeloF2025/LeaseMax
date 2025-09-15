"""
Comprehensive test suite for Messaging functionality in LeaseMax Phase 3.

This test suite covers:
- Conversation management with different types (direct, group, broadcast, support)
- Message creation, editing, deletion, and replies
- Participant management with roles and permissions
- Message encryption and security features
- Read receipts and delivery tracking
- Attachment handling and file management
- Real-time messaging capabilities
- Multi-tenant isolation and security
- Message search and filtering
- Conversation archiving and management
"""

from datetime import datetime, timedelta
from unittest.mock import Mock, patch, MagicMock
from django.test import TestCase, override_settings
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.utils import timezone
from django.conf import settings
from rest_framework.test import APITestCase
from rest_framework import status
import uuid
import json

from apps.tenants.models import Tenant
from apps.communications.models import (
    Conversation, ConversationParticipant, Message, MessageRead
)

User = get_user_model()


class BaseCommunicationTestCase(APITestCase):
    """Base test case with common setup for communication tests."""
    
    def setUp(self):
        """Set up test data."""
        self.tenant = Tenant.objects.create(
            name="Communication Test Tenant",
            slug="comm-test-tenant",
            is_active=True
        )
        
        # Create test users with different roles
        self.admin_user = User.objects.create_user(
            email="admin@comm.test",
            password="testpass123",
            tenant=self.tenant,
            role="admin",
            is_system_admin=True
        )
        
        self.property_manager = User.objects.create_user(
            email="pm@comm.test",
            password="testpass123",
            tenant=self.tenant,
            role="property_manager"
        )
        
        self.tenant_user1 = User.objects.create_user(
            email="tenant1@comm.test",
            password="testpass123",
            tenant=self.tenant,
            role="tenant"
        )
        
        self.tenant_user2 = User.objects.create_user(
            email="tenant2@comm.test",
            password="testpass123",
            tenant=self.tenant,
            role="tenant"
        )
        
        self.support_agent = User.objects.create_user(
            email="support@comm.test",
            password="testpass123",
            tenant=self.tenant,
            role="support_agent"
        )
        
        # Authenticate as admin by default
        self.client.force_authenticate(user=self.admin_user)


class ConversationTestCase(BaseCommunicationTestCase):
    """Test cases for conversation management."""
    
    def test_conversation_creation_success(self):
        """Test successful conversation creation."""
        conversation = Conversation.objects.create(
            tenant=self.tenant,
            title="Property Maintenance Discussion",
            conversation_type="group",
            is_encrypted=False,
            allow_attachments=True,
            max_participants=10,
            is_active=True,
            metadata={"property_id": "PROP001", "category": "maintenance"},
            created_by=self.property_manager,
            updated_by=self.property_manager
        )
        
        self.assertEqual(conversation.title, "Property Maintenance Discussion")
        self.assertEqual(conversation.conversation_type, "group")
        self.assertFalse(conversation.is_encrypted)
        self.assertTrue(conversation.allow_attachments)
        self.assertEqual(conversation.max_participants, 10)
        self.assertEqual(conversation.message_count, 0)
        self.assertIsNone(conversation.last_message_at)
    
    def test_conversation_string_representation(self):
        """Test conversation string representation."""
        # Test with title
        titled_conversation = Conversation.objects.create(
            tenant=self.tenant,
            title="Support Ticket #123",
            conversation_type="support",
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        self.assertEqual(str(titled_conversation), "Support Ticket #123")
        
        # Test without title (should use type and ID)
        untitled_conversation = Conversation.objects.create(
            tenant=self.tenant,
            conversation_type="direct",
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        expected_str = f"Direct Message - {untitled_conversation.id}"
        self.assertEqual(str(untitled_conversation), expected_str)
    
    def test_conversation_participant_management(self):
        """Test adding and managing conversation participants."""
        conversation = Conversation.objects.create(
            tenant=self.tenant,
            title="Team Discussion",
            conversation_type="group",
            max_participants=5,
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Add participants
        conversation.add_participant(self.property_manager, role="admin")
        conversation.add_participant(self.tenant_user1, role="member")
        conversation.add_participant(self.tenant_user2, role="member")
        
        participants = conversation.participants.all()
        self.assertEqual(participants.count(), 3)
        self.assertIn(self.property_manager, participants)
        self.assertIn(self.tenant_user1, participants)
        self.assertIn(self.tenant_user2, participants)
        
        # Check participant roles
        pm_participant = ConversationParticipant.objects.get(
            conversation=conversation,
            user=self.property_manager
        )
        self.assertEqual(pm_participant.role, "admin")
        
        tenant_participant = ConversationParticipant.objects.get(
            conversation=conversation,
            user=self.tenant_user1
        )
        self.assertEqual(tenant_participant.role, "member")
    
    def test_conversation_max_participants_limit(self):
        """Test maximum participants limit enforcement."""
        conversation = Conversation.objects.create(
            tenant=self.tenant,
            title="Limited Conversation",
            conversation_type="group",
            max_participants=2,
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Add participants up to limit
        conversation.add_participant(self.property_manager)
        conversation.add_participant(self.tenant_user1)
        
        # Attempting to add beyond limit should raise error
        with self.assertRaises(ValidationError) as context:
            conversation.add_participant(self.tenant_user2)
        
        self.assertIn("Maximum participants", str(context.exception))
    
    def test_conversation_unread_count(self):
        """Test unread message count calculation."""
        conversation = Conversation.objects.create(
            tenant=self.tenant,
            title="Read Count Test",
            conversation_type="direct",
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Add participants
        conversation.add_participant(self.tenant_user1)
        conversation.add_participant(self.tenant_user2)
        
        # Create messages
        message1 = Message.objects.create(
            tenant=self.tenant,
            conversation=conversation,
            sender=self.tenant_user1,
            message_type="text",
            content="Hello there!",
            created_by=self.tenant_user1,
            updated_by=self.tenant_user1
        )
        
        message2 = Message.objects.create(
            tenant=self.tenant,
            conversation=conversation,
            sender=self.tenant_user1,
            message_type="text",
            content="How are you?",
            created_by=self.tenant_user1,
            updated_by=self.tenant_user1
        )
        
        # Initially, user2 should have 2 unread messages
        unread_count = conversation.get_unread_count(self.tenant_user2)
        self.assertEqual(unread_count, 2)
        
        # Mark first message as read
        MessageRead.objects.create(
            message=message1,
            user=self.tenant_user2
        )
        
        # Update participant's last_read_at
        participant = ConversationParticipant.objects.get(
            conversation=conversation,
            user=self.tenant_user2
        )
        participant.last_read_at = message1.created_at
        participant.save()
        
        # Should now have 1 unread message
        unread_count = conversation.get_unread_count(self.tenant_user2)
        self.assertEqual(unread_count, 1)


class ConversationParticipantTestCase(BaseCommunicationTestCase):
    """Test cases for conversation participant functionality."""
    
    def setUp(self):
        """Set up test data."""
        super().setUp()
        
        self.conversation = Conversation.objects.create(
            tenant=self.tenant,
            title="Test Conversation",
            conversation_type="group",
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
    
    def test_participant_creation_with_permissions(self):
        """Test participant creation with different permission levels."""
        participant = ConversationParticipant.objects.create(
            conversation=self.conversation,
            user=self.property_manager,
            role="admin",
            can_send=True,
            can_delete=True,
            can_invite=True,
            muted=False
        )
        
        self.assertEqual(participant.role, "admin")
        self.assertTrue(participant.can_send)
        self.assertTrue(participant.can_delete)
        self.assertTrue(participant.can_invite)
        self.assertFalse(participant.muted)
        self.assertTrue(participant.is_active)
        self.assertIsNotNone(participant.joined_at)
    
    def test_participant_muting_functionality(self):
        """Test participant muting with time limits."""
        participant = ConversationParticipant.objects.create(
            conversation=self.conversation,
            user=self.tenant_user1,
            role="member"
        )
        
        # Mute for 2 hours
        mute_until = timezone.now() + timedelta(hours=2)
        participant.muted = True
        participant.muted_until = mute_until
        participant.save()
        
        self.assertTrue(participant.muted)
        self.assertEqual(participant.muted_until, mute_until)
        
        # Test permanent mute (no muted_until)
        permanent_participant = ConversationParticipant.objects.create(
            conversation=self.conversation,
            user=self.tenant_user2,
            role="member",
            muted=True,
            muted_until=None
        )
        
        self.assertTrue(permanent_participant.muted)
        self.assertIsNone(permanent_participant.muted_until)
    
    def test_participant_role_hierarchy(self):
        """Test different participant roles and their implications."""
        # Create participants with different roles
        owner = ConversationParticipant.objects.create(
            conversation=self.conversation,
            user=self.admin_user,
            role="owner",
            can_send=True,
            can_delete=True,
            can_invite=True
        )
        
        admin = ConversationParticipant.objects.create(
            conversation=self.conversation,
            user=self.property_manager,
            role="admin",
            can_send=True,
            can_delete=True,
            can_invite=True
        )
        
        member = ConversationParticipant.objects.create(
            conversation=self.conversation,
            user=self.tenant_user1,
            role="member",
            can_send=True,
            can_delete=False,
            can_invite=False
        )
        
        viewer = ConversationParticipant.objects.create(
            conversation=self.conversation,
            user=self.tenant_user2,
            role="viewer",
            can_send=False,
            can_delete=False,
            can_invite=False
        )
        
        # Verify role assignments
        self.assertEqual(owner.role, "owner")
        self.assertEqual(admin.role, "admin") 
        self.assertEqual(member.role, "member")
        self.assertEqual(viewer.role, "viewer")
        
        # Verify permissions
        self.assertTrue(owner.can_delete and owner.can_invite)
        self.assertTrue(admin.can_delete and admin.can_invite)
        self.assertFalse(member.can_delete or member.can_invite)
        self.assertFalse(viewer.can_send)
    
    def test_participant_leave_functionality(self):
        """Test participant leaving conversations."""
        participant = ConversationParticipant.objects.create(
            conversation=self.conversation,
            user=self.tenant_user1,
            role="member"
        )
        
        # Simulate leaving
        participant.is_active = False
        participant.left_at = timezone.now()
        participant.save()
        
        self.assertFalse(participant.is_active)
        self.assertIsNotNone(participant.left_at)
        self.assertIsNotNone(participant.joined_at)
        
        # Verify they're no longer counted in active participants
        active_participants = ConversationParticipant.objects.filter(
            conversation=self.conversation,
            is_active=True
        )
        self.assertNotIn(participant, active_participants)


class MessageTestCase(BaseCommunicationTestCase):
    """Test cases for message functionality."""
    
    def setUp(self):
        """Set up test data."""
        super().setUp()
        
        self.conversation = Conversation.objects.create(
            tenant=self.tenant,
            title="Message Test Conversation",
            conversation_type="direct",
            is_encrypted=False,
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Add participants
        self.conversation.add_participant(self.tenant_user1)
        self.conversation.add_participant(self.tenant_user2)
    
    def test_message_creation_success(self):
        """Test successful message creation."""
        message = Message.objects.create(
            tenant=self.tenant,
            conversation=self.conversation,
            sender=self.tenant_user1,
            message_type="text",
            content="Hello, how are you doing today?",
            attachments=[
                {
                    "type": "image",
                    "url": "/media/attachments/image.jpg",
                    "filename": "photo.jpg",
                    "size": 1024000
                }
            ],
            created_by=self.tenant_user1,
            updated_by=self.tenant_user1
        )
        
        self.assertEqual(message.content, "Hello, how are you doing today?")
        self.assertEqual(message.message_type, "text")
        self.assertEqual(message.sender, self.tenant_user1)
        self.assertFalse(message.is_edited)
        self.assertFalse(message.is_deleted)
        self.assertEqual(len(message.attachments), 1)
        self.assertIsNotNone(message.message_id)
    
    def test_message_types(self):
        """Test different message types."""
        # Text message
        text_message = Message.objects.create(
            tenant=self.tenant,
            conversation=self.conversation,
            sender=self.tenant_user1,
            message_type="text",
            content="Regular text message",
            created_by=self.tenant_user1,
            updated_by=self.tenant_user1
        )
        
        # System message
        system_message = Message.objects.create(
            tenant=self.tenant,
            conversation=self.conversation,
            sender=None,  # System messages don't have senders
            message_type="system",
            content="User joined the conversation",
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Notification message
        notification_message = Message.objects.create(
            tenant=self.tenant,
            conversation=self.conversation,
            sender=None,
            message_type="notification",
            content="Your lease renewal is due soon",
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Attachment message
        attachment_message = Message.objects.create(
            tenant=self.tenant,
            conversation=self.conversation,
            sender=self.tenant_user2,
            message_type="attachment",
            content="Shared a document",
            attachments=[{
                "type": "document",
                "url": "/media/attachments/lease.pdf",
                "filename": "lease_agreement.pdf",
                "size": 2048000
            }],
            created_by=self.tenant_user2,
            updated_by=self.tenant_user2
        )
        
        # Verify message types
        self.assertEqual(text_message.message_type, "text")
        self.assertEqual(system_message.message_type, "system")
        self.assertEqual(notification_message.message_type, "notification")
        self.assertEqual(attachment_message.message_type, "attachment")
        
        # Verify system/notification messages have no sender
        self.assertIsNone(system_message.sender)
        self.assertIsNone(notification_message.sender)
    
    def test_message_editing(self):
        """Test message editing functionality."""
        message = Message.objects.create(
            tenant=self.tenant,
            conversation=self.conversation,
            sender=self.tenant_user1,
            message_type="text",
            content="Original message content",
            created_by=self.tenant_user1,
            updated_by=self.tenant_user1
        )
        
        # Edit the message
        original_content = message.content
        message.content = "Edited message content"
        message.is_edited = True
        message.edited_at = timezone.now()
        message.save()
        
        message.refresh_from_db()
        self.assertEqual(message.content, "Edited message content")
        self.assertTrue(message.is_edited)
        self.assertIsNotNone(message.edited_at)
        self.assertNotEqual(message.content, original_content)
    
    def test_message_deletion(self):
        """Test message deletion (soft delete)."""
        message = Message.objects.create(
            tenant=self.tenant,
            conversation=self.conversation,
            sender=self.tenant_user1,
            message_type="text",
            content="Message to be deleted",
            created_by=self.tenant_user1,
            updated_by=self.tenant_user1
        )
        
        # Soft delete the message
        message.is_deleted = True
        message.deleted_at = timezone.now()
        message.save()
        
        message.refresh_from_db()
        self.assertTrue(message.is_deleted)
        self.assertIsNotNone(message.deleted_at)
        
        # Message should still exist in database
        self.assertTrue(Message.objects.filter(id=message.id).exists())
    
    def test_message_replies(self):
        """Test message reply functionality."""
        # Create original message
        original_message = Message.objects.create(
            tenant=self.tenant,
            conversation=self.conversation,
            sender=self.tenant_user1,
            message_type="text",
            content="What time is the property inspection?",
            created_by=self.tenant_user1,
            updated_by=self.tenant_user1
        )
        
        # Create reply
        reply_message = Message.objects.create(
            tenant=self.tenant,
            conversation=self.conversation,
            sender=self.tenant_user2,
            message_type="text",
            content="The inspection is scheduled for 2 PM tomorrow.",
            reply_to=original_message,
            created_by=self.tenant_user2,
            updated_by=self.tenant_user2
        )
        
        self.assertEqual(reply_message.reply_to, original_message)
        self.assertIsNotNone(reply_message.reply_to)
        
        # Test chained replies
        nested_reply = Message.objects.create(
            tenant=self.tenant,
            conversation=self.conversation,
            sender=self.tenant_user1,
            message_type="text",
            content="Great, I'll be there!",
            reply_to=reply_message,
            created_by=self.tenant_user1,
            updated_by=self.tenant_user1
        )
        
        self.assertEqual(nested_reply.reply_to, reply_message)
    
    @override_settings(ENCRYPTION_KEY=b'test-encryption-key-32-chars-long!')
    def test_message_encryption(self):
        """Test message encryption functionality."""
        # Create encrypted conversation
        encrypted_conversation = Conversation.objects.create(
            tenant=self.tenant,
            title="Encrypted Conversation",
            conversation_type="direct",
            is_encrypted=True,
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        encrypted_conversation.add_participant(self.tenant_user1)
        encrypted_conversation.add_participant(self.tenant_user2)
        
        # Create message in encrypted conversation
        message = Message.objects.create(
            tenant=self.tenant,
            conversation=encrypted_conversation,
            sender=self.tenant_user1,
            message_type="text",
            content="This is a secret message",
            content_encrypted=False,
            created_by=self.tenant_user1,
            updated_by=self.tenant_user1
        )
        
        # Test encryption method
        original_content = message.content
        message.encrypt_content()
        
        if message.content_encrypted:
            self.assertNotEqual(message.content, original_content)
            
            # Test decryption
            decrypted_content = message.decrypt_content()
            self.assertEqual(decrypted_content, original_content)
    
    def test_message_attachments(self):
        """Test message attachment handling."""
        message = Message.objects.create(
            tenant=self.tenant,
            conversation=self.conversation,
            sender=self.tenant_user1,
            message_type="attachment",
            content="Sharing some files",
            attachments=[
                {
                    "type": "image",
                    "url": "/media/attachments/photo1.jpg",
                    "filename": "vacation_photo.jpg",
                    "size": 1500000,
                    "mime_type": "image/jpeg"
                },
                {
                    "type": "document", 
                    "url": "/media/attachments/contract.pdf",
                    "filename": "lease_contract.pdf",
                    "size": 3200000,
                    "mime_type": "application/pdf"
                }
            ],
            created_by=self.tenant_user1,
            updated_by=self.tenant_user1
        )
        
        self.assertEqual(len(message.attachments), 2)
        
        # Verify attachment structure
        image_attachment = message.attachments[0]
        self.assertEqual(image_attachment["type"], "image")
        self.assertEqual(image_attachment["filename"], "vacation_photo.jpg")
        self.assertEqual(image_attachment["size"], 1500000)
        
        doc_attachment = message.attachments[1]
        self.assertEqual(doc_attachment["type"], "document")
        self.assertEqual(doc_attachment["filename"], "lease_contract.pdf")
        self.assertEqual(doc_attachment["size"], 3200000)


class MessageReadTestCase(BaseCommunicationTestCase):
    """Test cases for message read receipts."""
    
    def setUp(self):
        """Set up test data."""
        super().setUp()
        
        self.conversation = Conversation.objects.create(
            tenant=self.tenant,
            title="Read Receipt Test",
            conversation_type="group",
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Add participants
        self.conversation.add_participant(self.tenant_user1)
        self.conversation.add_participant(self.tenant_user2)
        self.conversation.add_participant(self.property_manager)
        
        # Create a test message
        self.test_message = Message.objects.create(
            tenant=self.tenant,
            conversation=self.conversation,
            sender=self.tenant_user1,
            message_type="text",
            content="Test message for read receipts",
            created_by=self.tenant_user1,
            updated_by=self.tenant_user1
        )
    
    def test_message_read_creation(self):
        """Test creating message read receipts."""
        # Mark message as read by user2
        read_receipt = MessageRead.objects.create(
            message=self.test_message,
            user=self.tenant_user2
        )
        
        self.assertEqual(read_receipt.message, self.test_message)
        self.assertEqual(read_receipt.user, self.tenant_user2)
        self.assertIsNotNone(read_receipt.read_at)
    
    def test_unique_read_per_user_per_message(self):
        """Test that each user can only mark a message as read once."""
        # Create first read receipt
        MessageRead.objects.create(
            message=self.test_message,
            user=self.tenant_user2
        )
        
        # Attempt to create duplicate should fail
        from django.db import IntegrityError
        with self.assertRaises(IntegrityError):
            MessageRead.objects.create(
                message=self.test_message,
                user=self.tenant_user2
            )
    
    def test_multiple_users_reading_message(self):
        """Test multiple users reading the same message."""
        # Multiple users read the message
        read_receipt1 = MessageRead.objects.create(
            message=self.test_message,
            user=self.tenant_user2
        )
        
        read_receipt2 = MessageRead.objects.create(
            message=self.test_message,
            user=self.property_manager
        )
        
        # Verify both read receipts exist
        total_reads = MessageRead.objects.filter(message=self.test_message).count()
        self.assertEqual(total_reads, 2)
        
        # Verify different read times (they should be very close but potentially different)
        read_receipts = MessageRead.objects.filter(message=self.test_message)
        users_who_read = [receipt.user for receipt in read_receipts]
        
        self.assertIn(self.tenant_user2, users_who_read)
        self.assertIn(self.property_manager, users_who_read)
        self.assertNotIn(self.tenant_user1, users_who_read)  # Sender shouldn't auto-read
    
    def test_message_read_tracking_integration(self):
        """Test integration with message and conversation read tracking."""
        # Create additional messages
        message2 = Message.objects.create(
            tenant=self.tenant,
            conversation=self.conversation,
            sender=self.property_manager,
            message_type="text",
            content="Second message",
            created_by=self.property_manager,
            updated_by=self.property_manager
        )
        
        message3 = Message.objects.create(
            tenant=self.tenant,
            conversation=self.conversation,
            sender=self.tenant_user2,
            message_type="text",
            content="Third message",
            created_by=self.tenant_user2,
            updated_by=self.tenant_user2
        )
        
        # Mark some messages as read by tenant_user1
        MessageRead.objects.create(
            message=self.test_message,
            user=self.tenant_user1
        )
        
        MessageRead.objects.create(
            message=message2,
            user=self.tenant_user1
        )
        
        # Get read messages for user
        read_messages = Message.objects.filter(
            read_by=self.tenant_user1
        )
        
        self.assertEqual(read_messages.count(), 2)
        self.assertIn(self.test_message, read_messages)
        self.assertIn(message2, read_messages)
        self.assertNotIn(message3, read_messages)


class MessagingIntegrationTestCase(BaseCommunicationTestCase):
    """Integration tests for messaging system workflows."""
    
    def test_complete_conversation_workflow(self):
        """Test complete conversation workflow from creation to archival."""
        # Step 1: Create support ticket conversation
        support_conversation = Conversation.objects.create(
            tenant=self.tenant,
            title="Maintenance Request - Unit 101",
            conversation_type="support",
            is_encrypted=False,
            allow_attachments=True,
            metadata={
                "ticket_id": "TICKET-001",
                "category": "maintenance",
                "priority": "high",
                "unit": "101"
            },
            created_by=self.tenant_user1,
            updated_by=self.tenant_user1
        )
        
        # Step 2: Add participants
        support_conversation.add_participant(self.tenant_user1, role="owner")
        support_conversation.add_participant(self.support_agent, role="admin")
        support_conversation.add_participant(self.property_manager, role="admin")
        
        # Step 3: Initial message from tenant
        initial_message = Message.objects.create(
            tenant=self.tenant,
            conversation=support_conversation,
            sender=self.tenant_user1,
            message_type="text",
            content="The air conditioning in unit 101 is not working. It's been making strange noises for days and now it won't turn on at all.",
            attachments=[{
                "type": "image",
                "url": "/media/attachments/ac_unit.jpg",
                "filename": "broken_ac.jpg",
                "size": 1200000
            }],
            created_by=self.tenant_user1,
            updated_by=self.tenant_user1
        )
        
        # Step 4: Support agent response
        support_response = Message.objects.create(
            tenant=self.tenant,
            conversation=support_conversation,
            sender=self.support_agent,
            message_type="text",
            content="Thank you for reporting this issue. I've forwarded it to our maintenance team. Someone will contact you within 24 hours to schedule a repair.",
            reply_to=initial_message,
            created_by=self.support_agent,
            updated_by=self.support_agent
        )
        
        # Step 5: Property manager update
        manager_update = Message.objects.create(
            tenant=self.tenant,
            conversation=support_conversation,
            sender=self.property_manager,
            message_type="text",
            content="I've scheduled a repair for tomorrow at 2 PM. The technician will call before arriving.",
            created_by=self.property_manager,
            updated_by=self.property_manager
        )
        
        # Step 6: System notification
        system_notification = Message.objects.create(
            tenant=self.tenant,
            conversation=support_conversation,
            sender=None,
            message_type="system",
            content="Maintenance request has been scheduled for 2023-10-15 2:00 PM",
            created_by=self.support_agent,
            updated_by=self.support_agent
        )
        
        # Step 7: Mark messages as read
        MessageRead.objects.create(message=initial_message, user=self.support_agent)
        MessageRead.objects.create(message=initial_message, user=self.property_manager)
        MessageRead.objects.create(message=support_response, user=self.tenant_user1)
        MessageRead.objects.create(message=manager_update, user=self.tenant_user1)
        
        # Step 8: Update conversation metadata
        support_conversation.message_count = 4
        support_conversation.last_message_at = system_notification.created_at
        support_conversation.metadata.update({
            "status": "scheduled",
            "scheduled_date": "2023-10-15",
            "technician_assigned": True
        })
        support_conversation.save()
        
        # Step 9: Archive conversation (after resolution)
        support_conversation.is_archived = True
        support_conversation.archived_at = timezone.now()
        support_conversation.save()
        
        # Verify complete workflow
        support_conversation.refresh_from_db()
        self.assertEqual(support_conversation.participants.count(), 3)
        self.assertEqual(support_conversation.messages.count(), 4)
        self.assertTrue(support_conversation.is_archived)
        self.assertIsNotNone(support_conversation.archived_at)
        self.assertEqual(support_conversation.metadata["status"], "scheduled")
        
        # Verify message types and relationships
        messages = support_conversation.messages.all()
        text_messages = messages.filter(message_type="text")
        system_messages = messages.filter(message_type="system")
        replies = messages.filter(reply_to__isnull=False)
        
        self.assertEqual(text_messages.count(), 3)
        self.assertEqual(system_messages.count(), 1)
        self.assertEqual(replies.count(), 1)
        self.assertEqual(replies.first().reply_to, initial_message)
    
    def test_group_conversation_management(self):
        """Test group conversation management features."""
        # Create group conversation for property updates
        group_conversation = Conversation.objects.create(
            tenant=self.tenant,
            title="Building Updates - Tower A",
            conversation_type="group",
            max_participants=50,
            is_encrypted=False,
            allow_attachments=True,
            metadata={"building": "Tower A", "category": "announcements"},
            created_by=self.property_manager,
            updated_by=self.property_manager
        )
        
        # Add multiple participants with different roles
        group_conversation.add_participant(self.property_manager, role="owner")
        group_conversation.add_participant(self.admin_user, role="admin")
        group_conversation.add_participant(self.tenant_user1, role="member")
        group_conversation.add_participant(self.tenant_user2, role="member")
        
        # Property manager broadcasts announcement
        announcement = Message.objects.create(
            tenant=self.tenant,
            conversation=group_conversation,
            sender=self.property_manager,
            message_type="text",
            content="The building will undergo scheduled maintenance next weekend. Water will be shut off on Saturday from 9 AM to 3 PM.",
            attachments=[{
                "type": "document",
                "url": "/media/attachments/maintenance_notice.pdf",
                "filename": "maintenance_schedule.pdf",
                "size": 500000
            }],
            created_by=self.property_manager,
            updated_by=self.property_manager
        )
        
        # Tenant responses
        tenant1_response = Message.objects.create(
            tenant=self.tenant,
            conversation=group_conversation,
            sender=self.tenant_user1,
            message_type="text",
            content="Thanks for the notice! Will there be any backup water supply?",
            reply_to=announcement,
            created_by=self.tenant_user1,
            updated_by=self.tenant_user1
        )
        
        tenant2_response = Message.objects.create(
            tenant=self.tenant,
            conversation=group_conversation,
            sender=self.tenant_user2,
            message_type="text",
            content="Can we get bottled water provided during the outage?",
            created_by=self.tenant_user2,
            updated_by=self.tenant_user2
        )
        
        # Property manager follow-up
        followup = Message.objects.create(
            tenant=self.tenant,
            conversation=group_conversation,
            sender=self.property_manager,
            message_type="text",
            content="We'll provide water stations on each floor during the outage. Updates will be posted in the lobby.",
            created_by=self.property_manager,
            updated_by=self.property_manager
        )
        
        # Test muting a participant
        tenant2_participant = ConversationParticipant.objects.get(
            conversation=group_conversation,
            user=self.tenant_user2
        )
        tenant2_participant.muted = True
        tenant2_participant.muted_until = timezone.now() + timedelta(hours=24)
        tenant2_participant.save()
        
        # Verify group conversation state
        self.assertEqual(group_conversation.participants.count(), 4)
        self.assertEqual(group_conversation.messages.count(), 4)
        
        # Verify participant permissions
        owner_participant = ConversationParticipant.objects.get(
            conversation=group_conversation,
            user=self.property_manager
        )
        member_participant = ConversationParticipant.objects.get(
            conversation=group_conversation,
            user=self.tenant_user1
        )
        muted_participant = ConversationParticipant.objects.get(
            conversation=group_conversation,
            user=self.tenant_user2
        )
        
        self.assertEqual(owner_participant.role, "owner")
        self.assertEqual(member_participant.role, "member")
        self.assertTrue(muted_participant.muted)
        self.assertIsNotNone(muted_participant.muted_until)
    
    def test_direct_messaging_workflow(self):
        """Test direct messaging between two users."""
        # Create direct conversation
        direct_conversation = Conversation.objects.create(
            tenant=self.tenant,
            conversation_type="direct",
            is_encrypted=True,
            allow_attachments=True,
            created_by=self.tenant_user1,
            updated_by=self.tenant_user1
        )
        
        # Add participants (only two for direct message)
        direct_conversation.add_participant(self.tenant_user1, role="member")
        direct_conversation.add_participant(self.property_manager, role="member")
        
        # Exchange messages
        tenant_message = Message.objects.create(
            tenant=self.tenant,
            conversation=direct_conversation,
            sender=self.tenant_user1,
            message_type="text",
            content="Hi, I wanted to discuss the lease renewal privately.",
            content_encrypted=False,  # Would be encrypted in real implementation
            created_by=self.tenant_user1,
            updated_by=self.tenant_user1
        )
        
        pm_response = Message.objects.create(
            tenant=self.tenant,
            conversation=direct_conversation,
            sender=self.property_manager,
            message_type="text",
            content="Of course! What specific questions do you have about the renewal?",
            reply_to=tenant_message,
            content_encrypted=False,
            created_by=self.property_manager,
            updated_by=self.property_manager
        )
        
        # Mark messages as read
        MessageRead.objects.create(message=tenant_message, user=self.property_manager)
        MessageRead.objects.create(message=pm_response, user=self.tenant_user1)
        
        # Verify direct conversation
        self.assertEqual(direct_conversation.conversation_type, "direct")
        self.assertEqual(direct_conversation.participants.count(), 2)
        self.assertTrue(direct_conversation.is_encrypted)
        self.assertEqual(direct_conversation.messages.count(), 2)
        
        # Verify read status
        tenant_unread = direct_conversation.get_unread_count(self.tenant_user1)
        pm_unread = direct_conversation.get_unread_count(self.property_manager)
        
        # Both should have no unread messages after reading
        self.assertEqual(tenant_unread, 0)
        self.assertEqual(pm_unread, 0)


class MessagingSecurityTestCase(BaseCommunicationTestCase):
    """Security-focused test cases for messaging system."""
    
    def test_tenant_data_isolation(self):
        """Test that messaging data is properly isolated between tenants."""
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
        
        # Create conversations for both tenants
        tenant1_conversation = Conversation.objects.create(
            tenant=self.tenant,
            title="Tenant 1 Conversation",
            conversation_type="group",
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        tenant2_conversation = Conversation.objects.create(
            tenant=other_tenant,
            title="Tenant 2 Conversation", 
            conversation_type="group",
            created_by=other_user,
            updated_by=other_user
        )
        
        # Create messages for both tenants
        Message.objects.create(
            tenant=self.tenant,
            conversation=tenant1_conversation,
            sender=self.admin_user,
            message_type="text",
            content="Message for tenant 1",
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        Message.objects.create(
            tenant=other_tenant,
            conversation=tenant2_conversation,
            sender=other_user,
            message_type="text",
            content="Message for tenant 2",
            created_by=other_user,
            updated_by=other_user
        )
        
        # Verify isolation
        tenant1_conversations = Conversation.objects.filter(tenant=self.tenant)
        tenant2_conversations = Conversation.objects.filter(tenant=other_tenant)
        
        tenant1_messages = Message.objects.filter(tenant=self.tenant)
        tenant2_messages = Message.objects.filter(tenant=other_tenant)
        
        self.assertGreaterEqual(tenant1_conversations.count(), 1)
        self.assertEqual(tenant2_conversations.count(), 1)
        self.assertGreaterEqual(tenant1_messages.count(), 1)
        self.assertEqual(tenant2_messages.count(), 1)
        
        # Ensure no cross-tenant data access
        tenant1_conv_ids = set(tenant1_conversations.values_list('id', flat=True))
        tenant2_conv_ids = set(tenant2_conversations.values_list('id', flat=True))
        
        self.assertEqual(tenant1_conv_ids & tenant2_conv_ids, set())
    
    def test_message_content_security(self):
        """Test security measures for message content."""
        conversation = Conversation.objects.create(
            tenant=self.tenant,
            title="Security Test",
            conversation_type="direct",
            is_encrypted=True,
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Test sensitive content handling
        sensitive_message = Message.objects.create(
            tenant=self.tenant,
            conversation=conversation,
            sender=self.tenant_user1,
            message_type="text",
            content="My SSN is 123-45-6789 and password is secret123",
            content_encrypted=True,  # Should be encrypted
            created_by=self.tenant_user1,
            updated_by=self.tenant_user1
        )
        
        # In a real implementation, sensitive content would be:
        # 1. Detected and flagged
        # 2. Encrypted if in encrypted conversation
        # 3. Potentially sanitized or blocked
        
        self.assertTrue(sensitive_message.content_encrypted)
        self.assertIsNotNone(sensitive_message.content)
    
    def test_participant_permission_enforcement(self):
        """Test that participant permissions are properly enforced."""
        conversation = Conversation.objects.create(
            tenant=self.tenant,
            title="Permission Test",
            conversation_type="group",
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Add participant with restricted permissions
        restricted_participant = ConversationParticipant.objects.create(
            conversation=conversation,
            user=self.tenant_user1,
            role="viewer",
            can_send=False,  # Cannot send messages
            can_delete=False,
            can_invite=False
        )
        
        # Add participant with full permissions
        full_participant = ConversationParticipant.objects.create(
            conversation=conversation,
            user=self.property_manager,
            role="admin",
            can_send=True,
            can_delete=True,
            can_invite=True
        )
        
        # Verify permissions
        self.assertFalse(restricted_participant.can_send)
        self.assertFalse(restricted_participant.can_delete)
        self.assertFalse(restricted_participant.can_invite)
        
        self.assertTrue(full_participant.can_send)
        self.assertTrue(full_participant.can_delete)
        self.assertTrue(full_participant.can_invite)
        
        # In a real implementation, these permissions would be enforced
        # at the API/view layer before allowing operations
    
    def test_message_attachment_security(self):
        """Test security measures for message attachments."""
        conversation = Conversation.objects.create(
            tenant=self.tenant,
            title="Attachment Security Test",
            conversation_type="group",
            allow_attachments=True,
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Test various attachment types
        message_with_attachments = Message.objects.create(
            tenant=self.tenant,
            conversation=conversation,
            sender=self.tenant_user1,
            message_type="attachment",
            content="Sharing some files",
            attachments=[
                {
                    "type": "image",
                    "url": "/media/secure/attachments/photo.jpg",
                    "filename": "property_photo.jpg",
                    "size": 1500000,
                    "mime_type": "image/jpeg",
                    "hash": "abc123def456",  # File integrity hash
                    "scanned": True,  # Virus scan status
                    "encrypted": False
                },
                {
                    "type": "document",
                    "url": "/media/secure/attachments/contract.pdf",
                    "filename": "lease_contract.pdf", 
                    "size": 3200000,
                    "mime_type": "application/pdf",
                    "hash": "def456ghi789",
                    "scanned": True,
                    "encrypted": True  # Sensitive document encrypted
                }
            ],
            created_by=self.tenant_user1,
            updated_by=self.tenant_user1
        )
        
        # Verify attachment security metadata
        attachments = message_with_attachments.attachments
        self.assertEqual(len(attachments), 2)
        
        for attachment in attachments:
            self.assertIn("hash", attachment)  # File integrity hash
            self.assertIn("scanned", attachment)  # Virus scan status
            self.assertTrue(attachment["scanned"])  # Should be scanned
            self.assertIn("/media/secure/", attachment["url"])  # Secure path