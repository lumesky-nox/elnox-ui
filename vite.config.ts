import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { desktopBundle } from './server/desktop.ts'
import { studioApi } from './server/api.ts'

const root = fileURLToPath(new URL('.', import.meta.url))
export default defineConfig({
  plugins: [react(), tailwind(), desktopBundle(resolve(root, '.studio/desktop')), studioApi(resolve(root, '.studio'))],
  resolve: { alias: { '@': resolve(root, 'src/inherited') } },
  server: { host: '127.0.0.1', port: 5173, strictPort: true, fs: { deny: ['**/.studio/**', '**/.git/**', '**/.env*', '**/*.pem', '**/.npmrc'] } },
  build: { rollupOptions: { input: { studio: resolve(root, 'index.html'), canvas: resolve(root, 'canvas.html') } } }
})
