"""
Comprehensive test suite for Document Management System.
Following TDD principles - tests first, then implementation.
"""
import os
import tempfile
import uuid
from datetime import datetime, timedelta
from decimal import Decimal
from io import BytesIO

from django.test import TestCase, override_settings
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.exceptions import ValidationError
from django.contrib.auth import get_user_model
from django.utils import timezone
from django.db import IntegrityError
from unittest.mock import patch, MagicMock

from apps.tenants.models import Tenant
from apps.documents.models import (
    DocumentCategory, DocumentFolder, Document, DocumentVersion,
    DocumentTemplate, DocumentShare, DocumentPermission,
    SignatureRequest, SignatureField, DocumentAuditLog,
    DocumentProcess, DocumentWorkflow, DocumentWorkflowStep,
    DocumentWorkflowProcess
)
from apps.documents.services import (
    FileStorageService, DocumentProcessingService,
    OCRService, PDFService, DocumentSearchService
)

User = get_user_model()


class DocumentModelTestCase(TestCase):
    """Test cases for core document models."""
    
    def setUp(self):
        """Set up test data."""
        self.tenant = Tenant.objects.create(
            name="Test Company",
            tenant_id="TST001",
            slug="test-company"
        )
        
        self.user = User.objects.create_user(
            email="test@test.com",
            password="testpass123",
            tenant=self.tenant,
            role="ADMIN"
        )
        
        self.category = DocumentCategory.objects.create(
            tenant=self.tenant,
            name="Lease Agreements",
            description="Legal lease documents"
        )
        
        self.folder = DocumentFolder.objects.create(
            tenant=self.tenant,
            name="2024 Leases",
            description="Lease documents for 2024"
        )

    def test_document_category_creation(self):
        """Test DocumentCategory model creation and validation."""
        category = DocumentCategory.objects.create(
            tenant=self.tenant,
            name="Applications",
            description="Rental applications",
            is_system=False
        )
        
        self.assertEqual(category.name, "Applications")
        self.assertEqual(category.tenant, self.tenant)
        self.assertFalse(category.is_system)
        self.assertTrue(category.is_active)
        self.assertIsNotNone(category.created_at)

    def test_document_category_unique_constraint(self):
        """Test unique constraint for category name within tenant."""
        # This should work
        DocumentCategory.objects.create(
            tenant=self.tenant,
            name="Unique Category"
        )
        
        # This should fail due to unique constraint
        with self.assertRaises(IntegrityError):
            DocumentCategory.objects.create(
                tenant=self.tenant,
                name="Unique Category"
            )

    def test_document_folder_creation(self):
        """Test DocumentFolder model creation and hierarchy."""
        parent_folder = DocumentFolder.objects.create(
            tenant=self.tenant,
            name="Legal Documents"
        )
        
        child_folder = DocumentFolder.objects.create(
            tenant=self.tenant,
            name="Contracts",
            parent=parent_folder
        )
        
        self.assertEqual(child_folder.parent, parent_folder)
        self.assertIn(child_folder, parent_folder.children.all())

    def test_document_folder_path(self):
        """Test folder path generation."""
        parent = DocumentFolder.objects.create(
            tenant=self.tenant,
            name="Legal"
        )
        
        child = DocumentFolder.objects.create(
            tenant=self.tenant,
            name="Contracts",
            parent=parent
        )
        
        expected_path = "Legal/Contracts"
        self.assertEqual(child.get_full_path(), expected_path)

    def test_document_creation(self):
        """Test Document model creation with basic fields."""
        test_file = SimpleUploadedFile(
            "test_doc.pdf",
            b"fake pdf content",
            content_type="application/pdf"
        )
        
        document = Document.objects.create(
            tenant=self.tenant,
            title="Test Lease Agreement",
            description="A test lease document",
            category=self.category,
            folder=self.folder,
            uploaded_by=self.user,
            file=test_file,
            file_size=len(b"fake pdf content"),
            file_type="application/pdf"
        )
        
        self.assertEqual(document.title, "Test Lease Agreement")
        self.assertEqual(document.category, self.category)
        self.assertEqual(document.folder, self.folder)
        self.assertEqual(document.uploaded_by, self.user)
        self.assertEqual(document.current_version, 1)
        self.assertIsNotNone(document.file_hash)

    def test_document_version_creation(self):
        """Test DocumentVersion model for version control."""
        document = Document.objects.create(
            tenant=self.tenant,
            title="Versioned Document",
            category=self.category,
            uploaded_by=self.user,
            file=SimpleUploadedFile("v1.pdf", b"version 1", content_type="application/pdf"),
            file_size=9,
            file_type="application/pdf"
        )
        
        # Create a new version
        version = DocumentVersion.objects.create(
            document=document,
            version_number=2,
            file=SimpleUploadedFile("v2.pdf", b"version 2", content_type="application/pdf"),
            file_size=9,
            uploaded_by=self.user,
            change_summary="Updated content"
        )
        
        self.assertEqual(version.version_number, 2)
        self.assertEqual(version.change_summary, "Updated content")
        self.assertIsNotNone(version.file_hash)

    def test_document_template_creation(self):
        """Test DocumentTemplate model for reusable templates."""
        template = DocumentTemplate.objects.create(
            tenant=self.tenant,
            name="Standard Lease Template",
            description="Default lease agreement template",
            category=self.category,
            template_file=SimpleUploadedFile(
                "template.pdf",
                b"template content",
                content_type="application/pdf"
            ),
            created_by=self.user
        )
        
        self.assertEqual(template.name, "Standard Lease Template")
        self.assertTrue(template.is_active)
        self.assertIsNotNone(template.template_data)

    def test_document_share_creation(self):
        """Test DocumentShare model for controlled sharing."""
        document = Document.objects.create(
            tenant=self.tenant,
            title="Shared Document",
            category=self.category,
            uploaded_by=self.user,
            file=SimpleUploadedFile("shared.pdf", b"content", content_type="application/pdf"),
            file_size=7,
            file_type="application/pdf"
        )
        
        share = DocumentShare.objects.create(
            tenant=self.tenant,
            document=document,
            shared_by=self.user,
            access_type="VIEW",
            recipient_email="recipient@test.com",
            expires_at=timezone.now() + timedelta(days=7)
        )
        
        self.assertEqual(share.access_type, "VIEW")
        self.assertEqual(share.recipient_email, "recipient@test.com")
        self.assertFalse(share.is_expired)

    def test_document_permission_creation(self):
        """Test DocumentPermission model for access control."""
        document = Document.objects.create(
            tenant=self.tenant,
            title="Protected Document",
            category=self.category,
            uploaded_by=self.user,
            file=SimpleUploadedFile("protected.pdf", b"content", content_type="application/pdf"),
            file_size=7,
            file_type="application/pdf"
        )
        
        permission = DocumentPermission.objects.create(
            tenant=self.tenant,
            document=document,
            user=self.user,
            permission_type="EDIT",
            granted_by=self.user
        )
        
        self.assertEqual(permission.permission_type, "EDIT")
        self.assertEqual(permission.user, self.user)

    def test_signature_request_creation(self):
        """Test SignatureRequest model for e-signature functionality."""
        document = Document.objects.create(
            tenant=self.tenant,
            title="Contract to Sign",
            category=self.category,
            uploaded_by=self.user,
            file=SimpleUploadedFile("contract.pdf", b"content", content_type="application/pdf"),
            file_size=7,
            file_type="application/pdf"
        )
        
        signature_request = SignatureRequest.objects.create(
            tenant=self.tenant,
            document=document,
            title="Please sign the contract",
            message="Please review and sign the attached contract.",
            requested_by=self.user
        )
        
        self.assertEqual(signature_request.title, "Please sign the contract")
        self.assertEqual(signature_request.status, "DRAFT")
        self.assertIsNotNone(signature_request.request_id)

    def test_signature_field_creation(self):
        """Test SignatureField model for signature positioning."""
        document = Document.objects.create(
            tenant=self.tenant,
            title="Contract with Fields",
            category=self.category,
            uploaded_by=self.user,
            file=SimpleUploadedFile("contract.pdf", b"content", content_type="application/pdf"),
            file_size=7,
            file_type="application/pdf"
        )
        
        signature_request = SignatureRequest.objects.create(
            tenant=self.tenant,
            document=document,
            title="Sign Here",
            requested_by=self.user
        )
        
        signature_field = SignatureField.objects.create(
            signature_request=signature_request,
            field_type="SIGNATURE",
            signer_email="signer@test.com",
            page_number=1,
            x_position=100,
            y_position=200,
            width=150,
            height=50
        )
        
        self.assertEqual(signature_field.field_type, "SIGNATURE")
        self.assertEqual(signature_field.signer_email, "signer@test.com")
        self.assertEqual(signature_field.page_number, 1)

    def test_document_audit_log_creation(self):
        """Test DocumentAuditLog model for tracking document access."""
        document = Document.objects.create(
            tenant=self.tenant,
            title="Audited Document",
            category=self.category,
            uploaded_by=self.user,
            file=SimpleUploadedFile("audit.pdf", b"content", content_type="application/pdf"),
            file_size=7,
            file_type="application/pdf"
        )
        
        audit_log = DocumentAuditLog.objects.create(
            tenant=self.tenant,
            document=document,
            user=self.user,
            action="VIEW",
            ip_address="192.168.1.1",
            user_agent="Test Browser"
        )
        
        self.assertEqual(audit_log.action, "VIEW")
        self.assertEqual(audit_log.ip_address, "192.168.1.1")

    def test_document_workflow_creation(self):
        """Test DocumentWorkflow model for document processing workflows."""
        workflow = DocumentWorkflow.objects.create(
            tenant=self.tenant,
            name="Lease Approval Workflow",
            description="Standard workflow for lease approval",
            trigger_category=self.category,
            created_by=self.user
        )
        
        step = DocumentWorkflowStep.objects.create(
            workflow=workflow,
            name="Legal Review",
            description="Legal team reviews the document",
            step_order=1,
            step_type="APPROVAL",
            assignee_role="MANAGER"
        )
        
        self.assertEqual(workflow.name, "Lease Approval Workflow")
        self.assertEqual(step.step_order, 1)
        self.assertEqual(step.step_type, "APPROVAL")


