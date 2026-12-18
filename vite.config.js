import { defineConfig } from 'vite';

// Root-absolute asset URLs. `base: './'` would resolve /studio and /dashboard
// to /studio/assets and /dashboard/assets. Shared proofs at /p/:id are served
// by the Worker from R2 and do not use this base.
export default defineConfig({
  base: '/',
  appType: 'spa',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
  },
});
