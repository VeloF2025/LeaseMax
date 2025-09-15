// 🟢 WORKING: Confirmation dialog component with customizable actions

import React from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Button,
  Box,
  Typography,
  useTheme,
  IconButton,
  type DialogProps,
} from '@mui/material';
import {
  Close as CloseIcon,
  Warning as WarningIcon,
  Error as ErrorIcon,
  Info as InfoIcon,
  CheckCircle as CheckCircleIcon,
  Delete as DeleteIcon,
} from '@mui/icons-material';
import { LoadingSpinner } from './LoadingSpinner';

/**
 * Confirmation dialog variant types
 */
export type ConfirmVariant = 'default' | 'warning' | 'error' | 'info' | 'success' | 'delete';

/**
 * Confirmation dialog props
 */
export interface ConfirmDialogProps extends Omit<DialogProps, 'onClose'> {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title?: string;
  message?: string;
  variant?: ConfirmVariant;
  confirmText?: string;
  cancelText?: string;
  loading?: boolean;
  disabled?: boolean;
  showCloseIcon?: boolean;
  content?: React.ReactNode;
  actions?: React.ReactNode;
  icon?: React.ReactNode;
  destructive?: boolean;
}

/**
 * Get variant configuration
 */
const getVariantConfig = (variant: ConfirmVariant, theme: any) => {
  const configs = {
    default: {
      icon: <InfoIcon />,
      color: theme.palette.primary.main,
      confirmButtonProps: { color: 'primary' as const },
    },
    warning: {
      icon: <WarningIcon />,
      color: theme.palette.warning.main,
      confirmButtonProps: { color: 'warning' as const },
    },
    error: {
      icon: <ErrorIcon />,
      color: theme.palette.error.main,
      confirmButtonProps: { color: 'error' as const, variant: 'contained' as const },
    },
    info: {
      icon: <InfoIcon />,
      color: theme.palette.info.main,
      confirmButtonProps: { color: 'info' as const },
    },
    success: {
      icon: <CheckCircleIcon />,
      color: theme.palette.success.main,
      confirmButtonProps: { color: 'success' as const },
    },
    delete: {
      icon: <DeleteIcon />,
      color: theme.palette.error.main,
      confirmButtonProps: { 
        color: 'error' as const, 
        variant: 'contained' as const,
      },
    },
  };

  return configs[variant] || configs.default;
};

/**
 * Main ConfirmDialog component
 */
