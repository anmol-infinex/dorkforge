import { Buffer } from 'node:buffer';
import { test, expect } from '@playwright/test';
// These workflows start in the review workspace after the first-visit film.
test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => sessionStorage.setItem('df-welcome', '1'));
});

test('reviews, filters, persists, isolates domains and exports', async ({
  page,
}) => {
  await page.goto('/');
  const domain = page.getByLabel('Domain to review');
  const start = page.getByRole('button', { name: 'Start review' });
  await domain.fill('localhost');
  await start.click();
  await expect(page.getByRole('status')).toContainText('public domain');
  await domain.fill('example.com');
  await start.click();
  await expect(page.locator('article')).toHaveCount(25);
  const rendered = await page.locator('#checks article').evaluateAll((rows) =>
    rows.map((row) => ({
      query: row.querySelector('.dork-body > code')?.textContent,
      link: row.querySelector<HTMLAnchorElement>('.dork-search-action a')?.href,
      fix: row.querySelector('.dork-fix')?.textContent,
    })),
  );
  for (const row of rendered) {
    expect(row.fix).toMatch(/^What to do .+/);
    expect(row.query).toMatch(/^site:example\.com /);
    const destination = new URL(row.link!);
    expect(destination.hostname).toBe('www.google.com');
    expect(destination.searchParams.get('q')).toBe(row.query);
  }
  const status = page.getByLabel('Status for Product recall instructions');
  await status.selectOption('found');
  await expect(page.locator('#score')).toHaveText('88 / 100');
  await page.locator('article summary').first().click();
  await page
    .getByLabel('Notes for Product recall instructions')
    .fill('Compare the current guide');
  const save = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save review file' }).click();
  const stream = await (await save).createReadStream();
  const parts: Buffer[] = [];
  for await (const chunk of stream!) parts.push(Buffer.from(chunk));
  const reviewFile = Buffer.concat(parts);
  expect(reviewFile.toString()).not.toContain('example.com');
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).filter((key) => key.startsWith('df:')),
    ),
  ).toEqual([]);
  await page.reload();
  await domain.fill('example.com');
  await start.click();
  await expect(status).toHaveValue('unchecked');
  await page.locator('#review-file').setInputFiles({
    name: 'dorkforge-review.json',
    mimeType: 'application/json',
    buffer: reviewFile,
  });
  await expect(status).toHaveValue('found');
  await page.getByLabel('Category', { exact: true }).selectOption('Safety');
  await expect(page.locator('article')).toHaveCount(3);
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Markdown', exact: true }).click();
  expect((await dl).suggestedFilename()).toBe('dorkforge-review.md');
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await domain.fill('example.org');
  await start.click();
  await expect(page.locator('#progress')).toHaveText('0 / 25 reviewed');
});

test('browse before starting, recover from empty filters, and switch domains', async ({
  page,
}) => {
  await page.goto('/');
  await expect(
    page.getByRole('navigation').getByRole('link', { name: 'How it works' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Low', exact: true }).click();
  await expect(page.locator('article')).toHaveCount(12);
  await page.getByLabel('Filter', { exact: true }).fill('no matching checks');
  await expect(page.locator('#list-info')).toContainText('0 of 25');
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.locator('article')).toHaveCount(25);
  await page.getByLabel('Review domain', { exact: true }).fill('example.org');
  await page.getByRole('button', { name: 'Load dorks' }).click();
  await expect(page.locator('#review-title')).toHaveText('Dorks · example.org');
  await page.getByRole('button', { name: 'Low', exact: true }).click();
  await page.getByLabel('Domain to review').fill('example.com');
  await page.getByRole('button', { name: 'Start review' }).click();
  await expect(page.locator('#list-info')).toContainText('25 of 25');
});
test('open next, switch engine, export real files and print current notes', async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // Keep the browser test deterministic and keep the test query local.
  await context.route('https://www.bing.com/**', (route) =>
    route.fulfill({ body: 'Search destination reached' }),
  );
  await page.goto('/');
  await page.getByLabel('Domain to review').fill('https://example.com/@help');
  await page.getByRole('button', { name: 'Start review' }).click();
  await page.getByRole('button', { name: 'Bing', exact: true }).click();
  const pending = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Open next' }).click();
  const popup = await pending;
  await popup.waitForLoadState();
  expect(new URL(popup.url()).searchParams.get('q')).toBe(
    'site:example.com product recall instructions filetype:pdf',
  );
  await popup.close();
  const row = page.locator('article').first();
  await row.locator('summary').click();
  await row.locator('textarea').fill('Replace old guide');
  await row.locator('select').selectOption('found');
  await expect(row.locator('.dork-body > code')).toContainText(
    'site:example.com',
  );
  for (const [name, ext] of [
    ['Markdown', 'md'],
    ['Score card', 'png'],
  ]) {
    const wait = page.waitForEvent('download');
    await page.getByRole('button', { name, exact: true }).click();
    const download = await wait;
    const read = await download.createReadStream();
    const chunks: Buffer[] = [];
    for await (const chunk of read!) chunks.push(Buffer.from(chunk));
    const file = Buffer.concat(chunks);
    if (ext === 'md') expect(file.toString()).toContain('Replace old guide');
    else expect(file.subarray(1, 4).toString()).toBe('PNG');
  }
  await page.emulateMedia({ media: 'print' });
  await page.evaluate(() => dispatchEvent(new Event('beforeprint')));
  await expect(page.locator('#report')).toBeVisible();
  await expect(page.locator('#report')).toContainText('Replace old guide');
  expect(errors).toEqual([]);
});

test('opens a new tab without sharing the original review and prints current notes', async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  for (const tab of [page, other]) {
    await tab.goto('/');
    await tab.getByLabel('Domain to review').fill('example.org');
    await tab.getByRole('button', { name: 'Start review' }).click();
  }
  const first = page.locator('article').first();
  await first.locator('summary').click();
  await first.locator('textarea').fill('Compared the active guide');
  await first.locator('select').selectOption('clean');
  await expect(other.locator('article select').first()).toHaveValue(
    'unchecked',
  );
  const pdf = await page.pdf();
  expect(pdf.subarray(0, 4).toString()).toBe('%PDF');
  await expect(page.locator('#report')).toContainText(
    'Compared the active guide',
  );
});

