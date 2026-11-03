import { defineConfig } from 'vite';

export default defineConfig({
  // Relative asset paths so the same build works on GitHub Pages and itch.io.
  base: './',
  build: {
    target: 'es2022',
    sourcemap: true,
    // Three.js is ~130 KB gzipped on its own; our real budget is 400 KB gzipped (see design doc).
    chunkSizeWarningLimit: 700,
  },
});
