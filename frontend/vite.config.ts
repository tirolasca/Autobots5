/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // Somente desenvolvimento: o Vite encaminha /api/* para o backend local, sem CORS.
  // Em produção a URL da API vem de VITE_API_URL (build) ou de config.js (runtime).
  const backend = env.DEV_API_TARGET || 'http://localhost:8080'

  return {
    plugins: [react(), tailwindcss()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: {
      port: 5173,
      proxy: {
        '/api': { target: backend, changeOrigin: true, rewrite: (path) => path.replace(/^\/api/, '') },
      },
    },
    build: {
      target: 'es2023',
      sourcemap: false,
      chunkSizeWarningLimit: 700,
    },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      css: false,
      exclude: ['e2e/**', 'node_modules/**', 'dist/**'],
      coverage: { provider: 'v8', include: ['src/lib/**', 'src/components/**', 'src/features/**'] },
    },
  }
})
