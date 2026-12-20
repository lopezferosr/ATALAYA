import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname),
      // 'server-only' lanza un error fuera de React Server Components; en los tests lo sustituimos.
      'server-only': path.resolve(__dirname, 'tests/empty-module.ts'),
    },
  },
  test: { environment: 'node', include: ['tests/**/*.test.ts'], env: { APP_SECRET: 'test-secret-de-al-menos-32-caracteres-xx' } },
});