test('starts a review and focuses the filter using the keyboard', async ({
  page,
}) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('link', { name: 'Skip to main content' }),
  ).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeFocused();
  await page.keyboard.press('Tab');
  const domain = page.getByLabel('Domain to review');
  await expect(domain).toBeFocused();
  await page.keyboard.type('example.com');
  await page.keyboard.press('Enter');
  await expect(page.locator('#library-title')).toBeFocused();
  await page.keyboard.press('/');
  await expect(page.getByLabel('Filter', { exact: true })).toBeFocused();
});
test('account recovery displays and opens the same unquoted Google query', async ({
  page,
  context,
}) => {
  await context.route('https://www.google.com/search**', (r) =>
    r.fulfill({ body: 'Search request received' }),
  );
  await page.goto('/');
  await page.getByLabel('Domain to review').fill('paruluniversity.ac.in');
  await page.getByRole('button', { name: 'Start review' }).click();
  await page.getByLabel('Filter', { exact: true }).fill('account recovery');
  const row = page.locator('article');
  const expected = 'site:paruluniversity.ac.in forgot password';
  await expect(row.locator('code')).toBeVisible();
  await expect(row.locator('code')).toHaveText(expected);
  const popup = page.waitForEvent('popup');
  await row.getByRole('link', { name: /Open in Google/ }).click();
  const result = await popup;
  await result.waitForLoadState();
  expect(new URL(result.url()).searchParams.get('q')).toBe(expected);
});

