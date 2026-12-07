import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      input: {
        main: path.resolve(import.meta.dirname, 'index.html'),
        'main-guest': path.resolve(import.meta.dirname, 'src/main-guest.tsx'),
        'main-partner': path.resolve(import.meta.dirname, 'src/main-partner.tsx'),
        'main-admin': path.resolve(import.meta.dirname, 'src/main-admin.tsx'),
      },
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-icons',
              test: /node_modules.*lucide-react/,
              priority: 30,
              minSize: 0,
            },
            {
              name: 'vendor-qrcode',
              test: /node_modules.*qrcode/,
              priority: 30,
              minSize: 0,
            },
            {
              name: 'vendor-router',
              test: /node_modules.*react-router/,
              priority: 30,
              minSize: 0,
            },
            {
              name: 'vendor-core',
              test: /node_modules/,
              priority: 20,
              minSize: 0,
            },
            {
              name: 'portal-guest',
              test: /GuestApp|InteractiveDiscoveryMap|haptics/,
              priority: 10,
              minSize: 0,
            },
            {
              name: 'portal-partner',
              test: /PartnerConsole/,
              priority: 10,
              minSize: 0,
            },
            {
              name: 'portal-admin',
              test: /AdminDashboard/,
              priority: 10,
              minSize: 0,
            },
            {
              name: 'portal-hub',
              test: /LaunchHub/,
              priority: 10,
              minSize: 0,
            },
          ],
        },
      }
    }
  }
})
