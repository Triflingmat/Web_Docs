import vue from '@vitejs/plugin-vue'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const proxy = {
    '/api': { target: env.KB_API_TARGET || 'http://localhost:8080', changeOrigin: true },
  }
  return { plugins: [vue()], server: { proxy }, preview: { proxy } }
})
