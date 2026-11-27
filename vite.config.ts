import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch:
        process.env.DISABLE_HMR === 'true'
          ? null
          : {
              ignored: [
                '**/.agents/**',
                '**/graphify-out/**',
                '**/test-results/**',
                '**/playwright-report/**',
                '**/.local-backups/**',
                '**/mockups/**',
                '**/images/**',
                '**/Microsoft/**',
              ],
            },
    },
    test: {
      include: ['tests/**/*.test.{js,ts}'],
      exclude: ['e2e/**', 'node_modules/**'],
      // Database-backed suites share one test database; keep files isolated.
      fileParallelism: false,
    },
  };
});
