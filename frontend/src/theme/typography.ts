/**
 * MUI Typography Configuration
 * Font system and text styles
 */

import { TypographyOptions } from '@mui/material/styles/createTypography';

export const typography: TypographyOptions = {
  fontFamily: [
    'Inter',
    '-apple-system',
    'BlinkMacSystemFont',
    '"Segoe UI"',
    'Roboto',
    '"Helvetica Neue"',
    'Arial',
    'sans-serif',
    '"Apple Color Emoji"',
    '"Segoe UI Emoji"',
    '"Segoe UI Symbol"',
  ].join(','),
  
  h1: {
    fontWeight: 700,
    fontSize: '3rem',
    lineHeight: 1.2,
    letterSpacing: '-0.02em',
  },
  
  h2: {
    fontWeight: 700,
    fontSize: '2.25rem',
    lineHeight: 1.3,
    letterSpacing: '-0.01em',
  },
  
  h3: {
    fontWeight: 600,
    fontSize: '1.875rem',
    lineHeight: 1.4,
    letterSpacing: '-0.01em',
  },
  
  h4: {
    fontWeight: 600,
    fontSize: '1.5rem',
    lineHeight: 1.4,
    letterSpacing: '-0.01em',
  },
  
  h5: {
    fontWeight: 600,
    fontSize: '1.25rem',
    lineHeight: 1.5,
    letterSpacing: '0',
  },
  
  h6: {
    fontWeight: 600,
    fontSize: '1.125rem',
    lineHeight: 1.5,
    letterSpacing: '0',
  },
  
  subtitle1: {
    fontSize: '1rem',
    lineHeight: 1.75,
    letterSpacing: '0',
    fontWeight: 500,
  },
  
  subtitle2: {
    fontSize: '0.875rem',
    lineHeight: 1.75,
    letterSpacing: '0',
    fontWeight: 500,
  },
  
  body1: {
    fontSize: '1rem',
    lineHeight: 1.5,
    letterSpacing: '0',
    fontWeight: 400,
  },
  
  body2: {
    fontSize: '0.875rem',
    lineHeight: 1.5,
    letterSpacing: '0',
    fontWeight: 400,
  },
  
  button: {
    fontSize: '0.875rem',
    lineHeight: 1.75,
    letterSpacing: '0.02em',
    fontWeight: 600,
    textTransform: 'none',
  },
  
  caption: {
    fontSize: '0.75rem',
    lineHeight: 1.5,
    letterSpacing: '0.01em',
    fontWeight: 400,
  },
  
  overline: {
    fontSize: '0.75rem',
    lineHeight: 2,
    letterSpacing: '0.08em',
    fontWeight: 600,
    textTransform: 'uppercase',
  },
};

export default typography;