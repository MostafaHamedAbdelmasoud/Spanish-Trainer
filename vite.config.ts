import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // Relative paths let the built site run from any folder or host
  base: './',
  plugins: [react()],
  // Loaded only on upload; preparing it early stops the dev server reloading the page mid-upload
  optimizeDeps: { include: ['xlsx'] },
})
