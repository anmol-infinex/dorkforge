import { defineConfig } from 'astro/config';
import tailwind from '@tailwindcss/vite';
import { localUrlCheck } from './apps/server/url-check.ts';

export default defineConfig({
  srcDir: './apps/web/src',
  vite: {
    plugins: [
      tailwind(),
      {
        name: 'dorkforge-local-url-check',
        configureServer(server) {
          server.middlewares.use(localUrlCheck);
        },
      },
    ],
  },
  build: { inlineStylesheets: 'never' },
});
