import {
  buildPublicGoogleSearch,
  buildSearch,
  type SearchFormat,
} from '../../../packages/core';
import { reviews } from '../../../packages/dorks/library';

const form = document.querySelector<HTMLFormElement>('#builder-form')!;
const domain = document.querySelector<HTMLInputElement>('#builder-domain')!;
const topic = document.querySelector<HTMLSelectElement>('#builder-topic')!;
const wording = document.querySelector<HTMLSelectElement>('#builder-wording')!;
const wordingLabel = document.querySelector<HTMLElement>(
  '#builder-wording-label',
)!;
const format = document.querySelector<HTMLSelectElement>('#builder-format')!;
const preview = document.querySelector<HTMLElement>('#builder-preview')!;
const feedback = document.querySelector<HTMLElement>('#builder-feedback')!;
const open = document.querySelector<HTMLAnchorElement>('#builder-open')!;
const broad = document.querySelector<HTMLAnchorElement>('#builder-broad')!;
const copy = document.querySelector<HTMLButtonElement>('#builder-copy')!;
const terms = document.querySelector<HTMLInputElement>('#builder-terms')!;
const exclude = document.querySelector<HTMLInputElement>('#builder-exclude')!;
const exact = document.querySelector<HTMLInputElement>('#builder-exact')!;
const after = document.querySelector<HTMLInputElement>('#builder-after')!;
const before = document.querySelector<HTMLInputElement>('#builder-before')!;

function render() {
  const review = reviews.find((item) => item.id === topic.value);
  wordingLabel.hidden = !review;
  open.hidden = true;
  broad.hidden = true;
  broad.removeAttribute('href');
  open.removeAttribute('href');
  copy.disabled = true;
  preview.textContent = 'Enter a domain to preview the query.';
  feedback.textContent = '';
  if (!domain.value.trim()) return;

  try {
    if (after.validity.badInput || before.validity.badInput) {
      throw new Error('Complete both parts of any date filter you enter.');
    }
    const words = review
      ? wording.value === 'alternate'
        ? review.alternate
        : review.phrase
      : topic.value;
    const { query, href } = buildPublicGoogleSearch(domain.value, {
      topic: words,
      terms: terms.value,
      exclude: exclude.value,
      exact: exact.checked,
      format: format.value as SearchFormat,
      after: after.value,
      before: before.value,
    });
    preview.textContent = query;
    open.href = href;
    open.hidden = false;
    copy.disabled = false;
    const broadQuery = buildSearch(domain.value, 'Google', words);
    if (query !== broadQuery.query) {
      broad.href = broadQuery.href;
      broad.hidden = false;
    }
  } catch (error) {
    preview.textContent = 'Adjust the filters to preview the query.';
    feedback.textContent =
      error instanceof Error ? error.message : 'Unable to build the query.';
  }
}

form.addEventListener('submit', (event) => event.preventDefault());
form.addEventListener('input', render);
document.querySelector('#builder-reset')?.addEventListener('click', () => {
  const scope = domain.value;
  form.reset();
  domain.value = scope;
  render();
});
copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(preview.textContent ?? '');
    feedback.textContent = 'Query copied.';
  } catch {
    feedback.textContent = 'Select the preview text to copy the query.';
  }
});

let lastReviewDomain = '';
export function useReviewDomain(host: string) {
  const followsReview =
    !domain.value.trim() || domain.value === lastReviewDomain;
  lastReviewDomain = host;
  if (followsReview) {
    domain.value = host;
    render();
  }
}

export function refineReviewQuery(
  host: string,
  id: string,
  resultFormat: SearchFormat,
) {
  form.reset();
  domain.value = host;
  topic.value = id;
  format.value = resultFormat;
  render();
  document
    .querySelector<HTMLElement>('#builder')
    ?.scrollIntoView({ block: 'start' });
  topic.focus({ preventScroll: true });
}
