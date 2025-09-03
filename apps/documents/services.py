"""
Document Management Services for LeaseMax.
Comprehensive services for file storage, processing, security, and integrations.
"""
import hashlib
import hmac
import os
import subprocess
import tempfile
import uuid
from datetime import datetime, timedelta
from typing import Dict, List, Optional, Union, Any
from io import BytesIO
from pathlib import Path

import boto3
from botocore.exceptions import ClientError
from cryptography.fernet import Fernet
from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.core.files.uploadedfile import UploadedFile
from django.utils import timezone
from PIL import Image
import requests
import pytesseract

from .models import (
    Document, DocumentProcess, DocumentCategory, DocumentTemplate,
    DocumentWorkflowProcess
)


class FileStorageService:
    """
    Secure file storage service with S3 integration, encryption, and validation.
    """
    
    ALLOWED_EXTENSIONS = [
        'pdf', 'doc', 'docx', 'txt', 'rtf',
        'jpg', 'jpeg', 'png', 'gif', 'bmp', 'tiff',
        'xls', 'xlsx', 'csv',
        'ppt', 'pptx'
    ]
    
    MAX_FILE_SIZE = 100 * 1024 * 1024  # 100MB
    
    def __init__(self):
        self.s3_client = None
        if hasattr(settings, 'AWS_ACCESS_KEY_ID'):
            self.s3_client = boto3.client(
                's3',
                aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
                aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
                region_name=getattr(settings, 'AWS_S3_REGION_NAME', 'us-east-1')
            )
    
    def validate_file(self, file: UploadedFile) -> bool:
        """
        Validate file type, size, and content.
        
        Args:
            file: Uploaded file to validate
            
        Returns:
            True if valid
            
        Raises:
            ValidationError: If file is invalid
        """
        # Check file size
        if file.size > self.MAX_FILE_SIZE:
            raise ValidationError(
                f"File size ({file.size} bytes) exceeds maximum allowed size "
                f"({self.MAX_FILE_SIZE} bytes)"
            )
        
        # Check file extension
        file_extension = file.name.lower().split('.')[-1] if '.' in file.name else ''
        if file_extension not in self.ALLOWED_EXTENSIONS:
            raise ValidationError(
                f"File extension '{file_extension}' is not allowed. "
                f"Allowed extensions: {', '.join(self.ALLOWED_EXTENSIONS)}"
            )
        
        # Check MIME type
        if hasattr(file, 'content_type'):
            if not self._is_allowed_mime_type(file.content_type):
                raise ValidationError(f"MIME type '{file.content_type}' is not allowed")
        
        # Basic content validation
        if not self._validate_file_content(file):
            raise ValidationError("File content validation failed")
        
        return True
    
    def _is_allowed_mime_type(self, mime_type: str) -> bool:
        """Check if MIME type is allowed."""
        allowed_mime_types = [
            'application/pdf',
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'text/plain',
            'text/rtf',
            'image/jpeg',
            'image/png',
            'image/gif',
            'image/bmp',
            'image/tiff',
            'application/vnd.ms-excel',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'text/csv',
            'application/vnd.ms-powerpoint',
            'application/vnd.openxmlformats-officedocument.presentationml.presentation'
        ]
        return mime_type in allowed_mime_types
    
    def _validate_file_content(self, file: UploadedFile) -> bool:
        """Basic file content validation."""
        try:
            # Read first few bytes to check for common file signatures
            file.seek(0)
            header = file.read(1024)
            file.seek(0)
            
            # Check for executable file signatures
            executable_signatures = [
                b'MZ',  # PE executable
                b'\x7fELF',  # ELF executable
                b'\xca\xfe\xba\xbe',  # Mach-O binary
                b'\xfe\xed\xfa\xce',  # Mach-O binary
            ]
            
            for signature in executable_signatures:
                if header.startswith(signature):
                    return False
            
            return True
        except Exception:
            return False
    
    def upload_file(
        self, 
        file: UploadedFile, 
        tenant_id: str, 
        folder: str = "documents",
        encrypt: bool = False
    ) -> Dict[str, Any]:
        """
        Upload file to storage with optional encryption.
        
        Args:
            file: File to upload
            tenant_id: Tenant identifier
            folder: Storage folder
            encrypt: Whether to encrypt the file
            
        Returns:
            Dictionary with file metadata
        """
        # Validate file
        self.validate_file(file)
        
        # Generate file hash
        file_hash = self._generate_file_hash(file)
        
        # Generate storage path
        file_key = self._generate_file_key(tenant_id, folder, file.name)
        
        # Encrypt file if requested
        encryption_key = None
        file_content = file.read()
        
        if encrypt:
            encryption_result = self.encrypt_file_content(file_content)
            file_content = encryption_result['encrypted_content']
            encryption_key = encryption_result['encryption_key']
        
        # Upload to storage
        if self.s3_client:
            self._upload_to_s3(file_key, file_content, file.content_type)
        else:
            self._upload_to_local(file_key, file_content)
        
        return {
            'file_key': file_key,
            'file_hash': file_hash,
            'file_size': file.size,
            'encryption_key': encryption_key,
            'content_type': getattr(file, 'content_type', 'application/octet-stream')
        }
    
    def _generate_file_hash(self, file: UploadedFile) -> str:
        """Generate SHA-256 hash of file content."""
        hasher = hashlib.sha256()
        file.seek(0)
        for chunk in file.chunks():
            hasher.update(chunk)
        file.seek(0)
        return hasher.hexdigest()
    
    def _generate_file_key(self, tenant_id: str, folder: str, filename: str) -> str:
        """Generate unique storage key for file."""
        timestamp = datetime.now().strftime('%Y/%m/%d')
        unique_id = str(uuid.uuid4())
        safe_filename = self._sanitize_filename(filename)
        return f"{tenant_id}/{folder}/{timestamp}/{unique_id}_{safe_filename}"
    
    def _sanitize_filename(self, filename: str) -> str:
        """Sanitize filename for safe storage."""
        # Remove any directory traversal attempts
        safe_name = os.path.basename(filename)
        # Replace unsafe characters
        safe_chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.-_"
        safe_name = ''.join(c if c in safe_chars else '_' for c in safe_name)
        return safe_name[:255]  # Limit length
    
    def _upload_to_s3(self, file_key: str, content: bytes, content_type: str):
        """Upload file to S3."""
        try:
            self.s3_client.put_object(
                Bucket=settings.AWS_STORAGE_BUCKET_NAME,
                Key=file_key,
                Body=content,
                ContentType=content_type,
                ServerSideEncryption='AES256'
            )
        except ClientError as e:
            raise ValidationError(f"Failed to upload file to S3: {str(e)}")
    
    def _upload_to_local(self, file_key: str, content: bytes):
        """Upload file to local storage."""
        try:
            default_storage.save(file_key, ContentFile(content))
        except Exception as e:
            raise ValidationError(f"Failed to upload file to local storage: {str(e)}")
    
    def encrypt_file_content(self, content: bytes) -> Dict[str, Any]:
        """
        Encrypt file content using Fernet encryption.
        
        Args:
            content: File content to encrypt
            
        Returns:
            Dictionary with encrypted content and key
        """
        # Generate encryption key
        key = Fernet.generate_key()
        fernet = Fernet(key)
        
        # Encrypt content
        encrypted_content = fernet.encrypt(content)
        
        return {
            'encrypted_content': encrypted_content,
            'encryption_key': key.decode('utf-8')
        }
    
    def decrypt_file_content(self, encrypted_content: bytes, encryption_key: str) -> bytes:
        """
        Decrypt file content.
        
        Args:
            encrypted_content: Encrypted file content
            encryption_key: Encryption key
            
        Returns:
            Decrypted content
        """
        fernet = Fernet(encryption_key.encode('utf-8'))
        return fernet.decrypt(encrypted_content)
    
    def scan_for_virus(self, file: UploadedFile) -> Dict[str, Any]:
        """
        Scan file for viruses (integration point).
        
        Args:
            file: File to scan
            
        Returns:
            Scan results
        """
        # This is a mock implementation
        # In production, integrate with ClamAV, VirusTotal, or similar service
        
        # Mock virus scanning
        result = {
            'is_clean': True,
            'threats': [],
            'scan_date': timezone.now(),
            'scanner': 'mock'
        }
        
        # Simulate actual virus scanning logic
        file.seek(0)
        content = file.read(1024)  # Read first 1KB for scanning
        file.seek(0)
        
        # Check for known malicious patterns (mock)
        malicious_patterns = [b'EICAR-STANDARD-ANTIVIRUS-TEST-FILE']
        for pattern in malicious_patterns:
            if pattern in content:
                result['is_clean'] = False
                result['threats'].append('Test virus detected')
                break
        
        return result
    
    def generate_thumbnail(self, file: UploadedFile, size: tuple = (200, 200)) -> Optional[bytes]:
        """
        Generate thumbnail for image files.
        
        Args:
            file: Image file
            size: Thumbnail size (width, height)
            
        Returns:
            Thumbnail content as bytes, or None if not an image
        """
        try:
            # Check if file is an image
            if not file.content_type.startswith('image/'):
                return None
            
            file.seek(0)
            with Image.open(file) as img:
                # Convert to RGB if necessary
                if img.mode in ('RGBA', 'LA', 'P'):
                    img = img.convert('RGB')
                
                # Generate thumbnail
                img.thumbnail(size, Image.Resampling.LANCZOS)
                
                # Save to bytes
                thumbnail_io = BytesIO()
                img.save(thumbnail_io, format='JPEG', quality=85)
                thumbnail_io.seek(0)
                
                return thumbnail_io.getvalue()
        
        except Exception:
            return None
        finally:
            file.seek(0)


