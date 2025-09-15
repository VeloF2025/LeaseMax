"""
Document Management Utilities for LeaseMax.
Comprehensive utilities for file validation, thumbnail generation, 
document conversion, secure link generation, and metadata extraction.
"""
import hashlib
import hmac
import json
import mimetypes
import os
import secrets
import tempfile
import uuid
from datetime import datetime, timedelta
from io import BytesIO
from pathlib import Path
from typing import Dict, List, Optional, Tuple, Any, Union
from urllib.parse import urlencode

import qrcode
from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from django.core.files.uploadedfile import UploadedFile
from django.utils import timezone
from django.utils.text import slugify
from PIL import Image, ImageDraw, ImageFont

try:
    import magic
    HAS_MAGIC = True
except ImportError:
    HAS_MAGIC = False

try:
    from PyPDF2 import PdfReader, PdfWriter
    HAS_PYPDF2 = True
except ImportError:
    HAS_PYPDF2 = False


class FileValidator:
    """
    Comprehensive file validation with security checks.
    """
    
    # File type categories
    DOCUMENT_TYPES = {
        'pdf': 'application/pdf',
        'doc': 'application/msword',
        'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'txt': 'text/plain',
        'rtf': 'text/rtf',
        'odt': 'application/vnd.oasis.opendocument.text'
    }
    
    IMAGE_TYPES = {
        'jpg': 'image/jpeg',
        'jpeg': 'image/jpeg',
        'png': 'image/png',
        'gif': 'image/gif',
        'bmp': 'image/bmp',
        'tiff': 'image/tiff',
        'webp': 'image/webp'
    }
    
    SPREADSHEET_TYPES = {
        'xls': 'application/vnd.ms-excel',
        'xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'csv': 'text/csv',
        'ods': 'application/vnd.oasis.opendocument.spreadsheet'
    }
    
    PRESENTATION_TYPES = {
        'ppt': 'application/vnd.ms-powerpoint',
        'pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'odp': 'application/vnd.oasis.opendocument.presentation'
    }
    
    # Dangerous executable signatures
    EXECUTABLE_SIGNATURES = [
        b'MZ',  # PE executable
        b'\x7fELF',  # ELF executable
        b'\xca\xfe\xba\xbe',  # Mach-O binary (big endian)
        b'\xfe\xed\xfa\xce',  # Mach-O binary (little endian)
        b'\xce\xfa\xed\xfe',  # Mach-O binary
        b'PK\x03\x04',  # ZIP (could contain executable)
    ]
    
    def __init__(self):
        self.allowed_extensions = set()
        self.allowed_mime_types = set()
        self.max_file_size = 100 * 1024 * 1024  # 100MB
        
        # Combine all allowed types
        for type_dict in [self.DOCUMENT_TYPES, self.IMAGE_TYPES, 
                         self.SPREADSHEET_TYPES, self.PRESENTATION_TYPES]:
            self.allowed_extensions.update(type_dict.keys())
            self.allowed_mime_types.update(type_dict.values())
    
    def validate_file(self, file: UploadedFile, additional_checks: bool = True) -> Dict[str, Any]:
        """
        Comprehensive file validation.
        
        Args:
            file: Uploaded file to validate
            additional_checks: Whether to perform additional security checks
            
        Returns:
            Validation results dictionary
            
        Raises:
            ValidationError: If file fails validation
        """
        result = {
            'is_valid': True,
            'file_info': {
                'name': file.name,
                'size': file.size,
                'content_type': getattr(file, 'content_type', 'unknown')
            },
            'validation_checks': {
                'size_check': False,
                'extension_check': False,
                'mime_type_check': False,
                'content_check': False,
                'security_check': False
            },
            'warnings': [],
            'errors': []
        }
        
        try:
            # Size validation
            if not self._validate_file_size(file, result):
                result['is_valid'] = False
            
            # Extension validation
            if not self._validate_file_extension(file, result):
                result['is_valid'] = False
            
            # MIME type validation
            if not self._validate_mime_type(file, result):
                result['is_valid'] = False
            
            # Content validation
            if not self._validate_file_content(file, result):
                result['is_valid'] = False
            
            # Additional security checks
            if additional_checks and not self._perform_security_checks(file, result):
                result['is_valid'] = False
            
            if not result['is_valid']:
                raise ValidationError(f"File validation failed: {'; '.join(result['errors'])}")
            
            return result
            
        except Exception as e:
            result['is_valid'] = False
            result['errors'].append(f"Validation error: {str(e)}")
            raise ValidationError(str(e))
    
    def _validate_file_size(self, file: UploadedFile, result: Dict[str, Any]) -> bool:
        """Validate file size."""
        if file.size > self.max_file_size:
            result['errors'].append(
                f"File size ({file.size:,} bytes) exceeds maximum allowed "
                f"({self.max_file_size:,} bytes)"
            )
            return False
        
        if file.size == 0:
            result['errors'].append("File is empty")
            return False
        
        result['validation_checks']['size_check'] = True
        return True
    
    def _validate_file_extension(self, file: UploadedFile, result: Dict[str, Any]) -> bool:
        """Validate file extension."""
        if not file.name or '.' not in file.name:
            result['errors'].append("File has no extension")
            return False
        
        extension = file.name.lower().split('.')[-1]
        if extension not in self.allowed_extensions:
            result['errors'].append(
                f"File extension '{extension}' is not allowed. "
                f"Allowed: {', '.join(sorted(self.allowed_extensions))}"
            )
            return False
        
        result['validation_checks']['extension_check'] = True
        result['file_info']['extension'] = extension
        return True
    
    def _validate_mime_type(self, file: UploadedFile, result: Dict[str, Any]) -> bool:
        """Validate MIME type."""
        content_type = getattr(file, 'content_type', None)
        
        if not content_type:
            result['warnings'].append("No MIME type provided")
            result['validation_checks']['mime_type_check'] = True
            return True
        
        if content_type not in self.allowed_mime_types:
            # Try to detect MIME type from content if libmagic is available
            if HAS_MAGIC:
                file.seek(0)
                detected_type = magic.from_buffer(file.read(2048), mime=True)
                file.seek(0)
                
                if detected_type in self.allowed_mime_types:
                    result['warnings'].append(
                        f"MIME type mismatch: reported '{content_type}', "
                        f"detected '{detected_type}'. Using detected type."
                    )
                    result['file_info']['detected_content_type'] = detected_type
                    result['validation_checks']['mime_type_check'] = True
                    return True
            
            result['errors'].append(
                f"MIME type '{content_type}' is not allowed"
            )
            return False
        
        result['validation_checks']['mime_type_check'] = True
        return True
    
    def _validate_file_content(self, file: UploadedFile, result: Dict[str, Any]) -> bool:
        """Validate file content for basic integrity."""
        try:
            file.seek(0)
            header = file.read(min(1024, file.size))
            file.seek(0)
            
            if not header:
                result['errors'].append("File appears to be empty or corrupted")
                return False
            
            # Check for executable signatures
            for signature in self.EXECUTABLE_SIGNATURES:
                if header.startswith(signature):
                    result['errors'].append("File contains executable content")
                    return False
            
            # Basic file format validation
            extension = result['file_info'].get('extension', '')
            if extension == 'pdf' and not header.startswith(b'%PDF'):
                result['warnings'].append("PDF file doesn't have expected header")
            elif extension in ['jpg', 'jpeg'] and not header.startswith(b'\xff\xd8\xff'):
                result['warnings'].append("JPEG file doesn't have expected header")
            elif extension == 'png' and not header.startswith(b'\x89PNG'):
                result['warnings'].append("PNG file doesn't have expected header")
            
            result['validation_checks']['content_check'] = True
            return True
            
        except Exception as e:
            result['errors'].append(f"Content validation error: {str(e)}")
            return False
    
    def _perform_security_checks(self, file: UploadedFile, result: Dict[str, Any]) -> bool:
        """Perform additional security checks."""
        try:
            file.seek(0)
            content = file.read(min(8192, file.size))  # Read first 8KB
            file.seek(0)
            
            # Check for embedded scripts or macros
            suspicious_patterns = [
                b'<script',
                b'javascript:',
                b'vbscript:',
                b'eval(',
                b'document.write',
                b'ActiveXObject',
                b'WScript.Shell'
            ]
            
            content_lower = content.lower()
            for pattern in suspicious_patterns:
                if pattern in content_lower:
                    result['errors'].append(
                        f"File contains potentially dangerous content: {pattern.decode('utf-8', errors='ignore')}"
                    )
                    return False
            
            # Check for high entropy (possible encryption/obfuscation)
            if len(content) > 100:
                entropy = self._calculate_entropy(content)
                if entropy > 7.5:  # High entropy threshold
                    result['warnings'].append(
                        f"File has high entropy ({entropy:.2f}), possibly encrypted or compressed"
                    )
            
            result['validation_checks']['security_check'] = True
            return True
            
        except Exception as e:
            result['warnings'].append(f"Security check error: {str(e)}")
            return True  # Don't fail validation for security check errors
    
    def _calculate_entropy(self, data: bytes) -> float:
        """Calculate Shannon entropy of data."""
        if not data:
            return 0.0
        
        # Count frequency of each byte
        frequency = {}
        for byte in data:
            frequency[byte] = frequency.get(byte, 0) + 1
        
        # Calculate entropy
        data_len = len(data)
        entropy = 0.0
        for count in frequency.values():
            probability = count / data_len
            if probability > 0:
                entropy -= probability * (probability.bit_length() - 1)
        
        return entropy
    
    def get_file_category(self, file: UploadedFile) -> str:
        """Get file category based on extension."""
        if not file.name or '.' not in file.name:
            return 'unknown'
        
        extension = file.name.lower().split('.')[-1]
        
        if extension in self.DOCUMENT_TYPES:
            return 'document'
        elif extension in self.IMAGE_TYPES:
            return 'image'
        elif extension in self.SPREADSHEET_TYPES:
            return 'spreadsheet'
        elif extension in self.PRESENTATION_TYPES:
            return 'presentation'
        else:
            return 'unknown'