test('refines and copies a query, then records no relevant result separately', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await page.getByLabel('Domain to review').fill('paruluniversity.ac.in');
  await page.getByRole('button', { name: 'Start review' }).click();
  await page.getByLabel('Filter', { exact: true }).fill('ACC-015');
  const row = page.locator('article');
  const query = 'site:paruluniversity.ac.in accessibility filetype:pdf';
  await expect(row.locator('code')).toHaveText(query);
  await row.locator('summary').click();
  const alternate = row.getByRole('link', { name: 'Try different wording' });
  expect(
    new URL((await alternate.getAttribute('href'))!).searchParams.get('q'),
  ).toBe('site:paruluniversity.ac.in disability support filetype:pdf');
  await page.getByRole('button', { name: 'DuckDuckGo', exact: true }).click();
  const url = new URL(
    (await row
      .getByRole('link', { name: /Open in DuckDuckGo/ })
      .getAttribute('href'))!,
  );
  expect(url.hostname).toBe('duckduckgo.com');
  expect(url.searchParams.get('q')).toBe(query);
  await row
    .getByRole('button', { name: 'Copy query for Accessibility help pages' })
    .click();
  await expect(row.getByText('Copied', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(query);
  await row
    .getByLabel('Status for Accessibility help pages')
    .selectOption('no-match');
  await expect(page.locator('#progress')).toHaveText(
    '0 / 25 reviewed · 1 with no relevant result',
  );
  await expect(page.locator('#grade')).toHaveText('–');
  await page.getByRole('button', { name: 'Load dorks' }).click();
  await expect(
    page.getByLabel('Status for Accessibility help pages'),
  ).toHaveValue('no-match');
});

test('keeps the poster and live checklist usable if the video is unavailable', async ({
  page,
}) => {
  await page.route('**/assets/cyber-search.mp4', (route) => route.abort());
  await page.goto('/');
  await page.locator('.search-preview-media').scrollIntoViewIfNeeded();
  await expect(page.locator('#cyber-search-video')).toBeHidden();
  await expect(page.locator('.search-preview-media')).toBeVisible();
  await page.getByLabel('Domain to review').fill('example.com');
  await page.getByRole('button', { name: 'Start review' }).click();
  await page.locator('article select').first().selectOption('found');
  await expect(page.locator('#score')).toHaveText('88 / 100');
  await expect(page.locator('#grade')).toHaveText('B');
});

test('builds public searches from a checklist item and resets refinements safely', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await page.getByLabel('Domain to review').fill('paruluniversity.ac.in');
  await page.getByRole('button', { name: 'Start review' }).click();
  await page.getByLabel('Filter', { exact: true }).fill('ACC-015');
  const check = page.locator('article').first();
  await check.locator('summary').click();
  await check.getByRole('button', { name: 'Refine in query builder' }).click();
  const builder = page.locator('#builder');
  const preview = builder.locator('#builder-preview');
  const query =
    'site:paruluniversity.ac.in accessibility -syllabus filetype:pdf';
  await builder.getByLabel('Exclude words').fill('syllabus');
  await expect(preview).toHaveText(query);
  const run = builder.getByRole('link', { name: 'Run on Google' });
  expect(new URL((await run.getAttribute('href'))!).searchParams.get('q')).toBe(
    query,
  );
  await builder
    .getByRole('button', { name: 'Copy query', exact: true })
    .click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(query);
  await builder
    .getByLabel('Wording', { exact: true })
    .selectOption('alternate');
  await expect(preview).toContainText('disability support');
  await builder.getByLabel('Additional words').fill('site:example.org');
  await expect(run).toBeHidden();
  await expect(
    builder.getByRole('button', { name: 'Copy query', exact: true }),
  ).toBeDisabled();
  await builder.getByRole('button', { name: 'Reset filters' }).click();
  await expect(builder.getByLabel('Domain', { exact: true })).toHaveValue(
    'paruluniversity.ac.in',
  );
  await expect(preview).toHaveText('site:paruluniversity.ac.in accessibility');
});

test('records scoped evidence, follows status filters and exports findings first', async ({
  page,
}) => {
  await page.goto('/');
  const start = async () => {
    await page.getByLabel('Domain to review').fill('example.org');
    await page.getByRole('button', { name: 'Start review' }).click();
  };
  await start();
  const filter = page.locator('#review-filter');
  const row = page
    .locator('article')
    .filter({ hasText: 'Accessibility help pages' });
  await row.locator('summary').click();
  const field = row.getByLabel('Evidence URL for Accessibility help pages');
  const save = row.getByRole('button', { name: 'Save evidence' });
  await field.fill('https://example.org.other.org/page');
  await save.click();
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await expect(
    row.getByRole('link', { name: 'Open saved evidence' }),
  ).toBeHidden();
  const url = 'https://docs.example.org/accessibility#contact';
  await field.fill(url);
  await save.click();
  await row
    .getByLabel('Status for Accessibility help pages')
    .selectOption('found');
  await expect(page.locator('#count-found')).toHaveText('1');
  await expect(page.locator('#coverage-label')).toHaveText('1 of 25');
  await expect(page.locator('#bar-assessed')).toHaveCSS('flex-grow', '1');
  await expect(page.locator('#bar-unchecked')).toHaveCSS('flex-grow', '24');
  await filter.click();
  await expect(page.locator('article')).toHaveCount(1);
  await expect(
    row.getByRole('link', { name: 'Open saved evidence' }),
  ).toHaveAttribute('href', url);
  await start();
  await expect(field).toHaveValue(url);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Markdown', exact: true }).click();
  const stream = await (await download).createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream!) chunks.push(Buffer.from(chunk));
  const report = Buffer.concat(chunks).toString();
  expect(report).toContain('Evidence · <' + url + '>');
  expect(report.indexOf('## ACC-015')).toBeLessThan(
    report.indexOf('## SAF-014'),
  );
  await field.fill('');
  await save.click();
  await expect(
    row.getByRole('link', { name: 'Open saved evidence' }),
  ).toBeHidden();
  await row
    .getByLabel('Status for Accessibility help pages')
    .selectOption('no-match');
  await expect(page.locator('article')).toHaveCount(0);
  await expect(page.locator('#count-no-match')).toHaveText('1');
  await expect(page.locator('#bar-inconclusive')).toHaveCSS('flex-grow', '1');
  await expect(page.locator('#coverage-label')).toHaveText('0 of 25');
});

