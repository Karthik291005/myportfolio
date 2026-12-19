import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Relative paths, so the same build works on GitHub Pages, Vercel, Netlify or any folder.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { target: 'es2022', chunkSizeWarningLimit: 1600 },
})
