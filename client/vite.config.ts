import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: { host: true },
  // Three.js (~600 ko) et Colyseus (~200 ko) : c'est attendu pour un moteur 3D.
  build: { chunkSizeWarningLimit: 1000 },
});
