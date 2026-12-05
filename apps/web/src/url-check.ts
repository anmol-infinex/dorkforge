import type { Result } from '../../server/url-check';

const form = document.querySelector<HTMLFormElement>('#url-check-form')!;
const field = document.querySelector<HTMLInputElement>('#url-check-input')!;
const output = document.querySelector<HTMLElement>('#url-check-result')!;
const labels = {
  reachable: 'Reachable',
  missing: 'Page unavailable',
  blocked: 'Access limited',
  unknown: 'Could not confirm',
};
let pending: AbortController | undefined;
let lastValue = '';

function show(state: string, summary: string, detail = '') {
  output.hidden = false;
  output.dataset.state = state;
  const title = document.createElement('strong');
  title.textContent = summary;
  output.replaceChildren(title);
  if (detail) {
    const description = document.createElement('p');
    description.textContent = detail;
    output.append(description);
  }
}

async function check(force = false) {
  const value = field.value.trim();
  if (
    !value ||
    (!force && value === lastValue) ||
    (pending && value === lastValue)
  )
    return;
  lastValue = value;
  if (!field.validity.valid || !/^https?:\/\//i.test(value)) {
    show(
      'unknown',
      'Enter a full public URL',
      'Start the address with https:// or http://.',
    );
    return;
  }

  const request = new AbortController();
  pending?.abort();
  pending = request;
  show('checking', 'Checking URL…');
  try {
    const response = await fetch('/api/url-check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: value }),
      signal: request.signal,
    });
    if (!response.headers.get('content-type')?.includes('application/json')) {
      throw new Error(
        'This copy of DorkForge needs its local checker service running.',
      );
    }
    const data = (await response.json()) as Result | { error: string };
    if (request.signal.aborted) return;
    if ('error' in data) throw new Error(data.error);
    const status = data.status ? ' · HTTP ' + data.status : '';
    show(data.state, labels[data.state] + status, data.detail);
    if (data.url !== value) {
      const finalUrl = document.createElement('p');
      finalUrl.textContent = 'Checked ' + data.url;
      output.append(finalUrl);
    }
  } catch (error) {
    if (!request.signal.aborted)
      show(
        'unknown',
        'Could not confirm',
        error instanceof Error ? error.message : 'The checker did not respond.',
      );
  } finally {
    if (pending === request) pending = undefined;
  }
}

form?.addEventListener('submit', (event) => {
  event.preventDefault();
  void check(true);
});
field?.addEventListener('change', () => void check());
field?.addEventListener('paste', () =>
  window.setTimeout(() => void check(), 0),
);
field?.addEventListener('input', () => {
  if (field.value.trim() === lastValue) return;
  pending?.abort();
  pending = undefined;
  lastValue = '';
  output.hidden = true;
});