export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  onClose,
  onConfirm,
  title,
  message,
  variant = 'default',
  confirmText,
  cancelText = 'Cancel',
  loading = false,
  disabled = false,
  showCloseIcon = true,
  content,
  actions,
  icon,
  destructive = false,
  maxWidth = 'xs',
  fullWidth = true,
  ...dialogProps
}) => {
  const theme = useTheme();
  const [isConfirming, setIsConfirming] = React.useState(false);

  // Auto-detect destructive actions
  const isDestructive = destructive || variant === 'error' || variant === 'delete';
  
  // Get variant configuration
  const variantConfig = getVariantConfig(variant, theme);
  
  // Default texts based on variant and destructive nature
  const defaultConfirmText = isDestructive ? 'Delete' : 'Confirm';
  const finalConfirmText = confirmText || defaultConfirmText;
  
  // Default title based on variant
  const getDefaultTitle = () => {
    switch (variant) {
      case 'delete':
        return 'Confirm Deletion';
      case 'error':
        return 'Error';
      case 'warning':
        return 'Warning';
      case 'info':
        return 'Information';
      case 'success':
        return 'Success';
      default:
        return 'Confirm Action';
    }
  };

  const finalTitle = title || getDefaultTitle();

  const handleConfirm = async () => {
    if (loading || disabled) return;

    setIsConfirming(true);
    try {
      await onConfirm();
      // Only close dialog if onConfirm doesn't handle it
      onClose();
    } catch (error) {
      // Error handling should be done by parent component
      console.error('Confirmation action failed:', error);
    } finally {
      setIsConfirming(false);
    }
  };

  const handleClose = () => {
    if (isConfirming) return;
    onClose();
  };

  const displayIcon = icon || variantConfig.icon;

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth={maxWidth}
      fullWidth={fullWidth}
      {...dialogProps}
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-description"
    >
      {/* Header with title and close button */}
      <DialogTitle
        id="confirm-dialog-title"
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          pb: 1,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {displayIcon && (
            <Box
              sx={{
                color: variantConfig.color,
                display: 'flex',
                alignItems: 'center',
              }}
            >
              {displayIcon}
            </Box>
          )}
          <Typography variant="h6" component="span">
            {finalTitle}
          </Typography>
        </Box>
        
        {showCloseIcon && (
          <IconButton
            aria-label="close"
            onClick={handleClose}
            disabled={isConfirming}
            size="small"
          >
            <CloseIcon />
          </IconButton>
        )}
      </DialogTitle>

      {/* Content */}
      <DialogContent>
        {message && (
          <DialogContentText id="confirm-dialog-description">
            {message}
          </DialogContentText>
        )}
        {content}
      </DialogContent>

      {/* Actions */}
      <DialogActions sx={{ p: 2, pt: 1 }}>
        {actions || (
          <>
            <Button
              onClick={handleClose}
              disabled={isConfirming}
              color="inherit"
            >
              {cancelText}
            </Button>
            <Button
              onClick={handleConfirm}
              disabled={disabled || loading}
              {...variantConfig.confirmButtonProps}
              startIcon={
                (loading || isConfirming) ? (
                  <LoadingSpinner size="small" />
                ) : undefined
              }
            >
              {finalConfirmText}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
};

/**
 * Delete confirmation dialog
 */
export interface DeleteConfirmDialogProps
  extends Omit<ConfirmDialogProps, 'variant' | 'destructive'> {
  resourceName?: string;
  resourceType?: string;
}

export const DeleteConfirmDialog: React.FC<DeleteConfirmDialogProps> = ({
  resourceName,
  resourceType = 'item',
  title,
  message,
  confirmText = 'Delete',
  ...props
}) => {
  const finalTitle = title || `Delete ${resourceType}`;
  const finalMessage = message || (
    resourceName
      ? `Are you sure you want to delete "${resourceName}"? This action cannot be undone.`
      : `Are you sure you want to delete this ${resourceType}? This action cannot be undone.`
  );

  return (
    <ConfirmDialog
      {...props}
      variant="delete"
      title={finalTitle}
      message={finalMessage}
      confirmText={confirmText}
      destructive
    />
  );
};

/**
 * Save confirmation dialog
 */
export interface SaveConfirmDialogProps
  extends Omit<ConfirmDialogProps, 'variant'> {
  hasUnsavedChanges?: boolean;
}

export const SaveConfirmDialog: React.FC<SaveConfirmDialogProps> = ({
  title = 'Save Changes',
  message = 'You have unsaved changes. Would you like to save them?',
  confirmText = 'Save',
  hasUnsavedChanges = true,
  ...props
}) => {
  if (!hasUnsavedChanges) return null;

  return (
    <ConfirmDialog
      {...props}
      variant="warning"
      title={title}
      message={message}
      confirmText={confirmText}
    />
  );
};

/**
 * Discard changes confirmation dialog
 */
export interface DiscardConfirmDialogProps
  extends Omit<ConfirmDialogProps, 'variant' | 'destructive'> {
  hasUnsavedChanges?: boolean;
}

export const DiscardConfirmDialog: React.FC<DiscardConfirmDialogProps> = ({
  title = 'Discard Changes',
  message = 'You have unsaved changes. Are you sure you want to discard them?',
  confirmText = 'Discard',
  hasUnsavedChanges = true,
  ...props
}) => {
  if (!hasUnsavedChanges) return null;

  return (
    <ConfirmDialog
      {...props}
      variant="warning"
      title={title}
      message={message}
      confirmText={confirmText}
      destructive
    />
  );
};

/**
 * Logout confirmation dialog
 */
export const LogoutConfirmDialog: React.FC<
  Omit<ConfirmDialogProps, 'variant' | 'title' | 'message' | 'confirmText'>
> = (props) => {
  return (
    <ConfirmDialog
      {...props}
      variant="warning"
      title="Confirm Logout"
      message="Are you sure you want to log out?"
      confirmText="Logout"
    />
  );
};

/**
 * Custom hook for managing confirm dialogs
 */
export interface UseConfirmDialogOptions {
  title?: string;
  message?: string;
  variant?: ConfirmVariant;
  confirmText?: string;
  cancelText?: string;
}

export const useConfirmDialog = () => {
  const [isOpen, setIsOpen] = React.useState(false);
  const [options, setOptions] = React.useState<UseConfirmDialogOptions>({});
  const [resolver, setResolver] = React.useState<{
    resolve: (value: boolean) => void;
  } | null>(null);

  const confirm = React.useCallback(
    (confirmOptions: UseConfirmDialogOptions = {}): Promise<boolean> => {
      return new Promise((resolve) => {
        setOptions(confirmOptions);
        setResolver({ resolve });
        setIsOpen(true);
      });
    },
    []
  );

  const handleConfirm = React.useCallback(() => {
    if (resolver) {
      resolver.resolve(true);
      setResolver(null);
    }
    setIsOpen(false);
  }, [resolver]);

  const handleClose = React.useCallback(() => {
    if (resolver) {
      resolver.resolve(false);
      setResolver(null);
    }
    setIsOpen(false);
  }, [resolver]);

  const ConfirmDialogComponent = React.useCallback(
    () => (
      <ConfirmDialog
        open={isOpen}
        onClose={handleClose}
        onConfirm={handleConfirm}
        {...options}
      />
    ),
    [isOpen, handleClose, handleConfirm, options]
  );

  return {
    confirm,
    ConfirmDialog: ConfirmDialogComponent,
    isOpen,
  };
};