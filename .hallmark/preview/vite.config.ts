import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const stub = fileURLToPath(new URL('./stubs.ts', import.meta.url));
const root = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  root,
  publicDir: fileURLToPath(new URL('../../public', import.meta.url)),
  plugins: [react()],
  resolve: {
    alias: [
      { find: /^.*\/firebase$/, replacement: stub },
      { find: /^.*\/hooks\/useMenu$/, replacement: stub },
      { find: /^.*\/hooks\/useStoreSettings$/, replacement: stub },
      { find: /^.*\/lib\/lookup$/, replacement: stub },
    ],
  },
  server: { fs: { allow: [fileURLToPath(new URL('../..', import.meta.url))] } },
});
