import react from '@vitejs/plugin-react'
import path from 'node:path'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, __dirname, 'VITE_')
  return {
    plugins: [react()],
    resolve: {
      alias: { '@': path.resolve(__dirname, './src') },
    },
    server: {
      port: 5173,
      // Mesma origem em dev: o cookie httpOnly da sessão passa sem CORS.
      proxy: {
        '/api': { target: env.VITE_PROXY_TARGET || 'http://localhost:3000', changeOrigin: true },
      },
    },
  }
})
