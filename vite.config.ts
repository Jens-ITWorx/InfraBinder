import { configDefaults, defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { offlineAssets } from './vite.offline.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), offlineAssets()],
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
  // The gateway and the release scripts have their own test commands.
  test: { exclude: [...configDefaults.exclude, 'server/**', 'scripts/**'] },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          includeDependenciesRecursively: false,
          groups: [
            { name: 'data-seed', test: /\/src\/data\// },
            { name: 'icons-vendor', test: /\/node_modules\/lucide-react\//, priority: 2 },
            { name: 'react-vendor', test: /\/node_modules\/(react|react-dom|scheduler)\//, priority: 2 },
            { name: 'vendor', test: /\/node_modules\// },
            // Keep the login graph independent of the authenticated workspace.
            { name: 'workspace', test: /\/src\/app\/(?!AppErrorBoundary|registerServiceWorker)/, maxSize: 85000 },
            { name: 'editors', test: /\/src\/features\/(editor|assets|knowledge|workspaces|sites|shared)\//, maxSize: 85000 },
            { name: 'details', test: /\/src\/components\/(objectDetail|panels|attachments)\//, maxSize: 85000 },
            { name: 'controls', test: /\/src\/components\/(forms|dialogs|command)\//, maxSize: 85000 },
            // Everything here loads with the workspace, so code that only a lazy view needs stays out.
            { name: 'records', test: /\/src\/lib\/(?!browserStorageScope|browserFiles|auth|assistant|attachmentStorage|csvIntegrationPacks|csvPreview|documentationPack|encryptedBackups|fieldMode|platformReadiness|procedurePolicies|rcHardening|report(?:s|Markdown|SecurityExposure|AssetLifecycle|AuditActivity)|staticSiteExport|workspaceSync)/, maxSize: 85000 },
          ],
        },
      },
    },
  },
})
