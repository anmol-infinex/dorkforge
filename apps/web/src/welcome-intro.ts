export {};
const dialog = document.querySelector<HTMLDialogElement>('#welcome-film')!;
const replay = document.querySelector<HTMLButtonElement>('#replay-intro')!;
const video = dialog.querySelector<HTMLVideoElement>('video')!;
const sound = dialog.querySelector<HTMLButtonElement>('#film-audio')!;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let timer: number;
const closeFilm = () => {
  if (dialog.open) dialog.close();
};
function dismissAfter(ms: number) {
  clearTimeout(timer);
  timer = window.setTimeout(closeFilm, ms);
}
function showStill() {
  video.pause();
  delete video.dataset.playing;
  sound.hidden = true;
  if (dialog.open) dismissAfter(1750);
}
function play() {
  if (dialog.open) return;
  dialog.showModal();
  if (reduced.matches) {
    showStill();
    return;
  }
  video.muted = true;
  sound.textContent = 'Sound on';
  sound.setAttribute('aria-pressed', 'false');
  if (!video.getAttribute('src')) video.src = video.dataset.src!;
  video.currentTime = 0;
  dismissAfter(17500);
  void video.play().catch(() => {
    if (dialog.open && video.paused) showStill();
  });
}
video.addEventListener('playing', () => {
  if (dialog.open && !reduced.matches) {
    video.dataset.playing = '';
    sound.hidden = false;
  }
});
video.addEventListener('ended', closeFilm);
video.addEventListener('error', showStill);
sound.addEventListener('click', () => {
  video.muted = !video.muted;
  sound.setAttribute('aria-pressed', String(!video.muted));
  sound.textContent = video.muted ? 'Sound on' : 'Mute';
});
dialog.addEventListener('close', () => {
  clearTimeout(timer);
  video.pause();
  delete video.dataset.playing;
  sound.hidden = true;
});
dialog.querySelector('#skip-film')!.addEventListener('click', closeFilm);
window.addEventListener('pagehide', closeFilm);
reduced.addEventListener('change', () => {
  if (dialog.open && reduced.matches) showStill();
});
replay.hidden = false;
replay.addEventListener('click', play);
if (!location.hash) {
  let seen = false;
  try {
    seen = sessionStorage.getItem('df-welcome') === '1';
    sessionStorage.setItem('df-welcome', '1');
  } catch {}
  if (!seen) play();
}
