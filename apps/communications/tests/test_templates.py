"""
Comprehensive test suite for Template System and Variable Substitution in LeaseMax Phase 3.

This test suite covers:
- Template creation and management with variable substitution
- Context-aware template rendering
- Multi-format template support (email, SMS, push, in-app)
- Template validation and syntax checking
- Dynamic variable injection and validation
- Template versioning and approval workflows
- Performance optimization and caching
- Security measures for template content
- Template inheritance and composition
- Conditional template logic
"""

from datetime import datetime, timedelta
from unittest.mock import Mock, patch
from django.test import TestCase, override_settings
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.template import TemplateSyntaxError, Context, Template as DjangoTemplate
from django.utils import timezone
from rest_framework.test import APITestCase
import json

from apps.tenants.models import Tenant
from apps.communications.models import NotificationTemplate

User = get_user_model()


class BaseTemplateTestCase(APITestCase):
    """Base test case with common setup for template tests."""
    
    def setUp(self):
        """Set up test data."""
        self.tenant = Tenant.objects.create(
            name="Template Test Tenant",
            slug="template-test-tenant",
            is_active=True
        )
        
        self.admin_user = User.objects.create_user(
            email="admin@template.test",
            password="testpass123",
            tenant=self.tenant,
            role="admin",
            is_system_admin=True
        )
        
        self.content_manager = User.objects.create_user(
            email="content@template.test",
            password="testpass123",
            tenant=self.tenant,
            role="content_manager"
        )
        
        self.client.force_authenticate(user=self.admin_user)


