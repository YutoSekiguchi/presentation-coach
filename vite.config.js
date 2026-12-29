import { localPdfAssets } from './src/pdf-assets.mjs'
import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  plugins: [localPdfAssets()],
  build: { outDir: 'docs', target: 'es2022', emptyOutDir: true, chunkSizeWarningLimit: 850 },
  esbuild: { jsx: 'automatic' },
  server: { port: 5354 },
  preview: { port: 5354 },
})
