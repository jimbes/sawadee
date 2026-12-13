import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: { host: true },
  // Three.js seul pèse ~600 ko : c'est attendu pour un moteur 3D.
  build: { chunkSizeWarningLimit: 800 },
});
