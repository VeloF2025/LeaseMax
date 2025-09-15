/**
 * 🟢 WORKING: PhotoUploader component for maintenance request attachments
 * Handles photo/file uploads with preview, compression, and drag-and-drop support
 */

import React from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  IconButton,
  Card,
  CardMedia,
  Grid,
  LinearProgress,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  DialogActions,
  Alert,
  Tooltip
} from '@mui/material';
import {
  CloudUpload,
  Delete,
  Preview,
  Close,
  PhotoCamera,
  AttachFile,
  Error as ErrorIcon,
  CheckCircle,
  Compress
} from '@mui/icons-material';
import { useDropzone } from 'react-dropzone';

interface UploadedFile {
  id: string;
  file?: File;
  url?: string;
  name: string;
  size: number;
  type: string;
  uploadProgress?: number;
  uploaded?: boolean;
  error?: string;
  compressed?: boolean;
  originalSize?: number;
}

interface PhotoUploaderProps {
  files: UploadedFile[];
  onFilesChange: (files: UploadedFile[]) => void;
  onUpload?: (files: UploadedFile[]) => Promise<void>;
  maxFiles?: number;
  maxFileSize?: number; // in MB
  acceptedFileTypes?: string[];
  enableCompression?: boolean;
  compressionQuality?: number;
  multiple?: boolean;
  disabled?: boolean;
  showPreview?: boolean;
  variant?: 'dropzone' | 'button' | 'compact';
}

