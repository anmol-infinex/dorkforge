import { refineReviewQuery, useReviewDomain } from './builder';
import { reviews } from '../../../packages/dorks/library';
import {
  buildReviewSearch,
  type Engine,
  normalize,
  normalizeEvidence,
  score,
  type Mark,
  type Status,
} from '../../../packages/core';

function el<T extends HTMLElement = HTMLElement>(id: string) {
  return document.getElementById(id) as T;
}
function element<K extends keyof HTMLElementTagNameMap>(tag: K, content = '') {
  const node = document.createElement(tag);
  node.textContent = content;
  return node;
}
const option = (id: string) => el<HTMLSelectElement>(id).value;
let domain = '',
  storageKey = '',
  marks: Record<string, Mark> = {},
  opened = new Set<string>(),
  generation = 0;
let riskFilter = '';
let engine: Engine = 'Google';
const statusLabels: Record<Status, string> = {
  unchecked: 'Unchecked',
  clean: 'Clean',
  found: 'Found an issue',
  'no-match': 'No relevant result',
};
const statuses = Object.keys(statusLabels) as Status[];
const mark = (id: string): Mark =>
  marks[id] ?? { status: 'unchecked', note: '' };
function log(message: string) {
  const log = el('log');
  log.append(element('div', message));
  while (log.childElementCount > 8) log.firstElementChild?.remove();
}
function filtered() {
  const term = option('filter').trim().toLowerCase();
  const status = option('review-filter');
  const rank = { critical: 0, high: 1, medium: 2, low: 3 };
  return reviews
    .filter(
      (r) =>
        (!option('category') || r.category === option('category')) &&
        (!riskFilter || r.risk === riskFilter) &&
        (!status || mark(r.id).status === status) &&
        [r.title, r.phrase, r.alternate, r.id, r.category]
          .join(' ')
          .toLowerCase()
          .includes(term),
    )
    .sort((a, b) => rank[a.risk] - rank[b.risk]);
}
function loadMarks(): Record<string, Mark> {
  const saved = JSON.parse(
    (storageKey && localStorage.getItem(storageKey)) || '{}',
  );
  const result: Record<string, Mark> = {};
  for (const row of reviews) {
    const entry = saved?.[row.id];
    if (
      entry &&
      statuses.includes(entry.status) &&
      typeof entry.note === 'string'
    ) {
      result[row.id] = { status: entry.status, note: entry.note };
      if (typeof entry.evidence === 'string') {
        try {
          result[row.id].evidence = normalizeEvidence(entry.evidence, domain);
        } catch {
          /* Preserve valid notes and marks from older data. */
        }
      }
    }
  }
  return result;
}
function saveMark(id: string, change: Partial<Mark>) {
  if (storageKey) {
    try {
      const latest = loadMarks();
      latest[id] = { ...(latest[id] ?? mark(id)), ...change };
      localStorage.setItem(storageKey, JSON.stringify(latest));
      marks = latest;
      return;
    } catch {
      el('hint').textContent =
        'Browser storage is unavailable. Export your work before closing.';
    }
  }
  marks[id] = { ...mark(id), ...change };
}
function evidenceEditor(id: string, title: string) {
  const editor = element('div');
  editor.className = 'evidence-editor';
  const label = element('label', 'Public evidence URL');
  const input = element('input');
  input.type = 'url';
  input.maxLength = 2048;
  input.placeholder = 'https://' + domain + '/public-page';
  input.value = mark(id).evidence ?? '';
  input.setAttribute('aria-label', 'Evidence URL for ' + title);
  input.dataset.evidence = '';
  label.append(input);
  const save = element('button', 'Save evidence');
  save.type = 'button';
  const link = element('a', 'Open saved evidence ↗');
  link.rel = 'noopener noreferrer';
  link.target = '_blank';
  const feedback = element('span');
  feedback.setAttribute('aria-live', 'polite');
  feedback.dataset.evidenceStatus = '';
  function syncLink() {
    const saved = mark(id).evidence;
    link.hidden = !saved;
    if (saved) link.href = saved;
    else link.removeAttribute('href');
  }
  feedback.addEventListener('sync-evidence', syncLink);
  save.onclick = () => {
    try {
      const evidence = normalizeEvidence(input.value, domain);
      saveMark(id, { evidence });
      input.value = evidence;
      input.removeAttribute('aria-invalid');
      syncLink();
      feedback.textContent = evidence ? 'Evidence saved.' : 'Evidence removed.';
    } catch (error) {
      input.setAttribute('aria-invalid', 'true');
      feedback.textContent =
        error instanceof Error ? error.message : 'Enter a valid public URL.';
    }
  };
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') save.click();
  });
  syncLink();
  editor.append(label, save, link, feedback);
  return editor;
}

