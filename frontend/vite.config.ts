import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { APP_NAME } from './src/config.ts'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      // Puts the app name from src/config.ts into index.html.
      name: 'app-name-in-html',
      transformIndexHtml: (html) => html.replaceAll('%APP_NAME%', APP_NAME),
    },
  ],
  server: {
    // When VITE_USE_MOCK=false, calls to /api go to the C++ backend.
    proxy: { '/api': 'http://localhost:8080' },
  },
  preview: {
    proxy: { '/api': 'http://localhost:8080' },
  },
})
