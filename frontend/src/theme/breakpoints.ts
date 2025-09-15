/**
 * MUI Breakpoints Configuration
 * Responsive design breakpoints
 */

import { BreakpointsOptions } from '@mui/material/styles';

export const breakpoints: BreakpointsOptions = {
  values: {
    xs: 0,     // Mobile devices
    sm: 640,   // Small tablets
    md: 768,   // Tablets
    lg: 1024,  // Small laptops
    xl: 1280,  // Desktops
  },
};

// Helper functions for responsive design
export const responsive = {
  // Mobile first approach
  up: (breakpoint: keyof typeof breakpoints.values) => 
    `@media (min-width: ${breakpoints.values[breakpoint]}px)`,
  
  // Desktop first approach
  down: (breakpoint: keyof typeof breakpoints.values) => 
    `@media (max-width: ${breakpoints.values[breakpoint] - 1}px)`,
  
  // Between two breakpoints
  between: (start: keyof typeof breakpoints.values, end: keyof typeof breakpoints.values) =>
    `@media (min-width: ${breakpoints.values[start]}px) and (max-width: ${breakpoints.values[end] - 1}px)`,
  
  // Only specific breakpoint
  only: (breakpoint: keyof typeof breakpoints.values) => {
    const breakpointKeys = Object.keys(breakpoints.values) as Array<keyof typeof breakpoints.values>;
    const currentIndex = breakpointKeys.indexOf(breakpoint);
    const nextBreakpoint = breakpointKeys[currentIndex + 1];
    
    if (!nextBreakpoint) {
      return `@media (min-width: ${breakpoints.values[breakpoint]}px)`;
    }
    
    return `@media (min-width: ${breakpoints.values[breakpoint]}px) and (max-width: ${breakpoints.values[nextBreakpoint] - 1}px)`;
  },
};

export default breakpoints;