class ThumbnailGenerator:
    """
    Advanced thumbnail generation for various file types.
    """
    
    def __init__(self):
        self.default_size = (200, 200)
        self.quality = 85
        self.formats = {
            'jpeg': 'JPEG',
            'png': 'PNG',
            'webp': 'WEBP'
        }
    
    def generate_thumbnail(
        self, 
        file: UploadedFile, 
        size: Tuple[int, int] = None,
        output_format: str = 'jpeg',
        background_color: str = 'white'
    ) -> Optional[bytes]:
        """
        Generate thumbnail for various file types.
        
        Args:
            file: Source file
            size: Thumbnail dimensions (width, height)
            output_format: Output format (jpeg, png, webp)
            background_color: Background color for transparent images
            
        Returns:
            Thumbnail content as bytes, or None if generation failed
        """
        size = size or self.default_size
        
        try:
            file_category = FileValidator().get_file_category(file)
            
            if file_category == 'image':
                return self._generate_image_thumbnail(file, size, output_format, background_color)
            elif file_category == 'document':
                return self._generate_document_thumbnail(file, size, output_format)
            else:
                return self._generate_generic_thumbnail(file, size, output_format)
                
        except Exception as e:
            print(f"Thumbnail generation failed: {e}")
            return None
    
    def _generate_image_thumbnail(
        self, 
        file: UploadedFile, 
        size: Tuple[int, int],
        output_format: str,
        background_color: str
    ) -> bytes:
        """Generate thumbnail for image files."""
        file.seek(0)
        
        with Image.open(file) as img:
            # Convert to RGB if necessary
            if img.mode in ('RGBA', 'LA', 'P'):
                # Create background
                background = Image.new('RGB', img.size, background_color)
                if img.mode == 'P':
                    img = img.convert('RGBA')
                background.paste(img, mask=img.split()[-1] if img.mode in ('RGBA', 'LA') else None)
                img = background
            elif img.mode != 'RGB':
                img = img.convert('RGB')
            
            # Generate thumbnail
            img.thumbnail(size, Image.Resampling.LANCZOS)
            
            # Save to bytes
            thumbnail_io = BytesIO()
            pil_format = self.formats.get(output_format, 'JPEG')
            
            if pil_format == 'JPEG':
                img.save(thumbnail_io, format=pil_format, quality=self.quality, optimize=True)
            else:
                img.save(thumbnail_io, format=pil_format, optimize=True)
            
            thumbnail_io.seek(0)
            return thumbnail_io.getvalue()
    
    def _generate_document_thumbnail(
        self, 
        file: UploadedFile, 
        size: Tuple[int, int],
        output_format: str
    ) -> bytes:
        """Generate thumbnail for document files."""
        extension = file.name.lower().split('.')[-1] if '.' in file.name else ''
        
        if extension == 'pdf':
            return self._generate_pdf_thumbnail(file, size, output_format)
        else:
            return self._generate_generic_thumbnail(file, size, output_format, 'document')
    
    def _generate_pdf_thumbnail(
        self, 
        file: UploadedFile, 
        size: Tuple[int, int],
        output_format: str
    ) -> bytes:
        """Generate thumbnail for PDF files."""
        if not HAS_PYPDF2:
            return self._generate_generic_thumbnail(file, size, output_format, 'pdf')
        
        try:
            # Mock PDF thumbnail generation
            # In production, use pdf2image or similar
            return self._generate_generic_thumbnail(file, size, output_format, 'pdf')
        except Exception:
            return self._generate_generic_thumbnail(file, size, output_format, 'pdf')
    
    def _generate_generic_thumbnail(
        self, 
        file: UploadedFile, 
        size: Tuple[int, int],
        output_format: str,
        file_type: str = 'file'
    ) -> bytes:
        """Generate generic icon-based thumbnail."""
        # Create thumbnail with file type icon
        img = Image.new('RGB', size, 'white')
        draw = ImageDraw.Draw(img)
        
        # Draw border
        border_color = '#e0e0e0'
        draw.rectangle([0, 0, size[0]-1, size[1]-1], outline=border_color, width=2)
        
        # Draw icon based on file type
        icon_color = self._get_file_type_color(file_type)
        center_x, center_y = size[0] // 2, size[1] // 2
        
        if file_type == 'pdf':
            # Draw PDF icon
            draw.rectangle(
                [center_x-30, center_y-40, center_x+30, center_y+30], 
                fill=icon_color, outline='#666666'
            )
            draw.text((center_x, center_y+10), 'PDF', fill='white', anchor='mm')
        elif file_type == 'document':
            # Draw document icon
            draw.rectangle(
                [center_x-25, center_y-35, center_x+25, center_y+25], 
                fill=icon_color, outline='#666666'
            )
            # Add lines to represent text
            for i in range(3):
                y_pos = center_y - 15 + (i * 8)
                draw.rectangle(
                    [center_x-20, y_pos, center_x+20, y_pos+3], 
                    fill='white'
                )
        else:
            # Generic file icon
            draw.rectangle(
                [center_x-30, center_y-30, center_x+30, center_y+30], 
                fill=icon_color, outline='#666666'
            )
        
        # Add filename if it fits
        if file.name and len(file.name) < 20:
            try:
                # Use default font
                draw.text(
                    (center_x, center_y + 50), 
                    os.path.basename(file.name)[:15], 
                    fill='#333333', 
                    anchor='mm'
                )
            except Exception:
                pass  # Skip if font issues
        
        # Save to bytes
        thumbnail_io = BytesIO()
        pil_format = self.formats.get(output_format, 'JPEG')
        img.save(thumbnail_io, format=pil_format, quality=self.quality)
        thumbnail_io.seek(0)
        return thumbnail_io.getvalue()
    
    def _get_file_type_color(self, file_type: str) -> str:
        """Get color for file type icon."""
        colors = {
            'pdf': '#d32f2f',
            'document': '#1976d2',
            'spreadsheet': '#388e3c',
            'presentation': '#f57c00',
            'image': '#7b1fa2',
            'file': '#616161'
        }
        return colors.get(file_type, colors['file'])