function reviewCounts() {
  const counts: Record<Status, number> = {
    unchecked: 0,
    clean: 0,
    found: 0,
    'no-match': 0,
  };
  for (const row of reviews) counts[mark(row.id).status]++;
  return counts;
}
function refresh() {
  const { reviewed, value, grade } = score(reviews, marks);
  el('grade').textContent = grade;
  el('score').textContent = reviewed ? value + ' / 100' : 'No marks yet';
  const counts = reviewCounts();
  const noMatches = counts['no-match'];
  el('count-assessed').textContent = String(reviewed);
  el('mark-hint').textContent =
    reviewed || noMatches
      ? 'Your grade is provisional until every dork has been assessed.'
      : 'Nothing marked yet. Open a few links and mark what you find.';
  el('grade')
    .closest('.grade-hex')
    ?.classList.toggle('scored', reviewed > 0);
  el('coverage-label').textContent = reviewed + ' of ' + reviews.length;
  el<HTMLProgressElement>('coverage').value = reviewed;
  el('bar-assessed').style.flexGrow = String(reviewed);
  el('bar-inconclusive').style.flexGrow = String(noMatches);
  el('bar-unchecked').style.flexGrow = String(counts.unchecked);
  el('count-found').textContent = String(counts.found);
  el('count-no-match').textContent = String(noMatches);
  el('count-unchecked').textContent = String(
    reviews.length - reviewed - noMatches,
  );
  el('progress').textContent =
    reviewed +
    ' / ' +
    reviews.length +
    ' reviewed' +
    (noMatches ? ' · ' + noMatches + ' with no relevant result' : '');
  el<HTMLButtonElement>('next').disabled = !filtered().some(
    (r) => mark(r.id).status === 'unchecked' && !opened.has(r.id),
  );
}
function redirectExamples() {
  const examples = element('div');
  examples.append(
    element('strong', 'Redirect examples'),
    element(
      'p',
      'Use only when a retired public URL has an approved replacement on the same site. Replace both example paths and test a temporary redirect first.',
    ),
  );
  for (const [platform, example] of [
    ['Nginx', 'location = /old-guide.pdf { return 302 /current-guide.pdf; }'],
    ['Apache', 'RedirectMatch 302 ^/old-guide[.]pdf$ /current-guide.pdf'],
    [
      'Cloudflare',
      'Single Redirect, if URI Path equals /old-guide.pdf, static destination /current-guide.pdf, status 302.',
    ],
  ]) {
    const snippet = element('code', example);
    const copy = element('button', 'Copy ' + platform + ' example');
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(example);
        copy.textContent = 'Copied ' + platform + ' example';
      } catch {
        snippet.focus();
      }
    };
    snippet.tabIndex = 0;
    examples.append(element('p', platform), snippet, copy);
  }
  return examples;
}

