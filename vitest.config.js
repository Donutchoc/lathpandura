import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Tests for the browser code. They run in jsdom and never call a real server.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['src/test/setup.js'],
    include: ['src/**/*.test.{js,jsx}'],
  },
})
