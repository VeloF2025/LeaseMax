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

from django.contrib.auth import get_user_model

User = get_user_model()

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
    Enhanced Optical Character Recognition service with advanced features.
    """
    
    def __init__(self):
        self.supported_formats = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'tiff', 'pdf']
        self.languages = ['en', 'es', 'fr', 'de']  # Supported languages
    
    def extract_text(self, file: UploadedFile, language: str = 'en', advanced_options: Dict[str, Any] = None) -> Dict[str, Any]:
        """
        Extract text from image or PDF file using OCR with advanced features.
        
        Args:
            file: File to extract text from
            language: Language for OCR processing
            advanced_options: Additional OCR options
            
        Returns:
            Dictionary with extraction results and metadata
        """
        start_time = datetime.now()
        advanced_options = advanced_options or {}
        
        try:
            file_extension = file.name.lower().split('.')[-1]
            
            if file_extension not in self.supported_formats:
                raise ValueError(f"Unsupported file format: {file_extension}")
            
            results = {
                'extracted_text': '',
                'confidence_score': 0.0,
                'language_detected': language,
                'page_count': 0,
                'processing_time': 0.0,
                'metadata': {
                    'file_type': file_extension,
                    'file_size': file.size,
                    'ocr_engine': 'enhanced_ocr_v2'
                },
                'pages': [],
                'text_blocks': [],
                'word_count': 0,
                'character_count': 0
            }
            
            if file_extension in ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'tiff']:
                results = self._extract_from_image(file, language, advanced_options, results)
            elif file_extension == 'pdf':
                results = self._extract_from_pdf(file, language, advanced_options, results)
            
            # Calculate processing time
            end_time = datetime.now()
            results['processing_time'] = (end_time - start_time).total_seconds()
            
            # Update text statistics
            if results['extracted_text']:
                results['word_count'] = len(results['extracted_text'].split())
                results['character_count'] = len(results['extracted_text'])
            
            return results
        
        except Exception as e:
            return {
                'extracted_text': '',
                'confidence_score': 0.0,
                'error': str(e),
                'processing_time': (datetime.now() - start_time).total_seconds()
            }
    
    def _extract_from_image(self, file: UploadedFile, language: str, options: Dict[str, Any], results: Dict[str, Any]) -> Dict[str, Any]:
        """Extract text from image file with advanced OCR."""
        try:
            # In production, use Tesseract, AWS Textract, or Google Vision API
            image = Image.open(file)
            
            # Mock advanced OCR processing
            if hasattr(pytesseract, 'image_to_string'):
                # Use Tesseract if available
                config = f'--oem 3 --psm 6 -l {language}'
                text = pytesseract.image_to_string(image, config=config)
            else:
                # Fallback mock implementation
                text = f"Mock OCR extraction from image: {file.name}\n"
                text += "Sample extracted text with various confidence levels.\n"
                text += "This would contain the actual OCR results in production."
            
            results['extracted_text'] = text.strip()
            results['confidence_score'] = self.calculate_confidence(text)
            results['page_count'] = 1
            
            # Mock page-level results
            results['pages'] = [{
                'page_number': 1,
                'text': results['extracted_text'],
                'confidence': results['confidence_score'],
                'dimensions': {
                    'width': image.width if hasattr(image, 'width') else 0,
                    'height': image.height if hasattr(image, 'height') else 0
                }
            }]
            
            # Mock text blocks with bounding boxes
            results['text_blocks'] = self._generate_text_blocks(results['extracted_text'])
            
            return results
            
        except Exception as e:
            results['extracted_text'] = ''
            results['error'] = str(e)
            return results
    
    def _extract_from_pdf(self, file: UploadedFile, language: str, options: Dict[str, Any], results: Dict[str, Any]) -> Dict[str, Any]:
        """Extract text from PDF file with page-level processing."""
        try:
            # In production, use PyMuPDF, pdfplumber, or similar
            # Mock PDF processing
            mock_pages = [
                f"Page 1 content from PDF: {file.name}\nThis is sample text that would be extracted.",
                f"Page 2 content with more detailed information.\nIncluding various text formatting."
            ]
            
            full_text = '\n\n'.join(mock_pages)
            results['extracted_text'] = full_text
            results['confidence_score'] = self.calculate_confidence(full_text)
            results['page_count'] = len(mock_pages)
            
            # Mock page-level results
            results['pages'] = [
                {
                    'page_number': i + 1,
                    'text': page_text,
                    'confidence': self.calculate_confidence(page_text),
                    'dimensions': {'width': 612, 'height': 792}  # Standard US Letter
                }
                for i, page_text in enumerate(mock_pages)
            ]
            
            return results
            
        except Exception as e:
            results['extracted_text'] = ''
            results['error'] = str(e)
            return results
    
    def _generate_text_blocks(self, text: str) -> List[Dict[str, Any]]:
        """Generate mock text blocks with bounding boxes."""
        if not text:
            return []
        
        words = text.split()
        blocks = []
        
        # Mock bounding boxes for each word
        y_position = 100
        x_position = 50
        
        for i, word in enumerate(words[:20]):  # Limit to first 20 words
            blocks.append({
                'text': word,
                'confidence': min(1.0, 0.7 + (i % 3) * 0.1),
                'bounding_box': {
                    'x': x_position,
                    'y': y_position,
                    'width': len(word) * 8,  # Approximate width
                    'height': 16
                }
            })
            
            x_position += len(word) * 8 + 10
            if x_position > 500:  # Wrap to next line
                x_position = 50
                y_position += 20
        
        return blocks
    
    def calculate_confidence(self, text: str) -> float:
        """
        Calculate confidence score for extracted text based on various factors.
        
        Args:
            text: Extracted text
            
        Returns:
            Confidence score (0.0 to 1.0)
        """
        if not text:
            return 0.0
        
        # Factors affecting confidence
        length_factor = min(1.0, len(text) / 1000)  # Longer text generally more reliable
        word_count = len(text.split())
        word_factor = min(1.0, word_count / 100)
        
        # Check for common OCR issues
        special_chars = sum(1 for c in text if not c.isalnum() and c not in ' \n\t.,!?-')
        special_char_penalty = min(0.3, special_chars / len(text))
        
        # Base confidence calculation
        base_confidence = 0.6
        confidence = base_confidence + (length_factor * 0.2) + (word_factor * 0.15)
        confidence -= special_char_penalty
        
        return max(0.0, min(1.0, confidence))
    
    def detect_language(self, text: str) -> str:
        """
        Detect language of extracted text.
        
        Args:
            text: Text to analyze
            
        Returns:
            Language code
        """
        # Mock language detection
        # In production, use langdetect or similar
        common_english_words = ['the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of']
        text_lower = text.lower()
        english_matches = sum(1 for word in common_english_words if word in text_lower)
        
        return 'en' if english_matches > 2 else 'unknown'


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


class VirusScanService:
    """
    Enhanced virus scanning service with multiple engines and detailed reporting.
    """
    
    def __init__(self):
        self.scan_engines = ['clamav', 'windows_defender', 'internal']
        self.max_file_size = 100 * 1024 * 1024  # 100MB limit
    
    def scan_file(self, file: UploadedFile, deep_scan: bool = False) -> Dict[str, Any]:
        """
        Comprehensive virus scanning with multiple engines.
        
        Args:
            file: File to scan
            deep_scan: Whether to perform deep scanning
            
        Returns:
            Detailed scan results
        """
        scan_start = datetime.now()
        
        results = {
            'is_clean': True,
            'threats': [],
            'scan_engines': [],
            'scan_duration': 0.0,
            'file_info': {
                'name': file.name,
                'size': file.size,
                'type': getattr(file, 'content_type', 'unknown')
            },
            'scan_metadata': {
                'deep_scan': deep_scan,
                'engines_used': 0,
                'scan_time': timezone.now().isoformat()
            }
        }
        
        try:
            # Check file size
            if file.size > self.max_file_size:
                results['threats'].append({
                    'type': 'file_size_exceeded',
                    'description': f'File size {file.size} exceeds maximum allowed size',
                    'severity': 'medium'
                })
                results['is_clean'] = False
                return results
            
            # Perform signature-based scanning
            signature_result = self._scan_signatures(file)
            results['scan_engines'].append(signature_result)
            
            if not signature_result['clean']:
                results['is_clean'] = False
                results['threats'].extend(signature_result['threats'])
            
            # Perform heuristic scanning if deep scan enabled
            if deep_scan:
                heuristic_result = self._scan_heuristics(file)
                results['scan_engines'].append(heuristic_result)
                
                if not heuristic_result['clean']:
                    results['is_clean'] = False
                    results['threats'].extend(heuristic_result['threats'])
            
            # Cloud-based scanning (mock)
            cloud_result = self._scan_cloud_service(file)
            results['scan_engines'].append(cloud_result)
            
            if not cloud_result['clean']:
                results['is_clean'] = False
                results['threats'].extend(cloud_result['threats'])
            
            results['scan_metadata']['engines_used'] = len(results['scan_engines'])
            
        except Exception as e:
            results['threats'].append({
                'type': 'scan_error',
                'description': f'Scanning error: {str(e)}',
                'severity': 'high'
            })
            results['is_clean'] = False
        
        # Calculate scan duration
        scan_end = datetime.now()
        results['scan_duration'] = (scan_end - scan_start).total_seconds()
        
        return results
    
    def _scan_signatures(self, file: UploadedFile) -> Dict[str, Any]:
        """Signature-based virus scanning."""
        file.seek(0)
        content = file.read(min(10240, file.size))  # Read first 10KB for signature check
        file.seek(0)
        
        result = {
            'engine': 'signature_scanner',
            'clean': True,
            'threats': [],
            'scan_time': 0.5  # Mock scan time
        }
        
        # Check for known malicious signatures
        malicious_signatures = [
            b'EICAR-STANDARD-ANTIVIRUS-TEST-FILE',
            b'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR',
            b'\x4d\x5a\x90\x00',  # PE executable header (simplified check)
        ]
        
        for signature in malicious_signatures:
            if signature in content:
                result['clean'] = False
                result['threats'].append({
                    'type': 'malicious_signature',
                    'description': 'Known malicious signature detected',
                    'severity': 'high',
                    'signature': signature.decode('utf-8', errors='ignore')[:50]
                })
                break
        
        return result
    
    def _scan_heuristics(self, file: UploadedFile) -> Dict[str, Any]:
        """Heuristic-based scanning for suspicious patterns."""
        result = {
            'engine': 'heuristic_scanner',
            'clean': True,
            'threats': [],
            'scan_time': 1.2  # Mock scan time
        }
        
        try:
            file.seek(0)
            content = file.read(min(50000, file.size))  # Read up to 50KB
            file.seek(0)
            
            suspicious_patterns = {
                'high_entropy': len(set(content)) / len(content) if content else 0,
                'executable_patterns': content.count(b'\x00\x00') / len(content) if content else 0,
                'script_injections': any(pattern in content.lower() for pattern in [
                    b'<script', b'javascript:', b'vbscript:', b'eval('
                ])
            }
            
            # Check for high entropy (potential encryption/packing)
            if suspicious_patterns['high_entropy'] > 0.8:
                result['threats'].append({
                    'type': 'high_entropy',
                    'description': 'File has high entropy, possibly packed or encrypted',
                    'severity': 'medium'
                })
                result['clean'] = False
            
            # Check for script injections
            if suspicious_patterns['script_injections']:
                result['threats'].append({
                    'type': 'script_injection',
                    'description': 'Potential script injection patterns detected',
                    'severity': 'high'
                })
                result['clean'] = False
        
        except Exception as e:
            result['threats'].append({
                'type': 'heuristic_error',
                'description': f'Heuristic scanning error: {str(e)}',
                'severity': 'low'
            })
        
        return result
    
    def _scan_cloud_service(self, file: UploadedFile) -> Dict[str, Any]:
        """Mock cloud-based virus scanning service."""
        result = {
            'engine': 'cloud_scanner',
            'clean': True,
            'threats': [],
            'scan_time': 2.0  # Mock scan time
        }
        
        # Mock cloud service response
        # In production, integrate with VirusTotal, Windows Defender API, etc.
        
        # Simulate random threat detection for testing
        import random
        if random.random() < 0.05:  # 5% chance of detecting a "threat" for testing
            result['clean'] = False
            result['threats'].append({
                'type': 'cloud_detection',
                'description': 'Suspicious file detected by cloud service',
                'severity': 'medium',
                'confidence': 0.75
            })
        
        return result
    
    def quarantine_file(self, file_path: str, threat_info: Dict[str, Any]) -> bool:
        """Quarantine a file that failed virus scanning."""
        try:
            # In production, move file to quarantine directory
            # For now, just log the quarantine action
            quarantine_info = {
                'file_path': file_path,
                'quarantine_time': timezone.now().isoformat(),
                'threat_info': threat_info,
                'quarantine_id': str(uuid.uuid4())
            }
            
            # Log quarantine action
            print(f"File quarantined: {quarantine_info}")
            return True
        
        except Exception as e:
            print(f"Failed to quarantine file: {e}")
            return False


class TemplateService:
    """
    Template processing service for document generation.
    """
    
    def __init__(self):
        self.variable_pattern = r'\{\{\s*([^}]+)\s*\}\}'  # {{variable}} pattern
        self.supported_formats = ['pdf', 'docx', 'html']
    
    def extract_variables(self, template: 'DocumentTemplate') -> List[Dict[str, Any]]:
        """
        Extract variables from template content.
        
        Args:
            template: DocumentTemplate instance
            
        Returns:
            List of variable definitions
        """
        import re
        
        variables = []
        
        try:
            # For now, extract from template_data or mock variables
            if template.template_data and 'variables' in template.template_data:
                return template.template_data['variables']
            
            # Mock variable extraction
            # In production, parse template file content
            mock_variables = [
                {
                    'name': 'document_title',
                    'type': 'text',
                    'required': True,
                    'description': 'Title of the document',
                    'default_value': ''
                },
                {
                    'name': 'client_name',
                    'type': 'text',
                    'required': True,
                    'description': 'Name of the client',
                    'default_value': ''
                },
                {
                    'name': 'date',
                    'type': 'date',
                    'required': False,
                    'description': 'Document date',
                    'default_value': timezone.now().strftime('%Y-%m-%d')
                },
                {
                    'name': 'amount',
                    'type': 'number',
                    'required': False,
                    'description': 'Amount value',
                    'default_value': '0.00'
                }
            ]
            
            return mock_variables
            
        except Exception as e:
            print(f"Error extracting template variables: {e}")
            return []
    
    def render_template(self, template: 'DocumentTemplate', data: Dict[str, Any], preview_mode: bool = False) -> bytes:
        """
        Render template with provided data.
        
        Args:
            template: DocumentTemplate instance
            data: Data to substitute in template
            preview_mode: Whether this is a preview render
            
        Returns:
            Rendered content as bytes
        """
        try:
            if template.output_format == 'PDF':
                return self._render_pdf_template(template, data, preview_mode)
            elif template.output_format == 'DOCX':
                return self._render_docx_template(template, data, preview_mode)
            else:  # HTML
                return self._render_html_template(template, data, preview_mode)
                
        except Exception as e:
            error_content = f"Template rendering error: {str(e)}"
            return error_content.encode('utf-8')
    
    def _render_pdf_template(self, template: 'DocumentTemplate', data: Dict[str, Any], preview_mode: bool) -> bytes:
        """Render PDF template."""
        try:
            # Use existing PDFService
            pdf_service = PDFService()
            
            if preview_mode:
                # Add preview watermark
                data['_preview_mode'] = True
                data['_watermark'] = 'PREVIEW'
            
            return pdf_service.generate_from_template(template, data)
            
        except Exception as e:
            # Fallback to simple text PDF
            content = f"Template: {template.name}\n\n"
            content += "Data:\n"
            for key, value in data.items():
                content += f"{key}: {value}\n"
            
            if preview_mode:
                content = "[PREVIEW MODE]\n\n" + content
            
            return content.encode('utf-8')
    
    def _render_docx_template(self, template: 'DocumentTemplate', data: Dict[str, Any], preview_mode: bool) -> bytes:
        """Render DOCX template."""
        # Mock DOCX generation
        # In production, use python-docx or similar
        
        content = f"Document: {template.name}\n\n"
        
        if preview_mode:
            content = "[PREVIEW MODE]\n\n" + content
        
        for key, value in data.items():
            content += f"{key}: {value}\n"
        
        # Mock DOCX structure
        docx_content = f"""
        <?xml version='1.0'?>
        <document>
            <body>
                <p>{content.replace(chr(10), '</p><p>')}</p>
            </body>
        </document>
        """
        
        return docx_content.encode('utf-8')
    
    def _render_html_template(self, template: 'DocumentTemplate', data: Dict[str, Any], preview_mode: bool) -> bytes:
        """Render HTML template."""
        html_content = f"""
        <!DOCTYPE html>
        <html>
        <head>
            <title>{template.name}</title>
            <style>
                body {{ font-family: Arial, sans-serif; margin: 40px; }}
                h1 {{ color: #333; }}
                .data-row {{ margin: 10px 0; }}
                .preview {{ background: #ffeb3b; padding: 10px; margin-bottom: 20px; }}
            </style>
        </head>
        <body>
        """
        
        if preview_mode:
            html_content += '<div class="preview">PREVIEW MODE</div>'
        
        html_content += f'<h1>{template.name}</h1>'
        
        for key, value in data.items():
            html_content += f'<div class="data-row"><strong>{key}:</strong> {value}</div>'
        
        html_content += """
        </body>
        </html>
        """
        
        return html_content.encode('utf-8')
    
    def validate_template_data(self, template: 'DocumentTemplate', data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Validate template data against template requirements.
        
        Args:
            template: DocumentTemplate instance
            data: Data to validate
            
        Returns:
            Validation results
        """
        variables = self.extract_variables(template)
        validation_results = {
            'is_valid': True,
            'errors': [],
            'warnings': [],
            'missing_required': [],
            'extra_fields': []
        }
        
        # Get required variable names
        required_vars = {var['name'] for var in variables if var.get('required', False)}
        provided_vars = set(data.keys())
        
        # Check for missing required variables
        missing_required = required_vars - provided_vars
        if missing_required:
            validation_results['is_valid'] = False
            validation_results['missing_required'] = list(missing_required)
            validation_results['errors'].append(
                f"Missing required variables: {', '.join(missing_required)}"
            )
        
        # Check for extra fields
        all_var_names = {var['name'] for var in variables}
        extra_fields = provided_vars - all_var_names
        if extra_fields:
            validation_results['extra_fields'] = list(extra_fields)
            validation_results['warnings'].append(
                f"Extra fields provided: {', '.join(extra_fields)}"
            )
        
        # Type validation
        for var in variables:
            var_name = var['name']
            if var_name in data:
                expected_type = var.get('type', 'text')
                value = data[var_name]
                
                if expected_type == 'number' and not isinstance(value, (int, float)):
                    try:
                        float(value)
                    except (ValueError, TypeError):
                        validation_results['errors'].append(
                            f"Variable '{var_name}' should be a number, got: {type(value).__name__}"
                        )
                        validation_results['is_valid'] = False
        
        return validation_results


class VersionControlService:
    """
    Document version control service with advanced features.
    """
    
    def __init__(self):
        self.max_versions = 50  # Maximum versions to keep
    
    def create_version(self, document: 'Document', file: UploadedFile, user: User, 
                     change_summary: str = '', auto_merge: bool = False) -> 'DocumentVersion':
        """
        Create a new document version with enhanced features.
        
        Args:
            document: Document to version
            file: New file content
            user: User creating the version
            change_summary: Description of changes
            auto_merge: Whether to auto-merge compatible changes
            
        Returns:
            Created DocumentVersion instance
        """
        try:
            # Check for version conflicts if auto_merge is enabled
            if auto_merge:
                conflict_check = self._check_version_conflicts(document, file)
                if conflict_check['has_conflicts']:
                    raise ValueError(f"Version conflicts detected: {conflict_check['conflicts']}")
            
            # Create version using document's method
            version = document.create_version(
                file=file,
                uploaded_by=user,
                change_summary=change_summary
            )
            
            # Cleanup old versions if limit exceeded
            self._cleanup_old_versions(document)
            
            # Generate version diff if possible
            if document.versions.count() > 1:
                self._generate_version_diff(document, version)
            
            return version
            
        except Exception as e:
            raise ValueError(f"Failed to create version: {str(e)}")
    
    def rollback_to_version(self, document: 'Document', version_number: int, user: User) -> 'DocumentVersion':
        """
        Rollback document to a specific version.
        
        Args:
            document: Document to rollback
            version_number: Version number to rollback to
            user: User performing rollback
            
        Returns:
            New version created from rollback
        """
        try:
            # Get the target version
            target_version = document.versions.get(version_number=version_number)
            
            # Create new version with rollback content
            rollback_version = self.create_version(
                document=document,
                file=target_version.file,
                user=user,
                change_summary=f'Rollback to version {version_number}'
            )
            
            # Update document's main file reference
            document.file = target_version.file
            document.save(update_fields=['file', 'updated_at'])
            
            return rollback_version
            
        except Exception as e:
            raise ValueError(f"Failed to rollback to version {version_number}: {str(e)}")
    
    def compare_versions(self, document: 'Document', version1: int, version2: int) -> Dict[str, Any]:
        """
        Compare two versions of a document.
        
        Args:
            document: Document to compare versions for
            version1: First version number
            version2: Second version number
            
        Returns:
            Comparison results
        """
        try:
            v1 = document.versions.get(version_number=version1)
            v2 = document.versions.get(version_number=version2)
            
            comparison = {
                'version1': {
                    'number': v1.version_number,
                    'created_at': v1.created_at,
                    'uploaded_by': v1.uploaded_by.get_full_name(),
                    'change_summary': v1.change_summary,
                    'file_size': v1.file_size,
                    'file_hash': v1.file_hash
                },
                'version2': {
                    'number': v2.version_number,
                    'created_at': v2.created_at,
                    'uploaded_by': v2.uploaded_by.get_full_name(),
                    'change_summary': v2.change_summary,
                    'file_size': v2.file_size,
                    'file_hash': v2.file_hash
                },
                'differences': {
                    'size_change': v2.file_size - v1.file_size,
                    'hash_changed': v1.file_hash != v2.file_hash,
                    'time_difference': (v2.created_at - v1.created_at).total_seconds(),
                    'different_authors': v1.uploaded_by != v2.uploaded_by
                }
            }
            
            return comparison
            
        except Exception as e:
            raise ValueError(f"Failed to compare versions: {str(e)}")
    
    def _check_version_conflicts(self, document: 'Document', new_file: UploadedFile) -> Dict[str, Any]:
        """Check for potential version conflicts."""
        # Mock conflict detection
        return {
            'has_conflicts': False,
            'conflicts': []
        }
    
    def _cleanup_old_versions(self, document: 'Document'):
        """Remove old versions if limit exceeded."""
        versions = document.versions.order_by('-version_number')
        if versions.count() > self.max_versions:
            # Keep the latest versions, delete oldest
            versions_to_delete = versions[self.max_versions:]
            for version in versions_to_delete:
                version.delete()
    
    def _generate_version_diff(self, document: 'Document', new_version: 'DocumentVersion'):
        """Generate diff between versions."""
        # Mock diff generation
        # In production, implement actual file diffing
        pass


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
    
    def __init__(self):
        self.providers = {
            'DOCUSIGN': self._get_docusign_client,
            'DOCUSEAL': self._get_docuseal_client,
            'ADOBE_SIGN': self._get_adobe_sign_client,
            'HELLOSIGN': self._get_hellosign_client
        }
        self.webhook_secret = getattr(settings, 'ESIGNATURE_WEBHOOK_SECRET', 'default-secret')
    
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
        """Get DocuSign API client with enhanced integration."""
        # Enhanced DocuSign integration
        return EnhancedSignatureClient('DocuSign', {
            'api_url': getattr(settings, 'DOCUSIGN_API_URL', 'https://demo.docusign.net/restapi'),
            'client_id': getattr(settings, 'DOCUSIGN_CLIENT_ID', ''),
            'client_secret': getattr(settings, 'DOCUSIGN_CLIENT_SECRET', ''),
            'auth_server': getattr(settings, 'DOCUSIGN_AUTH_SERVER', 'account-d.docusign.com')
        })
    
    def _get_docuseal_client(self):
        """Get DocuSeal API client."""
        return EnhancedSignatureClient('DocuSeal', {
            'api_url': getattr(settings, 'DOCUSEAL_API_URL', 'https://api.docuseal.co'),
            'api_key': getattr(settings, 'DOCUSEAL_API_KEY', ''),
            'webhook_url': getattr(settings, 'DOCUSEAL_WEBHOOK_URL', '')
        })
    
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


class EnhancedSignatureClient:
    """Enhanced signature provider client with real integration capabilities."""
    
    def __init__(self, provider_name: str, config: Dict[str, Any]):
        self.provider_name = provider_name
        self.config = config
    
    def send_signature_request(self, signature_request) -> Dict[str, Any]:
        """Send signature request with provider-specific logic."""
        try:
            if self.provider_name == 'DocuSign':
                return self._send_docusign_request(signature_request)
            elif self.provider_name == 'DocuSeal':
                return self._send_docuseal_request(signature_request)
            else:
                return self._send_generic_request(signature_request)
        except Exception as e:
            return {
                'status': 'error',
                'error': str(e),
                'provider': self.provider_name
            }
    
    def _send_docusign_request(self, signature_request) -> Dict[str, Any]:
        """Send request via DocuSign API."""
        # Mock DocuSign API integration
        # In production, use DocuSign SDK
        
        envelope_data = {
            'emailSubject': signature_request.title,
            'emailMessage': signature_request.message,
            'status': 'sent',
            'documents': [{
                'documentId': '1',
                'name': signature_request.document.title,
                'fileExtension': 'pdf',
                'documentBase64': 'mock_base64_content'
            }],
            'recipients': {
                'signers': []
            }
        }
        
        # Add signers from signature fields
        for field in signature_request.signature_fields.all():
            envelope_data['recipients']['signers'].append({
                'email': field.signer_email,
                'name': field.signer_name or 'Signer',
                'recipientId': str(field.id),
                'tabs': {
                    'signHereTabs': [{
                        'xPosition': str(int(field.x_position)),
                        'yPosition': str(int(field.y_position)),
                        'documentId': '1',
                        'pageNumber': str(field.page_number)
                    }]
                }
            })
        
        # Mock API response
        return {
            'status': 'sent',
            'provider_id': f'docusign_{uuid.uuid4()}',
            'envelope_id': str(uuid.uuid4()),
            'signing_url': f'https://demo.docusign.net/signing/{uuid.uuid4()}',
            'expires_at': timezone.now() + timedelta(days=30),
            'webhook_configured': bool(self.config.get('webhook_url'))
        }
    
    def _send_docuseal_request(self, signature_request) -> Dict[str, Any]:
        """Send request via DocuSeal API."""
        # Mock DocuSeal API integration
        
        submission_data = {
            'template_id': 'mock_template_id',
            'send_email': True,
            'submitters': []
        }
        
        # Add submitters from signature fields
        for field in signature_request.signature_fields.all():
            submission_data['submitters'].append({
                'email': field.signer_email,
                'name': field.signer_name or 'Signer',
                'role': 'signer'
            })
        
        # Mock API response
        return {
            'status': 'sent',
            'provider_id': f'docuseal_{uuid.uuid4()}',
            'submission_id': str(uuid.uuid4()),
            'signing_url': f'https://app.docuseal.co/s/{uuid.uuid4()}',
            'expires_at': timezone.now() + timedelta(days=30),
            'embed_mode_available': True
        }
    
    def _send_generic_request(self, signature_request) -> Dict[str, Any]:
        """Generic signature request for other providers."""
        return {
            'status': 'sent',
            'provider_id': f'{self.provider_name.lower()}_{uuid.uuid4()}',
            'signing_url': f'https://{self.provider_name.lower()}.com/sign/{uuid.uuid4()}',
            'expires_at': timezone.now() + timedelta(days=30)
        }
    
    def get_signature_status(self, provider_id: str) -> Dict[str, Any]:
        """Get signature status from provider."""
        # Mock status check
        return {
            'status': 'pending',
            'completed_signatures': 0,
            'total_signatures': 1,
            'last_activity': timezone.now().isoformat()
        }
    
    def cancel_signature_request(self, provider_id: str) -> bool:
        """Cancel signature request at provider."""
        # Mock cancellation
        return True


class MockSignatureClient:
    """Mock signature provider client for testing."""
    
    def __init__(self, provider_name: str):
        self.provider_name = provider_name
    
    def send_signature_request(self, signature_request) -> Dict[str, Any]:
        """Mock sending signature request - kept for backward compatibility."""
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