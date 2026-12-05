export function mountHudBackdrop(
  hero: HTMLElement,
  backdrop: HTMLElement,
  initiallyPaused: boolean,
) {
  let visible = false;
  let paused = initiallyPaused;
  let pointerX = 0;
  let pointerY = 0;
  let frame = 0;

  const active = () => visible && !paused && !document.hidden;

  function update() {
    frame = 0;
    if (!active()) return;
    const bounds = hero.getBoundingClientRect();
    if (!bounds.height) return;
    const scrolled = Math.max(0, Math.min(1, -bounds.top / bounds.height));
    backdrop.style.setProperty('--hud-x', (pointerX * -22).toFixed(1) + 'px');
    backdrop.style.setProperty(
      '--hud-y',
      (pointerY * -15 + scrolled * 42).toFixed(1) + 'px',
    );
    backdrop.style.setProperty(
      '--hud-tilt-x',
      (pointerY * 4 - scrolled * 7).toFixed(2) + 'deg',
    );
    backdrop.style.setProperty(
      '--hud-tilt-y',
      (pointerX * -5).toFixed(2) + 'deg',
    );
  }

  function schedule() {
    if (!frame && active()) frame = requestAnimationFrame(update);
  }

  function sync() {
    backdrop.dataset.motion = active() ? 'running' : 'paused';
    if (active()) schedule();
    else {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }

  hero.addEventListener(
    'pointermove',
    (event) => {
      if (!active() || event.pointerType === 'touch') return;
      const bounds = hero.getBoundingClientRect();
      pointerX = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
      pointerY = ((event.clientY - bounds.top) / bounds.height) * 2 - 1;
      schedule();
    },
    { passive: true },
  );
  hero.addEventListener('pointerleave', () => {
    pointerX = 0;
    pointerY = 0;
    schedule();
  });
  window.addEventListener('scroll', schedule, { passive: true });
  new ResizeObserver(schedule).observe(hero);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(hero);
  document.addEventListener('visibilitychange', sync);
  sync();

  return (value: boolean) => {
    paused = value;
    sync();
  };
}