class DocumentConverter:
    """
    Document format conversion utilities.
    """
    
    def __init__(self):
        self.supported_conversions = {
            'pdf': ['images', 'text'],
            'docx': ['pdf', 'text'],
            'images': ['pdf']
        }
    
    def convert_to_pdf(self, file: UploadedFile, options: Dict[str, Any] = None) -> bytes:
        """
        Convert various file types to PDF.
        
        Args:
            file: Source file
            options: Conversion options
            
        Returns:
            PDF content as bytes
        """
        options = options or {}
        extension = file.name.lower().split('.')[-1] if '.' in file.name else ''
        
        if extension == 'pdf':
            file.seek(0)
            return file.read()
        elif extension in ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'tiff']:
            return self._convert_image_to_pdf(file, options)
        elif extension in ['doc', 'docx', 'rtf']:
            return self._convert_document_to_pdf(file, options)
        else:
            raise ValueError(f"Conversion from {extension} to PDF not supported")
    
    def _convert_image_to_pdf(self, file: UploadedFile, options: Dict[str, Any]) -> bytes:
        """Convert image to PDF."""
        file.seek(0)
        
        with Image.open(file) as img:
            # Convert to RGB if necessary
            if img.mode != 'RGB':
                img = img.convert('RGB')
            
            # Create PDF
            pdf_io = BytesIO()
            img.save(pdf_io, format='PDF', quality=options.get('quality', 95))
            pdf_io.seek(0)
            return pdf_io.getvalue()
    
    def _convert_document_to_pdf(self, file: UploadedFile, options: Dict[str, Any]) -> bytes:
        """Convert document formats to PDF."""
        # Mock conversion - in production, use LibreOffice, pandoc, or similar
        content = f"""
        Document Conversion Result
        
        Original file: {file.name}
        Size: {file.size:,} bytes
        
        This is a mock PDF conversion.
        In production, use LibreOffice headless mode or similar tools.
        """
        
        # Create simple PDF-like content
        pdf_content = f"""%PDF-1.4
1 0 obj
<<
/Type /Catalog
/Pages 2 0 R
>>
endobj

2 0 obj
<<
/Type /Pages
/Kids [3 0 R]
/Count 1
>>
endobj

3 0 obj
<<
/Type /Page
/Parent 2 0 R
/MediaBox [0 0 612 792]
/Contents 4 0 R
>>
endobj

4 0 obj
<<
/Length {len(content)}
>>
stream
BT
/F1 12 Tf
50 750 Td
({content.replace(chr(10), ') Tj T* (')}) Tj
ET
endstream
endobj

xref
0 5
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000209 00000 n 
trailer
<<
/Size 5
/Root 1 0 R
>>
startxref
{300 + len(content)}
%%EOF"""
        
        return pdf_content.encode('utf-8')
    
    def extract_text_from_pdf(self, file: UploadedFile) -> str:
        """Extract text content from PDF."""
        if not HAS_PYPDF2:
            return f"Text extraction from PDF: {file.name} (PyPDF2 not available)"
        
        try:
            file.seek(0)
            reader = PdfReader(file)
            
            text_content = []
            for page in reader.pages:
                text_content.append(page.extract_text())
            
            return '\n\n'.join(text_content)
            
        except Exception as e:
            return f"Failed to extract text from PDF: {str(e)}"


