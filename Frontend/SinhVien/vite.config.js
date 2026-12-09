import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = fileURLToPath(new URL('.', import.meta.url))

// https://vite.dev/config/
export default defineConfig({
  base: '/sinhvien/',
  plugins: [react(), tailwindcss()],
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
    port: 5174,
    proxy: {
      '/sinhvien/api': {
        target: process.env.LMS_API_PROXY_TARGET || 'http://127.0.0.1:3200',
        changeOrigin: true,
        rewrite: path => path.replace(/^\/sinhvien/, ''),
      },
      '/api': {
        target: process.env.LMS_API_PROXY_TARGET || 'http://127.0.0.1:3200',
        changeOrigin: true,
      },
    },
  },
})
