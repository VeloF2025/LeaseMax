import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { analyzer } from 'vite-bundle-analyzer'

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    ...(process.env.ANALYZE === 'true' ? [analyzer()] : [])
  ],
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
        secure: false,
      },
    },
  },
  resolve: {
    alias: {
      '@': '/src',
      '@/components': '/src/components',
      '@/pages': '/src/pages',
      '@/store': '/src/store',
      '@/services': '/src/services',
      '@/hooks': '/src/hooks',
      '@/utils': '/src/utils',
      '@/types': '/src/types',
      '@/styles': '/src/styles',
      '@/layouts': '/src/layouts',
      '@/theme': '/src/theme',
      '@/api': '/src/api',
      '@/routes': '/src/routes',
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: mode === 'development',
    minify: 'terser',
    target: 'es2020',
    reportCompressedSize: true,
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks: (id) => {
          // Vendor chunks for better caching
          if (id.includes('node_modules')) {
            if (id.includes('react') || id.includes('react-dom')) {
              return 'react-vendor';
            }
            if (id.includes('@mui')) {
              return 'mui-vendor';
            }
            if (id.includes('react-router')) {
              return 'routing-vendor';
            }
            if (id.includes('@reduxjs') || id.includes('react-redux') || id.includes('@tanstack/react-query')) {
              return 'state-vendor';
            }
            if (id.includes('recharts') || id.includes('chart.js') || id.includes('d3')) {
              return 'charts-vendor';
            }
            if (id.includes('axios') || id.includes('@emotion')) {
              return 'utils-vendor';
            }
            return 'vendor';
          }
          
          // Feature-based chunks
          if (id.includes('/pages/')) {
            const match = id.match(/\/pages\/([^\/]+)/);
            if (match) {
              return `page-${match[1]}`;
            }
          }
          
          if (id.includes('/components/charts/')) {
            return 'charts-components';
          }
          
          if (id.includes('/components/')) {
            return 'components';
          }
        },
        // Optimize chunk names
        chunkFileNames: 'assets/[name]-[hash].js',
        entryFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash].[ext]'
      },
    },
    terserOptions: {
      compress: {
        drop_console: mode === 'production',
        drop_debugger: true,
        pure_funcs: mode === 'production' ? ['console.log', 'console.info', 'console.debug'] : [],
      },
    },
  },
  optimizeDeps: {
    include: [
      'react', 
      'react-dom', 
      '@mui/material', 
      '@emotion/react', 
      '@emotion/styled',
      'react-router-dom',
      '@reduxjs/toolkit',
      'react-redux'
    ],
  },
  define: {
    global: 'globalThis',
  },
  esbuild: {
    // Remove console statements in production
    drop: mode === 'production' ? ['console', 'debugger'] : [],
  },
}))