import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    // Pecah vendor besar agar tiap chunk < 500 kB (tanpa warning ukuran chunk).
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-db': ['dexie', 'dexie-react-hooks'],
          'vendor-media': ['jszip', 'browser-image-compression'],
          'vendor-icons': ['lucide-react'],
        },
      },
    },
  },
});
