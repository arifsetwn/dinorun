import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/three/')) return 'three';
          if (
            id.includes('/node_modules/socket.io-client/') ||
            id.includes('/node_modules/engine.io-client/')
          ) {
            return 'socket';
          }
        },
      },
    },
    chunkSizeWarningLimit: 650,
  },
});
