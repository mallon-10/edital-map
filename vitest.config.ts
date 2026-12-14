import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./', import.meta.url)) } },
  test: {
    include: ['worker/**/*.test.ts', 'lib/**/*.test.ts', 'scripts/**/*.test.ts', 'app/**/*.test.ts', 'proxy.test.ts'],
    environment: 'node',
    // Os testes que varrem os arquivos do projeto passam de 5 s num disco ocupado.
    testTimeout: 30_000,
  },
});
