import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      // Proxy the auth/Homelab gateway during local development so the SPA can
      // use same-origin `/api` requests with credentials.
      '/api': {
        target: process.env.VITE_API_PROXY_TARGET || 'http://localhost:4000',
        changeOrigin: true,
      },
    },
  },
  build: {
    rolldownOptions: {
      output: {
        manualChunks(id) {
          const normalizedId = id.replaceAll('\\', '/')
          if (normalizedId.includes('/src/data/')) return 'data-seed'
          if (!normalizedId.includes('/node_modules/')) return undefined
          if (normalizedId.includes('/lucide-react/')) return 'icons-vendor'
          if (normalizedId.includes('/react/') || normalizedId.includes('/react-dom/')) return 'react-vendor'
          return 'vendor'
        },
      },
    },
  },
})
