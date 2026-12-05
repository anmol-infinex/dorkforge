import { defineConfig } from 'vite';
import { localUrlCheck } from './apps/server/url-check.ts';

export default defineConfig({
  preview: { host: '127.0.0.1', port: 4321, strictPort: true },
  plugins: [
    {
      name: 'dorkforge-local-url-check',
      configurePreviewServer(server) {
        server.middlewares.use(localUrlCheck);
      },
    },
  ],
});