class SecureLinkGenerator:
    """
    Generate secure, time-limited links for document access.
    """
    
    def __init__(self):
        self.default_expiry = timedelta(hours=24)
        self.secret_key = getattr(settings, 'SECRET_KEY', 'fallback-secret')
    
    def generate_secure_link(
        self,
        document_id: str,
        user_id: str,
        expires_in: timedelta = None,
        permissions: List[str] = None,
        additional_data: Dict[str, Any] = None
    ) -> Dict[str, Any]:
        """
        Generate secure access link for document.
        
        Args:
            document_id: Document identifier
            user_id: User identifier
            expires_in: Link expiration time
            permissions: List of permissions (view, download, etc.)
            additional_data: Additional data to include
            
        Returns:
            Dictionary with link data
        """
        expires_in = expires_in or self.default_expiry
        permissions = permissions or ['view']
        additional_data = additional_data or {}
        
        # Generate link data
        link_data = {
            'document_id': document_id,
            'user_id': user_id,
            'permissions': permissions,
            'expires_at': (timezone.now() + expires_in).timestamp(),
            'created_at': timezone.now().timestamp(),
            'nonce': secrets.token_urlsafe(16),
            **additional_data
        }
        
        # Generate token
        token = self._generate_secure_token(link_data)
        
        # Generate link
        base_url = getattr(settings, 'BASE_URL', 'http://localhost:8000')
        link_url = f"{base_url}/documents/secure/{token}/"
        
        return {
            'token': token,
            'url': link_url,
            'expires_at': timezone.now() + expires_in,
            'permissions': permissions,
            'qr_code_data': self._generate_qr_code(link_url)
        }
    
    def _generate_secure_token(self, data: Dict[str, Any]) -> str:
        """Generate HMAC-secured token."""
        # Convert data to JSON string
        json_data = json.dumps(data, sort_keys=True, separators=(',', ':'))
        
        # Generate HMAC signature
        signature = hmac.new(
            self.secret_key.encode('utf-8'),
            json_data.encode('utf-8'),
            hashlib.sha256
        ).hexdigest()
        
        # Combine data and signature
        token_data = {
            'data': json_data,
            'signature': signature
        }
        
        # Base64 encode the token
        import base64
        token_json = json.dumps(token_data, separators=(',', ':'))
        token = base64.urlsafe_b64encode(token_json.encode('utf-8')).decode('utf-8')
        
        return token.rstrip('=')  # Remove padding
    
    def verify_secure_token(self, token: str) -> Optional[Dict[str, Any]]:
        """
        Verify and decode secure token.
        
        Args:
            token: Token to verify
            
        Returns:
            Decoded token data if valid, None otherwise
        """
        try:
            import base64
            
            # Add padding if needed
            token += '=' * (4 - len(token) % 4)
            
            # Decode token
            token_json = base64.urlsafe_b64decode(token).decode('utf-8')
            token_data = json.loads(token_json)
            
            # Verify signature
            expected_signature = hmac.new(
                self.secret_key.encode('utf-8'),
                token_data['data'].encode('utf-8'),
                hashlib.sha256
            ).hexdigest()
            
            if not hmac.compare_digest(token_data['signature'], expected_signature):
                return None
            
            # Parse data
            data = json.loads(token_data['data'])
            
            # Check expiration
            if data['expires_at'] < timezone.now().timestamp():
                return None
            
            return data
            
        except Exception:
            return None
    
    def _generate_qr_code(self, url: str) -> str:
        """Generate QR code for URL."""
        try:
            qr = qrcode.QRCode(
                version=1,
                error_correction=qrcode.constants.ERROR_CORRECT_L,
                box_size=10,
                border=4,
            )
            qr.add_data(url)
            qr.make(fit=True)
            
            # Convert to base64
            img = qr.make_image(fill_color="black", back_color="white")
            buffer = BytesIO()
            img.save(buffer, format='PNG')
            buffer.seek(0)
            
            import base64
            qr_code_data = base64.b64encode(buffer.getvalue()).decode('utf-8')
            return f"data:image/png;base64,{qr_code_data}"
            
        except Exception:
            return ""


