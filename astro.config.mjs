import { defineConfig } from 'astro/config';
import tailwind from '@tailwindcss/vite';
import { localUrlCheck } from './apps/server/url-check.ts';

const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const configured =
  process.env.DORKFORGE_SITE_URL ||
  (productionHost && 'https://' + productionHost);
const site = configured && new URL(configured);
if (
  site &&
  (site.protocol !== 'https:' ||
    site.pathname !== '/' ||
    site.search ||
    site.hash ||
    site.username ||
    site.password)
) {
  throw new Error('DORKFORGE_SITE_URL must be a bare HTTPS origin.');
}

export default defineConfig({
  site: site ? site.origin : undefined,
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
