# Launch checklist

- Run lint, typecheck, unit and browser tests. Run the release and Lighthouse checks locally or in CI.
- Choose the final HTTPS origin and set `DORKFORGE_SITE_URL` before building. Inspect the resulting canonical tags, robots sitemap link and sitemap URLs.
- Serve the static build with the response headers exported by [site-security.ts](../apps/web/src/site-security.ts). The static HTML includes a CSP fallback. Frame blocking requires the HTTP header. Test the actual served headers, not just the HTML.
- Keep the local URL checker out of the public deployment. It is a local preview/dev feature.
- Confirm publication and host settings with Anmol. No deployment is performed by the quality workflow.
- Open an authorized review and confirm domain input, Google links, keyboard navigation, evidence, file import/export and report downloads.
- Verify fresh Lighthouse results and review real browser contrast/focus. Delay launch if required gates fail.

## Vercel

Use the Other framework preset and Node 24. The committed Vercel configuration builds only static pages to `dist`, omits the local-only URL checker form, and sends the required CSP and response headers. Use a ready production alias as the canonical origin. Vercel can provide it via `VERCEL_PROJECT_PRODUCTION_URL` and `DORKFORGE_SITE_URL` takes precedence.