class PDFService:
    """
    PDF generation and manipulation service.
    """
    
    def __init__(self):
        self.temp_dir = tempfile.gettempdir()
    
    def generate_from_template(
        self, 
        template: DocumentTemplate, 
        data: Dict[str, Any]
    ) -> bytes:
        """
        Generate PDF from document template.
        
        Args:
            template: Document template
            data: Template data
            
        Returns:
            Generated PDF content
        """
        # This is a simplified implementation
        # In production, use libraries like ReportLab, WeasyPrint, or Puppeteer
        
        try:
            from reportlab.pdfgen import canvas
            from reportlab.lib.pagesizes import letter
            
            # Create PDF in memory
            buffer = BytesIO()
            p = canvas.Canvas(buffer, pagesize=letter)
            
            # Add content based on template data
            y_position = 750
            p.drawString(100, y_position, f"Document: {template.name}")
            y_position -= 30
            
            for key, value in data.items():
                p.drawString(100, y_position, f"{key}: {value}")
                y_position -= 20
                if y_position < 100:
                    p.showPage()
                    y_position = 750
            
            p.save()
            buffer.seek(0)
            return buffer.getvalue()
        
        except ImportError:
            # Fallback if ReportLab not available
            return self._generate_simple_pdf(template, data)
    
    def _generate_simple_pdf(self, template: DocumentTemplate, data: Dict[str, Any]) -> bytes:
        """Generate simple PDF without ReportLab."""
        # Create basic HTML content
        html_content = f"""
        <!DOCTYPE html>
        <html>
        <head>
            <title>{template.name}</title>
            <style>
                body {{ font-family: Arial, sans-serif; margin: 40px; }}
                h1 {{ color: #333; }}
                .data-row {{ margin: 10px 0; }}
            </style>
        </head>
        <body>
            <h1>{template.name}</h1>
        """
        
        for key, value in data.items():
            html_content += f'<div class="data-row"><strong>{key}:</strong> {value}</div>'
        
        html_content += """
        </body>
        </html>
        """
        
        return html_content.encode('utf-8')
    
    def add_watermark(
        self, 
        file: UploadedFile, 
        watermark_text: str, 
        position: str = 'diagonal'
    ) -> bytes:
        """
        Add watermark to PDF file.
        
        Args:
            file: PDF file
            watermark_text: Text to watermark
            position: Watermark position
            
        Returns:
            Watermarked PDF content
        """
        # This is a mock implementation
        # In production, use PyPDF2 or similar library
        
        file.seek(0)
        content = file.read()
        
        # Mock watermarking - in reality, this would modify the PDF
        watermark_info = f"\n<!-- WATERMARK: {watermark_text} -->\n".encode()
        
        return watermark_info + content
    
    def merge_pdfs(self, pdf_files: List[UploadedFile]) -> bytes:
        """
        Merge multiple PDF files.
        
        Args:
            pdf_files: List of PDF files to merge
            
        Returns:
            Merged PDF content
        """
        # Mock implementation
        # In production, use PyPDF2.PdfMerger
        
        merged_content = b""
        for pdf_file in pdf_files:
            pdf_file.seek(0)
            content = pdf_file.read()
            merged_content += content + b"\n<!-- PAGE_BREAK -->\n"
        
        return merged_content