function render() {
  const box = el('checks');
  const expanded = new Set(
    Array.from(
      box.querySelectorAll<HTMLElement>(
        'article:has(.dork-body > details[open])',
      ),
      (article) => article.dataset.review,
    ),
  );
  box.replaceChildren();
  const visible = filtered();
  for (const review of visible) {
    const article = element('article');
    article.className = 'dork-row';
    article.dataset.risk = review.risk;
    article.dataset.review = review.id;
    article.dataset.status = mark(review.id).status;
    const identity = element('div');
    identity.className = 'dork-identity';
    const risk = element('span', review.risk);
    risk.className = 'dork-risk';
    const id = element('span', review.id);
    id.className = 'dork-id';
    identity.append(risk, id);
    const body = element('div');
    body.className = 'dork-body';
    const primary = buildReviewSearch(domain || 'example.com', engine, review);
    const query = element('code', primary.query);
    const fix = element('p', review.fix);
    fix.className = 'dork-fix';
    fix.prepend(element('strong', 'What to do '));
    const details = element('details');
    details.open = expanded.has(review.id);
    details.append(
      element('summary', 'Why / fix'),
      element('strong', review.title),
      element('p', review.why),
    );
    const mapping = review.mapping;
    const provenance = element(
      'p',
      'Operators reviewed ' +
        review.verification.operatorReviewedOn +
        ' · Result relevance: ' +
        (review.verification.lastVerified ?? 'Unverified'),
    );
    details.append(
      provenance,
      element(
        'p',
        mapping.kind === 'exposure'
          ? mapping.condition
          : 'Public-document check · OWASP/CWE not applicable. ' +
              mapping.reason,
      ),
    );
    if (mapping.kind === 'exposure') {
      for (const [name, url] of [
        ['OWASP', mapping.owasp],
        ['CWE', mapping.cwe],
      ]) {
        const reference = element('a', name + ' reference');
        reference.href = url;
        details.append(reference, ' ');
      }
    }
    if (review.redirectExample) details.append(redirectExamples());
    const placement = element('div');
    placement.className = 'dork-search-action';

    if (domain) {
      const link = element('a', 'Open in ' + engine);
      link.className = 'library-quiet';
      link.href = primary.href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.dataset.id = review.id;
      link.onclick = () => {
        opened.add(review.id);
        refresh();
      };
      placement.append(link);
      const status = element('select');
      status.setAttribute('aria-label', 'Status for ' + review.title);
      for (const value of statuses)
        status.add(new Option(statusLabels[value], value));
      status.value = mark(review.id).status;
      status.onchange = () => {
        saveMark(review.id, { status: status.value as Status });
        article.dataset.status = mark(review.id).status;
        log(review.id + ' · ' + statusLabels[status.value as Status]);
        if (
          option('review-filter') &&
          option('review-filter') !== status.value
        ) {
          render();
          el('review-filter').focus();
        } else refresh();
      };
      placement.append(status);

      const notes = element('textarea');
      notes.setAttribute('aria-label', 'Notes for ' + review.title);
      notes.placeholder = 'Add review notes';
      notes.value = mark(review.id).note;
      notes.oninput = () => saveMark(review.id, { note: notes.value });
      const tools = element('div');
      tools.className = 'check-recovery';
      const alternate = element('a', 'Try different wording');
      alternate.href = buildReviewSearch(domain, engine, review, true).href;
      alternate.target = '_blank';
      alternate.rel = 'noopener noreferrer';
      const copy = element('button', 'Copy query');
      copy.type = 'button';
      copy.setAttribute('aria-label', 'Copy query for ' + review.title);
      const feedback = element('span');
      feedback.setAttribute('aria-live', 'polite');
      copy.onclick = async () => {
        try {
          await navigator.clipboard.writeText(primary.query);
          feedback.textContent = 'Copied';
        } catch {
          feedback.textContent = 'Select the query text to copy it.';
        }
      };
      const refine = element('button', 'Refine in query builder');
      refine.type = 'button';
      refine.onclick = () =>
        refineReviewQuery(domain, review.id, review.pdf ? 'pdf' : 'any');
      tools.append(alternate, copy, refine, feedback);
      details.append(notes, evidenceEditor(review.id, review.title), tools);
    } else {
      placement.append(element('span', 'Example'));
    }
    body.append(query, fix, details);
    article.append(identity, body, placement);
    box.append(article);
  }
  if (!visible.length) {
    const empty = element(
      'p',
      'No dorks match these filters. Try a different word or clear the filters.',
    );
    empty.className = 'library-empty';
    box.append(empty);
  }
  el('list-info').textContent =
    visible.length +
    ' of ' +
    reviews.length +
    ' dorks shown. ' +
    (domain
      ? 'Verify a result before marking a finding.'
      : 'Load your domain to replace example.com and open searches.');
  el('reset').hidden =
    !option('category') &&
    !riskFilter &&
    !option('filter') &&
    !option('review-filter');
  if (domain) refresh();
}

