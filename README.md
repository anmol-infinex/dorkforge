# DorkForge

DorkForge is a free, manual review of public documents indexed on a domain you own or have permission to review. The library has **25 search dorks in six categories**. It shows the exact domain-scoped query, how to decide whether a result needs attention, and what to fix.

[Live site](https://dorkforge-six.vercel.app/) · [Interactive 3D workflow](https://dorkforge-six.vercel.app/architecture/) · [Search reference](https://dorkforge-six.vercel.app/reference/)

![Demo of loading an example domain, filtering to one dork, and recording a clean result](docs/demo.gif)

## Run locally

Use Node 26 and npm.

```sh
npm ci
npm run dev
```

Open the localhost address printed by Astro. For a production build on localhost, run `npm run build` followed by `npm run preview`.

## Review a domain

1. Enter a domain or URL and select **Load dorks**. Filter by risk, category, or keywords. Press `/` to focus the filter.
2. Open a query in Google. You can switch to Bing or DuckDuckGo, copy the query, or refine the topic in the query builder. Opening a link sends the query to that provider.
3. Mark a check clean, found, or unsure after reading the evidence. A result can be an appropriate public document. Consider its content, date, and audience before marking an issue.
4. Add optional notes or evidence. Download Markdown, print to PDF, or export a domain-free score card. Use **Save review file** and **Load review file** to resume later.

The grade describes findings recorded so far. It stays provisional until all checks are assessed. A finding deducts 12, 6, 3, or 1 points for critical, high, medium, or low impact, up to 25 points per category. Grade thresholds are A at 90, B at 75, C at 60, and D at 40. Scores below 40 receive F.

## Architecture

The 3D workflow explains scope, queries, evidence, scoring, exports, and where each part runs. Open `/architecture/` in a local preview to use it offline.

```mermaid
flowchart LR
    A[Curated library] --> B[Static Astro pages]
    C[Core query and scoring rules] --> B
    B --> D[Review in browser memory]
    D -->|User opens a link| E[Search provider]
    D -->|User explicitly saves| F[Review file or report]
    G[Standalone URL form] -->|Local dev or preview only| H[Loopback Node checker]
    H -->|HTTP status check| I[Submitted public URL]
```

## Privacy and limits

Search scopes and review state live in browser memory. Reloading clears the current review. Evidence URLs and free-form notes can appear in files you choose to save. Review those files before sharing them. The app sends search queries only when you open a provider link.

Search indexes vary and may omit relevant pages. A zero-result search is inconclusive. The shipped rows review public documentation, so they carry no OWASP/CWE exposure classification. The library records a syntax review separately from live result relevance, which remains unverified.

The existing **Check a URL** form is separate from the review. It uses the loopback Node process in dev or preview to check one public URL and report the HTTP status. It can contact that URL and follow up to two redirects. Static hosting has no checker endpoint.

## Verify a release

```sh
npm run lint
npm run typecheck
npm test
npm run build
node scripts/check-release.mjs
npm audit --audit-level=high
npx playwright install chromium
npm run e2e
```

Set `PW_CHANNEL=msedge` to use installed Microsoft Edge for the browser suite. The quality workflow also runs Lighthouse against the local homepage and the static search reference. The [launch checklist](docs/DEPLOYMENT-CHECKLIST.md) covers host headers and the canonical HTTPS origin.

See the [audit](docs/AUDIT.md), [approved plan](docs/PLAN.md), [results](docs/RESULTS.md), [source verification](docs/VERIFY.md), and [changelog](docs/CHANGELOG.md).