test('loads the supplied HUD and pauses its perspective layers', async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const backdrop = page.locator('#hud-backdrop');
  const image = backdrop.locator('img');
  await expect
    .poll(() =>
      image.evaluate((node) => (node as HTMLImageElement).naturalWidth),
    )
    .toBe(isMobile ? 840 : 1680);
  await expect(backdrop).toHaveAttribute('data-motion', 'paused');
  const video = page.locator('#cyber-search-video');
  expect(
    await video.evaluate((node) => (node as HTMLVideoElement).paused),
  ).toBe(true);
  const read = () =>
    backdrop.evaluate((node) =>
      (node as HTMLElement).style.getPropertyValue('--hud-y'),
    );
  expect(await read()).toBe('');
  await page.getByRole('button', { name: 'Resume motion' }).click();
  await expect(backdrop).toHaveAttribute('data-motion', 'running');
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect.poll(read).toBe('0.0px');
  if (!isMobile) {
    await page.locator('#hero-title').hover({ position: { x: 8, y: 12 } });
    await expect
      .poll(() =>
        backdrop.evaluate((node) =>
          (node as HTMLElement).style.getPropertyValue('--hud-tilt-y'),
        ),
      )
      .not.toBe('0.00deg');
  }
  await page.evaluate(() => {
    document.documentElement.style.scrollSnapType = 'none';
    window.scrollTo(0, 200);
  });
  await expect.poll(read).not.toBe('0.0px');
  await page.locator('#motion').click();
  await expect(backdrop).toHaveAttribute('data-motion', 'paused');
  expect(
    await video.evaluate((node) => (node as HTMLVideoElement).paused),
  ).toBe(true);
  const frozen = await read();
  await page.evaluate(() => window.scrollBy(0, 200));
  expect(await read()).toBe(frozen);
  await page.getByRole('button', { name: 'Resume motion' }).click();
  await page.locator('.search-preview-media').scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      video.evaluate((node) => (node as HTMLVideoElement).currentTime),
    )
    .toBeGreaterThan(0);
});

test('checks a pasted URL once and reports missing pages without navigating', async ({
  page,
}) => {
  const calls: string[] = [];
  await page.route('**/api/url-check', async (route) => {
    const { url } = route.request().postDataJSON();
    calls.push(url);
    const missing = url.endsWith('/missing');
    await route.fulfill({
      json: {
        state: missing ? 'missing' : 'reachable',
        status: missing ? 404 : 200,
        url,
        detail: 'Checked page.',
      },
    });
  });
  await page.goto('/#url-check');
  const field = page.getByLabel('Page URL', { exact: true });
  await field.evaluate((node) => {
    const input = node as HTMLInputElement;
    const url = 'https://example.com/docs';
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', url);
    input.dispatchEvent(new ClipboardEvent('paste', { clipboardData }));
    input.value = url;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(page.locator('#url-check-result')).toContainText(
    'Reachable · HTTP 200',
  );
  await field.fill('https://example.com/missing');
  await page.getByRole('button', { name: 'Check URL', exact: true }).click();
  await expect(page.locator('#url-check-result')).toContainText(
    'Page unavailable · HTTP 404',
  );
  expect(calls).toEqual([
    'https://example.com/docs',
    'https://example.com/missing',
  ]);
  expect(page.url()).toContain('/#url-check');
});

test('serves preview CSP and a crawlable reference with no scripts', async ({
  page,
}) => {
  const response = await page.goto('/reference/');
  expect(response?.headers()['content-security-policy']).toContain(
    "frame-ancestors 'none'",
  );
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Public-document search reference',
  );
  await expect(page.locator('script[src]')).toHaveCount(0);
});

test('opens and rotates the 3D workflow using keyboard controls', async ({
  page,
}) => {
  await page.goto('/architecture/');
  await expect(
    page.getByRole('heading', { name: 'How DorkForge works' }),
  ).toBeVisible();
  const left = page.getByRole('button', { name: 'Left view' });
  await left.focus();
  await page.keyboard.press('Enter');
  await expect(left).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#flow-view')).toHaveAttribute(
    'data-angle',
    'left',
  );
  await page.getByRole('link', { name: 'Review evidence' }).click();
  await expect(page).toHaveURL(/#review$/);
  await expect(page.locator('#review')).toContainText('Compare the result');
});
