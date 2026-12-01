import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    // Chaque base PGlite met ~1 s à démarrer.
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
})
