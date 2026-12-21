import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const BUILD_ID = String(Date.now());

function emitVersionPlugin() {
  return {
    name: 'smartpg-emit-version',
    writeBundle(options) {
      const outDir = options.dir || 'dist';
      fs.writeFileSync(
        path.join(outDir, 'version.json'),
        JSON.stringify({ buildId: BUILD_ID, builtAt: new Date().toISOString() })
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), emitVersionPlugin()],
  define: {
    __APP_BUILD_ID__: JSON.stringify(BUILD_ID),
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom', 'zustand', 'axios'],
          'vendor-map': ['leaflet', 'react-leaflet'],
          'vendor-ui': ['lucide-react', 'socket.io-client'],
        },
      },
    },
  },
  server: {
    port: 5173,
    open: true,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
      '/socket.io': {
        target: 'http://localhost:5000',
        ws: true,
        changeOrigin: true,
      },
    },
  },
});