function selectRisk(value: string) {
  riskFilter = value;
  for (const button of el('risk').querySelectorAll('button'))
    button.setAttribute('aria-pressed', String(button.dataset.risk === value));
}
function filterIssues(onlyIssues: boolean) {
  const button = el<HTMLButtonElement>('review-filter');
  button.value = onlyIssues ? 'found' : '';
  button.setAttribute('aria-pressed', String(onlyIssues));
}
function clearFilters() {
  for (const id of ['category', 'filter']) el<HTMLInputElement>(id).value = '';
  selectRisk('');
  filterIssues(false);
}
el('reset').onclick = () => {
  clearFilters();
  render();
};
el('review-filter').onclick = () => {
  filterIssues(!option('review-filter'));
  render();
};
for (const button of el('risk').querySelectorAll('button'))
  button.onclick = () => {
    selectRisk(button.dataset.risk ?? '');
    render();
  };
for (const button of el('engine').querySelectorAll('button'))
  button.onclick = () => {
    engine = button.dataset.engine as Engine;
    for (const segment of el('engine').querySelectorAll('button'))
      segment.setAttribute('aria-pressed', String(segment === button));
    render();
  };
for (const id of ['filter', 'category'])
  el(id).addEventListener('input', render);

async function startReview(raw: string, feedback: HTMLElement) {
  const run = ++generation;
  let next: string;
  try {
    next = normalize(raw);
  } catch {
    feedback.textContent = 'Enter a public domain such as example.com.';
    return;
  }
  const hash = await globalThis.crypto?.subtle
    ?.digest('SHA-256', new TextEncoder().encode(next))
    .catch(() => undefined);
  if (run !== generation) return;
  if (domain !== next) clearFilters();
  domain = next;
  useReviewDomain(domain);
  el<HTMLInputElement>('review-domain').value = domain;
  el('review-domain-error').textContent = '';
  el('review-title').textContent = 'Dorks · ' + domain;
  el('apply-domain').classList.remove('go');
  el('next').hidden = false;
  // The old policy checklist and the new library have unrelated IDs and scores.
  storageKey = hash
    ? 'df:v2:' +
      Array.from(new Uint8Array(hash), (byte) =>
        byte.toString(16).padStart(2, '0'),
      ).join('')
    : '';
  marks = {};
  opened = new Set();
  let warning = storageKey
    ? ''
    : ' Progress is temporary in this browser. Export before closing.';
  try {
    marks = loadMarks();
  } catch {
    warning = ' Saved progress could not be loaded.';
  }
  el('hint').textContent = 'Reviewing ' + domain + '.' + warning;
  if (warning && feedback.id !== 'hint') feedback.textContent = warning;
  for (const id of ['md', 'pdf', 'png'])
    el<HTMLButtonElement>(id).disabled = false;
  el('log').replaceChildren();
  log('Review opened for ' + domain);
  render();
  el('library-title').focus({ preventScroll: true });
  el('library').scrollIntoView({ block: 'start' });
}
for (const [form, input, feedback] of [
  ['domain-form', 'domain', 'hint'],
  ['library-domain-form', 'review-domain', 'review-domain-error'],
])
  el(form).addEventListener('submit', (event) => {
    event.preventDefault();
    void startReview(el<HTMLInputElement>(input).value, el(feedback));
  });
