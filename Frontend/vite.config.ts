import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ['BACKEND_URL', 'DEV_BACKEND_URL'])

  return {
    plugins: [react(), tailwindcss()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    // Files under public are imported as hashed assets, including the unit catalog.
    publicDir: false,
    define: {
      'import.meta.env.BACKEND_URL': JSON.stringify(
        mode === 'development' ? env.DEV_BACKEND_URL || null : env.BACKEND_URL || null
      ),
    },
    server: {
      host: '127.0.0.1',
      port: 3000,
      open: true,
    },
    build: { outDir: 'build', assetsInlineLimit: 0 },
    worker: {
      rolldownOptions: { output: { entryFileNames: 'sw-images.js' } },
    },
  }
})