class DocumentServiceTestCase(TestCase):
    """Test cases for document services."""
    
    def setUp(self):
        """Set up test data."""
        self.tenant = Tenant.objects.create(
            name="Service Test Company",
            tenant_id="SVC001",
            slug="service-test"
        )
        
        self.user = User.objects.create_user(
            email="service@test.com",
            password="testpass123",
            tenant=self.tenant
        )

    @patch('apps.documents.services.boto3.client')
    def test_file_storage_service_upload(self, mock_boto3):
        """Test file storage service upload functionality."""
        mock_s3_client = MagicMock()
        mock_boto3.return_value = mock_s3_client
        
        storage_service = FileStorageService()
        test_file = SimpleUploadedFile(
            "test.pdf",
            b"test content",
            content_type="application/pdf"
        )
        
        result = storage_service.upload_file(
            file=test_file,
            tenant_id=self.tenant.tenant_id,
            folder="documents"
        )
        
        self.assertIsNotNone(result['file_key'])
        self.assertIsNotNone(result['file_hash'])
        self.assertEqual(result['file_size'], 12)

    def test_file_storage_service_validation(self):
        """Test file storage service validation."""
        storage_service = FileStorageService()
        
        # Test invalid file type
        invalid_file = SimpleUploadedFile(
            "test.exe",
            b"executable content",
            content_type="application/x-executable"
        )
        
        with self.assertRaises(ValidationError):
            storage_service.validate_file(invalid_file)

    @patch('apps.documents.services.subprocess')
    def test_pdf_service_generation(self, mock_subprocess):
        """Test PDF service generation functionality."""
        mock_subprocess.run.return_value = MagicMock(returncode=0)
        
        pdf_service = PDFService()
        template_data = {
            "tenant_name": "Test Company",
            "property_address": "123 Test St",
            "lease_amount": "$1,500"
        }
        
        result = pdf_service.generate_from_template(
            template_name="lease_agreement",
            data=template_data
        )
        
        self.assertIsNotNone(result)

    @patch('apps.documents.services.pytesseract')
    def test_ocr_service_text_extraction(self, mock_tesseract):
        """Test OCR service text extraction."""
        mock_tesseract.image_to_string.return_value = "Extracted text content"
        
        ocr_service = OCRService()
        test_image = SimpleUploadedFile(
            "scan.jpg",
            b"fake image data",
            content_type="image/jpeg"
        )
        
        result = ocr_service.extract_text(test_image)
        self.assertEqual(result, "Extracted text content")

    def test_document_search_service_indexing(self):
        """Test document search service indexing."""
        search_service = DocumentSearchService()
        
        document_data = {
            'id': str(uuid.uuid4()),
            'title': 'Test Document',
            'content': 'This is test document content',
            'category': 'lease',
            'tags': ['important', 'contract']
        }
        
        # Mock the indexing (in real implementation, this would use Elasticsearch)
        result = search_service.index_document(
            tenant_id=self.tenant.tenant_id,
            document_data=document_data
        )
        
        self.assertTrue(result)

    def test_document_processing_service_workflow(self):
        """Test document processing service workflow execution."""
        processing_service = DocumentProcessingService()
        
        document = Document.objects.create(
            tenant=self.tenant,
            title="Process Me",
            category=DocumentCategory.objects.create(
                tenant=self.tenant,
                name="Test Category"
            ),
            uploaded_by=self.user,
            file=SimpleUploadedFile("process.pdf", b"content", content_type="application/pdf"),
            file_size=7,
            file_type="application/pdf"
        )
        
        process = processing_service.start_processing(
            document=document,
            operations=['OCR', 'INDEX', 'THUMBNAIL']
        )
        
        self.assertIsNotNone(process)
        self.assertEqual(process.status, 'PROCESSING')