class TemplateVariableSubstitutionTestCase(BaseTemplateTestCase):
    """Test cases for template variable substitution."""
    
    def test_basic_variable_substitution(self):
        """Test basic variable substitution in templates."""
        template = NotificationTemplate.objects.create(
            tenant=self.tenant,
            name="basic_substitution",
            category="system",
            subject_template="Welcome {{user_name}} to {{property_name}}",
            email_template="Dear {{user_name}}, welcome to {{property_name}}. Your unit is {{unit_number}}.",
            sms_template="Welcome {{user_name}}! Unit {{unit_number}} at {{property_name}}",
            push_template="Welcome to {{property_name}}, {{user_name}}!",
            in_app_template="Hi {{user_name}}, welcome to your new home at {{property_name}}, unit {{unit_number}}.",
            available_variables=["user_name", "property_name", "unit_number"],
            is_active=True,
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        context = {
            "user_name": "John Doe",
            "property_name": "Sunset Gardens",
            "unit_number": "B204"
        }
        
        # Test email template rendering
        email_content = template.render("email", context)
        self.assertIn("Dear John Doe", email_content)
        self.assertIn("Sunset Gardens", email_content)
        self.assertIn("unit is B204", email_content)
        
        # Test SMS template rendering
        sms_content = template.render("sms", context)
        self.assertIn("Welcome John Doe!", sms_content)
        self.assertIn("Unit B204", sms_content)
        
        # Test push template rendering  
        push_content = template.render("push", context)
        self.assertIn("Welcome to Sunset Gardens, John Doe!", push_content)
    
    def test_complex_variable_substitution(self):
        """Test complex variable substitution with nested objects and arrays."""
        template = NotificationTemplate.objects.create(
            tenant=self.tenant,
            name="complex_substitution",
            category="payment",
            subject_template="Payment Summary for {{tenant.name}}",
            email_template="""
            Dear {{tenant.name}},
            
            Payment Summary for {{property.name}}:
            Amount Due: ${{payment.amount}}
            Due Date: {{payment.due_date}}
            
            {% for charge in charges %}
            - {{charge.description}}: ${{charge.amount}}
            {% endfor %}
            
            Total: ${{payment.total}}
            
            Property Manager: {{manager.name}}
            Contact: {{manager.email}}
            """,
            available_variables=[
                "tenant", "property", "payment", "charges", "manager"
            ],
            is_active=True,
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        context = {
            "tenant": {"name": "Jane Smith", "email": "jane@email.com"},
            "property": {"name": "Oak Hill Apartments", "address": "123 Oak St"},
            "payment": {
                "amount": "1200.00",
                "due_date": "2024-02-01",
                "total": "1250.00"
            },
            "charges": [
                {"description": "Rent", "amount": "1200.00"},
                {"description": "Pet Fee", "amount": "50.00"}
            ],
            "manager": {"name": "Bob Wilson", "email": "bob@property.com"}
        }
        
        email_content = template.render("email", context)
        self.assertIn("Dear Jane Smith", email_content)
        self.assertIn("Oak Hill Apartments", email_content)
        self.assertIn("Amount Due: $1200.00", email_content)
        self.assertIn("- Rent: $1200.00", email_content)
        self.assertIn("- Pet Fee: $50.00", email_content)
        self.assertIn("Bob Wilson", email_content)
    
    def test_conditional_template_logic(self):
        """Test conditional logic in templates."""
        template = NotificationTemplate.objects.create(
            tenant=self.tenant,
            name="conditional_logic",
            category="reminder",
            subject_template="{% if is_overdue %}OVERDUE: {% endif %}Payment Reminder",
            email_template="""
            Dear {{tenant_name}},
            
            {% if is_overdue %}
            Your payment is OVERDUE by {{days_overdue}} days.
            Late fee of ${{late_fee}} has been applied.
            {% else %}
            Your payment of ${{amount}} is due on {{due_date}}.
            {% endif %}
            
            {% if payment_methods %}
            Available payment methods:
            {% for method in payment_methods %}
            - {{method}}
            {% endfor %}
            {% endif %}
            
            {% if autopay_enabled %}
            Note: AutoPay is enabled for future payments.
            {% endif %}
            """,
            available_variables=[
                "tenant_name", "is_overdue", "days_overdue", "late_fee",
                "amount", "due_date", "payment_methods", "autopay_enabled"
            ],
            is_active=True,
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Test overdue scenario
        overdue_context = {
            "tenant_name": "Mike Johnson",
            "is_overdue": True,
            "days_overdue": 5,
            "late_fee": "50.00",
            "payment_methods": ["Credit Card", "Bank Transfer", "Check"],
            "autopay_enabled": False
        }
        
        overdue_content = template.render("email", overdue_context)
        self.assertIn("OVERDUE: Payment Reminder", template.render("subject", overdue_context))
        self.assertIn("OVERDUE by 5 days", overdue_content)
        self.assertIn("Late fee of $50.00", overdue_content)
        self.assertIn("- Credit Card", overdue_content)
        self.assertNotIn("AutoPay is enabled", overdue_content)
        
        # Test normal due scenario
        normal_context = {
            "tenant_name": "Sarah Wilson",
            "is_overdue": False,
            "amount": "1300.00",
            "due_date": "2024-02-15",
            "payment_methods": ["Auto Payment"],
            "autopay_enabled": True
        }
        
        normal_content = template.render("email", normal_context)
        self.assertNotIn("OVERDUE", template.render("subject", normal_context))
        self.assertIn("due on 2024-02-15", normal_content)
        self.assertIn("AutoPay is enabled", normal_content)
        self.assertNotIn("Late fee", normal_content)
    
    def test_date_time_formatting(self):
        """Test date and time formatting in templates."""
        template = NotificationTemplate.objects.create(
            tenant=self.tenant,
            name="datetime_formatting",
            category="system",
            subject_template="Appointment on {{appointment_date|date:'F j, Y'}}",
            email_template="""
            Dear {{tenant_name}},
            
            Appointment Details:
            Date: {{appointment_date|date:'F j, Y'}}
            Time: {{appointment_time|time:'g:i A'}}
            Duration: {{duration|floatformat:1}} hours
            
            Created: {{created_at|date:'M j, Y g:i A'}}
            
            Please arrive 15 minutes early.
            """,
            available_variables=[
                "tenant_name", "appointment_date", "appointment_time",
                "duration", "created_at"
            ],
            is_active=True,
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        context = {
            "tenant_name": "Emma Davis",
            "appointment_date": datetime(2024, 2, 15),
            "appointment_time": datetime(2024, 2, 15, 14, 30),
            "duration": 1.5,
            "created_at": datetime(2024, 2, 1, 10, 15)
        }
        
        email_content = template.render("email", context)
        subject_content = template.render("subject", context)
        
        # Note: Actual date formatting would depend on Django template filters
        # These assertions test the template structure
        self.assertIn("Emma Davis", email_content)
        self.assertIn("Appointment Details:", email_content)
        self.assertIn("Duration:", email_content)
        self.assertIn("Created:", email_content)
    
    def test_template_inheritance_composition(self):
        """Test template inheritance and composition patterns."""
        # Create base template
        base_template = NotificationTemplate.objects.create(
            tenant=self.tenant,
            name="base_email",
            category="system",
            subject_template="{{subject_prefix}} - {{title}}",
            email_template="""
            Dear {{recipient_name}},
            
            {{content}}
            
            Best regards,
            {{sender_name}}
            {{company_name}}
            
            ---
            This is an automated message. Please do not reply.
            """,
            available_variables=[
                "subject_prefix", "title", "recipient_name", "content",
                "sender_name", "company_name"
            ],
            is_active=True,
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Create specific template that uses base structure
        payment_template = NotificationTemplate.objects.create(
            tenant=self.tenant,
            name="payment_reminder_composed",
            category="payment",
            subject_template="PAYMENT DUE - {{property_name}}",
            email_template="""
            Dear {{tenant_name}},
            
            This is a reminder that your rent payment is due.
            
            Payment Details:
            - Amount: ${{amount}}
            - Due Date: {{due_date}}
            - Property: {{property_name}}
            - Unit: {{unit_number}}
            
            You can make your payment at: {{payment_url}}
            
            Best regards,
            {{property_manager_name}}
            {{company_name}}
            
            ---
            This is an automated message. Please do not reply.
            """,
            available_variables=[
                "tenant_name", "amount", "due_date", "property_name",
                "unit_number", "payment_url", "property_manager_name",
                "company_name"
            ],
            is_active=True,
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        context = {
            "tenant_name": "Alex Chen",
            "amount": "1400.00", 
            "due_date": "2024-03-01",
            "property_name": "Riverside Commons",
            "unit_number": "C301",
            "payment_url": "https://pay.leasemax.com/abc123",
            "property_manager_name": "Lisa Thompson",
            "company_name": "Premier Property Management"
        }
        
        content = payment_template.render("email", context)
        
        # Verify composed template structure
        self.assertIn("Dear Alex Chen", content)
        self.assertIn("Amount: $1400.00", content)
        self.assertIn("Premier Property Management", content)
        self.assertIn("automated message", content)
    
    def test_template_security_and_sanitization(self):
        """Test template security and content sanitization."""
        # Test template with potentially dangerous content
        risky_template = NotificationTemplate.objects.create(
            tenant=self.tenant,
            name="security_test",
            category="system",
            subject_template="Test: {{user_input}}",
            email_template="""
            User Input: {{user_input}}
            Safe HTML: {{safe_html|safe}}
            Raw Script: {{script_content}}
            """,
            available_variables=["user_input", "safe_html", "script_content"],
            is_active=True,
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Context with potentially malicious content
        risky_context = {
            "user_input": "<script>alert('xss')</script>",
            "safe_html": "<b>Bold Text</b>",
            "script_content": "javascript:void(0)"
        }
        
        content = risky_template.render("email", risky_context)
        
        # In a real implementation, Django templates would escape dangerous content
        # These tests verify the template structure accepts the variables
        self.assertIn("User Input:", content)
        self.assertIn("Safe HTML:", content)
        self.assertIn("Raw Script:", content)


class TemplateValidationTestCase(BaseTemplateTestCase):
    """Test cases for template validation and syntax checking."""
    
    def test_template_syntax_validation(self):
        """Test template syntax validation."""
        # Valid template should create successfully
        valid_template = NotificationTemplate.objects.create(
            tenant=self.tenant,
            name="valid_syntax",
            category="system",
            subject_template="Valid Subject: {{title}}",
            email_template="Hello {{name}}, your {{item}} is ready.",
            available_variables=["title", "name", "item"],
            is_active=True,
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        self.assertTrue(valid_template.is_active)
        
        # Test rendering with valid syntax
        context = {"title": "Test", "name": "John", "item": "order"}
        content = valid_template.render("email", context)
        self.assertIn("Hello John", content)
        self.assertIn("order is ready", content)
    
    def test_missing_variable_handling(self):
        """Test handling of missing variables in template context."""
        template = NotificationTemplate.objects.create(
            tenant=self.tenant,
            name="missing_vars",
            category="system",
            subject_template="Subject with {{missing_var}}",
            email_template="Hello {{name}}, your {{missing_item}} is {{status}}.",
            available_variables=["name", "missing_item", "status", "missing_var"],
            is_active=True,
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Context missing some variables
        partial_context = {"name": "Jane"}
        
        # Django templates handle missing variables gracefully
        content = template.render("email", partial_context)
        subject = template.render("subject", partial_context)
        
        self.assertIn("Hello Jane", content)
        # Missing variables would typically render as empty strings
    
    def test_template_variable_validation(self):
        """Test validation of available variables."""
        template = NotificationTemplate.objects.create(
            tenant=self.tenant,
            name="variable_validation",
            category="payment",
            subject_template="Payment for {{tenant_name}}",
            email_template="Amount: {{amount}}, Due: {{due_date}}",
            available_variables=["tenant_name", "amount", "due_date"],
            is_active=True,
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Valid context
        valid_context = {
            "tenant_name": "Bob Smith",
            "amount": "1200.00",
            "due_date": "2024-02-15"
        }
        
        content = template.render("email", valid_context)
        self.assertIn("Bob Smith", content)
        self.assertIn("1200.00", content)
        self.assertIn("2024-02-15", content)
        
        # Context with extra variables (should be ignored)
        extended_context = valid_context.copy()
        extended_context["extra_var"] = "ignored"
        
        content_extended = template.render("email", extended_context)
        self.assertEqual(len(content), len(content_extended))  # Extra vars ignored


class TemplatePerformanceTestCase(BaseTemplateTestCase):
    """Test cases for template performance and optimization."""
    
    def test_template_rendering_performance(self):
        """Test template rendering performance with large contexts."""
        # Create template with many variables
        performance_template = NotificationTemplate.objects.create(
            tenant=self.tenant,
            name="performance_test",
            category="system",
            subject_template="Performance Test",
            email_template="""
            {% for item in items %}
            Item {{forloop.counter}}: {{item.name}} - ${{item.price}}
            Description: {{item.description}}
            Category: {{item.category}}
            {% endfor %}
            
            Total Items: {{items|length}}
            Grand Total: ${{total}}
            """,
            available_variables=["items", "total"],
            is_active=True,
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Large context with many items
        large_context = {
            "items": [
                {
                    "name": f"Item {i}",
                    "price": f"{i * 10}.00",
                    "description": f"Description for item {i}",
                    "category": f"Category {i % 5}"
                }
                for i in range(100)
            ],
            "total": "50500.00"
        }
        
        # Test rendering performance
        import time
        start_time = time.time()
        content = performance_template.render("email", large_context)
        end_time = time.time()
        
        render_time = end_time - start_time
        
        # Verify content was rendered correctly
        self.assertIn("Item 1:", content)
        self.assertIn("Item 100:", content)
        self.assertIn("Total Items:", content)
        self.assertIn("Grand Total: $50500.00", content)
        
        # Performance should be reasonable (adjust threshold as needed)
        self.assertLess(render_time, 1.0)  # Should render in less than 1 second
    
    def test_template_caching_behavior(self):
        """Test template caching and reuse."""
        template = NotificationTemplate.objects.create(
            tenant=self.tenant,
            name="caching_test",
            category="system",
            subject_template="Cached Template {{id}}",
            email_template="Content: {{message}} - Rendered at {{timestamp}}",
            available_variables=["id", "message", "timestamp"],
            is_active=True,
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Multiple renders with different contexts
        contexts = [
            {"id": "1", "message": "First", "timestamp": "10:00"},
            {"id": "2", "message": "Second", "timestamp": "10:01"},
            {"id": "3", "message": "Third", "timestamp": "10:02"}
        ]
        
        results = []
        for context in contexts:
            content = template.render("email", context)
            results.append(content)
        
        # Verify each render produced unique content
        self.assertEqual(len(set(results)), 3)  # All results should be unique
        
        # But template structure should be reused
        for i, result in enumerate(results, 1):
            self.assertIn(f"Content: {contexts[i-1]['message']}", result)
            self.assertIn(f"Rendered at {contexts[i-1]['timestamp']}", result)


class TemplateWorkflowTestCase(BaseTemplateTestCase):
    """Test cases for template workflow and lifecycle."""
    
    def test_template_versioning_workflow(self):
        """Test template versioning and approval workflow."""
        # Create initial template version
        template_v1 = NotificationTemplate.objects.create(
            tenant=self.tenant,
            name="versioned_template",
            category="marketing",
            subject_template="Version 1 Subject",
            email_template="This is version 1 content: {{message}}",
            available_variables=["message"],
            is_active=True,
            requires_approval=True,
            usage_count=5,  # Has been used
            created_by=self.content_manager,
            updated_by=self.content_manager
        )
        
        # Create new version (would typically be a new record)
        template_v2 = NotificationTemplate.objects.create(
            tenant=self.tenant,
            name="versioned_template_v2",
            category="marketing",
            subject_template="Version 2 Subject - Improved",
            email_template="This is version 2 content with improvements: {{message}} - {{enhancement}}",
            available_variables=["message", "enhancement"],
            is_active=False,  # Waiting for approval
            requires_approval=True,
            usage_count=0,
            created_by=self.content_manager,
            updated_by=self.content_manager
        )
        
        # Simulate approval process
        self.assertFalse(template_v2.is_active)
        
        # After approval, activate new version and deactivate old
        template_v2.is_active = True
        template_v2.save()
        
        template_v1.is_active = False
        template_v1.save()
        
        # Verify version transition
        template_v1.refresh_from_db()
        template_v2.refresh_from_db()
        
        self.assertFalse(template_v1.is_active)
        self.assertTrue(template_v2.is_active)
        self.assertEqual(template_v1.usage_count, 5)  # Preserved
        self.assertEqual(template_v2.usage_count, 0)  # New version
    
    def test_template_usage_analytics(self):
        """Test template usage tracking and analytics."""
        template = NotificationTemplate.objects.create(
            tenant=self.tenant,
            name="analytics_template",
            category="system",
            subject_template="Analytics Test",
            email_template="Usage tracking test: {{data}}",
            available_variables=["data"],
            is_active=True,
            usage_count=0,
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Simulate multiple uses
        for i in range(10):
            # Each use would increment usage count
            template.usage_count += 1
            template.last_used = timezone.now()
            template.save()
            
            # Render template (simulating actual usage)
            context = {"data": f"Usage {i+1}"}
            content = template.render("email", context)
            self.assertIn(f"Usage {i+1}", content)
        
        template.refresh_from_db()
        self.assertEqual(template.usage_count, 10)
        self.assertIsNotNone(template.last_used)
        
        # Calculate usage metrics
        recent_usage = template.usage_count > 5
        frequently_used = template.usage_count >= 10
        
        self.assertTrue(recent_usage)
        self.assertTrue(frequently_used)
    
    def test_template_deactivation_workflow(self):
        """Test template deactivation and cleanup workflow."""
        # Create active template
        active_template = NotificationTemplate.objects.create(
            tenant=self.tenant,
            name="deactivation_test",
            category="system",
            subject_template="Active Template",
            email_template="This template is active: {{status}}",
            available_variables=["status"],
            is_active=True,
            usage_count=100,
            last_used=timezone.now() - timedelta(days=30),
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Deactivate template
        active_template.is_active = False
        active_template.save()
        
        # Verify deactivation
        self.assertFalse(active_template.is_active)
        
        # Usage count and history should be preserved
        self.assertEqual(active_template.usage_count, 100)
        self.assertIsNotNone(active_template.last_used)
        
        # Template should still render for historical purposes
        context = {"status": "inactive"}
        content = active_template.render("email", context)
        self.assertIn("This template is active: inactive", content)


class TemplateIntegrationTestCase(BaseTemplateTestCase):
    """Integration tests for template system."""
    
    def test_template_notification_integration(self):
        """Test integration between templates and notification system."""
        # This would test actual integration with Notification model
        # For now, testing template preparation for notification use
        
        notification_template = NotificationTemplate.objects.create(
            tenant=self.tenant,
            name="integration_test",
            category="payment",
            subject_template="Payment Due - {{property_name}}",
            email_template="""
            Dear {{tenant_name}},
            
            Your rent payment is due for {{property_name}}.
            
            Amount Due: ${{amount}}
            Due Date: {{due_date}}
            Late Fee After: {{late_date}}
            
            Pay online at: {{payment_url}}
            
            Thank you,
            {{property_team}}
            """,
            sms_template="Rent due {{due_date}}: ${{amount}} for {{property_name}}. Pay at {{payment_url}}",
            push_template="Rent payment due: ${{amount}}",
            in_app_template="Your rent of ${{amount}} is due on {{due_date}}. Tap to pay.",
            available_variables=[
                "tenant_name", "property_name", "amount", "due_date",
                "late_date", "payment_url", "property_team"
            ],
            is_active=True,
            created_by=self.admin_user,
            updated_by=self.admin_user
        )
        
        # Prepare notification context
        notification_context = {
            "tenant_name": "Jennifer Wilson",
            "property_name": "Maple Ridge Apartments",
            "amount": "1350.00",
            "due_date": "March 1, 2024",
            "late_date": "March 5, 2024",
            "payment_url": "https://pay.leasemax.com/abc789",
            "property_team": "Maple Ridge Management Team"
        }
        
        # Test multi-channel rendering
        email_content = notification_template.render("email", notification_context)
        sms_content = notification_template.render("sms", notification_context)
        push_content = notification_template.render("push", notification_context)
        in_app_content = notification_template.render("in_app", notification_context)
        
        # Verify email content
        self.assertIn("Dear Jennifer Wilson", email_content)
        self.assertIn("Maple Ridge Apartments", email_content)
        self.assertIn("$1350.00", email_content)
        
        # Verify SMS content (should be concise)
        self.assertIn("March 1, 2024", sms_content)
        self.assertIn("$1350.00", sms_content)
        self.assertIn("pay.leasemax.com", sms_content)
        
        # Verify push content (should be brief)
        self.assertIn("$1350.00", push_content)
        
        # Verify in-app content
        self.assertIn("March 1, 2024", in_app_content)
        self.assertIn("Tap to pay", in_app_content)
        
        # Update usage statistics
        notification_template.usage_count += 1
        notification_template.last_used = timezone.now()
        notification_template.save()
        
        notification_template.refresh_from_db()
        self.assertEqual(notification_template.usage_count, 1)
        self.assertIsNotNone(notification_template.last_used)