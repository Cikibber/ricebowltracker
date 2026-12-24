import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          environment: 'jsdom',
          include: ['src/**/*.test.{ts,tsx}'],
          setupFiles: ['./tests/setup.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'rules',
          environment: 'node',
          include: ['tests/rules/**/*.test.ts', 'tests/integration/**/*.test.ts'],
          testTimeout: 20000,
          fileParallelism: false,
        },
      },
    ],
    coverage: {
      provider: 'v8',
      include: ['src/shared/**', 'src/lib/**', 'src/hooks/**', 'src/pages/**'],
      exclude: ['**/*.test.*', 'src/lib/orders.ts', 'src/lib/orderForm.ts'], // orders.ts: covered by tests/integration (emulator)
      thresholds: { lines: 80, functions: 80, branches: 75, statements: 80 },
    },
  },
});