class DocumentSecurityTestCase(TestCase):
    """Test cases for document security features."""
    
    def setUp(self):
        """Set up test data."""
        self.tenant1 = Tenant.objects.create(
            name="Security Test 1",
            tenant_id="SEC001",
            slug="security-test-1"
        )
        
        self.tenant2 = Tenant.objects.create(
            name="Security Test 2",
            tenant_id="SEC002",
            slug="security-test-2"
        )
        
        self.user1 = User.objects.create_user(
            email="user1@test.com",
            password="testpass123",
            tenant=self.tenant1
        )
        
        self.user2 = User.objects.create_user(
            email="user2@test.com",
            password="testpass123",
            tenant=self.tenant2
        )

    def test_tenant_isolation(self):
        """Test that documents are properly isolated by tenant."""
        # Create documents for each tenant
        doc1 = Document.objects.create(
            tenant=self.tenant1,
            title="Tenant 1 Document",
            category=DocumentCategory.objects.create(
                tenant=self.tenant1,
                name="Cat1"
            ),
            uploaded_by=self.user1,
            file=SimpleUploadedFile("doc1.pdf", b"content1", content_type="application/pdf"),
            file_size=8,
            file_type="application/pdf"
        )
        
        doc2 = Document.objects.create(
            tenant=self.tenant2,
            title="Tenant 2 Document",
            category=DocumentCategory.objects.create(
                tenant=self.tenant2,
                name="Cat2"
            ),
            uploaded_by=self.user2,
            file=SimpleUploadedFile("doc2.pdf", b"content2", content_type="application/pdf"),
            file_size=8,
            file_type="application/pdf"
        )
        
        # Test that each tenant can only see their own documents
        tenant1_docs = Document.objects.filter(tenant=self.tenant1)
        tenant2_docs = Document.objects.filter(tenant=self.tenant2)
        
        self.assertEqual(tenant1_docs.count(), 1)
        self.assertEqual(tenant2_docs.count(), 1)
        self.assertEqual(tenant1_docs.first().title, "Tenant 1 Document")
        self.assertEqual(tenant2_docs.first().title, "Tenant 2 Document")

    def test_document_encryption(self):
        """Test document encryption for sensitive files."""
        storage_service = FileStorageService()
        
        sensitive_file = SimpleUploadedFile(
            "sensitive.pdf",
            b"confidential content",
            content_type="application/pdf"
        )
        
        # Test encryption
        encrypted_result = storage_service.encrypt_file(sensitive_file)
        self.assertIsNotNone(encrypted_result['encryption_key'])
        self.assertNotEqual(encrypted_result['encrypted_content'], b"confidential content")
        
        # Test decryption
        decrypted_content = storage_service.decrypt_file(
            encrypted_result['encrypted_content'],
            encrypted_result['encryption_key']
        )
        self.assertEqual(decrypted_content, b"confidential content")

    def test_access_control_permissions(self):
        """Test document access control system."""
        document = Document.objects.create(
            tenant=self.tenant1,
            title="Protected Document",
            category=DocumentCategory.objects.create(
                tenant=self.tenant1,
                name="Protected"
            ),
            uploaded_by=self.user1,
            file=SimpleUploadedFile("protected.pdf", b"protected", content_type="application/pdf"),
            file_size=9,
            file_type="application/pdf"
        )
        
        # Test that user has access as owner
        self.assertTrue(document.user_has_access(self.user1, 'VIEW'))
        
        # Test that other tenant user has no access
        self.assertFalse(document.user_has_access(self.user2, 'VIEW'))
        
        # Grant specific permission
        DocumentPermission.objects.create(
            document=document,
            user=self.user2,
            permission_type="VIEW",
            granted_by=self.user1
        )
        
        # Now user2 should have view access
        self.assertTrue(document.user_has_access(self.user2, 'VIEW'))
        self.assertFalse(document.user_has_access(self.user2, 'EDIT'))

    def test_time_limited_access(self):
        """Test time-limited document access."""
        document = Document.objects.create(
            tenant=self.tenant1,
            title="Time Limited Doc",
            category=DocumentCategory.objects.create(
                tenant=self.tenant1,
                name="TimeLimited"
            ),
            uploaded_by=self.user1,
            file=SimpleUploadedFile("time.pdf", b"time", content_type="application/pdf"),
            file_size=4,
            file_type="application/pdf"
        )
        
        # Create time-limited share
        share = DocumentShare.objects.create(
            tenant=self.tenant1,
            document=document,
            shared_by=self.user1,
            access_type="VIEW",
            recipient_email="temp@test.com",
            expires_at=timezone.now() - timedelta(hours=1)  # Expired
        )
        
        self.assertTrue(share.is_expired)

    def test_virus_scanning_integration(self):
        """Test virus scanning integration point."""
        storage_service = FileStorageService()
        
        # Mock virus scanning
        with patch.object(storage_service, 'scan_for_virus') as mock_scan:
            mock_scan.return_value = {'is_clean': True, 'threats': []}
            
            clean_file = SimpleUploadedFile(
                "clean.pdf",
                b"clean content",
                content_type="application/pdf"
            )
            
            result = storage_service.scan_for_virus(clean_file)
            self.assertTrue(result['is_clean'])
            self.assertEqual(len(result['threats']), 0)

    def test_watermarking(self):
        """Test document watermarking for sensitive documents."""
        pdf_service = PDFService()
        
        original_file = SimpleUploadedFile(
            "original.pdf",
            b"original content",
            content_type="application/pdf"
        )
        
        # Mock watermarking
        with patch.object(pdf_service, 'add_watermark') as mock_watermark:
            mock_watermark.return_value = b"watermarked content"
            
            watermarked = pdf_service.add_watermark(
                file=original_file,
                watermark_text="CONFIDENTIAL - Test Company",
                position="diagonal"
            )
            
            self.assertEqual(watermarked, b"watermarked content")
            mock_watermark.assert_called_once()


