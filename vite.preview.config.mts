import { defineConfig } from 'vite';
import { localUrlCheck } from './apps/server/url-check.ts';
import { previewHeaders } from './apps/web/src/site-security.ts';

export default defineConfig({
  preview: {
    host: '127.0.0.1',
    port: 4321,
    strictPort: true,
    headers: previewHeaders,
  },
  plugins: [
    {
      name: 'dorkforge-local-url-check',
      configurePreviewServer(server) {
        server.middlewares.use(localUrlCheck);
      },
    },
  ],
});