class OCRService:
    """
    Optical Character Recognition service.
    """
    
    def extract_text(self, file: UploadedFile) -> str:
        """
        Extract text from image or PDF file using OCR.
        
        Args:
            file: File to extract text from
            
        Returns:
            Extracted text
        """
        try:
            # Mock OCR implementation
            # In production, use Tesseract, AWS Textract, or Google Vision API
            
            file_extension = file.name.lower().split('.')[-1]
            
            if file_extension in ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'tiff']:
                return self._extract_from_image(file)
            elif file_extension == 'pdf':
                return self._extract_from_pdf(file)
            else:
                return ""
        
        except Exception as e:
            print(f"OCR extraction failed: {e}")
            return ""
    
    def _extract_from_image(self, file: UploadedFile) -> str:
        """Extract text from image file."""
        try:
            # Open image and run OCR
            image = Image.open(file)
            text = pytesseract.image_to_string(image)
            return text.strip()
        except Exception as e:
            return f"Failed to extract text: {e}"
    
    def _extract_from_pdf(self, file: UploadedFile) -> str:
        """Extract text from PDF file."""
        # Mock implementation
        return f"Extracted text from PDF: {file.name}"
    
    def get_confidence_score(self, text: str) -> float:
        """
        Get confidence score for extracted text.
        
        Args:
            text: Extracted text
            
        Returns:
            Confidence score (0.0 to 1.0)
        """
        # Mock confidence calculation
        if len(text) > 50:
            return 0.95
        elif len(text) > 20:
            return 0.80
        else:
            return 0.60