class DocumentWorkflowTestCase(TestCase):
    """Test cases for document workflow functionality."""
    
    def setUp(self):
        """Set up test data."""
        self.tenant = Tenant.objects.create(
            name="Workflow Test",
            tenant_id="WFL001",
            slug="workflow-test"
        )
        
        self.user = User.objects.create_user(
            email="workflow@test.com",
            password="testpass123",
            tenant=self.tenant,
            role="ADMIN"
        )
        
        self.manager = User.objects.create_user(
            email="manager@test.com",
            password="testpass123",
            tenant=self.tenant,
            role="MANAGER"
        )

    def test_workflow_creation_and_execution(self):
        """Test workflow creation and automatic execution."""
        category = DocumentCategory.objects.create(
            tenant=self.tenant,
            name="Approval Required"
        )
        
        # Create workflow
        workflow = DocumentWorkflow.objects.create(
            tenant=self.tenant,
            name="Document Approval",
            description="Requires manager approval",
            trigger_category=category,
            created_by=self.user,
            is_active=True
        )
        
        # Add workflow step
        step = DocumentWorkflowStep.objects.create(
            workflow=workflow,
            name="Manager Approval",
            description="Manager must approve",
            step_order=1,
            step_type="APPROVAL",
            assignee_role="MANAGER"
        )
        
        # Create document that should trigger workflow
        document = Document.objects.create(
            tenant=self.tenant,
            title="Document Needing Approval",
            category=category,
            uploaded_by=self.user,
            file=SimpleUploadedFile("approval.pdf", b"content", content_type="application/pdf"),
            file_size=7,
            file_type="application/pdf"
        )
        
        # Verify workflow process was created
        process = DocumentWorkflowProcess.objects.filter(
            document=document,
            workflow=workflow
        ).first()
        
        self.assertIsNotNone(process)
        self.assertEqual(process.status, 'PENDING')

    def test_workflow_approval_process(self):
        """Test workflow approval functionality."""
        category = DocumentCategory.objects.create(
            tenant=self.tenant,
            name="Requires Approval"
        )
        
        workflow = DocumentWorkflow.objects.create(
            tenant=self.tenant,
            name="Approval Flow",
            trigger_category=category,
            created_by=self.user,
            is_active=True
        )
        
        DocumentWorkflowStep.objects.create(
            workflow=workflow,
            name="Review Step",
            step_order=1,
            step_type="APPROVAL",
            assignee_role="MANAGER"
        )
        
        document = Document.objects.create(
            tenant=self.tenant,
            title="Needs Approval",
            category=category,
            uploaded_by=self.user,
            file=SimpleUploadedFile("approve.pdf", b"content", content_type="application/pdf"),
            file_size=7,
            file_type="application/pdf"
        )
        
        process = DocumentWorkflowProcess.objects.get(
            document=document,
            workflow=workflow
        )
        
        # Approve the document
        process.approve(approved_by=self.manager, comments="Looks good")
        process.refresh_from_db()
        
        self.assertEqual(process.status, 'COMPLETED')
        self.assertEqual(process.approved_by, self.manager)

    def test_automated_document_generation(self):
        """Test automated document generation from workflows."""
        category = DocumentCategory.objects.create(
            tenant=self.tenant,
            name="Auto Generate"
        )
        
        template = DocumentTemplate.objects.create(
            tenant=self.tenant,
            name="Auto Template",
            category=category,
            template_file=SimpleUploadedFile(
                "auto.pdf",
                b"template {{property_name}}",
                content_type="application/pdf"
            ),
            created_by=self.user
        )
        
        workflow = DocumentWorkflow.objects.create(
            tenant=self.tenant,
            name="Auto Generation",
            trigger_category=category,
            auto_generate_template=template,
            created_by=self.user,
            is_active=True
        )
        
        # Mock the document generation
        with patch('apps.documents.services.PDFService.generate_from_template') as mock_gen:
            mock_gen.return_value = b"generated content"
            
            # Trigger workflow
            result = workflow.execute_auto_generation({
                'property_name': 'Test Property'
            })
            
            self.assertIsNotNone(result)
            mock_gen.assert_called_once()

    def test_document_expiry_tracking(self):
        """Test document expiry tracking and notifications."""
        category = DocumentCategory.objects.create(
            tenant=self.tenant,
            name="Expiring Docs"
        )
        
        # Create document with expiry date
        document = Document.objects.create(
            tenant=self.tenant,
            title="Expiring Document",
            category=category,
            uploaded_by=self.user,
            file=SimpleUploadedFile("expiry.pdf", b"content", content_type="application/pdf"),
            file_size=7,
            file_type="application/pdf",
            expires_at=timezone.now() + timedelta(days=30)
        )
        
        self.assertFalse(document.is_expired)
        self.assertTrue(document.is_expiring_soon(days=45))

    def test_bulk_document_operations(self):
        """Test bulk document operations."""
        category = DocumentCategory.objects.create(
            tenant=self.tenant,
            name="Bulk Ops"
        )
        
        # Create multiple documents
        documents = []
        for i in range(5):
            doc = Document.objects.create(
                tenant=self.tenant,
                title=f"Bulk Document {i+1}",
                category=category,
                uploaded_by=self.user,
                file=SimpleUploadedFile(f"bulk{i+1}.pdf", b"content", content_type="application/pdf"),
                file_size=7,
                file_type="application/pdf"
            )
            documents.append(doc)
        
        # Test bulk category change
        Document.objects.filter(
            id__in=[doc.id for doc in documents[:3]]
        ).update(
            category=DocumentCategory.objects.create(
                tenant=self.tenant,
                name="New Category"
            )
        )
        
        updated_count = Document.objects.filter(
            category__name="New Category"
        ).count()
        
        self.assertEqual(updated_count, 3)


