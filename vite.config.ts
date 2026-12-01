import { defineConfig } from 'vite';

// base: './' so the build works from any sub-path (GitHub Pages / Cloudflare Pages).
export default defineConfig({
  base: './',
  build: { target: 'es2020' },
});