class DocumentSearchService:
    """
    Document search and indexing service.
    """
    
    def __init__(self):
        # In production, initialize Elasticsearch or similar search engine
        self.search_enabled = hasattr(settings, 'ELASTICSEARCH_URL')
    
    def index_document(self, tenant_id: str, document_data: Dict[str, Any]) -> bool:
        """
        Index document for search.
        
        Args:
            tenant_id: Tenant identifier
            document_data: Document data to index
            
        Returns:
            True if successfully indexed
        """
        if not self.search_enabled:
            return True  # Mock success
        
        try:
            # In production, use Elasticsearch client
            index_name = f"documents_{tenant_id.lower()}"
            
            # Mock indexing
            print(f"Indexing document {document_data.get('id')} in {index_name}")
            return True
        
        except Exception as e:
            print(f"Failed to index document: {e}")
            return False
    
    def search_documents(
        self, 
        tenant_id: str, 
        query: str, 
        filters: Dict[str, Any] = None
    ) -> List[Dict[str, Any]]:
        """
        Search documents.
        
        Args:
            tenant_id: Tenant identifier
            query: Search query
            filters: Additional filters
            
        Returns:
            List of matching documents
        """
        if not self.search_enabled:
            return []  # Mock empty results
        
        # Mock search results
        return [
            {
                'id': '123',
                'title': 'Mock Document',
                'content': 'This is a mock search result',
                'score': 0.95
            }
        ]
    
    def update_document_index(self, tenant_id: str, document_id: str, data: Dict[str, Any]):
        """Update document in search index."""
        if self.search_enabled:
            # Mock update
            print(f"Updating document {document_id} in search index")
    
    def remove_from_index(self, tenant_id: str, document_id: str):
        """Remove document from search index."""
        if self.search_enabled:
            # Mock removal
            print(f"Removing document {document_id} from search index")


