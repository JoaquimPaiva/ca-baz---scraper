import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    allowedHosts: [
      "5466-89-152-195-150.ngrok-free.app",
      ".ngrok-free.app",
      "cabaz.automix.space",
    ],
    proxy: {
      '/health': {
        target: 'http://127.0.0.1:3000',
        changeOrigin: true
      },
      '/v1': {
        target: 'http://127.0.0.1:3000',
        changeOrigin: true
      }
    }
  }
});
