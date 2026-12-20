import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    environment: 'jsdom',
    setupFiles: ['tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.d.ts', 'src/**/*.lazy.ts', 'src/app/index.tsx', 'src/app/types.ts', 'src/app/lib/types.ts'],
      reporter: ['text', 'html', 'json-summary'],
      thresholds: { statements: 90, lines: 90, functions: 90, branches: 70 },
    },
  },
})
