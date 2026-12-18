import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

const projectRoot = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@Methods': path.join(projectRoot, 'src/methods'),
      '@Utils': path.join(projectRoot, 'src/utils'),
      '@Numerical': path.join(projectRoot, 'src/numerical'),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