class MetadataExtractor:
    """
    Extract metadata from various file types.
    """
    
    def extract_metadata(self, file: UploadedFile) -> Dict[str, Any]:
        """
        Extract comprehensive metadata from file.
        
        Args:
            file: File to analyze
            
        Returns:
            Dictionary with extracted metadata
        """
        metadata = {
            'basic': self._extract_basic_metadata(file),
            'technical': self._extract_technical_metadata(file),
            'content': self._extract_content_metadata(file),
            'security': self._extract_security_metadata(file)
        }
        
        return metadata
    
    def _extract_basic_metadata(self, file: UploadedFile) -> Dict[str, Any]:
        """Extract basic file metadata."""
        return {
            'filename': file.name,
            'size': file.size,
            'content_type': getattr(file, 'content_type', 'unknown'),
            'extension': file.name.lower().split('.')[-1] if '.' in file.name else '',
            'upload_timestamp': timezone.now().isoformat()
        }
    
    def _extract_technical_metadata(self, file: UploadedFile) -> Dict[str, Any]:
        """Extract technical metadata."""
        file.seek(0)
        content = file.read(min(8192, file.size))
        file.seek(0)
        
        # Calculate hashes
        md5_hash = hashlib.md5()
        sha1_hash = hashlib.sha1()
        sha256_hash = hashlib.sha256()
        
        file.seek(0)
        for chunk in iter(lambda: file.read(8192), b''):
            md5_hash.update(chunk)
            sha1_hash.update(chunk)
            sha256_hash.update(chunk)
        file.seek(0)
        
        metadata = {
            'md5': md5_hash.hexdigest(),
            'sha1': sha1_hash.hexdigest(),
            'sha256': sha256_hash.hexdigest(),
            'entropy': self._calculate_entropy(content),
            'header_signature': content[:16].hex() if content else '',
        }
        
        # Add image-specific metadata
        if self._is_image_file(file):
            metadata.update(self._extract_image_metadata(file))
        
        return metadata
    
    def _extract_content_metadata(self, file: UploadedFile) -> Dict[str, Any]:
        """Extract content-related metadata."""
        metadata = {
            'estimated_pages': 1,
            'language': 'unknown',
            'text_content_length': 0,
            'has_embedded_objects': False
        }
        
        extension = file.name.lower().split('.')[-1] if '.' in file.name else ''
        
        if extension == 'pdf':
            metadata.update(self._extract_pdf_content_metadata(file))
        elif extension in ['doc', 'docx', 'txt', 'rtf']:
            metadata.update(self._extract_document_content_metadata(file))
        
        return metadata
    
    def _extract_security_metadata(self, file: UploadedFile) -> Dict[str, Any]:
        """Extract security-related metadata."""
        file.seek(0)
        content = file.read(min(8192, file.size))
        file.seek(0)
        
        return {
            'has_macros': self._detect_macros(content),
            'has_scripts': self._detect_scripts(content),
            'is_encrypted': self._detect_encryption(content),
            'suspicious_patterns': self._detect_suspicious_patterns(content),
            'risk_score': self._calculate_risk_score(content)
        }
    
    def _is_image_file(self, file: UploadedFile) -> bool:
        """Check if file is an image."""
        if not file.name:
            return False
        extension = file.name.lower().split('.')[-1]
        return extension in ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'tiff', 'webp']
    
    def _extract_image_metadata(self, file: UploadedFile) -> Dict[str, Any]:
        """Extract image-specific metadata."""
        try:
            file.seek(0)
            with Image.open(file) as img:
                metadata = {
                    'image_dimensions': img.size,
                    'image_mode': img.mode,
                    'image_format': img.format,
                    'has_exif': hasattr(img, '_getexif') and img._getexif() is not None
                }
                
                # Extract EXIF data if available
                if hasattr(img, '_getexif') and img._getexif():
                    exif_data = img._getexif()
                    if exif_data:
                        metadata['exif_data'] = {
                            key: str(value) for key, value in exif_data.items() 
                            if isinstance(value, (str, int, float))
                        }
                
                return metadata
                
        except Exception:
            return {'image_error': 'Failed to extract image metadata'}
    
    def _extract_pdf_content_metadata(self, file: UploadedFile) -> Dict[str, Any]:
        """Extract PDF-specific metadata."""
        if not HAS_PYPDF2:
            return {'pdf_error': 'PyPDF2 not available'}
        
        try:
            file.seek(0)
            reader = PdfReader(file)
            
            metadata = {
                'estimated_pages': len(reader.pages),
                'is_encrypted': reader.is_encrypted,
                'pdf_version': getattr(reader, 'pdf_version', 'unknown')
            }
            
            # Extract document info
            if reader.metadata:
                metadata['pdf_info'] = {
                    key[1:]: str(value)  # Remove leading '/'
                    for key, value in reader.metadata.items()
                    if isinstance(value, str)
                }
            
            return metadata
            
        except Exception as e:
            return {'pdf_error': str(e)}
    
    def _extract_document_content_metadata(self, file: UploadedFile) -> Dict[str, Any]:
        """Extract document content metadata."""
        # Mock implementation
        return {
            'estimated_pages': 1,
            'estimated_words': file.size // 6,  # Rough estimate
            'language': 'en'  # Mock detection
        }
    
    def _calculate_entropy(self, data: bytes) -> float:
        """Calculate Shannon entropy of data."""
        if not data:
            return 0.0
        
        frequency = {}
        for byte in data:
            frequency[byte] = frequency.get(byte, 0) + 1
        
        data_len = len(data)
        entropy = 0.0
        for count in frequency.values():
            probability = count / data_len
            if probability > 0:
                entropy -= probability * (probability.bit_length() - 1)
        
        return entropy
    
    def _detect_macros(self, content: bytes) -> bool:
        """Detect presence of macros."""
        macro_signatures = [b'macro', b'vba', b'autoexec', b'autoopen']
        content_lower = content.lower()
        return any(sig in content_lower for sig in macro_signatures)
    
    def _detect_scripts(self, content: bytes) -> bool:
        """Detect presence of scripts."""
        script_signatures = [b'<script', b'javascript:', b'vbscript:']
        content_lower = content.lower()
        return any(sig in content_lower for sig in script_signatures)
    
    def _detect_encryption(self, content: bytes) -> bool:
        """Detect if content appears to be encrypted."""
        if len(content) < 100:
            return False
        
        entropy = self._calculate_entropy(content)
        return entropy > 7.5  # High entropy suggests encryption
    
    def _detect_suspicious_patterns(self, content: bytes) -> List[str]:
        """Detect suspicious patterns in file content."""
        patterns = []
        content_lower = content.lower()
        
        suspicious_strings = [
            (b'eval(', 'Dynamic code evaluation'),
            (b'shell_exec', 'Shell execution'),
            (b'base64_decode', 'Base64 decoding'),
            (b'document.write', 'DOM manipulation'),
            (b'activexobject', 'ActiveX usage')
        ]
        
        for pattern, description in suspicious_strings:
            if pattern in content_lower:
                patterns.append(description)
        
        return patterns
    
    def _calculate_risk_score(self, content: bytes) -> float:
        """Calculate risk score based on various factors."""
        score = 0.0
        
        # High entropy (encryption/obfuscation)
        entropy = self._calculate_entropy(content)
        if entropy > 7.5:
            score += 0.3
        elif entropy > 6.5:
            score += 0.1
        
        # Suspicious patterns
        if self._detect_macros(content):
            score += 0.4
        if self._detect_scripts(content):
            score += 0.3
        if self._detect_suspicious_patterns(content):
            score += 0.2
        
        return min(1.0, score)