render();
el('next').onclick = () => {
  const next = filtered().find(
    (r) => mark(r.id).status === 'unchecked' && !opened.has(r.id),
  );
  if (next)
    el('checks')
      .querySelector<HTMLAnchorElement>('a[data-id="' + next.id + '"]')
      ?.click();
};
window.addEventListener('storage', (e) => {
  if (!storageKey || (e.key !== storageKey && e.key !== null)) return;
  try {
    marks = loadMarks();
  } catch {
    return;
  }
  if (option('review-filter')) {
    render();
    return;
  }
  for (const article of el('checks').querySelectorAll('article')) {
    const id = article.dataset.review;
    if (!id) continue;
    const select = article.querySelector('select'),
      notes = article.querySelector('textarea');
    if (select) select.value = mark(id).status;
    if (notes && document.activeElement !== notes) notes.value = mark(id).note;
    article.dataset.status = mark(id).status;
    const evidence = article.querySelector<HTMLInputElement>('[data-evidence]');
    if (evidence && document.activeElement !== evidence)
      evidence.value = mark(id).evidence ?? '';
    article
      .querySelector('[data-evidence-status]')
      ?.dispatchEvent(new Event('sync-evidence'));
  }
  refresh();
});
function report() {
  const s = score(reviews, marks);
  const counts = reviewCounts();
  return [
    '# DorkForge manual review',
    domain,
    'Reviewed ' + s.reviewed + ' / ' + reviews.length,
    'Provisional grade ' +
      s.grade +
      (s.reviewed ? ' (' + s.value + '/100)' : ''),
    '',
    'Issues found ' +
      counts.found +
      ' · No relevant result ' +
      counts['no-match'] +
      ' · Unchecked ' +
      counts.unchecked,
    '',
    ...[...reviews]
      .sort(
        (a, b) =>
          Number(mark(b.id).status === 'found') -
          Number(mark(a.id).status === 'found'),
      )
      .flatMap((r) => [
        '## ' + r.id + ' · ' + r.title,
        r.category + ' · ' + r.risk + ' · ' + statusLabels[mark(r.id).status],
        'Query · ' + buildReviewSearch(domain, engine, r).query,
        r.why,
        'What to do · ' + r.fix,
        'Notes · ' + mark(r.id).note,
        ...(mark(r.id).evidence
          ? ['Evidence · <' + mark(r.id).evidence + '>']
          : []),
        '',
      ]),
  ].join('\n');
}
function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    a = element('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
el('md').onclick = () =>
  download(
    new Blob([report()], { type: 'text/markdown' }),
    'dorkforge-review.md',
  );
window.addEventListener('beforeprint', () => {
  el('report').textContent = domain
    ? report()
    : 'DorkForge review library\n' +
      reviews.map((r) => r.title + ' — ' + r.fix).join('\n');
});
el('pdf').onclick = () => window.print();
el('png').onclick = () => {
  const canvas = element('canvas');
  canvas.width = 820;
  canvas.height = 340;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const s = score(reviews, marks);
  ctx.fillStyle = '#0a1220';
  ctx.fillRect(0, 0, 820, 340);
  ctx.fillStyle = '#8db8ff';
  ctx.font = '26px monospace';
  ctx.fillText('DorkForge / manual review', 40, 64);
  ctx.fillStyle = '#34e39a';
  ctx.font = 'bold 82px sans-serif';
  ctx.fillText('Grade ' + s.grade, 40, 190);
  ctx.fillStyle = '#dbe6f5';
  ctx.font = '26px monospace';
  ctx.fillText(
    s.reviewed + ' of ' + reviews.length + ' checks reviewed',
    40,
    275,
  );
  canvas.toBlob((blob) => {
    if (blob) download(blob, 'dorkforge-score.png');
  });
};
el('theme').onclick = () => {
  const light = document.documentElement.dataset.theme !== 'light';
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  el('theme').textContent = light ? 'Dark theme' : 'Light theme';
};
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
    e.preventDefault();
    el('domain').focus();
    return;
  }
  if (
    e.target instanceof HTMLElement &&
    ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A', 'SUMMARY'].includes(
      e.target.tagName,
    )
  )
    return;
  if (e.key === '/') {
    e.preventDefault();
    el('filter').focus();
  }
  if (e.key === 'n') el('next').click();
});
