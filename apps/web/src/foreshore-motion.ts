import { mountHudBackdrop } from './hud-backdrop';

const preference = matchMedia('(prefers-reduced-motion: reduce)');
const hero = document.querySelector<HTMLElement>('#hero-scene')!;
const backdrop = document.querySelector<HTMLElement>('#hud-backdrop')!;
const motion = document.querySelector<HTMLButtonElement>('#motion')!;
const video = document.querySelector<HTMLVideoElement>('#cyber-search-video')!;
let paused = preference.matches;
let videoVisible = false;
const pauseBackdrop = mountHudBackdrop(hero, backdrop, paused);
let pauseShader: ReturnType<
  typeof import('./foreshore-shader').mountForeshoreShader
>;
let shaderStarted = false;
async function prepareShader() {
  if (shaderStarted || paused) return;
  shaderStarted = true;
  const { mountForeshoreShader } = await import('./foreshore-shader');
  if (paused) {
    shaderStarted = false;
    return;
  }
  pauseShader = mountForeshoreShader(
    document.querySelector<HTMLCanvasElement>('#hero-shader')!,
  );
}
hero.addEventListener(
  'pointermove',
  (event) => {
    if (event.pointerType === 'mouse') void prepareShader();
  },
  { passive: true },
);

function syncVideo() {
  if (paused || !videoVisible || document.hidden) video.pause();
  else void video.play().catch(() => {});
}

function updateMotion(value: boolean) {
  paused = value;
  motion.textContent = value ? 'Resume motion' : 'Pause motion';
  motion.setAttribute('aria-pressed', String(value));
  pauseBackdrop(value);
  pauseShader?.(value);
  syncVideo();
}

motion.hidden = false;
updateMotion(paused);
motion.addEventListener('click', () => {
  updateMotion(!paused);
  if (!paused) void prepareShader();
});
preference.addEventListener('change', (event) => updateMotion(event.matches));
video.addEventListener('error', () => {
  video.hidden = true;
});
document.addEventListener('visibilitychange', syncVideo);
new IntersectionObserver(([entry]) => {
  videoVisible = entry.isIntersecting;
  syncVideo();
}).observe(video);

const dots = [
  ...document.querySelectorAll<HTMLAnchorElement>('.scroll-dots a'),
];
const sections = dots.map((dot) => document.getElementById(dot.hash.slice(1))!);
let frame = 0;

function updateDots() {
  frame = 0;
  const line = innerHeight * 0.43;
  let current = 0;
  sections.forEach((section, index) => {
    if (section.getBoundingClientRect().top <= line) current = index;
  });
  document.documentElement.dataset.section = sections[current].id;
  dots.forEach((dot, index) => {
    if (index === current) dot.setAttribute('aria-current', 'location');
    else dot.removeAttribute('aria-current');
  });
}
function scheduleDots() {
  if (!frame) frame = requestAnimationFrame(updateDots);
}
window.addEventListener('scroll', scheduleDots, { passive: true });
window.addEventListener('resize', scheduleDots);
scheduleDots();

if (!preference.matches) {
  const reveal = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        if (!paused) entry.target.classList.add('foreshore-reveal');
        reveal.unobserve(entry.target);
      }
    },
    { threshold: 0.12 },
  );
  document
    .querySelectorAll('.stats-grid, .verdict-grid, .workflow-detail')
    .forEach((section) => reveal.observe(section));
}