class DocumentProcessingService:
    """
    Orchestrates document processing workflows.
    """
    
    def __init__(self):
        self.storage_service = FileStorageService()
        self.ocr_service = OCRService()
        self.search_service = DocumentSearchService()
        self.pdf_service = PDFService()
    
    def start_processing(
        self, 
        document: Document, 
        operations: List[str]
    ) -> DocumentProcess:
        """
        Start document processing workflow.
        
        Args:
            document: Document to process
            operations: List of operations to perform
            
        Returns:
            DocumentProcess instance
        """
        # Create process record
        process = DocumentProcess.objects.create(
            tenant=document.tenant,
            document=document,
            process_type='WORKFLOW',
            status='PROCESSING'
        )
        
        # Execute operations
        results = {}
        for operation in operations:
            try:
                result = self._execute_operation(document, operation)
                results[operation] = result
            except Exception as e:
                process.mark_failed(f"Failed to execute {operation}: {str(e)}")
                return process
        
        # Mark as completed
        process.mark_completed(results)
        return process
    
    def _execute_operation(self, document: Document, operation: str) -> Dict[str, Any]:
        """Execute a specific processing operation."""
        if operation == 'OCR':
            return self._process_ocr(document)
        elif operation == 'INDEX':
            return self._process_indexing(document)
        elif operation == 'THUMBNAIL':
            return self._process_thumbnail(document)
        elif operation == 'VIRUS_SCAN':
            return self._process_virus_scan(document)
        elif operation == 'WATERMARK':
            return self._process_watermark(document)
        else:
            raise ValueError(f"Unknown operation: {operation}")
    
    def _process_ocr(self, document: Document) -> Dict[str, Any]:
        """Process OCR extraction."""
        if not document.file:
            return {'status': 'skipped', 'reason': 'No file attached'}
        
        extracted_text = self.ocr_service.extract_text(document.file)
        
        # Update document with extracted text
        document.extracted_text = extracted_text
        document.save(update_fields=['extracted_text'])
        
        return {
            'status': 'completed',
            'extracted_length': len(extracted_text),
            'confidence': self.ocr_service.get_confidence_score(extracted_text)
        }
    
    def _process_indexing(self, document: Document) -> Dict[str, Any]:
        """Process search indexing."""
        document_data = {
            'id': str(document.id),
            'title': document.title,
            'content': document.extracted_text or '',
            'category': document.category.name,
            'tags': document.tags
        }
        
        success = self.search_service.index_document(
            tenant_id=document.tenant.tenant_id,
            document_data=document_data
        )
        
        return {
            'status': 'completed' if success else 'failed',
            'indexed': success
        }
    
    def _process_thumbnail(self, document: Document) -> Dict[str, Any]:
        """Process thumbnail generation."""
        if not document.file or not document.file_type.startswith('image/'):
            return {'status': 'skipped', 'reason': 'Not an image file'}
        
        thumbnail = self.storage_service.generate_thumbnail(document.file)
        
        if thumbnail:
            # In production, save thumbnail to storage
            return {
                'status': 'completed',
                'thumbnail_size': len(thumbnail)
            }
        else:
            return {'status': 'failed', 'reason': 'Could not generate thumbnail'}
    
    def _process_virus_scan(self, document: Document) -> Dict[str, Any]:
        """Process virus scanning."""
        if not document.file:
            return {'status': 'skipped', 'reason': 'No file attached'}
        
        scan_result = self.storage_service.scan_for_virus(document.file)
        
        return {
            'status': 'completed',
            'clean': scan_result['is_clean'],
            'threats': scan_result['threats']
        }
    
    def _process_watermark(self, document: Document) -> Dict[str, Any]:
        """Process watermarking."""
        if not document.file or document.file_type != 'application/pdf':
            return {'status': 'skipped', 'reason': 'Not a PDF file'}
        
        watermark_text = f"CONFIDENTIAL - {document.tenant.name}"
        watermarked_content = self.pdf_service.add_watermark(
            document.file,
            watermark_text
        )
        
        # In production, save watermarked version
        return {
            'status': 'completed',
            'watermark_applied': True,
            'watermarked_size': len(watermarked_content)
        }


class ESignatureService:
    """
    E-signature integration service.
    """
    
    def __init__(self):
        self.providers = {
            'DOCUSIGN': self._get_docusign_client,
            'ADOBE_SIGN': self._get_adobe_sign_client,
            'HELLOSIGN': self._get_hellosign_client
        }
    
    def send_for_signature(self, signature_request) -> Dict[str, Any]:
        """
        Send document for e-signature.
        
        Args:
            signature_request: SignatureRequest instance
            
        Returns:
            Result of signature request
        """
        provider = signature_request.provider
        
        if provider == 'INTERNAL':
            return self._handle_internal_signature(signature_request)
        elif provider in self.providers:
            client = self.providers[provider]()
            return self._send_to_provider(client, signature_request)
        else:
            raise ValueError(f"Unsupported signature provider: {provider}")
    
    def _handle_internal_signature(self, signature_request) -> Dict[str, Any]:
        """Handle internal signature workflow."""
        # Mock internal signature handling
        return {
            'status': 'sent',
            'provider_id': str(uuid.uuid4()),
            'signing_url': f"/documents/sign/{signature_request.request_id}/",
            'expires_at': timezone.now() + timedelta(days=30)
        }
    
    def _get_docusign_client(self):
        """Get DocuSign API client."""
        # Mock DocuSign client
        return MockSignatureClient('DocuSign')
    
    def _get_adobe_sign_client(self):
        """Get Adobe Sign API client."""
        # Mock Adobe Sign client
        return MockSignatureClient('Adobe Sign')
    
    def _get_hellosign_client(self):
        """Get HelloSign API client."""
        # Mock HelloSign client
        return MockSignatureClient('HelloSign')
    
    def _send_to_provider(self, client, signature_request) -> Dict[str, Any]:
        """Send signature request to external provider."""
        return client.send_signature_request(signature_request)
    
    def check_signature_status(self, signature_request) -> Dict[str, Any]:
        """Check signature status from provider."""
        provider = signature_request.provider
        
        if provider == 'INTERNAL':
            return {'status': signature_request.status}
        else:
            # Mock status check
            return {'status': 'pending'}


