import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { lstatSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { previewHeaders } from '../apps/web/src/site-security.ts';

const manifest = JSON.parse(readFileSync('package.json', 'utf8'));
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
for (const group of ['dependencies', 'devDependencies']) {
  for (const [name, version] of Object.entries(manifest[group])) {
    assert.match(
      version,
      /^\d+\.\d+\.\d+(?:-[\w.-]+)?$/,
      'Unpinned direct dependency: ' + name,
    );
    assert.equal(
      lock.packages[''][group][name],
      version,
      'Manifest and lockfile disagree: ' + name,
    );
  }
}

const tracked = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
  .split('\0')
  .filter(Boolean);
const rules = [
  /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/,
  /\bgh[pousr]_[A-Za-z0-9]{30,}\b/,
  /\bgithub_pat_[A-Za-z0-9_]{30,}\b/,
  /\bAKIA[0-9A-Z]{16}\b/,
];
const flagged = [];
for (const path of tracked) {
  if (/(^|\/)\.env(?:\.|$)/.test(path) && !path.endsWith('.example'))
    flagged.push(path);
  if (
    !/\.(?:astro|[cm]?[jt]sx?|json|ya?ml|html|md|txt|ini|conf|toml|py|pem|key)$/i.test(
      path,
    )
  )
    continue;
  if (lstatSync(path).isSymbolicLink()) throw Error('Tracked symlink: ' + path);
  if (rules.some((rule) => rule.test(readFileSync(path, 'utf8'))))
    flagged.push(path);
}
assert.equal(
  flagged.length,
  0,
  'Potential secrets in: ' + [...new Set(flagged)].join(', '),
);

const page = readFileSync('dist/index.html', 'utf8');
const reference = readFileSync('dist/reference/index.html', 'utf8');
const architecture = readFileSync('dist/architecture/index.html', 'utf8');
const hosting = JSON.parse(readFileSync('vercel.json', 'utf8'));
assert.deepEqual(
  Object.fromEntries(
    hosting.headers[0].headers.map(({ key, value }) => [key, value]),
  ),
  previewHeaders,
);
assert.match(architecture, /<h1>How DorkForge works<\/h1>/);
assert.match(page, /http-equiv="Content-Security-Policy"/i);
assert.match(page, /property="og:title"/);
assert.doesNotMatch(
  page,
  /<script\b(?![^>]*(?:\bsrc=|type="application\/ld\+json"))[^>]*>/i,
  'CSP blocks executable inline scripts',
);
assert.match(reference, /<h1>Public-document search reference<\/h1>/);
assert.match(readFileSync('dist/robots.txt', 'utf8'), /^User-agent: \*/);
const jsonLd = page.match(
  /<script type="application\/ld\+json">([^<]+)<\/script>/,
);
assert.ok(jsonLd, 'Expected application schema');
const schema = JSON.parse(jsonLd[1]);
assert.equal(schema['@context'], 'https://schema.org');
assert.equal(schema['@type'], 'SoftwareApplication');
assert.equal(schema.name, 'DorkForge');
assert.equal(typeof schema.description, 'string');
assert.equal(schema.applicationCategory, 'UtilitiesApplication');
assert.equal(schema.operatingSystem, 'Web');
assert.equal(schema.offers['@type'], 'Offer');
assert.equal(schema.offers.price, 0);
assert.equal(schema.offers.priceCurrency, 'USD');
if (process.env.DORKFORGE_SITE_URL) {
  const origin = new URL(process.env.DORKFORGE_SITE_URL).origin;
  assert.equal(schema.url, origin + '/');
  assert.ok(page.includes('rel="canonical" href="' + origin + '/"'));
  assert.ok(
    readFileSync('dist/sitemap.xml', 'utf8').includes(origin + '/reference/'),
  );
} else {
  assert.equal(schema.url, undefined);
  assert.doesNotMatch(readFileSync('dist/sitemap.xml', 'utf8'), /<loc>/);
}
let initialJs = 0;
const assets = new Set(
  [...page.matchAll(/(?:src|href)="(\/_astro\/[^"]+\.js)"/g)].map(
    (match) => match[1],
  ),
);
// Include static imports of each first-load module. Dynamic imports load after user interaction.
for (const path of assets) {
  const code = readFileSync('dist' + path);
  initialJs += gzipSync(code).length;
  for (const [, name] of code
    .toString()
    .matchAll(/(?:\bfrom\s*|\bimport\s*)["']\.\/([^"']+\.js)["']/g)) {
    assets.add('/_astro/' + name);
  }
}
assert.ok(
  initialJs > 0 && initialJs <= 60 * 1024,
  'Initial JS budget exceeded: ' + initialJs + ' gzip bytes',
);
console.log('Release checks passed. Initial JS: ' + initialJs + ' gzip bytes.');
