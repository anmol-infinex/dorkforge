import { parse } from 'tldts-icann';
import type { Review } from '../dorks/library';

export const engines = {
  Google: 'https://www.google.com/search',
  Bing: 'https://www.bing.com/search',
  DuckDuckGo: 'https://duckduckgo.com/',
} as const;
export type Status = 'unchecked' | 'clean' | 'found' | 'no-match';
export interface Mark {
  status: Status;
  note: string;
  evidence?: string;
}

export function normalize(input: string): string {
  const raw = input.trim();
  const authority = raw.replace(/^https?:\/\//i, '').split(/[/?#]/, 1)[0];
  if (
    !authority ||
    authority.includes('@') ||
    /[\\\s]/u.test(raw) ||
    (/^[a-z][\w+.-]*:\/\//i.test(raw) && !/^https?:\/\//i.test(raw))
  )
    throw Error('Enter a public HTTP or HTTPS domain.');
  const url = new URL(/^https?:\/\//i.test(raw) ? raw : 'https://' + raw);
  const host = url.hostname.replace(/\.$/, '');
  const parsed = parse(host);
  if (
    !parsed.isIcann ||
    !parsed.domain ||
    parsed.isIp ||
    host.length > 253 ||
    host
      .split('.')
      .some((label) => !/^[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?$/i.test(label))
  )
    throw Error('Enter a domain with a recognized public suffix.');
  return host;
}

export function normalizeEvidence(input: string, domain: string): string {
  const value = input.trim();
  if (!value) return '';
  if (
    value.length > 2048 ||
    !/^https?:\/\/[^/?#]+/i.test(value) ||
    /[\\\s]/u.test(value)
  ) {
    throw Error('Enter a full public HTTP or HTTPS URL.');
  }
  const url = new URL(value);
  const scope = normalize(domain);
  const host = url.hostname.replace(/\.$/, '');
  if (
    url.username ||
    url.password ||
    (host !== scope && !host.endsWith('.' + scope))
  ) {
    throw Error('Use a public page on ' + scope + ' or one of its subdomains.');
  }
  return url.href;
}

export type Engine = keyof typeof engines;
export type SearchFormat = 'any' | 'pdf';

export function buildSearch(
  domain: string,
  engine: Engine,
  keywords = '',
  format: SearchFormat = 'any',
) {
  const query = [
    `site:${normalize(domain)}`,
    keywords,
    format === 'pdf' ? 'filetype:pdf' : '',
  ]
    .filter(Boolean)
    .join(' ');
  const url = new URL(engines[engine]);
  url.searchParams.set('q', query);
  return { query, href: url.href };
}

export function buildReviewSearch(
  domain: string,
  engine: Engine,
  review: Review,
  alternate = false,
) {
  const words = alternate ? review.alternate : review.phrase;
  const keywords = review.exact && !alternate ? '"' + words + '"' : words;
  return buildSearch(domain, engine, keywords, review.pdf ? 'pdf' : 'any');
}

interface PublicGoogleFilters {
  topic: string;
  terms: string;
  exclude: string;
  exact: boolean;
  format: SearchFormat;
  after: string;
  before: string;
}

function plainWords(input: string, label: string) {
  const words = input.trim().replace(/\s+/gu, ' ');
  if (
    words.length > 80 ||
    (words &&
      !/^[\p{L}\p{N}][\p{L}\p{M}\p{N}]*([ -][\p{L}\p{N}][\p{L}\p{M}\p{N}]*)*$/u.test(
        words,
      ))
  ) {
    throw Error(
      label + ' can contain words, numbers, spaces and hyphens between words.',
    );
  }
  return words;
}

export function buildPublicGoogleSearch(
  domain: string,
  filters: PublicGoogleFilters,
) {
  const topic = plainWords(filters.topic, 'Topic');
  if (!topic) throw Error('Choose a topic.');
  const terms = plainWords(filters.terms, 'Additional words');
  const exclude = plainWords(filters.exclude, 'Excluded words');
  const { after, before } = filters;
  for (const date of [after, before]) {
    if (!date) continue;
    const parsed = new Date(date);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(parsed.valueOf()) ||
      parsed.toISOString().slice(0, 10) !== date
    ) {
      throw Error('Enter a complete, valid date.');
    }
  }
  if (after && before && after >= before)
    throw Error('The after date must be earlier than the before date.');
  const keywords = [
    filters.exact ? '"' + topic + '"' : topic,
    terms,
    ...(exclude ? exclude.split(' ').map((word) => '-' + word) : []),
    after && 'after:' + after,
    before && 'before:' + before,
  ]
    .filter(Boolean)
    .join(' ');
  return buildSearch(domain, 'Google', keywords, filters.format);
}

const supportedOperators = new Set(['site', 'filetype']);
const retiredOperators = new Set(['cache', 'link', 'info', 'related']);

export function assertReviewQuery(query: string, scope: string) {
  if ((query.match(/"/g) ?? []).length % 2 || /""|“|”|\\/u.test(query)) {
    throw Error('Invalid query quoting');
  }
  for (const [, name] of query.matchAll(/(?:^|\s)([a-z]+):/gi)) {
    if (retiredOperators.has(name.toLowerCase()))
      throw Error('Retired operator ' + name);
    if (!supportedOperators.has(name.toLowerCase()))
      throw Error('Unsupported operator ' + name);
  }
  if (
    !query.startsWith('site:' + scope + ' ') ||
    (query.match(/(?:^|\s)site:/gi) ?? []).length !== 1 ||
    /(?:^|\s)filetype:(?!pdf$)/i.test(query)
  ) {
    throw Error('Invalid domain scope or file type');
  }
}

export function validate(items: Review[]) {
  const ids = new Set<string>();
  const queries = new Set<string>();
  const scope = 'example.com';
  for (const item of items) {
    if (
      ids.has(item.id) ||
      !/^[A-Z]{3}-\d{3}$/.test(item.id) ||
      !item.title.trim() ||
      !item.why.trim() ||
      !item.fix.trim() ||
      ![item.phrase, item.alternate].every((term) =>
        /^[a-z0-9]+(?:[ -][a-z0-9]+)*$/i.test(term),
      )
    ) {
      throw Error('Invalid review ' + item.id);
    }
    const { mapping, verification } = item;
    if (mapping?.kind === 'exposure') {
      if (
        !mapping.condition.trim() ||
        !/^https:\/\/top10\.owasp\.org\//.test(mapping.owasp) ||
        !/^https:\/\/cwe\.mitre\.org\/data\/definitions\/\d+\.html$/.test(
          mapping.cwe,
        )
      ) {
        throw Error('Unsourced exposure mapping ' + item.id);
      }
    } else if (mapping?.kind !== 'public-document' || !mapping.reason.trim()) {
      throw Error('Missing mapping rationale ' + item.id);
    }
    if (
      !verification ||
      !verification.source.startsWith('https://') ||
      !/^\d{4}-\d{2}-\d{2}$/.test(verification.operatorReviewedOn) ||
      (verification.lastVerified !== null &&
        !/^\d{4}-\d{2}-\d{2}$/.test(verification.lastVerified))
    ) {
      throw Error('Missing query provenance ' + item.id);
    }
    ids.add(item.id);
    for (const alternate of [false, true]) {
      const { query, href } = buildReviewSearch(
        scope,
        'Google',
        item,
        alternate,
      );
      assertReviewQuery(query, scope);
      const canonical = query
        .toLowerCase()
        .replace(/"/g, '')
        .replace(/\s+/g, ' ');
      if (queries.has(canonical)) throw Error('Duplicate query ' + item.id);
      const url = new URL(href);
      if (
        url.origin + url.pathname !== engines.Google ||
        url.searchParams.get('q') !== query
      ) {
        throw Error('Invalid Google link ' + item.id);
      }
      queries.add(canonical);
    }
  }
}

export function score(items: Review[], marks: Record<string, Mark>) {
  const totals = new Map<string, number>();
  const severity = { critical: 12, high: 6, medium: 3, low: 1 };
  let reviewed = 0;
  for (const row of items) {
    const status = marks[row.id]?.status;
    if (status === 'clean' || status === 'found') reviewed++;
    if (status === 'found')
      totals.set(
        row.category,
        Math.min(25, (totals.get(row.category) ?? 0) + severity[row.risk]),
      );
  }
  const value = Math.max(
    0,
    100 - [...totals.values()].reduce((a, b) => a + b, 0),
  );
  return {
    reviewed,
    value,
    grade:
      reviewed === 0
        ? '–'
        : value >= 90
          ? 'A'
          : value >= 75
            ? 'B'
            : value >= 60
              ? 'C'
              : value >= 40
                ? 'D'
                : 'F',
  };
}
