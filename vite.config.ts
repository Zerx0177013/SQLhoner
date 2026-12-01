import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Servi par GitHub Pages sous https://<user>.github.io/SQLhoner/
  base: '/SQLhoner/',
  plugins: [react()],
  // PGlite charge ses fichiers .wasm / .data via import.meta.url :
  // le pré-bundling d'esbuild casserait ces chemins.
  optimizeDeps: {
    exclude: ['@electric-sql/pglite'],
  },
  // Le moteur lance PGlite dans un Web Worker module (src/engine/pglite.worker.ts).
  worker: {
    format: 'es',
  },
})