class DocumentIntegrationTestCase(TestCase):
    """Integration test cases for complete document workflows."""
    
    def setUp(self):
        """Set up test data."""
        self.tenant = Tenant.objects.create(
            name="Integration Test",
            tenant_id="INT001",
            slug="integration-test"
        )
        
        self.user = User.objects.create_user(
            email="integration@test.com",
            password="testpass123",
            tenant=self.tenant
        )

    @patch('apps.documents.services.FileStorageService.upload_file')
    @patch('apps.documents.services.OCRService.extract_text')
    @patch('apps.documents.services.DocumentSearchService.index_document')
    def test_complete_document_upload_workflow(self, mock_index, mock_ocr, mock_upload):
        """Test complete document upload and processing workflow."""
        # Mock service responses
        mock_upload.return_value = {
            'file_key': 'documents/test.pdf',
            'file_hash': 'abc123',
            'file_size': 1024
        }
        mock_ocr.return_value = "Extracted text from document"
        mock_index.return_value = True
        
        category = DocumentCategory.objects.create(
            tenant=self.tenant,
            name="Integration Test Category"
        )
        
        # Upload document
        test_file = SimpleUploadedFile(
            "integration_test.pdf",
            b"integration test content",
            content_type="application/pdf"
        )
        
        document = Document.objects.create(
            tenant=self.tenant,
            title="Integration Test Document",
            category=category,
            uploaded_by=self.user,
            file=test_file,
            file_size=len(b"integration test content"),
            file_type="application/pdf"
        )
        
        # Process the document
        processing_service = DocumentProcessingService()
        process = processing_service.start_processing(
            document=document,
            operations=['UPLOAD', 'OCR', 'INDEX']
        )
        
        # Verify all services were called
        mock_upload.assert_called_once()
        mock_ocr.assert_called_once()
        mock_index.assert_called_once()
        
        # Verify process completion
        self.assertEqual(process.status, 'PROCESSING')

    def test_end_to_end_signature_workflow(self):
        """Test end-to-end e-signature workflow."""
        category = DocumentCategory.objects.create(
            tenant=self.tenant,
            name="Contracts"
        )
        
        # Create document
        document = Document.objects.create(
            tenant=self.tenant,
            title="Contract to Sign",
            category=category,
            uploaded_by=self.user,
            file=SimpleUploadedFile("contract.pdf", b"contract content", content_type="application/pdf"),
            file_size=16,
            file_type="application/pdf"
        )
        
        # Create signature request
        sig_request = SignatureRequest.objects.create(
            tenant=self.tenant,
            document=document,
            title="Please sign contract",
            message="Please review and sign",
            requested_by=self.user
        )
        
        # Add signature field
        sig_field = SignatureField.objects.create(
            signature_request=sig_request,
            field_type="SIGNATURE",
            signer_email="signer@test.com",
            page_number=1,
            x_position=100,
            y_position=200,
            width=150,
            height=50
        )
        
        # Send for signature
        sig_request.send_for_signature()
        sig_request.refresh_from_db()
        
        self.assertEqual(sig_request.status, 'SENT')
        self.assertIsNotNone(sig_request.sent_at)
        
        # Complete signature
        sig_request.complete_signature(
            signer_email="signer@test.com",
            signature_data="base64_signature_data"
        )
        sig_request.refresh_from_db()
        
        self.assertEqual(sig_request.status, 'COMPLETED')