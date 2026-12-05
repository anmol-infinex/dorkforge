# DorkForge

DorkForge is a free, browser-based review of an organization's published policies, guides and notices. This first local review release contains 25 search dorks in six categories. Search links open in Google, Bing or DuckDuckGo. The reviewer decides whether an item needs attention.

## Run locally

Use Node 26 and npm. Run `npm ci` to install the locked dependencies, then `npm run dev` to start Astro. Open the local address Astro prints.

## Review a domain

Enter a domain or URL. Filter by category, risk or keywords, then open one search at a time. Each row shows the domain-scoped query exactly as sent to the selected provider. Exact phrases and PDF filters are set per dork. A search result by itself is never scored as a finding. Preview or copy the exact query, try alternate wording when needed, and select PDF only to look for published documents. Mark each item clean, found, or no relevant result. An unresolved search does not count toward the grade. Re-entering the same domain restores progress on the same browser origin. Ctrl+K focuses the domain field, / focuses the filter, and N opens the next unchecked search.

The review sidebar separates assessed checks, issues, inconclusive searches, and unchecked items. Use **Review status** to narrow the checklist. Markdown and print/PDF exports include the full checklist, notes and evidence, with recorded issues first. The PNG card shows a grade and review coverage without a domain. Grades are provisional until the checklist is complete. Each marked finding subtracts 12, 6, 3 or 1 points for critical, high, medium or low severity. Each category can subtract at most 25. Grades A, B, C and D begin at 90, 75, 60 and 40. Lower scores receive F.

## Privacy and limitations

The app hashes the normalized domain to partition local browser storage. Hashes are identifiers, not encryption. Notes stay in local storage until browser site data is cleared. Evidence links are saved only when you choose **Save evidence**, and must point at the review domain or one of its subdomains. Use a public URL because Markdown and PDF reports include it. Opening a search sends the query to the selected provider. Results and index coverage vary. This release contains no backend and performs no live checks.

## URL availability check

Open **Check a URL** and paste a full public HTTP or HTTPS address. The checker runs on paste, when you finish entering the address and leave the field, or when you select **Check URL**. It checks one URL at a time without opening a new tab. A successful HTTP response confirms reachability, while 404 and 410 report an unavailable page. Access restrictions, DNS errors and timeouts have separate outcomes.

The endpoint is available from the local dev server and preview command on localhost. This feature needs the Node process running and does not run from a static-only deployment. The checker uses public IPv4, standard HTTP/HTTPS ports, a short timeout and at most two redirects. It reads response status and headers only.

## Google query builder

Choose a public-document topic and a domain. The preview updates as you change the wording, PDF filter, excluded words or date range. Use **Run on Google** to open the exact query shown, or copy it. From any check, expand its details and choose **Refine in query builder** to start with that topic and domain.

## Search preview

The workflow section plays a silent loop that illustrates a domain-scoped search for public documentation. **Pause motion** stops the clip and the background effects. The poster is visible when reduced motion is enabled or the clip is unavailable. The review score updates in the review workspace.

Regenerate the original clip and poster with `python scripts/render-search-preview.py` using Pillow and FFmpeg. These tools are only needed to render the assets. The site build uses the included assets.

## Project research

See [search design research](docs/SEARCH-RESEARCH.md) for the GitHub projects and provider documentation behind the search workflow.

## Development

- `packages/dorks` holds the review library.
- `packages/core` handles normalization, validation, link construction and scoring.
- `apps/web` contains the static Astro interface.
- `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` check the code and produce the site in `dist`.
- `npx playwright install chromium`, then `npm run e2e`, runs the browser workflow. To use installed Microsoft Edge in PowerShell, set `$env:PW_CHANNEL='msedge'` first.

The Phase 1 build brief calls for design approval at the running-site checkpoint before expanding the library or deploying. The supplied HTML demo guided the design. The separately referenced UI.md and HUD PNG were unavailable.
