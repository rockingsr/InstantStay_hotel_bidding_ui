import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks: (id) => {
          if (id.includes('node_modules')) {
            if (id.includes('lucide-react')) return 'vendor-icons';
            if (id.includes('qrcode')) return 'vendor-qrcode';
            return 'vendor-core';
          }
          if (id.includes('GuestApp') || id.includes('BareillyInteractiveMap') || id.includes('haptics')) {
            return 'portal-guest';
          }
          if (id.includes('PartnerConsole')) {
            return 'portal-partner';
          }
          if (id.includes('AdminDashboard')) {
            return 'portal-admin';
          }
          if (id.includes('LaunchHub')) {
            return 'portal-hub';
          }
        }
      }
    }
  }
})