const PhotoUploader: React.FC<PhotoUploaderProps> = ({
  files,
  onFilesChange,
  onUpload,
  maxFiles = 10,
  maxFileSize = 10, // 10MB
  acceptedFileTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
  enableCompression = true,
  compressionQuality = 0.8,
  multiple = true,
  disabled = false,
  showPreview = true,
  variant = 'dropzone'
}) => {
  const [uploading, setUploading] = React.useState(false);
  const [previewFile, setPreviewFile] = React.useState<UploadedFile | null>(null);
  const [dragActive, setDragActive] = React.useState(false);

  // File compression utility
  const compressImage = (file: File, quality: number = compressionQuality): Promise<File> => {
    return new Promise((resolve) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const img = new Image();

      img.onload = () => {
        // Calculate new dimensions (max 1920x1920)
        const maxDimension = 1920;
        let { width, height } = img;

        if (width > height) {
          if (width > maxDimension) {
            height = (height * maxDimension) / width;
            width = maxDimension;
          }
        } else {
          if (height > maxDimension) {
            width = (width * maxDimension) / height;
            height = maxDimension;
          }
        }

        canvas.width = width;
        canvas.height = height;

        // Draw and compress
        ctx?.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            if (blob) {
              const compressedFile = new File([blob], file.name, {
                type: file.type,
                lastModified: Date.now()
              });
              resolve(compressedFile);
            } else {
              resolve(file);
            }
          },
          file.type,
          quality
        );
      };

      img.src = URL.createObjectURL(file);
    });
  };

  const processFiles = async (newFiles: File[]) => {
    const processedFiles: UploadedFile[] = [];

    for (const file of newFiles) {
      // Check file size
      if (file.size > maxFileSize * 1024 * 1024) {
        processedFiles.push({
          id: Date.now() + Math.random().toString(),
          file,
          name: file.name,
          size: file.size,
          type: file.type,
          error: `File size exceeds ${maxFileSize}MB limit`,
          uploaded: false
        });
        continue;
      }

      // Check file type
      if (!acceptedFileTypes.includes(file.type)) {
        processedFiles.push({
          id: Date.now() + Math.random().toString(),
          file,
          name: file.name,
          size: file.size,
          type: file.type,
          error: 'File type not supported',
          uploaded: false
        });
        continue;
      }

      let processedFile = file;
      let compressed = false;
      const originalSize = file.size;

      // Compress images if enabled
      if (enableCompression && file.type.startsWith('image/')) {
        try {
          processedFile = await compressImage(file);
          compressed = processedFile.size < originalSize;
        } catch (error) {
          console.error('Compression failed:', error);
        }
      }

      processedFiles.push({
        id: Date.now() + Math.random().toString(),
        file: processedFile,
        name: file.name,
        size: processedFile.size,
        type: file.type,
        uploadProgress: 0,
        uploaded: false,
        compressed,
        originalSize
      });
    }

    // Check total file limit
    const totalFiles = files.length + processedFiles.filter(f => !f.error).length;
    if (totalFiles > maxFiles) {
      const allowedFiles = maxFiles - files.length;
      const validFiles = processedFiles.filter(f => !f.error);
      const rejectedFiles = validFiles.slice(allowedFiles);
      
      rejectedFiles.forEach(file => {
        file.error = `Maximum ${maxFiles} files allowed`;
      });
    }

    onFilesChange([...files, ...processedFiles]);
  };

  const onDrop = React.useCallback((acceptedFiles: File[]) => {
    if (disabled) return;
    setDragActive(false);
    processFiles(acceptedFiles);
  }, [disabled, files, maxFiles, maxFileSize, acceptedFileTypes]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: acceptedFileTypes.reduce((acc, type) => ({ ...acc, [type]: [] }), {}),
    multiple,
    disabled,
    maxFiles: maxFiles - files.length,
    onDragEnter: () => setDragActive(true),
    onDragLeave: () => setDragActive(false)
  });

  const removeFile = (fileId: string) => {
    onFilesChange(files.filter(f => f.id !== fileId));
  };

  const handleUpload = async () => {
    if (!onUpload || uploading) return;

    setUploading(true);
    try {
      await onUpload(files.filter(f => !f.uploaded && !f.error));
    } catch (error) {
      console.error('Upload failed:', error);
    } finally {
      setUploading(false);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getFileIcon = (type: string) => {
    if (type.startsWith('image/')) return <PhotoCamera />;
    return <AttachFile />;
  };

  // Dropzone variant
  if (variant === 'dropzone') {
    return (
      <Box>
        <Paper
          {...getRootProps()}
          variant="outlined"
          sx={{
            p: 3,
            textAlign: 'center',
            cursor: disabled ? 'not-allowed' : 'pointer',
            border: '2px dashed',
            borderColor: dragActive || isDragActive ? 'primary.main' : 'grey.300',
            backgroundColor: dragActive || isDragActive ? 'primary.50' : 'background.paper',
            '&:hover': {
              borderColor: disabled ? 'grey.300' : 'primary.main',
              backgroundColor: disabled ? 'background.paper' : 'primary.50'
            }
          }}
        >
          <input {...getInputProps()} />
          <CloudUpload sx={{ fontSize: 48, color: 'primary.main', mb: 2 }} />
          <Typography variant="h6" gutterBottom>
            {dragActive || isDragActive ? 'Drop files here' : 'Drag & drop files here'}
          </Typography>
          <Typography variant="body2" color="text.secondary" gutterBottom>
            or click to browse files
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Max {maxFiles} files, {maxFileSize}MB each
          </Typography>
          {acceptedFileTypes.includes('image/jpeg') && (
            <Typography variant="caption" color="text.secondary" display="block">
              Images will be automatically compressed
            </Typography>
          )}
        </Paper>

        {/* Upload Button */}
        {files.length > 0 && onUpload && (
          <Box sx={{ mt: 2, textAlign: 'center' }}>
            <Button
              variant="contained"
              onClick={handleUpload}
              disabled={uploading || files.every(f => f.uploaded || f.error)}
              startIcon={<CloudUpload />}
            >
              {uploading ? 'Uploading...' : 'Upload Files'}
            </Button>
          </Box>
        )}
      </Box>
    );
  }

  // Button variant
  if (variant === 'button') {
    return (
      <Box>
        <Button
          variant="outlined"
          component="label"
          startIcon={<CloudUpload />}
          disabled={disabled || files.length >= maxFiles}
          sx={{ mb: 2 }}
        >
          {files.length >= maxFiles ? 'Maximum files reached' : 'Select Files'}
          <input
            {...getInputProps()}
            style={{ display: 'none' }}
          />
        </Button>
      </Box>
    );
  }

  // Compact variant
  if (variant === 'compact') {
    return (
      <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
        <IconButton
          component="label"
          disabled={disabled || files.length >= maxFiles}
          size="small"
        >
          <CloudUpload />
          <input
            {...getInputProps()}
            style={{ display: 'none' }}
          />
        </IconButton>
        <Typography variant="caption">
          {files.length}/{maxFiles} files
        </Typography>
      </Box>
    );
  }

  return (
    <Box>
      {/* File List */}
      {files.length > 0 && (
        <Box sx={{ mt: 2 }}>
          <Typography variant="subtitle2" sx={{ mb: 1 }}>
            Attached Files ({files.length})
          </Typography>
          
          <Grid container spacing={2}>
            {files.map((file) => (
              <Grid item xs={12} sm={6} md={4} key={file.id}>
                <Card variant="outlined">
                  {/* Image Preview */}
                  {file.type.startsWith('image/') && showPreview && (
                    <CardMedia
                      component="img"
                      height="120"
                      image={file.url || (file.file ? URL.createObjectURL(file.file) : '')}
                      alt={file.name}
                      sx={{ 
                        objectFit: 'cover',
                        cursor: 'pointer'
                      }}
                      onClick={() => setPreviewFile(file)}
                    />
                  )}

                  <Box sx={{ p: 2 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                      {getFileIcon(file.type)}
                      <Typography variant="body2" sx={{ fontWeight: 500 }}>
                        {file.name.length > 20 ? `${file.name.substring(0, 20)}...` : file.name}
                      </Typography>
                      <IconButton
                        size="small"
                        onClick={() => removeFile(file.id)}
                        sx={{ ml: 'auto' }}
                      >
                        <Delete fontSize="small" />
                      </IconButton>
                    </Box>

                    <Typography variant="caption" color="text.secondary" display="block">
                      {formatFileSize(file.size)}
                    </Typography>

                    {file.compressed && file.originalSize && (
                      <Chip
                        icon={<Compress />}
                        label={`Compressed ${Math.round((1 - file.size / file.originalSize) * 100)}%`}
                        size="small"
                        color="success"
                        variant="outlined"
                        sx={{ mt: 1 }}
                      />
                    )}

                    {/* Upload Progress */}
                    {file.uploadProgress !== undefined && file.uploadProgress < 100 && (
                      <LinearProgress
                        variant="determinate"
                        value={file.uploadProgress}
                        sx={{ mt: 1 }}
                      />
                    )}

                    {/* Status */}
                    {file.error && (
                      <Chip
                        icon={<ErrorIcon />}
                        label={file.error}
                        size="small"
                        color="error"
                        sx={{ mt: 1 }}
                      />
                    )}

                    {file.uploaded && (
                      <Chip
                        icon={<CheckCircle />}
                        label="Uploaded"
                        size="small"
                        color="success"
                        sx={{ mt: 1 }}
                      />
                    )}
                  </Box>
                </Card>
              </Grid>
            ))}
          </Grid>
        </Box>
      )}

      {/* Preview Dialog */}
      <Dialog
        open={!!previewFile}
        onClose={() => setPreviewFile(null)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Typography variant="h6">
              {previewFile?.name}
            </Typography>
            <IconButton onClick={() => setPreviewFile(null)}>
              <Close />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent>
          {previewFile?.type.startsWith('image/') && (
            <Box
              component="img"
              src={previewFile.url || (previewFile.file ? URL.createObjectURL(previewFile.file) : '')}
              alt={previewFile.name}
              sx={{ 
                width: '100%', 
                height: 'auto',
                maxHeight: '70vh',
                objectFit: 'contain'
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </Box>
  );
};

export default PhotoUploader;