# Utility functions for common operations

def sanitize_filename(filename: str, max_length: int = 255) -> str:
    """
    Sanitize filename for safe storage.
    
    Args:
        filename: Original filename
        max_length: Maximum filename length
        
    Returns:
        Sanitized filename
    """
    if not filename:
        return 'unnamed_file'
    
    # Extract name and extension
    name, ext = os.path.splitext(filename)
    
    # Sanitize the name
    safe_name = slugify(name, allow_unicode=False)
    if not safe_name:
        safe_name = 'unnamed_file'
    
    # Sanitize extension
    safe_ext = ''.join(c for c in ext if c.isalnum() or c == '.').lower()
    
    # Combine and limit length
    safe_filename = f"{safe_name}{safe_ext}"
    if len(safe_filename) > max_length:
        # Truncate name, keep extension
        max_name_length = max_length - len(safe_ext)
        safe_filename = f"{safe_name[:max_name_length]}{safe_ext}"
    
    return safe_filename


def generate_unique_filename(original_filename: str, existing_files: List[str] = None) -> str:
    """
    Generate unique filename by adding suffix if needed.
    
    Args:
        original_filename: Original filename
        existing_files: List of existing filenames to avoid
        
    Returns:
        Unique filename
    """
    existing_files = existing_files or []
    sanitized_name = sanitize_filename(original_filename)
    
    if sanitized_name not in existing_files:
        return sanitized_name
    
    # Add numeric suffix
    name, ext = os.path.splitext(sanitized_name)
    counter = 1
    
    while True:
        unique_name = f"{name}_{counter}{ext}"
        if unique_name not in existing_files:
            return unique_name
        counter += 1


