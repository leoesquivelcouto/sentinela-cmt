import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

const raiz = path.resolve(__dirname);
// No GitHub Pages o site fica em /<nome-do-repositorio>/. Localmente, use VITE_BASE=/ se preferir.
const base = process.env.VITE_BASE ?? '/sentinela-cmt/';

export default defineConfig({
  root: raiz,
  base,
  plugins: [react()],
  resolve: { preserveSymlinks: true },
  server: { port: 5173, fs: { strict: false } },
  build: {
    outDir: path.join(raiz, 'dist'),
    emptyOutDir: true,
    chunkSizeWarningLimit: 3200,
    rollupOptions: { output: { manualChunks: { firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore'] } } },
  },
});
