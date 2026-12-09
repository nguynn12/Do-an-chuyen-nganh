import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = fileURLToPath(new URL('.', import.meta.url))

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      react: resolve(__dirname, 'node_modules/react'),
      'react-dom': resolve(__dirname, 'node_modules/react-dom'),
      'lucide-react': resolve(__dirname, 'node_modules/lucide-react'),
      'react-router-dom': resolve(__dirname, 'node_modules/react-router-dom'),
    },
    dedupe: ['react', 'react-dom', 'lucide-react', 'react-router-dom'],
  },
  server: {
    port: 5173,
    proxy: {
      '/sinhvien/api': {
        target: process.env.LMS_STUDENT_API_PROXY_TARGET || 'http://localhost:3296',
        changeOrigin: true,
        rewrite: path => path.replace(/^\/sinhvien/, ''),
      },
      '/sinhvien/': {
        target: process.env.LMS_STUDENT_WEB_PROXY_TARGET || 'http://localhost:5274',
        changeOrigin: true,
        ws: true,
      },
      '/api': {
        target: process.env.LMS_API_PROXY_TARGET || 'http://127.0.0.1:3200',
        changeOrigin: true,
      },
    },
  },
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        auth: resolve(__dirname, 'auth.html'),
      },
    },
  },
})
