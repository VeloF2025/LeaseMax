/**
 * Visually Hidden Component
 * Provides content that is accessible to screen readers but visually hidden
 */

import React from 'react';
import { Box, type BoxProps } from '@mui/material';

export interface VisuallyHiddenProps extends BoxProps {
  children: React.ReactNode;
  focusable?: boolean;
}

/**
 * Component that visually hides content but keeps it accessible to screen readers
 * Uses CSS techniques that don't interfere with screen reader functionality
 */
export const VisuallyHidden: React.FC<VisuallyHiddenProps> = ({
  children,
  focusable = false,
  sx,
  ...props
}) => {
  return (
    <Box
      sx={{
        position: 'absolute',
        width: '1px',
        height: '1px',
        padding: 0,
        margin: '-1px',
        overflow: 'hidden',
        clip: 'rect(0, 0, 0, 0)',
        whiteSpace: 'nowrap',
        border: 0,
        ...(focusable && {
          '&:focus': {
            position: 'static',
            width: 'auto',
            height: 'auto',
            padding: 'inherit',
            margin: 'inherit',
            overflow: 'visible',
            clip: 'auto',
            whiteSpace: 'normal',
            outline: '2px solid',
            outlineColor: 'primary.main',
            outlineOffset: '2px',
            zIndex: 9999,
            bgcolor: 'background.paper',
            p: 1,
            borderRadius: 1,
          },
        }),
        ...sx,
      }}
      {...props}
    >
      {children}
    </Box>
  );
};

export default VisuallyHidden;