# Verification results · 5 December 2026

The original [audit](AUDIT.md) used a 10-point engineering assessment for each area. The scores below use the same scale. The measured Lighthouse scores are listed separately.

| Area | Before | After | Evidence |
| --- | ---: | ---: | --- |
| Product fit | 6 | 7 | All 25 rows include a stable ID, risk, domain-scoped query, exact Google URL, action, and expandable guidance. The current library covers public documents. |
| Dork quality | 5 | 7 | Validation checks scope, operator allowlist, quoting, duplicate queries, URL encoding, required remediation, and provenance. The 25 current rows still have no live result verification date. |
| Design | 6 | 8 | Compared the local desktop views with the supplied HTML. The implementation uses compact blue-bordered panels, a hex grade, clear risk stripes, and monospace queries. The progress rail displays actual review data. |
| Performance | 4 | 9 | Initial JavaScript fell from 88,021 to 3,289 gzip bytes. The mobile backdrop is 51,372 bytes and the shader loads on interaction. The local mobile Lighthouse performance score was 100 on both pages. |
| SEO | 3 | 8 | Static reference, Google robots and sitemap metadata, social metadata, and application JSON-LD ship in the build. A fixture origin exercises canonical tags and sitemap generation. The public origin is pending. |
| Accessibility | 6 | 8 | Keyboard-only review start and filter tests, accessible search labels, skip link, footer target sizing, and reduced-motion tests. Local automated accessibility score was 100 on both pages. |
| Security and privacy | 5 | 8 | Preview serves same-origin CSP and frame blocking. Review state stays in memory by default. Pin checks, a repository secret-pattern scan, and npm audit passed. The existing loopback checker was exercised with mocked responses. |
| Tests | 7 | 9 | 35 unit tests and 26 browser cases passed, with all-row Google URL validation and desktop/mobile coverage. GitHub Actions configuration is present. |
| Docs | 4 | 9 | The README includes a three-frame demo GIF, architecture, workflow, and limitations. The launch checklist and verification notes are linked. |

## Local release checks

- ESLint passed. Astro check reported 0 errors and 0 warnings. The production build and static release checks passed.
- Vitest passed 35 tests. Playwright passed 26 desktop and mobile tests in Microsoft Edge. URL-check tests returned simulated 200 and 404 responses.
- `npm audit --audit-level=high` reported zero vulnerabilities at the time of the run. The project dependency manifest and lockfile were unchanged.
- Lighthouse 13.7.0 ran against a local production preview in Chrome using its default mobile configuration. These are lab results from the release build.

| Page | Performance | Accessibility | Best practices | SEO |
| --- | ---: | ---: | ---: | ---: |
| Homepage | 100 | 100 | 100 | 100 |
| Search reference | 100 | 100 | 100 | 100 |

## Pending verification

The live relevance of Google, Bing, and DuckDuckGo results remains unverified. Ordinary public-document reviews have no verified security exposure to map to OWASP/CWE. The suite tests the mapping requirement for future evidence-backed exposure classifications. Review legacy browser site data through browser controls if needed.

The GitHub Actions workflow, a real canonical origin, production response headers, and real-user performance require verification in their intended environments. Deployment and changes to target contact require separate authorization. AGENTS.md, UI.md, and the build prompts were unavailable within the project folder.
