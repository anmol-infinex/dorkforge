let ready: Promise<unknown> | undefined;
let loaded = false;
function prepare() {
  ready ??= import('./review').then(() => {
    loaded = true;
  });
  return ready;
}

const domainForm = document.querySelector<HTMLFormElement>('#domain-form')!;
const library = document.querySelector<HTMLElement>('#library')!;
const builder = document.querySelector<HTMLElement>('#builder')!;
const viewport = new IntersectionObserver(
  (entries) => {
    if (entries.some((entry) => entry.isIntersecting)) {
      viewport.disconnect();
      void prepare();
    }
  },
  { rootMargin: '100px' },
);
viewport.observe(library);
viewport.observe(builder);

for (const section of [domainForm, library, builder]) {
  section.addEventListener('focusin', () => void prepare());
  section.addEventListener(
    'submit',
    (event) => {
      if (loaded) return;
      event.preventDefault();
      const form = event.target;
      if (form instanceof HTMLFormElement)
        void prepare().then(() => form.requestSubmit());
    },
    true,
  );
  section.addEventListener(
    'input',
    (event) => {
      if (loaded || !(event.target instanceof HTMLElement)) return;
      const field = event.target;
      void prepare().then(() =>
        field.dispatchEvent(new Event('input', { bubbles: true })),
      );
    },
    true,
  );
  section.addEventListener(
    'click',
    (event) => {
      if (loaded || !(event.target instanceof HTMLElement)) return;
      const button = event.target.closest('button');
      if (!button || button.type === 'submit') return;
      event.preventDefault();
      void prepare().then(() => button.click());
    },
    true,
  );
}

const theme = document.getElementById('theme')!;
theme.onclick = () => {
  const light = document.documentElement.dataset.theme !== 'light';
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  theme.textContent = light ? 'Dark theme' : 'Light theme';
};
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
    e.preventDefault();
    document.getElementById('domain')!.focus();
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
    document.getElementById('filter')!.focus();
  }
  if (e.key === 'n') document.getElementById('next')!.click();
});