class MockSignatureClient:
    """Mock signature provider client for testing."""
    
    def __init__(self, provider_name: str):
        self.provider_name = provider_name
    
    def send_signature_request(self, signature_request) -> Dict[str, Any]:
        """Mock sending signature request."""
        return {
            'status': 'sent',
            'provider_id': f"{self.provider_name.lower()}_{uuid.uuid4()}",
            'signing_url': f"https://{self.provider_name.lower()}.com/sign/{uuid.uuid4()}",
            'expires_at': timezone.now() + timedelta(days=30)
        }


class DocumentWorkflowService:
    """
    Document workflow automation service.
    """
    
    def __init__(self):
        self.processing_service = DocumentProcessingService()
        self.signature_service = ESignatureService()
    
    def trigger_workflow(self, document: Document):
        """
        Trigger automated workflows for a document.
        
        Args:
            document: Document that may trigger workflows
        """
        # Find matching workflows
        workflows = document.category.workflows.filter(is_active=True)
        
        for workflow in workflows:
            if self._should_trigger_workflow(document, workflow):
                self._execute_workflow(document, workflow)
    
    def _should_trigger_workflow(self, document: Document, workflow) -> bool:
        """Check if workflow should be triggered for document."""
        # Check category trigger
        if workflow.trigger_category and workflow.trigger_category != document.category:
            return False
        
        # Check folder trigger
        if workflow.trigger_folder and workflow.trigger_folder != document.folder:
            return False
        
        # Check additional conditions
        conditions = workflow.trigger_conditions
        if conditions:
            # Implement condition checking logic
            pass
        
        return True
    
    def _execute_workflow(self, document: Document, workflow):
        """Execute workflow for document."""
        # Create workflow process
        process = DocumentWorkflowProcess.objects.create(
            tenant=document.tenant,
            document=document,
            workflow=workflow,
            started_by=document.uploaded_by,
            status='IN_PROGRESS'
        )
        
        # Execute workflow steps
        steps = workflow.steps.order_by('step_order')
        
        for step in steps:
            if not self._execute_workflow_step(process, step):
                process.status = 'FAILED'
                process.save()
                break
        else:
            # All steps completed successfully
            process.status = 'COMPLETED'
            process.save()
    
    def _execute_workflow_step(self, process: DocumentWorkflowProcess, step) -> bool:
        """Execute individual workflow step."""
        try:
            if step.step_type == 'APPROVAL':
                return self._handle_approval_step(process, step)
            elif step.step_type == 'PROCESSING':
                return self._handle_processing_step(process, step)
            elif step.step_type == 'NOTIFICATION':
                return self._handle_notification_step(process, step)
            else:
                return True  # Unknown step types are skipped
        
        except Exception as e:
            print(f"Workflow step failed: {e}")
            return False
    
    def _handle_approval_step(self, process: DocumentWorkflowProcess, step) -> bool:
        """Handle approval workflow step."""
        # Set current step
        process.current_step = step
        process.status = 'PENDING'
        process.save()
        
        # In production, send notification to assignee
        # For now, return True to continue workflow
        return True
    
    def _handle_processing_step(self, process: DocumentWorkflowProcess, step) -> bool:
        """Handle processing workflow step."""
        operations = step.step_config.get('operations', [])
        
        if operations:
            processing_result = self.processing_service.start_processing(
                process.document,
                operations
            )
            return processing_result.status == 'COMPLETED'
        
        return True
    
    def _handle_notification_step(self, process: DocumentWorkflowProcess, step) -> bool:
        """Handle notification workflow step."""
        # Mock notification sending
        print(f"Sending notification for workflow step: {step.name}")
        return True