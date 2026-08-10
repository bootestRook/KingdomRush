import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    outDir: 'artifacts/dist',
  },
  test: {
    environment: 'node',
    include: ['tests/{simulation,content}/**/*.test.ts'],
    coverage: {
      reporter: ['text', 'html'],
    },
  },
});
