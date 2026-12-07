import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base: the site is served from the root of shermanleejm.github.io and routes by URL hash.
export default defineConfig({ base: './', plugins: [react()], build: { outDir: 'dist' } });