def calculate_file_checksum(file: Union[UploadedFile, bytes], algorithm: str = 'sha256') -> str:
    """
    Calculate file checksum using specified algorithm.
    
    Args:
        file: File or bytes to checksum
        algorithm: Hash algorithm (md5, sha1, sha256, sha512)
        
    Returns:
        Hexadecimal checksum string
    """
    hash_algorithms = {
        'md5': hashlib.md5,
        'sha1': hashlib.sha1,
        'sha256': hashlib.sha256,
        'sha512': hashlib.sha512
    }
    
    if algorithm not in hash_algorithms:
        raise ValueError(f"Unsupported algorithm: {algorithm}")
    
    hasher = hash_algorithms[algorithm]()
    
    if isinstance(file, bytes):
        hasher.update(file)
    else:
        file.seek(0)
        for chunk in iter(lambda: file.read(8192), b''):
            hasher.update(chunk)
        file.seek(0)
    
    return hasher.hexdigest()


def format_file_size(size_bytes: int) -> str:
    """
    Format file size in human-readable format.
    
    Args:
        size_bytes: Size in bytes
        
    Returns:
        Formatted size string
    """
    if size_bytes == 0:
        return '0 bytes'
    
    units = ['bytes', 'KB', 'MB', 'GB', 'TB', 'PB']
    unit_index = 0
    size = float(size_bytes)
    
    while size >= 1024 and unit_index < len(units) - 1:
        size /= 1024
        unit_index += 1
    
    if unit_index == 0:
        return f'{int(size)} {units[unit_index]}'
    else:
        return f'{size:.2f} {units[unit_index]}'