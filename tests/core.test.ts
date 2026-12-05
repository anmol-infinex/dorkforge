import { describe, expect, it } from 'vitest';
import {
  engines,
  assertReviewQuery,
  normalize,
  normalizeEvidence,
  score,
  buildSearch,
  buildReviewSearch,
  buildPublicGoogleSearch,
  validate,
} from '../packages/core';
import { reviews, categories } from '../packages/dorks/library';
describe('domain normalization', () => {
  for (const input of [
    'localhost',
    '127.0.0.1',
    'http://[::1]',
    'https://a.invalid',
    'user@example.com',
    'ftp://example.com',
    'https://-bad.com',
    'https://a_.com',
    'co.uk',
  ])
    it('rejects ' + input, () => expect(() => normalize(input)).toThrow());
  it('normalizes pasted URLs and IDNs', () => {
    expect(normalize(' HTTPS://BÜCHER.DE:443/path?q=1 ')).toBe(
      'xn--bcher-kva.de',
    );
  });
});
it('validates all checks and scoped links', () => {
  validate(reviews);
  expect(new Set(reviews.map((r) => r.category)).size).toBe(categories.length);
  for (const r of reviews)
    expect(
      new URL(
        buildSearch('example.com', 'Google', r.phrase).href,
      ).searchParams.get('q'),
    ).toBe('site:example.com ' + r.phrase);
  expect(() => validate([...reviews, reviews[0]])).toThrow();
});
it('caps category penalties and distinguishes an empty review', () => {
  expect(score(reviews, {}).grade).toBe('–');
  const rows = Array.from({ length: 8 }, (_, i) => ({
    ...reviews[0],
    id: String(i),
  }));
  expect(
    score(
      rows,
      Object.fromEntries(
        rows.map((r) => [r.id, { status: 'found', note: '' }]),
      ),
    ),
  ).toEqual({ reviewed: 8, value: 75, grade: 'B' });
});

it('accepts an at-sign in a page path or query, and rejects credentials and empty hosts', () => {
  expect(normalize('https://example.com/@support?q=a@b.c')).toBe('example.com');
  for (const input of [
    'https://user@example.com',
    'https:///example.com',
    '//example.com',
    'user@example.com',
  ]) {
    expect(() => normalize(input)).toThrow();
  }
});

it('searches for accessibility without requiring a specific document title', () => {
  const item = reviews.find((r) => r.title === 'Accessibility help pages')!;
  const url = new URL(
    buildSearch('paruluniversity.ac.in', 'Google', item.phrase).href,
  );
  expect(url.hostname).toBe('www.google.com');
  expect(url.searchParams.get('q')).toBe(
    'site:paruluniversity.ac.in accessibility',
  );
});

it('keeps the complete operator query scoped and encoded on every provider', () => {
  for (const [engine, base] of Object.entries(engines)) {
    for (const review of reviews) {
      for (const alternate of [false, true]) {
        const { query, href } = buildReviewSearch(
          'https://docs.example.com/path',
          engine as keyof typeof engines,
          review,
          alternate,
        );
        const url = new URL(href);
        expect(url.origin + url.pathname).toBe(
          new URL(base).origin + new URL(base).pathname,
        );
        const words = alternate
          ? review.alternate
          : review.exact
            ? '"' + review.phrase + '"'
            : review.phrase;
        expect(query).toBe(
          'site:docs.example.com ' +
            words +
            (review.pdf ? ' filetype:pdf' : ''),
        );
        expect(url.searchParams.get('q')).toBe(query);
      }
    }
  }
});
it('refines the site overview and checklist searches independently of the provider URL', () => {
  for (const engine of Object.keys(engines) as Array<keyof typeof engines>) {
    for (const terms of ['', 'accessibility']) {
      const { query, href } = buildSearch(
        'paruluniversity.ac.in',
        engine,
        terms,
        'pdf',
      );
      expect(query).toBe(
        terms
          ? 'site:paruluniversity.ac.in accessibility filetype:pdf'
          : 'site:paruluniversity.ac.in filetype:pdf',
      );
      expect(new URL(href).searchParams.get('q')).toBe(query);
    }
  }
});

it('encodes scoped document filters only when selected', () => {
  const defaults = {
    topic: 'accessibility',
    terms: '',
    exclude: '',
    exact: false,
    format: 'any',
    after: '',
    before: '',
  } as const;
  expect(
    buildPublicGoogleSearch('https://paruluniversity.ac.in/paths', defaults)
      .query,
  ).toBe('site:paruluniversity.ac.in accessibility');
  const search = buildPublicGoogleSearch('paruluniversity.ac.in', {
    ...defaults,
    terms: 'student support',
    exact: true,
    exclude: 'syllabus draft',
    format: 'pdf',
    after: '2025-01-01',
    before: '2026-12-01',
  });
  expect(search.query).toBe(
    'site:paruluniversity.ac.in "accessibility" student support -syllabus -draft after:2025-01-01 before:2026-12-01 filetype:pdf',
  );
  expect(new URL(search.href).searchParams.get('q')).toBe(search.query);
  for (const extra of [
    { terms: 'site:example.org' },
    { exclude: '"draft"' },
    { after: '2025-02-29' },
    { after: '2026-01-01', before: '2025-03-01' },
  ]) {
    expect(() =>
      buildPublicGoogleSearch('example.com', { ...defaults, ...extra }),
    ).toThrow();
  }
});

it('retains public evidence on the selected host or subdomains', () => {
  expect(
    normalizeEvidence(
      'https://docs.example.com/guide?id=2#support',
      'example.com',
    ),
  ).toBe('https://docs.example.com/guide?id=2#support');
  expect(normalizeEvidence('  ', 'example.com')).toBe('');
  for (const url of [
    'https://notexample.com/docs',
    'https://example.com.other.org/docs',
    'https://example.org/docs',
    'https://person@example.com/docs',
    'mailto:user@example.com',
    'https:///example.com',
  ]) {
    expect(() => normalizeEvidence(url, 'example.com')).toThrow();
  }
});

it('rejects retired syntax, malformed quoting, unscoped or unsupported queries', () => {
  for (const query of [
    'site:example.com cache:example.com',
    'site:example.com "annual report',
    'site:example.com “annual report”',
    'site:other.example.com annual report',
    'site:example.com annual report filetype:doc',
    'site:example.com site:other.example.com annual report',
  ])
    expect(() => assertReviewQuery(query, 'example.com')).toThrow();
});
it('rejects equivalent queries and unsourced exposure claims', () => {
  const original = reviews[0];
  expect(() =>
    validate([
      original,
      { ...original, id: 'SAF-999', phrase: original.phrase.toUpperCase() },
    ]),
  ).toThrow('Duplicate query');
  expect(() =>
    validate([
      {
        ...original,
        mapping: {
          kind: 'exposure',
          condition: 'Unverified claim',
          owasp: '',
          cwe: '',
        },
      },
    ]),
  ).toThrow('Unsourced exposure mapping');
});
